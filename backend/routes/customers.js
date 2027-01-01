const router = require('express').Router();
const db = require('../config/db');
const STAGES = require('../config/stages');

router.use((req, res, next) => {
  const ind = (req.tenant || db.MAIN).industry;
  if (req.body && typeof req.body === 'object' && ('stage' in req.body || req.method === 'POST')) req.body.stage = STAGES.normalize(ind, req.body.stage);
  const send = res.json.bind(res);
  res.json = body => send(STAGES.fixRows(ind, body));
  next();
});
router.use(require('../utils/crud')('customers'));

module.exports = router;
