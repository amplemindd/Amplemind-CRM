// Recently deleted: delete hua record 30 din tak yahan rehta hai (restore ho sakta hai), uske baad hamesha ke liye hat jata hai.
const db = require('../config/db');
const wrap = require('./wrap');

const DAYS = 30;
let ready;
const setup = () => ready || (ready = (async () => {
  await db.raw.query(`CREATE TABLE IF NOT EXISTS recycle_bin (id INT AUTO_INCREMENT PRIMARY KEY, tenant_id INT NOT NULL, kind VARCHAR(40) NOT NULL,
    label VARCHAR(255) NULL, deleted_by VARCHAR(160) NULL, deleted_at DATETIME NOT NULL, KEY(tenant_id, deleted_at))`);
  // Har delete hui row alag (photo / document wale bade records bhi aaram se save ho)
  await db.raw.query(`CREATE TABLE IF NOT EXISTS recycle_rows (id INT AUTO_INCREMENT PRIMARY KEY, bin_id INT NOT NULL, tenant_id INT NOT NULL,
    tbl VARCHAR(64) NOT NULL, fk VARCHAR(64) NULL, data LONGTEXT NOT NULL, KEY(bin_id), KEY(tenant_id))`);
})().catch(e => { ready = null; throw e; }));

// List me dikhane ke liye naam
const labelOf = row => {
  let r = row;
  if (r.data) { try { r = { ...r, ...JSON.parse(r.data) }; } catch (e) { /* JSON nahi hai */ } }
  const v = r.business || r.contact || r.fullName || r.name || r.title || r.candidate || r.client
    || (r.employee && r.slip_month && `${r.employee} (${r.slip_month})`) || r.label || r.no || r.patient || r.Name || `#${r.id}`;
  return String(v).slice(0, 250);
};

