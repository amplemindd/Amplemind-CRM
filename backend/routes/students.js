// Student login + attendance (institute). Tables global hain (tenant_id ke saath), admissions jaisa.
const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('../config/db');
const SECRET = require('../config/secret');
const fileCheck = require('../utils/fileCheck');
const wrap = require('../utils/wrap');
const recycle = require('../utils/recycle');
const notify = require('../utils/notify');
const wa = require('../utils/whatsapp');

let ready;
const setup = () => ready || (ready = (async () => {
  await db.raw.query(`CREATE TABLE IF NOT EXISTS students (id INT AUTO_INCREMENT PRIMARY KEY, tenant_id INT NOT NULL, name VARCHAR(120) NOT NULL, phone VARCHAR(20), course VARCHAR(160),
    username VARCHAR(60) NOT NULL UNIQUE, password_hash VARCHAR(100) NOT NULL, enabled TINYINT NOT NULL DEFAULT 1, last_login DATETIME NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, KEY(tenant_id))`);
  await db.raw.query(`CREATE TABLE IF NOT EXISTS student_attendance (id INT AUTO_INCREMENT PRIMARY KEY, tenant_id INT NOT NULL, student_id INT NOT NULL, att_date DATE NOT NULL,
    marked_at DATETIME NOT NULL, UNIQUE KEY one_a_day (student_id, att_date), KEY(tenant_id, att_date))`);
  await db.raw.query(`CREATE TABLE IF NOT EXISTS student_results (id INT AUTO_INCREMENT PRIMARY KEY, tenant_id INT NOT NULL, student_id INT NOT NULL, title VARCHAR(160) NOT NULL,
    marks DECIMAL(8,2) NOT NULL, total DECIMAL(8,2) NOT NULL, grade VARCHAR(12), exam_date DATE NOT NULL, remarks VARCHAR(255), created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, KEY(student_id))`);
  await db.raw.query(`CREATE TABLE IF NOT EXISTS assignments (id INT AUTO_INCREMENT PRIMARY KEY, tenant_id INT NOT NULL, title VARCHAR(160) NOT NULL, details TEXT, course VARCHAR(160) NOT NULL DEFAULT '',
    due_date DATE NULL, link VARCHAR(500) NOT NULL DEFAULT '', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, KEY(tenant_id))`);
  await db.raw.query(`CREATE TABLE IF NOT EXISTS assignment_submissions (id INT AUTO_INCREMENT PRIMARY KEY, tenant_id INT NOT NULL, assignment_id INT NOT NULL, student_id INT NOT NULL, note TEXT,
    link VARCHAR(500) NOT NULL DEFAULT '', submitted_at DATETIME NOT NULL, remarks VARCHAR(255) NOT NULL DEFAULT '', UNIQUE KEY one_each (assignment_id, student_id))`);
  await db.raw.query(`CREATE TABLE IF NOT EXISTS assignment_files (id INT AUTO_INCREMENT PRIMARY KEY, tenant_id INT NOT NULL, assignment_id INT NOT NULL, student_id INT NOT NULL, name VARCHAR(120) NOT NULL DEFAULT '', data MEDIUMTEXT NOT NULL, KEY(assignment_id, student_id))`);
  await db.raw.query('ALTER TABLE assignments ADD COLUMN owner_student INT NOT NULL DEFAULT 0').catch(e => { if (e.code !== 'ER_DUP_FIELDNAME') throw e; });
  await db.raw.query('ALTER TABLE students ADD COLUMN photo MEDIUMTEXT NULL').catch(e => { if (e.code !== 'ER_DUP_FIELDNAME') throw e; });
  await db.raw.query('CREATE TABLE IF NOT EXISTS student_settings (tenant_id INT PRIMARY KEY, require_code TINYINT NOT NULL DEFAULT 1)');
  // Self registration: naya student pending rehta hai jab tak admin approve na kare (ya auto-approve on ho)
  await db.raw.query('ALTER TABLE students ADD COLUMN pending TINYINT NOT NULL DEFAULT 0').catch(e => { if (e.code !== 'ER_DUP_FIELDNAME') throw e; });
  await db.raw.query('ALTER TABLE student_settings ADD COLUMN auto_approve TINYINT NOT NULL DEFAULT 0').catch(e => { if (e.code !== 'ER_DUP_FIELDNAME') throw e; });
  await db.raw.query('ALTER TABLE student_settings ADD COLUMN reg_courses TEXT NULL').catch(e => { if (e.code !== 'ER_DUP_FIELDNAME') throw e; });
  await db.raw.query('CREATE TABLE IF NOT EXISTS admission_links (tenant_id INT PRIMARY KEY, token CHAR(32) NOT NULL UNIQUE)'); // admission wala hi link: ek institute ka ek link
})().catch(e => { ready = null; throw e; }));

