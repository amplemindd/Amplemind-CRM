import { useState } from 'react';
import { api } from '../../api';
import { SECTIONS } from './shared';

// Admin ke liye edit screen: same fields jo student form me hain
export default function EditAdmission({ r, courses, close, saved }) {
  const [f, setF] = useState(r), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const submit = async e => {
    e.preventDefault(); setBusy(true); setErr('');
    try { await api('PUT', 'admissions/' + r.id, f); saved(); } catch (x) { setErr(x.message); setBusy(false); }
  };
  const input = ([k, label, type = 'text', req]) => {
    const p = { value: f[k] || '', onChange: e => setF({ ...f, [k]: e.target.value }), required: !!req };
    let list = type === 'course' ? [...courses] : Array.isArray(type) ? type : null;
    if (list && f[k] && !list.includes(f[k])) list = [f[k], ...list]; // purana course ya value na kho jaye
    return <label key={k}>{label}{req ? ' *' : ''}{list && list.length ? <select {...p}><option value="">Choose…</option>{list.map(o => <option key={o}>{o}</option>)}</select> : <input type={type === 'course' ? 'text' : type} maxLength="300" {...p} />}</label>;
  };
  return (
    <div className="adm-print">
      <div className="adm-sheet">
        <h1>Edit admission</h1>
        <p style={{ textAlign: 'center' }}>Registered on {r.date}</p>
        <form onSubmit={submit}>
          {SECTIONS.map(([title, list]) => <section key={title}><h2>{title}</h2><div className="adm-grid">{list.map(input)}</div></section>)}
          {err && <p className="adm-err" role="alert">{err}</p>}
          <div className="adm-bar" style={{ marginTop: 16 }}>
            <button className="adm-btn" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
            <button type="button" className="adm-btn" onClick={close}>Cancel</button>
          </div>
        </form>
      </div>
    </div>);
}
