const router = require('express').Router();
const db = require('../config/db');
const wrap = require('../utils/wrap');
const recycle = require('../utils/recycle');
const MODULES = require('../config/hospital');

const { allowed, DEPARTMENTS } = require('../config/hmsAccess');
const all = (u) => u.role === 'admin' || u.department === 'Hospital Administration';
const owner = (u) => u.role === 'admin';
const isDesk = (u) => u.role === 'employee' && u.department === 'Reception & Billing';
const isDoc = (u) => u.role === 'employee' && u.department === 'Doctors';
const isSupport = (u) => u.role === 'employee' && u.department === 'Support Staff';
const isNurse = (u) => u.role === 'employee' && u.department === 'Nursing Staff';
const norm = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/^dr\.?\s*/, '')
    .trim();
const flow = require('./hospitalFlow');
const { clean, assert, transaction, day, tag, idOf } = flow;
const { actions, locked } = require('../config/hmsAccess');
const me = (u) => (u.role === 'admin' ? 'admin' : `e${u.id}`);
const audit = (req, action, module, id) =>
  db.raw.query('INSERT INTO hms_audit (tenant_id,who,action,module,record_id,at) VALUES (?,?,?,?,?,NOW())', [
    tid(req),
    req.user.name || '',
    action,
    module,
    id,
  ]);
const adminOnly = (req) => {
  if (!owner(req.user)) throw wrap.err(403, 'Only the admin can do this');
};
const config = async (req) => {
  const [[c]] = await db.raw.query('SELECT data FROM hms_settings WHERE tenant_id=?', [tid(req)]);
  return c ? JSON.parse(c.data) : {};
};
const EXTRA = [
  'hms_audit (id INT AUTO_INCREMENT PRIMARY KEY, tenant_id INT NOT NULL, who VARCHAR(160), action VARCHAR(30), module VARCHAR(30), record_id INT, at DATETIME, KEY(tenant_id))',
  'hms_files (id INT AUTO_INCREMENT PRIMARY KEY, tenant_id INT NOT NULL, record_id INT NOT NULL, name VARCHAR(200), data LONGTEXT NOT NULL, KEY(tenant_id, record_id))',
  'hms_settings (tenant_id INT PRIMARY KEY, data LONGTEXT NOT NULL)',
];
const tid = (req) => (req.tenant && req.tenant.id) || 0;
let ready;
const setup = () =>
  ready ||
  (ready = db.raw
    .query(
      `CREATE TABLE IF NOT EXISTS hms_records (id INT AUTO_INCREMENT PRIMARY KEY, tenant_id INT NOT NULL,
  module VARCHAR(30) NOT NULL, patient VARCHAR(160) NULL, status VARCHAR(40) NULL, billed_in INT NULL, data LONGTEXT NOT NULL,
  by_name VARCHAR(160) NULL, created_at DATETIME NOT NULL, KEY(tenant_id, module))`,
    )
    .then(() => Promise.all(EXTRA.map((t) => db.raw.query(`CREATE TABLE IF NOT EXISTS ${t}`))))
    .catch((e) => {
      ready = null;
      throw e;
    }));

router.use((req, res, next) => {
  if ((req.tenant || db.MAIN).industry !== 'hospital') return res.status(403).send('This is only for Hospital CRM');
  return setup()
    .then(() => config(req))
    .then((cfg) => {
      req.cfg = cfg;
      return flow.context(req).then(() => next());
    })
    .catch((e) => {
      console.error(e);
      res.status(500).send(e.message);
    });
});
const moduleOf = (req) => {
  const m = allowed(req.user, req.cfg).find((x) => x.key === req.params.m);
  if (!m) throw wrap.err(403, 'This section is not for your department');
  return m;
};
const out = (r) => ({
  ...JSON.parse(r.data),
  id: r.id,
  module: r.module,
  patient: r.patient,
  status: r.status,
  billed: !!r.billed_in,
  by: r.by_name,
});
const rowsOf = async (req, where, params, limit = 2000) =>
  (
    await db.raw.query(`SELECT * FROM hms_records WHERE tenant_id=? AND ${where} ORDER BY id DESC LIMIT ${limit}`, [
      tid(req),
      ...params,
    ])
  )[0].map(out);