// Roz ka class code: board par likho. Har CRM ka aur har din ka alag (SECRET se banta hai, store nahi hota)
const codeFor = async tenant => {
  const [[d]] = await db.raw.query("SELECT DATE_FORMAT(CURDATE(),'%Y-%m-%d') d");
  const h = crypto.createHmac('sha256', String(SECRET())).update(`${tenant}:${d.d}`).digest();
  return String(h.readUInt32BE(0) % 10000).padStart(4, '0');
};
const needsCode = async tenant => { const [[s]] = await db.raw.query('SELECT require_code FROM student_settings WHERE tenant_id=?', [tenant]); return !s || !!s.require_code; };
const autoApproves = async tenant => { const [[s]] = await db.raw.query('SELECT auto_approve FROM student_settings WHERE tenant_id=?', [tenant]); return !!(s && s.auto_approve); };
// Registration form me kaun se courses dikhen: admin ki chuni list, nahi to ye default
const DEFAULT_COURSES = ['Full Stack Developer', 'Data Scientist', 'DevOps Engineer', 'SAP Engineer', 'Software Tester', 'IOS Developer'];
const regCourses = async tenant => {
  const [[x]] = await db.raw.query('SELECT reg_courses FROM student_settings WHERE tenant_id=?', [tenant]);
  if (x && x.reg_courses != null) { try { const a = JSON.parse(x.reg_courses); if (Array.isArray(a)) return a; } catch (e) { /* default */ } } // admin ne ek baar save kiya to wahi list (khali bhi)
  return DEFAULT_COURSES;
};
const tries = new Map(); // galat code: ek student din me 5 baar

const DAY = /^\d{4}-\d{2}-\d{2}$/, MON = /^\d{4}-\d{2}$/;
const admin = express.Router(), me = express.Router(), open = express.Router();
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
    `SELECT s.id, s.name, s.phone, s.course, s.username, s.photo, s.enabled, s.pending, DATE_FORMAT(s.last_login,'%d-%m-%Y %h:%i %p') last_login,
       DATE_FORMAT(a.marked_at,'%h:%i %p') marked_at, a.id IS NOT NULL present,
       (SELECT COUNT(*) FROM student_attendance x WHERE x.student_id=s.id AND x.att_date BETWEEN DATE_FORMAT(COALESCE(?,CURDATE()),'%Y-%m-01') AND LAST_DAY(COALESCE(?,CURDATE()))) days
     FROM students s LEFT JOIN student_attendance a ON a.student_id=s.id AND a.att_date=COALESCE(?,CURDATE())
     WHERE s.tenant_id=? ORDER BY s.name`, [date, date, date, tid(req)]);
  const [[c]] = await db.raw.query(
    `SELECT COUNT(DISTINCT att_date) n FROM student_attendance WHERE tenant_id=? AND att_date BETWEEN DATE_FORMAT(COALESCE(?,CURDATE()),'%Y-%m-01') AND LAST_DAY(COALESCE(?,CURDATE()))`, [tid(req), date, date]);
  await db.raw.query('INSERT IGNORE INTO admission_links (tenant_id,token) VALUES (?,?)', [tid(req), crypto.randomBytes(16).toString('hex')]);
  const [[l]] = await db.raw.query('SELECT token FROM admission_links WHERE tenant_id=?', [tid(req)]);
  res.json({ rows: rows.map(r => ({ ...r, present: !!r.present, enabled: !!r.enabled, pending: !!r.pending })), classDays: c.n, code: await codeFor(tid(req)), requireCode: await needsCode(tid(req)), token: l.token, autoApprove: await autoApproves(tid(req)), regCourses: await regCourses(tid(req)) });
}));

