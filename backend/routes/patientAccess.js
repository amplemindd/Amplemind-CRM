const db = require('../config/db');
const wrap = require('../utils/wrap');
const rate = require('../utils/rateLimit');
const { randomBytes, createHash } = require('crypto');
const { assert, day, query, transaction, tag, label } = require('./hospitalFlow');
const digest = (code) => createHash('sha256').update(code).digest('hex');
const router = require('express').Router();
const table =
  'CREATE TABLE IF NOT EXISTS hms_portal (tenant_id INT NOT NULL, patient_id INT NOT NULL, access_hash CHAR(64) NOT NULL, expires DATETIME NOT NULL, PRIMARY KEY(tenant_id,patient_id), UNIQUE KEY(access_hash))';
let ready;
const setup = () =>
  ready ||
  (ready = db.raw.query(table).catch((e) => {
    ready = null;
    throw e;
  }));
exports.manage = (staff, adminOnly, audit) => {
  staff.post(
    '/portal/:id',
    wrap(async (req, res) => {
      adminOnly(req);
      await setup();
      const t = req.tenant.id,
        id = Number(req.params.id);
      const [patient] = await query(db.raw, t, "module='patients' AND id=?", [id]);
      assert(patient, 'Patient not found', 404);
      const code = randomBytes(24).toString('hex');
      const revoke = req.body.revoke === true;
      if (revoke) await db.raw.query('DELETE FROM hms_portal WHERE tenant_id=? AND patient_id=?', [t, id]);
      else
        await db.raw.query(
          'REPLACE INTO hms_portal (tenant_id,patient_id,access_hash,expires) VALUES (?,?,?,DATE_ADD(NOW(),INTERVAL 24 HOUR))',
          [t, id, digest(code)],
        );
      await audit(req, revoke ? 'portal revoked' : 'portal code issued', 'patients', id);
      res.set('Cache-Control', 'no-store').json({ code: revoke ? null : code });
    }),
  );
};
const fields = {
  prescriptions: ['Date', 'Doctor', 'Medicines and dosage', 'Advice', 'Follow-up date'],
  appointments: ['Date', 'Time', 'Doctor', 'Token', 'Department'],
  requests: ['Date', 'Time', 'Doctor'],
  lab: ['Date', 'Test name', 'Result', 'Approved by'],
  radiology: ['Date', 'Scan', 'Report', 'Approved by'],
  bills: ['Date', 'Amount', 'Paid', 'Refund', 'Discount', 'Mode'],
  admissions: ['Admit date', 'Discharge date', 'Discharge summary'],
  feedback: ['Subject', 'Date', 'Response'],
  followups: ['Date', 'Reason'],
};
router.post(
  '/',
  wrap(async (req, res) => {
    const code = String(req.body.code || ''),
      lim = 'hospital-portal';
    rate.check(req, lim);
    await setup();
    const [[grant]] = await db.raw.query(
      'SELECT tenant_id,patient_id FROM hms_portal WHERE access_hash=? AND expires>NOW()',
      [digest(code)],
    );
    if (!grant) {
      rate.fail(req, lim);
      throw wrap.err(401, 'Code invalid or expired. Ask the hospital for a new code.');
    }
    const t = grant.tenant_id,
      tenant = await db.tenantById(t);
    assert(tenant?.industry === 'hospital', 'Access unavailable', 403);
    const [p] = await query(db.raw, t, "module='patients' AND id=?", [grant.patient_id]);
    assert(p && /^UH\d+$/.test(p.UHID), 'Patient unavailable', 403);
    const doctors = await db.runAs(tenant, async () =>
      (
        await db.pool.query(
          "SELECT id,name FROM employees WHERE department='Doctors' AND login_enabled=1 AND COALESCE(status,'')<>'Inactive'",
        )
      )[0].map(tag),
    );
    const { action, date, time, doctor, message } = req.body;
    if (action) {
      assert(['requests', 'feedback', 'cancel'].includes(action), 'Invalid request');
      await transaction(req, async (c) => {
        const actor = 'Patient ' + p.UHID;
        let id;
        if (action === 'cancel') {
          const [r] = await query(
            c,
            t,
            "module='appointments' AND id=? AND patient LIKE ?",
            [Number(req.body.id), '%(' + p.UHID + ')'],
            true,
          );
          assert(r?.status === 'Booked', 'Only booked appointments can be cancelled');
          id = r.id;
          await c.query("UPDATE hms_records SET status='Cancelled' WHERE tenant_id=? AND id=?", [t, id]);
        } else {
          const booking = action === 'requests';
          if (booking)
            assert(
              /^\d{4}-\d\d-\d\d$/.test(date) &&
                date >= day() &&
                /^([01]\d|2[0-3]):[0-5]\d$/.test(time) &&
                doctors.includes(doctor),
              'Choose a doctor and future date',
            );
          else assert(String(message || '').trim(), 'Enter your feedback');
          const data = booking
            ? { Date: date, Time: time, Doctor: doctor }
            : { Subject: 'Patient feedback', Date: day(), Details: String(message).slice(0, 3000) };
          const [r] = await c.query(
            'INSERT INTO hms_records (tenant_id,module,patient,status,data,by_name,created_at) VALUES (?,?,?,?,?,?,NOW())',
            [t, action, label(p), booking ? 'Requested' : 'Open', JSON.stringify(data), actor],
          );
          id = r.insertId;
        }
        await c.query('INSERT INTO hms_audit (tenant_id,who,action,module,record_id,at) VALUES (?,?,?,?,?,NOW())', [
          t,
          actor,
          action,
          action === 'cancel' ? 'appointments' : action,
          id,
        ]);
      });
    }
    const rows = (
      await query(db.raw, t, 'patient LIKE ? AND module IN (?)', ['%(' + p.UHID + ')', Object.keys(fields)])
    )
      .filter((r) => !['lab', 'radiology'].includes(r.module) || r.status === 'Approved')
      .filter((r) => r.module !== 'admissions' || r.status === 'Discharged')
      .map((r) => ({
        id: r.id,
        type: r.module,
        status: r.status,
        details: Object.fromEntries(fields[r.module].filter((k) => r[k]).map((k) => [k, r[k]])),
      }));
    res.set('Cache-Control', 'no-store').json({ name: p.Name, uhid: p.UHID, hospital: tenant.name, doctors, rows });
  }),
);
exports.router = router;