router.get(
  '/modules',
  wrap(async (req, res) => {
    const rows = await flow.query(db.raw, tid(req), 'module IN (?)', [req.mods.map((m) => m.key).concat('_')]);
    const counts = {};
    for (const r of rows.filter(req.visible)) {
      const item = (counts[r.module] ||= { total: 0 });
      item.total++;
      item[r.status] = (item[r.status] || 0) + 1;
    }
    res.json(
      req.mods.map((m) => ({
        ...m,
        count: counts[m.key]?.total || 0,
        pending: m.status.length && m.key !== 'beds' ? counts[m.key]?.[m.status[0]] || 0 : 0,
      })),
    );
  }),
);
router.get(
  '/directory',
  wrap(async (req, res) => {
    const can = (k) => req.mods.some((m) => m.key === k);
    const people = req.people.filter(
      (p) =>
        req.mods.some((m) => m.key === 'roster' && !m.ownRoster) ||
        can('support') ||
        can('enquiries') ||
        can('housekeeping') ||
        (p.department === 'Doctors' &&
          [
            'appointments',
            'admissions',
            'requests',
            'opdreg',
            'settlements',
            'ot',
            'lab',
            'radiology',
            'emergency',
            'opd',
            'certificates',
          ].some(can)) ||
        (p.department === 'Nursing Staff' && can('admissions')) ||
        (p.department === 'Ambulance Driver' && can('ambulance')),
    );
    const beds = can('admissions')
      ? (await flow.query(db.raw, tid(req), "module='beds' AND status='Available'")).map((r) => r['Bed no'])
      : [];
    res.json({ people: people.map((p) => ({ label: tag(p), department: p.department })), beds });
  }),
);
router.get(
  '/patients',
  wrap(async (req, res) => {
    const d = req.user.department;
    if (!req.mods.some((m) => m.patient || m.key === 'patients')) return res.json([]);
    const full = owner(req.user) || isDoc(req.user) || isDesk(req.user) || d === 'Receptionist';
    let patients = await flow.query(db.raw, tid(req), "module='patients'");
    if (isDoc(req.user) || isNurse(req.user)) patients = patients.filter((p) => req.inCare(p.UHID));
    if (['Support Staff', 'Pharmacy', 'Pathologist', 'Radiologist', 'Laboratory', 'Radiology Technician'].includes(d)) {
      const keys = req.mods.filter((m) => m.patient).map((m) => m.key);
      const valid = new Set(
        (await flow.query(db.raw, tid(req), 'module IN (?)', [keys.concat('_')]))
          .filter(req.visible)
          .map((r) => idOf(r.patient)),
      );
      patients = patients.filter((p) => valid.has(p.UHID));
    }
    res.json(
      patients.map((p) => ({
        label: flow.label(p),
        name: p.Name,
        uhid: p.UHID,
        ...(full
          ? {
              age: p.Age,
              gender: p.Gender,
              phone: p.Phone,
              blood: p['Blood group'],
              consent: p['WhatsApp consent'] === 'Yes',
            }
          : {}),
      })),
    );
  }),
);
router.get(
  '/timeline',
  wrap(async (req, res) => {
    const uid = idOf(req.query.patient);
    assert(uid, 'Choose a patient');
    res.json(
      clean(
        req,
        await flow.query(db.raw, tid(req), "(patient LIKE ? OR (module='patients' AND id=?))", [
          '%(' + uid + ')',
          Number(uid.slice(2)),
        ]),
      ),
    );
  }),
);
router.get(
  '/r/:m',
  wrap(async (req, res) => {
    const m = moduleOf(req);
    res.json(clean(req, await flow.query(db.raw, tid(req), 'module=?', [m.key])).slice(0, 2000));
  }),
);
const save = async (req, res) => {
  const id = await transaction(req, (c) => flow.save(req, c, moduleOf(req).key, req.body, Number(req.params.id) || 0));
  res.json({ ok: true, id });
};

