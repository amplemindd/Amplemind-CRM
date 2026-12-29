import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { api } from '../../api';
import Sheet from './Sheet';
import AdmissionView from './AdmissionView';
import EditAdmission from './EditAdmission';
import { SECTIONS } from './shared';

export default function Admissions() {
  const [d, setD] = useState(null), [view, setView] = useState(null), [prn, setPrn] = useState(null), [edit, setEdit] = useState(null), [msg, setMsg] = useState(''), [q, setQ] = useState(''), [course, setCourse] = useState('');
  const load = useCallback(() => api('GET', 'admissions').then(setD).catch(e => setMsg(e.message)), []);
  useEffect(() => { load(); }, [load]);
  if (!d) return <p>{msg || 'Loading…'}</p>;
  const link = `${window.location.origin}/admission/${d.token}`;
  const copy = () => navigator.clipboard.writeText(link).then(() => setMsg('Link copied')).catch(() => setMsg('Select the link and copy it'));
  const remove = r => window.confirm(`Delete admission of ${r.fullName}? You can restore it from Recently deleted for 30 days.`) && api('DELETE', 'admissions/' + r.id).then(load).catch(e => setMsg(e.message));
  if (edit) return createPortal(<EditAdmission r={edit} courses={d.courses || []} slots={d.docSlots || []} close={() => setEdit(null)} saved={() => { setEdit(null); setMsg('Admission updated'); load(); }} />, document.body);
  if (prn) return createPortal(<Sheet c={d.company} v={prn} back={() => setPrn(null)} />, document.body);
  if (view) return createPortal(<AdmissionView v={view} back={() => setView(null)} print={() => { setPrn(view); }} edit={() => { setEdit(view); setView(null); }} />, document.body);
  const courses = [...new Set(d.rows.map(r => r.course))].sort();
  const list = d.rows.filter(r => (!course || r.course === course) && `${r.fullName} ${r.phone} ${r.email}`.toLowerCase().includes(q.trim().toLowerCase()));
  const month = d.rows.filter(r => r.date.slice(3) === new Date().toLocaleDateString('en-GB').slice(3).replace('/', '-')).length;
  const csv = () => {
    const cols = SECTIONS.flatMap(x => x[1]);
    const cell = v => { let t = String(v || ''); if (/^[=+\-@]/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; };
    const text = [['Date', ...cols.map(c => c[1])], ...list.map(r => [r.date, ...cols.map(c => r[c[0]])])].map(x => x.map(cell).join(',')).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/csv' })); a.download = 'admissions.csv'; a.click();
  };
  // wa.me wale <a> link kuch blockers chhupa dete hain, isliye button
  const whatsapp = () => window.open('https://wa.me/?text=' + encodeURIComponent('Fill your admission form: ' + link), '_blank', 'noopener');
  return (
    <div className="adm-list">
      <div className="phead"><div><h1>Admissions</h1><p>Share the form link, then view details and documents, or print each registration.</p></div></div>
      <div className="adm-stats">{[['Total admissions', d.rows.length], ['This month', month], ['Courses chosen', courses.length]].map(([l, n]) => <div className="adm-card" key={l}><span>{l}</span><b>{n}</b></div>)}</div>
      <div className="adm-card">
        <b>Admission form link</b>
        <div className="adm-link"><input readOnly value={link} onFocus={e => e.target.select()} aria-label="Admission form link" />
          <button className="btn primary" onClick={copy}>Copy link</button>
          <button className="btn tint" onClick={whatsapp}>WhatsApp</button>
          <button className="btn" onClick={() => window.open(link, '_blank', 'noopener')}>Fill new form</button></div>
        {msg && <p role="status">{msg}</p>}
      </div>
      {!!d.rows.length && <div className="adm-tools">
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search name, phone or email" aria-label="Search admissions" />
        <select value={course} onChange={e => setCourse(e.target.value)} aria-label="Filter by course"><option value="">All courses</option>{courses.map(c => <option key={c}>{c}</option>)}</select>
        <button className="btn" onClick={csv}>Export CSV</button>
      </div>}
      {!list.length ? <div className="adm-card adm-empty">{d.rows.length ? 'No match. Change the search or course.' : 'No admissions yet. Share the link above with a student.'}</div> : <div className="adm-card adm-tw"><table>
        <thead><tr><th>Date</th><th>Student</th><th>Contact</th><th>Course</th><th>Documents</th><th /></tr></thead>
        <tbody>{list.map(r => <tr key={r.id}><td data-l="Date">{r.date}</td><td data-l="Student"><span className="adm-who"><i aria-hidden="true">{r.fullName.charAt(0).toUpperCase()}</i><b>{r.fullName}</b></span></td><td data-l="Contact"><a href={'tel:' + r.phone}>{r.phone}</a></td><td data-l="Course">{r.course}</td><td data-l="Documents">{(r.docs || []).length ? <span className="adm-pill">{r.docs.length} uploaded</span> : <span className="adm-none">None</span>}</td>
          <td className="adm-act"><button className="btn tint" onClick={() => setView(r)}>View</button><button className="btn" onClick={() => setPrn(r)}>Print</button><button className="btn" onClick={() => setEdit(r)}>Edit</button><button className="btn" onClick={() => remove(r)}>Delete</button></td></tr>)}</tbody>
      </table></div>}
    </div>);
}
