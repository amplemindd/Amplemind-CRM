// Admin: Recently deleted (list, restore, delete forever). Har CRM ko sirf apna data dikhta hai.
const router = require('express').Router();
const wrap = require('../utils/wrap');
const bin = require('../utils/recycle');

const tid = req => (req.tenant && req.tenant.id) || 0;
router.get('/', wrap(async (req, res) => res.json(await bin.list(tid(req)))));
router.post('/:id(\\d+)/restore', wrap(async (req, res) => res.json({ ok: true, note: await bin.restore(tid(req), Number(req.params.id)) })));
router.delete('/:id(\\d+)', wrap(async (req, res) => { await bin.remove(tid(req), Number(req.params.id)); res.json({ ok: true }); }));

module.exports = router;