router.post(
  '/check-in',
  wrap(async (req, res) => {
    const { record, existing, doctor } = req.body;
    assert(
      ['Reception & Billing', 'Receptionist'].includes(req.user.department) &&
        req.mods.some((m) => m.key === 'patients' && m.caps.View) &&
        req.mods.some((m) => m.key === 'opdreg' && m.canAdd),
      'Reception check-in permission required',
      403,
    );
    const person = req.people.find((p) => p.department === 'Doctors' && tag(p) === doctor);
    assert(person, 'Select an active doctor');
    const result = await transaction(req, async (c) => {
      const id = existing
        ? Number(String(idOf(existing) || '').slice(2))
        : await flow.save(req, c, 'patients', record || {});
      const [p] = await flow.query(c, tid(req), "module='patients' AND id=?", [id], true);
      assert(p && (!existing || p.UHID === idOf(existing)), 'Select a registered patient');
      const patient = flow.label(p);
      const visits = await flow.query(
        c,
        tid(req),
        "module='opd' AND patient LIKE ? AND status='Waiting'",
        ['%(' + p.UHID + ')'],
        true,
      );
      assert(!visits.length, 'This patient is already waiting for a check-up.', 409);
      const visit = await flow.save(req, c, 'opdreg', {
        patient,
        Date: day(),
        Doctor: doctor,
        Type: existing ? 'Follow-up' : 'New',
        status: 'Waiting',
      });
      return { patient, doctor: person.name, visit };
    });
    res.json(result);
  }),
);

router.get(
  '/my-waiting',
  wrap(async (req, res) => {
    assert(isDoc(req.user) && req.mods.some((m) => m.key === 'opd' && m.caps.View), 'OPD access required', 403);
    const waiting = await flow.query(db.raw, tid(req), "module='opd' AND status='Waiting'");
    const mine = waiting.filter((v) => req.myDoctor(v.Doctor) && req.visible(v)).reverse();
    if (!mine.length) return res.json([]);
    const ids = mine.map((v) => Number(idOf(v.patient)?.slice(2))).filter(Number.isSafeInteger);
    if (!ids.length) return res.json([]);
    const people = await flow.query(db.raw, tid(req), "module='patients' AND id IN (?)", [ids]);
    const byId = new Map(people.map((p) => [p.UHID, p]));
    res.set('Cache-Control', 'no-store').json(
      mine.flatMap((v) => {
        const p = byId.get(idOf(v.patient));
        return p
          ? [
              {
                visit: v.id,
                date: v.Date,
                label: flow.label(p),
                uhid: p.UHID,
                name: p.Name,
                age: p.Age,
                gender: p.Gender,
                phone: p.Phone,
                blood: p['Blood group'],
              },
            ]
          : [];
      }),
    );
  }),
);

