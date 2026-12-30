// Platform (owner) panel: sirf aapke liye. Saare CRM accounts, kahan se register hue, kis ne kab login kiya.
// Login .env ke PLATFORM_USER / PLATFORM_PASS se hota hai (khali ho to ye panel band rehta hai).
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const wrap = require('../utils/wrap');
const SECRET = require('../config/secret');
const INDUSTRIES = require('../config/industries');
const limiter = require('../utils/rateLimit');

const same = (a, b) => { const x = crypto.createHash('sha256').update(String(a)).digest(), y = crypto.createHash('sha256').update(String(b)).digest(); return crypto.timingSafeEqual(x, y); };
const enabled = () => !!(process.env.PLATFORM_USER && process.env.PLATFORM_PASS);
const indName = k => { try { return INDUSTRIES.crmInfo(k).label || INDUSTRIES.crmInfo(k).name || k; } catch (e) { return k; } };

router.post('/login', wrap(async (req, res) => {
  if (!enabled()) throw wrap.err(403, 'Platform login is not set up. Add PLATFORM_USER and PLATFORM_PASS in backend/.env');
  const u = String(req.body.username || '').trim().toLowerCase(), p = String(req.body.password || '');
  limiter.check(req, 'platform');
  const ok = same(u, String(process.env.PLATFORM_USER).trim().toLowerCase()) & same(p, process.env.PLATFORM_PASS);
  if (!ok) { limiter.fail(req, 'platform'); throw wrap.err(401, 'Invalid username or password'); }
  limiter.clear(req, 'platform');
  res.json({ token: jwt.sign({ role: 'platform' }, SECRET(), { expiresIn: '12h' }), user: { name: 'Platform Owner' } });
}));

// Neeche ke sab routes: sirf platform token
router.use((req, res, next) => {
  try {
    const h = req.headers.authorization || '';
    const p = jwt.verify(h.startsWith('Bearer ') ? h.slice(7) : '', SECRET());
    if (p.role !== 'platform' || !enabled()) throw new Error('no');
    next();
  } catch (e) { res.status(401).send('Please log in'); }
});

router.get('/industries', (req, res) => res.json(INDUSTRIES.publicList()));

// Naya CRM account (owner banata hai, phir email + password client ko deta hai)
router.post('/accounts', wrap(async (req, res) => {
  const b = req.body || {};
  const company = String(b.company || '').trim().slice(0, 120), name = String(b.name || '').trim().slice(0, 100);
  const email = String(b.email || '').trim().toLowerCase(), password = String(b.password || '');
  if (!INDUSTRIES.exists(b.industry)) throw wrap.err(400, 'Choose a business type');
  if (!company || !name) throw wrap.err(400, 'Enter the company name and the person\'s name');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 100) throw wrap.err(400, 'Enter a valid email');
  if (password.length < 8) throw wrap.err(400, 'Password must be at least 8 characters');
  let t;
  try { t = await db.createTenant({ name: company, username: email, password, adminName: name, email, industry: b.industry }); }
  catch (e) { if (e.code === 'DUP') throw wrap.err(409, 'This email already has a CRM account'); throw e; }
  await db.raw.query('UPDATE crm_tenants SET reg_source=? WHERE id=?', ['Platform', t.id]);
  res.json({ ok: true, id: t.id });
}));

const allTenants = async () => {
  const [rows] = await db.raw.query('SELECT * FROM crm_tenants ORDER BY id DESC');
  return rows;
};
const count = async (prefix, table) => { try { const [[r]] = await db.raw.query(`SELECT COUNT(*) c FROM \`${prefix}${table}\``); return r.c; } catch (e) { return 0; } };

