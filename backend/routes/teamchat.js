// Team chat (WhatsApp jaisa): employee <-> employee seedhi chat, groups, mentor ka team group.
// Personal (1-to-1) chat: employee <-> employee, aur admin <-> employee. Groups bhi (admin bhi bana sakta hai).
// Sab kuch HTTP polling se chalta hai (WebSocket nahi chahiye), isliye cPanel / GoDaddy par bhi chalta hai.
const router = require('express').Router();
const db = require('../config/db');
const wrap = require('../utils/wrap');
const chatAttach = require('../utils/chatAttach');
const notify = require('../utils/notify');
const tc = require('../utils/tc');

const me = req => `${req.user.role}:${req.user.id}`;
const ONLINE_SEC = 40;   // itne second ke andar dikha = online
const TYPING_SEC = 6;    // itne second ke andar typing = "typing…"
const OPEN_SEC = 8;      // room khula hai to naye message par alag toast nahi
const EDIT_MIN = 5;      // message itne minute tak edit ho sakta hai
const REACTS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
const COLS = 'id, room_id, sender, sender_name, kind, body, attach_type, attach_name, reply_to, deleted, edited, fwd, reacts, created_at';

// Index ek baar (har CRM me): chat tez rahe
const idxDone = new Set();
const ensureIdx = async () => {
  const p = db.currentTenant().prefix || '';
  if (idxDone.has(p)) return;
  idxDone.add(p);
  for (const sql of ['ALTER TABLE tc_msgs ADD COLUMN fwd TINYINT NOT NULL DEFAULT 0', 'ALTER TABLE tc_members ADD COLUMN fav TINYINT NOT NULL DEFAULT 0', 'ALTER TABLE tc_members ADD COLUMN blocked TINYINT NOT NULL DEFAULT 0',
    'ALTER TABLE tc_members ADD COLUMN hidden TINYINT NOT NULL DEFAULT 0', 'ALTER TABLE tc_members ADD COLUMN cleared_id INT NOT NULL DEFAULT 0', 'ALTER TABLE tc_members ADD COLUMN pin_msg INT NULL',
    'ALTER TABLE tc_msgs ADD INDEX ix_room (room_id, id)', 'ALTER TABLE tc_msgs ADD INDEX ix_upd (room_id, upd)',
    'ALTER TABLE tc_members ADD INDEX ix_mem (member, room_id)', 'ALTER TABLE tc_members ADD INDEX ix_room (room_id)', 'ALTER TABLE tc_presence ADD INDEX ix_p (member)', 'ALTER TABLE tc_rooms ADD INDEX ix_dm (dm_key)']) {
    try { await db.pool.query(sql); } catch (e) { /* pehle se hai */ }
  }
};

// Har request par: "main online hoon" likh do
const touch = async req => {
  const k = me(req);
  const [x] = await db.pool.query('UPDATE tc_presence SET seen_at=NOW() WHERE member=?', [k]);
  if (!x.affectedRows) await db.pool.query('INSERT INTO tc_presence SET ?', [{ member: k, seen_at: db.now }]);
};
router.use(async (req, res, next) => {
  try { await ensureIdx(); await touch(req); next(); } catch (e) { console.error(e); res.status(500).send(e.message); }
});

const presence = async () => {
  const [rows] = await db.pool.query('SELECT member, seen_at, TIMESTAMPDIFF(SECOND, seen_at, NOW()) ago FROM tc_presence');
  const m = new Map(rows.map(r => [r.member, r]));
  return { of: k => { const r = m.get(k); return { online: !!r && r.ago !== null && r.ago <= ONLINE_SEC, last_seen: r ? r.seen_at : null }; } };
};

const mem = async (req, roomId) => {
  const [[m]] = await db.pool.query('SELECT * FROM tc_members WHERE room_id=? AND member=?', [Number(roomId) || 0, me(req)]);
  if (!m) throw wrap.err(404, 'Chat not found');
  return m;
};
const roomOf = async id => {
  const [[r]] = await db.pool.query('SELECT * FROM tc_rooms WHERE id=?', [Number(id) || 0]);
  if (!r) throw wrap.err(404, 'Chat not found');
  return r;
};
const needAdmin = (m, msg = 'Only group admins can do this') => { if (!m.is_admin) throw wrap.err(403, msg); };

