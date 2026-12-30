// Sirf Hospital CRM: ek table me sabhi hospital modules ka data (har CRM ka tenant_id alag)
const router = require('express').Router();
const db = require('../config/db');
const wrap = require('../utils/wrap');
const recycle = require('../utils/recycle');
const MODULES = require('../config/hospital');

const CODE = { Doctors: 'D', 'Nursing Staff': 'N', 'Reception & Billing': 'R', Pharmacy: 'P', Laboratory: 'L' };
const all = u => u.role === 'admin' || u.department === 'Hospital Administration';
// Reception: sirf ye modules, aur inme doctor wali (clinical) / refund wali fields nahi. Admin ki permission setting bhi ise badha nahi sakti
const DESK = 'Reception & Billing';
const DESK_KEYS = ['patients', 'appointments', 'opdreg', 'admissions', 'beds', 'bills', 'insurance'];
const HIDDEN = { patients: ['Medical history'], admissions: ['Reason', 'Discharge summary'], bills: ['Refund'] };
const isDesk = u => u.role === 'employee' && u.department === DESK;
const limit = m => ({ ...m, fields: m.fields.filter(f => !(HIDDEN[m.key] || []).includes(f.label)), status: m.status.filter(s => s !== 'Refunded') });
const clean = (u, rows) => (isDesk(u) ? rows.map(r => { const c = { ...r }; (HIDDEN[r.module] || []).forEach(k => delete c[k]); return c; }) : rows);

// Admin ne permission badli ho to wahi, warna default
const allowed = (u, cfg = {}) => (isDesk(u) ? MODULES.filter(m => DESK_KEYS.includes(m.key)).map(limit) : MODULES.filter(m => all(u) || ((cfg.access || {})[u.department]
  ? cfg.access[u.department].includes(m.key) : CODE[u.department] && m.depts.includes(CODE[u.department]))));
const me = u => (u.role === 'admin' ? 'admin' : `e${u.id}`);
const audit = (req, action, module, id) => db.raw.query('INSERT INTO hms_audit (tenant_id,who,action,module,record_id,at) VALUES (?,?,?,?,?,NOW())', [tid(req), req.user.name || '', action, module, id]);
const adminOnly = req => { if (!all(req.user)) throw wrap.err(403, 'Only the admin can do this'); };
const config = async req => { const [[c]] = await db.raw.query('SELECT data FROM hms_settings WHERE tenant_id=?', [tid(req)]); return c ? JSON.parse(c.data) : {}; };
const EXTRA = ['hms_audit (id INT AUTO_INCREMENT PRIMARY KEY, tenant_id INT NOT NULL, who VARCHAR(160), action VARCHAR(30), module VARCHAR(30), record_id INT, at DATETIME, KEY(tenant_id))',
  'hms_files (id INT AUTO_INCREMENT PRIMARY KEY, tenant_id INT NOT NULL, record_id INT NOT NULL, name VARCHAR(200), data LONGTEXT NOT NULL, KEY(tenant_id, record_id))',
  'hms_settings (tenant_id INT PRIMARY KEY, data LONGTEXT NOT NULL)'];
const tid = req => (req.tenant && req.tenant.id) || 0;
let ready;
const setup = () => ready || (ready = db.raw.query(`CREATE TABLE IF NOT EXISTS hms_records (id INT AUTO_INCREMENT PRIMARY KEY, tenant_id INT NOT NULL,
  module VARCHAR(30) NOT NULL, patient VARCHAR(160) NULL, status VARCHAR(40) NULL, billed_in INT NULL, data LONGTEXT NOT NULL,
  by_name VARCHAR(160) NULL, created_at DATETIME NOT NULL, KEY(tenant_id, module))`)
  .then(() => Promise.all(EXTRA.map(t => db.raw.query(`CREATE TABLE IF NOT EXISTS ${t}`)))).catch(e => { ready = null; throw e; }));

router.use((req, res, next) => {
  if ((req.tenant || db.MAIN).industry !== 'hospital') return res.status(403).send('This is only for Hospital CRM');
  return setup().then(() => config(req)).then(cfg => { req.cfg = cfg; next(); })
    .catch(e => { console.error(e); res.status(500).send(e.message); });
});
const moduleOf = req => { const m = allowed(req.user, req.cfg).find(x => x.key === req.params.m); if (!m) throw wrap.err(403, 'This section is not for your department'); return m; };
const out = r => ({ ...JSON.parse(r.data), id: r.id, module: r.module, patient: r.patient, status: r.status, billed: !!r.billed_in, by: r.by_name });
const rowsOf = async (req, where, params, limit = 2000) => (await db.raw.query(`SELECT * FROM hms_records WHERE tenant_id=? AND ${where} ORDER BY id DESC LIMIT ${limit}`, [tid(req), ...params]))[0].map(out);

