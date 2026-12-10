// Company branding: har CRM (company) ki apni 1 row. Quotation / salary slip / offer letter ke PDF me yahi dikhta hai.
const db = require('../config/db');
const wrap = require('../utils/wrap');
const cleanFor = require('../utils/clean');

const TEMPLATES = ['classic', 'modern', 'clean', 'elegant', 'split'];
const HEX = /^#[0-9a-fA-F]{6}$/;
const IMAGES = ['logo', 'stamp', 'signature', 'qr_logo'];
const SHORT = { name: 120, tagline: 120, phone: 40, email: 120, website: 120, gst_no: 40, signatory_name: 100, signatory_title: 100, footer_note: 160, address: 400 };

const row = async () => (await db.pool.query('SELECT * FROM company_profile ORDER BY id ASC LIMIT 1'))[0][0] || null;

exports.read = wrap(async (req, res) => {
  const r = await row();
  if (!r) return res.json({});
  const { id, created_at, ...rest } = r; // eslint-disable-line no-unused-vars
  res.json(rest);
});

exports.write = wrap(async (req, res) => {
  const d = cleanFor('company_profile', req.body);
  if (d.template && !TEMPLATES.includes(d.template)) throw wrap.err(400, 'Please choose one of the templates');
  ['color', 'dark'].forEach(k => { if (d[k] && !HEX.test(d[k])) throw wrap.err(400, 'Colour must look like #2f7d1f'); });
  IMAGES.forEach(k => {
    if (!d[k]) return;
    if (!/^data:image\/(png|jpe?g|webp|gif);base64,/.test(d[k])) throw wrap.err(400, `The ${k} must be an image`);
    if (d[k].length > 3000000) throw wrap.err(400, `The ${k} image is too large. Please use a smaller image.`);
  });
  Object.entries(SHORT).forEach(([k, n]) => { if (typeof d[k] === 'string') d[k] = d[k].trim().slice(0, n); });
  const cur = await row();
  if (cur) { if (Object.keys(d).length) await db.pool.query('UPDATE company_profile SET ? WHERE id=?', [d, cur.id]); }
  else await db.pool.query('INSERT INTO company_profile SET ?', [d]);
  res.json({ ok: true });
});
