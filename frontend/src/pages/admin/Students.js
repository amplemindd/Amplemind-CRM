import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api';
import Icon from '../../components/Icon';
import { useUI } from '../../components/UI';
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
        <button className="btn" onClick={() => window.confirm('Delete this result? You can restore it from Recently deleted for 30 days.') && api('DELETE', 'students/results/' + r.id).then(load).catch(x => setErr(x.message))}>Delete</button></div>)}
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

// Registration link: ek line me (copy / WhatsApp) + auto-approve switch. Institute ye link students ko bhejta hai.
function ShareBar({ d, run }) {
  const url = `${window.location.origin}/student-login/${d.token}`;
  const text = `Register for the student portal and log in here:\n${url}`;
  const [copied, setCopied] = useState(false);
  const copy = () => navigator.clipboard.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); }).catch(() => window.prompt('Copy this link', url));
  return (
    <section className="sx-share" aria-label="Student registration link">
      <div className="sx-share-t"><span className="sx-ic"><Icon name="userplus" /></span><div><b>Registration link</b><small>Students register themselves, then you approve them.</small></div></div>
      <div className="sx-url" title={url}><Icon name="clip" /><input readOnly value={url} aria-label="Student registration link" onFocus={e => e.target.select()} /></div>
      <div className="sx-share-a">
        <button type="button" className="btn primary sm" onClick={copy}><Icon name={copied ? 'check' : 'copy'} />{copied ? 'Copied' : 'Copy'}</button>
        <button type="button" className="btn sm" onClick={() => window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener')}>WhatsApp</button>
      </div>
      <label className="sx-auto" title="Off is safer: anyone with the link could otherwise see fees linked to a name or phone number.">
        <input type="checkbox" role="switch" checked={d.autoApprove} onChange={e => run(api('POST', 'students/settings', { autoApprove: e.target.checked }), e.target.checked ? 'New students are approved automatically' : 'New students now wait for your approval')} /><i />
        <span>Auto-approve</span>
      </label>
    </section>);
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

const COLORS = ['#2557d6', '#0f766e', '#a8326a', '#b45309', '#6d3fc0', '#0e7490', '#b3261e', '#4d7c0f'];
const colorOf = t => { let h = 0; String(t || '').split('').forEach(c => { h = (h * 31 + c.charCodeAt(0)) >>> 0; }); return COLORS[h % COLORS.length]; };
const shiftDay = (day, n) => { const [y, m, dd] = day.split('-').map(Number), t = new Date(y, m - 1, dd + n); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
const niceDay = day => { const [y, m, dd] = day.split('-').map(Number); return new Date(y, m - 1, dd).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }); };
const SORTS = { new: ['Newest first', () => 0], name: ['Name A–Z', (a, b) => a.name.localeCompare(b.name)], low: ['Attendance: low first', (a, b) => a.days - b.days], high: ['Attendance: high first', (a, b) => b.days - a.days] };