router.get('/modules', wrap(async (req, res) => {
  const [c] = await db.raw.query('SELECT module, COUNT(*) n FROM hms_records WHERE tenant_id=? GROUP BY module', [tid(req)]);
  const [p] = await db.raw.query('SELECT module, status, COUNT(*) n FROM hms_records WHERE tenant_id=? GROUP BY module, status', [tid(req)]);
  res.json(allowed(req.user, req.cfg).map(m => ({ ...m, count: (c.find(x => x.module === m.key) || {}).n || 0,
    pending: m.status.length && m.key !== 'beds' ? (p.find(x => x.module === m.key && x.status === m.status[0]) || {}).n || 0 : 0 })));
}));
router.get('/patients', wrap(async (req, res) => res.json((await rowsOf(req, "module='patients'", [])).map(p => ({ label: `${p.Name} (${p.UHID})`, phone: p.Phone })))));
router.get('/timeline', wrap(async (req, res) => {
  const who = String(req.query.patient || '');
  const keys = allowed(req.user, req.cfg).map(m => m.key);
  const uhid = (who.match(/UH\d+/) || [''])[0];
  const rows = uhid ? await rowsOf(req, "(patient=? OR (module='patients' AND data LIKE ?))", [who, `%"${uhid}"%`]) : await rowsOf(req, 'patient=?', [who]);
  res.json(clean(req.user, rows.filter(r => keys.includes(r.module))));
}));
router.get('/r/:m', wrap(async (req, res) => res.json(clean(req.user, await rowsOf(req, 'module=?', [moduleOf(req).key])))));

const save = async (req, res) => {
  const m = moduleOf(req), b = req.body || {}, id = Number(req.params.id) || 0;
  const data = {};
  m.fields.forEach(f => { data[f.label] = String(b[f.label] == null ? '' : b[f.label]).slice(0, 5000); });
  const patient = m.patient ? String(b.patient || '').trim().slice(0, 160) : null;
  if (m.patient && !patient) throw wrap.err(400, 'Please choose a patient');
  if (!m.patient && !data[m.fields[0].label]) throw wrap.err(400, `Please fill ${m.fields[0].label}`);
  if (isDesk(req.user) && m.key === 'bills' && Number(data.Discount) > 0.1 * (Number(data.Amount) || 0)) throw wrap.err(403, 'Discount above 10% needs the admin. Enter the Amount too.');
  const status = m.status.includes(b.status) ? b.status : m.status[0] || null;
  const who = req.user.name || '';
  let old = null;
  if (id) {
    [[old]] = await db.raw.query('SELECT data FROM hms_records WHERE id=? AND tenant_id=? AND module=?', [id, tid(req), m.key]);
    if (!old) throw wrap.err(404, 'Record not found');
    const before = JSON.parse(old.data);
    if (m.key === 'patients') data.UHID = before.UHID;
    if (before.Dispensed) data.Dispensed = before.Dispensed;
    if (isDesk(req.user)) (HIDDEN[m.key] || []).forEach(k => { if (before[k] !== undefined) data[k] = before[k]; }); // chhupi fields mitni nahi chahiye
    await db.raw.query('UPDATE hms_records SET patient=?, status=?, data=? WHERE id=?', [patient, status, JSON.stringify(data), id]);
    await audit(req, `edited (${status || 'saved'})`, m.key, id);
    return res.json({ ok: true });
  }
  // Naya bill aur Amount khali: patient ke baaki (unbilled) charges apne aap jud jate hain
  let charges = [];
  if (m.key === 'bills' && !data.Amount) {
    charges = (await rowsOf(req, "patient=? AND billed_in IS NULL AND module<>'bills'", [patient]))
      .filter(r => Number(r.Amount) > 0 && ['opd', 'prescriptions', 'lab', 'radiology', 'admissions', 'ot', 'emergency'].includes(r.module) && !['Cancelled', 'Rejected', 'Requested', 'Sent to pharmacy'].includes(r.status));
    data.Amount = String(charges.reduce((s, r) => s + Number(r.Amount), 0));
    if (!data.Particulars) data.Particulars = charges.map(r => `${MODULES.find(x => x.key === r.module).title}: ₹${r.Amount}`).join('\n');
  }
  const [x] = await db.raw.query('INSERT INTO hms_records (tenant_id,module,patient,status,data,by_name,created_at) VALUES (?,?,?,?,?,?,NOW())', [tid(req), m.key, patient, status, JSON.stringify(data), who]);
  if (m.key === 'patients') await db.raw.query('UPDATE hms_records SET data=? WHERE id=?', [JSON.stringify({ ...data, UHID: 'UH' + String(x.insertId).padStart(6, '0') }), x.insertId]);
  if (charges.length) await db.raw.query('UPDATE hms_records SET billed_in=? WHERE id IN (?) AND tenant_id=?', [x.insertId, charges.map(r => r.id), tid(req)]);
  await audit(req, 'added', m.key, x.insertId);
  res.json({ ok: true });
};
router.post('/r/:m', wrap(save));
router.put('/r/:m/:id(\\d+)', wrap(save));
router.delete('/r/:m/:id(\\d+)', wrap(async (req, res) => {
  const m = moduleOf(req), id = Number(req.params.id);
  if (isDesk(req.user)) throw wrap.err(403, 'Reception cannot delete records. Please ask the admin.');
  if (m.key === 'bills') await db.raw.query('UPDATE hms_records SET billed_in=NULL WHERE billed_in=? AND tenant_id=?', [id, tid(req)]);
  const [[own]] = await db.raw.query('SELECT id FROM hms_records WHERE id=? AND tenant_id=? AND module=?', [id, tid(req), m.key]);
  if (!own) throw wrap.err(404, 'Record not found');
  await recycle.trash(req, 'hms_records', [['hms_records', 'id=? AND tenant_id=?', [id, tid(req)]], ['hms_files', 'record_id=? AND tenant_id=?', [id, tid(req)], 'record_id']]);
  await audit(req, 'deleted', m.key, id);
  res.json({ ok: true });
}));

