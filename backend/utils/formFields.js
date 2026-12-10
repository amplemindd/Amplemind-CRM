// Form builder: fields ki list check / saaf karna (admin save) aur client ke jawab check karna (public submit).
// Ek field = { id, type, label, help, required, options[], map }
const wrap = require('./wrap');

const TYPES = ['section', 'text', 'textarea', 'phone', 'email', 'number', 'date', 'select', 'radio', 'checkbox', 'file'];
const CHOICE = ['select', 'radio', 'checkbox'];
const MAX_FIELDS = 40, MAX_FILES = 8, MAX_OPTIONS = 30;

// "Save answer to" - lead ke kaunse column me jawab jayega
const MAPS = {
  business: 'Business / company name', contact: 'Contact person name', phone: 'Phone number', whatsapp: 'WhatsApp number',
  email: 'Email', city: 'City', state: 'State', address: 'Address', designation: 'Designation', gst_no: 'GST number',
  website: 'Website / social link', business_type: 'Business type', product: 'Interested products', requirement: 'Requirement',
  budget: 'Budget', timeline: 'Timeline', best_time: 'Best time to call', referred_by: 'Referred by',
  stage: 'Stage', temperature: 'Temperature', lead_source: 'Lead source', value: 'Lead value', due: 'Amount due',
  followup_date: 'Next follow-up', renewal_date: 'Renewal date', notes: 'Notes',
  ...Object.fromEntries(Array.from({ length: 12 }, (_, i) => ['ex' + (i + 1), 'Extra field ' + (i + 1)])), // business ke hisaab se extra sawal
};
// Kis type ke field ko kahan map kar sakte hain
const OK_TYPES = {
  phone: ['phone', 'text'], whatsapp: ['phone', 'text'], email: ['email', 'text'],
  product: ['select', 'radio', 'checkbox', 'text', 'textarea'],
};
const mapAllowed = (map, type) => {
  if (!MAPS[map]) return false;
  if (['section', 'file'].includes(type)) return false;
  if (OK_TYPES[map]) return OK_TYPES[map].includes(type);
  return ['text', 'textarea', 'select', 'radio', 'checkbox', 'number', 'date', 'phone', 'email'].includes(type);
};

const clean = (v, max) => String(v === undefined || v === null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);

// Admin ne jo fields bheje unhe check karke saaf list banao
const sanitizeFields = raw => {
  if (!Array.isArray(raw) || !raw.length) throw wrap.err(400, 'Please add at least one question to the form');
  if (raw.length > MAX_FIELDS) throw wrap.err(400, `A form can have up to ${MAX_FIELDS} questions`);
  const ids = new Set(), used = new Set(), built = [];
  let files = 0, asks = 0;
  const out = raw.map((f, i) => {
    const type = TYPES.includes(f && f.type) ? f.type : 'text';
    const label = clean(f && f.label, 200);
    if (!label) throw wrap.err(400, `Question ${i + 1} has no title. Please write the question or remove it.`);
    let id = clean(f && f.id, 24).replace(/[^a-zA-Z0-9_-]/g, '');
    if (!id || ids.has(id)) id = 'q' + Date.now().toString(36) + i;
    ids.add(id);
    const o = { id, type, label, help: clean(f && f.help, 300), required: type !== 'section' && !!(f && f.required), options: [], map: '' };
    // showWhen = { id, value }: ye sawal tabhi dikhta hai jab pehle wale sawal (id) me value chuni gayi ho (e.g. Product = Others)
    if (f && f.showWhen && typeof f.showWhen === 'object') {
      const src = built.find(x => x.id === clean(f.showWhen.id, 24).replace(/[^a-zA-Z0-9_-]/g, ''));
      const val = clean(f.showWhen.value, 120);
      if (src && CHOICE.includes(src.type) && src.options.includes(val)) o.showWhen = { id: src.id, value: val };
    }
    if (CHOICE.includes(type)) {
      const seen = new Set();
      o.options = (Array.isArray(f.options) ? f.options : []).map(x => clean(x, 120)).filter(x => x && !seen.has(x) && seen.add(x)).slice(0, MAX_OPTIONS);
      if (o.options.length < 1) throw wrap.err(400, `Please add at least one option for "${label}"`);
    }
    if (type === 'file') { files++; if (files > MAX_FILES) throw wrap.err(400, `You can add up to ${MAX_FILES} file upload questions`); }
    if (type !== 'section') asks++;
    const map = clean(f && f.map, 30);
    if (map) {
      if (!mapAllowed(map, type)) throw wrap.err(400, `"${label}" cannot be saved as ${MAPS[map] || map}. Please change the "Save answer to" setting.`);
      if (used.has(map)) throw wrap.err(400, `Two questions are saved to "${MAPS[map]}". Each lead field can be used only once.`);
      used.add(map); o.map = map;
    }
    built.push(o);
    return o;
  });
  if (!asks) throw wrap.err(400, 'Please add at least one question to the form');
  if (!used.has('business') && !used.has('contact')) throw wrap.err(400, 'Add a name question and set "Save answer to" as Contact person name (or Business name), so every lead has a name.');
  return out;
};