export default function Students() {
  const ui = useUI();
  const [tab, setTab] = useState('students'), [d, setD] = useState(null), [date, setDate] = useState(iso()), [q, setQ] = useState(''), [flt, setFlt] = useState('all'), [msg, setMsg] = useState(''), [course, setCourse] = useState(''), [sort, setSort] = useState('new');
  const [adding, setAdding] = useState(false), [addTask, setAddTask] = useState(false), [resFor, setResFor] = useState(null), [feesFor, setFeesFor] = useState(null), [copiedCode, setCopiedCode] = useState(false);
  const load = useCallback(() => api('GET', 'students?date=' + date).then(setD).catch(e => setMsg(e.message)), [date]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (!msg) return undefined; const t = setTimeout(() => setMsg(''), 3500); return () => clearTimeout(t); }, [msg]);
  // "More" menu: bahar click karne par band
  useEffect(() => {
    const off = e => document.querySelectorAll('details.stu-more[open]').forEach(el => { if (!el.contains(e.target) || e.target === el) el.open = false; });
    document.addEventListener('mousedown', off); document.addEventListener('touchstart', off);
    return () => { document.removeEventListener('mousedown', off); document.removeEventListener('touchstart', off); };
  }, []);
  const run = (p, ok) => p.then(() => { setMsg(ok || ''); return load(); }).catch(e => setMsg(e.message));
  if (!d) return <p>{msg || 'Loading…'}</p>;

  const courses = d.regCourses || [], today = iso();
  const approved = d.rows.filter(r => !r.pending), pend = d.rows.length - approved.length, present = d.rows.filter(r => r.present).length, off = d.rows.filter(r => !r.enabled && !r.pending).length;
  const absent = Math.max(0, approved.length - present - off), active = approved.length - off;
  const test = { all: () => true, pending: r => r.pending, present: r => r.present, absent: r => !r.present && r.enabled && !r.pending, off: r => !r.enabled && !r.pending }[flt];
  const list = d.rows.filter(test).filter(r => (!course || r.course === course) && `${r.name} ${r.phone} ${r.username} ${r.course}`.toLowerCase().includes(q.trim().toLowerCase())).sort(SORTS[sort][1]);
  const shut = e => { const el = e.currentTarget.closest('details'); if (el) el.open = false; };
  const isToday = date === today, pct = active ? Math.round(present * 100 / active) : 0;
  const copyCode = () => navigator.clipboard.writeText(String(d.code)).then(() => { setCopiedCode(true); setTimeout(() => setCopiedCode(false), 1500); }).catch(() => {});
  const copyLink = () => navigator.clipboard.writeText(`${window.location.origin}/student-login/${d.token}`).then(() => setMsg('Registration link copied')).catch(() => {});
  const resetPw = async r => { const v = await ui.ask('Reset password', [{ name: 'password', label: `New password for ${r.name}`, required: true, placeholder: 'At least 6 characters' }], 'Change password'); if (v && v.password) run(api('POST', `students/${r.id}/password`, { password: v.password }), 'Password changed'); };
  const del = async (r, pendingOne) => { if (await ui.confirm(pendingOne ? `Reject ${r.name}? The registration will move to Recently deleted for 30 days.` : `Delete ${r.name} and all attendance? You can restore it from Recently deleted for 30 days.`, pendingOne ? 'Reject' : 'Delete')) run(api('DELETE', 'students/' + r.id), pendingOne ? 'Registration rejected' : 'Student deleted'); };

  const tiles = [
    ['Students', approved.length, 'users', 'blue', `${active} active${off ? ' · ' + off + ' disabled' : ''}`],
    [isToday ? 'Present today' : 'Present', present, 'check', 'green', active ? `${pct}% of active students` : 'No students yet'],
    [isToday ? 'Absent today' : 'Absent', absent, 'clock', 'amber', absent ? 'Tap a row to mark present' : 'Everyone is present'],
  ];

  return (
    <div className="stu sx">
      <div className="phead"><div><h1>Students</h1><p>Logins, daily attendance, marks, fees and assignments in one place.</p></div>
        {tab === 'students' ? <button className="btn primary" onClick={() => setAdding(true)}><Icon name="plus" />Add student login</button> : tab === 'tasks' ? <button className="btn primary" onClick={() => setAddTask(true)}><Icon name="plus" />New assignment</button> : null}</div>
      <div className="stu-seg" role="tablist">{[['students', 'Students', approved.length], ['tasks', 'Assignments', null], ['courses', 'Courses', courses.length]].map(([k, n, c]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{n}{c ? <em>{c}</em> : null}</button>)}</div>
      {msg && <div className="stu-toast" role="status"><Icon name="check" />{msg}</div>}
      {tab === 'courses' ? <CoursesTab list={courses} run={run} /> : tab === 'tasks' ? <StudentAssignments courses={courses} adding={addTask} setAdding={setAddTask} notify={setMsg} /> : <>
        {pend > 0 && <div className="sx-pend" role="status"><span className="sx-ic"><Icon name="userplus" /></span><div><b>{pend} new registration{pend > 1 ? 's' : ''} waiting for approval</b><small>They cannot log in until you approve them.</small></div>
          <button className="btn primary sm" onClick={() => { setFlt('pending'); setQ(''); setCourse(''); }}>Review now</button></div>}

        <div className="sx-top">
          {tiles.map(([l, n, ic, c, sub]) => <div className={'sx-tile ' + c} key={l}><span className="sx-ti"><Icon name={ic} /></span><div><small>{l}</small><b>{n}</b><em>{sub}</em></div></div>)}
          <div className="sx-code">
            <div className="sx-code-h"><span>Today’s class code</span><button type="button" onClick={copyCode} aria-label="Copy class code">{copiedCode ? 'Copied' : 'Copy'}</button></div>
            <div className="sx-digits" aria-label={'Class code ' + String(d.code).split('').join(' ')}>{String(d.code).split('').map((c, i) => <b key={i}>{c}</b>)}</div>
            <small>Write it on the board. It changes every day.</small>
            <label className="stu-switch"><input type="checkbox" role="switch" checked={d.requireCode} onChange={e => run(api('POST', 'students/settings', { requireCode: e.target.checked }), e.target.checked ? 'Class code is now required' : 'Class code is off')} /><i /><em>Students must enter the code</em></label>
          </div>
        </div>

        <ShareBar d={d} run={run} />

        <div className="sx-bar">
          <label className="sx-search"><Icon name="search" /><input type="search" placeholder="Search name, phone, username or course" value={q} onChange={e => setQ(e.target.value)} aria-label="Search students" />{q && <button type="button" aria-label="Clear search" onClick={() => setQ('')}><Icon name="x" /></button>}</label>
          {courses.length > 0 && <select className="sx-sel" aria-label="Filter by course" value={course} onChange={e => setCourse(e.target.value)}><option value="">All courses</option>{courses.map(c => <option key={c}>{c}</option>)}</select>}
          <select className="sx-sel" aria-label="Sort students" value={sort} onChange={e => setSort(e.target.value)}>{Object.entries(SORTS).map(([k, [n]]) => <option key={k} value={k}>{n}</option>)}</select>
          <div className="sx-date" role="group" aria-label="Attendance date">
            <button type="button" aria-label="Previous day" onClick={() => setDate(shiftDay(date, -1))}>‹</button>
            <label><span>{isToday ? 'Today' : niceDay(date)}</span><input type="date" value={date} max={today} onChange={e => e.target.value && setDate(e.target.value)} aria-label="Pick date" /></label>
            <button type="button" aria-label="Next day" disabled={isToday} onClick={() => setDate(shiftDay(date, 1))}>›</button>
          </div>
        </div>
        <div className="sx-chips" role="tablist" aria-label="Filter">{[['all', 'All', d.rows.length], ...(pend ? [['pending', 'Pending approval', pend]] : []), ['present', 'Present', present], ['absent', 'Absent', absent], ['off', 'Disabled', off]].map(([k, n, c]) => <button key={k} role="tab" aria-selected={flt === k} className={flt === k ? 'on' : ''} onClick={() => setFlt(k)}>{n} <b>{c}</b></button>)}</div>

        {!list.length ? (d.rows.length ? (
          <div className="sx-empty"><span><Icon name="search" /></span><h3>No student matches</h3><p>Try a different search or filter.</p><button className="btn sm" onClick={() => { setQ(''); setFlt('all'); setCourse(''); }}>Clear filters</button></div>
        ) : (
          <div className="sx-empty"><span><Icon name="users" /></span><h3>No students yet</h3><p>Share the registration link so students can sign up themselves, or create a login for them.</p>
            <div className="sx-empty-a"><button className="btn primary" onClick={copyLink}><Icon name="copy" />Copy registration link</button><button className="btn" onClick={() => setAdding(true)}><Icon name="plus" />Add student login</button></div></div>
        )) : <div className="sx-tw"><table>
          <thead><tr><th>Student</th><th>Course</th><th>{isToday ? 'Today' : niceDay(date)}</th><th>This month</th><th>Login</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{list.map(r => { const mp = d.classDays ? Math.min(100, Math.round(r.days * 100 / d.classDays)) : 0, tone = mp >= 75 ? 'g' : mp >= 50 ? 'a' : 'r'; return <tr key={r.id} className={r.enabled || r.pending ? '' : 'dim'}>
            <td data-l="Student"><div className="stu-who">{r.photo ? <img src={r.photo} alt="" /> : <i style={{ background: colorOf(r.name) }}>{r.name.charAt(0).toUpperCase()}</i>}<div><b>{r.name}</b><small title={r.username + (r.phone ? ' · ' + r.phone : '')}>{r.username}{r.phone ? ' · ' + r.phone : ''}</small></div></div></td>
            <td data-l="Course">{r.course ? <span className="stu-chip" title={r.course}>{r.course}</span> : <span className="sx-dash">–</span>}</td>
            <td data-l="Attendance">{r.pending ? <span className="stu-pill mut">Not started</span> : r.present ? <span className="stu-pill on">Present · {r.marked_at}</span> : <span className="stu-pill mut">Absent</span>}</td>
            <td data-l="This month">{r.pending ? <span className="sx-dash">–</span> : <div className="sx-mo"><div className={'sx-meter ' + tone}><i style={{ width: mp + '%' }} /></div><small><b>{mp}%</b> · {r.days}/{d.classDays} days</small></div>}</td>
            <td data-l="Login">{r.pending ? <span className="stu-pill wait">Pending</span> : r.enabled ? <span className="stu-pill on">Active</span> : <span className="stu-pill off">Disabled</span>}</td>
            <td className="stu-act"><div className="sx-acts">
              {r.pending ? <>
                <button className="btn primary sm" onClick={() => run(api('POST', `students/${r.id}/approve`), `${r.name} approved`)}><Icon name="check" />Approve</button>
                <button className="btn sm" onClick={() => del(r, true)}>Reject</button>
              </> : <>
              <button className={'sx-pres' + (r.present ? ' on' : '')} title={r.present ? 'Marked present. Click to mark absent' : 'Mark present'} aria-pressed={r.present} onClick={() => run(api('POST', `students/${r.id}/mark`, { date, present: !r.present }), r.present ? 'Marked absent' : 'Marked present')}><Icon name="check" />{r.present ? 'Present' : 'Mark present'}</button>
              <button className="btn sm" title="Marks" aria-label={`Marks for ${r.name}`} onClick={() => setResFor(r)}><Icon name="chart" /><span className="lbl">Marks</span></button>
              <button className="btn sm" title="Fees" aria-label={`Fees for ${r.name}`} onClick={() => setFeesFor(r)}><Icon name="rupee" /><span className="lbl">Fees</span></button>
              <details className="stu-more"><summary className="btn sm" aria-label={`More actions for ${r.name}`}><svg className="sx-dots" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="5" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="12" cy="19" r="2" /></svg><span className="sx-mlbl">More</span></summary><div className="stu-menu">
                <button onClick={e => { shut(e); resetPw(r); }}><Icon name="key" />Reset password</button>
                <button onClick={e => { shut(e); run(api('POST', `students/${r.id}/enabled`, { enabled: !r.enabled }), r.enabled ? 'Login disabled' : 'Login enabled'); }}><Icon name="lock" />{r.enabled ? 'Disable login' : 'Enable login'}</button>
                <button className="red" onClick={e => { shut(e); del(r, false); }}><Icon name="trash" />Delete student</button>
              </div></details></>}</div></td></tr>; })}</tbody>
        </table><p className="sx-foot">Showing {list.length} of {d.rows.length} student{d.rows.length === 1 ? '' : 's'}</p></div>}
      </>}
      {adding && <AddStudent courses={courses} close={() => setAdding(false)} done={load} />}
      {feesFor && <StudentFeesAdmin s={feesFor} courses={courses} close={() => setFeesFor(null)} notify={setMsg} />}
      {resFor && <Results s={resFor} close={() => setResFor(null)} notify={setMsg} />}
    </div>);
}