// Record dekhne ki permission ho tabhi uske documents
const record = async req => {
  const m = moduleOf(req);
  const [[r]] = await db.raw.query('SELECT * FROM hms_records WHERE id=? AND tenant_id=? AND module=?', [Number(req.params.id), tid(req), m.key]);
  if (!r) throw wrap.err(404, 'Record not found');
  return r;
};
router.get('/r/:m/:id(\\d+)/files', wrap(async (req, res) => {
  const r = await record(req);
  res.json((await db.raw.query('SELECT id, name, data FROM hms_files WHERE record_id=? AND tenant_id=?', [r.id, tid(req)]))[0]);
}));
router.post('/r/:m/:id(\\d+)/files', wrap(async (req, res) => {
  const r = await record(req), { name, data } = req.body || {};
  if (!/^data:(image\/(png|jpe?g|webp)|application\/pdf);base64,/.test(data || '') || data.length > 7e6) throw wrap.err(400, 'Upload a photo or PDF up to 5 MB');
  await db.raw.query('INSERT INTO hms_files (tenant_id,record_id,name,data) VALUES (?,?,?,?)', [tid(req), r.id, String(name || 'document').slice(0, 200), data]);
  await audit(req, 'uploaded file', r.module, r.id);
  res.json({ ok: true });
}));

// Medicine dena: stock ghatta hai aur amount prescription me judta hai
router.post('/r/:m/:id(\\d+)/dispense', wrap(async (req, res) => {
  if (!all(req.user) && req.user.department !== 'Pharmacy') throw wrap.err(403, 'Only the pharmacy can dispense medicines');
  const r = await record(req), qty = Math.floor(Number(req.body.qty));
  if (r.module !== 'prescriptions' || !(qty > 0)) throw wrap.err(400, 'Enter a valid quantity');
  if (r.billed_in) throw wrap.err(409, 'This prescription is already billed');
  const c = await db.pool.getConnection();
  try {
    await c.beginTransaction();
    const [[med]] = await c.query("SELECT * FROM hms_records WHERE id=? AND tenant_id=? AND module='medicines' FOR UPDATE", [Number(req.body.medicine), tid(req)]);
    const [[rx]] = await c.query('SELECT data FROM hms_records WHERE id=? FOR UPDATE', [r.id]);
    if (!med) throw wrap.err(404, 'Medicine not found');
    const stock = JSON.parse(med.data), d = JSON.parse(rx.data);
    if (Number(stock.Quantity) < qty) throw wrap.err(409, `Only ${stock.Quantity || 0} in stock`);
    stock.Quantity = String(Number(stock.Quantity) - qty);
    d.Amount = String((Number(d.Amount) || 0) + qty * (Number(stock.Price) || 0));
    d.Dispensed = `${d.Dispensed ? d.Dispensed + ', ' : ''}${stock.Name} x ${qty}`;
    await c.query('UPDATE hms_records SET data=? WHERE id=?', [JSON.stringify(stock), med.id]);
    await c.query("UPDATE hms_records SET data=?, status='Dispensed' WHERE id=?", [JSON.stringify(d), r.id]);
    await c.commit();
  } catch (e) { await c.rollback(); throw e; } finally { c.release(); }
  await audit(req, 'dispensed medicine', r.module, r.id);
  res.json({ ok: true });
}));

