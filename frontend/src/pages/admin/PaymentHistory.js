import { useEffect, useMemo, useState } from 'react';
import ListPage from '../../components/ListPage';
import { useAuth } from '../../components/AuthContext';
import { payOf } from '../../industry';
import { api } from '../../api';
import { COMPANY } from '../../config';
import { printReceipt } from '../../printA4';
import { F, fmtDate, inr, wa } from '../../utils';

const sum = (rows, f) => rows.reduce((a, r) => a + f(r), 0);
const mk = off => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth() + off, 15).toISOString().slice(0, 7); };
const month = r => String(r.paid_on || '').slice(0, 7);

// Receipt WhatsApp par bhejna. Number na ho to pooch lete hain
const sendReceipt = async (r, ui) => {
  let phone = r.phone;
  if (!phone) {
    const v = await ui.ask('WhatsApp number', [{ name: 'phone', label: `Number of ${r.client}`, required: true, placeholder: '98xxxxxxxx' }], 'Open WhatsApp');
    if (!v) return; phone = v.phone;
  }
  wa(phone, `Hi ${r.client}, we have received ${inr(r.amount)} for ${r.for_what || 'your order'} on ${fmtDate(r.paid_on)} via ${r.method || 'payment'}${r.reference ? ' (Ref: ' + r.reference + ')' : ''}.\nReceipt no: ${r.receipt_no}\nThank you! – ${COMPANY}`);
};

// Receipt: agar ye payment kisi fee / payment plan ki hai to Total, Paid aur Balance bhi receipt par aate hain
export const showReceipt = async (r, P) => {
  let plan = null;
  if (r.payment_id) {
    try {
      const [plans, hist] = await Promise.all([api('GET', 'payments'), api('GET', 'payment_history')]);
      const p = plans.find(x => Number(x.id) === Number(r.payment_id));
      if (p) {
        const mine = hist.filter(h => Number(h.payment_id) === Number(p.id));
        const upto = mine.filter(h => String(h.paid_on) < String(r.paid_on) || (String(h.paid_on) === String(r.paid_on) && Number(h.id) <= Number(r.id)));
        plan = { total: +p.total || 0, paidSoFar: sum(upto, h => +h.amount || 0), plan: p.plan, installments: p.installments, next_due: p.next_due, next_amount: p.next_amount, latest: upto.length === mine.length };
      }
    } catch (e) { /* plan na mile to bhi receipt print ho jati hai */ }
  }
  const fee = /fee/i.test(P.history), don = /donation/i.test(P.history);
  printReceipt(r, { labels: { from: 'Received from', forWhat: P.forWhat }, title: fee ? 'FEE RECEIPT' : don ? 'DONATION RECEIPT' : 'PAYMENT RECEIPT', sumTitle: fee ? 'Fee summary' : 'Payment summary', plan });
};

const makeConfig = (crm, names) => {
  const P = payOf(crm);
  return {
  noun: 'payment', primary: 'client', secondary: r => r.for_what, noAdd: true,
  title: P.history, desc: 'View every payment received. Print a receipt or send it on WhatsApp.',
  filters: [{ field: 'client', label: P.client, opts: names }, { field: 'method', label: 'Payment mode' }],
  period: { field: 'paid_on' },
  cards: rows => [
    ['Total payments', rows.length, true, 'wallet', 'green'],
    ['Total received', sum(rows, r => +r.amount || 0), false, 'rupee', 'blue'],
    ['This month', sum(rows.filter(r => month(r) === mk(0)), r => +r.amount || 0), false, 'calendar', 'violet'],
    ['Last month', sum(rows.filter(r => month(r) === mk(-1)), r => +r.amount || 0), false, 'chart', 'amber'],
    ['Average payment', rows.length ? Math.round(sum(rows, r => +r.amount || 0) / rows.length) : 0, false, 'file', 'blue'],
  ],
  fields: [F('receipt_no', 'Receipt no'), F('client', P.client), F('phone', 'Phone'), F('for_what', crm.general ? 'For' : P.forWhat), F('method', 'Method'), F('reference', 'Reference'),
    F('amount', 'Amount', 'money'), F('paid_on', 'Date', 'date')],
  cols: ['receipt_no', 'client', 'for_what', 'amount', 'method', 'paid_on', 'reference'],
  labels: { receipt_no: 'Receipt no.', client: P.client, for_what: crm.general ? 'For' : P.forWhat, amount: 'Amount (₹)', method: 'Payment mode', paid_on: 'Payment date' },
  render: { client: r => <b>{r.client}</b>, receipt_no: r => <b style={{ color: 'var(--primary)' }}>{r.receipt_no}</b>, method: r => <span className="pill blue">{r.method || '—'}</span> },
  detailFields: ['receipt_no', 'phone', 'for_what', 'method', 'reference', 'amount', 'paid_on'],
  actions: (r, reload, ui) => [['Receipt', () => showReceipt(r, P)], ['WhatsApp', () => sendReceipt(r, ui)]],
  };
};

export default function PaymentHistory() {
  const { crm } = useAuth();
  // Student / client dropdown me sabke naam: customers, fee plans aur student logins (sirf unke nahi jinhone pay kiya)
  const [extra, setExtra] = useState([]), [paid, setPaid] = useState([]);
  useEffect(() => {
    const pick = (p, k) => p.then(rows => rows.map(r => r[k])).catch(() => []);
    Promise.all([pick(api('GET', 'customers'), 'business'), pick(api('GET', 'payments'), 'client'), api('GET', 'students').then(d => d.rows.map(r => r.name)).catch(() => []), pick(api('GET', 'payment_history'), 'client')])
      .then(([a, b, c, d]) => { setExtra([...a, ...b, ...c]); setPaid(d); });
  }, []);
  const names = useMemo(() => [...new Set([...extra, ...paid].map(x => String(x || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [extra, paid]);
  const cfg = useMemo(() => makeConfig(crm, names), [crm, names]);
  return <ListPage resource="payment_history" cfg={cfg} />;
}
