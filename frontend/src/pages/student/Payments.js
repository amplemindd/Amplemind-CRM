import { useState } from 'react';
import { printReceipt } from '../../printA4';
import { inr } from './util';

// Print / PDF: institute ka logo, amount in words aur us receipt tak ka balance ke saath
const printOne = (r, fees) => {
  const plans = fees.plans.filter(p => p.for_what === r.for_what), p = plans[0];
  const same = fees.receipts.filter(x => x.for_what === r.for_what).sort((a, b) => (a.paid_iso + a.receipt_no).localeCompare(b.paid_iso + b.receipt_no));
  const upto = same.slice(0, same.findIndex(x => x.receipt_no === r.receipt_no) + 1);
  printReceipt({ receipt_no: r.receipt_no, client: r.client, phone: r.phone, for_what: r.for_what, method: r.method, reference: r.reference, amount: r.amount, paid_on: r.paid_iso },
    { labels: { from: 'Received from', forWhat: 'Course' }, title: 'FEE RECEIPT', sumTitle: 'Fee summary', plan: p ? { total: p.total, paidSoFar: upto.reduce((a, x) => a + x.amount, 0), latest: upto.length === same.length } : null });
};

export default function Payments({ fees, user, att }) {
  const [view, setView] = useState(null);
  if (!fees) return <p className="stp-empty">Loading…</p>;
  const total = fees.plans.reduce((a, p) => a + p.total, 0), paid = fees.plans.reduce((a, p) => a + p.paid, 0), due = Math.max(0, total - paid), pct = total ? Math.min(100, Math.round(paid * 100 / total)) : 0;
  const next = fees.plans.find(p => p.next_due && p.total > p.paid), inst = (att && att.institute && att.institute.name) || 'Institute';
  return (
    <>
      <h1 className="stp-title">Payments</h1>
      <p className="stp-lead">Your fee plan, balance and receipts.</p>
      <section className={'stp-balance ' + (due ? '' : 'clear')}><small>{due ? 'Balance to pay' : 'All fees paid'}</small><b>{inr(due)}</b>
        <div className="stp-bar light"><i style={{ width: pct + '%' }} /></div><span>{inr(paid)} paid of {inr(total)} ({pct}%)</span>
        {next && <p>Next payment <b>{inr(next.next_amount || due)}</b> on <b>{next.next_due}</b></p>}</section>
      <div className="stp-cols even">
        <div className="stp-colA">
      <h2 className="stp-sub">Fee plans</h2>
      {fees.plans.map((p, i) => <section className="stp-card" key={i}><div className="stp-head"><div><b>{p.for_what || 'Fees'}</b><small>Total {inr(p.total)}</small></div><span className={'stp-pill ' + (p.paid >= p.total ? 'ok' : 'warn')}>{p.paid >= p.total ? 'Fully paid' : 'Balance ' + inr(p.total - p.paid)}</span></div>
        <div className="stp-bar"><i style={{ width: Math.min(100, p.total ? Math.round(p.paid * 100 / p.total) : 0) + '%' }} /></div><small>Paid {inr(p.paid)}{p.next_due && p.paid < p.total ? ` · next due ${p.next_due}` : ''}</small></section>)}
      {!fees.plans.length && <section className="stp-card"><p className="stp-empty">No fee plan is linked to your name yet. Please ask the office.</p></section>}
        </div>
        <div className="stp-colB">
      <h2 className="stp-sub">Receipts</h2>
      <section className="stp-card">{fees.receipts.map(r => <div className="stp-line" key={r.receipt_no}><div><b>{r.receipt_no}</b><small>{r.paid_on} · {r.method || 'Payment'}</small></div><div className="stp-end"><b>{inr(r.amount)}</b><button className="stp-link" onClick={() => setView(r)}>View</button></div></div>)}
        {!fees.receipts.length && <p className="stp-empty">No payments received yet.</p>}</section>
        </div>
      </div>
      {view && <div className="stp-modal" onClick={() => setView(null)}><div className="stp-rc" onClick={e => e.stopPropagation()} role="dialog" aria-label="Receipt">
        <h2>{inst}</h2><p className="stp-rt">FEE RECEIPT</p>
        {[['Receipt no', view.receipt_no], ['Date', view.paid_on], ['Received from', user.name], ['Course', view.for_what], ['Payment mode', view.method], ['Reference', view.reference]].filter(r => r[1]).map(([k, v]) => <div className="stp-line" key={k}><span>{k}</span><b>{v}</b></div>)}
        <div className="stp-amt"><span>Amount received</span><b>{inr(view.amount)}</b></div>
        <div className="stp-act"><button className="stp-go small" onClick={() => printOne(view, fees)}>Print / Save PDF</button><button className="stp-go small ghost" onClick={() => setView(null)}>Close</button></div></div></div>}
    </>);
}
