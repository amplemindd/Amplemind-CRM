// Login (admin aur employee alag-alag), me, change-password
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const wrap = require('../utils/wrap');
const SECRET = require('../config/secret');
const DEPTS = require('../config/departments');
const STAGES = require('../config/stages');
const limiter = require('../utils/rateLimit');
const INDUSTRIES = require('../config/industries');
const { authenticate } = require('../middleware/auth');
const plog = require('../utils/platformLog');

// Login lamba chalta hai (phone app me baar-baar login na karna pade). Sirf Logout dabane par hi logout hota hai.
const EXPIRES = process.env.JWT_EXPIRES || '365d';
const BAD = 'Invalid username or password';
const DUMMY = bcrypt.hashSync('not-a-real-password', 10); // user na mile tab bhi same time lage
const sign = (role, id, t = 0) => jwt.sign({ role, id, t }, SECRET, { expiresIn: EXPIRES });
const creds = req => [String(req.body.username || '').trim().toLowerCase(), String(req.body.password || '')];

// Login kis CRM ka hai? Sab CRM me wo username dhundte hain; jahan password milta hai wahi CRM khulta hai.
const findLogin = async (table, username, password, accept) => {
  for (const t of await db.tenants()) {
    const rows = await db.runAs(t, async () => (await db.pool.query(`SELECT * FROM \`${table}\` WHERE username=?`, [username]))[0]);
    for (const row of rows) {
      if (row.password_hash && await bcrypt.compare(password, row.password_hash)) return { tenant: t, row };
    }
  }
  return null;
};

const adminReply = (f, req) => { plog.login(req, f.tenant, 'admin', f.row); return adminBody(f); };
const adminBody = f => ({ token: sign('admin', f.row.id, f.tenant.id), user: { role: 'admin', id: f.row.id, name: f.row.name || f.row.username, username: f.row.username } });
const employeeReply = async (f, dept, req) => {
  const e = f.row;
  // Department login page se aaya hai to employee usi department ka hona chahiye
  if (dept && DEPTS.has(dept) && e.department !== dept)
    throw wrap.err(403, `This login is not for the ${dept} department. Please use your own department's login page.`);
  if (!e.login_enabled || e.status === 'Inactive') throw wrap.err(403, 'Your login is disabled. Please contact your admin.');
  await db.runAs(f.tenant, () => db.pool.query('UPDATE employees SET last_login=NOW() WHERE id=?', [e.id]));
  plog.login(req, f.tenant, 'employee', e);
  return { token: sign('employee', e.id, f.tenant.id), user: { role: 'employee', id: e.id, name: e.name, username: e.username, title: e.role, phone: e.phone, department: e.department } };
};
const bad = async (req, username, password) => { await bcrypt.compare(password, DUMMY); limiter.fail(req, username); throw wrap.err(401, BAD); };

router.post('/admin-login', wrap(async (req, res) => {
  const [username, password] = creds(req);
  limiter.check(req, username);
  const f = await findLogin('admins', username, password);
  if (!f) await bad(req, username, password);
  limiter.clear(req, username);
  res.json(adminReply(f, req));
}));

router.post('/employee-login', wrap(async (req, res) => {
  const [username, password] = creds(req);
  limiter.check(req, username);
  const f = await findLogin('employees', username, password);
  if (!f) await bad(req, username, password);
  limiter.clear(req, username);
  res.json(await employeeReply(f, String(req.body.department || ''), req));
}));

// Ek hi login page (/): pehle admin, nahi mila to employee. Kaun kis CRM ka hai wo password se pata chalta hai.
router.post('/login', wrap(async (req, res) => {
  const [username, password] = creds(req);
  limiter.check(req, username);
  const a = await findLogin('admins', username, password);
  if (a) { limiter.clear(req, username); return res.json(adminReply(a, req)); }
  const f = await findLogin('employees', username, password);
  if (!f) await bad(req, username, password);
  limiter.clear(req, username);
  res.json(await employeeReply(f, '', req));
}));