// keys ('employee:5') ko check karke { key -> name } banao
const resolve = async keys => {
  const emp = [], adm = [];
  [...new Set(keys.map(String))].forEach(k => { const [r, i] = k.split(':'), n = Number(i); if (!n) return; if (r === 'employee') emp.push(n); else if (r === 'admin') adm.push(n); });
  const out = new Map();
  if (emp.length) (await db.pool.query('SELECT id,name FROM employees WHERE id IN (?) AND login_enabled=1', [emp]))[0].forEach(e => out.set('employee:' + e.id, e.name));
  if (adm.length) (await db.pool.query('SELECT id,name,username FROM admins WHERE id IN (?)', [adm]))[0].forEach(a => out.set('admin:' + a.id, a.name || a.username));
  return out;
};

const LABEL = { image: '📷 Photo', audio: '🎤 Voice message', file: '📎 Document' };
const previewOf = m => (m.deleted ? 'This message was deleted' : m.attach_type ? (LABEL[m.attach_type] || 'Attachment') + (m.body ? ' ' + String(m.body).slice(0, 40) : '') : String(m.body || '').slice(0, 70));

// Messages ko frontend ke format me (reply preview, reactions ke saath)
const shape = async rows => {
  const ids = [...new Set(rows.map(r => r.reply_to).filter(Boolean))];
  const rep = {};
  if (ids.length) {
    const [rs] = await db.pool.query('SELECT id, sender_name, body, attach_type, deleted FROM tc_msgs WHERE id IN (?)', [ids]);
    rs.forEach(r => { rep[r.id] = { id: r.id, sender_name: r.sender_name, body: r.deleted ? '' : String(r.body || '').slice(0, 120), attach_type: r.deleted ? null : r.attach_type, deleted: !!r.deleted }; });
  }
  return rows.map(r => {
    let reacts = {}; try { reacts = r.reacts ? JSON.parse(r.reacts) : {}; } catch (e) { /* kharab data */ }
    return { id: r.id, room_id: r.room_id, sender: r.sender, sender_name: r.sender_name, kind: r.kind || 'text', body: r.deleted ? '' : r.body || '',
      attach_type: r.deleted ? null : r.attach_type, attach_name: r.deleted ? null : r.attach_name, reply: r.reply_to ? rep[r.reply_to] || { deleted: true, body: '', sender_name: '' } : null,
      deleted: !!r.deleted, edited: !!r.edited, fwd: !!r.fwd, reacts, created_at: r.created_at };
  });
};

// ---------- Log (contacts) ----------
// Kin members ki profile photo lagi hai (photo khud lazy alag se aati hai, list halki rehti hai)
const photoFlags = async keys => {
  const s = new Set(), e = keys.filter(k => k.startsWith('employee:')).map(k => Number(k.slice(9))), a = keys.filter(k => k.startsWith('admin:')).map(k => Number(k.slice(6)));
  if (e.length) (await db.pool.query('SELECT id FROM employees WHERE id IN (?) AND photo IS NOT NULL AND LENGTH(photo)>0', [e]))[0].forEach(x => s.add('employee:' + x.id));
  if (a.length) (await db.pool.query('SELECT id FROM admins WHERE id IN (?) AND photo IS NOT NULL AND LENGTH(photo)>0', [a]))[0].forEach(x => s.add('admin:' + x.id));
  return s;
};
router.get('/photo/:kind(employee|admin)/:id(\\d+)', wrap(async (req, res) => {
  const [[x]] = await db.pool.query(`SELECT photo FROM ${req.params.kind === 'admin' ? 'admins' : 'employees'} WHERE id=?`, [req.params.id]);
  res.set('Cache-Control', 'private, max-age=600');
  res.json({ data: (x && x.photo) || null });
}));

router.get('/people', wrap(async (req, res) => {
  const [emps] = await db.pool.query("SELECT id,name,role,department,lead_id,is_mentor FROM employees WHERE COALESCE(status,'Active')<>'Inactive' AND login_enabled=1 ORDER BY name");
  const [adm] = await db.pool.query('SELECT id,name,username FROM admins ORDER BY id');
  const pr = await presence(), mine = me(req);
  const out = [
    ...emps.map(e => ({ key: 'employee:' + e.id, id: e.id, kind: 'employee', name: e.name, title: e.role || '', department: e.department || '', mentor: !!e.is_mentor, lead_id: e.lead_id || null, ...pr.of('employee:' + e.id) })),
    ...adm.map(a => ({ key: 'admin:' + a.id, id: a.id, kind: 'admin', name: a.name || a.username, title: 'Administrator', department: 'Admin', mentor: false, lead_id: null, ...pr.of('admin:' + a.id) })),
  ].filter(p => p.key !== mine);
  const hp = await photoFlags(out.map(p => p.key));
  res.json(out.map(p => ({ ...p, has_photo: hp.has(p.key) })));
}));

