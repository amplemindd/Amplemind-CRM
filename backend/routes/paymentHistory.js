// payment_history ke routes. Dikhane se pehle ensure: jiska payment mil chuka hai uski entry yahan hai.
const router = require('express').Router();
const sync = require('../utils/feeSync');

// wrap() next nahi deta, isliye yahan seedha middleware
router.get('/', async (req, res, next) => {
  try { await sync(); next(); } catch (e) { console.error(e); res.status(500).send(e.message); }
});
router.use(require('../utils/crud')('payment_history'));
module.exports = router;
