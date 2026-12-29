// Mentor (Team leader) ka panel: apni team dekho, task do, task badlo. Sirf apni team ke employees par kaam karta hai.
const router = require('express').Router();
const db = require('../config/db');
const wrap = require('../utils/wrap');
const notify = require('../utils/notify');

const PRI = ['High', 'Medium', 'Low'], STATUS = ['Open', 'In Progress', 'Done'];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const teamIds = async req => (await db.pool.query('SELECT id FROM employees WHERE lead_id=? AND COALESCE(is_mentor,0)=0', [req.user.id]))[0].map(x => x.id);

router.get('/overview', wrap(async (req, res) => {
  const [team] = await db.pool.query("SELECT id, name, role, department, phone, status, login_enabled FROM employees WHERE lead_id=? AND COALESCE(is_mentor,0)=0 ORDER BY name", [req.user.id]);
  if (!team.length) return res.json({ team: [], total: { open: 0, overdue: 0, done: 0, present: 0 } });
  const ids = team.map(t => t.id);
  const [att] = await db.pool.query("SELECT employee_id, DATE_FORMAT(check_in,'%h:%i %p') cin, DATE_FORMAT(check_out,'%h:%i %p') cout FROM attendance WHERE att_date=CURDATE() AND employee_id IN (?)", [ids]);
  const [st] = await db.pool.query(`SELECT employee_id, SUM(status<>'Done') open_n, SUM(status='In Progress') prog, SUM(status<>'Done' AND deadline<CURDATE()) overdue,
      SUM(status='Done' AND completed_at>=DATE_FORMAT(CURDATE(),'%Y-%m-01')) done_n FROM tasks WHERE employee_id IN (?) GROUP BY employee_id`, [ids]);
  const a = new Map(att.map(x => [x.employee_id, x])), s = new Map(st.map(x => [x.employee_id, x]));
  const out = team.map(t => {
    const x = a.get(t.id), y = s.get(t.id) || {};
    return { id: t.id, name: t.name, role: t.role || '', department: t.department || '', phone: t.phone || '', login: !!t.login_enabled,
      today: x ? { in: x.cin, out: x.cout } : null, open: Number(y.open_n) || 0, progress: Number(y.prog) || 0, overdue: Number(y.overdue) || 0, done: Number(y.done_n) || 0 };
  });
  res.json({ team: out, total: { open: out.reduce((n, x) => n + x.open, 0), overdue: out.reduce((n, x) => n + x.overdue, 0), done: out.reduce((n, x) => n + x.done, 0), present: out.filter(x => x.today).length } });
}));

router.get('/tasks', wrap(async (req, res) => {
  const ids = await teamIds(req);
  if (!ids.length) return res.json([]);
  const eid = Number(req.query.employee_id);
  if (eid && !ids.includes(eid)) throw wrap.err(403, 'This employee is not in your team');
  const [rows] = await db.pool.query(`SELECT id, title, description, employee, employee_id, priority, deadline, deadline_time, status, remark, completed_at, created_at FROM tasks
    WHERE employee_id IN (?) ORDER BY (status='Done'), FIELD(priority,'High','Medium','Low'), deadline IS NULL, deadline, id DESC LIMIT 400`, [eid ? [eid] : ids]);
  res.json(rows);
}));

const clean = b => {
  const d = {};
  if ('title' in b) { d.title = String(b.title || '').trim().slice(0, 250); if (!d.title) throw wrap.err(400, 'Enter the task title'); }
  if ('description' in b) d.description = String(b.description || '').trim().slice(0, 4000) || null;
  if ('priority' in b) { if (!PRI.includes(b.priority)) throw wrap.err(400, 'Choose a priority'); d.priority = b.priority; }
  if ('deadline' in b) { if (b.deadline && !DATE.test(b.deadline)) throw wrap.err(400, 'Enter a valid deadline date'); d.deadline = b.deadline || null; }
  if ('deadline_time' in b) d.deadline_time = String(b.deadline_time || '').slice(0, 10) || null;
  if ('status' in b) { if (!STATUS.includes(b.status)) throw wrap.err(400, 'Invalid status'); d.status = b.status; d.completed_at = b.status === 'Done' ? db.now : null; }
  if ('remark' in b) d.remark = String(b.remark || '').trim().slice(0, 1000) || null;
  return d;
};

// Ek ya kai employees ko ek saath task do
router.post('/tasks', wrap(async (req, res) => {
  const ids = await teamIds(req);
  const who = [...new Set((Array.isArray(req.body.employee_ids) ? req.body.employee_ids : [req.body.employee_id]).map(Number).filter(Boolean))];
  if (!who.length) throw wrap.err(400, 'Choose at least one team member');
  if (who.some(i => !ids.includes(i))) throw wrap.err(403, 'You can give tasks only to your own team');
  const b = { priority: 'Medium', ...req.body };
  delete b.status; delete b.remark;
  const d = clean(b);
  if (!d.title) throw wrap.err(400, 'Enter the task title');
  const [emps] = await db.pool.query('SELECT id, name FROM employees WHERE id IN (?)', [who]);
  for (const e of emps) {
    await db.pool.query('INSERT INTO tasks SET ?', [{ ...d, priority: d.priority || 'Medium', employee: e.name, employee_id: e.id, status: 'Open', related: `Mentor: ${req.user.name}` }]);
    await notify({ to_role: 'employee', to_id: e.id, kind: 'task', title: `New task from your mentor ${req.user.name}`, body: `${d.title}${d.priority ? ' · ' + d.priority : ''}${d.deadline ? ' · Due ' + d.deadline : ''}`, link: '' });
  }
  res.json({ ok: true, count: emps.length });
}));

const mine = async (req, id) => {
  const ids = await teamIds(req);
  const [[t]] = await db.pool.query('SELECT id, title, employee_id, status FROM tasks WHERE id=?', [Number(id) || 0]);
  if (!t || !ids.includes(t.employee_id)) throw wrap.err(404, 'Task not found in your team');
  return { t, ids };
};

router.put('/tasks/:id(\\d+)', wrap(async (req, res) => {
  const { t, ids } = await mine(req, req.params.id);
  const d = clean(req.body || {});
  if (req.body.employee_id && Number(req.body.employee_id) !== t.employee_id) {
    const to = Number(req.body.employee_id);
    if (!ids.includes(to)) throw wrap.err(403, 'You can give tasks only to your own team');
    const [[e]] = await db.pool.query('SELECT id, name FROM employees WHERE id=?', [to]);
    d.employee_id = e.id; d.employee = e.name;
    await notify({ to_role: 'employee', to_id: e.id, kind: 'task', title: `Task assigned by your mentor ${req.user.name}`, body: t.title, link: '' });
  }
  if (Object.keys(d).length) await db.pool.query('UPDATE tasks SET ? WHERE id=?', [d, t.id]);
  res.json({ ok: true });
}));

router.delete('/tasks/:id(\\d+)', wrap(async (req, res) => {
  const { t } = await mine(req, req.params.id);
  await require('../utils/recycle').trash(req, 'tasks', [['tasks', 'id=?', [t.id]]]);
  res.json({ ok: true });
}));

module.exports = router;