// ---------- Rooms ----------
router.get('/rooms', wrap(async (req, res) => {
  const mine = me(req);
  const [rooms] = await db.pool.query(`SELECT r.id, r.kind, r.name, r.description, r.team_of, r.only_admins, r.last_msg_id, r.last_msg_at, r.created_at, m.is_admin, m.muted, m.fav, m.blocked, m.cleared_id, m.hidden,
      (SELECT COUNT(*) FROM tc_msgs x WHERE x.room_id=r.id AND x.id>GREATEST(COALESCE(m.last_read_id,0),COALESCE(m.cleared_id,0)) AND x.sender<>? AND x.kind<>'system' AND COALESCE(x.deleted,0)=0) unread
    FROM tc_members m JOIN tc_rooms r ON r.id=m.room_id WHERE m.member=? AND (COALESCE(m.hidden,0)=0 OR r.last_msg_id>COALESCE(m.cleared_id,0)) ORDER BY COALESCE(r.last_msg_at, r.created_at) DESC, r.id DESC`, [mine, mine]);
  if (!rooms.length) return res.json([]);
  const ids = rooms.map(r => r.id);
  const [mems] = await db.pool.query('SELECT room_id, member, member_name FROM tc_members WHERE room_id IN (?)', [ids]);
  const lastIds = rooms.map(r => r.last_msg_id).filter(Boolean);
  const [lasts] = lastIds.length ? await db.pool.query('SELECT id, sender, sender_name, kind, body, attach_type, deleted, created_at FROM tc_msgs WHERE id IN (?)', [lastIds]) : [[]];
  const lastBy = new Map(lasts.map(l => [l.id, l])), pr = await presence();
  const hp = await photoFlags(rooms.filter(r => r.kind === 'dm').map(r => (mems.find(m => m.room_id === r.id && m.member !== mine) || {}).member).filter(Boolean));
  res.json(rooms.map(r => {
    const ms = mems.filter(m => m.room_id === r.id), other = r.kind === 'dm' ? ms.find(m => m.member !== mine) : null, l = lastBy.get(r.last_msg_id);
    return {
      id: r.id, kind: r.kind, is_group: r.kind === 'group', team: !!r.team_of, name: r.kind === 'dm' ? (other ? other.member_name : 'Chat') : r.name, other: other ? other.member : null, has_photo: !!(other && hp.has(other.member)),
      members: ms.length, unread: Number(r.unread) || 0, muted: !!r.muted, fav: !!r.fav, blocked: !!r.blocked, is_admin: !!r.is_admin, only_admins: !!r.only_admins,
      online: other ? pr.of(other.member).online : false,
      last: l && l.id > (Number(r.cleared_id) || 0) ? { text: l.kind === 'system' ? l.body : previewOf(l), sender: l.sender, sender_name: l.sender_name, mine: l.sender === mine, system: l.kind === 'system', at: l.created_at } : null,
      last_at: r.last_msg_at || r.created_at,
    };
  }));
}));

router.post('/rooms', wrap(async (req, res) => {
  const b = req.body || {}, mine = me(req);
  if (b.kind === 'dm') {
    const [r, i] = String(b.with || '').split(':');
    if (!['employee', 'admin'].includes(r) || !Number(i)) throw wrap.err(400, 'Please choose a person');
    if (b.with === mine) throw wrap.err(400, 'You cannot chat with yourself');
    const who = await resolve([b.with]);
    if (!who.has(b.with)) throw wrap.err(404, 'Person not found');
    return res.json({ id: await tc.dmRoom(mine, req.user.name, b.with, who.get(b.with)) });
  }
  if (b.kind !== 'group') throw wrap.err(400, 'Choose a person or create a group');
  const name = String(b.name || '').trim().slice(0, 60);
  if (!name) throw wrap.err(400, 'Enter a group name');
  const keys = (Array.isArray(b.members) ? b.members : []).map(String).filter(k => k !== mine);
  if (keys.length > 200) throw wrap.err(400, 'A group can have up to 200 members');
  const who = await resolve(keys);
  if (!who.size) throw wrap.err(400, 'Add at least one member');
  const [x] = await db.pool.query('INSERT INTO tc_rooms SET ?', [{ kind: 'group', name, description: String(b.description || '').trim().slice(0, 300) || null, created_by: mine, only_admins: 0, last_msg_id: 0 }]);
  await tc.addMember(x.insertId, mine, req.user.name, true);
  for (const [k, n] of who) await tc.addMember(x.insertId, k, n, false);
  await tc.system(x.insertId, `${req.user.name} created the group “${name}”`, req.user.name);
  for (const [k] of who) {
    const [role, id] = k.split(':');
    await notify({ to_role: role, to_id: role === 'admin' ? null : Number(id), kind: 'team_chat', title: `${req.user.name} added you to “${name}”`, body: '', link: '' });
  }
  res.json({ id: x.insertId });
}));