// Registration: naya fresh CRM + admin login ek saath. (.env me ALLOW_REGISTER=false likho to band)
const regHits = new Map(); // ek IP se ghante me max 5 registration
router.post('/register', wrap(async (req, res) => {
  if (String(process.env.ALLOW_REGISTER || 'true').toLowerCase() === 'false') throw wrap.err(403, 'Registration is closed.');
  const ip = req.ip || '', h = regHits.get(ip);
  if (h && Date.now() - h.t < 3600000 && h.n >= 5) throw wrap.err(429, 'Too many sign-ups from this network. Please try again after an hour.');
  const b = req.body || {};
  const company = String(b.company || '').trim().slice(0, 120), name = String(b.name || '').trim().slice(0, 100);
  const email = String(b.email || '').trim().toLowerCase(), password = String(b.password || '');
  const industry = String(b.industry || '');
  if (!INDUSTRIES.exists(industry)) throw wrap.err(400, 'Please choose what type of business your CRM is for');
  if (!company) throw wrap.err(400, 'Please enter your company / business name');
  if (!name) throw wrap.err(400, 'Please enter your name');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 100) throw wrap.err(400, 'Please enter a valid email');
  if (password.length < 6) throw wrap.err(400, 'Password must be at least 6 characters');
  let t;
  try { t = await db.createTenant({ name: company, username: email, password, adminName: name, email, industry }); }
  catch (e) { if (e.code === 'DUP') throw wrap.err(409, 'This email is already registered. Please sign in.'); throw e; }
  regHits.set(ip, h && Date.now() - h.t < 3600000 ? { t: h.t, n: h.n + 1 } : { t: Date.now(), n: 1 });
  const tenant = await db.tenantById(t.id);
  const [[a]] = await db.runAs(tenant, () => db.pool.query('SELECT * FROM admins WHERE username=?', [email]));
  plog.registered(req, t.id);
  res.json(adminReply({ tenant, row: a }, req));
}));

// Registration page par dikhane ke liye business types ki list (login ke bina)
router.get('/industries', wrap(async (req, res) => res.json(INDUSTRIES.publicList())));

// Logged-in CRM kis business ka hai: naam, terms (Student / Patient ...) aur form ke sawal
router.get('/crm', authenticate, wrap(async (req, res) => {
  const t = req.tenant || db.MAIN;
  res.json({ ...INDUSTRIES.crmInfo(t.industry), name: t.id ? t.name : '', departments: DEPTS.forIndustry(t.industry), stages: STAGES.forIndustry(t.industry) });
}));

// Saari departments ki list (login ke bina): login page (/doctor, /teaching-staff ...) ko pata chale ki ye link kis department ka hai
router.get('/departments', (req, res) => res.json(DEPTS.ALL));

router.get('/me', authenticate, (req, res) => res.json(req.user));

// Admin ka profile: photo, naam, username, email, phone
const adminOnly = req => { if (req.user.role !== 'admin') throw wrap.err(403, 'Only the admin can use this'); };

router.get('/profile', authenticate, wrap(async (req, res) => {
  adminOnly(req);
  const [[a]] = await db.pool.query('SELECT id,username,name,email,phone,photo FROM admins WHERE id=?', [req.user.id]);
  if (!a) throw wrap.err(404, 'Admin not found');
  res.json({ id: a.id, username: a.username, name: a.name || a.username, email: a.email || '', phone: a.phone || '', photo: a.photo || '' });
}));

router.put('/profile', authenticate, wrap(async (req, res) => {
  adminOnly(req);
  const b = req.body || {}, d = {};
  if ('name' in b) {
    d.name = String(b.name || '').trim();
    if (!d.name) throw wrap.err(400, 'Name is required');
  }
  if ('username' in b) {
    d.username = String(b.username || '').trim().toLowerCase();
    if (!/^[a-z0-9._@+-]{3,100}$/.test(d.username)) throw wrap.err(400, 'Username: 3-100 characters, only letters, numbers, dot, dash, underscore or @');
    const [[dup]] = await db.pool.query('SELECT id FROM admins WHERE username=? AND id<>?', [d.username, req.user.id]);
    if (dup) throw wrap.err(400, 'This username is already used');
  }
  if ('email' in b) {
    d.email = String(b.email || '').trim() || null;
    if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) throw wrap.err(400, 'Please enter a valid email');
  }
  if ('phone' in b) d.phone = String(b.phone || '').trim() || null;
  if ('photo' in b) {
    const p = String(b.photo || '');
    if (p && !/^data:image\//.test(p)) throw wrap.err(400, 'Please choose an image');
    if (p.length > 4000000) throw wrap.err(400, 'Photo is too large');
    d.photo = p || null;
  }
  if (Object.keys(d).length) await db.pool.query('UPDATE admins SET ? WHERE id=?', [d, req.user.id]);
  const [[a]] = await db.pool.query('SELECT username,name FROM admins WHERE id=?', [req.user.id]);
  res.json({ ok: true, username: a.username, name: a.name || a.username });
}));

router.post('/change-password', authenticate, wrap(async (req, res) => {
  const current = String(req.body.current || ''), next = String(req.body.next || '');
  if (next.length < 6) throw wrap.err(400, 'New password must be at least 6 characters');
  const table = req.user.role === 'admin' ? 'admins' : 'employees';
  const [[row]] = await db.pool.query(`SELECT password_hash FROM \`${table}\` WHERE id=?`, [req.user.id]);
  if (!row || !(await bcrypt.compare(current, row.password_hash))) throw wrap.err(400, 'Current password is wrong');
  await db.pool.query(`UPDATE \`${table}\` SET password_hash=? WHERE id=?`, [await bcrypt.hash(next, 10), req.user.id]);
  res.json({ ok: true });
}));

module.exports = router;