// Fields JSON (DB se) ko array banao
const parseFields = s => { try { const a = JSON.parse(s || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };

// Client ke jawab check karo. fileCheck = file ko verify karne wala function (publicForm se aata hai)
// Return: { lead: {column: value}, extra: [{q, a}], docs: [..] }
const readAnswers = (fields, answers, fileCheck) => {
  const ans = answers && typeof answers === 'object' ? answers : {};
  const lead = {}, extra = [], docs = [];
  // showWhen wale sawal tabhi maane jaate hain jab trigger wala jawab mila ho (hidden sawal ka jawab / required ignore)
  const shown = f => {
    if (!f.showWhen) return true;
    const p = ans[f.showWhen.id];
    return Array.isArray(p) ? p.includes(f.showWhen.value) : p === f.showWhen.value;
  };
  for (const f of fields) {
    if (f.type === 'section') continue;
    if (!shown(f)) continue;
    const raw = ans[f.id];
    let val = '';
    if (f.type === 'file') {
      const x = raw && typeof raw === 'object' ? raw : null;
      if (!x || !x.data) { if (f.required) throw wrap.err(400, `Please upload: ${f.label}`); continue; }
      docs.push(fileCheck({ type: f.label, name: x.name, data: x.data }));
      continue;
    }
    if (f.type === 'checkbox') {
      const list = (Array.isArray(raw) ? raw : []).map(x => clean(x, 120)).filter(Boolean);
      if (list.some(x => !f.options.includes(x))) throw wrap.err(400, `Invalid choice for "${f.label}"`);
      if (f.required && !list.length) throw wrap.err(400, `Please answer: ${f.label}`);
      val = list.join(', ');
    } else {
      val = clean(raw, f.type === 'textarea' ? 3000 : 500);
      if (f.required && !val) throw wrap.err(400, `Please answer: ${f.label}`);
      if (val) {
        if (f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) throw wrap.err(400, `Please enter a valid email for "${f.label}"`);
        if (f.type === 'phone') { val = val.replace(/[^\d+]/g, ''); if (val.replace(/\D/g, '').length < 10) throw wrap.err(400, `Please enter a valid phone number for "${f.label}"`); }
        if (f.type === 'number' && !/^-?\d+(\.\d+)?$/.test(val)) throw wrap.err(400, `Please enter a number for "${f.label}"`);
        if (f.type === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(val)) throw wrap.err(400, `Please choose a valid date for "${f.label}"`);
        if ((f.type === 'select' || f.type === 'radio') && !f.options.includes(val)) throw wrap.err(400, `Invalid choice for "${f.label}"`);
      }
    }
    if (!val) continue;
    if (f.map) lead[f.map] = val;
    else extra.push({ q: f.label, a: val });
  }
  return { lead, extra, docs };
};

module.exports = { TYPES, MAPS, sanitizeFields, parseFields, readAnswers, MAX_FILES };