const transaction = async fn => {
  await setup();
  const conn = await db.pool.getConnection(); // ye connection bhi CRM ke prefix wale table naam use karta hai
  try {
    await conn.beginTransaction();
    const out = await fn(conn);
    await conn.commit();
    return out;
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
};

// parts = [[table, where, params, fk], ...]. Pehla part main record, baaki usse judi rows (fk = main record ki id wala column)
const trash = (req, kind, parts) => transaction(async conn => {
  const tid = (req.tenant && req.tenant.id) || 0;
  let binId = 0;
  for (const [table, where, params, fk] of parts) {
    const [rows] = await conn.query(`SELECT * FROM \`${table}\` WHERE ${where} FOR UPDATE`, params);
    if (!binId) {
      if (!rows.length) return false; // pehle hi delete ho chuka
      const u = req.user || {};
      const [x] = await conn.query('INSERT INTO recycle_bin (tenant_id,kind,label,deleted_by,deleted_at) VALUES (?,?,?,?,NOW())',
        [tid, kind, labelOf(rows[0]), `${u.name || ''}${u.role && u.role !== 'admin' ? ` (${u.role})` : ''}`.slice(0, 160)]);
      binId = x.insertId;
    }
    for (const row of rows) await conn.query('INSERT INTO recycle_rows (bin_id,tenant_id,tbl,fk,data) VALUES (?,?,?,?,?)', [binId, tid, table, fk || null, JSON.stringify(row)]);
    if (rows.length) await conn.query(`DELETE FROM \`${table}\` WHERE ${where}`, params);
  }
  return true;
});

// Details me sirf ye fields dikhate hain (password, bank, Aadhaar jaisi cheezein kabhi nahi)
const SHOW = { phone: 'Phone', email: 'Email', course: 'Course', username: 'Username', business: 'Business', contact: 'Contact', city: 'City', product: 'Product',
  stage: 'Stage', assigned_to: 'Assigned to', role: 'Role', department: 'Department', joined: 'Joined', designation: 'Designation', title: 'Title',
  no: 'Number', receipt_no: 'Receipt', client: 'Client', for_what: 'For', total: 'Total', paid: 'Paid', amount: 'Amount', status: 'Status',
  priority: 'Priority', deadline: 'Deadline', employee: 'Employee', slip_month: 'Month', net: 'Net salary', marks: 'Marks', exam_date: 'Exam date',
  category: 'Category', price: 'Price', channel: 'Channel', message: 'Message' };
const LINKED = { student_attendance: 'attendance days', student_results: 'results', assignment_submissions: 'submissions', assignment_files: 'files',
  lead_docs: 'documents', admission_docs: 'documents', tc_members: 'members', tc_msgs: 'messages' };

const summary = data => {
  let r = {};
  try { r = JSON.parse(data); if (r.data) r = { ...r, ...JSON.parse(r.data) }; } catch (e) { /* kharab data ho to khali */ }
  return {
    photo: /^data:image\//.test(r.photo || '') ? r.photo : '',
    info: Object.entries(SHOW).filter(([k]) => r[k] !== null && r[k] !== undefined && r[k] !== '').map(([k, l]) => [l, String(r[k]).slice(0, 200)]),
  };
};

const list = async tid => {
  await purge();
  const [rows] = await db.raw.query(`SELECT id, kind, label, deleted_by, DATE_FORMAT(deleted_at,'%d %b %Y, %h:%i %p') deleted_on,
      GREATEST(0, ${DAYS} - TIMESTAMPDIFF(DAY, deleted_at, NOW())) days_left FROM recycle_bin WHERE tenant_id=? ORDER BY id DESC`, [tid]);
  // Har item ki pehli row = main record
  const [main] = await db.raw.query('SELECT r.bin_id, r.data FROM recycle_rows r JOIN (SELECT MIN(id) id FROM recycle_rows WHERE tenant_id=? GROUP BY bin_id) f ON f.id=r.id', [tid]);
  const [counts] = await db.raw.query('SELECT bin_id, tbl, COUNT(*) n FROM recycle_rows WHERE tenant_id=? GROUP BY bin_id, tbl', [tid]);
  const byId = new Map(main.map(m => [m.bin_id, summary(m.data)]));
  return rows.map(r => ({ ...r, ...(byId.get(r.id) || { photo: '', info: [] }),
    linked: counts.filter(c => c.bin_id === r.id && LINKED[c.tbl]).map(c => `${c.n} ${LINKED[c.tbl]}`) }));
};

const nextNo = async (conn, table, col, prefix) => {
  const [[{ m }]] = await conn.query(`SELECT COALESCE(MAX(CAST(SUBSTRING(${col},4) AS UNSIGNED)),0) m FROM \`${table}\` WHERE ${col} LIKE '${prefix}%'`);
  return prefix + String(Number(m) + 1).padStart(4, '0');
};

// Restore se pehle: takraav (same username / number) sambhalo. Return = user ko dikhane wala note
const prepare = async (conn, kind, row) => {
  if (kind === 'employees' && row.username) {
    const [[d]] = await conn.query('SELECT id FROM employees WHERE username=?', [row.username]);
    if (d) { row.username = null; row.password_hash = null; row.login_enabled = 0; return 'Its username is now used by someone else, so please create a new login.'; }
  }
  if (kind === 'quotations' && row.no) {
    const [[d]] = await conn.query('SELECT id FROM quotations WHERE no=?', [row.no]);
    if (d) { row.no = await nextNo(conn, 'quotations', 'no', 'QT-'); return `Restored with a new number: ${row.no}`; }
  }
  if (kind === 'payment_history') {
    if (row.payment_id) {
      const [[p]] = await conn.query('SELECT paid FROM payments WHERE id=?', [row.payment_id]);
      const [[h]] = await conn.query('SELECT COALESCE(SUM(amount),0) s FROM payment_history WHERE payment_id=?', [row.payment_id]);
      if (p && Number(h.s) + Number(row.amount) > Number(p.paid) + 0.01) throw wrap.err(409, 'A receipt for this amount already exists (it was created again automatically).');
    }
    const [[d]] = await conn.query('SELECT id FROM payment_history WHERE receipt_no=?', [row.receipt_no]);
    if (d) { row.receipt_no = await nextNo(conn, 'payment_history', 'receipt_no', 'RC-'); return `Restored with a new receipt number: ${row.receipt_no}`; }
  }
  if (kind === 'student_results') {
    const [[s]] = await conn.query('SELECT id FROM students WHERE id=?', [row.student_id]);
    if (!s) throw wrap.err(409, 'Please restore the student first.');
  }
  if (kind === 'tc_rooms' && row.dm_key) {
    const [[d]] = await conn.query('SELECT id FROM tc_rooms WHERE dm_key=?', [row.dm_key]);
    if (d) throw wrap.err(409, 'A new group for this team already exists.');
  }
  return '';
};

const restore = (tid, id) => transaction(async conn => {
  const [[bin]] = await conn.query(`SELECT * FROM recycle_bin WHERE id=? AND tenant_id=? AND deleted_at > NOW() - INTERVAL ${DAYS} DAY FOR UPDATE`, [id, tid]);
  if (!bin) throw wrap.err(404, 'This item is no longer available');
  const [items] = await conn.query('SELECT tbl, fk, data FROM recycle_rows WHERE bin_id=? ORDER BY id', [bin.id]);
  let mainId = 0, note = '';
  try {
    for (let i = 0; i < items.length; i++) {
      const { tbl, fk, data } = items[i], row = JSON.parse(data);
      if (!i) note = await prepare(conn, bin.kind, row);
      else if (fk) row[fk] = mainId;
      const [[used]] = await conn.query(`SELECT id FROM \`${tbl}\` WHERE id=?`, [row.id]);
      if (used) delete row.id; // purani id kisi aur ko mil chuki ho to nayi id
      const [x] = await conn.query(`INSERT INTO \`${tbl}\` SET ?`, [row]);
      if (!i) mainId = row.id || x.insertId;
    }
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') throw wrap.err(409, 'Cannot restore: the same username or entry already exists.');
    throw e;
  }
  await conn.query('DELETE FROM recycle_rows WHERE bin_id=?', [bin.id]);
  await conn.query('DELETE FROM recycle_bin WHERE id=?', [bin.id]);
  return note;
});

const remove = (tid, id) => transaction(async conn => {
  await conn.query('DELETE FROM recycle_rows WHERE bin_id=? AND tenant_id=?', [id, tid]);
  await conn.query('DELETE FROM recycle_bin WHERE id=? AND tenant_id=?', [id, tid]);
});

// 30 din se purana sab hamesha ke liye hatao (sabhi CRM)
const purge = async () => {
  await setup();
  await db.raw.query(`DELETE r FROM recycle_rows r JOIN recycle_bin b ON b.id=r.bin_id WHERE b.deleted_at <= NOW() - INTERVAL ${DAYS} DAY`);
  await db.raw.query(`DELETE FROM recycle_bin WHERE deleted_at <= NOW() - INTERVAL ${DAYS} DAY`);
};

const start = () => {
  const run = () => purge().catch(e => console.error('Recycle bin cleanup:', e.message));
  run();
  setInterval(run, 3600000).unref();
};

module.exports = { trash, list, restore, remove, purge, start };
