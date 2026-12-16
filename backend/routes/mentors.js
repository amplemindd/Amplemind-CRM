// Admin: Mentor (Team leader) banana aur uski team (max 12 employee) set karna
const router = require('express').Router();
const db = require('../config/db');
const wrap = require('../utils/wrap');
const notify = require('../utils/notify');
const tc = require('../utils/tc');

const MAX_TEAM = 12;

router.get('/', wrap(async (req, res) => {
  const [emps] = await db.pool.query("SELECT id, name, role, department, phone, status, is_mentor, lead_id, login_enabled FROM employees WHERE COALESCE(status,'Active')<>'Inactive' ORDER BY name");
  const [st] = await db.pool.query("SELECT employee_id, SUM(status<>'Done') open_n, SUM(status<>'Done' AND deadline<CURDATE()) overdue FROM tasks WHERE employee_id IS NOT NULL GROUP BY employee_id");
  const by = new Map(st.map(s => [s.employee_id, s]));
  const shape = e => ({ id: e.id, lead_id: e.lead_id || null, name: e.name, role: e.role || '', department: e.department || '', phone: e.phone || '', login: !!e.login_enabled, open: Number((by.get(e.id) || {}).open_n) || 0, overdue: Number((by.get(e.id) || {}).overdue) || 0 });
  const mentors = emps.filter(e => e.is_mentor).map(m => ({ ...shape(m), team: emps.filter(e => e.lead_id === m.id && !e.is_mentor).map(shape) }));
  res.json({ max: MAX_TEAM, people: emps.filter(e => !e.is_mentor).map(shape), mentors, free: emps.filter(e => !e.is_mentor && !e.lead_id).map(shape), candidates: emps.filter(e => !e.is_mentor && e.login_enabled).map(shape) });
}));

// Employee ko mentor banao / hatao
router.post('/:id(\\d+)/mentor', wrap(async (req, res) => {
  const [[e]] = await db.pool.query('SELECT id, name, login_enabled, is_mentor FROM employees WHERE id=?', [req.params.id]);
  if (!e) throw wrap.err(404, 'Employee not found');
  if (req.body.on) {
    if (!e.login_enabled) throw wrap.err(400, 'First create a login for this employee (Employee logins), then make them a mentor.');
    await db.pool.query('UPDATE employees SET is_mentor=1, lead_id=NULL WHERE id=?', [e.id]);
    await notify({ to_role: 'employee', to_id: e.id, kind: 'mentor', title: 'You are now a Mentor', body: 'Open “My team” to add tasks and talk to your team.', link: '' });
  } else {
    await db.pool.query('UPDATE employees SET is_mentor=0 WHERE id=?', [e.id]);
    await db.pool.query('UPDATE employees SET lead_id=NULL WHERE lead_id=?', [e.id]);
    await tc.detachTeamRoom(e.id);
  }
  res.json({ ok: true });
}));

// Mentor ki poori team ek saath set karo (members = employee ids). Kisi aur team ka employee yahan aaye to uski purani team se nikal jata hai.
router.post('/:id(\\d+)/team', wrap(async (req, res) => {
  const [[m]] = await db.pool.query('SELECT id, name, is_mentor FROM employees WHERE id=?', [req.params.id]);
  if (!m || !m.is_mentor) throw wrap.err(404, 'Mentor not found');
  const ids = [...new Set((Array.isArray(req.body.members) ? req.body.members : []).map(Number).filter(n => n && n !== m.id))];
  if (ids.length > MAX_TEAM) throw wrap.err(400, `A mentor can lead up to ${MAX_TEAM} employees`);
  let valid = [];
  if (ids.length) {
    [valid] = await db.pool.query('SELECT id, name, lead_id FROM employees WHERE id IN (?) AND COALESCE(is_mentor,0)=0', [ids]);
    if (valid.length !== ids.length) throw wrap.err(400, 'A mentor cannot be added to another mentor’s team');
  }
  const [old] = await db.pool.query('SELECT id FROM employees WHERE lead_id=?', [m.id]);
  const oldIds = new Set(old.map(o => o.id));
  await db.pool.query('UPDATE employees SET lead_id=NULL WHERE lead_id=?', [m.id]);
  if (ids.length) await db.pool.query('UPDATE employees SET lead_id=? WHERE id IN (?)', [m.id, ids]);
  // Jo kisi aur mentor ki team se aaye unki team ka group bhi update karo
  const moved = [...new Set(valid.filter(v => v.lead_id && v.lead_id !== m.id).map(v => v.lead_id))];
  for (const mid of moved) {
    const [[o]] = await db.pool.query('SELECT id, name FROM employees WHERE id=?', [mid]);
    const [mine] = await db.pool.query('SELECT id FROM employees WHERE lead_id=?', [mid]);
    if (o) await tc.syncTeamRoom(o, mine.map(x => x.id), req.user);
  }
  await tc.syncTeamRoom(m, ids, req.user);
  for (const v of valid.filter(x => !oldIds.has(x.id))) {
    await notify({ to_role: 'employee', to_id: v.id, kind: 'mentor', title: `${m.name} is your mentor now`, body: 'You can chat with your team in Team chat.', link: '' });
  }
  if (ids.some(i => !oldIds.has(i))) await notify({ to_role: 'employee', to_id: m.id, kind: 'mentor', title: 'Your team was updated', body: `You are leading ${ids.length} employee${ids.length === 1 ? '' : 's'}.`, link: '' });
  res.json({ ok: true, count: ids.length });
}));

module.exports = router;
