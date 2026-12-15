// Student login + attendance (institute). Tables global hain (tenant_id ke saath), admissions jaisa.
const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('../config/db');
const SECRET = require('../config/secret');
const wrap = require('../utils/wrap');

let ready;
const setup = () => ready || (ready = (async () => {
  await db.raw.query(`CREATE TABLE IF NOT EXISTS students (id INT AUTO_INCREMENT PRIMARY KEY, tenant_id INT NOT NULL, name VARCHAR(120) NOT NULL, phone VARCHAR(20), course VARCHAR(160),
    username VARCHAR(60) NOT NULL UNIQUE, password_hash VARCHAR(100) NOT NULL, enabled TINYINT NOT NULL DEFAULT 1, last_login DATETIME NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, KEY(tenant_id))`);
  await db.raw.query(`CREATE TABLE IF NOT EXISTS student_attendance (id INT AUTO_INCREMENT PRIMARY KEY, tenant_id INT NOT NULL, student_id INT NOT NULL, att_date DATE NOT NULL,
    marked_at DATETIME NOT NULL, UNIQUE KEY one_a_day (student_id, att_date), KEY(tenant_id, att_date))`);
  await db.raw.query('CREATE TABLE IF NOT EXISTS student_settings (tenant_id INT PRIMARY KEY, require_code TINYINT NOT NULL DEFAULT 1)');
})().catch(e => { ready = null; throw e; }));

// Roz ka class code: board par likho. Har CRM ka aur har din ka alag (SECRET se banta hai, store nahi hota)
const codeFor = async tenant => {
  const [[d]] = await db.raw.query("SELECT DATE_FORMAT(CURDATE(),'%Y-%m-%d') d");
  const h = crypto.createHmac('sha256', String(SECRET())).update(`${tenant}:${d.d}`).digest();
  return String(h.readUInt32BE(0) % 10000).padStart(4, '0');
};
const needsCode = async tenant => { const [[s]] = await db.raw.query('SELECT require_code FROM student_settings WHERE tenant_id=?', [tenant]); return !s || !!s.require_code; };
const tries = new Map(); // galat code: ek student din me 5 baar

const DAY = /^\d{4}-\d{2}-\d{2}$/, MON = /^\d{4}-\d{2}$/;
const admin = express.Router(), me = express.Router();
const tid = req => req.tenant.id || 0;
const own = async (req, id) => {
  await setup();
  const [[s]] = await db.raw.query('SELECT * FROM students WHERE id=? AND tenant_id=?', [Number(id) || 0, tid(req)]);
  if (!s) throw wrap.err(404, 'Student not found');
  return s;
};

// ---- Admin ----
admin.get('/', wrap(async (req, res) => {
  await setup();
  const date = DAY.test(req.query.date || '') ? req.query.date : null;
  const [rows] = await db.raw.query(
    `SELECT s.id, s.name, s.phone, s.course, s.username, s.enabled, DATE_FORMAT(s.last_login,'%d-%m-%Y %h:%i %p') last_login,
       DATE_FORMAT(a.marked_at,'%h:%i %p') marked_at, a.id IS NOT NULL present,
       (SELECT COUNT(*) FROM student_attendance x WHERE x.student_id=s.id AND x.att_date BETWEEN DATE_FORMAT(COALESCE(?,CURDATE()),'%Y-%m-01') AND LAST_DAY(COALESCE(?,CURDATE()))) days
     FROM students s LEFT JOIN student_attendance a ON a.student_id=s.id AND a.att_date=COALESCE(?,CURDATE())
     WHERE s.tenant_id=? ORDER BY s.name`, [date, date, date, tid(req)]);
  const [[c]] = await db.raw.query(
    `SELECT COUNT(DISTINCT att_date) n FROM student_attendance WHERE tenant_id=? AND att_date BETWEEN DATE_FORMAT(COALESCE(?,CURDATE()),'%Y-%m-01') AND LAST_DAY(COALESCE(?,CURDATE()))`, [tid(req), date, date]);
  res.json({ rows: rows.map(r => ({ ...r, present: !!r.present, enabled: !!r.enabled })), classDays: c.n, code: await codeFor(tid(req)), requireCode: await needsCode(tid(req)) });
}));

admin.post('/settings', wrap(async (req, res) => {
  await setup();
  await db.raw.query('INSERT INTO student_settings (tenant_id,require_code) VALUES (?,?) ON DUPLICATE KEY UPDATE require_code=VALUES(require_code)', [tid(req), req.body.requireCode ? 1 : 0]);
  res.json({ ok: true });
}));
admin.post('/', wrap(async (req, res) => {
  await setup();
  const b = req.body || {}, name = String(b.name || '').trim().slice(0, 120), username = String(b.username || '').trim().toLowerCase(), password = String(b.password || '');
  if (!name) throw wrap.err(400, 'Enter the student name');
  if (!/^[a-z0-9._@-]{3,60}$/.test(username)) throw wrap.err(400, 'Username: 3 to 60 letters, numbers or . _ - @');
  if (password.length < 6) throw wrap.err(400, 'Password must be at least 6 characters');
  try {
    await db.raw.query('INSERT INTO students (tenant_id,name,phone,course,username,password_hash) VALUES (?,?,?,?,?,?)',
      [tid(req), name, String(b.phone || '').trim().slice(0, 20), String(b.course || '').trim().slice(0, 160), username, await bcrypt.hash(password, 10)]);
  } catch (e) { if (e.code === 'ER_DUP_ENTRY') throw wrap.err(409, 'This username is already taken. Try another.'); throw e; }
  res.json({ ok: true });
}));