router.post(
  '/consultation',
  wrap(async (req, res) => {
    assert(isDoc(req.user), 'Doctor login required', 403);
    const { base, prescription, orders } = req.body;
    assert(Array.isArray(orders) && orders.length <= 5, 'Invalid orders');
    const id = await transaction(req, async (c) => {
      const { visit, withoutMedicine } = req.body;
      if (visit || withoutMedicine) {
        const [row] = await flow.query(c, tid(req), 'module=? AND id=?', ['opd', Number(visit)], true);
        assert(
          row && req.myDoctor(row.Doctor) && req.visible(row) && idOf(row.patient) === idOf(base.patient),
          'Select your assigned visit',
          403,
        );
        assert(row.status === 'Waiting', 'Visit already completed. Refresh the waiting list.', 409);
        assert(
          prescription?.Diagnosis?.trim() && prescription['Chief complaint']?.trim(),
          'Enter symptoms and assessment',
        );
        await flow.save(
          req,
          c,
          'opd',
          {
            patient: row.patient,
            status: 'Completed',
            Symptoms: prescription['Chief complaint'],
            Diagnosis: prescription.Diagnosis,
            'Treatment plan': [prescription.Advice, prescription['Clinical notes']].filter(Boolean).join('\n'),
          },
          row.id,
        );
      }
      const rid = withoutMedicine
        ? Number(visit)
        : await flow.save(req, c, 'prescriptions', { ...prescription, ...base });
      for (const [key, values] of orders) {
        assert(['lab', 'radiology', 'nursing', 'admissions', 'followups'].includes(key), 'Unknown order');
        await flow.save(req, c, key, {
          ...base,
          ...values,
          patient: base.patient,
          ...(key === 'admissions' ? { 'Admit date': day() } : {}),
        });
      }
      return rid;
    });
    res.json({ ok: true, id });
  }),
);
router.post('/r/:m', wrap(save));
router.put('/r/:m/:id(\\d+)', wrap(save));
router.delete(
  '/r/:m/:id(\\d+)',
  wrap(async (req, res) => {
    const m = moduleOf(req),
      id = Number(req.params.id);
    if (!m.canDelete) throw wrap.err(403, 'Only the admin can delete records');
    if (!owner(req.user)) {
      const [[x]] = await db.raw.query('SELECT by_name FROM hms_records WHERE id=? AND tenant_id=? AND module=?', [
        id,
        tid(req),
        m.key,
      ]);
      if (!x || x.by_name !== req.user.name)
        throw wrap.err(403, 'You can delete only your own saved medicines and templates');
    }
    if (m.key === 'bills')
      await db.raw.query('UPDATE hms_records SET billed_in=NULL WHERE billed_in=? AND tenant_id=?', [id, tid(req)]);
    const [[own]] = await db.raw.query('SELECT id FROM hms_records WHERE id=? AND tenant_id=? AND module=?', [
      id,
      tid(req),
      m.key,
    ]);
    if (!own) throw wrap.err(404, 'Record not found');
    await recycle.trash(req, 'hms_records', [
      ['hms_records', 'id=? AND tenant_id=?', [id, tid(req)]],
      ['hms_files', 'record_id=? AND tenant_id=?', [id, tid(req)], 'record_id'],
    ]);
    await audit(req, 'deleted', m.key, id);
    res.json({ ok: true });
  }),
);

const record = async (req) => {
  const m = moduleOf(req);
  const [[r]] = await db.raw.query('SELECT * FROM hms_records WHERE id=? AND tenant_id=? AND module=?', [
    Number(req.params.id),
    tid(req),
    m.key,
  ]);
  if (!r) throw wrap.err(404, 'Record not found');
  assert(req.visible(out(r)), 'Record unavailable', 403);
  return r;
};
router.get(
  '/r/:m/:id(\\d+)/files',
  wrap(async (req, res) => {
    const r = await record(req);
    assert(moduleOf(req).caps.Files, 'No file access', 403);
    if (isDoc(req.user) && ['lab', 'radiology'].includes(r.module))
      assert(r.status === 'Approved', 'Pending review', 403);
    res.json(
      (
        await db.raw.query('SELECT id, name, data FROM hms_files WHERE record_id=? AND tenant_id=?', [r.id, tid(req)])
      )[0],
    );
  }),
);
router.post(
  '/r/:m/:id(\\d+)/files',
  wrap(async (req, res) => {
    if (!moduleOf(req).caps.Files || !moduleOf(req).canEdit) throw wrap.err(403, 'You can only view these documents');
    const r = await record(req),
      { name, data } = req.body || {};
    assert(!locked(r.module, out(r)), 'Final records are read-only', 409);
    if (!/^data:(image\/(png|jpe?g|webp)|application\/pdf);base64,/.test(data || '') || data.length > 7e6)
      throw wrap.err(400, 'Upload a photo or PDF up to 5 MB');
    await db.raw.query('INSERT INTO hms_files (tenant_id,record_id,name,data) VALUES (?,?,?,?)', [
      tid(req),
      r.id,
      String(name || 'document').slice(0, 200),
      data,
    ]);
    await audit(req, 'uploaded file', r.module, r.id);
    res.json({ ok: true });
  }),
);

