import { brand } from '../../company';
import { barcode } from './HmsExtras';

const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = v => '₹' + (Number(v) || 0).toLocaleString('en-IN');
const TITLES = { patients: 'Patient registration slip', appointments: 'Appointment / token slip', opdreg: 'OPD registration slip', opd: 'OPD consultation slip',
  prescriptions: 'Medical prescription', admissions: 'IPD admission / discharge slip', certificates: 'Medical certificate', lab: 'Laboratory report', radiology: 'Radiology report', bills: 'Bill / receipt' };

// Dawai ki slip: subah / dopahar / shaam / raat alag column, teen bhasha
const LANG = {
  en: ['Medicine', 'Morning', 'Afternoon', 'Evening', 'Night', 'Food', 'Days', 'Total', 'Instructions', 'After food', 'Before food'],
  hi: ['दवा', 'सुबह', 'दोपहर', 'शाम', 'रात', 'खाना', 'दिन', 'कुल', 'निर्देश', 'खाने के बाद', 'खाने से पहले'],
  mr: ['औषध', 'सकाळी', 'दुपारी', 'संध्याकाळी', 'रात्री', 'जेवण', 'दिवस', 'एकूण', 'सूचना', 'जेवणानंतर', 'जेवणापूर्वी'],
};
const medTable = (text, lang = 'en') => {
  const t = LANG[lang];
  const rows = String(text).split('\n').filter(Boolean).map((line, i) => {
    const [name = '', dose = '', times = '', days = '', food = '', note = ''] = line.split('|').map(x => x.trim());
    const on = LANG.en.slice(1, 5).map(x => times.toLowerCase().includes(x.toLowerCase()));
    const n = parseFloat(dose), d = parseInt(days, 10), count = on.filter(Boolean).length;
    const total = /^\d+(\.\d+)?\s*[a-z]*$/i.test(dose) && count && d ? `${n * count * d} ${dose.replace(/^[\d.\s]+/, '')}` : '-';
    const meal = food === 'Before food' ? t[10] : food === 'After food' ? t[9] : food || '-';
    return `<tr><td>${i + 1}</td><td><b>${esc(name)}</b></td>${on.map(x => `<td class="c">${x ? esc(dose || '✓') : '-'}</td>`).join('')}<td>${esc(meal)}</td><td class="c">${d || '-'}</td><td class="c">${esc(total)}</td><td>${esc(note || '-')}</td></tr>`;
  }).join('');
  return `<h4>Rx</h4><table class="grid rx"><tr><th>#</th>${t.slice(0, 9).map(x => `<th>${x}</th>`).join('')}</tr>${rows}</table>`;
};

const billTable = r => {
  const due = (Number(r.Amount) || 0) - (Number(r.Discount) || 0) - (Number(r.Paid) || 0);
  return `<table class="grid"><tr><th>Particulars</th><th class="r">Amount</th></tr><tr><td class="pre">${esc(r.Particulars || 'Hospital charges')}</td><td class="r">${money(r.Amount)}</td></tr>
    ${[['Discount', money(r.Discount)], ['Paid', money(r.Paid)], ['Balance due', money(due)]].map(([l, v]) => `<tr><td class="r">${l}</td><td class="r"><b>${v}</b></td></tr>`).join('')}</table>
    <p>Payment mode: <b>${esc(r.Mode || '-')}</b></p>`;
};

