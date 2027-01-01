const express = require('express');
const db = require('../config/db');
const wrap = require('../utils/wrap');

const router = express.Router();

router.post('/defaults', wrap(async (req, res) => {
  const t = req.tenant || db.MAIN;
  const added = await db.syncItems(t.prefix, t.industry, { defaults: true });
  res.json({ added });
}));

router.use(require('../utils/crud')('products'));
module.exports = router;
