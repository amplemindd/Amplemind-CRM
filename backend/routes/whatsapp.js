// Settings > WhatsApp: har company apni Cloud API details yahan se save karti hai. Sirf admin (server.js me).
const router = require('express').Router();
const wrap = require('../utils/wrap');
const wa = require('../utils/whatsapp');

const tid = req => (req.tenant && req.tenant.id) || 0;
const SAMPLE = {
  admin_lead: ['Test Student', '9876543210', 'Sample enquiry form', 'Your Company'],
  fee: ['Test Student', '10,000', '15 Jan 2027'], enquiry: ['Test Student', 'Your Company'], assignment: ['Test Student', 'Sample assignment', '20 Jan 2027'],
  admission: ['Test Student', 'Sample Course', 'Your Company'], student_login: ['Test Student', 'Your Company', 'test.student'],
  receipt: ['Test Student', '5,000', 'RC-0001', '5,000', 'Your Company'], employee_form: ['Test Employee', 'Your Company'],
  task: ['Test Employee', 'Sample task', '20 Jan 2027', 'Your Company'], attendance: ['Test Employee', '26 Dec 2026', 'Your Company'], followup: ['Test Employee', '3', 'Your Company'],
};

router.get('/settings', wrap(async (req, res) => res.json(await wa.publicSettings(tid(req)))));
router.put('/settings', wrap(async (req, res) => { await wa.save(tid(req), req.body || {}); res.json(await wa.publicSettings(tid(req))); }));
router.get('/log', wrap(async (req, res) => res.json(await wa.getLog(tid(req)))));

// Test: "hello" = Meta ka ready template hello_world (approval ki zaroorat nahi), baaki apne saved templates sample values ke saath
router.post('/test', wrap(async (req, res) => {
  const type = String(req.body.type || 'hello'), to = wa.normalizePhone(req.body.to);
  if (!to) throw wrap.err(400, 'Enter a valid mobile number');
  const r = type === 'hello'
    ? await wa.sendTemplate(tid(req), { to, type: 'fee', force: true, template: 'hello_world', lang: 'en_US', params: [] })
    : SAMPLE[type] ? await wa.sendTemplate(tid(req), { to, type, force: true, params: SAMPLE[type] }) : null;
  if (!r) throw wrap.err(400, 'Unknown message type');
  res.json(r);
}));
module.exports = router;
