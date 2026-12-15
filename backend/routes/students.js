// Student login + attendance (institute). Tables global hain (tenant_id ke saath), admissions jaisa.
const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('../config/db');
const SECRET = require('../config/secret');
const wrap = require('../utils/wrap');
const feeSync = require('../utils/feeSync');

let ready;
const setup = () => ready || (ready = (async () => {
  await db.raw.query(`CREATE TABLE IF NOT EXISTS students (id INT AUTO_INCREMENT PRIMARY KEY, tenant_id INT NOT NULL, name VARCHAR(120) NOT NULL, phone VARCHAR(20), course VARCHAR(160),
    username VARCHAR(60) NOT NULL UNIQUE, password_hash VARCHAR(100) NOT NULL, enabled TINYINT NOT NULL DEFAULT 1, last_login DATETIME NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, KEY(tenant_id))`);
  await db.raw.query(`CREATE TABLE IF NOT EXISTS student_attendance (id INT AUTO_INCREMENT PRIMARY KEY, tenant_id INT NOT NULL, student_id INT NOT NULL, att_date DATE NOT NULL,
    marked_at DATETIME NOT NULL, UNIQUE KEY one_a_day (student_id, att_date), KEY(tenant_id, att_date))`);
  await db.raw.query('CREATE TABLE IF NOT EXISTS student_settings (tenant_id INT PRIMARY KEY, require_code TINYINT NOT NULL DEFAULT 1)');
  // Results: ek row = ek exam ka ek subject
  await db.raw.query(`CREATE TABLE IF NOT EXISTS student_results (id INT AUTO_INCREMENT PRIMARY KEY, tenant_id INT NOT NULL, student_id INT NOT NULL, exam VARCHAR(120) NOT NULL, subject VARCHAR(120) NOT NULL,
    marks DECIMAL(8,2) NOT NULL, max_marks DECIMAL(8,2) NOT NULL, exam_date DATE NULL, remarks VARCHAR(255) NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, KEY(student_id), KEY(tenant_id))`);
  for (const [c, def] of [['email', 'VARCHAR(120) NULL'], ['address', 'VARCHAR(300) NULL'], ['photo', 'LONGTEXT NULL']]) {
    const [r] = await db.raw.query('SHOW COLUMNS FROM students LIKE ?', [c]);
    if (!r.length) await db.raw.query(`ALTER TABLE students ADD COLUMN ${c} ${def}`);
  }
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

const resultRows = async id => (await db.raw.query(
  `SELECT id, exam, subject, marks, max_marks, DATE_FORMAT(exam_date,'%Y-%m-%d') exam_date, remarks FROM student_results WHERE student_id=? ORDER BY exam_date IS NULL, exam_date DESC, id`, [id]))[0]
  .map(r => ({ ...r, marks: Number(r.marks), max_marks: Number(r.max_marks) }));

// Fees: student ke phone (last 10 digit) se payments plan judte hain (phone na ho to naam se)
const last10 = v => String(v || '').replace(/\D/g, '').slice(-10);
const feesOf = async s => {
  await feeSync();
  const [plans] = await db.pool.query(`SELECT id, client, phone, for_what, total, paid, status, plan, installments, method, DATE_FORMAT(next_due,'%Y-%m-%d') next_due, next_amount FROM payments ORDER BY id DESC`);
  const ph = last10(s.phone), nm = String(s.name || '').trim().toLowerCase();
  const mine = plans.filter(x => (ph.length >= 10 && last10(x.phone) === ph) || (!last10(x.phone) && nm && String(x.client || '').trim().toLowerCase() === nm));
  let hist = [];
  if (mine.length) [hist] = await db.pool.query(`SELECT id, payment_id, receipt_no, method, reference, amount, DATE_FORMAT(paid_on,'%Y-%m-%d') paid_on FROM payment_history WHERE payment_id IN (?) ORDER BY paid_on DESC, id DESC`, [mine.map(x => x.id)]);
  const todayStr = (await db.raw.query("SELECT DATE_FORMAT(CURDATE(),'%Y-%m-%d') d"))[0][0].d;
  const out = mine.map(x => {
    const total = Number(x.total) || 0, paid = Number(x.paid) || 0, pending = Math.max(0, Math.round((total - paid) * 100) / 100);
    const state = pending <= 0 ? 'Paid' : x.next_due && x.next_due < todayStr ? 'Overdue' : paid > 0 ? 'Partly paid' : 'Pending';
    return { id: x.id, title: x.for_what || 'Course fees', plan: x.plan || '', installments: x.installments || null, total, paid, pending, state, nextDue: pending > 0 ? x.next_due : null, nextAmount: pending > 0 && x.next_amount ? Number(x.next_amount) : null,
      receipts: hist.filter(h => h.payment_id === x.id).map(h => ({ id: h.id, no: h.receipt_no, date: h.paid_on, method: h.method || '', reference: h.reference || '', amount: Number(h.amount) })) };
  });
  const sum = k => out.reduce((a, x) => a + x[k], 0);
  const due = out.filter(x => x.nextDue).sort((a, b) => a.nextDue.localeCompare(b.nextDue))[0];
  return { plans: out, total: sum('total'), paid: sum('paid'), pending: sum('pending'), nextDue: due ? due.nextDue : null, nextAmount: due ? due.nextAmount : null, overdue: out.some(x => x.state === 'Overdue') };
};

// ---- Admin ----
admin.get('/', wrap(async (req, res) => {
  await setup();
  const date = DAY.test(req.query.date || '') ? req.query.date : null;
  const [rows] = await db.raw.query(
    `SELECT s.id, s.name, s.phone, s.course, s.email, s.address, s.username, s.enabled, DATE_FORMAT(s.last_login,'%d-%m-%Y %h:%i %p') last_login,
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
// Student ki details badlo (phone se hi fees student se judti hai, isliye sahi number rakho)
admin.put('/:id', wrap(async (req, res) => {
  const s = await own(req, req.params.id), b = req.body || {}, name = String(b.name || '').trim().slice(0, 120);
  if (!name) throw wrap.err(400, 'Enter the student name');
  const email = String(b.email || '').trim().slice(0, 120);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw wrap.err(400, 'Enter a valid email');
  await db.raw.query('UPDATE students SET name=?, phone=?, course=?, email=?, address=? WHERE id=?',
    [name, String(b.phone || '').trim().slice(0, 20), String(b.course || '').trim().slice(0, 160), email || null, String(b.address || '').trim().slice(0, 300) || null, s.id]);
  res.json({ ok: true });
}));

// ---- Admin: results ----
const D = /^\d{4}-\d{2}-\d{2}$/;
admin.get('/:id/results', wrap(async (req, res) => {
  const s = await own(req, req.params.id);
  res.json(await resultRows(s.id));
}));
admin.post('/:id/results', wrap(async (req, res) => {
  const s = await own(req, req.params.id), b = req.body || {}, exam = String(b.exam || '').trim().slice(0, 120);
  const date = D.test(b.date || '') ? b.date : null, remarks = String(b.remarks || '').trim().slice(0, 255) || null;
  if (!exam) throw wrap.err(400, 'Enter the exam / test name');
  const subs = (Array.isArray(b.subjects) ? b.subjects : []).filter(x => String(x.subject || '').trim() || String(x.marks || '').trim());
  if (!subs.length) throw wrap.err(400, 'Add at least one subject with marks');
  const rows = subs.map(x => {
    const subject = String(x.subject || '').trim().slice(0, 120), marks = Number(x.marks), max = Number(x.max);
    if (!subject) throw wrap.err(400, 'Enter the subject name');
    if (!(marks >= 0) || !(max > 0)) throw wrap.err(400, `Enter valid marks for ${subject}`);
    if (marks > max) throw wrap.err(400, `${subject}: marks cannot be more than maximum marks`);
    return [tid(req), s.id, exam, subject, marks, max, date, remarks];
  });
  await db.raw.query('INSERT INTO student_results (tenant_id,student_id,exam,subject,marks,max_marks,exam_date,remarks) VALUES ?', [rows]);
  res.json({ ok: true });
}));
admin.post('/:id/results/remove', wrap(async (req, res) => {
  const s = await own(req, req.params.id), ids = (Array.isArray(req.body.ids) ? req.body.ids : []).map(Number).filter(Boolean);
  if (ids.length) await db.raw.query('DELETE FROM student_results WHERE student_id=? AND id IN (?)', [s.id, ids]);
  res.json({ ok: true });
}));

admin.delete('/:id', wrap(async (req, res) => {
  const s = await own(req, req.params.id);
  await db.raw.query('DELETE FROM student_results WHERE student_id=?', [s.id]);
  await db.raw.query('DELETE FROM student_attendance WHERE student_id=?', [s.id]);
  await db.raw.query('DELETE FROM students WHERE id=?', [s.id]);
  res.json({ ok: true });
}));

// ---- Student (apna data, apni hazri, results, fees, profile) ----
const mine = async id => { await setup(); const [[s]] = await db.raw.query('SELECT * FROM students WHERE id=?', [id]); if (!s) throw wrap.err(404, 'Student not found'); return s; };

// Ek mahine ki hazri: present dates + class wale din (jis din koi bhi student present hua / admin ne laga di)
const monthAtt = async (req, m) => {
  const id = req.user.id, tenant = req.user.tenant;
  const [[s]] = await db.raw.query("SELECT DATE_FORMAT(created_at,'%Y-%m-%d') joined FROM students WHERE id=?", [id]);
  const rng = `att_date BETWEEN DATE_FORMAT(COALESCE(?,CURDATE()),'%Y-%m-01') AND LAST_DAY(COALESCE(?,CURDATE()))`;
  const [dates] = await db.raw.query(`SELECT DATE_FORMAT(att_date,'%Y-%m-%d') d FROM student_attendance WHERE student_id=? AND ${rng}`, [id, m, m]);
  const [cls] = await db.raw.query(`SELECT DISTINCT DATE_FORMAT(att_date,'%Y-%m-%d') d FROM student_attendance WHERE tenant_id=? AND ${rng} AND att_date >= ? ORDER BY d`, [tenant, m, m, s.joined]);
  const mineD = dates.map(x => x.d), classDates = [...new Set([...cls.map(x => x.d), ...mineD])].sort();
  return { dates: mineD, classDates, classDays: classDates.length };
};

me.get('/', wrap(async (req, res) => {
  await setup();
  const m = MON.test(req.query.month || '') ? req.query.month + '-01' : null, id = req.user.id, s = await mine(id);
  const a = await monthAtt(req, m);
  const [[t]] = await db.raw.query(`SELECT DATE_FORMAT(CURDATE(),'%Y-%m-%d') today, (SELECT DATE_FORMAT(marked_at,'%h:%i %p') FROM student_attendance WHERE student_id=? AND att_date=CURDATE()) at`, [id]);
  // Joining se aaj tak ki poori hazri
  const [[all]] = await db.raw.query(`SELECT (SELECT COUNT(*) FROM student_attendance WHERE student_id=?) present,
    (SELECT COUNT(DISTINCT att_date) FROM student_attendance WHERE tenant_id=? AND att_date >= DATE(?)) days`, [id, req.user.tenant, s.created_at]);
  res.json({ name: s.name, course: s.course, today: t.today, markedAt: t.at, ...a, totalPresent: all.present, totalDays: Math.max(all.days, all.present), needsCode: await needsCode(req.user.tenant) });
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

me.get('/results', wrap(async (req, res) => { await setup(); res.json({ rows: await resultRows(req.user.id) }); }));
me.get('/fees', wrap(async (req, res) => { res.json(await feesOf(await mine(req.user.id))); }));

// Home screen: ek hi call me sab kuch
me.get('/dashboard', wrap(async (req, res) => {
  const s = await mine(req.user.id), id = s.id, tenant = req.user.tenant;
  const a = await monthAtt(req, null);
  const [[t]] = await db.raw.query(`SELECT DATE_FORMAT(CURDATE(),'%Y-%m-%d') today, (SELECT DATE_FORMAT(marked_at,'%h:%i %p') FROM student_attendance WHERE student_id=? AND att_date=CURDATE()) at`, [id]);
  // Pichhle 7 din
  const [wk] = await db.raw.query(`SELECT DATE_FORMAT(att_date,'%Y-%m-%d') d, MAX(student_id=?) me FROM student_attendance WHERE tenant_id=? AND att_date BETWEEN DATE_SUB(CURDATE(), INTERVAL 6 DAY) AND CURDATE() GROUP BY att_date`, [id, tenant]);
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(t.today + 'T00:00:00'); d.setDate(d.getDate() - (6 - i));
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, r = wk.find(x => x.d === k);
    return { d: k, label: d.toLocaleDateString('en-IN', { weekday: 'short' }), day: d.getDate(), state: !r ? 'none' : r.me ? 'present' : 'absent' };
  });
  const res2 = await resultRows(id);
  const last = res2.length ? res2.filter(r => r.exam === res2[0].exam && r.exam_date === res2[0].exam_date) : [];
  const got = last.reduce((x, r) => x + r.marks, 0), max = last.reduce((x, r) => x + r.max_marks, 0);
  let fees = null;
  try { fees = await feesOf(s); } catch (e) { console.error(e); }
  res.json({ name: s.name, course: s.course, photo: s.photo || '', today: t.today, markedAt: t.at, needsCode: await needsCode(tenant),
    month: { present: a.dates.length, classDays: a.classDays }, week,
    fees: fees && { total: fees.total, paid: fees.paid, pending: fees.pending, nextDue: fees.nextDue, nextAmount: fees.nextAmount, overdue: fees.overdue, plans: fees.plans.length },
    result: last.length ? { exam: last[0].exam, date: last[0].exam_date, got, max, pct: max ? Math.round(got * 1000 / max) / 10 : 0, subjects: last.map(r => ({ subject: r.subject, marks: r.marks, max: r.max_marks })), exams: new Set(res2.map(r => r.exam + '|' + r.exam_date)).size } : null });
}));

// Profile: dekhna, email / address / photo badalna, password badalna (naam, phone, course institute badalta hai)
const prof = s => ({ id: s.id, name: s.name, username: s.username, phone: s.phone || '', course: s.course || '', email: s.email || '', address: s.address || '', photo: s.photo || '', joined: s.created_at, lastLogin: s.last_login });
me.get('/profile', wrap(async (req, res) => res.json(prof(await mine(req.user.id)))));
me.put('/profile', wrap(async (req, res) => {
  const s = await mine(req.user.id), b = req.body || {}, d = {};
  if ('email' in b) {
    d.email = String(b.email || '').trim().slice(0, 120) || null;
    if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) throw wrap.err(400, 'Please enter a valid email');
  }
  if ('address' in b) d.address = String(b.address || '').trim().slice(0, 300) || null;
  if ('photo' in b) {
    const p = String(b.photo || '');
    if (p && !/^data:image\//.test(p)) throw wrap.err(400, 'Please choose an image');
    if (p.length > 3000000) throw wrap.err(400, 'Photo is too large');
    d.photo = p || null;
  }
  if (Object.keys(d).length) await db.raw.query('UPDATE students SET ? WHERE id=?', [d, s.id]);
  res.json(prof(await mine(s.id)));
}));
me.post('/password', wrap(async (req, res) => {
  const s = await mine(req.user.id), cur = String(req.body.current || ''), next = String(req.body.next || '');
  if (next.length < 6) throw wrap.err(400, 'New password must be at least 6 characters');
  if (!(await bcrypt.compare(cur, s.password_hash))) throw wrap.err(400, 'Current password is wrong');
  await db.raw.query('UPDATE students SET password_hash=? WHERE id=?', [await bcrypt.hash(next, 10), s.id]);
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