router.post(
  '/r/:m/:id(\\d+)/dispense',
  wrap(async (req, res) => {
    if (!moduleOf(req).caps.Dispense || !req.mods.some((x) => x.key === 'medicines'))
      throw wrap.err(403, 'Only the pharmacy can dispense medicines');
    const r = await record(req),
      qty = Number(req.body.qty);
    if (r.module !== 'prescriptions' || !(qty > 0)) throw wrap.err(400, 'Enter a valid quantity');
    if (r.billed_in) throw wrap.err(409, 'This prescription is already billed');
    const c = await db.pool.getConnection();
    try {
      await c.beginTransaction();
      const [[med]] = await c.query(
        "SELECT * FROM hms_records WHERE id=? AND tenant_id=? AND module='medicines' FOR UPDATE",
        [Number(req.body.medicine), tid(req)],
      );
      const [[rx]] = await c.query('SELECT data,status,billed_in FROM hms_records WHERE id=? FOR UPDATE', [r.id]);
      if (!med) throw wrap.err(404, 'Medicine not found');
      const stock = JSON.parse(med.data),
        d = JSON.parse(rx.data);
      assert(rx.status === 'Sent to pharmacy' && !rx.billed_in, 'Prescription already processed', 409);
      assert(stock.Expiry && stock.Expiry > day(), 'Choose a batch with a valid future expiry');
      assert(Number.isSafeInteger(qty) && Number.isFinite(Number(stock.Quantity)), 'Check quantity');
      if (Number(stock.Quantity) < qty) throw wrap.err(409, `Only ${stock.Quantity || 0} in stock`);
      stock.Quantity = String(Number(stock.Quantity) - qty);
      d.Amount = String((Number(d.Amount) || 0) + qty * (Number(stock.Price) || 0));
      d.Dispensed = `${d.Dispensed ? d.Dispensed + ', ' : ''}${stock.Name} x ${qty}`;
      await c.query('UPDATE hms_records SET data=? WHERE id=?', [JSON.stringify(stock), med.id]);
      await c.query('UPDATE hms_records SET data=?, status=? WHERE id=?', [
        JSON.stringify(d),
        req.body.complete === false ? 'Sent to pharmacy' : 'Dispensed',
        r.id,
      ]);
      await c.commit();
    } catch (e) {
      await c.rollback();
      throw e;
    } finally {
      c.release();
    }
    await audit(req, 'dispensed medicine', r.module, r.id);
    res.json({ ok: true });
  }),
);

router.get(
  '/report',
  wrap(async (req, res) => {
    adminOnly(req);
    const day = (v, d) => (/^\d{4}-\d\d-\d\d$/.test(v) ? v : d);
    const rows = await rowsOf(
      req,
      'DATE(created_at) BETWEEN ? AND ?',
      [day(req.query.from, '2000-01-01'), day(req.query.to, '2999-12-31')],
      1000000,
    );
    const sum = (mod, field, test = () => true) =>
      rows.filter((r) => r.module === mod && test(r)).reduce((s, r) => s + (Number(r[field]) || 0), 0);
    const beds = await rowsOf(req, "module='beds'", []);
    res.json({
      totals: [
        ['Bill payments received', sum('bills', 'Paid') - sum('bills', 'Refund')],
        ['Bills pending', sum('bills', 'Amount') - sum('bills', 'Discount') - sum('bills', 'Paid')],
        ['Other income', sum('accounts', 'Amount', (r) => r.Type === 'Income')],
        [
          'Expenses',
          sum('accounts', 'Amount', (r) => ['Expense', 'Vendor payment', 'Salary', 'Refund'].includes(r.Type)),
        ],
        ['Beds occupied', `${beds.filter((b) => b.status === 'Occupied').length} of ${beds.length}`],
      ],
      modules: MODULES.map((m) => [m.title, rows.filter((r) => r.module === m.key).length]).filter((x) => x[1]),
    });
  }),
);
const demoRows = async (req) =>
  (await db.raw.query('SELECT id, data FROM hms_records WHERE tenant_id=?', [tid(req)]))[0].filter(
    (r) => JSON.parse(r.data).demo,
  );
