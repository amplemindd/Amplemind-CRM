import { brand, palette, paint, quoteTerm } from './company';
import { HR_SIGS } from './hrSign';
import { calcQuote, itemsOf } from './quote';
import { fmtDate, fmtMonth, inr } from './utils';

const esc = v => String(v ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nl = v => esc(v).replace(/\n/g, '<br>');

// CEO signature: kitne degree right (clockwise) tilt ho. Kam / zyada karna ho to yahi number badlo.
const CEO_TILT = 20;

// HR ki signature dhundho: naam exact mile to wahi; na mile to capital / extra space ignore karke; HR name khali ho aur company me ek hi HR signature ho to wahi
const findHrSig = name => {
  const want = String(name || '').trim();
  const keys = Object.keys(HR_SIGS);
  const key = HR_SIGS[want] ? want : (want ? keys.find(k => k.trim().toLowerCase() === want.toLowerCase()) : (keys.length === 1 ? keys[0] : '')) || '';
  return { name: want || key, img: key ? HR_SIGS[key] : '' };
};

const CSS = `
  @page{size:A4 portrait;margin:14mm}
  *{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  html,body{margin:0;padding:0}
  body{font-family:Arial,Helvetica,sans-serif;color:#1c2333;font-size:12.5px;line-height:1.5}
  .head{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #2557d6;padding-bottom:12px;margin-bottom:16px}
  .head h1{margin:0;font-size:23px;color:#2557d6;letter-spacing:.4px}.head small{color:#637085}
  .doc{text-align:right}.doc h2{margin:0;font-size:21px;letter-spacing:2px}
  .meta{display:flex;gap:14px;margin-bottom:16px}
  .box{flex:1;border:1px solid #d9dee7;border-radius:6px;padding:9px 12px}
  .box h4{margin:0 0 5px;font-size:10.5px;color:#637085;text-transform:uppercase;letter-spacing:.06em}
  table{width:100%;border-collapse:collapse}
  th{background:#eef2fb;text-align:left;font-size:11.5px;padding:8px 9px;border:1px solid #d9dee7}
  td{padding:8px 9px;border:1px solid #d9dee7;vertical-align:top}
  td small{display:block;color:#637085;font-size:11px}
  .r{text-align:right}.c{text-align:center}
  tr{page-break-inside:avoid}
  .tot{width:46%;margin:12px 0 0 auto}.tot td{border:0;border-bottom:1px solid #e6e9ef;padding:6px 4px}
  .tot .g td{font-size:15px;font-weight:700;background:#f2f6ff;border-bottom:2px solid #2557d6}
  .terms{margin-top:18px}.terms h4,.notes h4{margin:0 0 5px;font-size:11px;text-transform:uppercase;color:#637085}.terms li{margin-bottom:2px}
  .notes{margin-top:14px}
  .sign{margin-top:64px;display:flex;justify-content:space-between}.sign div{width:190px;border-top:1px solid #1c2333;padding-top:6px;text-align:center;font-size:12px}
  .foot{margin-top:26px;text-align:center;color:#8a95a8;font-size:10.5px}
  .big{font-size:28px;font-weight:700;color:#0f7a4d;margin:6px 0}
  .two{display:flex;gap:14px;margin-top:14px}.two>div{flex:1}
  .net{margin-top:14px;background:#e9f7ef;border:1px solid #bfe6d0;border-radius:6px;padding:11px 14px;display:flex;justify-content:space-between;font-size:16px;font-weight:700}
`;

// Kisi bhi HTML ko A4 page par print karta hai. title = PDF ka file name bhi banta hai ("Save as PDF" me)
export const printA4 = (html, title = 'Document', css = CSS, opts = {}) => {
  const w = window.open('', '_blank');
  if (!w) return alert('Please allow pop-ups for this site to print.');
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title>
    <link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&family=Dancing+Script:wght@600&display=swap" rel="stylesheet">
    <style>${css}</style></head><body>${html}</body></html>`);
  w.document.close();
  w.focus();
  // font aur logo load hone ke baad hi print (max 2.5 sec wait)
  const go = () => { if (!w.__printed) { w.__printed = true; if (!opts.preview) w.print(); } }; // preview = sirf dikhao, print dialog nahi
  const ready = w.document.fonts && w.document.fonts.ready ? w.document.fonts.ready : Promise.resolve();
  const imgs = Promise.all(Array.from(w.document.images).map(i => (i.decode ? i.decode().catch(() => {}) : null)));
  Promise.race([Promise.all([ready, imgs]), new Promise(r => setTimeout(r, 2500))]).then(() => setTimeout(go, 250));
};

// ---------- Quotation ka design (sample PDF jaisa) ----------
const QCSS = `
  @page{size:A4 portrait;margin:0}
  *{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  html,body{margin:0;padding:0}
  body{font-family:Figtree,Arial,Helvetica,sans-serif;color:#10241d;font-size:12px;line-height:1.5}
  table.pg{width:100%;border-collapse:collapse}.pg>thead td,.pg>tfoot td{padding:0;border:0}
  .sp{height:8mm}.wrap{padding:0 14mm}
  .top{background:#10241d;color:#fff;display:flex;justify-content:space-between;align-items:center;padding:6mm 7mm}
  .top .lg{display:flex;align-items:center;gap:4mm}
  .top .bd{width:17mm;height:17mm;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;flex:none}
  .top .bd img{width:14.5mm;height:14.5mm;display:block}
  .top .nm b{display:block;font-size:25px;font-weight:600;letter-spacing:3px;line-height:1.1;color:#fff}.top .nm b i{font-style:normal;color:#8cc63f}
  .top .nm span{display:block;font-size:10.5px;letter-spacing:3.4px;color:#dfe9e3;margin-top:1.2mm}
  .top .co{text-align:right}.top .co b{display:block;font-size:15px;font-weight:700}.top .co span{font-size:12px;font-weight:400}
  .ttl{display:flex;justify-content:space-between;align-items:flex-start;margin:7mm 0 5mm}
  .ttl h1{margin:0;font-size:26px;font-weight:700;letter-spacing:2.4px;color:#2f7d1f}
  .ttl .m{text-align:right;font-size:12px;line-height:1.6}
  .cl{background:#f2f6f3;border-left:1.2mm solid #5aa02c;padding:3.2mm 6mm;margin-bottom:5mm;line-height:1.6}
  .cl .k{font-size:10.5px;letter-spacing:1.2px;text-transform:uppercase;color:#6b7a72}
  table.it{width:100%;border-collapse:collapse}
  .it th{background:#10241d;color:#fff;font-weight:500;font-size:11.5px;padding:2.6mm 3mm;text-align:left}
  table.it{table-layout:fixed}.it th.r{text-align:right}.it th.c{text-align:center}
  .it td{padding:2.8mm 3mm;vertical-align:top;border-bottom:1px solid #e1e6e3}
  .it tr{page-break-inside:avoid}
  .it small{display:block;color:#6b7a72;font-size:11px;margin-top:.6mm}
  .r{text-align:right}.c{text-align:center}
  table.tt{width:52%;margin:3mm 0 0 auto;border-collapse:collapse;page-break-inside:avoid}
  .tt td{padding:1.4mm 0;font-size:12px}
  .tt .g td{border-top:2px solid #10241d;padding:3mm 0 1mm;font-size:15px;font-weight:700}
  .nt{margin-top:5mm;page-break-inside:avoid}.nt h4{margin:0 0 1.5mm;font-size:12px;font-weight:700}
  .tc{margin-top:4.5mm;page-break-inside:avoid}.tc h4{margin:0 0 1.5mm;font-size:12px;font-weight:700}
  .tc ol{margin:0;padding-left:5.2mm}.tc li{margin-bottom:.9mm;padding-left:.8mm}
  .sg{display:flex;justify-content:space-between;margin-top:10mm;page-break-inside:avoid}
  .sg>div{border-top:2px solid #10241d;padding-top:1.8mm;font-size:12px}.sg small{display:block;color:#6b7a72;font-size:10.5px;margin-top:.8mm}
  .sg .a{width:52mm}.sg .b{width:66mm;text-align:left}
  .ft{background:#10241d;color:#fff;text-align:center;padding:2.2mm 4mm;margin-top:5mm;font-size:12px;line-height:1.55;page-break-inside:avoid}
`;

// eslint-disable-next-line no-unused-vars
const header = (label, no, sub) => `<div class="head"><div><h1>${esc(brand().name)}</h1><small>${esc(sub)}</small></div>
  <div class="doc"><h2>${label}</h2><div>${esc(no || '')}</div></div></div>`;
// eslint-disable-next-line no-unused-vars
const kv = (k, v) => (v ? `<tr><td>${esc(k)}</td><td class="r">${esc(v)}</td></tr>` : '');


// ---------- Company ka template (Settings me admin chunta hai): quotation, salary slip aur offer letter teeno me lagta hai ----------
const EXTRA = `
  .top .nm b.lo{font-size:17px;letter-spacing:1.5px}
  .top .co span{display:block;line-height:1.55}
  .top .bd .ini{font-size:20px;font-weight:700;color:#10241d;letter-spacing:0}
  .sg .b{position:relative}.sg .qs{position:absolute;bottom:100%;left:0;display:flex;align-items:flex-end;gap:3mm;padding-bottom:1.2mm}
  .sg .qs img{height:17mm;width:auto;display:block}.sg .qs img.st{height:24mm}.sg.has{margin-top:28mm}
`;
// Har template ek function hai jo palette (p) leke CSS deta hai. 'classic' = original design (kuch badalna nahi)
const TPL_CSS = {
  classic: () => '',
  modern: p => `
  .top{background:${p.ac};color:#fff;border-radius:0 0 6mm 6mm}.top .bd{background:#fff}
  .top .nm b,.top .nm b i{color:#fff}.top .nm span{color:rgba(255,255,255,.88)}
  .ttl h1,.sh h1{color:${p.ac}}.sh h1:after{background:${p.dk}}
  .cl,.emp{background:${p.soft};border:1px solid ${p.line};border-left:1px solid ${p.line};border-radius:3mm}
  .it th{background:${p.ac};color:#fff}.it td{border-bottom:1px solid ${p.line}}
  .tt .g td{border-top:0;background:${p.soft};color:${p.dk};padding:3mm 3mm}
  .sg>div,.sgn .cap{border-top:2px solid ${p.ac}}
  .ft,.ftr{background:${p.ac};color:#fff;border-radius:3mm 3mm 0 0}.ftr b,.ft b{color:#fff}
  .cd{border-radius:3mm;border-color:${p.line}}.cd h5{background:${p.ac}}.cd .tl{background:${p.soft};border-top:2px solid ${p.ac}}
  .netbox{background:linear-gradient(90deg,${p.ac},${p.dk});border-radius:3mm}
  .sh .pd b{background:${p.ac}}.olt{color:${p.ac}}.olf{border-top-color:${p.ac}}`,
  clean: p => `
  .wrap .top{padding:5mm 0}.sheet .top{padding:8mm 14mm}
  .top{background:#fff;color:${p.dk};border-bottom:1.2mm solid ${p.ac}}.top .bd{background:${p.soft};border:1.5px solid ${p.ac}}
  .top .nm b{color:${p.dk}}.top .nm b i{color:${p.ac}}.top .nm span{color:#6b7a72}.top .co{color:#333}
  .ttl h1,.sh h1{color:${p.dk}}
  .cl,.emp{background:#fff;border:1px solid ${p.line};border-left:1.2mm solid ${p.ac}}
  .it th{background:${p.soft};color:${p.dk};border-top:1.5px solid ${p.dk};border-bottom:1px solid ${p.dk};font-weight:700}
  .tt .g td{border-top:1.5px solid ${p.ac};color:${p.ac}}
  .sg>div,.sgn .cap{border-top:1.5px solid ${p.dk}}
  .ft,.ftr{background:#fff;color:#6b7a72;border-top:1px solid ${p.line}}.ft b,.ftr b{color:${p.dk}}
  .cd h5{background:${p.soft};color:${p.dk};border-bottom:1px solid ${p.line}}.cd .tl{background:#fff;border-top:1.5px solid ${p.dk}}
  .netbox{background:${p.soft};color:${p.dk};border:1px solid ${p.ac}}.netbox .amt{color:${p.ac}}.netbox small{color:#6b7a72}
  .sh .pd b{background:${p.ac}}.olt{color:${p.dk}}.olf{border-top-color:${p.ac}}`,
  elegant: p => `
  body{font-family:Georgia,'Times New Roman',serif}
  .wrap .top{padding:5mm 4mm;flex-direction:column;gap:2.4mm;text-align:center}.sheet .top{padding:6mm 14mm}
  .wrap .top .lg{flex-direction:column;gap:2mm}.wrap .top .co{text-align:center}
  .top{background:#fff;color:${p.dk};border-top:.6mm solid ${p.dk};border-bottom:.6mm solid ${p.dk}}.top .bd{background:#fff;border:1px solid ${p.dk}}
  .top .nm b{color:${p.dk};font-weight:400;letter-spacing:5px}.top .nm b i{color:${p.ac}}.top .nm span{color:#6b7a72}
  .top .co b{font-weight:400;font-size:13px;letter-spacing:1px}
  .ttl{flex-direction:column;align-items:center;text-align:center;gap:2mm}.ttl .m{text-align:center}
  .ttl h1,.sh h1{font-weight:400;letter-spacing:6px;color:${p.dk}}.sh h1:after{background:${p.ac}}
  .cl,.emp{background:#fff;border:0;border-top:1px solid ${p.dk};border-bottom:1px solid ${p.dk};border-radius:0}
  .it th{background:#fff;color:${p.dk};border-top:1.5px solid ${p.dk};border-bottom:1.5px solid ${p.dk};font-weight:700}
  .tt .g td{border-top:1.5px solid ${p.dk}}
  .sg>div,.sgn .cap{border-top:1px solid ${p.dk}}
  .ft,.ftr{background:#fff;color:#555;border-top:.6mm solid ${p.dk}}.ft b,.ftr b{color:${p.dk}}
  .cd{border-radius:0;border:0}.cd h5{background:#fff;color:${p.dk};border-top:1.5px solid ${p.dk};border-bottom:1px solid ${p.dk}}.cd .tl{background:#fff;border-top:1.5px solid ${p.dk}}
  .netbox{background:#fff;color:${p.dk};border:1.5px double ${p.dk};border-radius:0}.netbox .amt{color:${p.dk}}.netbox small{color:#6b7a72}
  .sh .pd b{background:#fff;color:${p.dk};border:1px solid ${p.dk}}.olt{color:${p.dk};font-weight:400;letter-spacing:4px}.olf{border-top-color:${p.dk}}`,
  split: p => `
  .top{background:linear-gradient(100deg,${p.dk} 0%,${p.dk} 63%,${p.ac} 63.2%,${p.ac} 100%);color:#fff}
  .top .nm b i{color:${p.ac2}}
  .ttl h1,.sh h1{color:${p.dk};border-left:2mm solid ${p.ac};padding-left:3mm}.sh h1:after{margin-left:0}
  .cl,.emp{background:${p.soft};border-left:2mm solid ${p.dk}}
  .it th{background:${p.dk};color:#fff;border-bottom:2mm solid ${p.ac}}
  .tt .g td{background:${p.dk};color:#fff;padding:3mm 3mm;border-top:0}
  .sg>div,.sgn .cap{border-top:2px solid ${p.dk}}
  .ft,.ftr{background:${p.dk};border-top:2mm solid ${p.ac}}
  .cd h5{background:${p.dk};border-bottom:1.2mm solid ${p.ac}}.cd .tl{background:${p.soft}}
  .netbox{background:${p.dk};border-right:6mm solid ${p.ac};border-radius:0}
  .sh .pd b{background:${p.ac}}.olt{color:${p.dk}}.olf{border-top-color:${p.ac}}`,
};
// Base CSS ko company ke rang + chune hue template ke hisaab se final CSS banata hai
const styleFor = (css, b) => { const p = palette(b); return paint(css + EXTRA, p) + (TPL_CSS[b.tpl] || TPL_CSS.classic)(p); };

// Header: logo (nahi hai to company ke akshar) + naam + contact lines
const coLines = (b, kind) => {
  const L = [];
  if (kind === 'q') { if (b.phone) L.push('Contact: ' + b.phone); if (b.set.email && b.email) L.push(b.email); if (b.set.website && b.website) L.push(b.website); }
  else { if (b.set.phone && b.phone) L.push('Contact: ' + b.phone); if (b.email) L.push(b.email); if (b.website) L.push(b.website); }
  if (b.gst) L.push('GSTIN: ' + b.gst);
  if (b.address) L.push(String(b.address).replace(/\s*\n\s*/g, ', '));
  return L;
};
const topHtml = (b, kind) => `<div class="top"><div class="lg"><div class="bd">${b.logo ? `<img src="${b.logo}" alt="Logo">` : `<b class="ini">${esc(b.initials)}</b>`}</div><div class="nm"><b${b.long ? ' class="lo"' : ''}>${b.wordmark}</b>${b.tagline ? `<span>${esc(b.tagline)}</span>` : ''}</div></div><div class="co"><b>${esc(b.name)}</b>${coLines(b, kind).map(l => `<span>${esc(l)}</span>`).join('')}</div></div>`;
const signCap = b => (b.signName ? `${esc(b.signName)}${b.signTitle ? ', ' + esc(b.signTitle) : ''}` : esc(b.name));

// ---------- Quotation ----------
export const quotationDoc = (q, b) => {
  const items = itemsOf(q);
  const gstOn = q.gst_on === undefined || q.gst_on === null ? false : Number(q.gst_on) === 1 || q.gst_on === true;
  const c = calcQuote(items, q.discount_pct, gstOn, q.gst_rate ?? 18);
  const rows = c.lines.map((l, i) => `<tr><td>${i + 1}</td><td><b>${esc(l.name)}</b>${l.desc ? `<small>${esc(l.desc)}</small>` : ''}</td>
    <td class="r">${l.qty}</td><td class="r">${inr(l.rate)}</td><td class="c">${l.disc ? l.disc + '%' : '–'}</td><td class="r">${inr(l.amount)}</td></tr>`).join('')
    || '<tr><td colspan="6" class="c">—</td></tr>';
  const terms = String(q.terms || '').split('\n').map(s => s.trim()).filter(Boolean).map(t => `<li>${esc(t)}</li>`).join('');
  const body = `<div class="wrap">
    ${topHtml(b, 'q')}
    <div class="ttl"><h1${quoteTerm().quote.length > 14 ? ' style="font-size:21px;letter-spacing:1.6px"' : ''}>${esc(quoteTerm().quote.toUpperCase())}</h1>
      <div class="m">${esc(quoteTerm().quote)} no: <b>${esc(q.no || 'DRAFT')}</b><br>Date: <b>${esc(fmtDate(q.qdate))}</b><br>Valid till: <b>${esc(fmtDate(q.valid_till))}</b></div></div>
    <div class="cl"><div class="k">${esc(quoteTerm().quote)} for</div><b>${esc(q.client)}</b>${q.contact ? `<br>${esc(q.contact)}` : ''}${q.client_address ? `<br>${nl(q.client_address)}` : ''}${q.client_phone ? `<br>Phone: ${esc(q.client_phone)}` : ''}${q.client_gst ? `<br>GSTIN: ${esc(q.client_gst)}` : ''}</div>
    <table class="it"><colgroup><col style="width:9mm"><col><col style="width:14mm"><col style="width:26mm"><col style="width:18mm"><col style="width:28mm"></colgroup><thead><tr><th>#</th><th>Item and description</th><th class="r">Qty</th><th class="r">Rate</th><th class="c">Disc.</th><th class="r">Amount</th></tr></thead><tbody>${rows}</tbody></table>
    <table class="tt"><tbody>
      <tr><td>Subtotal</td><td class="r">${inr(c.subtotal)}</td></tr>
      ${c.discount ? `<tr><td>Extra discount (${Number(q.discount_pct)}%)</td><td class="r">- ${inr(c.discount)}</td></tr>` : ''}
      ${gstOn ? `<tr><td>GST (${Number(q.gst_rate ?? 18)}%)</td><td class="r">${inr(c.gst)}</td></tr>` : '<tr><td colspan="2" style="font-size:11px;color:#6b7a72">GST extra as applicable</td></tr>'}
      <tr class="g"><td>Total</td><td class="r">${inr(c.total)}</td></tr></tbody></table>
    ${q.notes ? `<div class="nt"><h4>Notes</h4>${nl(q.notes)}</div>` : ''}
    ${terms ? `<div class="tc"><h4>Terms and conditions</h4><ol>${terms}</ol></div>` : ''}
    <div class="sg${b.set.sign || b.set.stamp ? ' has' : ''}"><div class="a">Client acceptance<small>Signature and date</small></div><div class="b">${b.set.sign || b.set.stamp ? `<div class="qs">${b.set.sign ? `<img src="${b.sign}" alt="Signature">` : ''}${b.set.stamp ? `<img class="st" src="${b.stamp}" alt="Stamp">` : ''}</div>` : ''}For ${esc(b.name)}<small>Authorised signatory${b.set.signName ? ` &mdash; ${signCap(b)}` : ''}</small></div></div>
    <div class="ft"><b>${esc(b.name)}</b>${b.phone ? ` &nbsp;|&nbsp; Contact: ${esc(b.phone)}` : ''}<br>${esc(b.footer)}</div>
  </div>`;
  return {
    html: `<table class="pg"><thead><tr><td><div class="sp"></div></td></tr></thead><tbody><tr><td>${body}</td></tr></tbody><tfoot><tr><td><div class="sp"></div></td></tr></tfoot></table>`,
    css: styleFor(QCSS, b),
  };
};
// opts.preview = print dialog ke bina sirf dikhao; opts.brand = abhi save na hui branding (Settings preview)
export const printQuotation = (q, opts = {}) => {
  const d = quotationDoc(q, brand(opts.brand));
  printA4(d.html, `${q.no || quoteTerm().quote} - ${q.client || ''}`.trim(), d.css, opts);
};

// ---------- Payment receipt ----------
const RCSS = `
  .top .bd{overflow:hidden}.top .bd img{width:100%!important;height:100%!important;border-radius:50%;object-fit:cover}
  .rcg{display:grid;grid-template-columns:repeat(3,1fr);gap:3mm;margin-bottom:5mm}
  .rcg>div{border:1px solid #e1e6e3;border-radius:2mm;padding:2.4mm 3.6mm}
  .rcg small{display:block;font-size:10px;letter-spacing:1.1px;text-transform:uppercase;color:#6b7a72}
  .rcg b{display:block;font-size:13px;margin-top:.8mm;word-break:break-word}
  .rcamt{display:flex;justify-content:space-between;align-items:center;background:#10241d;color:#fff;padding:3.8mm 6mm;margin-top:3.5mm;border-radius:1.6mm;page-break-inside:avoid}
  .rcamt small{display:block;font-size:10.5px;letter-spacing:1.5px;text-transform:uppercase;color:#dfe9e3;margin-bottom:.8mm}
  .rcamt .v{font-size:28px;font-weight:700;letter-spacing:.4px;line-height:1.1}
  .rcamt .pd{border:2px solid #8cc63f;color:#8cc63f;border-radius:1.6mm;padding:1.2mm 4.2mm;font-size:15px;font-weight:700;letter-spacing:3px;transform:rotate(-5deg);white-space:nowrap}
  .words{margin:3.4mm 0 0;font-size:12.5px}.words b{font-weight:700}
  .sum{margin-top:5mm;border:1px solid #e1e6e3;border-radius:2mm;overflow:hidden;page-break-inside:avoid}
  .sum h4{margin:0;background:#f2f6f3;padding:2.4mm 4mm;font-size:10.5px;letter-spacing:1.3px;text-transform:uppercase;color:#6b7a72}
  .sum .rw{display:flex;justify-content:space-between;gap:6mm;padding:1.8mm 4mm;border-top:1px solid #e1e6e3;font-size:12.5px}
  .sum .rw.bal{background:#fbf3f1;font-weight:700}.sum .rw.bal b{color:#c0392b}
  .sum .rw.ok{background:#eef8f2;font-weight:700}.sum .rw.ok b{color:#0f7a4d}
  .sum .rw span{color:#6b7a72}.sum .rw b{font-weight:700}.sum .rw.bal span,.sum .rw.ok span{color:#10241d}
  .rcn{margin-top:4mm;font-size:11px;color:#6b7a72;page-break-inside:avoid}
  /* receipt v2: page bhara hua, saaf hierarchy */
  .wrap{min-height:262mm;display:flex;flex-direction:column}
  .ttl{margin:4.5mm 0 3mm;padding-bottom:2.4mm;border-bottom:.4mm solid #dfe6e1;align-items:center}.ttl h1{font-size:27px;letter-spacing:3px}
  .ttl .m{background:#f2f6f3;border-radius:2mm;padding:2mm 4mm;font-size:12px;line-height:1.5}
  .rcl{display:flex;justify-content:space-between;gap:8mm;align-items:center;padding:3.4mm 6mm;border-radius:0 2mm 2mm 0;margin-bottom:4mm}
  .rcl .nm2{display:block;font-size:17px;margin:.4mm 0 .6mm}.rcl span{color:#44534b;font-size:12.5px}
  .rcl .crs{text-align:right;max-width:62%}.rcl .crs b{display:inline-block;margin-top:.8mm;background:#10241d;color:#fff;border-radius:99px;padding:1.3mm 4mm;font-size:13px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .rcg{margin-bottom:4mm}.rcg>div{padding:2.4mm 3.6mm}
  .it td{padding:2.4mm 3mm;font-size:13px}
  .rcamt{padding:3.6mm 6mm;margin-top:3.4mm}.rcamt .v{font-size:30px}
  .words{margin-top:3.4mm}
  .sum{margin-top:3.4mm}.sum .rw{padding:1.6mm 4mm}
  .pgr{display:flex;align-items:center;gap:4mm;padding:2mm 4mm;border-top:1px solid #e1e6e3}.pgr .bar{flex:1;height:2.4mm;border-radius:99px;background:#e4ebe6;overflow:hidden}
  .pgr .bar i{display:block;height:100%;background:#5aa02c;border-radius:99px;-webkit-print-color-adjust:exact;print-color-adjust:exact}.pgr span{font-size:12px;font-weight:700;color:#10241d;min-width:18mm;text-align:right}
  .rcn{margin-top:3mm}
  .sg{margin-top:auto!important;padding-top:3mm}.sg.has{padding-top:2mm}
  .sg .a{width:58mm}.sg{margin-top:7mm}.sg.has{margin-top:26mm}.rcn{margin-top:3mm}.sum{margin-top:4mm}.rcg{margin-bottom:4mm}
`;

// Elegant template ka header lamba hai (beech me): receipt ek hi page me aaye isliye thoda chhota
const RC_ELEGANT = `
  .sp{height:5mm}.wrap .top{padding:3mm 4mm;gap:1.2mm}.wrap .top .bd{width:13mm;height:13mm}.wrap .top .bd img{width:11mm;height:11mm}
  .wrap .top .nm span{margin-top:.4mm}.ttl{margin:4mm 0 3mm;gap:1mm}.ttl h1{font-size:21px;letter-spacing:5px}.cl{margin-bottom:3.5mm;padding:2.4mm 6mm}
  .rcg{margin-bottom:3.5mm}.rcamt{padding:3mm 6mm}.rcamt .v{font-size:25px}.sum{margin-top:3.5mm}.sg{margin-top:6mm}.sg.has{margin-top:24mm}`;

// r = payment_history ki row. opts.labels = { from, forWhat } (Student / Course ...), opts.title, opts.plan = { total, paidSoFar, plan, installments, latest, next_due, next_amount }
export const printReceipt = (r, opts = {}) => {
  const b = brand(opts.brand), L = { from: 'Received from', forWhat: 'For', ...(opts.labels || {}) }, plan = opts.plan || null;
  const title = opts.title || 'PAYMENT RECEIPT';
  const amount = Number(r.amount) || 0;
  const money = v => '₹' + (Number(v) || 0).toLocaleString('en-IN', { minimumFractionDigits: (Number(v) || 0) % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const words = a => { const rs = Math.floor(a + 1e-9), ps = Math.round((a - rs) * 100); const base = rupeesInWords(rs); return ps ? `${base.replace(/ Only$/, '')} and ${below100(ps)} Paise Only` : base; };
  const left = plan && plan.total > 0 ? Math.max(0, plan.total - plan.paidSoFar) : 0;
  const stamp = !plan || !(plan.total > 0) ? 'PAID' : left > 0 ? 'RECEIVED' : 'PAID IN FULL';
  const cell = (k, v) => `<div><small>${esc(k)}</small><b>${esc(v || '—')}</b></div>`;
  let sum = '';
  if (plan && plan.total > 0) {
    const bal = Math.max(0, plan.total - plan.paidSoFar);
    const pct = Math.min(100, Math.round(plan.paidSoFar * 100 / plan.total));
    sum = `<div class="sum"><h4>${esc(opts.sumTitle || 'Payment summary')}</h4>
      <div class="pgr"><div class="bar"><i style="width:${pct}%"></i></div><span>${pct}% paid</span></div>
      <div class="rw"><span>Total amount</span><b>${money(plan.total)}</b></div>
      <div class="rw"><span>Paid up to this receipt</span><b>${money(plan.paidSoFar)}</b></div>
      ${bal > 0 ? `<div class="rw bal"><span>Balance due</span><b>${money(bal)}</b></div>` : '<div class="rw ok"><span>Status</span><b>Fully paid</b></div>'}
      ${plan.plan || plan.installments ? `<div class="rw"><span>Payment plan</span><b>${esc(plan.plan || `${plan.installments} installments`)}${plan.plan && plan.installments && !String(plan.plan).includes(String(plan.installments)) ? ` &middot; ${esc(plan.installments)} installments` : ''}</b></div>` : ''}
      ${bal > 0 && plan.latest && plan.next_due ? `<div class="rw"><span>Next payment due</span><b>${plan.next_amount ? money(plan.next_amount) + ' on ' : ''}${esc(fmtDate(plan.next_due))}</b></div>` : ''}
    </div>`;
  }
  const body = `<div class="wrap">
    ${topHtml(b, 'q')}
    <div class="ttl"><h1>${esc(title)}</h1>
      <div class="m">Receipt no: <b>${esc(r.receipt_no || '—')}</b><br>Date: <b>${esc(fmtDate(r.paid_on))}</b></div></div>
    <div class="cl rcl"><div><div class="k">${esc(L.from)}</div><b class="nm2">${esc(r.client)}</b>${r.phone ? `<span>Phone: ${esc(r.phone)}</span>` : ''}</div>${r.for_what ? `<div class="crs"><div class="k">${esc(String(L.forWhat).replace(/\s*\(.*$/, '') || 'For')}</div><b>${esc(r.for_what)}</b></div>` : ''}</div>
    <div class="rcg">${cell('Payment date', fmtDate(r.paid_on))}${cell('Payment mode', r.method)}${cell('Reference / transaction id', r.reference)}</div>
    <table class="it"><colgroup><col style="width:11mm"><col><col style="width:40mm"></colgroup><thead><tr><th>#</th><th>Description</th><th class="r">Amount</th></tr></thead>
      <tbody><tr><td>1</td><td><b>${esc(r.for_what || 'Payment received')}</b><small>Paid by ${esc(r.method || 'payment')}${r.reference ? ` &middot; Ref: ${esc(r.reference)}` : ''}</small></td><td class="r">${money(amount)}</td></tr></tbody></table>
    <div class="rcamt"><div><small>Amount received</small><span class="v">${money(amount)}</span></div><div class="pd">${stamp}</div></div>
    <p class="words">Amount in words: <b>${esc(words(amount))}</b></p>
    ${sum}
    <p class="rcn">Thank you for your payment. Please keep this receipt for your records. This is a computer generated receipt.</p>
    <div class="sg${b.set.sign || b.set.stamp ? ' has' : ''}"><div class="a">Received by<small>Name and signature</small></div><div class="b">${b.set.sign || b.set.stamp ? `<div class="qs">${b.set.sign ? `<img src="${b.sign}" alt="Signature">` : ''}${b.set.stamp ? `<img class="st" src="${b.stamp}" alt="Stamp">` : ''}</div>` : ''}For ${esc(b.name)}<small>Authorised signatory${b.set.signName ? ` &mdash; ${signCap(b)}` : ''}</small></div></div>
    <div class="ft"><b>${esc(b.name)}</b>${b.phone ? ` &nbsp;|&nbsp; Contact: ${esc(b.phone)}` : ''}<br>${esc(b.footer)}</div>
  </div>`;
  const html = `<table class="pg"><thead><tr><td><div class="sp"></div></td></tr></thead><tbody><tr><td>${body}</td></tr></tbody><tfoot><tr><td><div class="sp"></div></td></tr></tfoot></table>`;
  printA4(html, `Receipt ${r.receipt_no || ''} - ${r.client || ''}`.trim(), styleFor(QCSS + RCSS, b) + (b.tpl === 'elegant' ? RC_ELEGANT : ''), opts);
};

// ---------- Salary slip ----------
// Rupees ko words me (Indian system: lakh, crore)
const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
const below100 = n => (n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : ''));
const below1000 = n => (n >= 100 ? ONES[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' ' + below100(n % 100) : '') : below100(n));
const rupeesInWords = v => {
  let n = Math.round(Math.abs(Number(v) || 0));
  if (!n) return 'Rupees Zero Only';
  const parts = [];
  [[10000000, 'Crore'], [100000, 'Lakh'], [1000, 'Thousand']].forEach(([d, name]) => { if (n >= d) { parts.push(below1000(Math.floor(n / d)) + ' ' + name); n %= d; } });
  if (n) parts.push(below1000(n));
  return 'Rupees ' + parts.join(' ') + ' Only';
};

const SCSS = QCSS + `
  .sheet{min-height:296mm;padding:8mm 14mm;display:flex;flex-direction:column}
  .sheet .ft{margin-top:auto}
  .emp{background:#f2f6f3;border-left:1.2mm solid #5aa02c;padding:4mm 6mm;margin-bottom:6mm;display:grid;grid-template-columns:repeat(3,1fr);gap:4mm 6mm}
  .emp .k{font-size:10px;letter-spacing:1.2px;text-transform:uppercase;color:#6b7a72;margin-bottom:.6mm}
  .emp .v{font-size:13px;font-weight:600}
  .two2{display:flex;gap:6mm;align-items:stretch}
  .two2>.cd{flex:1}
  .cd{border:1px solid #e1e6e3;display:flex;flex-direction:column;page-break-inside:avoid}
  .cd h5{margin:0;background:#10241d;color:#fff;font-size:11.5px;font-weight:500;padding:2.6mm 3mm;display:flex;justify-content:space-between}
  .cd .rw{flex:1}
  .cd .ln{display:flex;justify-content:space-between;padding:3mm;border-bottom:1px solid #e1e6e3;font-size:12.5px}
  .cd .ln:last-child{border-bottom:0}
  .cd .tl{display:flex;justify-content:space-between;padding:3mm;background:#f2f6f3;border-top:2px solid #10241d;font-weight:700;font-size:13px}
  .netbox{margin-top:6mm;background:#10241d;color:#fff;padding:5mm 7mm;display:flex;justify-content:space-between;align-items:center;page-break-inside:avoid}
  .netbox small{display:block;color:#b9c9c0;font-size:11px;margin-top:.8mm}
  .netbox .l{font-size:13px;letter-spacing:1.2px;text-transform:uppercase;font-weight:600}
  .netbox .amt{font-size:28px;font-weight:700;color:#fff}
  .inw{margin-top:3mm;padding:3mm 4mm;border:1px dashed #b8c7be;font-size:12px;color:#2b3b34}.inw b{color:#10241d}
  .top .co span{display:block;line-height:1.55}
  .sg2{display:flex;justify-content:space-between;align-items:flex-end;margin-top:9mm;page-break-inside:avoid}
  .sg2 .hs{width:68mm}.sg2 .hs .sig{height:15mm;display:flex;align-items:flex-end;font-family:'Dancing Script','Brush Script MT',cursive;font-size:27px;font-weight:600;color:#1f3a9a;line-height:1;padding-bottom:1mm}
  .sg2 .st{width:66mm;text-align:center}.sg2 .st img{width:30mm;height:30mm;display:block;margin:0 auto 1mm}
  .sg2 .cap{border-top:2px solid #10241d;padding-top:1.8mm;font-size:12px}.sg2 .cap small{display:block;color:#6b7a72;font-size:10.5px;margin-top:.8mm}
`;

// ---------- Salary slip: A4, ek page, browser header / footer ke bina ----------
const SLIPCSS = QCSS + `
  @page{size:A4 portrait;margin:0}
  html,body{margin:0;padding:0;background:#fff}
  .sheet{width:210mm;height:296mm;min-height:0;padding:0;display:flex;flex-direction:column;overflow:hidden;box-sizing:border-box}
  .top{padding:9mm 14mm;margin:0}
  .top .co span{display:block;line-height:1.55}
  .slp{flex:1;display:flex;flex-direction:column;padding:0 14mm 0}
  .sh{display:flex;justify-content:space-between;align-items:flex-end;margin:9mm 0 6mm}
  .sh h1{margin:0;font-size:27px;letter-spacing:2.5px;color:#10241d;line-height:1}
  .sh h1:after{content:"";display:block;width:22mm;height:1.2mm;background:#5aa02c;margin-top:2.4mm;border-radius:1mm}
  .sh .pd{text-align:right;font-size:11.5px;color:#4a5a52;line-height:1.6}
  .sh .pd b{display:inline-block;background:#10241d;color:#fff;padding:1mm 3.5mm;border-radius:99px;font-size:12px;letter-spacing:.3px;margin-bottom:1mm}
  .emp{display:grid;grid-template-columns:repeat(3,1fr);gap:5mm 6mm;padding:5mm 6mm;background:#f4f8f5;border:1px solid #dfe8e2;border-left:1.4mm solid #5aa02c;border-radius:1.5mm;margin:0 0 6mm}
  .emp .k{font-size:9.5px;letter-spacing:1.3px;text-transform:uppercase;color:#6b7a72;margin-bottom:.8mm}
  .emp .v{font-size:13.5px;font-weight:600;color:#10241d}
  .two2{display:flex;gap:6mm;align-items:stretch}
  .two2>.cd{flex:1}
  .cd{border:1px solid #dfe8e2;border-radius:1.5mm;overflow:hidden;display:flex;flex-direction:column;break-inside:avoid}
  .cd h5{margin:0;background:#10241d;color:#fff;font-size:11.5px;font-weight:600;letter-spacing:.6px;text-transform:uppercase;padding:3mm 4mm;display:flex;justify-content:space-between}
  .cd .rw{flex:1}
  .cd .ln{display:flex;justify-content:space-between;padding:3.2mm 4mm;border-bottom:1px solid #e7eee9;font-size:12.5px}
  .cd .ln:nth-child(even){background:#fafcfb}
  .cd .ln:last-child{border-bottom:0}
  .cd .ln span:last-child{font-weight:600}
  .cd .tl{display:flex;justify-content:space-between;padding:3.4mm 4mm;background:#eaf3ec;border-top:2px solid #10241d;font-weight:700;font-size:13px}
  .netbox{margin-top:6mm;background:linear-gradient(90deg,#10241d,#1c3d2f);color:#fff;padding:5.5mm 7mm;display:flex;justify-content:space-between;align-items:center;border-radius:1.5mm;break-inside:avoid}
  .netbox small{display:block;color:#b9d0c3;font-size:10.5px;margin-top:1mm}
  .netbox .l{font-size:13px;letter-spacing:1.4px;text-transform:uppercase;font-weight:600}
  .netbox .amt{font-size:30px;font-weight:700;color:#fff;letter-spacing:.3px}
  .inw{margin-top:3.5mm;padding:3.2mm 4mm;border:1px dashed #b8c7be;border-radius:1.5mm;font-size:12px;color:#2b3b34}.inw b{color:#10241d}
  .nt{margin-top:4mm;font-size:11.5px;color:#2b3b34;line-height:1.5}.nt h4{margin:0 0 1mm;font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#6b7a72}
  .sgn{margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end;gap:6mm;padding-top:8mm}
  .sgn .b{width:56mm}
  .sgn .sig{height:19mm;display:flex;align-items:flex-end}
  .sgn .sig.t{font-family:'Dancing Script','Brush Script MT',cursive;font-size:27px;font-weight:600;color:#1f3a9a;line-height:1;padding-bottom:1mm}
  .sgn .sig img{height:17mm;width:auto;max-width:100%;display:block}
  .sgn .sig.ceo{height:24mm;overflow:visible}
  .sgn .sig.ceo img{height:22mm;max-width:none;transform:rotate(${CEO_TILT}deg);transform-origin:center bottom;margin-left:6mm}
  .sgn .cap{border-top:1.6px solid #10241d;padding-top:1.8mm;font-size:12px;font-weight:600}
  .sgn .cap small{display:block;color:#6b7a72;font-size:10.5px;font-weight:400;margin-top:.8mm}
  .sgn .stp{width:34mm;text-align:center}.sgn .stp img{width:31mm;height:31mm;display:block;margin:0 auto}
  .ftr{margin:8mm -14mm 0;padding:4mm 14mm 6mm;background:#10241d;color:#cfe0d6;text-align:center;font-size:10.5px;line-height:1.6}
  .ftr b{color:#fff}
`;

export const slipDoc = (r, b) => {
  const n = v => Number(v) || 0;
  const earn = n(r.basic) + n(r.hra) + n(r.allowances) + n(r.bonus);
  const ded = n(r.deductions);
  const net = r.net !== undefined && r.net !== null && r.net !== '' ? n(r.net) : earn - ded;
  const month = fmtMonth(r.slip_month);
  const hrS = findHrSig(r.hr_name);
  const empId = 'EMP-' + String(r.employee_id || '').padStart(3, '0');
  const ln = (k, v) => `<div class="ln"><span>${k}</span><span>${inr(v)}</span></div>`;
  const html = `<div class="sheet">
    ${topHtml(b, 's')}
    <div class="slp">
      <div class="sh"><h1>SALARY SLIP</h1>
        <div class="pd"><b>${esc(month)}</b><br>Slip no: ${esc(empId)}-${esc(String(r.slip_month || '').replace('-', ''))}${r.paid_on ? `<br>Paid on: <b style="background:none;color:#10241d;padding:0;font-size:11.5px">${esc(fmtDate(r.paid_on))}</b>` : ''}</div></div>
      <div class="emp">
        <div><div class="k">Employee name</div><div class="v">${esc(r.employee || '—')}</div></div>
        <div><div class="k">Employee ID</div><div class="v">${esc(empId)}</div></div>
        <div><div class="k">Designation</div><div class="v">${esc(r.designation || '—')}</div></div>
      </div>
      <div class="two2">
        <div class="cd"><h5><span>Earnings</span><span>Amount</span></h5><div class="rw">${ln('Basic salary', r.basic)}${ln('HRA', r.hra)}${ln('Allowances', r.allowances)}${ln('Bonus', r.bonus)}</div><div class="tl"><span>Total earnings</span><span>${inr(earn)}</span></div></div>
        <div class="cd"><h5><span>Deductions</span><span>Amount</span></h5><div class="rw">${ln('Deductions', ded)}</div><div class="tl"><span>Total deductions</span><span>${inr(ded)}</span></div></div>
      </div>
      <div class="netbox"><div><div class="l">Net salary</div><small>Total earnings − Total deductions</small></div><div class="amt">${inr(net)}</div></div>
      <div class="inw">Amount in words: <b>${esc(rupeesInWords(net))}</b></div>
      ${r.notes ? `<div class="nt"><h4>Notes</h4>${nl(r.notes)}</div>` : ''}
      <div class="sgn">
        <div class="b"><div class="sig${hrS.img ? '' : ' t'}">${hrS.img ? `<img src="${hrS.img}" alt="HR signature">` : hrS.name ? esc(hrS.name) : '&nbsp;'}</div><div class="cap">HR signature<small>${hrS.name ? esc(hrS.name) + ' (HR)' : 'Human Resources'}</small></div></div>
        <div class="b"><div class="sig ceo">${b.sign ? `<img src="${b.sign}" alt="Signature" style="height:22mm;transform:rotate(${b.signTilt}deg);transform-origin:center bottom">` : ''}</div><div class="cap">Authorised signatory<small>${signCap(b)}</small></div></div>
        ${b.stamp ? `<div class="stp"><img src="${b.stamp}" alt="Company stamp"></div>` : ''}
      </div>
      <div class="ftr"><b>${esc(b.name)}</b>${[b.email, b.website].filter(Boolean).map(x => ` &nbsp;|&nbsp; ${esc(x)}`).join('')}<br>This is a computer generated salary slip</div>
    </div>
  </div>`;
  return { html, css: styleFor(SLIPCSS, b), month };
};
export const printSalarySlip = (r, opts = {}) => {
  const d = slipDoc(r, brand(opts.brand));
  printA4(d.html, `Salary slip ${d.month} - ${r.employee || ''}`.trim(), d.css, opts);
};

// ---------- Employee profile (sirf details; uploaded documents print me nahi aate, sirf "added / not added" ki list) ----------
const ECSS = QCSS + `
  html,body{background:#fff}
  .sheet{width:210mm;height:296mm;padding:8mm 0;display:flex;flex-direction:column;overflow:hidden}
  .sheet>.wrap{flex:1;display:flex;flex-direction:column;min-height:0}
  .ttl{margin:6mm 0 4mm}.ttl h1{font-size:24px}
  .ttl .m b{color:#10241d}
  .idn{display:flex;align-items:center;gap:5mm;padding:4.5mm 5mm;background:#f2f6f3;border:1px solid #e1e6e3;border-left:1.4mm solid #5aa02c;border-radius:1.5mm;margin-bottom:4.5mm;break-inside:avoid}
  .idn .ph,.idn .ini{width:26mm;height:26mm;border-radius:50%;flex:none}
  .idn .ph{object-fit:cover;border:1.2mm solid #fff;box-shadow:0 0 0 1px #e1e6e3;background:#fff}
  .idn .ini{background:#10241d;color:#8cc63f;display:flex;align-items:center;justify-content:center;font-size:32px;font-weight:700;border:1.2mm solid #fff;box-shadow:0 0 0 1px #e1e6e3}
  .idn .nm{flex:1;min-width:0}
  .idn h3{margin:0;font-size:22px;line-height:1.2;color:#10241d}
  .idn .sub{color:#6b7a72;margin-top:1mm;font-size:13px}
  .idn .chips{margin-top:3mm;display:flex;gap:2.5mm;flex-wrap:wrap}
  .chip{display:inline-block;padding:.9mm 3.2mm;border-radius:99px;font-size:10.5px;font-weight:700;background:#10241d;color:#fff;letter-spacing:.3px}
  .chip.ok{background:#e3f3d6;color:#2f7d1f}.chip.off{background:#eceff1;color:#55627a}
  .idn .tn{text-align:right;color:#6b7a72;font-size:11px;line-height:1.5;flex:none;text-transform:uppercase;letter-spacing:1px}
  .idn .tn b{display:block;color:#10241d;font-size:14px;text-transform:none;letter-spacing:0}
  .cards{display:grid;grid-template-columns:1fr 1fr;gap:4mm}
  .cd{border:1px solid #e1e6e3;border-radius:1.5mm;overflow:hidden;break-inside:avoid;display:block}
  .cd.full{grid-column:1/-1}
  .cd h4{margin:0;padding:2.6mm 4mm;background:#10241d;color:#fff;font-size:10.5px;font-weight:600;text-transform:uppercase;letter-spacing:1px}
  .cd .bd2{padding:3.4mm 4mm}
  .kv2{display:grid;grid-template-columns:1fr 1fr;gap:3mm 5mm}
  .kv2 .w{grid-column:1/-1}
  .kv2 span{display:block;font-size:10px;letter-spacing:.8px;text-transform:uppercase;color:#6b7a72;margin-bottom:.5mm}
  .kv2 b{display:block;font-size:12.8px;font-weight:600;color:#10241d;word-break:break-word}
  .kv2 b.na{color:#b3bdb7;font-weight:400}
  .dg{display:grid;grid-template-columns:repeat(3,1fr);gap:2.2mm 4mm}
  .dg div{display:flex;align-items:center;gap:2.4mm;font-size:12px;color:#10241d}
  .dg .tk{width:4.2mm;height:4.2mm;border-radius:1mm;border:1.4px solid #b3bdb7;flex:none;display:inline-flex;align-items:center;justify-content:center;font-size:10px;line-height:1;color:#fff}
  .dg .y .tk{background:#5aa02c;border-color:#5aa02c}.dg .n{color:#8a958e}
  .notes2{white-space:pre-line;font-size:12.5px}
  .sgs{margin-top:auto;padding-top:14mm;display:flex;justify-content:space-between;gap:10mm;break-inside:avoid}
  .sgs>div{width:62mm;border-top:2px solid #10241d;padding-top:1.8mm;font-size:12px;font-weight:600}
  .sgs small{display:block;color:#6b7a72;font-size:10.5px;font-weight:400;margin-top:.6mm}
  .sheet .ft{margin-top:6mm}
`;
export const printEmployee = (r, opts = {}) => {
  const b = brand();
  const id = 'EMP-' + String(r.id || '').padStart(3, '0');
  const f = (k, v, wide) => `<div${wide ? ' class="w"' : ''}><span>${esc(k)}</span>${String(v ?? '').trim() ? `<b>${nl(v)}</b>` : '<b class="na">—</b>'}</div>`;
  const has = k => String(r[k] || '').trim();
  const title = r.role && r.role !== r.department ? [r.role, r.department].filter(Boolean).join(' · ') : (r.department || r.role || '');
  const joined = r.joined ? fmtDate(r.joined) : '';
  const bankKeys = ['aadhaar', 'bank_holder', 'bank_name', 'bank_account', 'ifsc', 'branch', 'upi'];
  const docs = r._docs && typeof r._docs === 'object' ? r._docs : null;
  const DOC_LIST = [['aadhaar_photo', 'Aadhaar card'], ['passbook_photo', 'Bank passbook'], ['address_proof', 'Address proof'], ['resume', 'Resume'], ['offer_letter', 'Offer letter'], ['degree', 'Degree'], ['other_doc', r.other_doc_name ? `Other: ${r.other_doc_name}` : 'Other document']];
  const photo = r.photo ? `<img class="ph" src="${r.photo}" alt="">` : `<div class="ini">${esc(String(r.name || '?')[0].toUpperCase())}</div>`;
  const today = fmtDate(new Date().toISOString().slice(0, 10));
  const html = `<div class="sheet"><div class="wrap">
    ${topHtml(b, 's')}
    <div class="ttl"><h1>EMPLOYEE PROFILE</h1><div class="m">Employee ID: <b>${esc(id)}</b><br>Printed on: <b>${esc(today)}</b></div></div>
    <div class="idn">
      ${photo}
      <div class="nm">
        <h3>${esc(r.name || '')}</h3>
        ${title ? `<div class="sub">${esc(title)}</div>` : ''}
        <div class="chips"><span class="chip ${r.status === 'Inactive' ? 'off' : 'ok'}">${esc(r.status || 'Active')}</span><span class="chip">${esc(id)}</span></div>
      </div>
      ${joined ? `<div class="tn">Joined<b>${esc(joined)}</b></div>` : ''}
    </div>
    <div class="cards">
      <div class="cd"><h4>Contact</h4><div class="bd2"><div class="kv2">${f('Phone', r.phone)}${f('Email', r.email)}${f('Address', r.address, true)}</div></div></div>
      <div class="cd"><h4>Employment</h4><div class="bd2"><div class="kv2">${f('Employee ID', id)}${f('Joining date', joined)}${f('Department', r.department)}${f('Role / designation', r.role)}${f('Referred by', r.referred_by, true)}</div></div></div>
      <div class="cd full"><h4>Identity and bank details</h4><div class="bd2">${bankKeys.some(has)
        ? `<div class="kv2" style="grid-template-columns:repeat(3,1fr)">${f('Aadhaar number', r.aadhaar)}${f('Account holder', r.bank_holder)}${f('Bank', r.bank_name)}${f('Account number', r.bank_account)}${f('IFSC code', r.ifsc)}${f('Branch', r.branch)}${f('UPI ID', r.upi)}</div>`
        : '<div style="color:#8a958e">Not provided</div>'}</div></div>
      ${docs ? `<div class="cd full"><h4>Documents on file</h4><div class="bd2"><div class="dg">${DOC_LIST.map(([k, l]) => `<div class="${docs[k] ? 'y' : 'n'}"><span class="tk">${docs[k] ? '✓' : ''}</span>${esc(l)}${docs[k] ? '' : ' (not added)'}</div>`).join('')}</div></div></div>` : ''}
      ${has('notes') ? `<div class="cd full"><h4>Notes</h4><div class="bd2"><div class="notes2">${nl(r.notes)}</div></div></div>` : ''}
    </div>
    <div class="sgs"><div>Employee signature<small>${esc(r.name || '')}</small></div><div>Authorised signatory<small>${esc(b.signName || b.name)}</small></div></div>
    <div class="ft"><b>${esc(b.name)}</b>${b.phone ? ` &nbsp;|&nbsp; Contact: ${esc(b.phone)}` : ''}<br>Employee profile &middot; Confidential</div>
  </div></div>`;
  printA4(html, `Employee ${id} - ${r.name || ''}`.trim(), styleFor(ECSS, b), opts);
};

// ---------- Offer letter (multi-page, company ke format me) ----------
// @page margin 0 = browser ka header / footer (date, title, page link) print nahi hota.
// Har page ka upar-neeche ka khali hissa table ke thead / tfoot spacer se aata hai (har page par repeat hota hai).
const OCSS = SCSS + `
  @page{size:A4 portrait;margin:0}
  html,body{margin:0;padding:0}
  .sheet{min-height:0;display:block;padding:0}
  table.pg{width:100%;border-collapse:collapse}
  table.pg>thead>tr>td,table.pg>tfoot>tr>td{height:12mm;padding:0}
  table.pg>tbody>tr>td{padding:0 15mm}
  .olt{text-align:center;margin:6mm 0 2mm;font-size:25px;font-weight:700;color:#2f7d1c;letter-spacing:.5px}
  .old{text-align:right;font-weight:700;font-size:12px;margin-bottom:3mm}
  .olb{font-family:'Times New Roman',Times,serif;font-size:12.6px;line-height:1.45;color:#111}
  .olb p{margin:0 0 2.6mm}
  .olb h3{font-size:14.5px;margin:4.5mm 0 1.6mm;color:#111;page-break-after:avoid;break-after:avoid}
  .olb ul{margin:0 0 2.6mm;padding-left:6.5mm;font-family:'Figtree',Arial,sans-serif;font-size:11.6px;line-height:1.45}
  .olb li{margin-bottom:1mm;page-break-inside:avoid;break-inside:avoid}
  /* Allow long content sections to flow across pages instead of
     moving the entire section and leaving a large blank area. */
  .sec{page-break-inside:auto;break-inside:auto}
  .sec h3{page-break-after:avoid;break-after:avoid}
  .end{page-break-inside:auto;break-inside:auto;margin-top:3mm}
  .end>.two{page-break-inside:avoid;break-inside:avoid}
  .two{display:flex;gap:10mm}.two>div{flex:1}
  .olb .ln0{display:inline-block;min-width:48mm;border-bottom:1px solid #111}
  .olb .fl div{margin:1.4mm 0}
  .olbot{display:flex;justify-content:space-between;align-items:flex-end;gap:6mm;margin-top:6mm;font-family:'Figtree',Arial,sans-serif;break-inside:avoid;page-break-inside:avoid}
  .olbot .b{width:56mm;flex:none}
  .olbot .sig{height:25mm;display:flex;align-items:flex-end}
  .olbot .sig img{height:17mm;width:auto;max-width:100%;display:block}
  .olbot .cap{padding-top:1.5mm;font-size:12px;font-weight:700;line-height:1.35}
  .olbot .cap small{display:block;color:#6b7a72;font-size:10.5px;font-weight:400;margin-top:.8mm}
  .olbot .ceo .sig{overflow:visible}
  .olbot .ceo img{height:24mm;max-width:none;margin-left:7mm;transform:rotate(${CEO_TILT}deg);transform-origin:center bottom}
  .olbot .stp{width:34mm;flex:none;text-align:center}
  .olbot .stp img{width:31mm;height:31mm;display:block;margin:0 auto}
  .olf{margin-top:6mm;border-top:2px solid #10241d;padding-top:2mm;text-align:center;font-size:10.5px;color:#2b3b34}
`;

const bullets = v => {
  const rows = String(v || '').split('\n').map(x => x.replace(/^\s*[•\-*]\s*/, '').trim()).filter(Boolean);
  return rows.length ? `<ul>${rows.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
};
const dmy = v => (v ? new Date(String(v).slice(0, 10) + 'T00:00:00').toLocaleDateString('en-GB') : '');

export const printOfferLetter = r => {
  const b = brand();
  const cmp = b.name.toUpperCase().replace('PVT LTD', 'PVT. LTD.');
  const short = b.short;
  const des = esc(r.designation || '—');
  const first = String(r.candidate || 'Candidate').trim().split(/\s+/)[0];
  const sal = Number(r.salary) || 0;
  const yearly = r.salary_type === 'Per year';
  const hrS = findHrSig(r.hr_name);
  const hrName = hrS.name;
  const hrImg = hrS.img;
  const blank = '<span class="ln0"></span>';
  const body = `
    ${topHtml(b, 's')}
    <div class="olt">Offer Letter</div>
    <div class="old">Date: ${esc(dmy(r.issue_date) || dmy(new Date().toISOString()))}</div>
    <div class="olb">
      <p>To,<br><b>${esc(r.candidate || '—')},</b>${r.address ? `<br>${nl(r.address)}` : ''}</p>
      <p><b>Dear ${esc(first)},</b></p>
      <p>We are pleased to offer you the position of <b>${des}</b> at <b>${esc(cmp)}</b>. We are confident that your skills, knowledge, project experience, and enthusiasm will contribute positively to our organization.</p>
      <p>Your employment with the company will commence from <b>${esc(dmy(r.joining_date) || '—')}</b>.</p>
      ${r.duration ? `<div class="sec"><h3>Employment Duration</h3><p>${nl(r.duration)}</p></div>` : ''}
      ${r.responsibilities ? `<div><h3>${des} – Roles &amp; Responsibilities</h3>${bullets(r.responsibilities)}</div>` : ''}
      ${r.technologies ? `<div class="sec"><h3>${esc(r.exposure_title || 'Technology & Project Exposure')}</h3>${bullets(r.technologies)}</div>` : ''}
      ${sal ? `<div class="sec"><h3>Salary / Compensation</h3><p>You will receive ${yearly ? 'an annual' : 'a monthly'} salary of <b>₹ ${sal.toLocaleString('en-IN')} /-</b> for your services as <b>${des}</b> at ${short}. The salary will be paid on a ${yearly ? 'yearly' : 'monthly'} basis, subject to applicable company policies, attendance, and satisfactory performance.</p></div>` : ''}
      ${r.increment ? `<div class="sec"><h3>Incentive &amp; Salary Increment Structure</h3>${bullets(r.increment)}</div>` : ''}
      ${r.terms ? `<div><h3>General Terms &amp; Conditions</h3>${bullets(r.terms)}</div>` : ''}
      <div class="end">
        <p>We are delighted to welcome you to <b>${esc(cmp)}</b> and look forward to your valuable contribution to our organization. We wish you a successful and rewarding career with us.</p>
        <div class="two" style="margin-top:4mm">
          <div class="fl"><p><b>For ${short}</b><br><b>Authorized Signatory</b></p>
            <div>Name: ${b.signName ? esc(b.signName) : blank}</div><div>Designation: ${b.signTitle ? esc(b.signTitle) : blank}</div><div>Date: ${esc(dmy(r.issue_date)) || blank}</div></div>
          <div class="fl"><p><b>Candidate Acceptance</b><br>I, <b>${esc(r.candidate || '__________')}</b>, accept the above offer and agree to the terms and conditions mentioned in this letter.</p>
            <div><b>Signature:</b> ${blank}</div><div><b>Date:</b> ${blank}</div></div>
        </div>
        <p style="margin:5mm 0 0"><b>Warm Regards,</b></p>
        <div class="olbot">
          <div class="b ceo"><div class="sig">${b.sign ? `<img src="${b.sign}" alt="Signature" style="transform:rotate(${b.signTilt}deg);transform-origin:center bottom">` : ''}</div><div class="cap">${esc(b.signName || 'Authorised signatory')}<small>${esc(b.signTitle ? b.signTitle + ', ' : '')}${esc(short)}</small></div></div>
          <div class="b"><div class="sig">${hrImg ? `<img src="${hrImg}" alt="HR signature">` : '&nbsp;'}</div><div class="cap">${esc(hrName || 'HR')}<small>HR &ndash; Human Resources, ${short}</small></div></div>
          ${b.stamp ? `<div class="stp"><img src="${b.stamp}" alt="Company stamp"></div>` : ''}
        </div>
        <div class="olf"><b>${esc(b.name)}</b>${[b.email, b.website].filter(Boolean).map(x => ` &nbsp;|&nbsp; ${esc(x)}`).join('')}</div>
      </div>
    </div>`;
  const html = `<div class="sheet"><table class="pg"><thead><tr><td></td></tr></thead><tfoot><tr><td></td></tr></tfoot><tbody><tr><td>${body}</td></tr></tbody></table></div>`;
  printA4(html, `Offer letter - ${r.candidate || ''}`.trim(), styleFor(OCSS, b));
};