// Admission (registration) form: public link se student khud bharta hai, admin list / print dekhta hai.
const express = require('express');
const crypto = require('crypto');
const db = require('../config/db');
const wrap = require('../utils/wrap');

const FIELDS = ['fullName', 'phone', 'dob', 'birthPlace', 'email', 'nationality', 'gender', 'parentPhone', 'marital', 'aadhaar', 'country', 'startTime',
  'permanentAddress', 'address', 'college', 'grade', 'stream', 'university', 'course', 'batch', 'father', 'mother', 'fatherJob', 'motherJob'];
let ready;
const setup = () => ready || (ready = (async () => {
  await db.raw.query('CREATE TABLE IF NOT EXISTS admission_links (tenant_id INT PRIMARY KEY, token CHAR(32) NOT NULL UNIQUE)');
  await db.raw.query('CREATE TABLE IF NOT EXISTS admissions (id INT AUTO_INCREMENT PRIMARY KEY, tenant_id INT NOT NULL, data TEXT NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, KEY(tenant_id))');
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
  res.json({ company: await companyOf(t), courses: [...new Set(p.map(x => x.name).filter(Boolean))] });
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
  await db.raw.query('INSERT INTO admissions (tenant_id,data) VALUES (?,?)', [t.id, JSON.stringify(d)]);
  res.json({ ok: true });
}));

admin.get('/', wrap(async (req, res) => {
  await setup();
  const tid = req.tenant.id || 0;
  await db.raw.query('INSERT IGNORE INTO admission_links (tenant_id,token) VALUES (?,?)', [tid, crypto.randomBytes(16).toString('hex')]);
  const [[l]] = await db.raw.query('SELECT token FROM admission_links WHERE tenant_id=?', [tid]);
  const [rows] = await db.raw.query(`SELECT id, data, DATE_FORMAT(created_at,'%d-%m-%Y') date FROM admissions WHERE tenant_id=? ORDER BY id DESC`, [tid]);
  const [pr] = await db.runAs(req.tenant, () => db.pool.query(`SELECT name FROM products WHERE COALESCE(status,'Active') <> 'Inactive' ORDER BY id`));
  res.json({ company: await companyOf(req.tenant), token: l.token, courses: [...new Set(pr.map(x => x.name).filter(Boolean))], rows: rows.map(r => ({ ...JSON.parse(r.data), id: r.id, date: r.date })) });
}));
// Admin edit: koi galti ho to record sudhaar sakte hain (date aur terms acceptance wahi rehte hain)
admin.put('/:id', wrap(async (req, res) => {
  await setup();
  const b = req.body || {}, d = {};
  FIELDS.forEach(k => { d[k] = String(b[k] || '').trim().slice(0, 300); });
  if (!d.fullName || !d.course) throw wrap.err(400, 'Enter name and course');
  if (!/^\+?[\d ]{10,15}$/.test(d.phone)) throw wrap.err(400, 'Enter a valid contact number');
  const [r] = await db.raw.query('UPDATE admissions SET data=? WHERE id=? AND tenant_id=?', [JSON.stringify(d), Number(req.params.id), req.tenant.id || 0]);
  if (!r.affectedRows) throw wrap.err(404, 'Admission not found');
  res.json({ ok: true });
}));
admin.delete('/:id', wrap(async (req, res) => {
  await setup();
  await db.raw.query('DELETE FROM admissions WHERE id=? AND tenant_id=?', [Number(req.params.id), req.tenant.id || 0]);
  res.json({ ok: true });
}));
module.exports = { open, admin };