router.get('/rooms/:id(\\d+)', wrap(async (req, res) => {
  const m = await mem(req, req.params.id), r = await roomOf(req.params.id), mine = me(req);
  const [ms] = await db.pool.query('SELECT member, member_name, is_admin FROM tc_members WHERE room_id=? ORDER BY is_admin DESC, member_name', [r.id]);
  const pr = await presence();
  const keys = ms.map(x => x.member), emp = keys.filter(k => k.startsWith('employee:')).map(k => Number(k.slice(9)));
  const info = {};
  if (emp.length) (await db.pool.query('SELECT id, role, department, is_mentor FROM employees WHERE id IN (?)', [emp]))[0].forEach(e => { info['employee:' + e.id] = e; });
  const hp = await photoFlags(keys);
  const members = ms.map(x => ({ key: x.member, name: x.member_name, is_admin: !!x.is_admin, me: x.member === mine, title: x.member.startsWith('admin:') ? 'Administrator' : (info[x.member] || {}).role || '',
    department: x.member.startsWith('admin:') ? 'Admin' : (info[x.member] || {}).department || '', mentor: !!(info[x.member] || {}).is_mentor, has_photo: hp.has(x.member), ...pr.of(x.member) }));
  const other = r.kind === 'dm' ? members.find(x => !x.me) : null;
  res.json({ id: r.id, kind: r.kind, is_group: r.kind === 'group', team: !!r.team_of, name: r.kind === 'dm' ? (other ? other.name : 'Chat') : r.name, description: r.description || '', only_admins: !!r.only_admins,
    created_at: r.created_at, me: { is_admin: !!m.is_admin, muted: !!m.muted, blocked: !!m.blocked, fav: !!m.fav }, members, other: other ? other.key : null,
    other_id: other && other.key.startsWith('employee:') ? Number(other.key.slice(9)) : null });
}));

router.put('/rooms/:id(\\d+)', wrap(async (req, res) => {
  const m = await mem(req, req.params.id), r = await roomOf(req.params.id);
  if (r.kind !== 'group') throw wrap.err(400, 'Only groups can be edited');
  needAdmin(m);
  const d = {};
  if ('name' in req.body) { d.name = String(req.body.name || '').trim().slice(0, 60); if (!d.name) throw wrap.err(400, 'Enter a group name'); }
  if ('description' in req.body) d.description = String(req.body.description || '').trim().slice(0, 300) || null;
  if ('only_admins' in req.body) d.only_admins = req.body.only_admins ? 1 : 0;
  if (Object.keys(d).length) await db.pool.query('UPDATE tc_rooms SET ? WHERE id=?', [d, r.id]);
  if (d.name && d.name !== r.name) await tc.system(r.id, `${req.user.name} renamed the group to “${d.name}”`, req.user.name);
  if ('only_admins' in d && d.only_admins !== (r.only_admins ? 1 : 0)) await tc.system(r.id, d.only_admins ? 'Only admins can send messages now' : 'All members can send messages now', req.user.name);
  res.json({ ok: true });
}));

router.post('/rooms/:id(\\d+)/mute', wrap(async (req, res) => {
  const m = await mem(req, req.params.id);
  await db.pool.query('UPDATE tc_members SET muted=? WHERE id=?', [req.body.muted ? 1 : 0, m.id]);
  res.json({ ok: true });
}));

