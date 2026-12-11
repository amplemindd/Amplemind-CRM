import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../../api';
import { DocFields, Head } from '../admission/shared';
import '../admission/admission.css';

// [key, label, type, required]
const SECTIONS = [
  ['Personal information', [['name', 'Full name', 'text', 1], ['phone', 'Mobile number', 'tel', 1], ['email', 'Email', 'email'], ['role', 'Role / designation'], ['joined', 'Joining date', 'date'], ['referred_by', 'Referred by (optional)']]],
  ['Address', [['address', 'Address']]],
  ['Aadhaar and bank details', [['aadhaar', 'Aadhaar number'], ['bank_holder', 'Account holder name'], ['bank_name', 'Bank name'], ['bank_account', 'Account number'], ['ifsc', 'IFSC code'], ['branch', 'Branch'], ['upi', 'UPI ID (optional)']]],
];

// Public page: employee link se apni details + documents bharta hai
export default function EmployeeForm() {
  const { token } = useParams();
  const [info, setInfo] = useState(null), [f, setF] = useState({}), [docs, setDocs] = useState({}), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [done, setDone] = useState(false);
  useEffect(() => { api('GET', 'public/employee-form/' + token).then(setInfo).catch(e => setErr(e.message)); }, [token]);
  const submit = async e => {
    e.preventDefault(); setBusy(true); setErr('');
    try { await api('POST', 'public/employee-form/' + token, { ...f, docs: Object.fromEntries(Object.entries(docs).filter(([, v]) => v)) }); setDone(true); window.scrollTo(0, 0); }
    catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  const input = ([k, label, type = 'text', req]) => (
    <label key={k}>{label}{req ? ' *' : ''}<input type={type} maxLength="300" required={!!req} value={f[k] || ''} onChange={e => setF({ ...f, [k]: e.target.value })} /></label>);
  if (!info) return <div className="adm-page"><div className="adm-sheet"><p role="status">{err || 'Loading…'}</p></div></div>;
  return (
    <div className="adm-page"><div className="adm-sheet">
      <Head c={info.company} />
      <h1>Employee details form</h1>
      {done ? <p role="status">Thank you, {f.name}. Your details have been submitted.</p> : (
        <form onSubmit={submit}>
          {SECTIONS.map(([title, list]) => <section key={title}><h2>{title}</h2><div className="adm-grid">{list.map(input)}</div></section>)}
          <DocFields slots={info.docSlots} values={docs} onChange={(k, v) => setDocs(d => ({ ...d, [k]: v }))} />
          {docs.other && <div className="adm-grid" style={{ marginTop: 10 }}>{input(['other_doc_name', 'Other document name (for example PAN card)'])}</div>}
          {err && <p className="adm-err" role="alert">{err}</p>}
          <button className="adm-btn" style={{ marginTop: 18 }} disabled={busy}>{busy ? "Submitting…" : "Submit details"}</button>
        </form>)}
    </div></div>);
}
