const db = require('../config/db');
const wrap = require('../utils/wrap');
const { allowed, locked } = require('../config/hmsAccess');
const defs = require('../config/hospital');
const day = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const idOf = (s) => (String(s || '').match(/\((UH\d+)\)$/) || [])[1];
const label = (p) => p.Name + ' (' + p.UHID + ')';
const norm = (s) =>
  String(s || '')
    .trim()
    .toLowerCase()
    .replace(/^dr\.?\s*/, '');
const tag = (u) => u.name + ' #' + u.id;
const unpack = (r) => ({
  ...JSON.parse(r.data),
  id: r.id,
  patient: r.patient,
  module: r.module,
  status: r.status,
  by: r.by_name,
  billed: !!r.billed_in,
});
const assert = (ok, message, status = 400) => {
  if (!ok) throw wrap.err(status, message);
};
const query = async (c, t, where, args = [], lock = false) =>
  (
    await c.query(
      'SELECT * FROM hms_records WHERE tenant_id=? AND ' + where + ' ORDER BY id DESC' + (lock ? ' FOR UPDATE' : ''),
      [t, ...args],
    )
  )[0].map(unpack);
async function context(req) {
  const u = req.user,
    d = u.department,
    t = req.tenant.id;
  req.mods = allowed(u, req.cfg);
  req.people = (
    await db.pool.query(
      "SELECT id,name,department FROM employees WHERE COALESCE(status,'')<>'Inactive' AND login_enabled=1",
    )
  )[0];
  const mine = (v) =>
    !!v &&
    (v === tag(u) || (norm(v) === norm(u.name) && req.people.filter((e) => norm(e.name) === norm(v)).length === 1));
  req.myDoctor = (v) => (/ #\d+$/.test(v || '') ? v.endsWith(' #' + u.id) : mine(v));
  const patients = new Set();
  if (['Doctors', 'Nursing Staff'].includes(d)) {
    const links = await query(db.raw, t, "module IN ('appointments','opdreg','opd','admissions','patients')");
    for (const r of links) {
      if (
        d === 'Doctors' &&
        ((r._owner === u.id && r.module === 'patients') || (req.myDoctor(r.Doctor) && r.status !== 'Cancelled'))
      )
        patients.add(idOf(r.patient) || r.UHID);
      if (d === 'Nursing Staff' && r.module === 'admissions' && r.status !== 'Discharged' && mine(r['Assigned nurse']))
        patients.add(idOf(r.patient));
    }
  }
  patients.delete(undefined);
  req.inCare = (x) => patients.has(x);
  req.visible = (r) => {
    if (u.role === 'admin') return true;
    const m = req.mods.find((x) => x.key === r.module);
    if (!m) return false;
    if (m.ownRoster) return mine(r.Staff);
    if (m.self) return r._owner === u.id;
    if (['Doctors', 'Nursing Staff'].includes(d)) {
      if (r.module === 'patients') return patients.has(r.UHID);
      if (d === 'Doctors' && ['medmaster', 'templates', 'schedule'].includes(r.module))
        return r._owner ? r._owner === u.id : mine(r.by);
      if (
        d === 'Doctors' &&
        ['appointments', 'opd', 'admissions', 'prescriptions'].includes(r.module) &&
        r.Doctor &&
        !req.myDoctor(r.Doctor)
      )
        return false;
      if (r.patient && !patients.has(idOf(r.patient))) return false;
      if (d === 'Nursing Staff' && ['lab', 'radiology'].includes(r.module) && r.status !== 'Approved') return false;
    }
    if (
      ['Support Staff', 'Housekeeping', 'Maintenance Staff'].includes(d) &&
      r['Assigned to'] &&
      !mine(r['Assigned to'])
    )
      return false;
    if (d === 'Ambulance Driver' && r.Driver && !mine(r.Driver)) return false;
    return true;
  };
}
function clean(req, rows) {
  return rows.filter(req.visible).map((row) => {
    const m = req.mods.find((x) => x.key === row.module);
    const r = { ...row, final: locked(row.module, row) };
    delete r._owner;
    delete r._source;
    delete r._bed;
    delete r._cleaning;
    for (const k of m?.hidden || []) delete r[k];
    if (req.user.department === 'Doctors' && ['lab', 'radiology'].includes(r.module) && r.status !== 'Approved') {
      delete r.Result;
      delete r.Report;
    }
    if (m?.statusOnly) {
      delete r['Patient name'];
      if (!m.status.includes(r.status)) r.final = true;
    }
    return r;
  });
}
async function transaction(req, fn) {
  const c = await db.pool.getConnection();
  try {
    await c.beginTransaction();
    const result = await fn(c);
    await c.commit();
    return result;
  } catch (e) {
    await c.rollback();
    throw e;
  } finally {
    c.release();
  }
}
async function save(req, c, k, b, id = 0) {
  const m = req.mods.find((x) => x.key === k),
    u = req.user,
    d = u.department,
    t = req.tenant.id;
  assert(m && (id ? m.canEdit : m.canAdd), 'This action is not permitted', 403);
  const before = id ? (await query(c, t, 'module=? AND id=?', [k, id], true))[0] : null;
  if (id) {
    assert(before && req.visible(before), 'Record unavailable', 403);
    assert(!locked(k, before), 'Final records are read-only', 409);
    if (d === 'Doctors' && before.Doctor && !req.myDoctor(before.Doctor))
      throw wrap.err(403, 'Only the treating doctor can update this record');
  }
  const data = { _owner: before ? before._owner : u.role === 'employee' ? u.id : null };
  const fields = defs.find((x) => x.key === k).fields;
  for (const f of fields) {
    const col = m.fields.find((x) => x.label === f.label);
    let v = col && !col.ro ? b[f.label] : undefined;
    if (v === undefined) v = before?.[f.label] || '';
    v = String(v ?? '').trim();
    assert(v.length <= 5000, f.label + ' is too long');
    if (v && f.type === 'number') assert(Number.isFinite(+v) && +v >= 0, 'Check ' + f.label);
    if (v && f.opts) assert(f.opts.includes(v), 'Check ' + f.label);
    data[f.label] = v;
  }
  for (const extra of ['UHID', 'demo', '_source', '_bed', 'Dispensed'])
    if (before?.[extra]) data[extra] = before[extra];
  let patient = null;
  if (m.patient) {
    const who = String(b.patient || before?.patient || '').trim(),
      uid = idOf(who);
    assert(uid, 'Select a registered patient from the list');
    const [p] = await query(c, t, "module='patients' AND id=?", [Number(uid.slice(2))], true);
    assert(p && p.UHID === uid, 'Select a valid patient');
    assert(!before || idOf(before.patient) === uid, 'Patient cannot be reassigned');
    if (['Doctors', 'Nursing Staff'].includes(d)) assert(req.inCare(uid), 'Patient is not assigned to you', 403);
    patient = label(p);
  }
  let status = m.locked ? before?.status || m.status[0] : b.status || before?.status || m.status[0] || null;
  assert(!status || m.status.includes(status) || before?.status === status, 'Status requires approval', 403);
  if (m.statusOnly)
    assert(
      ['Cleaning', 'Available'].includes(before.status) && m.status.includes(status),
      'Only cleaning or free beds can be updated',
      403,
    );
  if (d === 'Doctors' && 'Doctor' in data) data.Doctor = tag(u);
  if (k === 'opdreg') {
    if (!before || data.Doctor !== before.Doctor)
      assert(
        req.people.some((person) => person.department === 'Doctors' && tag(person) === data.Doctor),
        'Select an active doctor',
      );
    if (before)
      assert(
        data.Doctor === before.Doctor && before.status === status,
        'The assigned doctor completes this visit from the consultation desk.',
        409,
      );
  }
  if (k === 'leave' && (m.self || (!id && u.role !== 'admin'))) data.Staff = tag(u);
  if (k === 'ambulance' && d === 'Ambulance Driver') data.Driver = tag(u);
  if (['Support Staff', 'Housekeeping', 'Maintenance Staff'].includes(d) && 'Assigned to' in data)
    data['Assigned to'] = tag(u);
  if (k === 'patients' && !id && data.Phone) {
    const dup = (await query(c, t, "module='patients' AND data LIKE ?", ['%' + data.Phone + '%'], true)).find(
      (p) => norm(p.Name) === norm(data.Name) && p.Phone === data.Phone,
    );
    assert(!dup, 'Patient already registered. Search by name or phone.', 409);
  }
  if (!m.patient) assert(data[fields[0].label], 'Please fill ' + fields[0].label);
  if (k === 'appointments' && before?.status === 'Checked in')
    assert(
      before.Doctor === data.Doctor && before.Date === data.Date && ['Checked in', 'Consulted'].includes(status),
      'This patient is already checked in. Complete the assigned visit first.',
      409,
    );
  if (k === 'appointments' || (k === 'requests' && status === 'Booked')) {
    assert(data.Doctor && data.Date && data.Time, 'Select a doctor, date and time');
    if (status !== 'Cancelled') {
      const slots = (
        await query(
          c,
          t,
          "module='appointments' AND status<>'Cancelled' AND data LIKE ?",
          ['%' + data.Date + '%'],
          true,
        )
      ).filter((x) => x.Date === data.Date && x.id !== id);
      assert(
        !slots.some((x) => x.Time === data.Time && norm(x.Doctor) === norm(data.Doctor)),
        'Slot already booked',
        409,
      );
      if (k === 'appointments' && !data.Token) data.Token = String(1 + Math.max(0, ...slots.map((x) => +x.Token || 0)));
    }
  }
  if (k === 'prescriptions') {
    assert(data['Medicines and dosage'], 'Enter the prescription');
    status = 'Sent to pharmacy';
  }
  if (k === 'admissions' && status === 'Discharged') {
    assert(data['Discharge summary'], 'Discharge summary is required');
    data['Discharge date'] ||= day();
  }
  if (['lab', 'radiology'].includes(k) && status === 'Approved') {
    assert(
      m.caps.Approve && before?.status === (k === 'lab' ? 'Completed' : 'Reported'),
      'Submit a completed result for review first',
    );
    assert(data[k === 'lab' ? 'Result' : 'Report'], 'Result required');
    data['Approved by'] = tag(u);
  }
  if (k === 'radiology' && d === 'Radiologist') data.Radiologist = tag(u);
  const rate = { opd: 'OPD', lab: 'Lab', radiology: 'Radiology', ot: 'OT', emergency: 'Emergency' }[k];
  if (rate && !data.Amount) {
    const fees = await query(c, t, "module='fees' AND status='Active'");
    const name = data['Test name'] || data.Scan || data.Surgery || rate;
    const fee = fees.find((x) => x.Service === rate && norm(x.Name) === norm(name));
    if (fee) data.Amount = fee.Price;
  }
  let charges = [];
  if (k === 'bills') {
    if (!id && !data.Amount) {
      charges = (
        await query(
          c,
          t,
          "patient LIKE ? AND billed_in IS NULL AND module IN ('opd','opdreg','prescriptions','lab','radiology','admissions','ot','emergency')",
          ['%(' + idOf(patient) + ')'],
          true,
        )
      ).filter(
        (r) =>
          +r.Amount > 0 &&
          {
            opd: ['Completed'],
            opdreg: ['Completed'],
            prescriptions: ['Dispensed'],
            lab: ['Approved'],
            radiology: ['Approved'],
            admissions: ['Discharged'],
            ot: ['Completed'],
            emergency: ['Admitted', 'Discharged'],
          }[r.module].includes(r.status),
      );
      data.Amount = String(charges.reduce((s, r) => s + Number(r.Amount), 0).toFixed(2));
      data.Particulars = charges.map((r) => r.module + ' #' + r.id + ' · ₹' + r.Amount).join('\n');
    }
    assert(+data.Amount > 0, 'Enter an amount or complete billable services first');
    if (before && +before.Paid > 0)
      assert(
        +data.Paid >= +before.Paid && +data.Amount === +before.Amount,
        'Paid amounts cannot be reduced. Request a refund.',
      );
    assert(
      +data.Refund <= +data.Paid &&
        +data.Discount <= +data.Amount &&
        +data.Paid <= +data.Amount - Number(data.Discount),
      'Check discount, payment and refund amounts',
    );
    if (!m.caps.Approve) assert(status !== 'Refunded', 'Refund requires approval', 403);
    status =
      +data.Refund > 0 && +data.Refund === +data.Paid
        ? 'Refunded'
        : +data.Paid === +data.Amount - Number(data.Discount)
          ? 'Paid'
          : +data.Paid
            ? 'Partly paid'
            : 'Pending';
  }
  const update = async (r, st, patch) => {
    const [[item]] = await c.query('SELECT data FROM hms_records WHERE tenant_id=? AND id=? FOR UPDATE', [t, r.id]);
    await c.query('UPDATE hms_records SET status=?,data=? WHERE tenant_id=? AND id=?', [
      st,
      JSON.stringify({ ...JSON.parse(item.data), ...patch }),
      t,
      r.id,
    ]);
  };
  if (k === 'beds') {
    const beds = await query(c, t, "module='beds'", [], true);
    assert(!beds.some((x) => x.id !== id && x['Bed no'] === data['Bed no']), 'Duplicate bed number');
    if (before?._bed)
      assert(
        before.status === status &&
          before['Bed no'] === data['Bed no'] &&
          before['Patient name'] === data['Patient name'],
        'Change this bed from the admission',
      );
  }
  if (k === 'returns' && status === 'Approved') {
    assert(
      +data.Quantity > 0 && Number.isInteger(+data.Quantity) && data.Type,
      'Select a return type and positive whole quantity',
    );
    if (data.Type === 'Supplier return') {
      const stock = (await query(c, t, "module='medicines'", [], true)).filter(
        (x) => data.Batch && norm(x.Batch) === norm(data.Batch) && norm(x.Name) === norm(data.Name),
      );
      assert(
        stock.length === 1 && +stock[0].Quantity >= +data.Quantity,
        'Check medicine, unique batch and available stock',
      );
      await update(stock[0], stock[0].status, { Quantity: String(+stock[0].Quantity - Number(data.Quantity)) });
    }
  }
  if (k === 'housekeeping' && before?._source && status === 'Done' && before.status !== 'Done') {
    const [bed] = await query(c, t, "module='beds' AND id=?", [before._source], true);
    if (bed && bed.status === 'Cleaning' && bed._cleaning === before.id)
      await update(bed, 'Available', { _cleaning: null });
  }
  let selected, released;
  if (k === 'admissions') {
    data['Admit date'] ||= day();
    const beds = await query(c, t, "module='beds'", [], true);
    const prior = beds.find((x) => x.id === before?._bed);
    const name = data['Ward / room / bed'];
    if (name && status !== 'Discharged') {
      selected = beds.find((x) => x['Bed no'] === name);
      assert(selected || before?.['Ward / room / bed'] === name, 'Select an existing bed');
      if (selected) assert(selected === prior || selected.status === 'Available', 'Bed is unavailable', 409);
    }
    if (prior && prior !== selected) released = prior;
    data._bed = selected?.id || null;
  }
  const insert = async (module, st, values) => {
    const [x] = await c.query(
      'INSERT INTO hms_records (tenant_id,module,patient,status,data,by_name,created_at) VALUES (?,?,?,?,?,?,NOW())',
      [t, module, patient, st, JSON.stringify(values), u.name],
    );
    return x.insertId;
  };
  if (id)
    await c.query('UPDATE hms_records SET patient=?,status=?,data=? WHERE tenant_id=? AND id=?', [
      patient,
      status,
      JSON.stringify(data),
      t,
      id,
    ]);
  const rid = id || (await insert(k, status, data));
  if (k === 'patients' && !id)
    await c.query('UPDATE hms_records SET data=? WHERE tenant_id=? AND id=?', [
      JSON.stringify({ ...data, UHID: 'UH' + String(rid).padStart(6, '0') }),
      t,
      rid,
    ]);
  if (released) {
    const [task] = await c.query(
      'INSERT INTO hms_records (tenant_id,module,patient,status,data,by_name,created_at) VALUES (?,?,?,?,?,?,NOW())',
      [
        t,
        'housekeeping',
        null,
        'Pending',
        JSON.stringify({ 'Room / area': released['Bed no'], Date: day(), Task: 'Room cleaning', _source: released.id }),
        u.name,
      ],
    );
    await update(released, 'Cleaning', { 'Patient name': '', _bed: null, _cleaning: task.insertId });
  }
  if (
    k === 'opd' &&
    status === 'Completed' &&
    data['Follow-up date'] &&
    data['Follow-up date'] !== before?.['Follow-up date']
  ) {
    const existing = await query(c, t, "module='followups' AND patient LIKE ?", ['%(' + idOf(patient) + ')'], true);
    if (!existing.some((x) => x.Date === data['Follow-up date']))
      await insert('followups', 'Pending', { Date: data['Follow-up date'], Reason: 'OPD follow-up', _source: rid });
  }
  if (selected) await update(selected, 'Occupied', { 'Patient name': patient, _bed: rid });
  if (charges.length)
    await c.query('UPDATE hms_records SET billed_in=? WHERE id IN (?) AND tenant_id=?', [
      rid,
      charges.map((x) => x.id),
      t,
    ]);
  if (k === 'requests' && status === 'Booked' && before?.status !== 'Booked') {
    assert(req.mods.find((x) => x.key === 'appointments')?.canAdd, 'Appointment permission required', 403);
    await save(req, c, 'appointments', { ...data, patient, status: 'Booked' });
  }
  if (
    ((k === 'appointments' && status === 'Checked in') || (k === 'opdreg' && status === 'Waiting')) &&
    before?.status !== status
  ) {
    const visits = await query(c, t, "module='opd' AND patient LIKE ?", ['%(' + idOf(patient) + ')'], true);
    assert(
      !visits.some((v) => v.status === 'Waiting' && v.Doctor === data.Doctor),
      'Already waiting for this doctor. Open the existing visit.',
      409,
    );
    if (!visits.some((v) => v._source === rid))
      await insert('opd', 'Waiting', { Date: data.Date, Doctor: data.Doctor, _source: rid });
  }
  if (k === 'appointments' && before?.status === 'Checked in' && status === 'Consulted') {
    const visits = await query(c, t, "module='opd' AND patient LIKE ?", ['%(' + idOf(patient) + ')'], true);
    const linked = visits.find((v) => v._source === rid && v.status === 'Waiting');
    if (linked) await update(linked, 'Completed', {});
  }
  if (k === 'opd' && status === 'Completed' && before?.status !== 'Completed' && data._source) {
    const [source] = await query(c, t, "id=? AND module IN ('appointments','opdreg')", [data._source], true);
    if (source) await update(source, source.module === 'appointments' ? 'Consulted' : 'Completed', {});
  }
  await c.query('INSERT INTO hms_audit (tenant_id,who,action,module,record_id,at) VALUES (?,?,?,?,?,NOW())', [
    t,
    u.name,
    (id ? 'Updated ' : 'Created ') + (status || ''),
    k,
    rid,
  ]);
  return rid;
}
module.exports = { context, query, clean, save, transaction, assert, day, tag, label, idOf, unpack };
