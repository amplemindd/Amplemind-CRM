// Lead form links (admin): link banao, status dekho, submit hui documents kholo.
// Public form ka code publicForm.js me hai.
const crypto = require('crypto');
const express = require('express');
const db = require('../config/db');
const wrap = require('../utils/wrap');
const recycle = require('../utils/recycle');
const { sanitizeFields, parseFields, MAPS } = require('../utils/formFields');

const r = express.Router();
const newToken = () => crypto.randomBytes(12).toString('hex'); // 24 akshar ka random link code

// Sab links (Active / Submitted / Disabled / Expired) + submit hone par kaunsa lead bana
r.get('/', wrap(async (req, res) => {
  // Jo lead delete ho chuki hai uske documents saaf kar do (database bhaari na ho)
  try { await db.pool.query('DELETE FROM lead_docs WHERE customer_id NOT IN (SELECT id FROM customers)'); } catch (e) { /* koi baat nahi */ }
  const [rows] = await db.pool.query(
    `SELECT l.id, l.token, l.label, l.contact, l.phone, l.note, l.assigned_to, l.assigned_id, l.expires_on, l.submitted_at, l.customer_id, l.created_by, l.created_at,
            l.title, l.intro, l.fields, l.thanks, l.responses, l.max_responses,
            IF(l.status='Active' AND l.expires_on IS NOT NULL AND l.expires_on < CURDATE(), 'Expired', l.status) AS state,
            c.business AS lead_name
       FROM lead_forms l LEFT JOIN customers c ON c.id = l.customer_id ORDER BY l.id DESC`);
  res.json(rows.map(x => ({ ...x, fields: x.fields ? parseFields(x.fields) : null, responses: x.responses || 0 })));
}));

// Form builder ke "Save answer to" options
r.get('/maps', wrap(async (req, res) => res.json(MAPS)));

// Builder form ki common settings (create + edit dono me)
const builderRow = async b => {
  const title = String(b.title || '').trim().slice(0, 200);
  if (!title) throw wrap.err(400, 'Please enter a form title');
  let assigned_to = null, assigned_id = null;
  if (b.assigned_id) {
    const [[e]] = await db.pool.query('SELECT id, name FROM employees WHERE id=?', [parseInt(b.assigned_id, 10)]);
    if (!e) throw wrap.err(400, 'Selected employee was not found');
    assigned_to = e.name; assigned_id = e.id;
  }
  const exp = String(b.expires_on || '').slice(0, 10);
  if (exp && !/^\d{4}-\d{2}-\d{2}$/.test(exp)) throw wrap.err(400, 'Invalid expiry date');
  const max = parseInt(b.max_responses, 10);
  return {
    title, label: title,
    intro: String(b.intro || '').trim().slice(0, 1500) || null,
    thanks: String(b.thanks || '').trim().slice(0, 500) || null,
    note: String(b.note || '').trim().slice(0, 1000) || null,
    fields: JSON.stringify(sanitizeFields(b.fields)),
    assigned_to, assigned_id,
    expires_on: exp || null,
    max_responses: max > 0 ? Math.min(max, 100000) : null,
  };
};

// Naya link banao
r.post('/', wrap(async (req, res) => {
  const b = req.body || {};
  if (Array.isArray(b.fields)) { // Form builder wala form (multi-use link)
    const row = { ...(await builderRow(b)), token: newToken(), status: 'Active', responses: 0, created_by: req.user && req.user.name ? String(req.user.name).slice(0, 200) : null };
    const [x] = await db.pool.query('INSERT INTO lead_forms SET ?', [row]);
    return res.json({ id: x.insertId, token: row.token });
  }
  const label = String(b.label || '').trim().slice(0, 200);
  if (!label) throw wrap.err(400, 'Please enter who this link is for (client / business name)');
  const days = Math.min(365, Math.max(0, parseInt(b.days, 10) || 0));
  let assigned_to = null, assigned_id = null;
  if (b.assigned_id) {
    const [[e]] = await db.pool.query('SELECT id, name FROM employees WHERE id=?', [parseInt(b.assigned_id, 10)]);
    if (!e) throw wrap.err(400, 'Selected employee was not found');
    assigned_to = e.name; assigned_id = e.id;
  }
  const row = {
    token: newToken(), label,
    contact: String(b.contact || '').trim().slice(0, 200) || null,
    phone: String(b.phone || '').replace(/[^\d+]/g, '').slice(0, 20) || null,
    note: String(b.note || '').trim().slice(0, 1000) || null,
    assigned_to, assigned_id, status: 'Active',
    expires_on: days ? db.addDays(null, days) : null,
    created_by: req.user && req.user.name ? String(req.user.name).slice(0, 200) : null,
  };
  const [x] = await db.pool.query('INSERT INTO lead_forms SET ?', [row]);
  res.json({ id: x.insertId, token: row.token });
}));

// Builder form edit karo (link wahi rehta hai, purane jawab / leads safe rehte hain)
r.put('/:id', wrap(async (req, res) => {
  const [[l]] = await db.pool.query('SELECT id, fields FROM lead_forms WHERE id=?', [req.params.id]);
  if (!l || !l.fields) throw wrap.err(404, 'Form not found');
  await db.pool.query('UPDATE lead_forms SET ? WHERE id=?', [await builderRow(req.body || {}), l.id]);
  res.json({ ok: true });
}));

// Link band / dobara chalu karo (submit ho chuka link badal nahi sakte)
r.put('/:id/status', wrap(async (req, res) => {
  const status = req.body && req.body.status;
  if (!['Active', 'Disabled'].includes(status)) throw wrap.err(400, 'Invalid status');
  const [x] = await db.pool.query(`UPDATE lead_forms SET status=? WHERE id=? AND status IN ('Active','Disabled')`, [status, req.params.id]);
  if (!x.affectedRows) throw wrap.err(400, 'This link cannot be changed');
  res.json({ ok: true });
}));

// Link delete (lead aur uske documents delete nahi hote)
r.delete('/:id', wrap(async (req, res) => {
  await recycle.trash(req, 'lead_forms', [['lead_forms', 'id=?', [req.params.id]]]);
  res.json({ ok: true });
}));

// Ek lead ke documents ki list (file ka data nahi, sirf naam / type)
r.get('/docs/:customerId', wrap(async (req, res) => {
  const [rows] = await db.pool.query('SELECT id, doc_type, file_name, file_type, file_size FROM lead_docs WHERE customer_id=? ORDER BY id', [req.params.customerId]);
  res.json(rows);
}));

// Ek document ki poori file (data URL)
r.get('/doc/:id', wrap(async (req, res) => {
  const [[d]] = await db.pool.query('SELECT doc_type, file_name, file_type, data FROM lead_docs WHERE id=?', [req.params.id]);
  if (!d) throw wrap.err(404, 'Document not found');
  res.json(d);
}));

module.exports = r;