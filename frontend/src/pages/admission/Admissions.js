import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api';
import { Head, SECTIONS, Terms } from './shared';

export default function Admissions() {
  const [d, setD] = useState(null), [view, setView] = useState(null), [msg, setMsg] = useState('');
  const load = useCallback(() => api('GET', 'admissions').then(setD).catch(e => setMsg(e.message)), []);
  useEffect(() => { load(); }, [load]);
  if (!d) return <p>{msg || 'Loading…'}</p>;
  const link = `${window.location.origin}/admission/${d.token}`;
  const copy = () => navigator.clipboard.writeText(link).then(() => setMsg('Link copied')).catch(() => setMsg('Select the link and copy it'));
  const remove = r => window.confirm(`Delete admission of ${r.fullName}?`) && api('DELETE', 'admissions/' + r.id).then(load).catch(e => setMsg(e.message));
  if (view) return (
    <div className="adm-print">
      <div className="adm-bar"><button className="adm-btn" onClick={() => setView(null)}>Back</button><button className="adm-btn" onClick={() => window.print()}>Print / Save PDF</button></div>
      <div className="adm-sheet">
        <Head /><h1>Registration form</h1><p>Date of registration: {view.date}</p>
        {SECTIONS.map(([t, list]) => <section key={t}><h2>{t}</h2><dl>{list.map(([k, l]) => <div key={k}><dt>{l}</dt><dd>{view[k]}</dd></div>)}</dl></section>)}
        <p className="adm-sign">Signature of student</p>
        <div className="adm-break"><h2>Terms and conditions</h2><Terms /><p>Accepted online on {view.date}.</p><p className="adm-sign">Signature</p></div>
      </div>
    </div>);
  return (
    <div className="adm-list">
      <h1>Admissions</h1>
      <div className="adm-link"><input readOnly value={link} onFocus={e => e.target.select()} aria-label="Admission form link" /><button className="adm-btn" onClick={copy}>Copy link</button>
        <a className="adm-btn" href={link} target="_blank" rel="noreferrer">Fill new form</a>
        <a className="adm-btn" href={'https://wa.me/?text=' + encodeURIComponent('Fill your admission form: ' + link)} target="_blank" rel="noreferrer">WhatsApp</a></div>
      {msg && <p role="status">{msg}</p>}
      <div className="adm-tw"><table><thead><tr><th>Date</th><th>Student</th><th>Contact</th><th>Course</th><th /></tr></thead><tbody>
        {d.rows.map(r => <tr key={r.id}><td>{r.date}</td><td>{r.fullName}</td><td>{r.phone}</td><td>{r.course}</td><td><button onClick={() => setView(r)}>View</button> <button onClick={() => remove(r)}>Delete</button></td></tr>)}
        {!d.rows.length && <tr><td colSpan="5">No admissions yet. Share the link above with a student.</td></tr>}
      </tbody></table></div>
    </div>);
}
