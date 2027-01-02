import { brand } from '../../company';

const esc = (s) =>
  String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const money = (v) => '₹' + (Number(v) || 0).toLocaleString('en-IN');
const TITLES = {
  patients: 'Patient registration slip',
  appointments: 'Appointment / token slip',
  opdreg: 'OPD registration slip',
  opd: 'OPD consultation slip',
  prescriptions: 'Medical prescription',
  admissions: 'IPD admission / discharge slip',
  certificates: 'Medical certificate',
  lab: 'Laboratory report',
  radiology: 'Radiology report',
  bills: 'Bill / receipt',
};

const LANG = {
  en: [
    'Medicine',
    'Morning',
    'Afternoon',
    'Evening',
    'Night',
    'Food',
    'Days',
    'Total',
    'Instructions',
    'After food',
    'Before food',
  ],
  hi: ['दवा', 'सुबह', 'दोपहर', 'शाम', 'रात', 'खाना', 'दिन', 'कुल', 'निर्देश', 'खाने के बाद', 'खाने से पहले'],
  mr: ['औषध', 'सकाळी', 'दुपारी', 'संध्याकाळी', 'रात्री', 'जेवण', 'दिवस', 'एकूण', 'सूचना', 'जेवणानंतर', 'जेवणापूर्वी'],
};
const dateText = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value + 'T00:00:00');
  return isNaN(date) ? value : date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

// Automatic bills store each service as "module #id · ₹amount".
// For free text or a mismatch, keep the original description and show one total.
function receiptLines(r) {
  const text = String(r.Particulars || '').trim() || 'Hospital charges';
  const parts = text.split(/\r?\n/).filter((x) => x.trim());
  const items = parts.map((x) => x.match(/^(.+?)\s*·\s*₹([0-9]+(?:\.[0-9]{1,2})?)\s*$/));
  const itemised =
    items.every(Boolean) &&
    items.reduce((sum, item) => sum + Math.round(+item[2] * 100), 0) === Math.round(+r.Amount * 100);
  return parts.map((line, i) => {
    const description = itemised ? items[i][1] : line;
    const price = itemised ? money(items[i][2]) : parts.length === 1 ? money(r.Amount) : '';
    return `<tr><td>${i + 1}.</td><td>${esc(description)}</td><td>${price}</td></tr>`;
  });
}
function receiptTotals(r, sign) {
  const cents = (v) => Math.round((Number(v) || 0) * 100);
  const due = cents(r.Amount) - cents(r.Discount) - cents(r.Paid);
  const line = (label, value, cls = '') => `<div class="${cls}"><dt>${label}</dt><dd>${esc(value)}</dd></div>`;
  return `<section class="invoice"><dl>
    ${line('Payment mode', r.Mode || '—')}${line('Status', r.status || '—')}
  </dl><dl>
    ${line('Subtotal', money(r.Amount))}${line('Discount', money(r.Discount))}
    ${line('Paid', money(r.Paid))}${+r.Refund > 0 ? line('Refunded', money(r.Refund)) : ''}
    ${line('Balance due', money(due / 100), 'balance')}</dl>
    <div class="signature">${sign ? `<img src="${esc(sign)}" alt="Signature">` : ''}<b>Authorised signatory</b></div></section>`;
}