router.get('/report', wrap(async (req, res) => {
  adminOnly(req);
  const day = (v, d) => (/^\d{4}-\d\d-\d\d$/.test(v) ? v : d);
  const rows = await rowsOf(req, 'DATE(created_at) BETWEEN ? AND ?', [day(req.query.from, '2000-01-01'), day(req.query.to, '2999-12-31')], 1000000);
  const sum = (mod, field, test = () => true) => rows.filter(r => r.module === mod && test(r)).reduce((s, r) => s + (Number(r[field]) || 0), 0);
  const beds = await rowsOf(req, "module='beds'", []);
  res.json({
    totals: [['Bill payments received', sum('bills', 'Paid') - sum('bills', 'Refund')], ['Bills pending', sum('bills', 'Amount') - sum('bills', 'Discount') - sum('bills', 'Paid')],
      ['Other income', sum('accounts', 'Amount', r => r.Type === 'Income')], ['Expenses', sum('accounts', 'Amount', r => ['Expense', 'Vendor payment', 'Salary', 'Refund'].includes(r.Type))],
      ['Beds occupied', `${beds.filter(b => b.status === 'Occupied').length} of ${beds.length}`]],
    modules: MODULES.map(m => [m.title, rows.filter(r => r.module === m.key).length]).filter(x => x[1]),
  });
}));
router.get('/desk-report', wrap(async (req, res) => {
  if (!isDesk(req.user) && !all(req.user)) throw wrap.err(403, 'Not allowed');
  const day = /^\d{4}-\d\d-\d\d$/.test(req.query.day) ? req.query.day : new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const rows = await rowsOf(req, 'DATE(created_at)=?', [day]);
  const n = k => rows.filter(r => r.module === k).length;
  const bills = rows.filter(r => r.module === 'bills');
  const sum = f => bills.reduce((s, r) => s + (Number(r[f]) || 0), 0);
  res.json([['Patients registered', n('patients')], ['Appointments booked', n('appointments')], ['OPD registrations', n('opdreg')], ['IPD admissions', n('admissions')],
    ['Bills made', bills.length], ['Collected on these bills', `₹${sum('Paid')}`], ['Pending on these bills', `₹${sum('Amount') - sum('Discount') - sum('Paid')}`]]);
}));
router.get('/audit', wrap(async (req, res) => {
  adminOnly(req);
  res.json((await db.raw.query("SELECT who, action, module, record_id, DATE_FORMAT(at,'%d %b %Y, %h:%i %p') at FROM hms_audit WHERE tenant_id=? ORDER BY id DESC LIMIT 300", [tid(req)]))[0]);
}));
router.get('/backup', wrap(async (req, res) => { adminOnly(req); res.json(await rowsOf(req, '1=1', [], 1000000)); }));

router.get('/settings', wrap(async (req, res) => res.json({
  admin: all(req.user), signature: (req.cfg.signs || {})[me(req.user)] || '',
  departments: all(req.user) ? Object.keys(CODE).map(d => [d, allowed({ role: 'employee', department: d }, req.cfg).map(m => m.key)]) : [],
})));
router.put('/settings', wrap(async (req, res) => {
  const cfg = req.cfg, { access, signature } = req.body || {};
  if (access) { adminOnly(req); cfg.access = access; }
  if (signature !== undefined) {
    if (signature && (!/^data:image\/(png|jpe?g|webp);base64,/.test(signature) || signature.length > 4e5)) throw wrap.err(400, 'Signature must be a photo under 300 KB');
    cfg.signs = { ...cfg.signs, [me(req.user)]: signature };
  }
  await db.raw.query('REPLACE INTO hms_settings (tenant_id,data) VALUES (?,?)', [tid(req), JSON.stringify(cfg)]);
  await audit(req, access ? 'changed permissions' : 'updated signature', 'settings', 0);
  res.json({ ok: true });
}));

module.exports = router;