// Results: admin har student ke exam / test ke marks daalta hai
admin.get('/:id/results', wrap(async (req, res) => {
  const s = await own(req, req.params.id);
  const [rows] = await db.raw.query(`SELECT id,title,marks,total,grade,DATE_FORMAT(exam_date,'%Y-%m-%d') exam_date,remarks FROM student_results WHERE student_id=? ORDER BY exam_date DESC, id DESC`, [s.id]);
  res.json(rows.map(r => ({ ...r, marks: Number(r.marks), total: Number(r.total) })));
}));
admin.post('/:id/results', wrap(async (req, res) => {
  const s = await own(req, req.params.id), b = req.body || {}, marks = Number(b.marks), total = Number(b.total), title = String(b.title || '').trim().slice(0, 160);
  if (!title) throw wrap.err(400, 'Enter the exam or test name');
  if (!(total > 0) || !(marks >= 0) || marks > total) throw wrap.err(400, 'Marks must be between 0 and the total marks');
  if (!DAY.test(b.date || '')) throw wrap.err(400, 'Choose the exam date');
  await db.raw.query('INSERT INTO student_results (tenant_id,student_id,title,marks,total,grade,exam_date,remarks) VALUES (?,?,?,?,?,?,?,?)',
    [tid(req), s.id, title, marks, total, String(b.grade || '').trim().slice(0, 12), b.date, String(b.remarks || '').trim().slice(0, 255)]);
  res.json({ ok: true });
}));
admin.delete('/results/:rid', wrap(async (req, res) => {
  await setup();
  await recycle.trash(req, 'student_results', [['student_results', 'id=? AND tenant_id=?', [Number(req.params.rid) || 0, tid(req)]]]);
  res.json({ ok: true });
}));
admin.post('/settings', wrap(async (req, res) => {
  await setup();
  if ('autoApprove' in req.body) await db.raw.query('INSERT INTO student_settings (tenant_id,auto_approve) VALUES (?,?) ON DUPLICATE KEY UPDATE auto_approve=VALUES(auto_approve)', [tid(req), req.body.autoApprove ? 1 : 0]);
  if ('regCourses' in req.body) {
    const list = [...new Set((Array.isArray(req.body.regCourses) ? req.body.regCourses : []).map(x => String(x || '').trim().slice(0, 160)).filter(Boolean))].slice(0, 40);
    await db.raw.query('INSERT INTO student_settings (tenant_id,reg_courses) VALUES (?,?) ON DUPLICATE KEY UPDATE reg_courses=VALUES(reg_courses)', [tid(req), JSON.stringify(list)]);
  }
  if ('requireCode' in req.body) await db.raw.query('INSERT INTO student_settings (tenant_id,require_code) VALUES (?,?) ON DUPLICATE KEY UPDATE require_code=VALUES(require_code)', [tid(req), req.body.requireCode ? 1 : 0]);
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
  wa.studentLogin(req.tenant, { name, phone: b.phone, username }); // WhatsApp (ON ho tabhi). Password kabhi nahi jata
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
  await db.raw.query('UPDATE students SET enabled=?, pending=0 WHERE id=?', [req.body.enabled ? 1 : 0, s.id]);
  res.json({ ok: true });
}));
// Self-registered student ko approve karo (login chalu). Reject = delete route.
admin.post('/:id/approve', wrap(async (req, res) => {
  const s = await own(req, req.params.id);
  await db.raw.query('UPDATE students SET enabled=1, pending=0 WHERE id=?', [s.id]);
  if (s.pending) wa.studentLogin(req.tenant, { name: s.name, phone: s.phone, username: s.username }); // approve hone par welcome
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
  // Student ke saath uski hazri, results aur submissions bhi bin me (restore par sab wapas)
  await recycle.trash(req, 'students', [['students', 'id=?', [s.id]],
    ...['student_attendance', 'student_results', 'assignment_submissions', 'assignment_files'].map(t => [t, 'student_id=?', [s.id], 'student_id'])]);
  res.json({ ok: true });
}));

