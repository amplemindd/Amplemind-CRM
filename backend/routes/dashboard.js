const router = require('express').Router();
const db = require('../config/db');
const wrap = require('../utils/wrap');
const STAGES = require('../config/stages');

// Charts ke liye: koi query fail ho (column / table nahi mila) to baaki dashboard na bigde, wo chart khali dikhega
const rows = async sql => {
  try { return (await db.pool.query(sql))[0]; }
  catch (e) { console.error('Dashboard chart query failed:', e.message); return []; }
};

router.get('/', wrap(async (req, res) => {
  const q = async sql => (await db.pool.query(sql))[0][0].v;
  const ind = (req.tenant || db.MAIN).industry;
  const open = STAGES.openSql(ind); // is business ke stages ke hisaab se (School = Admitted / Lost ...)
  const wonC = STAGES.wonSql(ind);
  // Purane stage naam (Lead ...) is business ke naye naam me jod do
  const send = d => { d.leadStages = STAGES.mergeByStage(ind, d.leadStages, ['c']); d.pipeStages = STAGES.mergeByStage(ind, d.pipeStages, ['v']); res.json(d); };
  send({
    customers: await q(`SELECT COUNT(*) v FROM customers WHERE ${wonC}`),
    openLeads: await q(`SELECT COUNT(*) v FROM customers WHERE ${open}`),
    pipeline: await q(`SELECT COALESCE(SUM(value),0) v FROM customers WHERE ${open}`),
    pending: await q('SELECT COALESCE(SUM(total-paid),0) v FROM payments'),
    followups: await q(`SELECT COUNT(*) v FROM customers WHERE ${open} AND followup_date<=CURDATE()`),
    renewals: await q("SELECT COUNT(*) v FROM customers WHERE renewal_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(),INTERVAL 30 DAY)"),
    overdueTasks: await q("SELECT COUNT(*) v FROM tasks WHERE status<>'Done' AND deadline<CURDATE()"),
    paymentReminders: await q(`SELECT COUNT(*) v FROM payments WHERE auto_reminder='On' AND status<>'Paid' AND next_due IS NOT NULL
      AND next_due<=DATE_ADD(CURDATE(), INTERVAL COALESCE(remind_before,0) DAY) AND (last_reminded IS NULL OR last_reminded<CURDATE())`),
    collected: await q("SELECT COALESCE(SUM(amount),0) v FROM payment_history"),
    collectedMonth: await q("SELECT COALESCE(SUM(amount),0) v FROM payment_history WHERE paid_on>=DATE_FORMAT(CURDATE(),'%Y-%m-01')"),
    overduePayments: await q("SELECT COALESCE(SUM(total-paid),0) v FROM payments WHERE status<>'Paid' AND next_due<CURDATE()"),
    tasksDone: await q("SELECT COUNT(*) v FROM tasks WHERE status='Done'"),
    tasksOpen: await q("SELECT COUNT(*) v FROM tasks WHERE status<>'Done'"),
    adSpend: await q("SELECT COALESCE(SUM(spend),0) v FROM campaigns WHERE start_date>=DATE_SUB(CURDATE(),INTERVAL 30 DAY)"),
    adLeads: await q("SELECT COALESCE(SUM(leads),0) v FROM campaigns WHERE start_date>=DATE_SUB(CURDATE(),INTERVAL 30 DAY)"),
    activeEmployees: await q("SELECT COUNT(*) v FROM employees WHERE status='Active'"),
    presentToday: await q("SELECT COUNT(*) v FROM attendance a JOIN employees e ON e.id=a.employee_id WHERE a.att_date=CURDATE() AND e.status='Active'"),
    byProduct: (await db.pool.query(`SELECT p.name, SUM(${STAGES.wonSql(ind, 'c.stage')}) customers, SUM(${STAGES.openSql(ind, 'c.stage')}) leads
      FROM products p LEFT JOIN customers c ON c.product = p.name GROUP BY p.id, p.name`))[0],
    // Team performance: har active employee ka kaam
    team: (await db.pool.query(`SELECT e.id, e.name, e.role,
        (SELECT COUNT(*) FROM tasks t WHERE t.employee_id=e.id AND t.status<>'Done') AS open_tasks,
        (SELECT COUNT(*) FROM tasks t WHERE t.employee_id=e.id AND t.status='Done') AS done_tasks,
        (SELECT COUNT(*) FROM tasks t WHERE t.employee_id=e.id AND t.status<>'Done' AND t.deadline<CURDATE()) AS overdue,
        (SELECT COUNT(*) FROM attendance a WHERE a.employee_id=e.id AND a.att_date=CURDATE()) AS present,
        (SELECT a.check_in FROM attendance a WHERE a.employee_id=e.id AND a.att_date=CURDATE() LIMIT 1) AS check_in,
        (SELECT a.check_out FROM attendance a WHERE a.employee_id=e.id AND a.att_date=CURDATE() LIMIT 1) AS check_out
      FROM employees e WHERE e.status='Active' ORDER BY e.name`))[0],

    // ---------- Dashboard charts ----------
    // Stage ke hisaab se leads
    leadStages: await rows(`SELECT COALESCE(NULLIF(stage,''),'Lead') name, COUNT(*) c FROM customers GROUP BY COALESCE(NULLIF(stage,''),'Lead')`),
    // Lead source (kahan se aaye)
    leadSources: await rows(`SELECT COALESCE(NULLIF(lead_source,''),'Not set') name, COUNT(*) c FROM customers
      GROUP BY COALESCE(NULLIF(lead_source,''),'Not set') ORDER BY c DESC`),
    // Open leads ka temperature
    leadTemps: await rows(`SELECT COALESCE(NULLIF(temperature,''),'Not set') name, COUNT(*) c FROM customers WHERE ${open}
      GROUP BY COALESCE(NULLIF(temperature,''),'Not set')`),
    // Pichhle 6 mahine: kitna paisa aaya
    collectMonths: await rows(`SELECT DATE_FORMAT(paid_on,'%Y-%m') m, COALESCE(SUM(amount),0) v FROM payment_history
      WHERE paid_on>=DATE_SUB(DATE_FORMAT(CURDATE(),'%Y-%m-01'),INTERVAL 5 MONTH) GROUP BY DATE_FORMAT(paid_on,'%Y-%m')`),
    // Pichhle 6 mahine: kitni nayi leads
    leadMonths: await rows(`SELECT DATE_FORMAT(created_at,'%Y-%m') m, COUNT(*) v FROM customers
      WHERE created_at>=DATE_SUB(DATE_FORMAT(CURDATE(),'%Y-%m-01'),INTERVAL 5 MONTH) GROUP BY DATE_FORMAT(created_at,'%Y-%m')`),
    // Quotations ka status
    quoteStatus: await rows(`SELECT COALESCE(NULLIF(status,''),'Draft') name, COUNT(*) c FROM quotations GROUP BY COALESCE(NULLIF(status,''),'Draft')`),
    // Pichhle 7 din ki attendance (kitne employee aaye)
    attendDays: await rows(`SELECT a.att_date d, COUNT(*) c FROM attendance a JOIN employees e ON e.id=a.employee_id
      WHERE e.status='Active' AND a.att_date>=DATE_SUB(CURDATE(),INTERVAL 6 DAY) AND a.att_date<=CURDATE() GROUP BY a.att_date`),
    // Open leads ki value, stage ke hisaab se
    pipeStages: await rows(`SELECT COALESCE(NULLIF(stage,''),'Lead') name, COALESCE(SUM(value),0) v FROM customers WHERE ${open}
      GROUP BY COALESCE(NULLIF(stage,''),'Lead')`),
    // Pichhle 90 din: channel ke hisaab se ad spend aur leads
    adChannels: await rows(`SELECT COALESCE(NULLIF(channel,''),'Other') name, COALESCE(SUM(spend),0) spend, COALESCE(SUM(leads),0) leads FROM campaigns
      WHERE start_date>=DATE_SUB(CURDATE(),INTERVAL 90 DAY) GROUP BY COALESCE(NULLIF(channel,''),'Other') ORDER BY spend DESC`),
  });
}));
module.exports = router;