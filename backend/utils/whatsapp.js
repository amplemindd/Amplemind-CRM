// WhatsApp Cloud API (Meta): har company apna Phone Number ID + Access Token Settings me daalti hai.
// sendTemplate() kabhi exception nahi fekta: galti ho to whatsapp_log me likh deta hai, main kaam chalta rehta hai.
const crypto = require('crypto');
const db = require('../config/db');
const SECRET = require('../config/secret');

const API = 'https://graph.facebook.com/v20.0';
// type: [label, default Meta template name, template variables (Settings me dikhte hain), kisko jata hai, kab jata hai]
const TYPES = {
  admin_lead: ['New form alert (to you)', 'new_form_alert', '{{1}} person name, {{2}} mobile number, {{3}} form / course, {{4}} company name', 'Admin', 'As soon as anyone submits an enquiry or admission form'],
  enquiry: ['Enquiry thank-you', 'enquiry_thanks', '{{1}} person name, {{2}} company name', 'Customer', 'Right after an enquiry form is submitted'],
  admission: ['Admission form received', 'admission_received', '{{1}} student name, {{2}} course, {{3}} company name', 'Student', 'Right after an admission form is submitted'],
  student_login: ['Student login ready', 'student_login_ready', '{{1}} student name, {{2}} company name, {{3}} username', 'Student', 'When a student login is created or approved (password is never sent)'],
  fee: ['Fee reminder', 'fee_reminder', '{{1}} student/client name, {{2}} amount, {{3}} due date', 'Student / client', 'Every day from (due date - "remind before" days) until 7 days after'],
  receipt: ['Payment receipt', 'payment_receipt', '{{1}} name, {{2}} amount received, {{3}} receipt no, {{4}} balance due, {{5}} company name', 'Student / client', 'When you record a payment received'],
  assignment: ['New assignment', 'new_assignment', '{{1}} student name, {{2}} assignment title, {{3}} due date', 'Students of the course', 'When you add an assignment'],
  employee_form: ['Employee form received', 'employee_form_received', '{{1}} employee name, {{2}} company name', 'Employee', 'Right after an employee form link is submitted'],
  task: ['New task assigned', 'new_task_assigned', '{{1}} employee name, {{2}} task title, {{3}} deadline, {{4}} company name', 'Employee', 'When a task is given to an employee'],
  attendance: ['Attendance reminder', 'attendance_reminder', '{{1}} employee name, {{2}} date, {{3}} company name', 'Employee', 'Every working day (not Sunday) after the reminder hour, if not checked in'],
  followup: ['Follow-ups due today', 'followups_due', '{{1}} employee name, {{2}} number of follow-ups due, {{3}} company name', 'Employee', 'Every day after 9 AM when leads assigned to them have follow-ups due'],
};

let ready;
const setup = () => ready || (ready = (async () => {
  const cols = Object.entries(TYPES).map(([k, v]) => `${k}_on TINYINT NOT NULL DEFAULT 0, ${k}_template VARCHAR(100) NOT NULL DEFAULT '${v[1]}', ${k}_lang VARCHAR(12) NOT NULL DEFAULT 'en'`).join(', ');
  await db.raw.query(`CREATE TABLE IF NOT EXISTS whatsapp_settings (tenant_id INT PRIMARY KEY, phone_number_id VARCHAR(40) NOT NULL DEFAULT '', token_enc TEXT NULL, enabled TINYINT NOT NULL DEFAULT 0, remind_hour TINYINT NOT NULL DEFAULT 10, admin_phone VARCHAR(20) NOT NULL DEFAULT '', ${cols})`);
  // Purani table me naye message types / remind_hour ke columns jodo (sirf jo missing hain)
  const [have] = await db.raw.query(`SELECT column_name c FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='whatsapp_settings'`);
  const got = new Set(have.map(x => x.c.toLowerCase())), add = [];
  if (!got.has('remind_hour')) add.push('ADD COLUMN remind_hour TINYINT NOT NULL DEFAULT 10');
  if (!got.has('admin_phone')) add.push("ADD COLUMN admin_phone VARCHAR(20) NOT NULL DEFAULT ''");
  Object.entries(TYPES).forEach(([k, v]) => {
    if (!got.has(k + '_on')) add.push(`ADD COLUMN ${k}_on TINYINT NOT NULL DEFAULT 0, ADD COLUMN ${k}_template VARCHAR(100) NOT NULL DEFAULT '${v[1]}', ADD COLUMN ${k}_lang VARCHAR(12) NOT NULL DEFAULT 'en'`);
  });
  if (add.length) await db.raw.query(`ALTER TABLE whatsapp_settings ${add.join(', ')}`);
  // Ek din me ek hi baar bhejne ke liye (attendance / follow-up reminder)
  await db.raw.query(`CREATE TABLE IF NOT EXISTS whatsapp_sent (tenant_id INT NOT NULL, kind VARCHAR(20) NOT NULL, ref_id INT NOT NULL, day DATE NOT NULL, PRIMARY KEY (tenant_id, kind, ref_id, day))`);
  await db.raw.query(`CREATE TABLE IF NOT EXISTS whatsapp_log (id INT AUTO_INCREMENT PRIMARY KEY, tenant_id INT NOT NULL, to_phone VARCHAR(20) NOT NULL, type VARCHAR(20) NOT NULL, template VARCHAR(100) NOT NULL DEFAULT '',
    status VARCHAR(10) NOT NULL, error VARCHAR(300) NOT NULL DEFAULT '', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, KEY(tenant_id, id))`);
})().catch(e => { ready = null; throw e; }));

