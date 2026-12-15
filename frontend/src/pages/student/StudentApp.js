import { useCallback, useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { api } from '../../api';
import { homeOf } from '../../appMode';
import { useAuth } from '../../components/AuthContext';
import './student.css';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const ym = (y, m) => `${y}-${String(m + 1).padStart(2, '0')}`;

export default function StudentApp() {
  const { user, logout } = useAuth();
  const [d, setD] = useState(null), [code, setCode] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [cur, setCur] = useState(() => { const n = new Date(); return [n.getFullYear(), n.getMonth()]; });
  const month = ym(cur[0], cur[1]);
  const load = useCallback(() => api('GET', 'student?month=' + month).then(setD).catch(e => setErr(e.message)), [month]);
  useEffect(() => { if (user && user.role === 'student') load(); }, [load, user]);
  if (!user) return <Navigate to="/" replace />;
  if (user.role !== 'student') return <Navigate to={homeOf(user)} replace />;

  const mark = async () => { setBusy(true); setErr(''); try { await api('POST', 'student/attendance', { code }); await load(); } catch (e) { setErr(e.message); } finally { setBusy(false); } };
  const shift = n => setCur(([y, m]) => { const t = new Date(y, m + n, 1); return [t.getFullYear(), t.getMonth()]; });
  const present = d && d.dates.includes(d.today);
  const first = (new Date(cur[0], cur[1], 1).getDay() + 6) % 7, count = new Date(cur[0], cur[1] + 1, 0).getDate();
  const pct = d && d.classDays ? Math.round(d.dates.length * 100 / d.classDays) : 0;
  const nice = new Date(cur[0], cur[1], 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  return (
    <div className="stp">
      <header className="stp-top"><div><b>{user.name}</b><small>{(d && d.course) || user.course || 'Student'}</small></div><button onClick={logout}>Log out</button></header>
      <main className="stp-main">
        <section className="stp-card stp-hero">
          <h2>Today’s attendance</h2>
          {!d ? <p>{err || 'Loading…'}</p> : present
            ? <div className="stp-done" role="status">✔ Present<small>Marked at {d.markedAt || 'today'}</small></div>
            : <><p>{d.needsCode ? 'Enter the code your trainer wrote on the board.' : 'Tap the button when you reach class.'}</p>{d.needsCode && <input className="stp-code" inputMode="numeric" maxLength="4" placeholder="0000" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} aria-label="Class code" />}<button className="stp-go" onClick={mark} disabled={busy || (d.needsCode && code.length < 4)}>{busy ? 'Marking…' : 'Mark my attendance'}</button></>}
          {d && err && <p className="stp-err" role="alert">{err}</p>}
        </section>
        {d && <section className="stp-card">
          <div className="stp-nav"><button onClick={() => shift(-1)} aria-label="Previous month">‹</button><b>{nice}</b><button onClick={() => shift(1)} aria-label="Next month">›</button></div>
          <div className="stp-stats"><div><b>{d.dates.length}</b><span>Days present</span></div><div><b>{d.classDays}</b><span>Class days</span></div><div><b>{pct}%</b><span>Attendance</span></div></div>
          <div className="stp-cal" style={{ marginTop: 14 }}>
            {DAYS.map(x => <i key={x}>{x}</i>)}
            {Array.from({ length: first }, (_, i) => <span className="e" key={'e' + i} />)}
            {Array.from({ length: count }, (_, i) => { const k = `${month}-${String(i + 1).padStart(2, '0')}`; return <span key={k} className={(d.dates.includes(k) ? 'p ' : '') + (k === d.today ? 't' : '')}>{i + 1}</span>; })}
          </div>
        </section>}
      </main>
    </div>);
}