admin.post('/:id/password', wrap(async (req, res) => {
  const s = await own(req, req.params.id), pw = String(req.body.password || '');
  if (pw.length < 6) throw wrap.err(400, 'Password must be at least 6 characters');
  await db.raw.query('UPDATE students SET password_hash=? WHERE id=?', [await bcrypt.hash(pw, 10), s.id]);
  res.json({ ok: true });
}));
admin.post('/:id/enabled', wrap(async (req, res) => {
  const s = await own(req, req.params.id);
  await db.raw.query('UPDATE students SET enabled=? WHERE id=?', [req.body.enabled ? 1 : 0, s.id]);
  res.json({ ok: true });
}));
// Admin ek din ki hazri khud laga / hata sakta hai (student ne login nahi kiya ya galti se laga di)
admin.post('/:id/mark', wrap(async (req, res) => {
  const s = await own(req, req.params.id), date = DAY.test(req.body.date || '') ? req.body.date : null;
  if (req.body.present) await db.raw.query('INSERT IGNORE INTO student_attendance (tenant_id,student_id,att_date,marked_at) VALUES (?,?,COALESCE(?,CURDATE()),NOW())', [tid(req), s.id, date]);
  else await db.raw.query('DELETE FROM student_attendance WHERE student_id=? AND att_date=COALESCE(?,CURDATE())', [s.id, date]);
  res.json({ ok: true });
}));
admin.delete('/:id', wrap(async (req, res) => {
  const s = await own(req, req.params.id);
  await db.raw.query('DELETE FROM student_attendance WHERE student_id=?', [s.id]);
  await db.raw.query('DELETE FROM students WHERE id=?', [s.id]);
  res.json({ ok: true });
}));

// ---- Student (apna data, apni hazri) ----
me.get('/', wrap(async (req, res) => {
  await setup();
  const m = MON.test(req.query.month || '') ? req.query.month + '-01' : null, id = req.user.id;
  const [[s]] = await db.raw.query('SELECT name, course FROM students WHERE id=?', [id]);
  const [mine] = await db.raw.query(`SELECT DATE_FORMAT(att_date,'%Y-%m-%d') d FROM student_attendance WHERE student_id=? AND att_date BETWEEN DATE_FORMAT(COALESCE(?,CURDATE()),'%Y-%m-01') AND LAST_DAY(COALESCE(?,CURDATE()))`, [id, m, m]);
  const [[c]] = await db.raw.query(`SELECT COUNT(DISTINCT att_date) n FROM student_attendance WHERE tenant_id=? AND att_date BETWEEN DATE_FORMAT(COALESCE(?,CURDATE()),'%Y-%m-01') AND LAST_DAY(COALESCE(?,CURDATE()))`, [req.user.tenant, m, m]);
  const [[t]] = await db.raw.query(`SELECT DATE_FORMAT(CURDATE(),'%Y-%m-%d') today, (SELECT DATE_FORMAT(marked_at,'%h:%i %p') FROM student_attendance WHERE student_id=? AND att_date=CURDATE()) at`, [id]);
  res.json({ name: s.name, course: s.course, today: t.today, markedAt: t.at, dates: mine.map(x => x.d), classDays: Math.max(c.n, mine.length), needsCode: await needsCode(req.user.tenant) });
}));
me.post('/attendance', wrap(async (req, res) => {
  await setup();
  if (await needsCode(req.user.tenant)) {
    const k = `${req.user.id}:${await codeFor(0)}`; // din badalte hi key badal jaati hai
    if ((tries.get(k) || 0) >= 5) throw wrap.err(429, 'Too many wrong codes today. Please ask your trainer.');
    if (String(req.body.code || '').trim() !== await codeFor(req.user.tenant)) { tries.set(k, (tries.get(k) || 0) + 1); throw wrap.err(400, 'Wrong class code. Ask your trainer for today’s code.'); }
  }
  await db.raw.query('INSERT IGNORE INTO student_attendance (tenant_id,student_id,att_date,marked_at) VALUES (?,?,CURDATE(),NOW())', [req.user.tenant, req.user.id]);
  res.json({ ok: true });
}));

// ---- Login (auth.js yahin se check karta hai) ----
const find = async (username, password) => {
  await setup();
  const [[s]] = await db.raw.query('SELECT * FROM students WHERE username=?', [username]);
  if (!s || !(await bcrypt.compare(password, s.password_hash))) return null;
  const tenant = await db.tenantById(s.tenant_id);
  if (!tenant) throw wrap.err(403, 'This CRM is not active. Please contact support.');
  if (!s.enabled) throw wrap.err(403, 'Your login is disabled. Please contact the institute.');
  await db.raw.query('UPDATE students SET last_login=NOW() WHERE id=?', [s.id]);
  return s;
};
const get = async id => { await setup(); const [[s]] = await db.raw.query('SELECT id,tenant_id,name,username,course,enabled FROM students WHERE id=?', [id]); return s; };

module.exports = { admin, me, find, get };
