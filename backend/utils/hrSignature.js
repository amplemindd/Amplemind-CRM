// HR ka signature: HR department ke employee ke liye compulsory.
// Salary slip aur offer letter PDF me yahi signature apne aap aata hai.
const db = require('../config/db');
const wrap = require('./wrap');
const DEPTS = require('../config/departments');

// crud ke beforeSave me lagta hai (admin aur HR dono ke employee routes)
exports.requireHrSignature = async (d, req) => {
  const id = req.params && req.params.id;
  let row = null;
  if (id) [[row]] = await db.pool.query('SELECT department, signature FROM employees WHERE id=?', [id]);
  const dept = 'department' in d ? d.department : row && row.department;
  if (DEPTS.capOf(dept) !== 'hr') return; // sirf staff manage karne wali department (HR / School Administration / Hospital Administration ...)
  const sig = 'signature' in d ? d.signature : row && row.signature;
  if (!sig) throw wrap.err(400, 'Signature is required for this department. Please add the signature image in the "Signature" box.');
  if (!/^data:image\//.test(sig)) throw wrap.err(400, 'HR signature must be an image');
};

// { "HR naam": "data:image/png;base64,..." }  (sirf staff manage karne wali department ke employees)
// ORDER BY id ASC: same naam ke do HR hon to sabse naya (bada id) jeetta hai, purana nahi
// no-store: browser purani signature cache na kare
exports.hrSignatures = async (req, res) => {
  const [rows] = await db.pool.query("SELECT name, signature FROM employees WHERE department IN (?) AND signature IS NOT NULL AND signature<>'' ORDER BY id ASC", [DEPTS.keysWithCap('hr')]);
  res.set('Cache-Control', 'no-store');
  res.json(Object.fromEntries(rows.map(r => [r.name, r.signature])));
};