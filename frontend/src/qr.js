// QR code banane ka apna code (koi library install nahi karni). Byte mode, error correction H (logo ke liye sabse mazboot).
// makeQr(text) -> { size, modules[y][x] (true = kala) }     drawQr(canvas, text, { logo, caption }) -> PNG jaisa canvas
// Based on the public-domain algorithm of QR Code (ISO/IEC 18004).

const ECC = { L: 1, M: 0, Q: 3, H: 2 }; // format bits
const ECC_PER_BLOCK = {
  L: [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28],
  M: [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26],
  Q: [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30],
  H: [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28],
};
const BLOCKS = {
  L: [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8],
  M: [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16],
  Q: [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20],
  H: [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25],
};
const MAX_VER = 20;

const bit = (x, i) => ((x >>> i) & 1) !== 0;
const rawModules = ver => {
  let r = (16 * ver + 128) * ver + 64;
  if (ver >= 2) { const a = Math.floor(ver / 7) + 2; r -= (25 * a - 10) * a - 55; if (ver >= 7) r -= 36; }
  return r;
};
const dataCodewords = (ver, ecl) => Math.floor(rawModules(ver) / 8) - ECC_PER_BLOCK[ecl][ver] * BLOCKS[ecl][ver];

const gfMul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z; };
const rsDivisor = degree => {
  const r = new Array(degree).fill(0); r[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < r.length; j++) { r[j] = gfMul(r[j], root); if (j + 1 < r.length) r[j] ^= r[j + 1]; }
    root = gfMul(root, 0x02);
  }
  return r;
};
const rsRemainder = (data, div) => {
  const r = div.map(() => 0);
  for (const b of data) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= gfMul(c, f); }); }
  return r;
};

const utf8 = s => Array.from(unescape(encodeURIComponent(s)), c => c.charCodeAt(0));

const encodeData = (bytes, ver, ecl) => {
  const bits = [];
  const put = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
  put(0x4, 4); put(bytes.length, ver < 10 ? 8 : 16);
  bytes.forEach(b => put(b, 8));
  const cap = dataCodewords(ver, ecl) * 8;
  put(0, Math.min(4, cap - bits.length));
  put(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xec; bits.length < cap; pad ^= 0xec ^ 0x11) put(pad, 8);
  const out = new Array(bits.length / 8).fill(0);
  bits.forEach((b, i) => { out[i >>> 3] |= b << (7 - (i & 7)); });
  return out;
};

const addEccAndInterleave = (data, ver, ecl) => {
  const nb = BLOCKS[ecl][ver], eccLen = ECC_PER_BLOCK[ecl][ver], raw = Math.floor(rawModules(ver) / 8);
  const shortCount = nb - (raw % nb), shortLen = Math.floor(raw / nb), div = rsDivisor(eccLen), blocks = [];
  for (let i = 0, k = 0; i < nb; i++) {
    const dat = data.slice(k, k + shortLen - eccLen + (i < shortCount ? 0 : 1)); k += dat.length;
    const ecc = rsRemainder(dat, div);
    if (i < shortCount) dat.push(0);
    blocks.push(dat.concat(ecc));
  }
  const res = [];
  for (let i = 0; i < blocks[0].length; i++) blocks.forEach((b, j) => { if (i !== shortLen - eccLen || j >= shortCount) res.push(b[i]); });
  return res;
};

const alignPositions = ver => {
  if (ver === 1) return [];
  const n = Math.floor(ver / 7) + 2, size = ver * 4 + 17;
  const step = ver === 32 ? 26 : Math.ceil((ver * 4 + 4) / (n * 2 - 2)) * 2;
  const r = [6];
  for (let pos = size - 7; r.length < n; pos -= step) r.splice(1, 0, pos);
  return r;
};

const penalty = (m, size) => {
  let r = 0;
  const line = get => {
    let run = 1, prev = get(0);
    for (let i = 1; i < size; i++) { const c = get(i); if (c === prev) { run++; if (run === 5) r += 3; else if (run > 5) r++; } else { run = 1; prev = c; } }
    // finder-like pattern 1011101 with 4 light modules on a side
    const s = Array.from({ length: size }, (_, i) => (get(i) ? '1' : '0')).join('');
    for (const p of ['000010111010', '010111010000']) { let at = s.indexOf(p); while (at !== -1) { r += 40; at = s.indexOf(p, at + 1); } }
  };
  for (let y = 0; y < size; y++) line(x => m[y][x]);
  for (let x = 0; x < size; x++) line(y => m[y][x]);
  for (let y = 0; y < size - 1; y++) for (let x = 0; x < size - 1; x++) { const c = m[y][x]; if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) r += 3; }
  let dark = 0; m.forEach(row => row.forEach(c => { if (c) dark++; }));
  const total = size * size;
  r += (Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1) * 10;
  return r;
};

