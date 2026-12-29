// Admission (registration) form: public link se student khud bharta hai, admin list / print dekhta hai.
const express = require('express');
const crypto = require('crypto');
const db = require('../config/db');
const wa = require('../utils/whatsapp');
const wrap = require('../utils/wrap');
const recycle = require('../utils/recycle');

const FIELDS = ['fullName', 'phone', 'dob', 'birthPlace', 'email', 'nationality', 'gender', 'parentPhone', 'marital', 'aadhaar', 'country', 'startTime',
  'permanentAddress', 'address', 'college', 'grade', 'stream', 'university', 'course', 'batch', 'father', 'mother', 'fatherJob', 'motherJob'];
// Student ke documents (har ek optional): photo ya PDF / Word, max 3 MB
const SLOTS = { photo: 'Passport size photo', aadhaar: 'Aadhaar card', marksheet: 'Last qualification marksheet / degree', address: 'Address proof', other: 'Other document' };
const MAX_FILE = 3 * 1024 * 1024;
const MIME = {
  'application/pdf': [0x25, 0x50, 0x44, 0x46], 'image/jpeg': [0xff, 0xd8, 0xff], 'image/png': [0x89, 0x50, 0x4e, 0x47],
  'application/msword': [0xd0, 0xcf, 0x11, 0xe0], 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': [0x50, 0x4b],
};
// Data URL asli file hai ya nahi (type + shuru ke bytes match hone chahiye)
const checkFile = (slot, url) => {
  const m = /^data:([a-z0-9.+\/-]+);base64,([A-Za-z0-9+\/=]+)$/.exec(String(url || ''));
  if (!m || !MIME[m[1]]) throw wrap.err(400, `${SLOTS[slot]}: only photo (JPG / PNG), PDF or Word file is allowed`);
  const buf = Buffer.from(m[2], 'base64');
  if (!buf.length) throw wrap.err(400, `${SLOTS[slot]}: file is empty`);
  if (buf.length > MAX_FILE) throw wrap.err(400, `${SLOTS[slot]}: file must be smaller than 3 MB`);
  if (!MIME[m[1]].every((b, i) => buf[i] === b)) throw wrap.err(400, `${SLOTS[slot]}: this is not a valid file`);
  return { file_type: m[1], file_size: buf.length, data: m[0] };
};
const docsOf = o => (o && typeof o === 'object' && !Array.isArray(o) ? Object.keys(o).filter(k => SLOTS[k]) : []);
// Naye / badle hue documents rakho (khali string = hata do). Pehle sab check, phir save.
const saveDocs = async (tid, admId, o) => {
  const keys = docsOf(o), ready = {};
  for (const k of keys) if (o[k]) ready[k] = checkFile(k, o[k]);
  for (const k of keys) {
    await db.raw.query('DELETE FROM admission_docs WHERE admission_id=? AND tenant_id=? AND slot=?', [admId, tid, k]);
    if (ready[k]) await db.raw.query('INSERT INTO admission_docs (tenant_id,admission_id,slot,file_name,file_type,file_size,data) VALUES (?,?,?,?,?,?,?)', [tid, admId, k, SLOTS[k], ready[k].file_type, ready[k].file_size, ready[k].data]);
  }
};
let ready;
const setup = () => ready || (ready = (async () => {
  await db.raw.query('CREATE TABLE IF NOT EXISTS admission_links (tenant_id INT PRIMARY KEY, token CHAR(32) NOT NULL UNIQUE)');
  await db.raw.query('CREATE TABLE IF NOT EXISTS admissions (id INT AUTO_INCREMENT PRIMARY KEY, tenant_id INT NOT NULL, data TEXT NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, KEY(tenant_id))');
  await db.raw.query('CREATE TABLE IF NOT EXISTS admission_docs (id INT AUTO_INCREMENT PRIMARY KEY, tenant_id INT NOT NULL, admission_id INT NOT NULL, slot VARCHAR(30) NOT NULL, file_name VARCHAR(160) NULL, file_type VARCHAR(100) NULL, file_size INT NULL, data LONGTEXT NOT NULL, KEY(admission_id), KEY(tenant_id))');
})().catch(e => { ready = null; throw e; }));

