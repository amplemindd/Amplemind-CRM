import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api';
import { printReceipt } from '../../printA4';
import { fmtDate, inr } from '../../utils';

const MODES = ['Cash', 'UPI', 'Card', 'Net banking', 'Bank transfer', 'Cheque', 'Other'];

// Receipt: us receipt tak ka total paid bhi chhapta hai
const printOne = (r, p, st) => {
  const asc = [...p.receipts].sort((a, b) => (a.paid_on + String(a.id).padStart(9, '0')).localeCompare(b.paid_on + String(b.id).padStart(9, '0')));
  const upto = asc.slice(0, asc.findIndex(x => x.id === r.id) + 1);
  printReceipt({ receipt_no: r.receipt_no, client: st.name, phone: st.phone, for_what: p.for_what, method: r.method, reference: r.reference, amount: r.amount, paid_on: r.paid_on },
    { labels: { from: 'Received from', forWhat: 'Course' }, title: 'FEE RECEIPT', sumTitle: 'Fee summary',
      plan: { total: p.total, paidSoFar: upto.reduce((a, x) => a + x.amount, 0), plan: p.plan, installments: p.installments, next_due: p.next_due, next_amount: p.next_amount, latest: upto.length === asc.length } });
};

// Admin: ek student ki fees, payment lena aur receipt nikalna, sab ek hi jagah
export default function StudentFeesAdmin({ s, courses, close, notify }) {
  const [d, setD] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [np, setNp] = useState(null), [rc, setRc] = useState(null);
  const load = useCallback(() => api('GET', `students/${s.id}/fees`).then(setD).catch(e => setErr(e.message)), [s.id]);
  useEffect(() => { load(); }, [load]);
  const run = async (fn, ok) => { setBusy(true); setErr(''); try { await fn(); if (ok) notify(ok); await load(); } catch (e) { setErr(e.message); } setBusy(false); };
  const total = d ? d.plans.reduce((a, p) => a + p.total, 0) : 0, paid = d ? d.plans.reduce((a, p) => a + p.paid, 0) : 0;

  const createPlan = e => { e.preventDefault(); run(async () => {
    if (!(Number(np.total) > 0)) throw new Error('Enter the total fees');
    await api('POST', 'payments', { client: s.name, phone: s.phone || '', for_what: np.for_what || s.course || 'Course fees', total: Number(np.total), paid: 0, status: 'Pending', installments: np.installments || null, next_due: np.next_due || null, next_amount: np.next_amount || null, method: 'Cash', auto_reminder: 'On', remind_before: 2 });
    setNp(null);
  }, 'Fee plan created'); };
  const receive = e => { e.preventDefault(); run(async () => {
    const x = await api('POST', `payments/${rc.plan.id}/receive`, { amount: Number(rc.amount), method: rc.method, reference: rc.reference, next_due: rc.next_due || null });
    setRc(null); notify('Payment saved. Receipt ' + x.receipt);
  }); };

  return (
    <div className="stu-modal" onClick={close}><div className="stu-sheet" onClick={e => e.stopPropagation()} role="dialog" aria-label="Fees">
      <button className="stu-x" onClick={close} aria-label="Close">×</button>
      <h2>Fees · {s.name}</h2>
      {!s.phone && <p className="stu-err">This student has no phone number. Fees are matched by name or phone, so add the phone in the student record if the name differs.</p>}
      {!d ? <p className="stu-empty">{err || 'Loading…'}</p> : <>
        {d.plans.length > 0 && <div className="stu-stats" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}><div className="stu-card stu-stat"><span>Total</span><b style={{ fontSize: 20 }}>{inr(total)}</b></div><div className="stu-card stu-stat"><span>Paid</span><b style={{ fontSize: 20 }}>{inr(paid)}</b></div><div className="stu-card stu-stat"><span>Pending</span><b style={{ fontSize: 20 }}>{inr(Math.max(0, total - paid))}</b></div></div>}
        {d.plans.map(p => (
          <div className="stu-sub-row" key={p.id}>
            <div className="stu-sub-top"><div><b>{p.for_what || 'Fees'}</b><br /><small>{inr(p.paid)} of {inr(p.total)}{p.next_due && p.paid < p.total ? ' · next due ' + fmtDate(p.next_due) : ''}</small></div>
              {p.paid < p.total && <button className="btn primary" onClick={() => { setRc({ plan: p, amount: p.next_amount || Math.max(0, p.total - p.paid), method: 'UPI', reference: '', next_due: '' }); setErr(''); }}>Receive payment</button>}</div>
            {p.receipts.map(r => <div className="stu-res" key={r.id}><div><b>{r.receipt_no}</b><small>{fmtDate(r.paid_on)} · {r.method || 'Payment'}</small></div><span>{inr(r.amount)}</span><button className="btn" onClick={() => printOne(r, p, d.student)}>Receipt</button></div>)}
            {!p.receipts.length && <small>No payment received yet.</small>}
          </div>))}
        {!d.plans.length && !np && <p className="stu-empty">No fee plan for this student yet.</p>}

        {rc && <form className="stu-form" onSubmit={receive}>
          <h3 style={{ gridColumn: '1/-1', margin: 0 }}>Receive payment · {rc.plan.for_what}</h3>
          <label>Amount (₹) *<input required type="number" min="1" step="0.01" value={rc.amount} onChange={e => setRc({ ...rc, amount: e.target.value })} /></label>
          <label>Mode<select value={rc.method} onChange={e => setRc({ ...rc, method: e.target.value })}>{MODES.map(m => <option key={m}>{m}</option>)}</select></label>
          <label>Reference / UTR<input value={rc.reference} onChange={e => setRc({ ...rc, reference: e.target.value })} /></label>
          <label>Next instalment date<input type="date" value={rc.next_due} onChange={e => setRc({ ...rc, next_due: e.target.value })} /></label>
          <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save and make receipt'}</button></form>}

        {np ? <form className="stu-form" onSubmit={createPlan}>
          <h3 style={{ gridColumn: '1/-1', margin: 0 }}>New fee plan</h3>
          <label>Course<select value={np.for_what} onChange={e => setNp({ ...np, for_what: e.target.value })}><option value="">{s.course || 'Choose…'}</option>{courses.map(c => <option key={c}>{c}</option>)}</select></label>
          <label>Total fees (₹) *<input required type="number" min="1" value={np.total} onChange={e => setNp({ ...np, total: e.target.value })} /></label>
          <label>Instalments<input type="number" min="1" value={np.installments} onChange={e => setNp({ ...np, installments: e.target.value })} /></label>
          <label>First due date<input type="date" value={np.next_due} onChange={e => setNp({ ...np, next_due: e.target.value })} /></label>
          <label>First instalment (₹)<input type="number" min="1" value={np.next_amount} onChange={e => setNp({ ...np, next_amount: e.target.value })} /></label>
          <button className="btn primary" disabled={busy}>Create plan</button></form>
          : <button className="btn tint" style={{ marginTop: 12 }} onClick={() => { setNp({ for_what: '', total: '', installments: '', next_due: '', next_amount: '' }); setErr(''); }}>+ New fee plan</button>}
        {err && <p className="stu-err" role="alert">{err}</p>}
      </>}
    </div></div>);
}