export const makeQr = (text, level = 'H') => {
  const bytes = utf8(String(text));
  let ver = 1, ecl = level;
  for (; ; ver++) {
    if (ver > MAX_VER) {
      if (ecl !== 'L') { ecl = ecl === 'H' ? 'Q' : ecl === 'Q' ? 'M' : 'L'; ver = 0; continue; } // bahut lamba text: kam error correction
      throw new Error('Link is too long for a QR code');
    }
    if (bytes.length * 8 + 4 + (ver < 10 ? 8 : 16) <= dataCodewords(ver, ecl) * 8) break;
  }
  const size = ver * 4 + 17;
  const mod = Array.from({ length: size }, () => new Array(size).fill(false));
  const fn = Array.from({ length: size }, () => new Array(size).fill(false));
  const setFn = (x, y, v) => { mod[y][x] = v; fn[y][x] = true; };

  for (let i = 0; i < size; i++) { setFn(6, i, i % 2 === 0); setFn(i, 6, i % 2 === 0); }
  const finder = (cx, cy) => {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const d = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy;
      if (x >= 0 && x < size && y >= 0 && y < size) setFn(x, y, d !== 2 && d !== 4);
    }
  };
  finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
  const ap = alignPositions(ver), na = ap.length;
  for (let i = 0; i < na; i++) for (let j = 0; j < na; j++) {
    if ((i === 0 && j === 0) || (i === 0 && j === na - 1) || (i === na - 1 && j === 0)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) setFn(ap[i] + dx, ap[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  const formatBits = mask => {
    const data = (ECC[ecl] << 3) | mask;
    let rem = data;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const bits = ((data << 10) | rem) ^ 0x5412;
    for (let i = 0; i <= 5; i++) setFn(8, i, bit(bits, i));
    setFn(8, 7, bit(bits, 6)); setFn(8, 8, bit(bits, 7)); setFn(7, 8, bit(bits, 8));
    for (let i = 9; i < 15; i++) setFn(14 - i, 8, bit(bits, i));
    for (let i = 0; i < 8; i++) setFn(size - 1 - i, 8, bit(bits, i));
    for (let i = 8; i < 15; i++) setFn(8, size - 15 + i, bit(bits, i));
    setFn(8, size - 8, true);
  };
  formatBits(0);
  if (ver >= 7) {
    let rem = ver;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    const bits = (ver << 12) | rem;
    for (let i = 0; i < 18; i++) { const a = size - 11 + (i % 3), b = Math.floor(i / 3); setFn(a, b, bit(bits, i)); setFn(b, a, bit(bits, i)); }
  }

  const all = addEccAndInterleave(encodeData(bytes, ver, ecl), ver, ecl);
  let k = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let v = 0; v < size; v++) for (let j = 0; j < 2; j++) {
      const x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - v : v;
      if (!fn[y][x] && k < all.length * 8) { mod[y][x] = bit(all[k >>> 3], 7 - (k & 7)); k++; }
    }
  }

  const MASKS = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, x => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
    (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0];
  const flip = mask => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fn[y][x] && MASKS[mask](x, y)) mod[y][x] = !mod[y][x]; };
  let best = 0, bestScore = Infinity;
  for (let mk = 0; mk < 8; mk++) {
    flip(mk); formatBits(mk);
    const s = penalty(mod, size);
    if (s < bestScore) { best = mk; bestScore = s; }
    flip(mk);
  }
  flip(best); formatBits(best);
  return { size, version: ver, level: ecl, modules: mod };
};

// ---------- Canvas par banana (logo beech me) ----------
const loadImage = src => new Promise(resolve => {
  if (!src) return resolve(null);
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => resolve(null);
  img.src = src;
});

// opts: { logo (data URL), px (QR ki chaudai), caption, sub, color, watermark (0.05 - 0.5, logo kitna dikhe; default 0.55, max 0.65 - isse zyada dark karne par scan fail hone lagta hai) }
export const drawQr = async (canvas, text, opts = {}) => {
  const { logo, px = 900, caption = '', sub = '', color = '#0f1b33' } = opts;
  const qr = makeQr(text, 'H');
  const quiet = 4, cells = qr.size + quiet * 2, cell = Math.max(2, Math.floor(px / cells)), qrPx = cell * cells;
  const pad = Math.round(qrPx * 0.05), head = caption || sub ? Math.round(qrPx * 0.19) : 0;
  const W = qrPx + pad * 2, H = qrPx + pad * 2 + head;
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext('2d');
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H);

  // 1) Logo poore QR ke peeche halka watermark (beech me dabba nahi). Dark squares uske upar aate hain, isliye scan pakka rehta hai.
  const img = await loadImage(logo);
  const left = pad + quiet * cell, top = pad + quiet * cell, area = qr.size * cell; // sirf QR ka hissa (kinare ki khali jagah chhodkar)
  if (img) {
    const s = Math.min(area / img.width, area / img.height), w = img.width * s, h = img.height * s;
    c.save(); c.globalAlpha = Math.min(0.65, Math.max(0.05, opts.watermark || 0.55));
    c.drawImage(img, left + (area - w) / 2, top + (area - h) / 2, w, h);
    c.restore();
    // teen kone ke finder squares saaf safed rakho (scanner inhi se QR pehchanta hai)
    c.fillStyle = '#ffffff';
    const f = 8 * cell;
    [[0, 0], [qr.size - 8, 0], [0, qr.size - 8]].forEach(([fx, fy]) => c.fillRect(left + fx * cell, top + fy * cell, f, f));
  }

  // 2) QR ke dark squares sabse upar
  c.fillStyle = color;
  for (let y = 0; y < qr.size; y++) for (let x = 0; x < qr.size; x++) if (qr.modules[y][x]) c.fillRect(left + x * cell, top + y * cell, cell, cell);
  if (head) {
    c.fillStyle = '#16213a'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    const f1 = Math.round(qrPx * 0.052), f2 = Math.round(qrPx * 0.038);
    c.font = `700 ${f1}px "Segoe UI", Arial, sans-serif`;
    let line = caption;
    while (line.length > 6 && c.measureText(line).width > W - pad * 2) line = line.slice(0, -2);
    if (line !== caption) line = line.trim() + '…';
    c.fillText(line, W / 2, qrPx + pad * 2 + f1 * 0.9);
    if (sub) { c.fillStyle = '#64708a'; c.font = `500 ${f2}px "Segoe UI", Arial, sans-serif`; c.fillText(sub, W / 2, qrPx + pad * 2 + f1 * 0.9 + f2 * 1.5); }
  }
  return canvas;
};