// mod = module key, m = module (title, fields), r = record, p = patient ki jaankari
export default function printSlip({ mod, title, fields, r, p = {}, sign, crm, preview }) {
  const w = window.open('', '_blank');
  if (!w) return false;
  const b = brand();
  const name = p.name || String(r.patient || r.Name || '').replace(/\s*\(UH\d+\)/, '');
  const uhid = p.uhid || (String(r.patient || '').match(/UH\d+/) || [r.UHID || ''])[0];
  const info = [['Patient', name], ['UHID', uhid], ['Age / Gender', [p.age || r.Age, p.gender || r.Gender].filter(Boolean).join(' / ')], ['Phone', p.phone || r.Phone],
    ['Blood group', p.blood || r['Blood group']], ['Doctor', r.Doctor], ['Date', r.Date || r['Admit date'] || new Date().toLocaleDateString('en-CA')]].filter(x => x[1]);
  const skip = ['Date', 'Doctor', 'Name', 'Age', 'Gender', 'Phone', 'Blood group', ...(mod === 'prescriptions' ? ['Medicines and dosage', 'Amount'] : []), ...(mod === 'bills' ? ['Particulars', 'Amount', 'Discount', 'Paid', 'Mode'] : [])];
  const details = [...fields.filter(f => !skip.includes(f.label)).map(f => [f.label, r[f.label]]), ['Status', r.status]].filter(x => x[1]);
  w.document.write(`<!doctype html><title>${esc(TITLES[mod] || title)}</title><style>
    @page{size:A4;margin:12mm}*{box-sizing:border-box}body{font:13px/1.45 Arial,sans-serif;color:#14212b;margin:0;padding:16px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    header{display:flex;gap:14px;align-items:center;border-bottom:3px solid #0b6b50;padding-bottom:10px}header img{height:64px}h1{margin:0;font-size:22px;color:#0b6b50}header small{display:block;color:#56636d}
    h2{text-align:center;font-size:14px;text-transform:uppercase;letter-spacing:1px;background:#e8f5f0;padding:6px;margin:12px 0}h4{margin:14px 0 6px;font-size:18px;color:#0b6b50}
    .info{display:grid;grid-template-columns:1fr 1fr;gap:4px 24px;border:1px solid #cfdcd6;border-radius:6px;padding:10px 12px}.info span,th{color:#56636d}
    table{width:100%;border-collapse:collapse;margin-top:10px}th,td{text-align:left;padding:7px 8px;border-bottom:1px solid #dde5e1;vertical-align:top}.grid th,.grid td{border:1px solid #cfdcd6}.grid th{background:#f3f8f6}
    .pre,td{white-space:pre-wrap}.r{text-align:right}.foot{display:flex;justify-content:space-between;align-items:flex-end;margin-top:48px}.foot img{height:56px}
    .rx{font-size:12px}.rx th,.rx td{padding:5px}.c{text-align:center}.bar{display:flex;gap:8px;justify-content:flex-end;margin-bottom:10px}.bar>*{padding:8px 12px;font:inherit}@media print{.bar{display:none}}
    footer{margin-top:18px;border-top:1px solid #cfdcd6;padding-top:6px;font-size:11px;color:#77838c;text-align:center}</style>
    ${mod === 'prescriptions' ? '<div class="bar"><select id="lang" aria-label="Language"><option value="en">English</option><option value="hi">हिन्दी</option><option value="mr">मराठी</option></select><select id="size" aria-label="Paper size"><option>A4</option><option>A5</option></select><button id="go">Print / Save PDF</button></div>' : ''}
    <header>${b.logo ? `<img src="${b.logo}" alt="">` : ''}<div><h1>${esc((crm && crm.name) || b.name || 'Hospital')}</h1><small>${esc(b.address)}</small>
    <small>${esc([b.phone, b.email, b.website].filter(Boolean).join(' · '))}</small>${b.gst ? `<small>GSTIN: ${esc(b.gst)}</small>` : ''}</div></header>
    <h2>${esc(TITLES[mod] || title)}${r.id ? ` · No. ${String(r.id).padStart(5, '0')}` : ''}</h2>
    <div class="info">${info.map(([l, v]) => `<div><span>${l}:</span> <b>${esc(v)}</b></div>`).join('')}</div>
    ${mod === 'prescriptions' ? `<div id="rx">${medTable(r['Medicines and dosage'] || '')}</div>` : ''}${mod === 'bills' ? billTable(r) : ''}
    ${details.length ? `<table>${details.map(([l, v]) => `<tr><th width="28%">${esc(l)}</th><td>${esc(v)}</td></tr>`).join('')}</table>` : ''}
    <div class="foot"><div>${uhid ? barcode(uhid) : ''}</div><div class="r">${sign ? `<img src="${sign}" alt="">` : '<br><br>'}<br><b>${esc(r.Doctor || 'Authorised signatory')}</b><br>Signature</div></div>
    <footer>Printed on ${esc(new Date().toLocaleString('en-IN'))}</footer>`);
  w.document.close();
  if (mod === 'prescriptions') {
    const el = id => w.document.getElementById(id);
    const page = w.document.head.appendChild(w.document.createElement('style'));
    el('lang').onchange = e => { el('rx').innerHTML = medTable(r['Medicines and dosage'] || '', e.target.value); };
    el('size').onchange = e => { page.textContent = e.target.value === 'A5' ? '@page{size:A5;margin:7mm}body{font-size:10px}.rx{font-size:9px}h1{font-size:16px}' : ''; };
    el('go').onclick = () => w.print();
  } else if (!preview) setTimeout(() => w.print(), 400); // images load hone do
  return true;
}
