// Employee form link: naya employee link se khud apni details + documents bhar deta hai, admin Employees list me dekhta hai.
const express = require('express');
const crypto = require('crypto');
const db = require('../config/db');
const wa = require('../utils/whatsapp');
const wrap = require('../utils/wrap');
const notify = require('../utils/notify');
const checkFile = require('../utils/fileCheck');

// form ka field -> employees ka column
const TEXT = { name: 'name', phone: 'phone', email: 'email', role: 'role', address: 'address', aadhaar: 'aadhaar', referred_by: 'referred_by',
  bank_holder: 'bank_holder', bank_name: 'bank_name', bank_account: 'bank_account', ifsc: 'ifsc', branch: 'branch', upi: 'upi', other_doc_name: 'other_doc_name' };
// document slot -> employees ka column
const SLOTS = { photo: ['Profile photo', 'photo'], aadhaar: ['Aadhaar card', 'aadhaar_photo'], passbook: ['Bank passbook', 'passbook_photo'], degree: ['Degree / qualification certificate', 'degree'],
  offer: ['Offer letter', 'offer_letter'], address: ['Address proof', 'address_proof'], resume: ['Resume', 'resume'], other: ['Other document', 'other_doc'] };

let ready;
const setup = () => ready || (ready = db.raw.query('CREATE TABLE IF NOT EXISTS employee_links (tenant_id INT PRIMARY KEY, token CHAR(32) NOT NULL UNIQUE)').catch(e => { ready = null; throw e; }));

const companyOf = async t => {
  const [[c]] = await db.runAs(t, () => db.pool.query('SELECT * FROM company_profile ORDER BY id LIMIT 1'));
  const p = c || {}, out = { name: p.name || (t.id ? t.name : 'Amplemind') };
  ['tagline', 'logo', 'phone', 'email', 'website', 'address'].forEach(k => { out[k] = p[k] || ''; });
  return out;
};
const byToken = async token => {
  await setup();
  const [[l]] = await db.raw.query('SELECT tenant_id FROM employee_links WHERE token=?', [String(token)]);
  const t = l && await db.tenantById(l.tenant_id);
  if (!t) throw wrap.err(404, 'This link is not valid.');
  return t;
};
const open = express.Router(), admin = express.Router();
const hits = new Map();

open.get('/:token', wrap(async (req, res) => {
  const t = await byToken(req.params.token);
  res.json({ company: await companyOf(t), docSlots: Object.entries(SLOTS).map(([k, v]) => [k, v[0]]) });
}));

open.post('/:token', wrap(async (req, res) => {
  const t = await byToken(req.params.token), b = req.body || {};
  let h = hits.get(req.ip);
  if (!h || Date.now() - h.at > 3600000) hits.set(req.ip, h = { n: 0, at: Date.now() });
  if (++h.n > 20) throw wrap.err(429, 'Too many attempts. Please try again later.');
  const d = {};
  Object.entries(TEXT).forEach(([k, col]) => { const v = String(b[k] || '').trim().slice(0, 300); d[col] = v || null; });
  if (!d.name) throw wrap.err(400, 'Enter your full name');
  if (!/^\+?[\d ]{10,15}$/.test(String(d.phone || ''))) throw wrap.err(400, 'Enter a valid mobile number');
  if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) throw wrap.err(400, 'Enter a valid email address');
  const docs = b.docs && typeof b.docs === 'object' && !Array.isArray(b.docs) ? b.docs : {};
  for (const k of Object.keys(SLOTS)) if (docs[k]) d[SLOTS[k][1]] = checkFile(SLOTS[k][0], docs[k]); // galat file ho to kuch save nahi hota
  const joined = /^\d{4}-\d{2}-\d{2}$/.test(String(b.joined || '')) ? b.joined : null;
  await db.runAs(t, async () => {
    await db.pool.query('INSERT INTO employees SET ?', [{ ...d, joined: joined || db.today, status: 'Active', notes: 'Added through the employee form link' }]);
    await notify({ to_role: 'admin', kind: 'task_done', title: `New employee details: ${d.name}`, body: 'Submitted through the employee form link', link: '/admin/employees' });
  });
  wa.employeeFormThanks(t, { name: d.name, phone: d.phone }); // WhatsApp (ON ho tabhi)
  res.json({ ok: true });
}));

// Admin: apna link (pehli baar banta hai)
admin.get('/link', wrap(async (req, res) => {
  await setup();
  const tid = req.tenant.id || 0;
  await db.raw.query('INSERT IGNORE INTO employee_links (tenant_id,token) VALUES (?,?)', [tid, crypto.randomBytes(16).toString('hex')]);
  const [[l]] = await db.raw.query('SELECT token FROM employee_links WHERE tenant_id=?', [tid]);
  res.json({ token: l.token });
}));
module.exports = { open, admin };
