import { useState } from 'react';
import { api } from '../../api';

// Hazri: class code (agar admin ne maanga ho) + button
export default function Mark({ d, reload }) {
  const [code, setCode] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const go = async () => { setBusy(true); setErr(''); try { await api('POST', 'student/attendance', { code }); setCode(''); await reload(); } catch (e) { setErr(e.message); } finally { setBusy(false); } };
  if (d.dates.includes(d.today)) return <div className="stp-done" role="status"><b>✔ You are present today</b><small>Marked at {d.markedAt || 'today'}</small></div>;
  return (
    <div className="stp-mark">
      <p>{d.needsCode ? 'Enter the code your trainer wrote on the board.' : 'Tap the button when you reach class.'}</p>
      {d.needsCode && <input className="stp-code" inputMode="numeric" maxLength="4" placeholder="0000" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} aria-label="Class code" />}
      <button className="stp-go" onClick={go} disabled={busy || (d.needsCode && code.length < 4)}>{busy ? 'Marking…' : 'Mark my attendance'}</button>
      {err && <p className="stp-err" role="alert">{err}</p>}
    </div>);
}
