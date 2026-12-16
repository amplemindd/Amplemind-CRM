import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api';
import StudentAssignments from './StudentAssignments';
import StudentFeesAdmin from './StudentFeesAdmin';
import './students.css';

const iso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const pass = () => { const s = 'abcdefghjkmnpqrstuvwxyz23456789'; return Array.from(window.crypto.getRandomValues(new Uint32Array(8)), n => s[n % s.length]).join(''); };
const blank = () => ({ name: '', phone: '', course: '', username: '', password: pass() });

function Results({ s, close, notify }) {
  const [list, setList] = useState(null), [f, setF] = useState({ title: '', marks: '', total: '100', grade: '', date: iso(), remarks: '' }), [err, setErr] = useState('');
  const load = useCallback(() => api('GET', `students/${s.id}/results`).then(setList).catch(e => setErr(e.message)), [s.id]);
  useEffect(() => { load(); }, [load]);
  const k = n => ({ value: f[n], onChange: e => setF({ ...f, [n]: e.target.value }) });
  const save = async e => {
    e.preventDefault(); setErr('');
    try { await api('POST', `students/${s.id}/results`, f); setF({ ...f, title: '', marks: '', grade: '', remarks: '' }); notify('Result added'); load(); } catch (x) { setErr(x.message); }
  };
  return (
    <div className="stu-modal" onClick={close}><div className="stu-sheet" onClick={e => e.stopPropagation()} role="dialog" aria-label="Results">
      <button className="stu-x" onClick={close} aria-label="Close">×</button>
      <h2>Results · {s.name}</h2>
      <form onSubmit={save} className="stu-form">
        <label>Exam / test name *<input required placeholder="e.g. Unit test 1" {...k('title')} /></label>
        <label>Date *<input type="date" required {...k('date')} /></label>
        <label>Marks obtained *<input type="number" step="0.01" min="0" required {...k('marks')} /></label>
        <label>Out of *<input type="number" step="0.01" min="1" required {...k('total')} /></label>
        <label>Grade<input maxLength="12" {...k('grade')} /></label>
        <label>Remarks<input maxLength="255" {...k('remarks')} /></label>
        <button className="btn primary">Add result</button>
      </form>
      {err && <p className="stu-err" role="alert">{err}</p>}
      {list && list.map(r => <div className="stu-res" key={r.id}><div><b>{r.title}</b><small>{r.exam_date.split('-').reverse().join('-')}{r.remarks ? ' · ' + r.remarks : ''}</small></div><span>{r.marks}/{r.total}{r.grade ? ' · ' + r.grade : ''}</span>
        <button className="btn" onClick={() => window.confirm('Delete this result?') && api('DELETE', 'students/results/' + r.id).then(load).catch(x => setErr(x.message))}>Delete</button></div>)}
      {list && !list.length && <p className="stu-empty">No results added yet.</p>}
    </div></div>);
}

