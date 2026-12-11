import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../../api';
import { DocFields, Head, SECTIONS, Terms } from './shared';

export default function AdmissionForm() {
  const { token } = useParams();
  const [slots, setSlots] = useState([]), [docs, setDocs] = useState({}), [courses, setCourses] = useState(null), [company, setCompany] = useState(null), [terms, setTerms] = useState(window.location.hash === '#terms'), [f, setF] = useState({ country: 'India', nationality: 'Indian' }), [ok, setOk] = useState(false), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [done, setDone] = useState(false);
  useEffect(() => { api('GET', 'public/admission/' + token).then(r => { setCompany(r.company); setCourses(r.courses); setSlots(r.docSlots || []); }).catch(e => setErr(e.message)); }, [token]);
  // Terms ka alag page: #terms. Phone ka Back button bhi form par wapas laata hai, bhara hua data rehta hai.
  useEffect(() => {
    const on = () => { setTerms(window.location.hash === '#terms'); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const back = () => { window.location.hash = ''; };
  const submit = async e => {
    e.preventDefault(); if (!ok) return; setBusy(true); setErr('');
    try { await api('POST', 'public/admission/' + token, { ...f, docs: Object.fromEntries(Object.entries(docs).filter(([, v]) => v)), accepted: true }); setDone(true); window.scrollTo(0, 0); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  const input = ([k, label, type = 'text', req]) => {
    const p = { value: f[k] || '', onChange: e => setF({ ...f, [k]: e.target.value }), required: !!req };
    const list = type === 'course' ? courses : Array.isArray(type) ? type : null;
    return <label key={k}>{label}{req ? ' *' : ''}{list && list.length ? <select {...p}><option value="">Choose…</option>{list.map(o => <option key={o}>{o}</option>)}</select> : <input type={type === 'course' ? 'text' : type} maxLength="300" {...p} />}</label>;
  };
  if (!company) return <div className="adm-page"><div className="adm-sheet"><p role="status">{err || 'Loading…'}</p></div></div>;
  if (terms) return (
    <div className="adm-page"><div className="adm-sheet">
      <button type="button" className="adm-btn" onClick={back}>Back to form</button>
      <h1>Terms and Conditions</h1>
      <Terms />
      <button type="button" className="adm-btn" onClick={back}>Back to form</button>
    </div></div>);
  return (
    <div className="adm-page"><div className="adm-sheet">
      <Head c={company} />
      <h1>Registration form</h1>
      {done ? <p role="status">Thank you, {f.fullName}. Your registration has been submitted.</p> : <form onSubmit={submit}>
        {SECTIONS.map(([title, list]) => <section key={title}><h2>{title}</h2><div className="adm-grid">{list.map(input)}</div></section>)}
        {slots.length > 0 && <DocFields slots={slots} values={docs} onChange={(k, v) => setDocs(d => ({ ...d, [k]: v }))} />}
        <div className="adm-check"><input id="adm-ok" type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)} />
          <span><label htmlFor="adm-ok">I have read and agree to the </label><a href="#terms">Terms and Conditions</a>.</span></div>
        {err && <p className="adm-err" role="alert">{err}</p>}
        <button className="adm-btn" disabled={!ok || busy}>{busy ? 'Submitting…' : 'Submit registration'}</button>
      </form>}
    </div></div>);
}
