import { useMemo } from 'react';
import ListPage from '../../components/ListPage';
import { useAuth } from '../../components/AuthContext';
import { payOf } from '../../industry';
import Icon from '../../components/Icon';
import { api } from '../../api';
import { F, daysFrom, fmtDate, inr, today, wa } from '../../utils';
import { COMPANY } from '../../config';
import { showReceipt } from './PaymentHistory';
import './payreminders.css';

const sum = (rows, f) => rows.reduce((a, r) => a + f(r), 0);
const STATUS = ['Pending', 'Partly paid', 'Paid'];
const MODES = ['Cash', 'UPI', 'Card', 'Net banking', 'Bank transfer', 'Cheque', 'Other']; // Payment plan / receive ke payment mode
const pend = r => (+r.total || 0) - (+r.paid || 0);
const isOverdue = r => r.next_due && r.next_due.slice(0, 10) < today() && r.status !== 'Paid';
// Auto reminder: due date se "remind_before" din pehle se dikhna shuru, bhejne ke baad aaj ke liye hat jata hai
const reminderDue = r => r.auto_reminder === 'On' && r.status !== 'Paid' && r.next_due && daysFrom(r.next_due.slice(0, 10)) <= (+r.remind_before || 0) && (r.last_reminded || '').slice(0, 10) !== today();
const when = r => { const d = daysFrom(r.next_due.slice(0, 10)); return d < 0 ? `overdue by ${-d} day${d < -1 ? 's' : ''}` : d === 0 ? 'due today' : `due in ${d} day${d > 1 ? 's' : ''}`; };
const message = r => `Hi ${r.client}, gentle reminder: ${inr(r.next_amount || pend(r))} instalment for ${r.for_what || 'your order'} is due on ${fmtDate(r.next_due)}. Total pending: ${inr(pend(r))}. Thank you! – ${COMPANY}`;

const sendReminder = async (r, reload, ui) => {
  wa(r.phone, message(r));
  try { await api('POST', `payments/${r.id}/reminded`); reload(); } catch (e) { ui.toast(e.message, 'err'); }
};

// Is fee plan ki receipt print karo. Ek se zyada payment hui ho to pehle receipt chunte hain (sabse nayi upar)
const printPlanReceipt = async (plan, P, ui) => {
  try {
    const mine = (await api('GET', 'payment_history')).filter(h => Number(h.payment_id) === Number(plan.id)).sort((a, b) => b.id - a.id);
    if (!mine.length) return ui.toast('No payment received yet, so there is no receipt to print', 'err');
    let pick = mine[0];
    if (mine.length > 1) {
      const name = h => `${h.receipt_no} · ${inr(h.amount)} · ${fmtDate(h.paid_on)}`;
      const v = await ui.ask(`Receipts of ${plan.client}`, [{ name: 'receipt', label: 'Choose a receipt', opts: mine.map(name), def: name(mine[0]) }], 'Print receipt');
      if (!v) return null;
      pick = mine.find(h => name(h) === v.receipt) || pick;
    }
    return await showReceipt(pick, P);
  } catch (e) { return ui.toast(e.message, 'err'); }
};

const receivePayment = async (r, reload, ui) => {
  const v = await ui.ask(`Receive payment from ${r.client}`, [
    { name: 'amount', label: 'Amount received (₹)', type: 'number', def: r.next_amount || '', required: true },
    { name: 'method', label: 'Method', opts: MODES, def: r.method || 'UPI' },
    { name: 'reference', label: 'Reference / UTR (optional)' },
    { name: 'next_due', label: 'Next instalment date (optional)', type: 'date', hint: r.repeat_days ? `Blank = ${r.repeat_days} days after the last due date` : 'Leave blank if no more instalments' },
    { name: 'next_amount', label: 'Next instalment amount (optional)', type: 'number' }], 'Record payment');
  if (!v) return;
  try { const x = await api('POST', `payments/${r.id}/receive`, { amount: +v.amount, method: v.method, reference: v.reference, next_due: v.next_due || null, next_amount: v.next_amount || null }); ui.toast(`Payment recorded. Receipt ${x.receipt}`); reload(); }
  catch (e) { ui.toast(e.message, 'err'); }
};

const snooze = async (r, reload, ui) => {
  try { await api('POST', `payments/${r.id}/reminded`); ui.toast('Snoozed for today'); reload(); } catch (e) { ui.toast(e.message, 'err'); }
};

