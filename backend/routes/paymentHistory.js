// payment_history ke routes. Dikhane se pehle ensure: jiska payment mil chuka hai uski entry yahan hai.
const router = require('express').Router();
const wrap = require('../utils/wrap');
const sync = require('../utils/feeSync');

router.get('/', wrap(async (req, res, next) => { await sync(); next(); }));
router.use(require('../utils/crud')('payment_history'));
module.exports = router;
