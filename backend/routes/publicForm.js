// PUBLIC lead form (bina login): client ko bheja gaya link kholta hai, details bharta hai, lead banti hai.
// Server.js me ye authenticate se PEHLE lagta hai: /api/public/form/...
const express = require('express');
const db = require('../config/db');
const wrap = require('../utils/wrap');
const notify = require('../utils/notify');
const wa = require('../utils/whatsapp');
const { parseFields, readAnswers } = require('../utils/formFields');

const r = express.Router();

// ---------- Spam se bachav: ek IP se 10 minute me zyada se zyada 30 request ----------
const hits = new Map();
const WINDOW = 10 * 60 * 1000, MAX = 80;
r.use((req, res, next) => {
  const k = req.ip || '', h = hits.get(k);
  if (!h || Date.now() - h.t >= WINDOW) hits.set(k, { n: 1, t: Date.now() });
  else if (++h.n > MAX) return res.status(429).send('Too many attempts. Please try again after some time.');
  if (hits.size > 5000) for (const [key, v] of hits) if (Date.now() - v.t >= WINDOW) hits.delete(key);
  next();
});

// ---------- Ye link kis CRM ka hai? (token har CRM ki lead_forms table me dhundte hain, mil jaye to yaad rakhte hain) ----------
const where = new Map();
r.use('/:token', async (req, res, next) => {
  try {
    const token = String(req.params.token);
    if (!/^[a-f0-9]{24}$/.test(token)) return next();
    let t = where.has(token) ? await db.tenantById(where.get(token)) : null;
    if (!t) {
      for (const x of await db.tenants()) {
        const [[row]] = await db.runAs(x, () => db.pool.query('SELECT id FROM lead_forms WHERE token=?', [token]));
        if (row) { t = x; where.set(token, x.id); break; }
      }
    }
    if (!t) return next(); // getLink "not valid" bol dega
    db.runAs(t, next);
  } catch (e) { console.error(e); res.status(500).send(e.message); }
});