// Header ke liye wahi logo / details jo Settings (quotation) me hain
const companyOf = async t => {
  const [[c]] = await db.runAs(t, () => db.pool.query('SELECT * FROM company_profile ORDER BY id LIMIT 1'));
  const p = c || {}, out = { name: p.name || (t.id ? t.name : 'Amplemind') };
  ['tagline', 'logo', 'phone', 'email', 'website', 'address'].forEach(k => { out[k] = p[k] || ''; });
  return out;
};
const open = express.Router(), admin = express.Router();
const byToken = async token => {
  await setup();
  const [[l]] = await db.raw.query('SELECT tenant_id FROM admission_links WHERE token=?', [String(token)]);
  const t = l && await db.tenantById(l.tenant_id);
  if (!t) throw wrap.err(404, 'This link is not valid.');
  return t;
};
const hits = new Map(); // ek IP se ghante me max 30 submit (institute ka ek hi WiFi hota hai)
open.get('/:token', wrap(async (req, res) => {
  const t = await byToken(req.params.token);
  const [p] = await db.runAs(t, () => db.pool.query(`SELECT name FROM products WHERE COALESCE(status,'Active') <> 'Inactive' ORDER BY id`));
  res.json({ company: await companyOf(t), courses: [...new Set(p.map(x => x.name).filter(Boolean))], docSlots: Object.entries(SLOTS) });
}));
open.post('/:token', wrap(async (req, res) => {
  const t = await byToken(req.params.token), b = req.body || {};
  let h = hits.get(req.ip);
  if (!h || Date.now() - h.at > 3600000) hits.set(req.ip, h = { n: 0, at: Date.now() });
  if (++h.n > 30) throw wrap.err(429, 'Too many attempts. Please try again later.');
  if (b.accepted !== true) throw wrap.err(400, 'Please accept the Terms and Conditions');
  const d = {};
  FIELDS.forEach(k => { d[k] = String(b[k] || '').trim().slice(0, 300); });
  if (!d.fullName || !d.course) throw wrap.err(400, 'Enter your name and course');
  if (!/^\+?[\d ]{10,15}$/.test(d.phone)) throw wrap.err(400, 'Enter a valid contact number');
  const files = docsOf(b.docs).filter(k => b.docs[k]);
  files.forEach(k => checkFile(k, b.docs[k])); // galat file ho to admission save hi na ho
  const [x] = await db.raw.query('INSERT INTO admissions (tenant_id,data) VALUES (?,?)', [t.id, JSON.stringify(d)]);
  await saveDocs(t.id, x.insertId, b.docs);
  wa.admissionThanks(t, { name: d.fullName, phone: d.phone, course: d.course }); // WhatsApp (ON ho tabhi)
  wa.adminAlert(t, { name: d.fullName, phone: d.phone, about: 'Admission: ' + d.course }); // admin ko alert
  res.json({ ok: true });
}));

admin.get('/', wrap(async (req, res) => {
  await setup();
  const tid = req.tenant.id || 0;
  await db.raw.query('INSERT IGNORE INTO admission_links (tenant_id,token) VALUES (?,?)', [tid, crypto.randomBytes(16).toString('hex')]);
  const [[l]] = await db.raw.query('SELECT token FROM admission_links WHERE tenant_id=?', [tid]);
  const [rows] = await db.raw.query(`SELECT id, data, DATE_FORMAT(created_at,'%d-%m-%Y') date FROM admissions WHERE tenant_id=? ORDER BY id DESC`, [tid]);
  const [pr] = await db.runAs(req.tenant, () => db.pool.query(`SELECT name FROM products WHERE COALESCE(status,'Active') <> 'Inactive' ORDER BY id`));
  const [dr] = await db.raw.query('SELECT id, admission_id, slot, file_size FROM admission_docs WHERE tenant_id=? ORDER BY id', [tid]);
  const docs = {};
  dr.forEach(x => { (docs[x.admission_id] = docs[x.admission_id] || []).push({ id: x.id, slot: x.slot, label: SLOTS[x.slot] || x.slot, size: x.file_size }); });
  res.json({ company: await companyOf(req.tenant), token: l.token, docSlots: Object.entries(SLOTS), courses: [...new Set(pr.map(x => x.name).filter(Boolean))], rows: rows.map(r => ({ ...JSON.parse(r.data), id: r.id, date: r.date, docs: docs[r.id] || [] })) });
}));
// Ek student ke saare documents (View screen par photo ke saath dikhane ke liye)
admin.get('/:id/docs', wrap(async (req, res) => {
  await setup();
  const [rows] = await db.raw.query('SELECT id, slot, file_type, file_size, data FROM admission_docs WHERE admission_id=? AND tenant_id=? ORDER BY id', [Number(req.params.id), req.tenant.id || 0]);
  res.json(rows.map(x => ({ ...x, label: SLOTS[x.slot] || x.slot })));
}));
// Ek document kholo (View)
admin.get('/doc/:id', wrap(async (req, res) => {
  await setup();
  const [[d]] = await db.raw.query('SELECT slot, file_type, data FROM admission_docs WHERE id=? AND tenant_id=?', [Number(req.params.id), req.tenant.id || 0]);
  if (!d) throw wrap.err(404, 'Document not found');
  res.json({ ...d, label: SLOTS[d.slot] || d.slot });
}));
// Admin edit: koi galti ho to record sudhaar sakte hain (date aur terms acceptance wahi rehte hain)
admin.put('/:id', wrap(async (req, res) => {
  await setup();
  const b = req.body || {}, d = {};
  FIELDS.forEach(k => { d[k] = String(b[k] || '').trim().slice(0, 300); });
  if (!d.fullName || !d.course) throw wrap.err(400, 'Enter name and course');
  if (!/^\+?[\d ]{10,15}$/.test(d.phone)) throw wrap.err(400, 'Enter a valid contact number');
  docsOf(b.docs).forEach(k => b.docs[k] && checkFile(k, b.docs[k]));
  const [r] = await db.raw.query('UPDATE admissions SET data=? WHERE id=? AND tenant_id=?', [JSON.stringify(d), Number(req.params.id), req.tenant.id || 0]);
  if (!r.affectedRows) throw wrap.err(404, 'Admission not found');
  await saveDocs(req.tenant.id || 0, Number(req.params.id), b.docs);
  res.json({ ok: true });
}));
admin.delete('/:id', wrap(async (req, res) => {
  await setup();
  const key = [Number(req.params.id), req.tenant.id || 0];
  await recycle.trash(req, 'admissions', [['admissions', 'id=? AND tenant_id=?', key], ['admission_docs', 'admission_id=? AND tenant_id=?', key, 'admission_id']]);
  res.json({ ok: true });
}));
module.exports = { open, admin };