router.get('/overview', wrap(async (req, res) => {
  const q = async (sql, a) => (await db.raw.query(sql, a))[0];
  const [t] = await q(`SELECT COUNT(*) total, SUM(active=1) active, SUM(active=0) disabled, SUM(DATE(created_at)=CURDATE()) today,
    SUM(created_at >= NOW() - INTERVAL 7 DAY) w7, SUM(created_at >= NOW() - INTERVAL 30 DAY) d30 FROM crm_tenants`);
  const [l] = await q(`SELECT COUNT(*) total, SUM(DATE(created_at)=CURDATE()) today, SUM(created_at >= NOW() - INTERVAL 7 DAY) w7,
    COUNT(DISTINCT CASE WHEN created_at >= NOW() - INTERVAL 7 DAY THEN tenant_id END) active_w7,
    COUNT(DISTINCT CASE WHEN DATE(created_at)=CURDATE() THEN tenant_id END) active_today FROM platform_logins`);
  const industry = await q('SELECT industry k, COUNT(*) n FROM crm_tenants GROUP BY industry ORDER BY n DESC');
  const regDays = await q(`SELECT DATE_FORMAT(created_at,'%Y-%m-%d') d, COUNT(*) n FROM crm_tenants WHERE created_at >= CURDATE() - INTERVAL 29 DAY GROUP BY d`);
  const loginDays = await q(`SELECT DATE_FORMAT(created_at,'%Y-%m-%d') d, COUNT(*) n FROM platform_logins WHERE created_at >= CURDATE() - INTERVAL 29 DAY GROUP BY d`);
  const places = await q(`SELECT COALESCE(NULLIF(reg_country,''),'Unknown') country, COALESCE(NULLIF(reg_region,''),'') region, COALESCE(NULLIF(reg_city,''),'') city, COUNT(*) n
    FROM crm_tenants GROUP BY country, region, city ORDER BY n DESC LIMIT 50`);
  res.json({
    accounts: { total: Number(t.total) + 1, active: Number(t.active || 0) + 1, disabled: Number(t.disabled || 0), today: Number(t.today || 0), week: Number(t.w7 || 0), month: Number(t.d30 || 0), registered: Number(t.total) },
    logins: { total: Number(l.total), today: Number(l.today || 0), week: Number(l.w7 || 0), activeToday: Number(l.active_today || 0), activeWeek: Number(l.active_w7 || 0) },
    industry: industry.map(r => ({ key: r.k, name: indName(r.k), n: r.n })),
    regDays, loginDays, places,
  });
}));

router.get('/accounts', wrap(async (req, res) => {
  const [tenants, [stats]] = [await allTenants(), await db.raw.query(`SELECT tenant_id, COUNT(*) n, MAX(created_at) last, SUM(created_at >= NOW() - INTERVAL 7 DAY) w7 FROM platform_logins GROUP BY tenant_id`)];
  const st = new Map(stats.map(r => [r.tenant_id, r]));
  const out = [];
  const [mainLast] = await db.raw.query(`SELECT MIN(created_at) first FROM platform_logins WHERE tenant_id=0`);
  const rows = [...tenants, { id: 0, name: 'Main CRM', prefix: '', admin_user: process.env.ADMIN_USER || 'admin', industry: 'general', active: 1, created_at: (mainLast[0] || {}).first || null, main: true }];
  for (const t of rows) {
    const s = st.get(t.id) || {};
    out.push({
      id: t.id, name: t.name, admin: t.admin_user, industry: t.industry, industryName: indName(t.industry), active: !!t.active, main: !!t.main, created_at: t.created_at, notes: t.notes || '',
      country: t.reg_country || '', region: t.reg_region || '', city: t.reg_city || '', ip: t.reg_ip || '', device: t.reg_device || '', source: t.reg_source || '',
      logins: s.n || 0, logins7: Number(s.w7 || 0), lastLogin: s.last || null,
      customers: await count(t.prefix, 'customers'), employees: await count(t.prefix, 'employees'),
    });
  }
  res.json(out.sort((a, b) => (b.id || 0) - (a.id || 0)));
}));

router.get('/logins', wrap(async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 200, 1000), tid = req.query.tenant;
  const where = [], args = [];
  if (tid !== undefined && tid !== '') { where.push('tenant_id=?'); args.push(Number(tid)); }
  if (req.query.role === 'admin' || req.query.role === 'employee') { where.push('role=?'); args.push(req.query.role); }
  const [rows] = await db.raw.query(`SELECT * FROM platform_logins ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY id DESC LIMIT ${limit}`, args);
  res.json(rows);
}));

// Kisi CRM ka login band / chalu (data safe rehta hai)
router.post('/accounts/:id/active', wrap(async (req, res) => {
  const id = Number(req.params.id);
  if (!id) throw wrap.err(400, 'The main CRM cannot be disabled from here');
  const [x] = await db.raw.query('UPDATE crm_tenants SET active=? WHERE id=?', [req.body.active ? 1 : 0, id]);
  if (!x.affectedRows) throw wrap.err(404, 'Account not found');
  db.dropCache();
  res.json({ ok: true });
}));

