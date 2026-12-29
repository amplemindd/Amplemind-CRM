import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api';
import { Thumbs } from '../../components/ImgPicker';

const dmy = s => (s ? s.split('-').reverse().join('-') : '');
const todayIso = () => new Date().toISOString().slice(0, 10);

function Detail({ a, close, reload }) {
  const [rows, setRows] = useState(null), [msg, setMsg] = useState(''), [rem, setRem] = useState({});
  const load = useCallback(() => api('GET', 'students/assignments/' + a.id).then(r => { setRows(r); setRem(Object.fromEntries(r.map(x => [x.id, x.remarks]))); }).catch(e => setMsg(e.message)), [a.id]);
  useEffect(() => { load(); }, [load]);
  const saveRem = s => api('POST', `students/assignments/${a.id}/review`, { student_id: s.id, remarks: rem[s.id] || '' }).then(() => setMsg('Remarks saved for ' + s.name)).catch(e => setMsg(e.message));
  const del = () => window.confirm('Delete this assignment and all submissions? You can restore it from Recently deleted for 30 days.') && api('DELETE', 'students/assignments/' + a.id).then(() => { reload(); close(); }).catch(e => setMsg(e.message));
  const done = rows ? rows.filter(r => r.submitted).length : 0;
  return (
    <div className="stu-modal" onClick={close}><div className="stu-sheet wide" onClick={e => e.stopPropagation()} role="dialog" aria-label="Assignment">
      <button className="stu-x" onClick={close} aria-label="Close">×</button>
      <h2>{a.title}</h2>
      <p className="stu-sub">{a.course || 'All courses'} · {a.due ? 'Due ' + dmy(a.due) : 'No due date'}{rows ? ` · ${done} of ${rows.length} submitted` : ''}</p>
      {a.details && <p className="stu-txt">{a.details}</p>}
      {a.link && <a href={a.link} target="_blank" rel="noreferrer noopener">{a.link}</a>}
      {msg && <p role="status" className="stu-note">{msg}</p>}
      {rows && rows.map(s => <div className="stu-sub-row" key={s.id}>
        <div className="stu-sub-top"><b>{s.name}</b><span className={'stu-pill ' + (s.submitted ? 'on' : 'mut')}>{s.submitted ? 'Submitted' : 'Not submitted'}</span></div>
        {s.submitted && <>
          <small>{s.at}</small>{s.note && <p className="stu-txt">{s.note}</p>}{s.link && <a href={s.link} target="_blank" rel="noreferrer noopener">{s.link}</a>}<Thumbs files={s.files} />
          <div className="stu-rev"><input placeholder="Remarks for the student" maxLength="255" value={rem[s.id] || ''} onChange={e => setRem({ ...rem, [s.id]: e.target.value })} /><button className="btn" onClick={() => saveRem(s)}>Save</button></div></>}
      </div>)}
      {rows && !rows.length && <p className="stu-empty">No students in this course yet.</p>}
      <button className="btn stu-danger" onClick={del}>Delete assignment</button>
    </div></div>);
}

export default function StudentAssignments({ courses, adding, setAdding, notify }) {
  const [list, setList] = useState(null), [open, setOpen] = useState(null), [f, setF] = useState({ title: '', details: '', course: '', due: '', link: '' }), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const load = useCallback(() => api('GET', 'students/assignments/list').then(setList).catch(e => notify(e.message)), [notify]);
  useEffect(() => { load(); }, [load]);
  const k = n => ({ value: f[n], onChange: e => setF({ ...f, [n]: e.target.value }) });
  const create = async e => {
    e.preventDefault(); setBusy(true); setErr('');
    try { await api('POST', 'students/assignments', f); setAdding(false); setF({ title: '', details: '', course: '', due: '', link: '' }); notify('Assignment sent to students'); load(); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  if (!list) return <p>Loading…</p>;
  return (
    <>
      {!list.length && <div className="stu-card stu-empty">No assignments yet. Tap “New assignment” and it will appear in your students’ portal.</div>}
      <div className="stu-grid-cards">{list.map(a => {
        const late = a.due && a.due < todayIso(), pct = a.total ? Math.round(a.submitted * 100 / a.total) : 0;
        return <button className="stu-card stu-asg" key={a.id} onClick={() => setOpen(a)}>
          <div className="stu-head"><b>{a.title}</b><span className={'stu-pill ' + (late ? 'off' : 'mut')}>{a.due ? (late ? 'Closed ' : 'Due ') + dmy(a.due) : 'No due date'}</span></div>
          <small>{a.own ? 'Direct submission by ' + (a.by_name || 'student') : (a.course || 'All courses') + ' · Given ' + a.created}</small>
          <div className="stu-meter"><i style={{ width: pct + '%' }} /></div><small>{a.submitted} of {a.total} students submitted</small></button>;
      })}</div>
      {open && <Detail a={open} close={() => setOpen(null)} reload={load} />}
      {adding && <div className="stu-modal" onClick={() => setAdding(false)}><div className="stu-sheet" onClick={e => e.stopPropagation()} role="dialog" aria-label="New assignment">
        <button className="stu-x" onClick={() => setAdding(false)} aria-label="Close">×</button><h2>New assignment</h2>
        <form onSubmit={create} className="stu-form one">
          <label>Title *<input required maxLength="160" placeholder="e.g. Build a login page" {...k('title')} /></label>
          <label>Instructions<textarea rows="4" placeholder="What should the students do?" {...k('details')} /></label>
          <label>For course<select {...k('course')}><option value="">All courses</option>{courses.map(c => <option key={c}>{c}</option>)}</select></label>
          <label>Due date<input type="date" min={todayIso()} {...k('due')} /></label>
          <label>Link (optional)<input type="url" placeholder="https://…" {...k('link')} /></label>
          {err && <p className="stu-err" role="alert">{err}</p>}
          <button className="btn primary" disabled={busy}>{busy ? 'Sending…' : 'Send to students'}</button>
        </form></div></div>}
    </>);
}
