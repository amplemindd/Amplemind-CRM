import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../../api';
import { Head, SECTIONS, Terms } from './shared';

export default function AdmissionForm() {
  const { token } = useParams();
  const [courses, setCourses] = useState(null), [f, setF] = useState({ country: 'India', nationality: 'Indian' }), [ok, setOk] = useState(false), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [done, setDone] = useState(false);
  useEffect(() => { api('GET', 'public/admission/' + token).then(r => setCourses(r.courses)).catch(e => setErr(e.message)); }, [token]);
  const submit = async e => {
    e.preventDefault(); if (!ok) return; setBusy(true); setErr('');
    try { await api('POST', 'public/admission/' + token, { ...f, accepted: true }); setDone(true); window.scrollTo(0, 0); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  const input = ([k, label, type = 'text', req]) => {
    const p = { value: f[k] || '', onChange: e => setF({ ...f, [k]: e.target.value }), required: !!req };
    const list = type === 'course' ? courses : Array.isArray(type) ? type : null;
    return <label key={k}>{label}{req ? ' *' : ''}{list && list.length ? <select {...p}><option value="">Choose…</option>{list.map(o => <option key={o}>{o}</option>)}</select> : <input type={type === 'course' ? 'text' : type} maxLength="300" {...p} />}</label>;
  };
  return (
    <div className="adm-page"><div className="adm-sheet">
      <Head />
      <h1>Registration form</h1>
      {done ? <p role="status">Thank you, {f.fullName}. Your registration has been submitted.</p> : !courses ? <p>{err || 'Loading…'}</p> : <form onSubmit={submit}>
        {SECTIONS.map(([title, list]) => <section key={title}><h2>{title}</h2><div className="adm-grid">{list.map(input)}</div></section>)}
        <h2>Terms and conditions</h2>
        <div className="adm-terms" tabIndex="0"><Terms /></div>
        <label className="adm-check"><input type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)} />I have read and agree to the Terms and Conditions.</label>
        {err && <p className="adm-err" role="alert">{err}</p>}
        <button className="adm-btn" disabled={!ok || busy}>{busy ? 'Submitting…' : 'Submit registration'}</button>
      </form>}
    </div></div>);
}