// Chat ke options: favourite, clear / delete chat, block, pin message, forward (sab sirf apne liye, doosre ko kuch nahi dikhta)
router.post('/rooms/:id(\\d+)/fav', wrap(async (req, res) => {
  const m = await mem(req, req.params.id);
  await db.pool.query('UPDATE tc_members SET fav=? WHERE id=?', [req.body.fav ? 1 : 0, m.id]);
  res.json({ ok: true });
}));
router.post('/rooms/:id(\\d+)/clear', wrap(async (req, res) => {
  const m = await mem(req, req.params.id), [[mx]] = await db.pool.query('SELECT COALESCE(MAX(id),0) x FROM tc_msgs WHERE room_id=?', [m.room_id]);
  await db.pool.query('UPDATE tc_members SET cleared_id=?, hidden=?, pin_msg=NULL, last_read_id=? WHERE id=?', [mx.x, req.body.hide ? 1 : 0, mx.x, m.id]);
  res.json({ ok: true });
}));
router.post('/rooms/:id(\\d+)/block', wrap(async (req, res) => {
  const m = await mem(req, req.params.id), r = await roomOf(req.params.id);
  if (r.kind !== 'dm') throw wrap.err(400, 'You can block only a personal chat');
  await db.pool.query('UPDATE tc_members SET blocked=? WHERE id=?', [req.body.blocked ? 1 : 0, m.id]);
  res.json({ ok: true });
}));
router.post('/rooms/:id(\\d+)/pin', wrap(async (req, res) => {
  const m = await mem(req, req.params.id), mid = Number(req.body.message_id) || 0;
  if (mid) { const [[x]] = await db.pool.query('SELECT id FROM tc_msgs WHERE id=? AND room_id=? AND COALESCE(deleted,0)=0', [mid, m.room_id]); if (!x) throw wrap.err(404, 'Message not found'); }
  await db.pool.query('UPDATE tc_members SET pin_msg=? WHERE id=?', [mid || null, m.id]);
  res.json({ ok: true });
}));
router.post('/messages/:id(\\d+)/forward', wrap(async (req, res) => {
  const [[x]] = await db.pool.query('SELECT * FROM tc_msgs WHERE id=?', [req.params.id]);
  if (!x || x.deleted || x.kind === 'system') throw wrap.err(404, 'Message not found');
  await mem(req, x.room_id);
  const ids = [...new Set((Array.isArray(req.body.rooms) ? req.body.rooms : []).map(Number).filter(Boolean))].slice(0, 10), mine = me(req);
  if (!ids.length) throw wrap.err(400, 'Choose a chat to forward to');
  let sent = 0;
  for (const rid of ids) {
    const [[m]] = await db.pool.query('SELECT * FROM tc_members WHERE room_id=? AND member=?', [rid, mine]), [[r]] = await db.pool.query('SELECT only_admins FROM tc_rooms WHERE id=?', [rid]);
    if (!m || !r || m.blocked || (r.only_admins && !m.is_admin)) continue;
    const [bl] = await db.pool.query('SELECT 1 FROM tc_members WHERE room_id=? AND member<>? AND blocked=1', [rid, mine]);
    if (bl.length) continue;
    const id = await tc.post(rid, { sender: mine, sender_name: req.user.name, body: x.body, attach: x.attach, attach_type: x.attach_type, attach_name: x.attach_name });
    await db.pool.query('UPDATE tc_msgs SET fwd=1 WHERE id=?', [id]);
    await db.pool.query('UPDATE tc_members SET last_read_id=? WHERE id=?', [id, m.id]);
    sent += 1;
  }
  res.json({ ok: true, sent });
}));

const groupOnly = (r, msg = 'This is only for groups') => { if (r.kind !== 'group') throw wrap.err(400, msg); };
const notTeam = r => { if (r.team_of) throw wrap.err(400, 'Team members are managed by the admin in Mentors & teams.'); };

router.post('/rooms/:id(\\d+)/members', wrap(async (req, res) => {
  const m = await mem(req, req.params.id), r = await roomOf(req.params.id);
  groupOnly(r); notTeam(r); needAdmin(m);
  const who = await resolve(Array.isArray(req.body.add) ? req.body.add : []);
  const [have] = await db.pool.query('SELECT member FROM tc_members WHERE room_id=?', [r.id]);
  const hv = new Set(have.map(h => h.member)), names = [];
  if (have.length + who.size > 200) throw wrap.err(400, 'A group can have up to 200 members');
  for (const [k, n] of who) {
    if (hv.has(k)) continue;
    await tc.addMember(r.id, k, n, false); names.push(n);
    const [role, id] = k.split(':');
    await notify({ to_role: role, to_id: role === 'admin' ? null : Number(id), kind: 'team_chat', title: `${req.user.name} added you to “${r.name}”`, body: '', link: '' });
  }
  if (!names.length) throw wrap.err(400, 'These people are already in the group');
  await tc.system(r.id, `${req.user.name} added ${names.join(', ')}`, req.user.name);
  res.json({ ok: true });
}));

router.post('/rooms/:id(\\d+)/remove', wrap(async (req, res) => {
  const m = await mem(req, req.params.id), r = await roomOf(req.params.id), key = String(req.body.key || '');
  groupOnly(r); notTeam(r); needAdmin(m);
  if (key === me(req)) throw wrap.err(400, 'Use “Exit group” to leave');
  const [[t]] = await db.pool.query('SELECT member_name FROM tc_members WHERE room_id=? AND member=?', [r.id, key]);
  if (!t) throw wrap.err(404, 'Member not found');
  await db.pool.query('DELETE FROM tc_members WHERE room_id=? AND member=?', [r.id, key]);
  await tc.system(r.id, `${req.user.name} removed ${t.member_name}`, req.user.name);
  res.json({ ok: true });
}));

