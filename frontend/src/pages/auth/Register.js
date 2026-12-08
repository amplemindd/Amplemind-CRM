import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { api } from '../../api';
import { homeOf } from '../../appMode';
import { COMPANY } from '../../config';
import { useAuth } from '../../components/AuthContext';
import Icon from '../../components/Icon';
import './register.css';

// Registration (/register): 1) kis business ke liye CRM chahiye chuno  2) company + naam + email + password -> naya fresh CRM, seedha login
export default function Register() {
  const { user, register } = useAuth();
  const [types, setTypes] = useState(null);   // null = load ho rahi hai
  const [pick, setPick] = useState(null);     // chuna hua business type
  const [q, setQ] = useState('');
  const [f, setF] = useState({ company: '', name: '', email: '', password: '' });
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = k => e => { setF(v => ({ ...v, [k]: e.target.value })); setErr(''); };

  useEffect(() => { api('GET', 'auth/industries').then(setTypes).catch(() => setTypes([])); }, []);

  // Search ke baad group-wise list
  const groups = useMemo(() => {
    const s = q.trim().toLowerCase();
    const out = [];
    (types || []).filter(t => !s || t.name.toLowerCase().includes(s) || t.group.toLowerCase().includes(s)).forEach(t => {
      let g = out.find(x => x.name === t.group);
      if (!g) { g = { name: t.group, items: [] }; out.push(g); }
      g.items.push(t);
    });
    return out;
  }, [types, q]);

  if (user && homeOf(user) !== '/') return <Navigate to={homeOf(user)} replace />;

  const submit = async e => {
    e.preventDefault();
    if (!f.company.trim() || !f.name.trim() || !f.email.trim() || !f.password) return setErr('Please fill in all the fields');
    if (f.password.length < 6) return setErr('Password must be at least 6 characters');
    setBusy(true); setErr('');
    try { await register({ ...f, email: f.email.trim(), industry: pick.key }); }
    catch (er) { setErr(/failed to fetch|networkerror/i.test(er.message) ? 'Cannot reach the server. Please check that the backend is running.' : er.message); setBusy(false); }
  };

  return (
    <div className="auth">
      <section className="auth-art">
        <div className="brand"><i>A</i><div><b>Amplemind</b><span>{COMPANY}</span></div></div>
        <div>
          <h2>A CRM made for your kind of business.</h2>
          <ul className="pts">
            {['Choose your business type, we set everything up for it', 'Your own private CRM, ready and empty', 'Enquiry forms with the right questions', 'A login for every team member'].map(x => <li key={x}><Icon name="check" />{x}</li>)}
          </ul>
        </div>
        <small>© {new Date().getFullYear()} {COMPANY}</small>
      </section>

      <main className="auth-main">
        {!pick ? (
          <div className="rg-wrap">
            <span className="auth-badge"><Icon name="shield" />Registration · Step 1 of 2</span>
            <h1>What is your CRM for?</h1>
            <p className="muted">Choose your business type. Your CRM will use the right words (Student, Patient, Guest …) and forms for it.</p>
            <input className="rg-search" type="search" placeholder="Search your business type, e.g. school, clinic, hotel" aria-label="Search business type" value={q} onChange={e => setQ(e.target.value)} autoFocus />
            <div className="rg-list">
              {types === null && <div className="rg-none">Loading business types…</div>}
              {types && !types.length && <div className="rg-none">Could not load the list. Please refresh the page.</div>}
              {types && types.length > 0 && !groups.length && <div className="rg-none">No match. Try another word.</div>}
              {groups.map(g => (
                <div className="rg-group" key={g.name}>
                  <h4>{g.name}</h4>
                  <div className="rg-grid">
                    {g.items.map(t => <button type="button" className="rg-item" key={t.key} onClick={() => setPick(t)}><span className="em" aria-hidden="true">{t.emoji}</span>{t.name}</button>)}
                  </div>
                </div>
              ))}
            </div>
            <p className="hint center">Already have an account? <Link to="/" style={{ fontWeight: 700 }}>Sign in</Link></p>
          </div>
        ) : (
          <form className="auth-card" onSubmit={submit} noValidate>
            <span className="auth-badge"><Icon name="shield" />Registration · Step 2 of 2</span>
            <h1>Create your account</h1>
            <div className="rg-chosen"><span className="em" aria-hidden="true">{pick.emoji}</span>{pick.name}<button type="button" className="btn" onClick={() => setPick(null)}>Change</button></div>

            {err && <div className="alert" role="alert">{err}</div>}

            <div className="field"><label htmlFor="rg_company">{pick.lead === 'Student' ? 'Institute / school name' : 'Business name'}</label>
              <input id="rg_company" autoFocus autoComplete="organization" value={f.company} onChange={set('company')} /></div>
            <div className="field"><label htmlFor="rg_name">Your name</label>
              <input id="rg_name" autoComplete="name" value={f.name} onChange={set('name')} /></div>
            <div className="field"><label htmlFor="rg_email">Email</label>
              <input id="rg_email" type="email" autoComplete="email" autoCapitalize="none" spellCheck="false" value={f.email} onChange={set('email')} /></div>
            <div className="field"><label htmlFor="rg_pass">Password</label>
              <div className="pw">
                <input id="rg_pass" type={show ? 'text' : 'password'} autoComplete="new-password" placeholder="At least 6 characters" value={f.password} onChange={set('password')} />
                <button type="button" className="btn icon" aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show} tabIndex={-1}
                  onMouseDown={e => e.preventDefault()} onClick={() => setShow(s => !s)}><Icon name={show ? 'eyeoff' : 'eye'} /></button>
              </div>
            </div>
            <button className="btn primary lg" disabled={busy}>{busy ? 'Creating your CRM…' : 'Create my CRM'}</button>
            <p className="hint center">Already have an account? <Link to="/" style={{ fontWeight: 700 }}>Sign in</Link></p>
          </form>
        )}
      </main>
    </div>
  );
}