// ---- Token encryption (AES-256-GCM, key = JWT secret se) ----
const key = () => crypto.createHash('sha256').update('whatsapp-token:' + SECRET()).digest();
const encrypt = text => {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const ct = Buffer.concat([c.update(String(text), 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), ct]).toString('base64');
};
const decrypt = b64 => {
  try {
    const b = Buffer.from(String(b64 || ''), 'base64'), d = crypto.createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
  } catch (e) { return ''; } // chaabi badal gayi ho to token dobara daalna padega
};
const mask = t => (t ? '••••' + t.slice(-4) : '');

const load = async tenantId => {
  await setup();
  const [[r]] = await db.raw.query('SELECT * FROM whatsapp_settings WHERE tenant_id=?', [tenantId]);
  const s = { phone_number_id: (r && r.phone_number_id) || '', token: r ? decrypt(r.token_enc) : '', enabled: !!(r && r.enabled), remind_hour: r && r.remind_hour != null ? Number(r.remind_hour) : 10, tokenLost: !!(r && r.token_enc && !decrypt(r.token_enc)), admin_phone: (r && r.admin_phone) || '' };
  Object.entries(TYPES).forEach(([k, v]) => { s[k] = { on: !!(r && r[k + '_on']), template: (r && r[k + '_template']) || v[1], lang: (r && r[k + '_lang']) || 'en' }; });
  return s;
};
// Frontend ko token kabhi wapas nahi jata, sirf "••••1234"
const publicSettings = async tenantId => {
  const s = await load(tenantId), out = { ...s, token_mask: mask(s.token), configured: !!(s.phone_number_id && s.token), meta: Object.entries(TYPES).map(([k, v]) => ({ k, label: v[0], vars: v[2], who: v[3], when: v[4] })) };
  delete out.token;
  return out;
};
const save = async (tenantId, b) => {
  await setup();
  const cur = await load(tenantId), d = { tenant_id: tenantId };
  const phoneId = String(b.phone_number_id === undefined ? cur.phone_number_id : b.phone_number_id).trim();
  if (phoneId && !/^\d{5,30}$/.test(phoneId)) throw Object.assign(new Error('Phone Number ID should be numbers only'), { status: 400 });
  d.phone_number_id = phoneId;
  const tok = String(b.token || '').trim();
  d.token_enc = tok && !tok.startsWith('•') ? encrypt(tok) : undefined;
  const hasToken = d.token_enc !== undefined || !!cur.token;
  d.enabled = b.enabled ? 1 : 0;
  const hr = b.remind_hour === undefined ? cur.remind_hour : Number(b.remind_hour);
  if (!Number.isInteger(hr) || hr < 0 || hr > 23) throw Object.assign(new Error('Reminder hour should be between 0 and 23 (example: 10 = 10 AM)'), { status: 400 });
  d.remind_hour = hr;
  const ap = String(b.admin_phone === undefined ? cur.admin_phone : b.admin_phone).trim();
  if (ap && !normalizePhone(ap)) throw Object.assign(new Error('Your alert mobile number looks wrong'), { status: 400 });
  d.admin_phone = ap ? normalizePhone(ap) : '';
  if (b.admin_lead && b.admin_lead.on && !ap) throw Object.assign(new Error('Add your mobile number to get new form alerts'), { status: 400 });
  if (d.enabled && !(phoneId && hasToken)) throw Object.assign(new Error('Add the Phone Number ID and Access Token first'), { status: 400 });
  for (const [k, v] of Object.entries(TYPES)) {
    const t = (b[k] || {}), tpl = String(t.template === undefined ? cur[k].template : t.template).trim() || v[1], lang = String(t.lang === undefined ? cur[k].lang : t.lang).trim() || 'en';
    if (!/^[a-z0-9_]{1,100}$/.test(tpl)) throw Object.assign(new Error(`${v[0]}: template name can have only small letters, numbers and _`), { status: 400 });
    if (!/^[a-z]{2,3}(_[A-Za-z]{2})?$/.test(lang)) throw Object.assign(new Error(`${v[0]}: language code looks wrong (example: en or en_US)`), { status: 400 });
    d[k + '_on'] = t.on ? 1 : 0; d[k + '_template'] = tpl; d[k + '_lang'] = lang;
  }
  Object.keys(d).forEach(k => d[k] === undefined && delete d[k]);
  const cols = Object.keys(d);
  await db.raw.query(`INSERT INTO whatsapp_settings (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')}) ON DUPLICATE KEY UPDATE ${cols.filter(c => c !== 'tenant_id').map(c => `${c}=VALUES(${c})`).join(',')}`, cols.map(c => d[c]));
};