router.post('/rooms/:id(\\d+)/admin', wrap(async (req, res) => {
  const m = await mem(req, req.params.id), r = await roomOf(req.params.id), key = String(req.body.key || '');
  groupOnly(r); needAdmin(m);
  const [[t]] = await db.pool.query('SELECT id, member_name FROM tc_members WHERE room_id=? AND member=?', [r.id, key]);
  if (!t) throw wrap.err(404, 'Member not found');
  if (r.team_of && key === 'employee:' + r.team_of) throw wrap.err(400, 'The mentor is always a group admin');
  await db.pool.query('UPDATE tc_members SET is_admin=? WHERE id=?', [req.body.admin ? 1 : 0, t.id]);
  await tc.system(r.id, req.body.admin ? `${t.member_name} is now a group admin` : `${t.member_name} is no longer a group admin`, req.user.name);
  res.json({ ok: true });
}));

router.post('/rooms/:id(\\d+)/leave', wrap(async (req, res) => {
  const m = await mem(req, req.params.id), r = await roomOf(req.params.id);
  groupOnly(r, 'You cannot leave a one-to-one chat'); notTeam(r);
  await db.pool.query('DELETE FROM tc_members WHERE id=?', [m.id]);
  const [rest] = await db.pool.query('SELECT id, is_admin FROM tc_members WHERE room_id=? ORDER BY id', [r.id]);
  if (!rest.length) {
    await db.pool.query('DELETE FROM tc_msgs WHERE room_id=?', [r.id]);
    await db.pool.query('DELETE FROM tc_rooms WHERE id=?', [r.id]);
  } else {
    if (!rest.some(x => x.is_admin)) await db.pool.query('UPDATE tc_members SET is_admin=1 WHERE id=?', [rest[0].id]);
    await tc.system(r.id, `${req.user.name} left`, req.user.name);
  }
  res.json({ ok: true });
}));

router.delete('/rooms/:id(\\d+)', wrap(async (req, res) => {
  const m = await mem(req, req.params.id), r = await roomOf(req.params.id);
  groupOnly(r, 'You cannot delete a one-to-one chat'); needAdmin(m);
  if (r.team_of && req.user.role !== 'admin') throw wrap.err(403, 'Only the admin can delete a team group');
  await db.pool.query('DELETE FROM tc_msgs WHERE room_id=?', [r.id]);
  await db.pool.query('DELETE FROM tc_members WHERE room_id=?', [r.id]);
  await db.pool.query('DELETE FROM tc_rooms WHERE id=?', [r.id]);
  res.json({ ok: true });
}));

// ---------- Messages ----------
router.get('/rooms/:id(\\d+)/messages', wrap(async (req, res) => {
  const m = await mem(req, req.params.id), id = m.room_id, mine = me(req), clr = Number(m.cleared_id) || 0;
  const after = parseInt(req.query.after, 10), before = parseInt(req.query.before, 10), limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 60, 1), 100);
  let rows, more = false;
  if (Number.isFinite(after)) rows = (await db.pool.query(`SELECT ${COLS} FROM tc_msgs WHERE room_id=? AND id>? AND id>${clr} ORDER BY id LIMIT 200`, [id, after]))[0];
  else if (Number.isFinite(before)) { rows = (await db.pool.query(`SELECT ${COLS} FROM tc_msgs WHERE room_id=? AND id<? AND id>${clr} ORDER BY id DESC LIMIT ?`, [id, before, limit]))[0].reverse(); more = rows.length === limit; }
  else { rows = (await db.pool.query(`SELECT ${COLS} FROM tc_msgs WHERE room_id=? AND id>${clr} ORDER BY id DESC LIMIT ?`, [id, limit]))[0].reverse(); more = rows.length === limit; }
  let changed = [];
  const since = String(req.query.since || '');
  if (Number.isFinite(after) && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(since)) {
    changed = (await db.pool.query(`SELECT ${COLS} FROM tc_msgs WHERE room_id=? AND id<=? AND upd>=DATE_SUB(?, INTERVAL 8 SECOND) ORDER BY id LIMIT 100`, [id, after, since]))[0];
  }
  if (req.query.peek !== '1') {
    const [[mx]] = await db.pool.query('SELECT COALESCE(MAX(id),0) m FROM tc_msgs WHERE room_id=?', [id]);
    await db.pool.query('UPDATE tc_members SET last_read_id=GREATEST(COALESCE(last_read_id,0), ?) WHERE id=?', [mx.m, m.id]);
    await db.pool.query('UPDATE tc_presence SET open_room=?, open_at=NOW() WHERE member=?', [id, mine]);
  }
  const [rd] = await db.pool.query('SELECT member, COALESCE(last_read_id,0) r FROM tc_members WHERE room_id=? AND member<>?', [id, mine]);
  const [ty] = await db.pool.query(`SELECT m.member_name FROM tc_presence p JOIN tc_members m ON m.member=p.member AND m.room_id=? WHERE p.typing_room=? AND p.member<>? AND TIMESTAMPDIFF(SECOND, p.typing_at, NOW()) <= ?`, [id, id, mine, TYPING_SEC]);
  const [[nw]] = await db.pool.query('SELECT NOW() n');
  let pin = null;
  if (m.pin_msg) { const [[p]] = await db.pool.query('SELECT id, sender_name, body, attach_type, deleted FROM tc_msgs WHERE id=? AND room_id=?', [m.pin_msg, id]); if (p && !p.deleted && p.id > clr) pin = { id: p.id, sender_name: p.sender_name, body: String(p.body || '').slice(0, 120), attach_type: p.attach_type }; }
  res.json({ pin, messages: await shape(rows), changed: await shape(changed), reads: Object.fromEntries(rd.map(x => [x.member, Number(x.r)])), typing: ty.map(t => t.member_name), more, now: nw.n });
}));