// ---- Assignments: admin deta hai, course wale students ko dikhta hai ----
const url = v => { const t = String(v || '').trim().slice(0, 500); if (t && !/^https?:\/\/\S+$/i.test(t)) throw wrap.err(400, 'Link must start with http:// or https://'); return t; };
// owner_student > 0 = student ne khud direct submit kiya (sirf wahi student + admin dekhte hain)
// Submission ke saath photos (max 6). keep = purani file ids jo rakhni hain (undefined = kuch mat hatao)
const MAXPIC = 6;
const saveFiles = async (s, aid, files, keep) => {
  const add = (Array.isArray(files) ? files : []).slice(0, MAXPIC);
  if (Array.isArray(keep)) {
    const ids = keep.map(Number).filter(Boolean);
    await db.raw.query(`DELETE FROM assignment_files WHERE assignment_id=? AND student_id=? ${ids.length ? 'AND id NOT IN (?)' : ''}`, ids.length ? [aid, s.id, ids] : [aid, s.id]);
  }
  const [[c]] = await db.raw.query('SELECT COUNT(*) n FROM assignment_files WHERE assignment_id=? AND student_id=?', [aid, s.id]);
  if (c.n + add.length > MAXPIC) throw wrap.err(400, `You can attach up to ${MAXPIC} photos`);
  for (const f of add) {
    const data = fileCheck('Photo', f && f.data);
    if (!data.startsWith('data:image/')) throw wrap.err(400, 'Only photos (JPG / PNG) can be attached');
    await db.raw.query('INSERT INTO assignment_files (tenant_id,assignment_id,student_id,name,data) VALUES (?,?,?,?,?)', [s.tenant_id, aid, s.id, String(f.name || 'photo').slice(0, 120), data]);
  }
};
const filesOf = async (aid, sid) => { const [r] = await db.raw.query('SELECT id,name,data FROM assignment_files WHERE assignment_id=? AND student_id=? ORDER BY id', [aid, sid]); return r; };
const eligible = (a, s) => a.owner_student ? Number(a.owner_student) === s.id : (!a.course || norm(a.course) === norm(s.course));
// Admin: ek student ki fees ek jagah (plan + receipts) taaki yahin se payment aur receipt ho sake
admin.get('/:id(\\d+)/fees', wrap(async (req, res) => {
  const s = await own(req, req.params.id);
  await require('../utils/feeSync')().catch(() => {});
  const [plans] = await db.pool.query(`SELECT id,client,phone,for_what,total,paid,status,plan,installments,DATE_FORMAT(next_due,'%Y-%m-%d') next_due,next_amount FROM payments ORDER BY id DESC`);
  const mineP = plans.filter(p => mine(s, p));
  let rc = [];
  if (mineP.length) [rc] = await db.pool.query(`SELECT id,payment_id,receipt_no,method,reference,amount,DATE_FORMAT(paid_on,'%Y-%m-%d') paid_on FROM payment_history WHERE payment_id IN (?) ORDER BY paid_on DESC, id DESC`, [mineP.map(p => p.id)]);
  res.json({ student: { name: s.name, phone: s.phone || '', course: s.course || '' },
    plans: mineP.map(p => ({ ...p, total: Number(p.total), paid: Number(p.paid), next_amount: Number(p.next_amount) || 0, receipts: rc.filter(r => r.payment_id === p.id).map(r => ({ ...r, amount: Number(r.amount) })) })) });
}));
admin.get('/assignments/list', wrap(async (req, res) => {
  await setup();
  const [rows] = await db.raw.query(`SELECT a.id, a.title, a.details, a.course, a.link, a.owner_student, (SELECT name FROM students WHERE id=a.owner_student) by_name, DATE_FORMAT(a.due_date,'%Y-%m-%d') due, DATE_FORMAT(a.created_at,'%d %b %Y') created,
      (SELECT COUNT(*) FROM assignment_submissions x WHERE x.assignment_id=a.id) submitted FROM assignments a WHERE a.tenant_id=? ORDER BY a.id DESC`, [tid(req)]);
  const [st] = await db.raw.query('SELECT id, course FROM students WHERE tenant_id=? AND enabled=1', [tid(req)]);
  res.json(rows.map(a => ({ ...a, own: a.owner_student > 0, total: st.filter(s => eligible(a, s)).length })));
}));
admin.post('/assignments', wrap(async (req, res) => {
  await setup();
  const b = req.body || {}, title = String(b.title || '').trim().slice(0, 160);
  if (!title) throw wrap.err(400, 'Enter the assignment title');
  if (b.due && !DAY.test(b.due)) throw wrap.err(400, 'Choose a valid due date');
  await db.raw.query('INSERT INTO assignments (tenant_id,title,details,course,due_date,link) VALUES (?,?,?,?,?,?)',
    [tid(req), title, String(b.details || '').slice(0, 5000), String(b.course || '').trim().slice(0, 160), b.due || null, url(b.link)]);
  wa.assignmentNotice(tid(req), { title, due: b.due, course: String(b.course || '').trim() }); // WhatsApp (ON ho tabhi)
  res.json({ ok: true });
}));
admin.get('/assignments/:id', wrap(async (req, res) => {
  await setup();
  const [[a]] = await db.raw.query('SELECT * FROM assignments WHERE id=? AND tenant_id=?', [Number(req.params.id) || 0, tid(req)]);
  if (!a) throw wrap.err(404, 'Assignment not found');
  const [st] = await db.raw.query('SELECT id,name,course FROM students WHERE tenant_id=? ORDER BY name', [tid(req)]);
  const [sub] = await db.raw.query(`SELECT student_id,note,link,remarks,DATE_FORMAT(submitted_at,'%d %b %Y %h:%i %p') at FROM assignment_submissions WHERE assignment_id=?`, [a.id]);
  const [pics] = await db.raw.query('SELECT id,student_id,name,data FROM assignment_files WHERE assignment_id=? ORDER BY id', [a.id]);
  res.json(st.filter(s => eligible(a, s)).map(s => { const x = sub.find(y => y.student_id === s.id); return { id: s.id, name: s.name, submitted: !!x, note: x ? x.note : '', link: x ? x.link : '', at: x ? x.at : '', remarks: x ? x.remarks : '', files: pics.filter(p => p.student_id === s.id) }; }));
}));
admin.post('/assignments/:id/review', wrap(async (req, res) => {
  await setup();
  await db.raw.query('UPDATE assignment_submissions SET remarks=? WHERE assignment_id=? AND student_id=? AND tenant_id=?', [String(req.body.remarks || '').slice(0, 255), Number(req.params.id) || 0, Number(req.body.student_id) || 0, tid(req)]);
  res.json({ ok: true });
}));
// Assignment + uske submissions aur photos ek saath bin me
const trashAssignment = (req, id, tenant) => recycle.trash(req, 'assignments', [['assignments', 'id=? AND tenant_id=?', [id, tenant]],
  ...['assignment_files', 'assignment_submissions'].map(t => [t, 'assignment_id=? AND tenant_id=?', [id, tenant], 'assignment_id'])]);
