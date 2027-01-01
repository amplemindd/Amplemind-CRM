// Sirf HR department ke routes: employees, team attendance, salary slips
const router = require('express').Router();
const db = require('../config/db');
const wrap = require('../utils/wrap');
const DOCS = ['aadhaar_photo', 'passbook_photo', 'address_proof', 'resume', 'offer_letter', 'degree', 'other_doc', 'signature'];
const { requireHrSignature, hrSignatures } = require('../utils/hrSignature');
// Hospital Administration: staff list aur attendance hi. Salary slip / offer letter / staff badalna ya delete sirf main admin
router.use((req, res, next) => {
  const hospital = (req.tenant || db.MAIN).industry === 'hospital';
  if (hospital && (/^\/(salary_slips|offer_letters)/.test(req.path) || (req.path.startsWith('/employees') && (req.method !== 'GET' || /documents/.test(req.path))))) return res.status(403).send('Only the admin can do this');
  next();
});
router.get('/employees/signatures', wrap(hrSignatures));
router.get('/employees/:id/documents', wrap(async (req, res) => {
  const [[e]] = await db.pool.query(`SELECT ${DOCS.join(',')} FROM employees WHERE id=?`, [req.params.id]);
  res.json(Object.fromEntries(DOCS.map(k => [k, (e && e[k]) || ''])));
}));
router.use('/employees', require('../utils/crud')('employees', {
  hide: ['password_hash', ...DOCS],
  readonly: ['username', 'password_hash', 'login_enabled', 'last_login', 'department'],
  beforeSave: requireHrSignature,
}));
router.use('/attendance', require('./attendance'));
router.use('/salary_slips', require('./salary'));
router.use('/offer_letters', require('./offers'));
module.exports = router;