router.post('/rooms/:id(\\d+)/typing', wrap(async (req, res) => {
  const m = await mem(req, req.params.id);
  await db.pool.query('UPDATE tc_presence SET typing_room=?, typing_at=NOW() WHERE member=?', [m.room_id, me(req)]);
  res.json({ ok: true });
}));

router.post('/rooms/:id(\\d+)/messages', wrap(async (req, res) => {
  const m = await mem(req, req.params.id), r = await roomOf(req.params.id), mine = me(req);
  if (r.only_admins && !m.is_admin) throw wrap.err(403, 'Only group admins can send messages in this group');
  if (r.kind === 'dm') {
    if (m.blocked) throw wrap.err(403, 'You blocked this contact. Unblock to send messages.');
    const [bl] = await db.pool.query('SELECT 1 FROM tc_members WHERE room_id=? AND member<>? AND blocked=1', [r.id, mine]);
    if (bl.length) throw wrap.err(403, 'You cannot send messages to this contact.');
  }
  const body = String(req.body.body || '').trim().slice(0, 4000), att = chatAttach(req.body);
  if (!body && !att.attach) throw wrap.err(400, 'Type a message first');
  let reply = null;
  if (req.body.reply_to) {
    const [[q]] = await db.pool.query('SELECT id FROM tc_msgs WHERE id=? AND room_id=?', [Number(req.body.reply_to) || 0, r.id]);
    reply = q ? q.id : null;
  }
  const id = await tc.post(r.id, { sender: mine, sender_name: req.user.name, body, reply_to: reply, ...att });
  await db.pool.query('UPDATE tc_members SET last_read_id=? WHERE id=?', [id, m.id]);
  await db.pool.query('UPDATE tc_presence SET typing_room=NULL WHERE member=?', [mine]);

  // Baaki members ko notification + sound (jinhone mute kiya ya jinke paas ye chat khula hai unhe nahi)
  const [others] = await db.pool.query('SELECT member, muted FROM tc_members WHERE room_id=? AND member<>?', [r.id, mine]);
  const [pres] = await db.pool.query('SELECT member FROM tc_presence WHERE open_room=? AND TIMESTAMPDIFF(SECOND, open_at, NOW()) <= ?', [r.id, OPEN_SEC]);
  const open = new Set(pres.map(p => p.member));
  const title = r.kind === 'group' ? `${req.user.name} · ${r.name}` : req.user.name, text = notify.preview(body, att.attach_type);
  for (const o of others.slice(0, 80)) {
    if (o.muted || open.has(o.member)) continue;
    const [role, rid] = o.member.split(':');
    await notify({ to_role: role, to_id: role === 'admin' ? null : Number(rid), kind: 'team_chat', title, body: text, link: '' });
  }
  const [[row]] = await db.pool.query('SELECT created_at FROM tc_msgs WHERE id=?', [id]);
  res.json({ id, created_at: row && row.created_at });
}));

