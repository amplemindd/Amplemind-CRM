// Sirf Hospital CRM: ek table me sabhi hospital modules ka data (har CRM ka tenant_id alag)
const router = require('express').Router();
const db = require('../config/db');
const wrap = require('../utils/wrap');
const recycle = require('../utils/recycle');
const MODULES = require('../config/hospital');

const CODE = { Doctors: 'D', 'Nursing Staff': 'N', 'Reception & Billing': 'R', Pharmacy: 'P', Laboratory: 'L', 'Support Staff': 'S' };
const all = u => u.role === 'admin' || u.department === 'Hospital Administration';
// Reception: sirf ye modules, aur inme doctor wali (clinical) / refund wali fields nahi. Admin ki permission setting bhi ise badha nahi sakti
const DESK = 'Reception & Billing';
const DESK_KEYS = ['patients', 'appointments', 'opdreg', 'admissions', 'beds', 'bills', 'insurance'];
const HIDDEN = { patients: ['Medical history'], admissions: ['Reason', 'Discharge summary'], bills: ['Refund'] };
const isDesk = u => u.role === 'employee' && u.department === DESK;
// Doctor: clinical modules hi. Lab / radiology me result sirf padh sakta hai (approve hone ke baad)
const DOC_KEYS = ['patients', 'appointments', 'opd', 'prescriptions', 'admissions', 'certificates', 'vitals', 'nursing', 'lab', 'radiology', 'medmaster', 'templates', 'plans', 'notes', 'followups', 'schedule'];
const READONLY = { lab: ['Sample ID', 'Result', 'Critical', 'Approved by', 'Amount'], radiology: ['Report', 'Radiologist', 'Amount'] };
const isDoc = u => u.role === 'employee' && u.department === 'Doctors';
const forDoctor = m => (READONLY[m.key] ? { ...m, status: [m.status[0]], fields: m.fields.map(f => ({ ...f, ro: READONLY[m.key].includes(f.label) })) } : m);
// Support staff: sirf ye modules. Beds me sirf status badal sakta hai. Admin ki permission setting ise badha nahi sakti
const SUPPORT_KEYS = ['support', 'housekeeping', 'service', 'beds'];
const isSupport = u => u.role === 'employee' && u.department === 'Support Staff';
const forSupport = m => (m.key === 'beds' ? { ...m, fields: m.fields.filter(f => f.label !== 'Charge per day').map(f => ({ ...f, ro: true })) } : m);
const norm = s => String(s || '').toLowerCase().replace(/^dr\.?\s*/, '').trim();
const own = (u, r) => !norm(r.Doctor) || norm(u.name).includes(norm(r.Doctor)) || norm(r.Doctor).includes(norm(u.name));
const scope = (u, rows) => (!isDoc(u) ? rows : rows.filter(r => (r.module !== 'appointments' || own(u, r)) && (!['templates', 'medmaster'].includes(r.module) || r.demo || r.by === u.name)).map(r => {
  if (!READONLY[r.module] || r.status === 'Approved') return r;
  const c = { ...r }; delete c.Result; delete c.Report; return c;
}));
const limit = m => ({ ...m, fields: m.fields.filter(f => !(HIDDEN[m.key] || []).includes(f.label)), status: m.status.filter(s => s !== 'Refunded') });
const clean = (u, rows) => (isSupport(u) ? rows.map(r => { if (r.module !== 'beds') return r; const c = { ...r }; delete c['Charge per day']; return c; }) : isDoc(u) ? scope(u, rows) : isDesk(u) ? rows.map(r => { const c = { ...r }; (HIDDEN[r.module] || []).forEach(k => delete c[k]); return c; }) : rows);

