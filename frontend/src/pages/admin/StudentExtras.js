import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { api } from '../../api';
import { fmtDate } from '../../utils';

const Modal = ({ title, sub, close, children }) => {
  useEffect(() => {
    const k = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', k);
    const o = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = o; };
  }, [close]);
  return createPortal(
    <div className="sm-bg" onMouseDown={e => e.target === e.currentTarget && close()}>
      <div className="sm" role="dialog" aria-modal="true" aria-label={title}>
        <header><div><h3>{title}</h3>{sub && <small>{sub}</small>}</div><button type="button" className="btn icon" aria-label="Close" onClick={close}>✕</button></header>
        <div className="sm-body">{children}</div>
      </div>
    </div>, document.body);
};

// Student ki details badlo
export function EditStudent({ s, courses, close, saved }) {
  const [f, setF] = useState({ name: s.name || '', phone: s.phone || '', course: s.course || '', email: s.email || '', address: s.address || '' });
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const k = n => ({ value: f[n], onChange: e => setF({ ...f, [n]: e.target.value }) });
  const list = f.course && !courses.includes(f.course) ? [f.course, ...courses] : courses;
  const submit = async e => {
    e.preventDefault(); setBusy(true); setErr('');
    try { await api('PUT', 'students/' + s.id, f); saved(); } catch (x) { setErr(x.message); setBusy(false); }
  };
  return (
    <Modal title="Edit student" sub={'@' + s.username} close={close}>
      <form onSubmit={submit}>
        <div className="stu-form">
          <label>Student name *<input required {...k('name')} /></label>
          <label>Phone<input type="tel" {...k('phone')} /><small>Fees in “Fees & installments” are linked to the student by this phone number.</small></label>
          <label>Course<select {...k('course')}><option value="">Choose…</option>{list.map(c => <option key={c}>{c}</option>)}</select></label>
          <label>Email<input type="email" {...k('email')} /></label>
          <label className="wide">Address<textarea rows="2" {...k('address')} /></label>
        </div>
        {err && <p className="stu-err" role="alert">{err}</p>}
        <div className="sm-foot"><button type="button" className="btn" onClick={close}>Cancel</button><button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button></div>
      </form>
    </Modal>);
}

const blankSub = () => ({ subject: '', marks: '', max: '100' });

// Student ke results: dekho, naya exam jodo, hatao
export function StudentResults({ s, close }) {
  const [rows, setRows] = useState(null), [err, setErr] = useState('');
  const [exam, setExam] = useState(''), [date, setDate] = useState(''), [remarks, setRemarks] = useState(''), [subs, setSubs] = useState([blankSub()]), [busy, setBusy] = useState(false);
  const load = useCallback(() => api('GET', `students/${s.id}/results`).then(setRows).catch(e => setErr(e.message)), [s.id]);
  useEffect(() => { load(); }, [load]);

  const setSub = (i, k, v) => setSubs(a => a.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const add = async e => {
    e.preventDefault(); setBusy(true); setErr('');
    try { await api('POST', `students/${s.id}/results`, { exam, date, remarks, subjects: subs }); setExam(''); setDate(''); setRemarks(''); setSubs([blankSub()]); await load(); }
    catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  const remove = async (ids, what) => {
    if (!window.confirm(`Delete ${what}? This cannot be undone.`)) return;
    try { await api('POST', `students/${s.id}/results/remove`, { ids }); await load(); } catch (x) { setErr(x.message); }
  };
  const groups = [];
  (rows || []).forEach(r => { const k = r.exam + '|' + (r.exam_date || ''); let g = groups.find(x => x.k === k); if (!g) groups.push(g = { k, exam: r.exam, date: r.exam_date, rows: [] }); g.rows.push(r); });
  return (
    <Modal title={'Results · ' + s.name} sub="Students see these in their login under Results" close={close}>
      {rows === null ? <p>{err || 'Loading…'}</p> : <>
        {!groups.length ? <p className="stu-muted">No results added yet.</p> : groups.map(g => {
          const got = g.rows.reduce((a, r) => a + r.marks, 0), max = g.rows.reduce((a, r) => a + r.max_marks, 0);
          return (
            <div className="sm-exam" key={g.k}>
              <div className="sm-exam-h"><div><b>{g.exam}</b><small>{g.date ? fmtDate(g.date) + ' · ' : ''}{got} / {max} ({max ? Math.round(got * 1000 / max) / 10 : 0}%)</small></div>
                <button type="button" className="btn sm" onClick={() => remove(g.rows.map(r => r.id), `“${g.exam}” result`)}>Delete exam</button></div>
              <table><tbody>{g.rows.map(r => <tr key={r.id}><td>{r.subject}</td><td>{r.marks} / {r.max_marks}</td><td><button type="button" className="btn sm" aria-label={'Delete ' + r.subject} onClick={() => remove([r.id], r.subject)}>✕</button></td></tr>)}</tbody></table>
            </div>);
        })}
        <form className="sm-add" onSubmit={add}>
          <h4>Add a result</h4>
          <div className="stu-form">
            <label>Exam / test name *<input required placeholder="e.g. Unit Test 1" value={exam} onChange={e => setExam(e.target.value)} /></label>
            <label>Exam date<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
          </div>
          <div className="sm-subs">
            <div className="sm-subs-h"><span>Subject</span><span>Marks</span><span>Out of</span><span /></div>
            {subs.map((x, i) => (
              <div className="sm-sub" key={i}>
                <input placeholder="Subject" aria-label="Subject" value={x.subject} onChange={e => setSub(i, 'subject', e.target.value)} />
                <input type="number" min="0" step="0.01" placeholder="0" aria-label="Marks" value={x.marks} onChange={e => setSub(i, 'marks', e.target.value)} />
                <input type="number" min="1" step="0.01" aria-label="Maximum marks" value={x.max} onChange={e => setSub(i, 'max', e.target.value)} />
                <button type="button" className="btn sm" aria-label="Remove subject" disabled={subs.length === 1} onClick={() => setSubs(a => a.filter((_, j) => j !== i))}>✕</button>
              </div>))}
            <button type="button" className="btn sm" onClick={() => setSubs(a => [...a, blankSub()])}>+ Add subject</button>
          </div>
          <label className="sm-rem">Remarks (optional)<input placeholder="e.g. Good improvement" value={remarks} onChange={e => setRemarks(e.target.value)} /></label>
          {err && <p className="stu-err" role="alert">{err}</p>}
          <div className="sm-foot"><button type="button" className="btn" onClick={close}>Close</button><button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save result'}</button></div>
        </form>
      </>}
    </Modal>);
}
