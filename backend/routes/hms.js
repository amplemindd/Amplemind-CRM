// Sirf Hospital CRM: ek table me sabhi hospital modules ka data (har CRM ka tenant_id alag)
const router = require('express').Router();
const db = require('../config/db');
const wrap = require('../utils/wrap');
const recycle = require('../utils/recycle');
const MODULES = require('../config/hospital');

const CODE = { Doctors: 'D', 'Nursing Staff': 'N', 'Reception & Billing': 'R', Pharmacy: 'P', Laboratory: 'L' };
const all = u => u.role === 'admin' || u.department === 'Hospital Administration';
const allowed = u => MODULES.filter(m => all(u) || (CODE[u.department] && m.depts.includes(CODE[u.department])));
const tid = req => (req.tenant && req.tenant.id) || 0;
let ready;
const setup = () => ready || (ready = db.raw.query(`CREATE TABLE IF NOT EXISTS hms_records (id INT AUTO_INCREMENT PRIMARY KEY, tenant_id INT NOT NULL,
  module VARCHAR(30) NOT NULL, patient VARCHAR(160) NULL, status VARCHAR(40) NULL, billed_in INT NULL, data LONGTEXT NOT NULL,
  by_name VARCHAR(160) NULL, created_at DATETIME NOT NULL, KEY(tenant_id, module))`).catch(e => { ready = null; throw e; }));

router.use(wrap(async (req, res, next) => {
  if ((req.tenant || db.MAIN).industry !== 'hospital') throw wrap.err(403, 'This is only for Hospital CRM');
  await setup(); next();
}));
const moduleOf = req => { const m = allowed(req.user).find(x => x.key === req.params.m); if (!m) throw wrap.err(403, 'This section is not for your department'); return m; };
const out = r => ({ ...JSON.parse(r.data), id: r.id, module: r.module, patient: r.patient, status: r.status, billed: !!r.billed_in, by: r.by_name });
const rowsOf = async (req, where, params) => (await db.raw.query(`SELECT * FROM hms_records WHERE tenant_id=? AND ${where} ORDER BY id DESC LIMIT 2000`, [tid(req), ...params]))[0].map(out);

router.get('/modules', wrap(async (req, res) => {
  const [c] = await db.raw.query('SELECT module, COUNT(*) n FROM hms_records WHERE tenant_id=? GROUP BY module', [tid(req)]);
  res.json(allowed(req.user).map(m => ({ ...m, count: (c.find(x => x.module === m.key) || {}).n || 0 })));
}));
router.get('/patients', wrap(async (req, res) => res.json((await rowsOf(req, "module='patients'", [])).map(p => `${p.Name} (${p.UHID})`))));
router.get('/timeline', wrap(async (req, res) => {
  const who = String(req.query.patient || '');
  const keys = allowed(req.user).map(m => m.key);
  const uhid = (who.match(/UH\d+/) || [''])[0];
  const rows = uhid ? await rowsOf(req, "(patient=? OR (module='patients' AND data LIKE ?))", [who, `%"${uhid}"%`]) : await rowsOf(req, 'patient=?', [who]);
  res.json(rows.filter(r => keys.includes(r.module)));
}));
router.get('/r/:m', wrap(async (req, res) => res.json(await rowsOf(req, 'module=?', [moduleOf(req).key]))));

const save = async (req, res) => {
  const m = moduleOf(req), b = req.body || {}, id = Number(req.params.id) || 0;
  const data = {};
  m.fields.forEach(f => { data[f.label] = String(b[f.label] == null ? '' : b[f.label]).slice(0, 5000); });
  const patient = m.patient ? String(b.patient || '').trim().slice(0, 160) : null;
  if (m.patient && !patient) throw wrap.err(400, 'Please choose a patient');
  if (!m.patient && !data[m.fields[0].label]) throw wrap.err(400, `Please fill ${m.fields[0].label}`);
  const status = m.status.includes(b.status) ? b.status : m.status[0] || null;
  const who = req.user.name || '';
  let old = null;
  if (id) {
    [[old]] = await db.raw.query('SELECT data FROM hms_records WHERE id=? AND tenant_id=? AND module=?', [id, tid(req), m.key]);
    if (!old) throw wrap.err(404, 'Record not found');
    if (m.key === 'patients') data.UHID = JSON.parse(old.data).UHID;
    await db.raw.query('UPDATE hms_records SET patient=?, status=?, data=? WHERE id=?', [patient, status, JSON.stringify(data), id]);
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
  res.json({ ok: true });
};
router.post('/r/:m', wrap(save));
router.put('/r/:m/:id(\\d+)', wrap(save));
router.delete('/r/:m/:id(\\d+)', wrap(async (req, res) => {
  const m = moduleOf(req), id = Number(req.params.id);
  if (m.key === 'bills') await db.raw.query('UPDATE hms_records SET billed_in=NULL WHERE billed_in=? AND tenant_id=?', [id, tid(req)]);
  await recycle.trash(req, 'hms_records', [['hms_records', 'id=? AND tenant_id=? AND module=?', [id, tid(req), m.key]]]);
  res.json({ ok: true });
}));

module.exports = router;