// Admin ne permission badli ho to wahi, warna default
const allowed = (u, cfg = {}) => (isSupport(u) ? MODULES.filter(m => SUPPORT_KEYS.includes(m.key)).map(forSupport) : isDesk(u) ? MODULES.filter(m => DESK_KEYS.includes(m.key)).map(limit) : isDoc(u) ? MODULES.filter(m => DOC_KEYS.includes(m.key)).map(forDoctor) : MODULES.filter(m => all(u) || ((cfg.access || {})[u.department]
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
  // Support staff ke liye baaki saare hospital raaste (reports, files, billing, settings badalna) band
  if (isSupport(req.user) && !(/^\/(modules|patients|support-dashboard|r\/[a-z]+(\/\d+)?)\/?$/.test(req.path) || (req.method === 'GET' && /^\/settings\/?$/.test(req.path)))) return res.status(403).send('This section is not for your department');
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
router.get('/patients', wrap(async (req, res) => res.json((await rowsOf(req, "module='patients'", [])).map(p => (isSupport(req.user) ? { label: `${p.Name} (${p.UHID})`, name: p.Name, uhid: p.UHID } : { label: `${p.Name} (${p.UHID})`, name: p.Name, uhid: p.UHID, phone: p.Phone, age: p.Age, gender: p.Gender, blood: p['Blood group'] })))));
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
  // Support staff bed add nahi kar sakta, sirf status badalta hai (baaki details jaisi hain waisi)
  if (isSupport(req.user) && m.key === 'beds') {
    if (!id || !m.status.includes(b.status)) throw wrap.err(403, 'You can only change the bed status');
    const [x] = await db.raw.query("UPDATE hms_records SET status=? WHERE id=? AND tenant_id=? AND module='beds'", [b.status, id, tid(req)]);
    if (!x.affectedRows) throw wrap.err(404, 'Record not found');
    await audit(req, `edited (${b.status})`, m.key, id);
    return res.json({ ok: true });
  }
  const data = {};
  m.fields.forEach(f => { data[f.label] = String(b[f.label] == null ? '' : b[f.label]).slice(0, 5000); });
  const patient = m.patient ? String(b.patient || '').trim().slice(0, 160) : null;
  if (m.patient && !patient) throw wrap.err(400, 'Please choose a patient');
  if (!m.patient && !data[m.fields[0].label]) throw wrap.err(400, `Please fill ${m.fields[0].label}`);
  if (isDesk(req.user) && m.key === 'bills' && Number(data.Discount) > 0.1 * (Number(data.Amount) || 0)) throw wrap.err(403, 'Discount above 10% needs the admin. Enter the Amount too.');
  const locked = isDoc(req.user) && READONLY[m.key];
  if (locked) m.fields.filter(f => f.ro).forEach(f => { data[f.label] = ''; });
  const status = m.status.includes(b.status) ? b.status : m.status[0] || null;
  const who = req.user.name || '';
  let old = null;
  if (id) {
    [[old]] = await db.raw.query('SELECT data, status FROM hms_records WHERE id=? AND tenant_id=? AND module=?', [id, tid(req), m.key]);
    if (!old) throw wrap.err(404, 'Record not found');
    const before = JSON.parse(old.data);
    if (m.key === 'patients') data.UHID = before.UHID;
    if (before.Dispensed) data.Dispensed = before.Dispensed;
    if (before.demo) data.demo = true;
    if (isDesk(req.user)) (HIDDEN[m.key] || []).forEach(k => { if (before[k] !== undefined) data[k] = before[k]; }); // chhupi fields mitni nahi chahiye
    if (locked) READONLY[m.key].forEach(k => { data[k] = before[k] || ''; });
    await db.raw.query('UPDATE hms_records SET patient=?, status=?, data=? WHERE id=?', [patient, locked ? old.status : status, JSON.stringify(data), id]);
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
  const [[rec]] = await db.raw.query('SELECT data FROM hms_records WHERE id=? AND tenant_id=?', [id, tid(req)]);
  const demo = !!(rec && JSON.parse(rec.data).demo); // demo record doctor bhi hata sakta hai
  if (isDoc(req.user) && !demo && !['templates', 'medmaster', 'schedule'].includes(m.key)) throw wrap.err(403, 'Doctors cannot delete patient records. Please ask the admin.');
  if (isSupport(req.user)) throw wrap.err(403, 'Support staff cannot delete records. Please ask the admin.');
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
// Demo data: har record par demo=true, taaki asli data ko chhue bina hataya ja sake
const demoRows = async req => (await db.raw.query('SELECT id, data FROM hms_records WHERE tenant_id=?', [tid(req)]))[0].filter(r => JSON.parse(r.data).demo);
const demoUser = req => { if (!isDoc(req.user) && !all(req.user)) throw wrap.err(403, 'Not allowed'); };
router.post('/demo', wrap(async (req, res) => {
  demoUser(req);
  if ((await demoRows(req)).length) throw wrap.err(409, 'Demo data is already added');
  for (const [module, patient, status, data] of require('../config/hospitalDemo')(isDoc(req.user) ? req.user.name : '')) {
    const [x] = await db.raw.query('INSERT INTO hms_records (tenant_id,module,patient,status,data,by_name,created_at) VALUES (?,?,?,?,?,?,NOW())',
      [tid(req), module, patient && patient.name, status, JSON.stringify({ ...data, demo: true }), req.user.name || '']);
    if (module === 'patients') {
      const uhid = 'UH' + String(x.insertId).padStart(6, '0');
      await db.raw.query('UPDATE hms_records SET data=? WHERE id=?', [JSON.stringify({ ...data, demo: true, UHID: uhid }), x.insertId]);
      data.ref.name = `${data.Name} (${uhid})`; // baaki demo records isi patient se judte hain
    }
  }
  await audit(req, 'added demo data', 'demo', 0);
  res.json({ ok: true });
}));
router.delete('/demo', wrap(async (req, res) => {
  demoUser(req);
  const ids = (await demoRows(req)).map(r => r.id);
  if (ids.length) {
    await db.raw.query('DELETE FROM hms_files WHERE record_id IN (?) AND tenant_id=?', [ids, tid(req)]);
    await db.raw.query('DELETE FROM hms_records WHERE id IN (?) AND tenant_id=?', [ids, tid(req)]);
  }
  await audit(req, 'removed demo data', 'demo', 0);
  res.json({ ok: true, count: ids.length });
}));
router.get('/doctor-dashboard', wrap(async (req, res) => {
  if (!isDoc(req.user) && !all(req.user)) throw wrap.err(403, 'Not allowed');
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const rows = scope(req.user, await rowsOf(req, "module IN ('appointments','opd','admissions','lab','radiology','followups')", [], 1000000));
  const n = (k, test) => rows.filter(r => k.includes(r.module) && test(r)).length;
  const appts = rows.filter(r => r.module === 'appointments' && r.Date === today);
  res.json({ cards: [['Today’s appointments', appts.length, 'appointments'], ['OPD waiting', n(['opd'], r => r.status === 'Waiting'), 'opd'],
    ['IPD patients', n(['admissions'], r => r.status !== 'Discharged'), 'admissions'], ['Test requests', n(['lab', 'radiology'], r => r.status === 'Requested'), 'lab'],
    ['Pending reports', n(['lab', 'radiology'], r => !['Approved', 'Rejected'].includes(r.status)), 'lab'], ['Follow-ups due', n(['followups'], r => r.status === 'Pending' && r.Date <= today), 'followups']], appts });
}));
router.get('/desk-report', wrap(async (req, res) => {
  if (!isDesk(req.user) && !isDoc(req.user) && !all(req.user)) throw wrap.err(403, 'Not allowed');
  const day = /^\d{4}-\d\d-\d\d$/.test(req.query.day) ? req.query.day : new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const rows = await rowsOf(req, 'DATE(created_at)=?', [day]);
  const n = k => rows.filter(r => r.module === k).length;
  if (isDoc(req.user)) {
    const mine = rows.filter(r => r.by === req.user.name);
    return res.json([['OPD consultations', 'opd'], ['IPD admissions', 'admissions'], ['Prescriptions', 'prescriptions'], ['Lab requests', 'lab'], ['Radiology requests', 'radiology']].map(([l, k]) => [l, mine.filter(r => r.module === k).length]));
  }
  const bills = rows.filter(r => r.module === 'bills');
  const sum = f => bills.reduce((s, r) => s + (Number(r[f]) || 0), 0);
  res.json([['Patients registered', n('patients')], ['Appointments booked', n('appointments')], ['OPD registrations', n('opdreg')], ['IPD admissions', n('admissions')],
    ['Bills made', bills.length], ['Collected on these bills', `₹${sum('Paid')}`], ['Pending on these bills', `₹${sum('Amount') - sum('Discount') - sum('Paid')}`]]);
}));
router.get('/support-dashboard', wrap(async (req, res) => {
  if (!isSupport(req.user) && req.user.department !== 'Nursing Staff' && !all(req.user)) throw wrap.err(403, 'Not allowed');
  const rows = await rowsOf(req, "module IN ('beds','support','housekeeping','service')", [], 1000000);
  const of = k => rows.filter(r => r.module === k);
  const mine = r => !norm(r['Assigned to']) || norm(r['Assigned to']) === norm(req.user.name);
  const patients = of('support').filter(r => r.status !== 'Done' && mine(r));
  const open = of('service').filter(r => r.status !== 'Resolved');
  res.json({
    cards: [['Assigned patients', new Set(patients.map(r => r.patient)).size, 'support'], ['Occupied beds', of('beds').filter(r => r.status === 'Occupied').length, 'beds'],
      ['Available beds', of('beds').filter(r => r.status === 'Available').length, 'beds'], ['Housekeeping pending', of('housekeeping').filter(r => r.status !== 'Done' && mine(r)).length, 'housekeeping'],
      ['Service requests', open.length, 'service']],
    patients: patients.slice(0, 8).map(r => ({ id: r.id, patient: r.patient, room: r['Room / bed'], type: r.Type, status: r.status })),
    requests: open.slice(0, 6).map(r => ({ id: r.id, title: r.Request, room: r['Room / area'], priority: r.Priority })),
  });
}));
router.get('/admin-dashboard', wrap(async (req, res) => {
  adminOnly(req);
  const rows = await rowsOf(req, '1=1', [], 1000000);
  const of = k => rows.filter(r => r.module === k);
  const num = v => Number(v) || 0;
  const days = Array.from({ length: 7 }, (_, i) => new Date(Date.now() - (6 - i) * 864e5).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }));
  const today = days[6];
  const money = d => of('bills').filter(r => r.Date === d).reduce((s, r) => s + num(r.Paid) - num(r.Refund), 0);
  const [emps] = await db.pool.query("SELECT department FROM employees WHERE COALESCE(status,'')<>'Inactive'");
  const beds = of('beds'), used = beds.filter(b => b.status === 'Occupied').length, free = beds.filter(b => b.status === 'Available').length;
  const [log] = await db.raw.query("SELECT who, action, module, DATE_FORMAT(at,'%d %b, %h:%i %p') AS at FROM hms_audit WHERE tenant_id=? ORDER BY id DESC LIMIT 6", [tid(req)]);
  res.json({
    cards: [['Total patients', of('patients').length, 'patients'], ['Today’s appointments', of('appointments').filter(r => r.Date === today).length, 'appointments'],
      ['Total doctors', emps.filter(e => e.department === 'Doctors').length, ''], ['Total staff', emps.length, ''],
      ['IPD patients', of('admissions').filter(r => r.status !== 'Discharged').length, 'admissions'], ['Available beds', free, 'beds'], ['Today’s revenue (₹)', money(today), 'bills']],
    trend: days.map(d => [d.slice(5), of('opd').filter(r => r.Date === d).length, of('admissions').filter(r => r['Admit date'] === d).length]),
    revenue: days.map(d => [d.slice(5), money(d)]),
    departments: [['OPD', 'opd'], ['IPD', 'admissions'], ['Lab', 'lab'], ['Radiology', 'radiology'], ['Pharmacy', 'prescriptions']].map(([l, k]) => [l, of(k).length]),
    beds: [beds.length, used, free],
    activity: log.map(a => ({ ...a, title: (MODULES.find(m => m.key === a.module) || {}).title || a.module })),
  });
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