// India ke liye 91 prefix: 9876543210 / 09876543210 / +91 98765 43210 -> 919876543210
const normalizePhone = p => {
  let n = String(p || '').replace(/\D/g, '').replace(/^00/, '');
  if (n.length === 11 && n[0] === '0') n = n.slice(1);
  if (n.length === 13 && n.startsWith('910')) n = '91' + n.slice(3); // +91 09876543210
  if (n.length === 10) n = '91' + n;
  return n.length >= 11 && n.length <= 15 ? n : '';
};
const param = v => String(v === undefined || v === null ? '' : v).replace(/[\r\n\t]+/g, ' ').replace(/ {2,}/g, ' ').trim().slice(0, 500) || '-';

const log = async (tenantId, to, type, template, status, error) => {
  try {
    await db.raw.query('INSERT INTO whatsapp_log (tenant_id,to_phone,type,template,status,error) VALUES (?,?,?,?,?,?)', [tenantId, String(to).slice(0, 20), type, String(template || '').slice(0, 100), status, String(error || '').slice(0, 300)]);
    await db.raw.query('DELETE FROM whatsapp_log WHERE tenant_id=? AND id < COALESCE((SELECT m FROM (SELECT id m FROM whatsapp_log WHERE tenant_id=? ORDER BY id DESC LIMIT 1 OFFSET 199) t), 0)', [tenantId, tenantId]);
  } catch (e) { console.error('whatsapp log:', e.message); }
};

