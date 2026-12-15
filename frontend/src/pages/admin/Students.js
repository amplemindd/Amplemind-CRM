import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api';
import { EditStudent, StudentResults } from './StudentExtras';
import './students.css';

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const pass = () => { const s = 'abcdefghjkmnpqrstuvwxyz23456789'; return Array.from(window.crypto.getRandomValues(new Uint32Array(8)), n => s[n % s.length]).join(''); };
const blank = () => ({ name: '', phone: '', course: '', username: '', password: pass() });

export default function Students() {
  const [d, setD] = useState(null), [date, setDate] = useState(today()), [q, setQ] = useState(''), [msg, setMsg] = useState(''), [err, setErr] = useState('');
  const [add, setAdd] = useState(false), [f, setF] = useState(blank), [courses, setCourses] = useState([]), [made, setMade] = useState(null), [busy, setBusy] = useState(false), [edit, setEdit] = useState(null), [res, setRes] = useState(null);
  const load = useCallback(() => api('GET', 'students?date=' + date).then(setD).catch(e => setMsg(e.message)), [date]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { api('GET', 'products').then(p => setCourses([...new Set(p.filter(x => x.status !== 'Inactive').map(x => x.name))])).catch(() => {}); }, []);

  const run = (p, ok) => p.then(() => { setMsg(ok || ''); return load(); }).catch(e => setMsg(e.message));
  const create = async e => {
    e.preventDefault(); setBusy(true); setErr('');
    try { await api('POST', 'students', f); setMade(f); setF(blank()); load(); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  if (!d) return <p>{msg || 'Loading…'}</p>;
  const list = d.rows.filter(r => `${r.name} ${r.phone} ${r.username} ${r.course}`.toLowerCase().includes(q.trim().toLowerCase()));
  const present = d.rows.filter(r => r.present).length;
  const text = m => `Your student login\nWebsite: ${window.location.origin}\nUsername: ${m.username}\nPassword: ${m.password}\nOpen the site, log in, and tap "Mark my attendance" when you reach class.`;
  const key = k => ({ value: f[k], onChange: e => setF({ ...f, [k]: e.target.value }) });
  return (
    <div className="stu">
      <div className="phead"><div><h1>Student logins</h1><p>Give each student a login. They mark their own attendance when they reach class.</p></div>
        <button className="btn primary" onClick={() => { setAdd(!add); setMade(null); }}>{add ? 'Close' : 'Add student login'}</button></div>
      {add && <div className="stu-card">
        {made ? <>
          <b>Login created for {made.name}</b>
          <div className="stu-cred">{text(made)}</div>
          <div className="stu-act" style={{ justifyContent: 'flex-start' }}>
            <button className="btn primary" onClick={() => navigator.clipboard.writeText(text(made)).then(() => setMsg('Copied')).catch(() => setMsg('Select the text and copy it'))}>Copy</button>
            <button className="btn tint" onClick={() => window.open('https://wa.me/' + String(made.phone || '').replace(/\D/g, '') + '?text=' + encodeURIComponent(text(made)), '_blank', 'noopener')}>WhatsApp</button>
            <button className="btn" onClick={() => setMade(null)}>Add another</button></div>
        </> : <form onSubmit={create}>
          <div className="stu-form">
            <label>Student name *<input required {...key('name')} /></label>
            <label>Phone<input type="tel" {...key('phone')} /></label>
            <label>Course<select {...key('course')}><option value="">Choose…</option>{courses.map(c => <option key={c}>{c}</option>)}</select></label>
            <label>Username *<input required autoComplete="off" placeholder="e.g. gaurav.gupta" {...key('username')} /></label>
            <label>Password *<input required minLength="6" autoComplete="off" {...key('password')} /></label>
          </div>
          {err && <p className="stu-err" role="alert">{err}</p>}
          <button className="btn primary" style={{ marginTop: 12 }} disabled={busy}>{busy ? 'Creating…' : 'Create login'}</button>
        </form>}
      </div>}
      <div className="stu-card stu-code">
        <div><span>Today’s class code</span><b>{d.code}</b></div>
        <p>Write this code on the board in class. Students enter it when they mark attendance, so they must be in class. It changes every day.</p>
        <label><input type="checkbox" checked={d.requireCode} onChange={e => run(api('POST', 'students/settings', { requireCode: e.target.checked }), e.target.checked ? 'Class code is required' : 'Class code is off')} /> Ask students for the class code</label>
      </div>
      <div className="stu-stats">{[['Students', d.rows.length], ['Present', present], ['Absent', d.rows.length - present]].map(([l, n]) => <div className="stu-card" key={l}><span>{l}</span><b>{n}</b></div>)}</div>
      <div className="stu-tools">
        <input className="grow" placeholder="Search name, phone, course" value={q} onChange={e => setQ(e.target.value)} aria-label="Search students" />
        <label>Attendance date <input type="date" value={date} max={today()} onChange={e => e.target.value && setDate(e.target.value)} /></label>
      </div>
      {msg && <p role="status">{msg}</p>}
      {!list.length ? <div className="stu-card stu-empty">{d.rows.length ? 'No match.' : 'No student logins yet. Tap “Add student login”.'}</div> : <div className="stu-card stu-tw"><table>
        <thead><tr><th>Student</th><th>Course</th><th>Attendance</th><th>This month</th><th>Login</th><th /></tr></thead>
        <tbody>{list.map(r => <tr key={r.id}>
          <td data-l="Student"><span className="stu-who"><b>{r.name}</b><small>{r.username}{r.phone ? ' · ' + r.phone : ''}</small></span></td>
          <td data-l="Course">{r.course || '-'}</td>
          <td data-l="Attendance">{r.present ? <span className="stu-pill on">Present {r.marked_at}</span> : <span className="stu-pill mut">Absent</span>}</td>
          <td data-l="This month">{r.days} / {d.classDays} days</td>
          <td data-l="Login">{r.enabled ? <span className="stu-pill on">Active</span> : <span className="stu-pill off">Disabled</span>}</td>
          <td className="stu-act">
            <button className="btn tint" onClick={() => setRes(r)}>Results</button>
            <button className="btn" onClick={() => setEdit(r)}>Edit</button>
            <button className="btn tint" onClick={() => run(api('POST', `students/${r.id}/mark`, { date, present: !r.present }), r.present ? 'Marked absent' : 'Marked present')}>{r.present ? 'Mark absent' : 'Mark present'}</button>
            <button className="btn" onClick={() => { const p = window.prompt(`New password for ${r.name} (6+ characters)`); if (p) run(api('POST', `students/${r.id}/password`, { password: p }), 'Password changed'); }}>Reset password</button>
            <button className="btn" onClick={() => run(api('POST', `students/${r.id}/enabled`, { enabled: !r.enabled }), r.enabled ? 'Login disabled' : 'Login enabled')}>{r.enabled ? 'Disable' : 'Enable'}</button>
            <button className="btn" onClick={() => window.confirm(`Delete ${r.name} and all attendance? This cannot be undone.`) && run(api('DELETE', 'students/' + r.id), 'Student deleted')}>Delete</button>
          </td></tr>)}</tbody>
      </table></div>}
      {edit && <EditStudent s={edit} courses={courses} close={() => setEdit(null)} saved={() => { setEdit(null); setMsg('Student updated'); load(); }} />}
      {res && <StudentResults s={res} close={() => setRes(null)} />}
    </div>);
}
