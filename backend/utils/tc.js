// Team chat ke helpers (teamchat.js, mentors.js aur live.js teeno use karte hain)
// member key = 'employee:5' ya 'admin:1'
const db = require('../config/db');

const dmKey = (a, b) => [a, b].sort().join('|');

// Room ka aakhri message update
const touchRoom = (roomId, msgId) => db.pool.query('UPDATE tc_rooms SET last_msg_id=?, last_msg_at=NOW() WHERE id=?', [msgId, roomId]);

// Room me ek message daalo (text / attachment / system)
const post = async (roomId, m) => {
  const [x] = await db.pool.query('INSERT INTO tc_msgs SET ?', [{
    room_id: roomId, sender: m.sender, sender_name: m.sender_name || '', kind: m.kind || 'text', body: m.body || null,
    attach: m.attach || null, attach_type: m.attach_type || null, attach_name: m.attach_name || null,
    reply_to: m.reply_to || null, deleted: 0, edited: 0, reacts: null, upd: db.now,
  }]);
  await touchRoom(roomId, x.insertId);
  return x.insertId;
};

// System line ("Rahul added Neha", "Voice call 2:31")
const system = (roomId, text, by = '') => post(roomId, { sender: 'system', sender_name: by, kind: 'system', body: text });

const addMember = (roomId, key, name, isAdmin = false) => db.pool.query('INSERT INTO tc_members SET ?', [{
  room_id: roomId, member: key, member_name: String(name || '').slice(0, 120), is_admin: isAdmin ? 1 : 0, last_read_id: 0, muted: 0,
}]);

// Do employees ki seedhi chat ka room (nahi hai to banao)
const dmRoom = async (aKey, aName, bKey, bName) => {
  const k = dmKey(aKey, bKey);
  const [[old]] = await db.pool.query("SELECT id FROM tc_rooms WHERE dm_key=? AND kind='dm'", [k]);
  if (old) return old.id;
  const [x] = await db.pool.query('INSERT INTO tc_rooms SET ?', [{ kind: 'dm', name: null, dm_key: k, created_by: aKey, only_admins: 0, last_msg_id: 0 }]);
  await addMember(x.insertId, aKey, aName);
  await addMember(x.insertId, bKey, bName);
  return x.insertId;
};

// Mentor ka team group: mentor + uski team (+ jis admin ne team banayi). Admin ne jo log hataye wo group se bhi hat jate hain.
const syncTeamRoom = async (mentor, memberIds, adminUser) => {
  const k = 'team:' + mentor.id;
  let [[room]] = await db.pool.query('SELECT id FROM tc_rooms WHERE dm_key=?', [k]);
  const by = adminUser ? 'admin:' + adminUser.id : 'admin:0';
  if (!room) {
    const [x] = await db.pool.query('INSERT INTO tc_rooms SET ?', [{ kind: 'group', name: `${mentor.name}'s team`, description: 'Team group of your mentor. Updates, tasks and discussions.', dm_key: k, created_by: by, team_of: mentor.id, only_admins: 0, last_msg_id: 0 }]);
    room = { id: x.insertId };
    await system(room.id, `Team group created. ${mentor.name} is the mentor.`);
  }
  const want = new Map([['employee:' + mentor.id, [mentor.name, 1]]]);
  if (memberIds.length) {
    const [emps] = await db.pool.query('SELECT id,name FROM employees WHERE id IN (?)', [memberIds]);
    emps.forEach(e => want.set('employee:' + e.id, [e.name, 0]));
  }
  const [have] = await db.pool.query('SELECT member, is_admin FROM tc_members WHERE room_id=?', [room.id]);
  const haveKeys = new Set(have.map(h => h.member));
  const added = [];
  for (const [key, [name, adm]] of want) if (!haveKeys.has(key)) { await addMember(room.id, key, name, !!adm); added.push(name); }
  if (adminUser && !haveKeys.has(by)) await addMember(room.id, by, adminUser.name, true);
  for (const h of have) {
    if (h.member.startsWith('employee:') && !want.has(h.member)) {
      await db.pool.query('DELETE FROM tc_members WHERE room_id=? AND member=?', [room.id, h.member]);
    }
  }
  // Mentor hamesha group admin
  await db.pool.query('UPDATE tc_members SET is_admin=1 WHERE room_id=? AND member=?', [room.id, 'employee:' + mentor.id]);
  if (added.length) await system(room.id, `${added.join(', ')} ${added.length > 1 ? 'were' : 'was'} added to the team`);
  return room.id;
};

// Mentor hata diya: team group band nahi hota (purani baatein rehti hain), bas "team" tag hat jata hai
const detachTeamRoom = async mentorId => {
  await db.pool.query("UPDATE tc_rooms SET dm_key=NULL, team_of=NULL WHERE dm_key=?", ['team:' + mentorId]);
};

module.exports = { dmKey, post, system, addMember, dmRoom, syncTeamRoom, detachTeamRoom, touchRoom };