// Aaj ke liye jo reminders bhejne baaki hain
const Reminders = (rows, reload, ui) => {
  const due = rows.filter(reminderDue).sort((a, b) => a.next_due.localeCompare(b.next_due));
  const on = rows.filter(r => r.auto_reminder === 'On' && r.status !== 'Paid').length;
  if (!due.length) return <div className="remind ok"><Icon name="bell" /><span>No payment reminders due today. Auto reminder is on for <b>{on}</b> plan{on === 1 ? '' : 's'}.</span></div>;
  return (
    <section className="pr-box" aria-label="Payment reminders">
      <header className="pr-head">
        <span className="pr-bell"><Icon name="bell" /></span>
        <div><b>Payment reminders due ({due.length})</b><small>Send opens WhatsApp with the message ready</small></div>
        <strong>{inr(sum(due, r => +r.next_amount || pend(r)))}<small>to collect</small></strong>
      </header>
      <div className="pr-list">
        {due.map(r => (
          <div className="pr-row" key={r.id}>
            <span className="pr-av" aria-hidden="true">{String(r.client || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase()}</span>
            <div className="pr-who"><b>{r.client}</b><small>{r.for_what || 'Payment'}{r.phone ? ` · ${r.phone}` : ''}</small></div>
            <div className="pr-amt"><b>{inr(r.next_amount || pend(r))}</b><small>Due {fmtDate(r.next_due)}</small></div>
            <span className={'pr-tag' + (daysFrom(r.next_due.slice(0, 10)) < 0 ? ' late' : '')}>{when(r)}</span>
            <div className="pr-acts">
              <button type="button" className="pr-btn send" onClick={() => sendReminder(r, reload, ui)}><Icon name="chat" />Send reminder</button>
              <button type="button" className="pr-btn" onClick={() => receivePayment(r, reload, ui)}><Icon name="rupee" />Receive</button>
              <button type="button" className="pr-btn" onClick={() => snooze(r, reload, ui)}><Icon name="clock" />Snooze</button>
            </div>
          </div>))}
      </div>
    </section>);
};

const makeConfig = crm => {
  const P = payOf(crm); // Payments ke naam business ke hisaab se (Fees & installments, Patient bills ...)
  return {
  noun: P.noun, primary: 'client', secondary: r => r.for_what, badges: ['status'], required: /fee/i.test(P.history) ? ['client', 'for_what', 'total'] : ['client', 'total'], drawerWide: true,
  title: P.title, desc: P.desc, addLabel: P.add,
  top: Reminders,
  actionsMenu: true, // View / Receive / Remind / Print receipt / Edit / Delete ek ⋮ menu me
  tabs: [['All', () => true], ...STATUS.map(s => [s, r => r.status === s]), ['Overdue', isOverdue]],
  filters: [{ field: 'status', label: 'Status', opts: STATUS }],
  period: { field: 'next_due' },
  cards: rows => [
    ['Total billed', sum(rows, r => +r.total || 0), false, 'file', 'blue'],
    ['Total received', sum(rows, r => +r.paid || 0), false, 'wallet', 'green'],
    ['Pending amount', sum(rows, pend), false, 'clock', 'amber'],
    ['Overdue amount', sum(rows.filter(isOverdue), pend), false, 'bell', 'red'],
    ['Reminders due', rows.filter(reminderDue).length, true, 'calendar', 'violet'],
  ],
  fields: [F('client', P.client), F('phone', 'Phone (for WhatsApp)'), F('for_what', P.forWhat, ...(/fee/i.test(P.history) ? ['ref', { src: 'products', where: c => c.status !== 'Inactive' }] : [])), F('plan', P.plan, 'select', { opts: P.plans }),
    F('installments', 'Number of installments', 'number', { hint: 'Optional. e.g. 3 for a 3 installment plan' }), F('total', P.total, 'money'),
    F('paid', 'Paid ₹', 'money', { def: () => 0 }), F('next_due', 'Next instalment due date', 'date'), F('next_amount', 'Next instalment amount ₹', 'money'),
    F('method', 'Payment mode', 'select', { opts: MODES, def: () => 'Cash' }),
    F('status', 'Status', 'select', { opts: STATUS, def: () => 'Pending' }),
    F('auto_reminder', 'Auto reminder', 'select', { opts: ['On', 'Off'], def: () => 'On', section: 'Instalment reminders' }),
    F('remind_before', 'Remind me (days before due date)', 'number', { def: () => 2, hint: '0 = only on the due date' }),
    F('repeat_days', 'Instalment repeats every (days)', 'number', { hint: 'Optional. e.g. 30 = next due date moves 30 days after each payment' })],
  cols: ['client', 'for_what', 'plan', 'total', 'paid', 'pending', 'next_due', 'status', 'auto_reminder'],
  labels: { client: P.client, for_what: crm.general ? 'For' : P.forWhat, plan: P.plan, installments: 'Installments', method: 'Payment mode', total: 'Total (₹)', paid: 'Paid (₹)', pending: 'Pending (₹)', next_due: 'Next due', auto_reminder: 'Reminder', remind_before: 'Remind before (days)', repeat_days: 'Repeats every (days)', next_amount: 'Next instalment (₹)' },
  render: {
    client: r => <b>{r.client}</b>,
    auto_reminder: r => (r.auto_reminder === 'On' ? <span className="pill green">On · {+r.remind_before || 0}d before</span> : <span className="pill gray">Off</span>),
  },
  detailFields: ['phone', 'for_what', 'plan', 'installments', 'method', 'total', 'paid', 'pending', 'next_due', 'next_amount', 'auto_reminder', 'remind_before', 'repeat_days'],
  actions: (r, reload, ui) => [
    ...(r.status !== 'Paid' ? [['Receive', () => receivePayment(r, reload, ui)], ['Remind', () => sendReminder(r, reload, ui)]] : []),
    ...(+r.paid > 0 || r.status === 'Paid' ? [['Print receipt', () => printPlanReceipt(r, P, ui)]] : []),
  ],
  };
};

export default function Payments() {
  const { crm } = useAuth();
  const cfg = useMemo(() => makeConfig(crm), [crm]);
  return <ListPage resource="payments" cfg={cfg} />;
}
