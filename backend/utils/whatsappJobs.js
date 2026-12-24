// Roz ki fee reminder: har ghante check, sirf din me (9 se 8 baje, India time). Ek payment cycle me ek hi baar jata hai.
const db = require('../config/db');
const wa = require('./whatsapp');

const hourIST = () => Number(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata', hour: 'numeric', hour12: false })) % 24;
// Window: (next_due - remind_before) se next_due + 7 din tak. last_reminded window ke shuru se pehle ka ho to hi bhejo (admin ne "Reminded" dabaya ho to wo bhi ginta hai).
const WINDOW = `auto_reminder='On' AND status<>'Paid' AND next_due IS NOT NULL AND phone IS NOT NULL AND phone<>''
  AND CURDATE() >= DATE_SUB(next_due, INTERVAL COALESCE(remind_before,0) DAY) AND CURDATE() <= DATE_ADD(next_due, INTERVAL 7 DAY)
  AND (last_reminded IS NULL OR last_reminded < DATE_SUB(next_due, INTERVAL COALESCE(remind_before,0) DAY))`;

const run = async () => {
  if (hourIST() < 9 || hourIST() > 20) return;
  const tenants = await db.tenants(); // main + sab naye CRM
  for (const t of tenants) {
    try {
      await db.runAs(t, async () => {
        const s = await wa.load(t.id || 0);
        if (!s.enabled || !s.fee.on) return;
        const [rows] = await db.pool.query(`SELECT id, client, phone, total, paid, next_due, next_amount FROM payments WHERE ${WINDOW}`);
        for (const p of rows) {
          // Pehle "claim": do server chal rahe ho to bhi ek hi message jaye
          const [c] = await db.pool.query(`UPDATE payments SET last_reminded=CURDATE() WHERE id=? AND ${WINDOW}`, [p.id]);
          if (!c.affectedRows) continue;
          const amount = Number(p.next_amount) > 0 ? Number(p.next_amount) : Math.max(0, Number(p.total) - Number(p.paid));
          await wa.sendTemplate(t, { to: p.phone, type: 'fee', params: [p.client, amount.toLocaleString('en-IN'), wa.dmy(p.next_due)] });
        }
      });
    } catch (e) { console.error('whatsapp fee job:', e.message); }
  }
};

let busy = false;
const tick = async () => { if (busy) return; busy = true; try { await run(); } catch (e) { console.error('whatsapp job:', e.message); } finally { busy = false; } };
exports.start = () => { setTimeout(tick, 60 * 1000).unref(); setInterval(tick, 60 * 60 * 1000).unref(); };
exports.run = run;
