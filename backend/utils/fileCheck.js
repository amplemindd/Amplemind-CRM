// Upload ki hui file (data URL) asli photo / PDF / Word hai ya nahi: type + shuru ke bytes match hone chahiye, max 3 MB
const wrap = require('./wrap');
const MAX = 3 * 1024 * 1024;
const MIME = {
  'application/pdf': [0x25, 0x50, 0x44, 0x46], 'image/jpeg': [0xff, 0xd8, 0xff], 'image/png': [0x89, 0x50, 0x4e, 0x47],
  'application/msword': [0xd0, 0xcf, 0x11, 0xe0], 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': [0x50, 0x4b],
};
module.exports = (label, url) => {
  const m = /^data:([a-z0-9.+\/-]+);base64,([A-Za-z0-9+\/=]+)$/.exec(String(url || ''));
  if (!m || !MIME[m[1]]) throw wrap.err(400, `${label}: only photo (JPG / PNG), PDF or Word file is allowed`);
  const buf = Buffer.from(m[2], 'base64');
  if (!buf.length) throw wrap.err(400, `${label}: file is empty`);
  if (buf.length > MAX) throw wrap.err(400, `${label}: file must be smaller than 3 MB`);
  if (!MIME[m[1]].every((b, i) => buf[i] === b)) throw wrap.err(400, `${label}: this is not a valid file`);
  return m[0];
};