// ---------- Check helpers ----------
const clean = (v, max) => String(v === undefined || v === null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
const num = v => { const n = parseFloat(String(v || '').replace(/,/g, '')); return Number.isFinite(n) ? n : null; };
const MAX_DOCS = 5, MAX_FILE_BYTES = 3 * 1024 * 1024;
const DOC_TYPES = ['GST certificate', 'PAN card', 'ID proof (Aadhaar etc.)', 'Business logo / visiting card', 'Other document'];
const MIME = {
  'application/pdf': { ext: 'pdf', magic: [0x25, 0x50, 0x44, 0x46] },
  'image/jpeg': { ext: 'jpg', magic: [0xff, 0xd8, 0xff] },
  'image/png': { ext: 'png', magic: [0x89, 0x50, 0x4e, 0x47] },
  'application/msword': { ext: 'doc', magic: [0xd0, 0xcf, 0x11, 0xe0] },
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': { ext: 'docx', magic: [0x50, 0x4b] },
};

// Data URL asli file hai ya nahi (type + file ke shuru ke bytes match karne chahiye)
const checkDoc = d => {
  const m = /^data:([a-z0-9.+\/-]+);base64,([A-Za-z0-9+\/=]+)$/.exec(String(d.data || ''));
  if (!m || !MIME[m[1]]) throw wrap.err(400, 'Only photo (JPG / PNG), PDF or Word files are allowed');
  const buf = Buffer.from(m[2], 'base64');
  if (!buf.length) throw wrap.err(400, 'One of the files is empty');
  if (buf.length > MAX_FILE_BYTES) throw wrap.err(400, 'Each file must be smaller than 3 MB');
  if (!MIME[m[1]].magic.every((b, i) => buf[i] === b)) throw wrap.err(400, 'One of the files is not a valid ' + MIME[m[1]].ext.toUpperCase() + ' file');
  const type = DOC_TYPES.includes(d.type) ? d.type : 'Other document';
  const base = clean(d.name, 120).replace(/[\\/:*?"<>|]/g, '_') || 'document';
  return { doc_type: type, file_name: base, file_type: m[1], file_size: buf.length, data: m[0] };
};

// Link ko dekho: sahi hai, band to nahi, expire to nahi, pehle submit to nahi
const getLink = async token => {
  if (!/^[a-f0-9]{24}$/.test(String(token))) throw wrap.err(404, 'This link is not valid.');
  const [[l]] = await db.pool.query('SELECT * FROM lead_forms WHERE token=?', [token]);
  if (!l) throw wrap.err(404, 'This link is not valid.');
  const builder = !!l.fields;
  if (l.status === 'Submitted') throw wrap.err(410, 'This form has already been submitted. Thank you!');
  if (l.status === 'Disabled') throw wrap.err(410, 'This link is no longer active. Please contact us for a new link.');
  if (l.status !== 'Active') throw wrap.err(409, 'This form is being submitted. Please wait a moment.');
  if (l.expires_on && l.expires_on < new Date().toISOString().slice(0, 10)) throw wrap.err(410, 'This link has expired. Please contact us for a new link.');
  if (builder && l.max_responses && (l.responses || 0) >= l.max_responses) throw wrap.err(410, 'This form is no longer accepting responses.');
  return l;
};

// Course / Product ka dropdown hamesha Courses (Products) page se live aata hai: wahan course jodo / delete karo to form me bhi turant badal jata hai.
// (Form me "Others" tha to wo aakhir me rehta hai. Courses page khali ho to form me save kiye hue options hi chalte hain.)
const liveFields = async l => {
  const fields = parseFields(l.fields);
  const f = fields.find(x => x.map === 'product' && (x.type === 'select' || x.type === 'radio'));
  if (!f) return fields;
  const [p] = await db.pool.query(`SELECT name FROM products WHERE COALESCE(status,'Active') <> 'Inactive' ORDER BY id`);
  const names = [...new Set(p.map(x => x.name).filter(Boolean))].slice(0, 29);
  if (names.length) f.options = (f.options || []).includes('Others') ? [...names, 'Others'] : names;
  return fields;
};

// Form kholne par: prefill + products ki list
r.get('/:token', wrap(async (req, res) => {
  const l = await getLink(req.params.token);
  if (l.fields) { // Form builder wala form
    // Company ka naam + logo: form par usi company ki branding dikhe jiska ye link hai
    let prof = {};
    try { prof = (await db.pool.query('SELECT name, logo, phone, email, website FROM company_profile ORDER BY id ASC LIMIT 1'))[0][0] || {}; } catch (e) { /* default branding */ }
    const tn = db.currentTenant();
    const company = tn && tn.id ? { name: prof.name || tn.name || '', logo: prof.logo || '', phone: prof.phone || '', email: prof.email || '', website: prof.website || '' }
      : (prof.name || prof.logo ? { name: prof.name || '', logo: prof.logo || '', phone: prof.phone || '', email: prof.email || '', website: prof.website || '' } : null);
    return res.json({ builder: true, company, title: l.title || l.label, intro: l.intro || '', thanks: l.thanks || '',
      fields: (await liveFields(l)).map(f => ({ id: f.id, type: f.type, label: f.label, help: f.help, required: f.required, options: f.options, showWhen: f.showWhen || null })), maxFileMb: MAX_FILE_BYTES / 1048576 });
  }
  const [p] = await db.pool.query(`SELECT name FROM products WHERE COALESCE(status,'Active') <> 'Inactive' ORDER BY name`);
  res.json({ label: l.label, contact: l.contact || '', phone: l.phone || '', products: p.map(x => x.name), docTypes: DOC_TYPES, maxDocs: MAX_DOCS });
}));

// Form submit
r.post('/:token', wrap(async (req, res) => {
  const l = await getLink(req.params.token);
  const b = req.body || {};

  if (l.fields) { // Form builder: ek link se kitne bhi log submit kar sakte hain, har jawab = ek nayi lead
    const { lead: got, extra, docs } = readAnswers(await liveFields(l), b.answers, d => ({ ...checkDoc(d), doc_type: clean(d.type, 200) || 'Document' }));
    // Pehle jagah "claim" karo (max responses ka dhyan rakhne ke liye)
    const [claim] = await db.pool.query(`UPDATE lead_forms SET responses=COALESCE(responses,0)+1 WHERE id=? AND status='Active' AND (max_responses IS NULL OR COALESCE(responses,0) < max_responses)`, [l.id]);
    if (!claim.affectedRows) throw wrap.err(410, 'This form is no longer accepting responses.');
    try {
      const name = got.business || got.contact || 'Form lead';
      const lead = {
        business: name.slice(0, 200), contact: (got.contact || got.business || '').slice(0, 200) || null, phone: got.phone || null, city: got.city || null,
        email: got.email || null, whatsapp: got.whatsapp || null, designation: got.designation || null, state: got.state || null,
        address: got.address || null, gst_no: got.gst_no ? got.gst_no.toUpperCase().slice(0, 30) : null, website: got.website || null,
        business_type: got.business_type || null, product: got.product ? (got.product === 'Others' && got.requirement ? `Others - ${got.requirement}` : got.product).slice(0, 255) : null, requirement: got.requirement || null,
        budget: got.budget || null, timeline: got.timeline || null, best_time: got.best_time || null, referred_by: got.referred_by || null,
        stage: got.stage || 'Lead', temperature: got.temperature || 'Warm', lead_source: got.lead_source || 'Form link',
        value: num(got.value), due: num(got.due), renewal_date: got.renewal_date || null, notes: got.notes || null,
        assigned_to: l.assigned_to || null, assigned_id: l.assigned_id || null,
        followup_date: got.followup_date || db.today, followup_type: 'Call', followup_subject: `New lead from form "${l.title || l.label}" - call and confirm details`,
        form_link_id: l.id, form_answers: extra.length ? JSON.stringify(extra) : null,
      };
      for (let n = 1; n <= 12; n++) lead['ex' + n] = got['ex' + n] || null; // business ke hisaab se extra sawalo ke jawab
      const [x] = await db.pool.query('INSERT INTO customers SET ?', [lead]);
      for (const d of docs) await db.pool.query('INSERT INTO lead_docs SET ?', [{ ...d, customer_id: x.insertId, link_id: l.id }]);
      const body = `${l.title || l.label}${lead.city ? ' - ' + lead.city : ''}${docs.length ? ` (${docs.length} file${docs.length > 1 ? 's' : ''})` : ''}`;
      await notify({ to_role: 'admin', kind: 'task_done', title: `New lead: ${name}`, body, link: '/admin/customers' });
      if (l.assigned_id) await notify({ to_role: 'employee', to_id: l.assigned_id, kind: 'task', title: `New lead assigned: ${name}`, body, link: '' });
      wa.enquiryThanks({ name: got.contact || got.business, phone: got.whatsapp || got.phone }); // WhatsApp thank-you (ON ho tabhi)
      wa.adminAlert(db.currentTenant(), { name: got.contact || got.business, phone: got.whatsapp || got.phone, about: l.title || l.label }); // admin ko alert
      return res.json({ ok: true });
    } catch (e) {
      await db.pool.query('UPDATE lead_forms SET responses=GREATEST(COALESCE(responses,1)-1,0) WHERE id=?', [l.id]).catch(() => {});
      throw e;
    }
  }

  const business = clean(b.business, 200), contact = clean(b.contact, 200);
  const phone = clean(b.phone, 20).replace(/[^\d+]/g, '');
  const whatsapp = clean(b.whatsapp, 20).replace(/[^\d+]/g, '');
  const email = clean(b.email, 200), city = clean(b.city, 100);
  if (!business) throw wrap.err(400, 'Please enter your business name');
  if (!contact) throw wrap.err(400, 'Please enter the contact person name');
  if (phone.replace(/\D/g, '').length < 10) throw wrap.err(400, 'Please enter a valid phone number');
  if (!city) throw wrap.err(400, 'Please enter your city');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw wrap.err(400, 'Please enter a valid email address');
  if (b.consent !== true) throw wrap.err(400, 'Please tick the confirmation box');

  const products = (Array.isArray(b.products) ? b.products : []).map(x => clean(x, 120)).filter(Boolean).slice(0, 12);
  const docs = (Array.isArray(b.docs) ? b.docs : []).slice(0, MAX_DOCS).map(checkDoc);
  if (Array.isArray(b.docs) && b.docs.length > MAX_DOCS) throw wrap.err(400, `You can upload up to ${MAX_DOCS} files`);

  // Ek link se sirf ek baar submit: pehle "claim" karo taaki double click / do baar na ho
  const [claim] = await db.pool.query(`UPDATE lead_forms SET status='Submitting' WHERE id=? AND status='Active'`, [l.id]);
  if (!claim.affectedRows) throw wrap.err(409, 'This form has already been submitted.');

  try {
    const lead = {
      business, contact, phone, city, email: email || null, whatsapp: whatsapp || null,
      designation: clean(b.designation, 100) || null, state: clean(b.state, 100) || null,
      address: clean(b.address, 1000) || null, gst_no: clean(b.gst_no, 30).toUpperCase() || null,
      website: clean(b.website, 200) || null, business_type: clean(b.business_type, 100) || null,
      product: products.join(', ').slice(0, 255) || null,
      requirement: clean(b.requirement, 3000) || null, budget: clean(b.budget, 100) || null,
      timeline: clean(b.timeline, 100) || null, best_time: clean(b.best_time, 100) || null,
      stage: 'Lead', temperature: 'Warm', lead_source: 'Form link',
      referred_by: clean(b.referred_by, 200) || null,
      assigned_to: l.assigned_to || null, assigned_id: l.assigned_id || null,
      followup_date: db.today, followup_type: 'Call', followup_subject: 'New lead from form link - call and confirm details',
      form_link_id: l.id,
    };
    const [x] = await db.pool.query('INSERT INTO customers SET ?', [lead]);
    for (const d of docs) await db.pool.query('INSERT INTO lead_docs SET ?', [{ ...d, customer_id: x.insertId, link_id: l.id }]);
    await db.pool.query(`UPDATE lead_forms SET status='Submitted', submitted_at=NOW(), customer_id=? WHERE id=?`, [x.insertId, l.id]);

    const body = `${contact}${city ? ' - ' + city : ''}${docs.length ? ` (${docs.length} file${docs.length > 1 ? 's' : ''})` : ''}`;
    await notify({ to_role: 'admin', kind: 'task_done', title: `New lead: ${business}`, body, link: '/admin/customers' });
    if (l.assigned_id) await notify({ to_role: 'employee', to_id: l.assigned_id, kind: 'task', title: `New lead assigned: ${business}`, body, link: '' });
    wa.enquiryThanks({ name: contact || business, phone: whatsapp || phone }); // WhatsApp thank-you (ON ho tabhi)
    wa.adminAlert(db.currentTenant(), { name: contact || business, phone: whatsapp || phone, about: l.label || 'Enquiry form' }); // admin ko alert
    res.json({ ok: true });
  } catch (e) {
    await db.pool.query(`UPDATE lead_forms SET status='Active' WHERE id=? AND status='Submitting'`, [l.id]).catch(() => {});
    throw e;
  }
}));

module.exports = r;