// Import ke liye file padhna: CSV / TSV / Excel (.xlsx) / Excel se copy kiya text -> rows (array of arrays)
// Koi extra library nahi chahiye.

// CSV / TSV / ; wala text. Delimiter pehli line se pehchanta hai. Quotes ("a,b") aur andar ke new line sambhalta hai.
export function parseDelimited(input) {
  const text = String(input || '').replace(/^\ufeff/, '');
  const first = text.split(/\r?\n/, 1)[0] || '';
  const count = c => first.split(c).length - 1;
  const delim = [['\t', count('\t')], [',', count(',')], [';', count(';')]].sort((a, b) => b[1] - a[1])[0];
  const d = delim[1] > 0 ? delim[0] : ',';
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch;
    } else if (ch === '"' && cur === '') q = true;
    else if (ch === d) { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += ch;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows.map(r => r.map(c => c.trim())).filter(r => r.some(c => c !== ''));
}

// ---------- .xlsx (zip ke andar xml) ----------
const inflateRaw = async bytes => {
  if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot open Excel files. Please save the file as CSV (or paste the cells) and try again.');
  const ds = new DecompressionStream('deflate-raw');
  const w = ds.writable.getWriter(); w.write(bytes); w.close();
  return new Uint8Array(await new Response(ds.readable).arrayBuffer());
};

async function unzipFiles(buf) {
  const dv = new DataView(buf);
  let e = buf.byteLength - 22;
  while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('This is not a valid Excel (.xlsx) file.');
  const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true);
  const files = {};
  for (let i = 0; i < n; i++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
    const nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    files[new TextDecoder().decode(new Uint8Array(buf, p + 46, nl))] = { method, csize, off };
    p += 46 + nl + el + cl;
  }
  return async name => {
    const f = files[name]; if (!f) return null;
    const start = f.off + 30 + dv.getUint16(f.off + 26, true) + dv.getUint16(f.off + 28, true);
    const data = new Uint8Array(buf, start, f.csize);
    return new TextDecoder().decode(f.method === 0 ? data : await inflateRaw(data));
  };
}

const colIndex = ref => { let n = 0; for (const ch of ref.replace(/[^A-Z]/gi, '').toUpperCase()) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };

export async function readXlsx(file) {
  const read = await unzipFiles(await file.arrayBuffer());
  const xml = t => new DOMParser().parseFromString(t, 'application/xml');
  const sstXml = await read('xl/sharedStrings.xml');
  const shared = sstXml ? [...xml(sstXml).getElementsByTagName('si')].map(si => [...si.getElementsByTagName('t')].map(t => t.textContent).join('')) : [];
  // pehli sheet: workbook.xml + rels se, nahi mili to sheet1
  let sheetPath = 'xl/worksheets/sheet1.xml';
  try {
    const wb = xml(await read('xl/workbook.xml')), rels = xml(await read('xl/_rels/workbook.xml.rels'));
    const rid = wb.getElementsByTagName('sheet')[0].getAttribute('r:id');
    const rel = [...rels.getElementsByTagName('Relationship')].find(r => r.getAttribute('Id') === rid);
    if (rel) sheetPath = 'xl/' + rel.getAttribute('Target').replace(/^\/?(xl\/)?/, '');
  } catch (e) { /* sheet1 */ }
  const sheetText = await read(sheetPath);
  if (!sheetText) throw new Error('Could not find any data in this Excel file.');
  const out = [];
  [...xml(sheetText).getElementsByTagName('row')].forEach(r => {
    const row = [];
    [...r.getElementsByTagName('c')].forEach(c => {
      const t = c.getAttribute('t'), v = c.getElementsByTagName('v')[0], idx = colIndex(c.getAttribute('r') || '');
      let val = '';
      if (t === 's' && v) val = shared[Number(v.textContent)] || '';
      else if (t === 'inlineStr') val = [...c.getElementsByTagName('t')].map(x => x.textContent).join('');
      else if (v) val = v.textContent;
      row[idx >= 0 ? idx : row.length] = String(val).trim();
    });
    const rr = Array.from(row, x => x || '');
    if (rr.some(x => x !== '')) out.push(rr);
  });
  return out;
}

// File choose karne par: CSV / TSV / TXT / XLSX
export async function readFileRows(file) {
  const name = (file.name || '').toLowerCase();
  if (name.endsWith('.xlsx') || name.endsWith('.xlsm')) return readXlsx(file);
  if (name.endsWith('.xls')) throw new Error('Old .xls files are not supported. In Excel choose Save As → "Excel Workbook (.xlsx)" or "CSV", then upload that file.');
  return parseDelimited(await file.text());
}

// ---------- value saaf karna ----------
export const norm = s => String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, '');
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// dd-mm-yyyy, dd/mm/yyyy, yyyy-mm-dd, "11 Dec 2026", Excel serial number -> yyyy-mm-dd. Samajh na aaye to null
export function toDate(v) {
  const s = String(v == null ? '' : v).trim();
  if (!s) return '';
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (m) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${pad(m[2])}-${pad(m[1])}`; }
  if (/^\d{5}(\.\d+)?$/.test(s)) return new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(s)) * 864e5).toISOString().slice(0, 10);
  const t = Date.parse(s);
  return Number.isNaN(t) ? null : ymd(new Date(t));
}
export function toNumber(v) {
  const s = String(v == null ? '' : v).replace(/₹|rs\.?|inr|,|\s/gi, '');
  if (s === '') return '';
  return Number.isNaN(Number(s)) ? null : Number(s);
}
export function toTime(v) {
  const s = String(v == null ? '' : v).trim();
  if (!s) return '';
  if (/^\d{1,2}:\d{2}/.test(s)) return pad(s.split(':')[0]) + ':' + s.split(':')[1].slice(0, 2);
  if (/^0?\.\d+$|^0$/.test(s)) { const mins = Math.round(Number(s) * 1440); return pad(Math.floor(mins / 60)) + ':' + pad(mins % 60); }
  return null;
}
