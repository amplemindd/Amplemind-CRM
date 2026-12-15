import { useState } from 'react';
import { api } from '../../api';

// Aaj ki hazri lagane wala card (Home aur Attendance dono me)
export default function MarkCard({ today, markedAt, present, needsCode, onDone }) {
  const [code, setCode] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const mark = async e => {
    e.preventDefault(); setBusy(true); setErr('');
    try { await api('POST', 'student/attendance', { code }); setCode(''); await onDone(); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  const nice = new Date(today + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <section className={'stp-card stp-mark' + (present ? ' done' : '')}>
      <div className="stp-mark-h"><small>{nice}</small><h2>{present ? 'You are present today' : 'Mark today’s attendance'}</h2></div>
      {present ? <div className="stp-done" role="status"><span aria-hidden="true">✔</span><div><b>Present</b><small>Marked at {markedAt || 'today'}</small></div></div> : (
        <form onSubmit={mark}>
          <p>{needsCode ? 'Enter the 4-digit code your trainer wrote on the board.' : 'Tap the button when you reach class.'}</p>
          {needsCode && <input className="stp-code" inputMode="numeric" autoComplete="one-time-code" maxLength="4" placeholder="0000" aria-label="Class code" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} />}
          <button className="stp-go" disabled={busy || (needsCode && code.length < 4)}>{busy ? 'Marking…' : 'Mark my attendance'}</button>
          {err && <p className="stp-err" role="alert">{err}</p>}
        </form>)}
    </section>);
}
