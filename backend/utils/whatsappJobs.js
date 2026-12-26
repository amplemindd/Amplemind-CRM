// Auto WhatsApp jobs (har ghante check, sirf din me: 9 se 8 baje India time). Har company ke apne settings se chalta hai.
//  1) Fee reminder (payments)  2) Attendance reminder (employee ne check-in nahi kiya)  3) Aaj ke follow-ups (employee ko)
const db = require('../config/db');
const wa = require('./whatsapp');
const STAGES = require('../config/stages');

const ist = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', hour: 'numeric', hour12: false, weekday: 'short' }).formatToParts(new Date()).map(x => [x.type, x.value]));
  return { hour: Number(p.hour) % 24, sunday: p.weekday === 'Sun' };
};
// Ek din me ek (kind, ref) ko ek hi baar: do server chalen to bhi duplicate nahi
const claim = async (tenantId, kind, refId) => {
  const [r] = await db.raw.query('INSERT IGNORE INTO whatsapp_sent (tenant_id,kind,ref_id,day) VALUES (?,?,?,CURDATE())', [tenantId, kind, refId]);
  return r.affectedRows > 0;
};

// Window: (next_due - remind_before) se next_due + 7 din tak. last_reminded window ke shuru se pehle ka ho to hi bhejo.
const WINDOW = `auto_reminder='On' AND status<>'Paid' AND next_due IS NOT NULL AND phone IS NOT NULL AND phone<>''
  AND CURDATE() >= DATE_SUB(next_due, INTERVAL COALESCE(remind_before,0) DAY) AND CURDATE() <= DATE_ADD(next_due, INTERVAL 7 DAY)
  AND (last_reminded IS NULL OR last_reminded < DATE_SUB(next_due, INTERVAL COALESCE(remind_before,0) DAY))`;

const feeJob = async t => {
  const [rows] = await db.pool.query(`SELECT id, client, phone, total, paid, next_due, next_amount FROM payments WHERE ${WINDOW}`);
  for (const p of rows) {
    const [c] = await db.pool.query(`UPDATE payments SET last_reminded=CURDATE() WHERE id=? AND ${WINDOW}`, [p.id]); // pehle "claim"
    if (!c.affectedRows) continue;
    const amount = Number(p.next_amount) > 0 ? Number(p.next_amount) : Math.max(0, Number(p.total) - Number(p.paid));
    await wa.sendTemplate(t, { to: p.phone, type: 'fee', params: [p.client, amount.toLocaleString('en-IN'), wa.dmy(p.next_due)] });
  }
};

// Active employee jisne aaj check-in nahi kiya (Sunday ko nahi). remind_hour ke baad.
const attendanceJob = async (t, s, now) => {
  if (now.sunday || now.hour < s.remind_hour) return;
  const [rows] = await db.pool.query(`SELECT e.id, e.name, e.phone FROM employees e LEFT JOIN attendance a ON a.employee_id=e.id AND a.att_date=CURDATE()
    WHERE e.status='Active' AND a.id IS NULL AND e.phone IS NOT NULL AND e.phone<>''`);
  if (!rows.length) return;
  const co = await wa.companyOf(t), today = wa.dmy(new Date());
  for (const e of rows) {
    if (!(await claim(t.id || 0, 'attendance', e.id))) continue;
    await wa.sendTemplate(t, { to: e.phone, type: 'attendance', params: [e.name, today, co] });
  }
};

// Employee ko roz ek message: tumhare kitne follow-ups aaj ya pehle se baaki hain
const followupJob = async (t) => {
  const [rows] = await db.pool.query(`SELECT c.assigned_id id, e.name, e.phone, COUNT(*) n FROM customers c JOIN employees e ON e.id=c.assigned_id
    WHERE ${STAGES.openSql(t.industry, 'c.stage')} AND c.followup_date IS NOT NULL AND c.followup_date<=CURDATE() AND e.status='Active' AND e.phone IS NOT NULL AND e.phone<>''
    GROUP BY c.assigned_id, e.name, e.phone`);
  if (!rows.length) return;
  const co = await wa.companyOf(t);
  for (const e of rows) {
    if (!(await claim(t.id || 0, 'followup', e.id))) continue;
    await wa.sendTemplate(t, { to: e.phone, type: 'followup', params: [e.name, String(e.n), co] });
  }
};

const run = async () => {
  const now = ist();
  if (now.hour < 9 || now.hour > 20) return;
  const tenants = await db.tenants(); // main + sab naye CRM
  for (const t of tenants) {
    try {
      await db.runAs(t, async () => {
        const s = await wa.load(t.id || 0);
        if (!s.enabled) return;
        const jobs = [['fee', () => feeJob(t)], ['attendance', () => attendanceJob(t, s, now)], ['followup', () => followupJob(t)]];
        for (const [k, fn] of jobs) {
          if (!s[k].on) continue;
          try { await fn(); } catch (e) { console.error('whatsapp ' + k + ' job:', e.message); } // ek job fail ho to baaki chalte rahen
        }
      });
    } catch (e) { console.error('whatsapp job:', e.message); }
  }
};

let busy = false;
const tick = async () => { if (busy) return; busy = true; try { await run(); } catch (e) { console.error('whatsapp job:', e.message); } finally { busy = false; } };
exports.start = () => { setTimeout(tick, 60 * 1000).unref(); setInterval(tick, 60 * 60 * 1000).unref(); };
exports.run = run;
