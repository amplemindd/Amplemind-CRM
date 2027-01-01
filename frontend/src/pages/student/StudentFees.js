import { fmtDate, inr } from '../../utils';
import { Bar, Empty, Loading, pctOf, useData } from './shared';

const TONE = { Paid: 'ok', 'Partly paid': 'warn', Pending: 'mut', Overdue: 'bad' };

export default function StudentFees() {
  const [d, err, load] = useData('student/fees');
  if (!d) return <Loading err={err} retry={load} />;
  return (
    <>
      <div className="stp-pagehead"><h1>Payments</h1><p>Your fees, instalments and receipts.</p></div>
      {!d.plans.length ? <Empty icon="wallet" title="No fee plan linked yet">Your fee details will appear here once the institute adds your fee plan. If you have already paid, please ask the institute to check that your phone number is the same in both places.</Empty> : <>
        <div className="stp-stats4 three stp-card">
          <div><b>{inr(d.total)}</b><span>Total fees</span></div>
          <div><b className="ok">{inr(d.paid)}</b><span>Paid</span></div>
          <div><b className={d.pending > 0 ? (d.overdue ? 'bad' : 'warnc') : 'ok'}>{inr(d.pending)}</b><span>Pending</span></div>
        </div>
        {d.nextDue && <div className={'stp-alert' + (d.overdue ? ' bad' : '')} role="status"><b>{d.overdue ? 'Payment overdue' : 'Next payment'}</b><span>{d.nextAmount ? inr(d.nextAmount) + ' · ' : ''}{d.overdue ? 'was due on ' : 'due on '}{fmtDate(d.nextDue)}</span></div>}
        {d.plans.map(p => (
          <section className="stp-card stp-plan" key={p.id}>
            <header><div><h3>{p.title}</h3><small>{[p.plan, p.installments ? p.installments + ' instalments' : ''].filter(Boolean).join(' · ') || 'Fee plan'}</small></div><span className={'stp-chip ' + (TONE[p.state] || 'mut')}>{p.state}</span></header>
            <Bar value={pctOf(p.paid, p.total)} tone={p.pending <= 0 ? 'ok' : p.state === 'Overdue' ? 'bad' : ''} />
            <div className="stp-money three"><div><small>Total</small><b>{inr(p.total)}</b></div><div><small>Paid</small><b>{inr(p.paid)}</b></div><div><small>Pending</small><b>{inr(p.pending)}</b></div></div>
            {p.nextDue && <p className="stp-note">Next instalment: <b>{p.nextAmount ? inr(p.nextAmount) + ' on ' : ''}{fmtDate(p.nextDue)}</b></p>}
            <h4>Receipts</h4>
            {!p.receipts.length ? <p className="stp-muted">No payment received yet.</p> : <ul className="stp-rcpts">
              {p.receipts.map(r => <li key={r.id}><div><b>{inr(r.amount)}</b><small>{fmtDate(r.date)}{r.method ? ' · ' + r.method : ''}{r.reference ? ' · Ref ' + r.reference : ''}</small></div><span className="stp-rno">{r.no}</span></li>)}
            </ul>}
          </section>))}
      </>}
    </>);
}
