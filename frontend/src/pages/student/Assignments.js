import { useState } from 'react';
import { api } from '../../api';
import { ImgPicker, Thumbs } from '../../components/ImgPicker';

const left = due => { if (!due) return null; const d = Math.round((new Date(due + 'T23:59:59') - new Date()) / 86400000); return d < 0 ? ['bad', 'Overdue'] : d === 0 ? ['warn', 'Due today'] : d === 1 ? ['warn', 'Due tomorrow'] : ['', `Due in ${d} days`]; };
const dmy = s => s.split('-').reverse().join('-');

function Task({ t, reload }) {
  const [open, setOpen] = useState(false), [f, setF] = useState({ note: t.mynote || '', link: t.mylink || '' }), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [old, setOld] = useState(t.myfiles || []), [fresh, setFresh] = useState([]);
  const st = left(t.due), late = !t.submitted && st && st[0] === 'bad';
  const send = async e => { e.preventDefault(); setBusy(true); setErr(''); try { await api('POST', `student/assignments/${t.id}/submit`, { ...f, keep: old.map(o => o.id), files: fresh }); setFresh([]); setOpen(false); await reload(); } catch (x) { setErr(x.message); } finally { setBusy(false); } };
  const remove = async () => { if (!window.confirm('Remove this submission?')) return; try { await api('DELETE', `student/assignments/${t.id}`); await reload(); } catch (x) { setErr(x.message); } };
  return (
    <section className={'stp-card stp-task ' + (t.submitted ? 'done' : late ? 'late' : '')}>
      <div className="stp-head"><div><b>{t.title}</b><small>{t.own ? 'Submitted by you directly' : 'Given ' + t.created}{!t.own && t.course ? ' · ' + t.course : ''}</small></div>
        <span className={'stp-pill ' + (t.submitted ? '' : late ? 'bad' : 'warn')}>{t.submitted ? 'Submitted' : late ? 'Overdue' : 'Pending'}</span></div>
      {t.due && <p className={'stp-due ' + (t.submitted ? '' : st[0])}>{dmy(t.due)}{!t.submitted && st ? ' · ' + st[1] : ''}</p>}
      {t.details && <p className="stp-txt">{t.details}</p>}
      {t.link && <a className="stp-linkbtn" href={t.link} target="_blank" rel="noreferrer noopener">Open attached link ↗</a>}
      {t.submitted && !open && <div className="stp-mine"><small>Your submission · {t.submitted_at}</small>{t.mynote && <p>{t.mynote}</p>}{t.mylink && <a href={t.mylink} target="_blank" rel="noreferrer noopener">{t.mylink}</a>}<Thumbs files={t.myfiles} />
        {t.remarks && <p className="stp-fb"><b>Trainer’s remarks:</b> {t.remarks}</p>}</div>}
      {open ? <form onSubmit={send}>
        <textarea rows="4" placeholder="Write your answer or a short note" value={f.note} onChange={e => setF({ ...f, note: e.target.value })} />
        <input type="url" placeholder="Link to your work (GitHub, Drive…) – optional" value={f.link} onChange={e => setF({ ...f, link: e.target.value })} />
        <ImgPicker old={old} setOld={setOld} fresh={fresh} setFresh={setFresh} onError={setErr} />
        {err && <p className="stp-err" role="alert">{err}</p>}
        <div className="stp-two"><button className="stp-go small" disabled={busy}>{busy ? 'Sending…' : t.submitted ? 'Update submission' : 'Submit'}</button><button type="button" className="stp-go small ghost" onClick={() => setOpen(false)}>Cancel</button></div></form>
        : <div className="stp-two"><button className={'stp-go small' + (t.submitted ? ' ghost' : '')} onClick={() => { setOld(t.myfiles || []); setFresh([]); setOpen(true); }}>{t.submitted ? 'Edit submission' : 'Submit my work'}</button>
          {t.own && <button className="stp-go small ghost" onClick={remove}>Remove</button>}</div>}
    </section>);
}

function Direct({ reload, done }) {
  const [open, setOpen] = useState(false), [f, setF] = useState({ title: '', note: '', link: '' }), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [fresh, setFresh] = useState([]);
  const send = async e => { e.preventDefault(); setBusy(true); setErr(''); try { await api('POST', 'student/assignments/direct', { ...f, files: fresh }); setF({ title: '', note: '', link: '' }); setFresh([]); setOpen(false); await reload(); done(); } catch (x) { setErr(x.message); } finally { setBusy(false); } };
  if (!open) return <button className="stp-go" style={{ marginBottom: 12 }} onClick={() => setOpen(true)}>+ Submit work directly</button>;
  return (
    <section className="stp-card stp-task">
      <div className="stp-head"><div><b>Submit work directly</b><small>Did your trainer give the task verbally or not add it here? Send your work from here.</small></div></div>
      <form onSubmit={send}>
        <input required maxLength="160" placeholder="What did you work on? (title)" value={f.title} onChange={e => setF({ ...f, title: e.target.value })} />
        <textarea rows="4" placeholder="Write your answer or a short note" value={f.note} onChange={e => setF({ ...f, note: e.target.value })} />
        <input type="url" placeholder="Link to your work (GitHub, Drive…) – optional" value={f.link} onChange={e => setF({ ...f, link: e.target.value })} />
        <ImgPicker old={[]} setOld={() => {}} fresh={fresh} setFresh={setFresh} onError={setErr} />
        {err && <p className="stp-err" role="alert">{err}</p>}
        <div className="stp-two"><button className="stp-go small" disabled={busy}>{busy ? 'Sending…' : 'Submit'}</button><button type="button" className="stp-go small ghost" onClick={() => setOpen(false)}>Cancel</button></div>
      </form>
    </section>);
}

export default function Assignments({ tasks, loadTasks }) {
  const [f, setF] = useState('todo');
  if (!tasks) return <p className="stp-empty">Loading…</p>;
  const todo = tasks.filter(t => !t.submitted), done = tasks.filter(t => t.submitted);
  const list = f === 'todo' ? todo : f === 'done' ? done : tasks;
  return (
    <>
      <h1 className="stp-title">Assignments</h1>
      <p className="stp-lead">Tasks from your trainer. Submit your work before the due date.</p>
      <div className="stp-tiles three"><div><small>Total</small><b>{tasks.length}</b></div><div><small>To do</small><b>{todo.length}</b></div><div><small>Submitted</small><b>{done.length}</b></div></div>
      <div className="stp-chips">{[['todo', 'To do'], ['done', 'Submitted'], ['all', 'All']].map(([k, n]) => <button key={k} className={f === k ? 'on' : ''} onClick={() => setF(k)}>{n}</button>)}</div>
      <Direct reload={loadTasks} done={() => setF('done')} />
      {list.map(t => <Task key={t.id} t={t} reload={loadTasks} />)}
      {!list.length && <section className="stp-card stp-wide"><p className="stp-empty">{tasks.length ? (f === 'todo' ? 'All caught up. No pending assignments' : 'Nothing here yet.') : 'No assignments yet. Your trainer will add them here.'}</p></section>}
    </>);
}