const demoUser = adminOnly;
router.post(
  '/demo',
  wrap(async (req, res) => {
    demoUser(req);
    if ((await demoRows(req)).length) throw wrap.err(409, 'Demo data is already added');
    for (const [module, patient, status, data] of require('../config/hospitalDemo')(
      isDoc(req.user) ? req.user.name : '',
    )) {
      const [x] = await db.raw.query(
        'INSERT INTO hms_records (tenant_id,module,patient,status,data,by_name,created_at) VALUES (?,?,?,?,?,?,NOW())',
        [
          tid(req),
          module,
          patient && patient.name,
          status,
          JSON.stringify({ ...data, demo: true }),
          req.user.name || '',
        ],
      );
      if (module === 'patients') {
        const uhid = 'UH' + String(x.insertId).padStart(6, '0');
        await db.raw.query('UPDATE hms_records SET data=? WHERE id=?', [
          JSON.stringify({ ...data, demo: true, UHID: uhid }),
          x.insertId,
        ]);
        data.ref.name = `${data.Name} (${uhid})`;
      }
    }
    await audit(req, 'added demo data', 'demo', 0);
    res.json({ ok: true });
  }),
);
router.delete(
  '/demo',
  wrap(async (req, res) => {
    demoUser(req);
    const ids = (await demoRows(req)).map((r) => r.id);
    if (ids.length) {
      await db.raw.query('DELETE FROM hms_files WHERE record_id IN (?) AND tenant_id=?', [ids, tid(req)]);
      await db.raw.query('DELETE FROM hms_records WHERE id IN (?) AND tenant_id=?', [ids, tid(req)]);
    }
    await audit(req, 'removed demo data', 'demo', 0);
    res.json({ ok: true, count: ids.length });
  }),
);
router.get(
  '/doctor-dashboard',
  wrap(async (req, res) => {
    if (!isDoc(req.user) && !all(req.user)) throw wrap.err(403, 'Not allowed');
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const rows = clean(
      req,
      await rowsOf(req, "module IN ('appointments','opd','admissions','lab','radiology','followups')", [], 1000000),
    );
    const n = (k, test) => rows.filter((r) => k.includes(r.module) && test(r)).length;
    const appts = rows.filter((r) => r.module === 'appointments' && r.Date === today);
    res.json({
      cards: [
        ['Today’s appointments', appts.length, 'appointments'],
        ['OPD waiting', n(['opd'], (r) => r.status === 'Waiting'), 'opd'],
        ['IPD patients', n(['admissions'], (r) => r.status !== 'Discharged'), 'admissions'],
        ['Test requests', n(['lab', 'radiology'], (r) => r.status === 'Requested'), 'lab'],
        ['Pending reports', n(['lab', 'radiology'], (r) => !['Approved', 'Rejected'].includes(r.status)), 'lab'],
        ['Follow-ups due', n(['followups'], (r) => r.status === 'Pending' && r.Date <= today), 'followups'],
      ],
      appts,
    });
  }),
);
router.get(
  '/desk-report',
  wrap(async (req, res) => {
    if (!isDesk(req.user) && !isDoc(req.user) && !all(req.user)) throw wrap.err(403, 'Not allowed');
    const day = /^\d{4}-\d\d-\d\d$/.test(req.query.day)
      ? req.query.day
      : new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const rows = clean(req, await rowsOf(req, 'DATE(created_at)=?', [day]));
    const n = (k) => rows.filter((r) => r.module === k).length;
    if (isDoc(req.user)) {
      const mine = rows.filter((r) => r.by === req.user.name);
      return res.json(
        [
          ['OPD consultations', 'opd'],
          ['IPD admissions', 'admissions'],
          ['Prescriptions', 'prescriptions'],
          ['Lab requests', 'lab'],
          ['Radiology requests', 'radiology'],
        ].map(([l, k]) => [l, mine.filter((r) => r.module === k).length]),
      );
    }
    const bills = rows.filter((r) => r.module === 'bills');
    const sum = (f) => bills.reduce((s, r) => s + (Number(r[f]) || 0), 0);
    res.json([
      ['Patients registered', n('patients')],
      ['Appointments booked', n('appointments')],
      ['OPD registrations', n('opdreg')],
      ['IPD admissions', n('admissions')],
      ['Bills made', bills.length],
      ['Collected on these bills', `₹${sum('Paid')}`],
      ['Pending on these bills', `₹${sum('Amount') - sum('Discount') - sum('Paid')}`],
    ]);
  }),
);
router.get(
  '/support-dashboard',
  wrap(async (req, res) => {
    if (!isSupport(req.user) && req.user.department !== 'Nursing Staff' && !all(req.user))
      throw wrap.err(403, 'Not allowed');
    const rows = clean(req, await rowsOf(req, "module IN ('beds','support','housekeeping','service')", [], 1000000));
    const of = (k) => rows.filter((r) => r.module === k);
    const mine = (r) => !norm(r['Assigned to']) || norm(r['Assigned to']) === norm(req.user.name);
    const patients = of('support').filter((r) => r.status !== 'Done' && mine(r));
    const open = of('service').filter((r) => r.status !== 'Resolved');
    res.json({
      cards: [
        ['Assigned patients', new Set(patients.map((r) => r.patient)).size, 'support'],
        ['Occupied beds', of('beds').filter((r) => r.status === 'Occupied').length, 'beds'],
        ['Available beds', of('beds').filter((r) => r.status === 'Available').length, 'beds'],
        [
          'Housekeeping pending',
          of('housekeeping').filter((r) => r.status !== 'Done' && mine(r)).length,
          'housekeeping',
        ],
        ['Service requests', open.length, 'service'],
      ],
      patients: patients
        .slice(0, 8)
        .map((r) => ({ id: r.id, patient: r.patient, room: r['Room / bed'], type: r.Type, status: r.status })),
      requests: open
        .slice(0, 6)
        .map((r) => ({ id: r.id, title: r.Request, room: r['Room / area'], priority: r.Priority })),
    });
  }),
);
router.get(
  '/admin-dashboard',
  wrap(async (req, res) => {
    adminOnly(req);
    const rows = await rowsOf(req, '1=1', [], 1000000);
    const of = (k) => rows.filter((r) => r.module === k);
    const num = (v) => Number(v) || 0;
    const days = Array.from({ length: 7 }, (_, i) =>
      new Date(Date.now() - (6 - i) * 864e5).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }),
    );
    const today = days[6];
    const money = (d) =>
      of('bills')
        .filter((r) => r.Date === d)
        .reduce((s, r) => s + num(r.Paid) - num(r.Refund), 0);
    const [emps] = await db.pool.query("SELECT department FROM employees WHERE COALESCE(status,'')<>'Inactive'");
    const beds = of('beds'),
      used = beds.filter((b) => b.status === 'Occupied').length,
      free = beds.filter((b) => b.status === 'Available').length;
    const [log] = await db.raw.query(
      "SELECT who, action, module, DATE_FORMAT(at,'%d %b, %h:%i %p') AS at FROM hms_audit WHERE tenant_id=? ORDER BY id DESC LIMIT 6",
      [tid(req)],
    );
    res.json({
      cards: [
        ['Total patients', of('patients').length, 'patients'],
        ['Today’s appointments', of('appointments').filter((r) => r.Date === today).length, 'appointments'],
        ['Total doctors', emps.filter((e) => e.department === 'Doctors').length, ''],
        ['Total staff', emps.length, ''],
        ['IPD patients', of('admissions').filter((r) => r.status !== 'Discharged').length, 'admissions'],
        ['Available beds', free, 'beds'],
        ['Today’s revenue (₹)', money(today), 'bills'],
      ],
      trend: days.map((d) => [
        d.slice(5),
        of('opd').filter((r) => r.Date === d).length,
        of('admissions').filter((r) => r['Admit date'] === d).length,
      ]),
      revenue: days.map((d) => [d.slice(5), money(d)]),
      departments: [
        ['OPD', 'opd'],
        ['IPD', 'admissions'],
        ['Lab', 'lab'],
        ['Radiology', 'radiology'],
        ['Pharmacy', 'prescriptions'],
      ].map(([l, k]) => [l, of(k).length]),
      beds: [beds.length, used, free],
      activity: log.map((a) => ({ ...a, title: (MODULES.find((m) => m.key === a.module) || {}).title || a.module })),
    });
  }),
);
router.get(
  '/audit',
  wrap(async (req, res) => {
    adminOnly(req);
    res.json(
      (
        await db.raw.query(
          "SELECT who, action, module, record_id, DATE_FORMAT(at,'%d %b %Y, %h:%i %p') at FROM hms_audit WHERE tenant_id=? ORDER BY id DESC LIMIT 300",
          [tid(req)],
        )
      )[0],
    );
  }),
);
router.get(
  '/backup',
  wrap(async (req, res) => {
    adminOnly(req);
    res.json(await rowsOf(req, '1=1', [], 1000000));
  }),
);

