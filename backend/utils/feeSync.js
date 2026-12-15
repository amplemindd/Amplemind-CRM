// Jis plan me paisa mil chuka hai (paid ya status "Paid") uska receipt entry Fee payment history me hamesha rehni chahiye.
// "Receive payment" button ye khud bana deta hai; ye un plans ko pakadta hai jinme paid amount seedha bhara / edit kiya gaya.
const db = require('../config/db');

let chain = Promise.resolve();
const run = async () => {
  const [plans] = await db.pool.query(
    `SELECT p.id, p.client, p.phone, p.for_what, p.method, p.total, p.paid, p.status, COALESCE(h.s,0) hs
     FROM payments p LEFT JOIN (SELECT payment_id, SUM(amount) s FROM payment_history GROUP BY payment_id) h ON h.payment_id=p.id`);
  for (const p of plans) {
    const paid = Number(p.paid) || 0, total = Number(p.total) || 0;
    const have = paid > 0 || p.status === 'Paid';
    const eff = p.status === 'Paid' ? Math.max(paid, total) : paid;
    const diff = Math.round((eff - Number(p.hs)) * 100) / 100;
    if (!have || !(diff > 0)) continue;
    const [[{ m }]] = await db.pool.query("SELECT COALESCE(MAX(CAST(SUBSTRING(receipt_no,4) AS UNSIGNED)),0) m FROM payment_history WHERE receipt_no LIKE 'RC-%'");
    await db.pool.query('INSERT INTO payment_history (payment_id,receipt_no,client,phone,for_what,method,reference,amount,paid_on) VALUES (?,?,?,?,?,?,NULL,?,CURDATE())',
      [p.id, 'RC-' + String(Number(m) + 1).padStart(4, '0'), p.client, p.phone, p.for_what, p.method, diff]);
    if (eff !== paid) await db.pool.query('UPDATE payments SET paid=? WHERE id=?', [eff, p.id]);
  }
};
// Ek samay me ek hi sync chale, warna do requests ek hi receipt do baar bana dengi
module.exports = () => (chain = chain.then(run, run));
