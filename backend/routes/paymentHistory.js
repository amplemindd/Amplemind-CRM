const router = require('express').Router();
const sync = require('../utils/feeSync');

router.get('/', async (req, res, next) => {
  try { await sync(); next(); } catch (e) { console.error(e); res.status(500).send(e.message); }
});
router.use(require('../utils/crud')('payment_history'));
module.exports = router;