// Account dhundo (main CRM par ye actions nahi chalte)
const find = async id => {
  const [[t]] = await db.raw.query('SELECT * FROM crm_tenants WHERE id=?', [Number(id) || 0]);
  if (!t || t.prefix !== `t${t.id}_`) throw wrap.err(404, 'Account not found');
  return t;
};
const tablesOf = async prefix => {
  const [r] = await db.raw.query('SELECT table_name AS n FROM information_schema.tables WHERE table_schema=DATABASE()');
  return r.map(x => x.n).filter(n => n.startsWith(prefix));
};
let notesReady = false;

// Naam aur owner ke private notes
router.post('/accounts/:id/edit', wrap(async (req, res) => {
  const t = await find(req.params.id), name = String(req.body.name || '').trim().slice(0, 255);
  if (!name) throw wrap.err(400, 'Company name is required');
  if (!notesReady) {
    try { await db.raw.query('ALTER TABLE crm_tenants ADD COLUMN notes TEXT NULL'); } catch (e) { if (e.code !== 'ER_DUP_FIELDNAME') throw e; }
    notesReady = true;
  }
  await db.raw.query('UPDATE crm_tenants SET name=?, notes=? WHERE id=?', [name, String(req.body.notes || '').slice(0, 2000), t.id]);
  db.dropCache();
  res.json({ ok: true });
}));

router.post('/accounts/:id/password', wrap(async (req, res) => {
  const t = await find(req.params.id), pw = String(req.body.password || '');
  if (pw.length < 8) throw wrap.err(400, 'Password must be at least 8 characters');
  const [x] = await db.raw.query(`UPDATE \`${t.prefix}admins\` SET password_hash=? WHERE username=?`, [await bcrypt.hash(pw, 10), t.admin_user]);
  if (!x.affectedRows) throw wrap.err(404, 'Admin login not found in this CRM');
  res.json({ ok: true });
}));

// Delete se pehle poora data JSON me (passwords hata kar)
router.get('/accounts/:id/backup', wrap(async (req, res) => {
  const t = await find(req.params.id), tables = {};
  for (const n of await tablesOf(t.prefix)) {
    const [rows] = await db.raw.query(`SELECT * FROM \`${n}\``);
    rows.forEach(r => { delete r.password_hash; delete r.password; });
    tables[n.slice(t.prefix.length)] = rows;
  }
  tables.admissions = (await db.raw.query('SELECT * FROM admissions WHERE tenant_id=?', [t.id]).catch(() => [[]]))[0];
  res.json({ account: t, tables });
}));

// Hamesha ke liye delete: sirf disabled account, aur company ka naam type karne par
router.post('/accounts/:id/delete', wrap(async (req, res) => {
  const t = await find(req.params.id);
  if (t.active) throw wrap.err(400, 'Disable this account first, then delete it');
  if (String(req.body.confirm || '').trim() !== String(t.name).trim()) throw wrap.err(400, 'Company name does not match');
  const tables = await tablesOf(t.prefix), c = await db.raw.getConnection();
  try {
    await c.query('SET FOREIGN_KEY_CHECKS=0');
    for (const n of tables) await c.query(`DROP TABLE IF EXISTS \`${n}\``);
    for (const n of ['admissions', 'admission_links', 'students', 'student_attendance', 'student_results', 'student_settings', 'assignments', 'assignment_submissions', 'recycle_bin', 'recycle_rows', 'hms_records', 'hms_files', 'hms_audit', 'hms_settings']) await c.query(`DELETE FROM ${n} WHERE tenant_id=?`, [t.id]).catch(e => { if (e.code !== 'ER_NO_SUCH_TABLE') throw e; });
    await c.query('DELETE FROM platform_logins WHERE tenant_id=?', [t.id]);
    await c.query('DELETE FROM crm_tenants WHERE id=?', [t.id]);
  } finally { await c.query('SET FOREIGN_KEY_CHECKS=1'); c.release(); }
  db.dropCache();
  res.json({ ok: true });
}));

module.exports = router;
