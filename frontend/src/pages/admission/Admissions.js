import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { api } from '../../api';
import Sheet from './Sheet';

export default function Admissions() {
  const [d, setD] = useState(null), [view, setView] = useState(null), [msg, setMsg] = useState('');
  const load = useCallback(() => api('GET', 'admissions').then(setD).catch(e => setMsg(e.message)), []);
  useEffect(() => { load(); }, [load]);
  if (!d) return <p>{msg || 'Loading…'}</p>;
  const link = `${window.location.origin}/admission/${d.token}`;
  const copy = () => navigator.clipboard.writeText(link).then(() => setMsg('Link copied')).catch(() => setMsg('Select the link and copy it'));
  const remove = r => window.confirm(`Delete admission of ${r.fullName}?`) && api('DELETE', 'admissions/' + r.id).then(load).catch(e => setMsg(e.message));
  if (view) return createPortal(<Sheet c={d.company} v={view} back={() => setView(null)} />, document.body);
  // wa.me wale <a> link kuch blockers chhupa dete hain, isliye button
  const whatsapp = () => window.open('https://wa.me/?text=' + encodeURIComponent('Fill your admission form: ' + link), '_blank', 'noopener');
  return (
    <div className="adm-list">
      <div className="phead"><div><h1>Admissions</h1><p>{d.rows.length} registrations received</p></div></div>
      <div className="adm-card">
        <b>Admission form link</b>
        <div className="adm-link"><input readOnly value={link} onFocus={e => e.target.select()} aria-label="Admission form link" />
          <button className="btn primary" onClick={copy}>Copy link</button>
          <button className="btn tint" onClick={whatsapp}>WhatsApp</button>
          <button className="btn" onClick={() => window.open(link, '_blank', 'noopener')}>Fill new form</button></div>
        {msg && <p role="status">{msg}</p>}
      </div>
      {!d.rows.length ? <div className="adm-card adm-empty">No admissions yet. Share the link above with a student.</div> : <div className="adm-card adm-tw"><table>
        <thead><tr><th>Date</th><th>Student</th><th>Contact</th><th>Course</th><th /></tr></thead>
        <tbody>{d.rows.map(r => <tr key={r.id}><td data-l="Date">{r.date}</td><td data-l="Student"><b>{r.fullName}</b></td><td data-l="Contact"><a href={'tel:' + r.phone}>{r.phone}</a></td><td data-l="Course">{r.course}</td>
          <td className="adm-act"><button className="btn tint" onClick={() => setView(r)}>View / Print</button><button className="btn" onClick={() => remove(r)}>Delete</button></td></tr>)}</tbody>
      </table></div>}
    </div>);
}