router.get(
  '/settings',
  wrap(async (req, res) =>
    res.json({
      admin: owner(req.user),
      reports: all(req.user),
      signature: (req.cfg.signs || {})[me(req.user)] || '',
      departments: owner(req.user)
        ? DEPARTMENTS.map((d) => [d, allowed({ role: 'employee', department: d }, req.cfg).map((m) => m.key)])
        : [],
    }),
  ),
);
router.get(
  '/permissions',
  wrap(async (req, res) => {
    adminOnly(req);
    const dept = String(req.query.dept || 'Doctors');
    const staff = req.people.filter((x) => x.department === dept);
    const id = Number(req.query.employee) || 0;
    assert(DEPARTMENTS.includes(dept) && (!id || staff.some((x) => x.id === id)), 'Select an active employee');
    const user = { role: 'employee', department: dept, id };
    const actual = allowed(user, req.cfg);
    const maximum = allowed(user, id ? { ...req.cfg, staff: {} } : {});
    res.json({
      departments: DEPARTMENTS,
      staff,
      actions,
      modules: maximum.map((m) => ({
        title: m.title,
        key: m.key,
        maximum: m.caps,
        current: actual.find((x) => x.key === m.key)?.caps || {},
      })),
    });
  }),
);
router.put(
  '/settings',
  wrap(async (req, res) => {
    const { permission, signature } = req.body;
    await transaction(req, async (c) => {
      const t = tid(req);
      await c.query("INSERT IGNORE INTO hms_settings (tenant_id,data) VALUES (?,'{}')", [t]);
      const [[row]] = await c.query('SELECT data FROM hms_settings WHERE tenant_id=? FOR UPDATE', [t]);
      const cfg = JSON.parse(row.data);
      if (permission) {
        adminOnly(req);
        const { dept, employee, rules } = permission;
        assert(
          DEPARTMENTS.includes(dept) &&
            (!employee || req.people.some((x) => x.department === dept && x.id === employee)),
          'Invalid role',
        );
        const dest = employee ? ((cfg.staff ||= {})[employee] ||= {}) : (cfg.rules ||= {});
        if (rules === null) {
          delete dest[dept];
          if (!employee && cfg.access) delete cfg.access[dept];
        } else {
          const keys = allowed({ role: 'employee', department: dept }, {}).map((m) => m.key);
          dest[dept] = Object.fromEntries(
            keys.map((k) => [k, actions.filter((a) => Array.isArray(rules[k]) && rules[k].includes(a))]),
          );
        }
      }
      if (signature !== undefined) {
        assert(
          typeof signature === 'string' &&
            (!signature || (/^data:image\/(png|jpe?g|webp);base64,/.test(signature) && signature.length <= 4e5)),
          'Use an image under 300 KB',
        );
        cfg.signs = { ...cfg.signs, [me(req.user)]: signature };
      }
      await c.query('UPDATE hms_settings SET data=? WHERE tenant_id=?', [JSON.stringify(cfg), t]);
    });
    await audit(
      req,
      permission ? 'permissions changed' : 'updated signature',
      permission?.dept || 'settings',
      permission?.employee || 0,
    );
    res.json({ ok: true });
  }),
);
require('./patientAccess').manage(router, adminOnly, audit);
module.exports = router;