router.put('/messages/:id(\\d+)', wrap(async (req, res) => {
  const [[x]] = await db.pool.query('SELECT id, room_id, sender, attach_type, deleted, TIMESTAMPDIFF(SECOND, created_at, NOW()) age FROM tc_msgs WHERE id=?', [req.params.id]);
  if (!x) throw wrap.err(404, 'Message not found');
  await mem(req, x.room_id);
  if (x.sender !== me(req)) throw wrap.err(403, 'You can only edit your own messages');
  if (x.deleted) throw wrap.err(400, 'This message was deleted');
  if (x.age > EDIT_MIN * 60) throw wrap.err(400, `You can edit a message only for ${EDIT_MIN} minutes`);
  const body = String(req.body.body || '').trim().slice(0, 4000);
  if (!body && !x.attach_type) throw wrap.err(400, 'Message cannot be empty');
  await db.pool.query('UPDATE tc_msgs SET body=?, edited=1, upd=NOW() WHERE id=?', [body || null, x.id]);
  res.json({ ok: true });
}));

router.post('/messages/:id(\\d+)/delete', wrap(async (req, res) => {
  const [[x]] = await db.pool.query('SELECT id, room_id, sender FROM tc_msgs WHERE id=?', [req.params.id]);
  if (!x) throw wrap.err(404, 'Message not found');
  const m = await mem(req, x.room_id);
  if (x.sender !== me(req) && !m.is_admin) throw wrap.err(403, 'You can delete only your own messages');
  await db.pool.query('UPDATE tc_msgs SET deleted=1, body=NULL, attach=NULL, attach_type=NULL, attach_name=NULL, reacts=NULL, upd=NOW() WHERE id=?', [x.id]);
  res.json({ ok: true });
}));

router.post('/messages/:id(\\d+)/react', wrap(async (req, res) => {
  const emoji = String(req.body.emoji || '');
  if (!REACTS.includes(emoji)) throw wrap.err(400, 'Choose one of the reactions');
  const [[x]] = await db.pool.query('SELECT id, room_id, reacts, deleted FROM tc_msgs WHERE id=?', [req.params.id]);
  if (!x || x.deleted) throw wrap.err(404, 'Message not found');
  await mem(req, x.room_id);
  let r = {}; try { r = x.reacts ? JSON.parse(x.reacts) : {}; } catch (e) { r = {}; }
  const mine = me(req), had = (r[emoji] || []).includes(mine);
  Object.keys(r).forEach(k => { r[k] = r[k].filter(v => v !== mine); if (!r[k].length) delete r[k]; }); // ek message par ek hi reaction
  if (!had) r[emoji] = [...(r[emoji] || []), mine];
  await db.pool.query('UPDATE tc_msgs SET reacts=?, upd=NOW() WHERE id=?', [Object.keys(r).length ? JSON.stringify(r) : null, x.id]);
  res.json({ ok: true });
}));

router.get('/messages/:id(\\d+)/file', wrap(async (req, res) => {
  const [[x]] = await db.pool.query('SELECT room_id, attach, attach_type, attach_name FROM tc_msgs WHERE id=? AND attach_type IS NOT NULL AND COALESCE(deleted,0)=0', [req.params.id]);
  if (!x) throw wrap.err(404, 'File not found');
  await mem(req, x.room_id);
  res.json({ data: x.attach, type: x.attach_type, name: x.attach_name });
}));

// Message search (apni saari chats me)
router.get('/search', wrap(async (req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 60);
  if (q.length < 2) return res.json([]);
  const like = '%' + q.replace(/[\\%_]/g, c => '\\' + c) + '%';
  const [rows] = await db.pool.query(`SELECT x.id, x.room_id, x.sender_name, x.body, x.created_at FROM tc_msgs x JOIN tc_members mm ON mm.room_id=x.room_id AND mm.member=?
    WHERE x.kind='text' AND COALESCE(x.deleted,0)=0 AND x.body LIKE ? ORDER BY x.id DESC LIMIT 30`, [me(req), like]);
  res.json(rows.map(r => ({ id: r.id, room_id: r.room_id, sender_name: r.sender_name, body: String(r.body || '').slice(0, 140), created_at: r.created_at })));
}));

// Sidebar badge: kitne unread
router.get('/summary', wrap(async (req, res) => {
  const mine = me(req);
  const [[u]] = await db.pool.query(`SELECT COUNT(*) n FROM tc_msgs x JOIN tc_members m ON m.room_id=x.room_id AND m.member=?
    WHERE x.id>COALESCE(m.last_read_id,0) AND x.sender<>? AND x.kind<>'system' AND COALESCE(x.deleted,0)=0 AND COALESCE(m.muted,0)=0`, [mine, mine]);
  res.json({ unread: Number(u.n) || 0 });
}));

module.exports = router;