admin.delete('/assignments/:id', wrap(async (req, res) => {
  await setup();
  const id = Number(req.params.id) || 0;
  await trashAssignment(req, id, tid(req));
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
  const [rec] = await db.raw.query(`SELECT DATE_FORMAT(att_date,'%Y-%m-%d') d FROM student_attendance WHERE student_id=? AND att_date >= CURDATE() - INTERVAL 6 DAY`, [id]);
  const [[all]] = await db.raw.query('SELECT COUNT(*) mine, (SELECT COUNT(DISTINCT att_date) FROM student_attendance WHERE tenant_id=?) classes FROM student_attendance WHERE student_id=?', [req.user.tenant, id]);
  const [[co]] = await db.pool.query('SELECT name, logo FROM company_profile ORDER BY id LIMIT 1').catch(() => [[]]);
  res.json({ institute: { name: (co && co.name) || '', logo: (co && co.logo) || '' }, recent: rec.map(x => x.d), overall: { days: all.mine, classDays: Math.max(all.classes, all.mine) }, name: s.name, course: s.course, today: t.today, markedAt: t.at, dates: mine.map(x => x.d), classDays: Math.max(c.n, mine.length), needsCode: await needsCode(req.user.tenant) });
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

// Fees / profile: student ko uske naam ya phone se judi fee plans aur receipts dikhte hain
const norm = v => String(v || '').trim().toLowerCase(), tail = v => String(v || '').replace(/\D/g, '').slice(-10);
const mine = (s, r) => norm(r.client) === norm(s.name) || (tail(s.phone).length === 10 && tail(r.phone) === tail(s.phone));
const student = async id => { const [[s]] = await db.raw.query('SELECT id,tenant_id,name,phone,course,username,enabled FROM students WHERE id=?', [id]); return s; };
me.get('/assignments', wrap(async (req, res) => {
  await setup();
  const s = await student(req.user.id);
  const [rows] = await db.raw.query(`SELECT a.id,a.title,a.details,a.course,a.link,a.owner_student,DATE_FORMAT(a.due_date,'%Y-%m-%d') due,DATE_FORMAT(a.created_at,'%d %b %Y') created,
      x.note mynote, x.link mylink, x.remarks, DATE_FORMAT(x.submitted_at,'%d %b %Y %h:%i %p') submitted_at, x.id IS NOT NULL submitted
    FROM assignments a LEFT JOIN assignment_submissions x ON x.assignment_id=a.id AND x.student_id=? WHERE a.tenant_id=? ORDER BY a.due_date IS NULL, a.due_date, a.id DESC`, [s.id, s.tenant_id]);
  const [pics] = await db.raw.query('SELECT id,assignment_id,name,data FROM assignment_files WHERE student_id=? AND tenant_id=? ORDER BY id', [s.id, s.tenant_id]);
  res.json(rows.filter(a => eligible(a, s)).map(a => ({ ...a, own: a.owner_student > 0, submitted: !!a.submitted, myfiles: pics.filter(p => p.assignment_id === a.id) })));
}));
// Trainer ne assignment nahi diya / zubani bola: student khud apna kaam direct submit kar sakta hai
me.post('/assignments/direct', wrap(async (req, res) => {
  await setup();
  const s = await student(req.user.id), b = req.body || {}, title = String(b.title || '').trim().slice(0, 160), note = String(b.note || '').trim().slice(0, 3000), link = url(b.link);
  if (!title) throw wrap.err(400, 'Enter a title for your work');
  const nf = Array.isArray(b.files) ? b.files.length : 0;
  if (!note && !link && !nf) throw wrap.err(400, 'Write a short note, paste a link or attach a photo');
  const [r] = await db.raw.query('INSERT INTO assignments (tenant_id,title,details,course,link,owner_student) VALUES (?,?,?,?,?,?)', [s.tenant_id, title, '', String(s.course || '').slice(0, 160), '', s.id]);
  try { await saveFiles(s, r.insertId, b.files); } catch (e) { await db.raw.query('DELETE FROM assignments WHERE id=?', [r.insertId]); await db.raw.query('DELETE FROM assignment_files WHERE assignment_id=?', [r.insertId]); throw e; }
  await db.raw.query('INSERT INTO assignment_submissions (tenant_id,assignment_id,student_id,note,link,submitted_at) VALUES (?,?,?,?,?,NOW())', [s.tenant_id, r.insertId, s.id, note, link]);
  res.json({ ok: true });
}));
me.delete('/assignments/:id', wrap(async (req, res) => {
  await setup();
  const s = await student(req.user.id), id = Number(req.params.id) || 0;
  const [[a]] = await db.raw.query('SELECT id FROM assignments WHERE id=? AND tenant_id=? AND owner_student=?', [id, s.tenant_id, s.id]);
  if (!a) throw wrap.err(404, 'You can only remove your own direct submissions');
  await trashAssignment(req, id, s.tenant_id);
  res.json({ ok: true });
}));
me.post('/assignments/:id/submit', wrap(async (req, res) => {
  await setup();
  const s = await student(req.user.id), b = req.body || {}, note = String(b.note || '').trim().slice(0, 3000), link = url(b.link);
  const [[a]] = await db.raw.query('SELECT * FROM assignments WHERE id=? AND tenant_id=?', [Number(req.params.id) || 0, s.tenant_id]);
  if (!a || !eligible(a, s)) throw wrap.err(404, 'Assignment not found');
  const nf = Array.isArray(b.files) ? b.files.length : 0, kept = Array.isArray(b.keep) ? b.keep.length : 0;
  if (!note && !link && !nf && !kept) throw wrap.err(400, 'Write a short note, paste a link or attach a photo');
  await saveFiles(s, a.id, b.files, b.keep || []);
  await db.raw.query(`INSERT INTO assignment_submissions (tenant_id,assignment_id,student_id,note,link,submitted_at) VALUES (?,?,?,?,?,NOW())
    ON DUPLICATE KEY UPDATE note=VALUES(note), link=VALUES(link), submitted_at=NOW()`, [s.tenant_id, a.id, s.id, note, link]);
  res.json({ ok: true });
}));
// Institute ke notices (admin ke Announcements page se)
me.get('/notices', wrap(async (req, res) => {
  const [rows] = await db.pool.query("SELECT id, title, message, DATE_FORMAT(posted_on,'%d %b %Y') posted_on FROM announcements ORDER BY posted_on DESC, id DESC LIMIT 20");
  res.json(rows);
}));
me.get('/results', wrap(async (req, res) => {
  await setup();
  const [rows] = await db.raw.query(`SELECT id,title,marks,total,grade,DATE_FORMAT(exam_date,'%d %b %Y') date,remarks FROM student_results WHERE student_id=? ORDER BY exam_date DESC, id DESC`, [req.user.id]);
  res.json(rows.map(r => ({ ...r, marks: Number(r.marks), total: Number(r.total) })));
}));
me.get('/fees', wrap(async (req, res) => {
  const s = await student(req.user.id);
  await require('../utils/feeSync')().catch(() => {});
  const [plans] = await db.pool.query(`SELECT client,phone,for_what,total,paid,status,DATE_FORMAT(next_due,'%d %b %Y') next_due,next_amount FROM payments`);
  const [rc] = await db.pool.query(`SELECT receipt_no,client,phone,for_what,method,reference,amount,DATE_FORMAT(paid_on,'%d %b %Y') paid_on,DATE_FORMAT(paid_on,'%Y-%m-%d') paid_iso FROM payment_history ORDER BY paid_on DESC, id DESC`);
  res.json({
    plans: plans.filter(p => mine(s, p)).map(p => ({ ...p, total: Number(p.total), paid: Number(p.paid), next_amount: Number(p.next_amount) || 0 })),
    receipts: rc.filter(p => mine(s, p)).map(p => ({ ...p, amount: Number(p.amount) })),
  });
}));
me.get('/profile', wrap(async (req, res) => {
  await setup();
  const s = await student(req.user.id);
  let form = {};
  try {
    const [rows] = await db.raw.query('SELECT data FROM admissions WHERE tenant_id=? ORDER BY id DESC', [s.tenant_id]);
    const hit = rows.map(r => JSON.parse(r.data)).find(d => norm(d.fullName) === norm(s.name) || (tail(s.phone).length === 10 && tail(d.phone) === tail(s.phone)));
    if (hit) form = hit;
  } catch (e) { /* admission table abhi bana nahi */ }
  const [[ph]] = await db.raw.query('SELECT photo FROM students WHERE id=?', [s.id]);
  res.json({ name: s.name, phone: s.phone, course: s.course, username: s.username, form, photo: (ph && ph.photo) || '' });
}));
// Profile photo: browser 256x256 JPEG bana kar bhejta hai (~20 KB)
me.post('/photo', wrap(async (req, res) => {
  await setup();
  const p = String(req.body.photo || '');
  if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p) || p.length > 300000) throw wrap.err(400, 'Please choose a smaller photo (JPEG).');
  await db.raw.query('UPDATE students SET photo=? WHERE id=?', [p, req.user.id]);
  res.json({ ok: true });
}));
me.delete('/photo', wrap(async (req, res) => { await setup(); await db.raw.query('UPDATE students SET photo=NULL WHERE id=?', [req.user.id]); res.json({ ok: true }); }));
me.post('/password', wrap(async (req, res) => {
  await setup();
  const [[s]] = await db.raw.query('SELECT password_hash FROM students WHERE id=?', [req.user.id]), pw = String(req.body.password || '');
  if (!(await bcrypt.compare(String(req.body.current || ''), s.password_hash))) throw wrap.err(400, 'Current password is wrong');
  if (pw.length < 6) throw wrap.err(400, 'New password must be at least 6 characters');
  await db.raw.query('UPDATE students SET password_hash=? WHERE id=?', [await bcrypt.hash(pw, 10), req.user.id]);
  res.json({ ok: true });
}));

// ---- Public: student khud register kare (institute ke link se, bina login) ----
const hits = new Map(); // ek IP se ghante me max 20 registration (institute ka ek hi WiFi hota hai)
const byToken = async token => {
  await setup();
  const [[l]] = await db.raw.query('SELECT tenant_id FROM admission_links WHERE token=?', [String(token || '')]);
  const t = l && await db.tenantById(l.tenant_id);
  if (!t) throw wrap.err(404, 'This registration link is not valid. Please ask your institute for the correct link.');
  return t;
};
const coursesOf = t => db.runAs(t, async () => { const [p] = await db.pool.query(`SELECT name FROM products WHERE COALESCE(status,'Active') <> 'Inactive' ORDER BY id`); return [...new Set(p.map(x => x.name).filter(Boolean))]; });
open.get('/:token', wrap(async (req, res) => {
  const t = await byToken(req.params.token);
  const [[c]] = await db.runAs(t, () => db.pool.query('SELECT name, logo FROM company_profile ORDER BY id LIMIT 1')).catch(() => [[]]);
  res.json({ institute: { name: (c && c.name) || (t.id ? t.name : ''), logo: (c && c.logo) || '' }, courses: await regCourses(t.id || 0), autoApprove: await autoApproves(t.id || 0) });
}));
open.post('/:token/register', wrap(async (req, res) => {
  const t = await byToken(req.params.token), b = req.body || {}, tenant = t.id || 0;
  let h = hits.get(req.ip);
  if (!h || Date.now() - h.at > 3600000) hits.set(req.ip, h = { n: 0, at: Date.now() });
  if (++h.n > 20) throw wrap.err(429, 'Too many attempts. Please try again later.');
  const name = String(b.name || '').trim().slice(0, 120), phone = String(b.phone || '').trim(), course = String(b.course || '').trim().slice(0, 160);
  const username = String(b.username || '').trim().toLowerCase(), password = String(b.password || '');
  if (!name) throw wrap.err(400, 'Enter your full name');
  if (!/^\+?[\d ]{10,15}$/.test(phone)) throw wrap.err(400, 'Enter a valid mobile number');
  const courses = await regCourses(tenant);
  if (courses.length && !courses.includes(course)) throw wrap.err(400, 'Choose your course');
  if (!/^[a-z0-9._@-]{3,60}$/.test(username)) throw wrap.err(400, 'Username: 3 to 60 letters, numbers or . _ - @');
  if (password.length < 6) throw wrap.err(400, 'Password must be at least 6 characters');
  const auto = await autoApproves(tenant);
  try {
    await db.raw.query('INSERT INTO students (tenant_id,name,phone,course,username,password_hash,enabled,pending) VALUES (?,?,?,?,?,?,?,?)',
      [tenant, name, phone.slice(0, 20), course, username, await bcrypt.hash(password, 10), auto ? 1 : 0, auto ? 0 : 1]);
  } catch (e) { if (e.code === 'ER_DUP_ENTRY') throw wrap.err(409, 'This username is already taken. Try another.'); throw e; }
  await db.runAs(t, () => notify({ to_role: 'admin', kind: 'student', title: auto ? `New student joined: ${name}` : `New student registration: ${name}`, body: auto ? course : 'Waiting for your approval', link: '/admin/students' }));
  res.json({ ok: true, pending: !auto });
}));

// ---- Login (auth.js yahin se check karta hai) ----
const find = async (username, password) => {
  await setup();
  const [[s]] = await db.raw.query('SELECT * FROM students WHERE username=?', [username]);
  if (!s || !(await bcrypt.compare(password, s.password_hash))) return null;
  const tenant = await db.tenantById(s.tenant_id);
  if (!tenant) throw wrap.err(403, 'This CRM is not active. Please contact support.');
  if (s.pending) throw wrap.err(403, 'Your registration is waiting for approval. The institute will activate your login soon.');
  if (!s.enabled) throw wrap.err(403, 'Your login is disabled. Please contact the institute.');
  await db.raw.query('UPDATE students SET last_login=NOW() WHERE id=?', [s.id]);
  return s;
};
const get = async id => { await setup(); const [[s]] = await db.raw.query('SELECT id,tenant_id,name,username,course,enabled FROM students WHERE id=?', [id]); return s; };

module.exports = { admin, me, open, find, get };