function AddStudent({ courses, close, done }) {
  const [f, setF] = useState(blank), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [made, setMade] = useState(null);
  const k = n => ({ value: f[n], onChange: e => setF({ ...f, [n]: e.target.value }) });
  const create = async e => { e.preventDefault(); setBusy(true); setErr(''); try { await api('POST', 'students', f); setMade(f); done(); } catch (x) { setErr(x.message); } finally { setBusy(false); } };
  const text = m => `Your student login\nWebsite: ${window.location.origin}\nUsername: ${m.username}\nPassword: ${m.password}\nOpen the site, log in, enter the class code and tap "Mark my attendance" when you reach class.`;
  return (
    <div className="stu-modal" onClick={close}><div className="stu-sheet" onClick={e => e.stopPropagation()} role="dialog" aria-label="Add student login">
      <button className="stu-x" onClick={close} aria-label="Close">×</button>
      {made ? <>
        <h2>Login created ✔</h2><p className="stu-sub">Send these details to {made.name}. The password is not shown again.</p>
        <div className="stu-cred">{text(made)}</div>
        <div className="stu-actions">
          <button className="btn primary" onClick={() => navigator.clipboard.writeText(text(made)).catch(() => {})}>Copy</button>
          <button className="btn tint" onClick={() => window.open('https://wa.me/' + String(made.phone || '').replace(/\D/g, '') + '?text=' + encodeURIComponent(text(made)), '_blank', 'noopener')}>WhatsApp</button>
          <button className="btn" onClick={() => { setMade(null); setF(blank()); }}>Add another</button></div>
      </> : <>
        <h2>Add student login</h2>
        <form onSubmit={create} className="stu-form">
          <label>Student name *<input required {...k('name')} /></label>
          <label>Phone<input type="tel" {...k('phone')} /></label>
          <label>Course<select {...k('course')}><option value="">Choose…</option>{courses.map(c => <option key={c}>{c}</option>)}</select></label>
          <label>Username *<input required autoComplete="off" placeholder="e.g. riya.patil" {...k('username')} /></label>
          <label>Password *<input required minLength="6" autoComplete="off" {...k('password')} /></label>
          {err && <p className="stu-err" role="alert">{err}</p>}
          <button className="btn primary" disabled={busy}>{busy ? 'Creating…' : 'Create login'}</button>
        </form></>}
    </div></div>);
}

// Registration link: institute ye link students ko bhejta hai (WhatsApp / board par). Student isi se register karta hai.
function JoinCard({ d, run }) {
  const url = `${window.location.origin}/student-portal/${d.token}`;
  const text = `Register for the student portal and log in here:\n${url}`;
  const [copied, setCopied] = useState(false);
  const copy = () => navigator.clipboard.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); }).catch(() => window.prompt('Copy this link', url));
  return (
    <div className="stu-card stu-join">
      <div><b>Student registration link</b><small>Share it with students. They register themselves, then you approve them here.</small></div>
      <div className="stu-linkrow"><input readOnly value={url} aria-label="Student registration link" onFocus={e => e.target.select()} />
        <button className="btn primary" onClick={copy}>{copied ? 'Copied ✔' : 'Copy link'}</button>
        <button className="btn tint" onClick={() => window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener')}>WhatsApp</button></div>
      <label className="stu-auto"><input type="checkbox" checked={d.autoApprove} onChange={e => run(api('POST', 'students/settings', { autoApprove: e.target.checked }), e.target.checked ? 'New students are approved automatically' : 'New students now wait for your approval')} />
        <span>Approve new registrations automatically <small>Off is safer: anyone with the link could otherwise see fees linked to a name or phone number.</small></span></label>
    </div>);
}

// Courses: sirf yahi courses registration, Add student aur Assignments me dikhte hain
function CoursesTab({ list, run }) {
  const [v, setV] = useState('');
  const save = (next, ok) => run(api('POST', 'students/settings', { regCourses: next }), ok);
  const add = e => {
    e.preventDefault();
    const n = v.trim().replace(/\s+/g, ' ');
    if (!n) return;
    if (list.some(c => c.toLowerCase() === n.toLowerCase())) return run(Promise.reject(new Error('This course is already in the list')));
    save([...list, n], 'Course added'); setV('');
  };
  return (
    <div className="stu-card stu-courses">
      <div><b>Courses</b><small>Students choose from these courses when they register. The same list is used for Add student login and Assignments.</small></div>
      <form className="stu-linkrow" onSubmit={add}>
        <input value={v} onChange={e => setV(e.target.value)} maxLength={160} placeholder="Add a course, e.g. Full Stack Developer" aria-label="New course name" />
        <button className="btn primary" disabled={!v.trim()}>Add course</button>
      </form>
      {list.length ? <ul className="stu-clist">{list.map(c => <li key={c}><span>{c}</span>
        <button className="btn" aria-label={`Remove ${c}`} onClick={() => window.confirm(`Remove “${c}” from the list? Students already in this course are not changed.`) && save(list.filter(x => x !== c), 'Course removed')}>Remove</button></li>)}</ul>
        : <p className="stu-empty">No courses yet. Registration will not ask for a course until you add one.</p>}
    </div>);
}