function letterhead(w, b, crm, r, info, details, sign, uhid, preview, bill) {
  const title = bill ? 'Bill / Receipt' : 'Prescription';
  const receiptNo = r.id ? 'No. ' + String(r.id).padStart(5, '0') : '';

  const data = Object.fromEntries(info);
  const doctor = String(r.Doctor || '').replace(/ #\d+$/, '');
  const summary = bill ? [] : details.filter(([k]) => !['Advice', 'Follow-up date', 'Status'].includes(k));
  const text = String(r['Medicines and dosage'] || '')
    .split('\n')
    .filter((s) => s.trim());
  const doc = w.document;
  const hospital = crm?.name || b.name || 'Hospital';
  const templates = [
    ['modern', 'Emerald Wave', '#075c2b', '#55ab36'],
    ['blue', 'Sapphire Edge', '#103c79', '#25a5d4'],
    ['classic', 'Burgundy Heritage', '#742540', '#bd9149'],
    ['compact', 'Teal Ribbon', '#075662', '#1ab5a4'],
    ['mono', 'Monochrome', '#171717', '#656565'],
  ];
  const icon = (path) =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
  const contacts = [
    ['M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13M15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0', b.address],
    ['M3 3h5l2 6-3 2q2 4 6 6l2-3 6 2v5C11 22 2 13 3 3Z', b.phone],
    ['M2 5h20v14H2ZM2 6l10 7L22 6', b.email],
    ['M2 12h20M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 2q-9 10 0 20 9-10 0-20', b.website],
  ]
    .filter((x) => x[1])
    .map(([path, v]) => `<div>${icon(path)}${esc(v)}</div>`)
    .join('');
  const mark = b.logo
    ? `<img src="${esc(b.logo)}" alt="">`
    : `<svg class="logo" viewBox="0 0 80 80"><path fill="currentColor" d="M30 3h20q4 0 4 4v19h19q4 0 4 4v20q0 4-4 4H54v19q0 4-4 4H30q-4 0-4-4V54H7q-4 0-4-4V30q0-4 4-4h19V7q0-4 4-4"/><path fill="none" stroke="white" stroke-width="3" d="M3 41h22l5-8 6 15 8-28 6 37 5-16h22"/></svg>`;
  const pair = (k, v) => (v ? `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>` : '');
  const header = (
    more,
  ) => `<header><div class="brand">${mark}<div><h1>${esc(hospital)}</h1><div class="tag">${esc(b.tagline || '')}</div></div></div>
    ${contacts ? `<aside>${contacts}</aside>` : ''}</header>
    <div class="title"><i>${bill ? '₹' : '℞'}</i><h2>${title} ${more ? '<em>(Continued)</em>' : ''}</h2><small>${bill ? esc(receiptNo) : preview ? 'DRAFT' : r.id ? '#' + esc(r.id) : ''}</small></div>
    <div class="patient">${pair('Patient name', data.Patient)}${pair('Age / Gender', data['Age / Gender'])}
    ${pair('Patient ID', uhid)}${pair(r.Time ? 'Date & time' : 'Date', [dateText(data.Date), r.Time].filter(Boolean).join(', '))}
    ${pair('Doctor', doctor)}${pair('Department', r.Department)}${pair('Blood group', data['Blood group'])}${pair('Phone', data.Phone)}</div>`;
  const calendar = icon('M3 5h18v16H3ZM3 10h18M8 3v4m8-4v4M8 15h2m4 0h2');
  const clipboard = icon('M8 4H4v17h16V4h-4M8 2h8v5H8ZM8 12h8m-8 4h6');
  const advice = r.Advice ? `<h3>${clipboard} Advice / Instructions</h3><div class="pre">${esc(r.Advice)}</div>` : '';
  const follow = r['Follow-up date']
    ? `<h3>${calendar} Follow-up</h3><strong>${esc(dateText(r['Follow-up date']))}</strong>`
    : '';
  const end = bill
    ? receiptTotals(r, sign)
    : `<section class="end"><div>${advice}<div class="note">For the named patient only. Please contact your doctor if any instruction is unclear.</div>
    </div><div>${follow}<div class="signature">${sign ? `<img src="${esc(sign)}" alt="Signature">` : ''}<b>${esc(doctor || 'Doctor’s signature')}</b>${esc([r.Qualification, r['Registration no']].filter(Boolean).join(' · '))}</div></div></section>`;
  doc.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title}</title><style id="paper">@page{size:A4;margin:0}</style><style>
  *{box-sizing:border-box}body{margin:0;background:#e3e9ef;font:14px/1.32 Arial,"Noto Sans Devanagari",sans-serif;color:#171e23;print-color-adjust:exact;-webkit-print-color-adjust:exact}
  nav{position:sticky;top:0;z-index:5;display:flex;gap:10px;align-items:center;justify-content:center;background:#10293e;color:white;padding:14px;flex-wrap:wrap}
  select,button{font:inherit;background:white;border:none;border-radius:7px;padding:10px;color:#15344a;cursor:pointer}button{background:#097858;color:white;font-weight:bold}
  article{background:white;position:relative;width:210mm;height:296mm;padding:9mm 10mm 18mm;overflow-wrap:anywhere}
  .a5 article{width:148mm;height:209mm;font-size:11px;padding:6mm 7mm 13mm}
  header,.brand,.title,.patient>div,aside div,h3,footer{display:flex;align-items:center}
  header{gap:1em;justify-content:space-between;border-bottom:3px solid var(--ink);padding-bottom:.8em;color:var(--ink)}
  .brand{gap:.9em;flex:1;min-width:0}.brand>div{border-left:2px solid;padding-left:.9em;min-width:0}
  .brand img,.logo{width:5.5em;height:5.5em;object-fit:contain;flex:none}h1{font-size:2.25em;line-height:1.04;letter-spacing:-.03em;margin:0}
  .tag{font-size:1.12em;font-weight:bold;margin-top:.25em;color:#172327}
  aside{max-width:43%;font-size:.89em;border-left:1px solid var(--edge);padding-left:1em;color:#151d22}
  aside div,h3{gap:.6em;margin:.12em 0}aside svg,h3 svg{width:1.25em;height:1.25em;color:var(--ink);flex:none}
  .title{position:relative;justify-content:space-between;margin:.55em 0;color:var(--ink)}
  i{font:bold 3em/1 Georgia,serif}h2{margin:0;font-size:1.95em;position:relative;text-align:center;padding:.05em 1.4em;isolation:isolate}
  em{font-size:.5em}.title small{min-width:4em;text-align:right;font-weight:bold}
  .patient{display:grid;grid-template-columns:1.15fr 1fr;gap:.5em 2em;padding:.4em .45em .85em;border-bottom:1px solid #bcc7c4}
  .patient>div{align-items:baseline;gap:.65em}.patient span{width:7.6em;flex:none}.patient span:after{content:":";float:right}
  .summary,h3,.note{border-radius:.55em;padding:.54em .8em}
  .summary{margin-top:1em;border:1px solid #c6d0ce}h3,.note{border-top:1px solid var(--edge);border-radius:0}.summary>div{display:flex;gap:1em;white-space:pre-wrap}.summary span{font-weight:bold;color:var(--ink);width:10em;flex:none}.summary b{font-weight:normal}.summary div+div{margin-top:.35em}
  table{width:100%;table-layout:fixed;border-collapse:separate;border-spacing:0;font-size:.98em;margin-top:1.15em}
  th,td{padding:.45em .55em;border-right:1px solid #9cafa7;border-bottom:1px solid #aabbaF;text-align:center}
  th{color:var(--ink);border-top:1.5px solid var(--ink);border-bottom:1.5px solid var(--ink);padding-block:.66em}
  td:first-child{border-left:1px solid #9cafa7}th:first-child{border-left:1px solid #9cafa7;width:7%;border-radius:9px 0 0}th:nth-child(2),td:nth-child(2){width:34%;text-align:left;font-weight:bold;padding-left:1em}
  th:nth-child(3){width:15%}th:last-child{width:15%;border-radius:0 9px 0 0}td:nth-child(4){text-align:left}
  tbody tr:last-child td:first-child{border-bottom-left-radius:8px}tbody tr:last-child td:last-child{border-bottom-right-radius:8px}
  .more td{padding-block:.28em}.more .patient{row-gap:.22em}.more .title{margin:.2em 0}
  .end{display:grid;grid-template-columns:1.18fr 1fr;margin-top:1.3em;gap:1.25em}.end>div+div{border-left:1px solid var(--ink);padding-left:1.25em}
  h3{font-size:1.05em;color:var(--ink);margin:0 0 .6em}.pre{white-space:pre-wrap;padding:0 .6em}.note{margin-top:.9em;font-size:.86em}
  .end svg[viewBox$=" 40"]{max-width:100%;height:28px}.signature{text-align:center;font-size:.85em}.signature img{height:4.7em;max-width:100%;object-fit:contain}
  .signature b{display:block;border-top:1.5px solid var(--ink);font-size:1.35em;color:var(--ink);margin:0 auto;width:90%;padding-top:.25em}.signature b:first-child{margin-top:4.7em}
  footer{position:absolute;bottom:0;left:0;width:100%;height:4.4em;justify-content:flex-end;padding:0 2.8em;color:var(--ink)}
  footer svg{position:absolute;inset:0;width:100%;height:100%}
  footer b{position:relative;background:white;border:1px solid var(--edge);border-radius:2em;padding:.25em 1.25em;font-size:.92em}
  footer em{position:absolute;right:3em;bottom:3.85em;font-size:.95em;font-weight:bold}
  .classic header{flex-direction:column;gap:.55em;border-bottom:4px double}.classic .brand{text-align:center;flex:none}.classic h1,.classic h2{font-family:Georgia,serif}
  .classic aside{display:flex;max-width:100%;border:none;flex-wrap:wrap;justify-content:center;gap:0 1.2em;font-size:.78em}
  
  .blue header{border-left:.55em solid;border-bottom:0;padding:1em}
  .blue .patient{border-left:3px solid var(--edge);padding-left:1em}
  .compact header{padding-bottom:.4em}.compact .brand img,.compact .logo{width:4em;height:4em}
  .compact .title{justify-content:flex-start;gap:1em;font-size:.8em}.compact td{padding-block:.22em}.compact .patient{row-gap:.2em}
  .mono footer svg{display:none}.mono footer{border-top:1px solid;height:3em;bottom:1em}.mono th{color:#111;background:white;border:1px solid #555}.mono .brand img{filter:grayscale(1)}
  main:not(.a5):not(.compact) article:not(.more) td{padding-block:.58em}
  main:not(.a5):not(.compact) article:not(.more) .patient{row-gap:.72em}
  main:not(.a5) .brand h1{font-size:2.5em}
  .tag{white-space:pre-line}
  footer em{bottom:4.5em}
  .end>div{min-width:0}
  .receipt th:nth-child(2),.receipt td:nth-child(2){width:65%;white-space:pre-wrap}
  .receipt th:last-child,.receipt td:last-child{width:28%;text-align:right;padding-right:1em;font-variant-numeric:tabular-nums}
  .invoice{display:grid;grid-template-columns:1fr 1fr;gap:2em;margin-top:1.6em}
  .invoice dl{margin:0}.invoice dl div{display:flex;justify-content:space-between;gap:1em;padding:.45em 0;border-bottom:1px solid #d7dfde}
  .invoice dd{margin:0;font-weight:bold;text-align:right;font-variant-numeric:tabular-nums}
  .invoice .balance{color:var(--ink);font-weight:bold;font-size:1.15em;border-top:1.5px solid var(--ink)}
  .invoice .signature{grid-column:2}
  .invoice .signature b:first-child{margin-top:3.5em}
  @media screen{main{width:max-content;margin:auto;padding:16px}article{box-shadow:0 8px 26px #14243626;margin-bottom:20px}}
  @media print{nav{display:none}body{background:white}article:not(:last-child){break-after:page}}
  </style></head><body><nav><b>${bill ? 'Receipt' : 'Prescription'} template</b><select id="layout" aria-label="Template">${templates.map(([k, label]) => `<option value="${k}">${label}</option>`).join('')}</select>
  <select ${bill ? 'hidden' : ''} id="lang" aria-label="Medicine language"><option value="en">English</option><option value="hi">हिन्दी</option><option value="mr">मराठी</option></select>
  <select id="size" aria-label="Paper"><option>A4</option><option>A5</option></select><button id="go">Print / Save PDF</button><span id="notice" role="status"></span></nav><main></main></body></html>`);
  doc.close();
  const el = (id) => doc.getElementById(id);
  const root = doc.querySelector('main');
  const key = 'amplemind.hospital.prescription.layout.v1';
  try {
    const last = w.localStorage.getItem(key);
    if (templates.some(([id]) => id === last)) el('layout').value = last;
  } catch {
    /* Storage optional */
  }
  function render() {
    const [theme, , ink, edge] = templates.find(([id]) => id === el('layout').value);
    const small = el('size').value === 'A5';
    const lang = el('lang').value;
    const t = LANG[lang];
    const headings = {
      en: ['Medicine / Composition', 'Dosage', 'Frequency', 'Duration'],
      hi: ['दवा / संरचना', 'खुराक', 'आवृत्ति', 'अवधि'],
      mr: ['औषध / घटक', 'मात्रा', 'वारंवारता', 'कालावधी'],
    }[lang];
    const table = bill
      ? '<table class="receipt"><thead><tr><th>Sr.</th><th>Particulars</th><th>Amount</th></tr></thead><tbody></tbody></table>'
      : `<table id="rx" lang="${lang}"><thead><tr><th>Sr.</th>${headings.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody></tbody></table>`;
    const wave = theme === 'modern' || theme === 'compact';
    const bottom = `<svg viewBox="0 0 800 60" preserveAspectRatio="none" fill="none">
      <path stroke="${edge}" stroke-width="1.5" d="${wave ? 'M38 22 Q160 1 315 23 T760 17' : 'M38 15 L440 32 L760 15'}"/>
      <path stroke="${ink}" stroke-width="2" d="${wave ? 'M38 29 Q160 8 315 30 T760 24' : 'M38 22 L440 39 L760 22'}"/></svg>`;
    el('paper').textContent = '@page{size:' + (small ? 'A5' : 'A4') + ';margin:0}';
    root.className = theme + (small ? ' a5' : '');
    root.style.cssText = `--ink:${ink};--edge:${edge}`;
    root.innerHTML = '';
    let page,
      body,
      rows,
      invalid = false;
    function next() {
      const more = !!page;
      page = doc.createElement('article');
      if (more) page.className = 'more';
      page.innerHTML = '<div class="content">' + header(more) + '</div><footer>' + bottom + '</footer>';
      root.appendChild(page);
      body = page.querySelector('.content');
      rows = null;
    }
    const fits = (final = false) =>
      body.offsetHeight <
      page.clientHeight -
        parseFloat(w.getComputedStyle(page).paddingTop) -
        parseFloat(w.getComputedStyle(page).paddingBottom) -
        (final ? 1 : 38);
    const put = (html, final = false) => {
      body.insertAdjacentHTML('beforeend', html);
      if (!fits(final)) {
        const block = body.lastElementChild;
        block.remove();
        next();
        body.appendChild(block);
        if (!fits(final)) invalid = true;
      }
    };
    next();
    if (summary.length) put(`<div class="summary">${summary.map(([k, v]) => pair(k, v)).join('')}</div>`);
    function addRow(html) {
      if (!rows) {
        body.insertAdjacentHTML('beforeend', table);
        rows = body.querySelector('tbody');
        if (root.children.length > 1) rows.parentElement.removeAttribute('id');
      }
      rows.insertAdjacentHTML('beforeend', html);
    }
    const lines = bill ? receiptLines(r) : text;
    lines.forEach((line, i) => {
      const [name, dose = '', timing = '', days = '', food = '', ...notes] = line.split('|').map((s) => s.trim());
      const times = timing
        .split(',')
        .map((part) => {
          const index = LANG.en.slice(1, 5).findIndex((label) => label.toLowerCase() === part.trim().toLowerCase());
          return index < 0 ? part.trim() : t[index + 1];
        })
        .join(', ');
      const meal = food === 'After food' ? t[9] : food === 'Before food' ? t[10] : food;
      const note = notes.join(' | ');
      const html = bill
        ? line
        : `<tr><td>${i + 1}.</td><td>${esc(name)}${note ? `<div style="font-weight:normal">${esc(note)}</div>` : ''}</td><td>${esc(dose || '—')}</td><td>${esc([times, meal].filter(Boolean).join(' · ') || '—')}</td><td>${esc(days.replace(/ days?$/i, ' ' + t[6]) || '—')}</td></tr>`;
      if (rows && rows.children.length >= (page.className === 'more' ? 16 : 14)) next();
      addRow(html);
      if (!fits()) {
        rows.lastElementChild.remove();
        if (!rows.children.length) rows.parentElement.remove();
        next();
        addRow(html);
        if (!fits()) invalid = true;
      }
    });
    put(end, true);
    const count = root.children.length;
    Array.from(root.children).forEach((sheet, i) => {
      sheet
        .querySelector('footer')
        .insertAdjacentHTML(
          'beforeend',
          `${i + 1 < count ? `<em>Continued on page ${i + 2} →</em>` : ''}<b>Page ${i + 1} of ${count}</b>`,
        );
    });
    el('notice').textContent = invalid
      ? 'Text too long for this page. Use A4 or shorten the entry.'
      : count + ' page' + (count === 1 ? '' : 's');
    el('go').disabled = invalid;
    if (invalid)
      root.querySelectorAll('article').forEach((sheet) => {
        sheet.style.minHeight = sheet.clientHeight + 'px';
        sheet.style.height = 'auto';
      });
  }
  el('layout').onchange = () => {
    try {
      w.localStorage.setItem(key, el('layout').value);
    } catch {
      /* No preference saved */
    }
    render();
  };
  el('lang').onchange = el('size').onchange = render;
  el('go').onclick = async () => {
    await Promise.all(Array.from(doc.images, (img) => img.decode().catch(() => {})));
    if (!w.closed && !el('go').disabled) w.print();
  };
  render();
  doc.fonts?.ready.then(() => {
    if (!w.closed) render();
  });
  return true;
}

export default function printSlip({ mod, title, fields, r, p = {}, sign, crm, preview }) {
  const w = window.open('', '_blank');
  if (!w) return false;
  const b = brand();
  const name = p.name || String(r.patient || r.Name || '').replace(/\s*\(UH\d+\)/, '');
  const uhid = p.uhid || (String(r.patient || '').match(/UH\d+/) || [r.UHID || ''])[0];
  const info = [
    ['Patient', name],
    ['UHID', uhid],
    ['Age / Gender', [p.age || r.Age, p.gender || r.Gender].filter(Boolean).join(' / ')],
    ['Phone', p.phone || r.Phone],
    ['Blood group', p.blood || r['Blood group']],
    ['Doctor', r.Doctor],
    ['Date', r.Date || r['Admit date'] || new Date().toLocaleDateString('en-CA')],
  ].filter((x) => x[1]);
  const skip = [
    'Date',
    'Doctor',
    'Name',
    'Age',
    'Gender',
    'Phone',
    'Blood group',
    ...(mod === 'prescriptions' ? ['Medicines and dosage', 'Amount'] : []),
    ...(mod === 'bills' ? ['Particulars', 'Amount', 'Discount', 'Paid', 'Mode'] : []),
  ];
  const details = [
    ...fields.filter((f) => !skip.includes(f.label)).map((f) => [f.label, r[f.label]]),
    ['Status', r.status],
  ].filter((x) => x[1]);
  if (mod === 'prescriptions' || mod === 'bills')
    return letterhead(w, b, crm, r, info, details, sign, uhid, preview, mod === 'bills');
  w.document.write(`<!doctype html><title>${esc(TITLES[mod] || title)}</title><style>
    @page{size:A4;margin:12mm}*{box-sizing:border-box}body{font:13px/1.45 Arial,sans-serif;color:#14212b;margin:0;padding:16px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    header{display:flex;gap:14px;align-items:center;border-bottom:3px solid #0b6b50;padding-bottom:10px}header img{height:64px}h1{margin:0;font-size:22px;color:#0b6b50}header small{display:block;color:#56636d}
    h2{text-align:center;font-size:14px;text-transform:uppercase;letter-spacing:1px;padding:6px;margin:12px 0}h4{margin:14px 0 6px;font-size:18px;color:#0b6b50}
    .info{display:grid;grid-template-columns:1fr 1fr;gap:4px 24px;border:1px solid #cfdcd6;border-radius:6px;padding:10px 12px}.info span,th{color:#56636d}
    table{width:100%;border-collapse:collapse;margin-top:10px}th,td{text-align:left;padding:7px 8px;border-bottom:1px solid #dde5e1;vertical-align:top}.grid th,.grid td{border:1px solid #cfdcd6}
    .pre,td{white-space:pre-wrap}.r{text-align:right}.foot{display:flex;justify-content:space-between;align-items:flex-end;margin-top:48px}.foot img{height:56px}
    .rx{font-size:12px}.rx th,.rx td{padding:5px}.c{text-align:center}.bar{display:flex;gap:8px;justify-content:flex-end;margin-bottom:10px}.bar>*{padding:8px 12px;font:inherit}@media print{.bar{display:none}}
    footer{margin-top:18px;border-top:1px solid #cfdcd6;padding-top:6px;font-size:11px;color:#77838c;text-align:center}</style>
    <header>${b.logo ? `<img src="${b.logo}" alt="">` : ''}<div><h1>${esc((crm && crm.name) || b.name || 'Hospital')}</h1><small>${esc(b.address)}</small>
    <small>${esc([b.phone, b.email, b.website].filter(Boolean).join(' · '))}</small>${b.gst ? `<small>GSTIN: ${esc(b.gst)}</small>` : ''}</div></header>
    <h2>${esc(TITLES[mod] || title)}${r.id ? ` · No. ${String(r.id).padStart(5, '0')}` : ''}</h2>
    <div class="info">${info.map(([l, v]) => `<div><span>${l}:</span> <b>${esc(v)}</b></div>`).join('')}</div>
    
    ${details.length ? `<table>${details.map(([l, v]) => `<tr><th width="28%">${esc(l)}</th><td>${esc(v)}</td></tr>`).join('')}</table>` : ''}
    <div class="foot"><div></div><div class="r">${sign ? `<img src="${sign}" alt="">` : '<br><br>'}<br><b>${esc(r.Doctor || 'Authorised signatory')}</b><br>Signature</div></div>
    <footer>Printed on ${esc(new Date().toLocaleString('en-IN'))}</footer>`);
  w.document.close();
  if (!preview) setTimeout(() => w.print(), 400); // images load hone do
  return true;
}
