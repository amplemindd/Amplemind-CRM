import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { homeOf } from '../../appMode';
import { COMPANY } from '../../config';
import { useAuth } from '../../components/AuthContext';
import Icon from '../../components/Icon';

// Registration (/register): company + naam + email + password -> naya fresh CRM, seedha login ho jata hai
export default function Register() {
  const { user, register } = useAuth();
  const [f, setF] = useState({ company: '', name: '', email: '', password: '' });
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = k => e => { setF(v => ({ ...v, [k]: e.target.value })); setErr(''); };

  if (user && homeOf(user) !== '/') return <Navigate to={homeOf(user)} replace />;

  const submit = async e => {
    e.preventDefault();
    if (!f.company.trim() || !f.name.trim() || !f.email.trim() || !f.password) return setErr('Please fill in all the fields');
    if (f.password.length < 6) return setErr('Password must be at least 6 characters');
    setBusy(true); setErr('');
    try { await register({ ...f, email: f.email.trim() }); }
    catch (er) { setErr(/failed to fetch|networkerror/i.test(er.message) ? 'Cannot reach the server. Please check that the backend is running.' : er.message); setBusy(false); }
  };

  return (
    <div className="auth">
      <section className="auth-art">
        <div className="brand"><i>A</i><div><b>Amplemind</b><span>{COMPANY}</span></div></div>
        <div>
          <h2>Start your own CRM in one minute.</h2>
          <ul className="pts">
            {['Your own private CRM, ready and empty', 'Customers, payments, tasks and your team', 'Create a login for every employee'].map(x => <li key={x}><Icon name="check" />{x}</li>)}
          </ul>
        </div>
        <small>© {new Date().getFullYear()} {COMPANY}</small>
      </section>
      <main className="auth-main">
        <form className="auth-card" onSubmit={submit} noValidate>
          <span className="auth-badge"><Icon name="shield" />Registration</span>
          <h1>Create your account</h1>
          <p className="muted">Fill in your details and your CRM opens right away.</p>

          {err && <div className="alert" role="alert">{err}</div>}

          <div className="field"><label htmlFor="rg_company">Company / business name</label>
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
      </main>
    </div>
  );
}