// Meta ko template message bhejo. { to, type: fee|enquiry|assignment, params: [..] }, opts.force = test (ON/OFF check nahi), opts.template/lang = override
const sendTemplate = async (tenant, { to, type, params = [], force = false, template, lang } = {}) => {
  const tenantId = tenant && typeof tenant === 'object' ? tenant.id || 0 : Number(tenant) || 0;
  let tpl = template || '', phone = '';
  try {
    const s = await load(tenantId), t = s[type] || {};
    if (!force && !(s.enabled && t.on)) return { skipped: true };
    tpl = template || t.template; const lg = lang || t.lang || 'en';
    phone = normalizePhone(to);
    if (!phone) { await log(tenantId, to || '-', type, tpl, 'failed', 'Invalid phone number'); return { ok: false, error: 'Invalid phone number' }; }
    if (!s.phone_number_id || !s.token) {
      const why = s.tokenLost ? 'Saved token cannot be read. Please enter the Access Token again.' : 'Phone Number ID or Access Token is missing';
      await log(tenantId, phone, type, tpl, 'failed', why); return { ok: false, error: why };
    }
    const body = { messaging_product: 'whatsapp', to: phone, type: 'template', template: { name: tpl, language: { code: lg } } };
    if (params.length) body.template.components = [{ type: 'body', parameters: params.map(p => ({ type: 'text', text: param(p) })) }];
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 15000);
    let r, j;
    try {
      r = await fetch(`${API}/${s.phone_number_id}/messages`, { method: 'POST', signal: ctl.signal, headers: { Authorization: 'Bearer ' + s.token, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      j = await r.json().catch(() => ({}));
    } finally { clearTimeout(timer); }
    if (!r.ok) {
      const e = j && j.error ? `${j.error.message || 'Request failed'}${j.error.code ? ' (code ' + j.error.code + ')' : ''}` : 'HTTP ' + r.status;
      const msg = e.split(s.token).join('***');
      await log(tenantId, phone, type, tpl, 'failed', msg); return { ok: false, error: msg };
    }
    await log(tenantId, phone, type, tpl, 'sent', '');
    return { ok: true };
  } catch (e) {
    const msg = e.name === 'AbortError' ? 'Meta did not respond in time' : String(e.message || e);
    await log(tenantId, phone || to || '-', type || '-', tpl, 'failed', msg).catch(() => {});
    return { ok: false, error: msg };
  }
};

const dmy = d => { const x = new Date(d); return Number.isNaN(x.getTime()) ? String(d || '') : x.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };
const companyName = async () => { try { const [[c]] = await db.pool.query('SELECT name FROM company_profile ORDER BY id LIMIT 1'); const t = db.currentTenant(); return (c && c.name) || (t && t.id ? t.name : '') || 'our institute'; } catch (e) { return 'our institute'; } };

// Trigger 2: enquiry / lead form submit (request ke tenant me chalta hai). Background me, form ko slow nahi karta.
const enquiryThanks = ({ name, phone }) => {
  const t = db.currentTenant();
  companyName().then(co => sendTemplate(t, { to: phone, type: 'enquiry', params: [name || 'there', co] })).catch(() => {});
};
// Trigger 3: naya assignment, us course ke active students ko
const assignmentNotice = (tenantId, { title, due, course }) => {
  (async () => {
    await setup();
    const [st] = await db.raw.query('SELECT name, phone, course FROM students WHERE tenant_id=? AND enabled=1 AND pending=0 AND phone<>\'\'', [tenantId]);
    for (const s of st.filter(x => !course || String(x.course || '').trim().toLowerCase() === String(course).trim().toLowerCase())) {
      await sendTemplate(tenantId, { to: s.phone, type: 'assignment', params: [s.name, title, due ? dmy(due) : 'No due date'] });
    }
  })().catch(e => console.error('whatsapp assignment:', e.message));
};

// Kisi bhi tenant ki company ka naam (request ke bahar / alag tenant ke liye bhi chalta hai)
const companyOf = async tenant => {
  try { return await db.runAs(tenant, () => companyName()); } catch (e) { return (tenant && tenant.name) || 'our institute'; }
};
// Background me bhejo: form / payment / task ko slow nahi karta, aur kabhi fail nahi hota.
// params = array ya function(company) -> array
const notifyBg = (tenant, type, to, params) => {
  if (!to) return;
  (async () => {
    const t = tenant && typeof tenant === 'object' ? tenant : { id: Number(tenant) || 0 };
    const s = await load(t.id || 0);
    if (!s.enabled || !(s[type] && s[type].on)) return; // band hai to company ka naam bhi nahi nikalte
    const co = await companyOf(t);
    await sendTemplate(t, { to, type, params: typeof params === 'function' ? params(co) : params });
  })().catch(e => console.error('whatsapp ' + type + ':', e.message));
};
const admissionThanks = (tenant, { name, phone, course }) => notifyBg(tenant, 'admission', phone, co => [name || 'there', course || '-', co]);
const studentLogin = (tenant, { name, phone, username }) => notifyBg(tenant, 'student_login', phone, co => [name || 'there', co, username]);
const receipt = (tenant, { name, phone, amount, receipt: no, balance }) => notifyBg(tenant, 'receipt', phone, co => [name || 'there', Number(amount).toLocaleString('en-IN'), no, Number(balance) > 0 ? Number(balance).toLocaleString('en-IN') : 'Nil', co]);
const employeeFormThanks = (tenant, { name, phone }) => notifyBg(tenant, 'employee_form', phone, co => [name || 'there', co]);
const taskAssigned = (tenant, { name, phone, title, deadline }) => notifyBg(tenant, 'task', phone, co => [name || 'there', title, deadline ? dmy(deadline) : 'No deadline', co]);

// Koi bhi enquiry / admission form bhare to admin ke mobile par alert
const adminAlert = (tenant, { name, phone, about }) => {
  (async () => {
    const t = tenant && typeof tenant === 'object' ? tenant : { id: Number(tenant) || 0 };
    const s = await load(t.id || 0);
    notifyBg(t, 'admin_lead', s.admin_phone, co => [name || '-', phone || '-', about || '-', co]);
  })().catch(e => console.error('whatsapp admin_lead:', e.message));
};

module.exports = { adminAlert, companyOf, notifyBg, admissionThanks, studentLogin, receipt, employeeFormThanks, taskAssigned, TYPES, load, publicSettings, save, sendTemplate, normalizePhone, enquiryThanks, assignmentNotice, dmy, encrypt, decrypt, getLog: async tenantId => { await setup(); const [r] = await db.raw.query(`SELECT id,to_phone,type,template,status,error,DATE_FORMAT(created_at,'%d %b %Y %h:%i %p') at FROM whatsapp_log WHERE tenant_id=? ORDER BY id DESC LIMIT 20`, [tenantId]); return r; } };