export default function Students() {
  const [tab, setTab] = useState('students'), [d, setD] = useState(null), [date, setDate] = useState(iso()), [q, setQ] = useState(''), [flt, setFlt] = useState('all'), [msg, setMsg] = useState('');
  const [adding, setAdding] = useState(false), [addTask, setAddTask] = useState(false), [resFor, setResFor] = useState(null), [feesFor, setFeesFor] = useState(null);
  const load = useCallback(() => api('GET', 'students?date=' + date).then(setD).catch(e => setMsg(e.message)), [date]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (!msg) return undefined; const t = setTimeout(() => setMsg(''), 3500); return () => clearTimeout(t); }, [msg]);
  const run = (p, ok) => p.then(() => { setMsg(ok || ''); return load(); }).catch(e => setMsg(e.message));
  if (!d) return <p>{msg || 'Loading…'}</p>;
  const courses = d.regCourses || [];
  const approved = d.rows.filter(r => !r.pending), pend = d.rows.length - approved.length, present = d.rows.filter(r => r.present).length, off = d.rows.filter(r => !r.enabled && !r.pending).length;
  const test = { all: () => true, pending: r => r.pending, present: r => r.present, absent: r => !r.present && r.enabled, off: r => !r.enabled && !r.pending }[flt];
  const list = d.rows.filter(test).filter(r => `${r.name} ${r.phone} ${r.username} ${r.course}`.toLowerCase().includes(q.trim().toLowerCase()));
  const shut = e => { const el = e.currentTarget.closest('details'); if (el) el.open = false; };
  return (
    <div className="stu">
      <div className="phead"><div><h1>Students</h1><p>Logins, daily attendance, results and assignments in one place.</p></div>
        {tab === 'students' ? <button className="btn primary" onClick={() => setAdding(true)}>+ Add student login</button> : tab === 'tasks' ? <button className="btn primary" onClick={() => setAddTask(true)}>+ New assignment</button> : null}</div>
      <div className="stu-seg" role="tablist">{[['students', 'Students'], ['tasks', 'Assignments'], ['courses', 'Courses']].map(([k, n]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{n}</button>)}</div>
      {msg && <div className="stu-toast" role="status">{msg}</div>}
      {tab === 'courses' ? <CoursesTab list={courses} run={run} /> : tab === 'tasks' ? <StudentAssignments courses={courses} adding={addTask} setAdding={setAddTask} notify={setMsg} /> : <>
        <JoinCard d={d} run={run} />
        <div className="stu-top">
          <div className="stu-stats">{[['Students', approved.length, 'blue'], ['Present', present, 'green'], ['Absent', approved.length - present - off, 'amber']].map(([l, n, c]) => <div className="stu-card stu-stat" key={l}><i className={c} /><span>{l}</span><b>{n}</b></div>)}</div>
          <div className="stu-codebox"><span>Today’s class code</span><b>{d.code}</b><small>Write it on the board. It changes every day.</small>
            <label className="stu-switch"><input type="checkbox" checked={d.requireCode} onChange={e => run(api('POST', 'students/settings', { requireCode: e.target.checked }), e.target.checked ? 'Class code is now required' : 'Class code is off')} /><i /><em>Students must enter the code</em></label></div>
        </div>
        <div className="stu-tools">
          <input className="grow" placeholder="Search name, phone, course" value={q} onChange={e => setQ(e.target.value)} aria-label="Search students" />
          <label className="stu-date">Date <input type="date" value={date} max={iso()} onChange={e => e.target.value && setDate(e.target.value)} /></label>
        </div>
        <div className="stu-chips">{[['all', 'All', d.rows.length], ...(pend ? [['pending', 'Pending approval', pend]] : []), ['present', 'Present', present], ['absent', 'Absent', approved.length - present - off], ['off', 'Disabled', off]].map(([k, n, c]) => <button key={k} className={flt === k ? 'on' : ''} onClick={() => setFlt(k)}>{n} <b>{c}</b></button>)}</div>
        {!list.length ? <div className="stu-card stu-empty">{d.rows.length ? 'No student matches this filter.' : 'No students yet. Share the registration link above, or tap “Add student login”.'}</div> : <div className="stu-card stu-tw"><table>
          <thead><tr><th>Student</th><th>Course</th><th>Attendance</th><th>This month</th><th>Login</th><th /></tr></thead>
          <tbody>{list.map(r => { const mp = d.classDays ? Math.min(100, Math.round(r.days * 100 / d.classDays)) : 0; return <tr key={r.id} className={r.enabled || r.pending ? '' : 'dim'}>
            <td data-l="Student"><div className="stu-who"><i>{r.name.charAt(0).toUpperCase()}</i><div><b>{r.name}</b><small>{r.username}{r.phone ? ' · ' + r.phone : ''}</small></div></div></td>
            <td data-l="Course">{r.course ? <span className="stu-chip">{r.course}</span> : '-'}</td>
            <td data-l="Attendance">{r.pending ? <span className="stu-pill mut">Not started</span> : r.present ? <span className="stu-pill on">Present · {r.marked_at}</span> : <span className="stu-pill mut">Absent</span>}</td>
            <td data-l="This month"><div className="stu-mo"><div className="stu-meter"><i style={{ width: mp + '%' }} /></div><small>{r.days} / {d.classDays} days</small></div></td>
            <td data-l="Login">{r.pending ? <span className="stu-pill wait">Pending</span> : r.enabled ? <span className="stu-pill on">Active</span> : <span className="stu-pill off">Disabled</span>}</td>
            <td className="stu-act">
              {r.pending ? <>
                <button className="btn primary" onClick={() => run(api('POST', `students/${r.id}/approve`), `${r.name} approved`)}>Approve</button>
                <button className="btn" onClick={() => window.confirm(`Reject ${r.name}? The registration will be deleted.`) && run(api('DELETE', 'students/' + r.id), 'Registration rejected')}>Reject</button>
              </> : <>
              <button className="btn tint" onClick={() => run(api('POST', `students/${r.id}/mark`, { date, present: !r.present }), r.present ? 'Marked absent' : 'Marked present')}>{r.present ? 'Mark absent' : 'Mark present'}</button>
              <button className="btn" onClick={() => setResFor(r)}>Marks</button>
              <button className="btn" onClick={() => setFeesFor(r)}>Fees</button>
              <details className="stu-more"><summary className="btn">More ▾</summary><div className="stu-menu">
                <button onClick={e => { shut(e); const p = window.prompt(`New password for ${r.name} (6+ characters)`); if (p) run(api('POST', `students/${r.id}/password`, { password: p }), 'Password changed'); }}>Reset password</button>
                <button onClick={e => { shut(e); run(api('POST', `students/${r.id}/enabled`, { enabled: !r.enabled }), r.enabled ? 'Login disabled' : 'Login enabled'); }}>{r.enabled ? 'Disable login' : 'Enable login'}</button>
                <button className="red" onClick={e => { shut(e); window.confirm(`Delete ${r.name} and all attendance? This cannot be undone.`) && run(api('DELETE', 'students/' + r.id), 'Student deleted'); }}>Delete student</button>
              </div></details></>}</td></tr>; })}</tbody>
        </table></div>}
      </>}
      {adding && <AddStudent courses={courses} close={() => setAdding(false)} done={load} />}
      {feesFor && <StudentFeesAdmin s={feesFor} courses={courses} close={() => setFeesFor(null)} notify={setMsg} />}
      {resFor && <Results s={resFor} close={() => setResFor(null)} notify={setMsg} />}
    </div>);
}
