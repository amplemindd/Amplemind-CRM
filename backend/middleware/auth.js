const jwt = require('jsonwebtoken');
const db = require('../config/db');
const SECRET = require('../config/secret');
const DEPTS = require('../config/departments');

// Har request par token check hota hai. Employee ka login disable / delete karte hi uska access turant band ho jata hai.
const authenticate = async (req, res, next) => {
  try {
    const h = req.headers.authorization || '';
    const token = h.startsWith('Bearer ') ? h.slice(7) : '';
    if (!token) return res.status(401).send('Please log in');
    let p;
    try { p = jwt.verify(token, SECRET()); } catch (e) { return res.status(401).send('Session expired. Please log in again.'); }

    // Token me us CRM ka number (t) hota hai. Purane tokens (t nahi) main CRM ke hain. CRM band / delete ho gaya to login bhi band.
    const tenant = await db.tenantById(p.t || 0);
    if (!tenant) return res.status(401).send('This CRM is not active. Please contact support.');

    const ok = await db.runAs(tenant, async () => {
      if (p.role === 'admin') {
        const [[a]] = await db.pool.query('SELECT id,name,username FROM admins WHERE id=?', [p.id]);
        if (!a) return false;
        req.user = { role: 'admin', id: a.id, name: a.name || a.username, username: a.username };
      } else if (p.role === 'employee') {
        const [[e]] = await db.pool.query('SELECT id,name,username,role,phone,status,login_enabled,department,is_mentor,lead_id FROM employees WHERE id=?', [p.id]);
        if (!e || !e.login_enabled || e.status === 'Inactive') return 'disabled';
        req.user = { role: 'employee', id: e.id, name: e.name, username: e.username, title: e.role, phone: e.phone, department: e.department, is_mentor: !!e.is_mentor, lead_id: e.lead_id || null };
      } else if (p.role === 'student') {
        const s = await require('../routes/students').get(p.id);
        if (!s || !s.enabled || s.tenant_id !== (tenant.id || 0)) return 'disabled';
        req.user = { role: 'student', id: s.id, name: s.name, username: s.username, course: s.course, tenant: s.tenant_id };
      } else return false;
      return true;
    });
    if (ok === 'disabled') return res.status(401).send('Your access is disabled. Please contact your admin.');
    if (!ok) return res.status(401).send('Please log in');
    req.tenant = tenant;
    db.runAs(tenant, next); // aage ke saare routes isi CRM ke data par chalenge
  } catch (e) { console.error(e); res.status(500).send(e.message); }
};

const requireRole = role => (req, res, next) =>
  req.user && req.user.role === role ? next() : res.status(403).send('You are not allowed to do this');

// Department ke hisab se access (naam se)
const requireDept = (...depts) => (req, res, next) =>
  req.user && req.user.role === 'employee' && depts.includes(req.user.department) ? next() : res.status(403).send('This section is not for your department');

// Department ki power (cap) ke hisab se access: 'hr' (staff manage), 'marketing' (campaigns), 'sales' (leads).
// Department ka naam har business me alag hota hai (School Administration, Hospital Administration ...), cap same rehti hai.
const requireCap = cap => (req, res, next) =>
  req.user && req.user.role === 'employee' && DEPTS.capOf(req.user.department) === cap ? next() : res.status(403).send('This section is not for your department');

// Mentor (Team leader) ke routes: sirf wahi employee jise admin ne Mentor banaya hai
const requireMentor = (req, res, next) =>
  req.user && req.user.role === 'employee' && req.user.is_mentor ? next() : res.status(403).send('This section is only for mentors (team leaders)');

// Admin aur employee dono (team chat)
const requireStaff = (req, res, next) =>
  req.user && (req.user.role === 'admin' || req.user.role === 'employee') ? next() : res.status(403).send('You are not allowed to do this');

module.exports = { authenticate, requireRole, requireDept, requireCap, requireMentor, requireStaff };
