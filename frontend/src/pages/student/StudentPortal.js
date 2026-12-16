import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { api } from '../../api';
import { homeOf } from '../../appMode';
import { COMPANY } from '../../config';
import { useAuth } from '../../components/AuthContext';
import Icon from '../../components/Icon';
import './portal.css';

const KEY = 'amplemind_student_link';
const remember = t => { try { t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY); } catch (e) { /* ignore */ } };
export const portalPath = () => { try { const t = localStorage.getItem(KEY); return t ? '/student-portal/' + t : '/student-portal'; } catch (e) { return '/student-portal'; } };
const net = m => (/failed to fetch|networkerror/i.test(m) ? 'Cannot reach the server. Please check your internet and try again.' : m);

function Field({ id, label, hint, children }) {
  return <div className="sp-field"><label htmlFor={id}>{label}</label>{children}{hint && <small>{hint}</small>}</div>;
}

function Password({ id, label, value, onChange, auto, placeholder, hint }) {
  const [show, setShow] = useState(false);
  return (
    <Field id={id} label={label} hint={hint}>
      <div className="sp-pw">
        <input id={id} type={show ? 'text' : 'password'} autoComplete={auto} placeholder={placeholder} value={value} onChange={onChange} />
        <button type="button" className="sp-eye" aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show} onClick={() => setShow(s => !s)}><Icon name={show ? 'eyeoff' : 'eye'} /></button>
      </div>
    </Field>);
}

function SignIn({ canRegister }) {
  const { login } = useAuth();
  const [u, setU] = useState(''), [p, setP] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const submit = async e => {
    e.preventDefault();
    if (!u.trim() || !p) return setErr('Enter your username and password');
    setBusy(true); setErr('');
    try { await login('any', u, p); } catch (x) { setErr(net(x.message)); setBusy(false); }
  };
  return (
    <form className="sp-form" onSubmit={submit} noValidate>
      {err && <div className="sp-alert" role="alert">{err}</div>}
      <Field id="sp_user" label="Username">
        <input id="sp_user" autoComplete="username" autoCapitalize="none" spellCheck="false" value={u} onChange={e => { setU(e.target.value); setErr(''); }} />
      </Field>
      <Password id="sp_pass" label="Password" auto="current-password" value={p} onChange={e => { setP(e.target.value); setErr(''); }} />
      <button className="sp-btn" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      {!canRegister && <p className="sp-help">Your username and password are given by your institute. New student? Ask your institute for the registration link.</p>}
    </form>);
}

function Register({ info, token, goLogin }) {
  const { login } = useAuth();
  const [f, setF] = useState({ name: '', phone: '', course: '', username: '', password: '', again: '' });
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false), [done, setDone] = useState(false);
  const set = k => e => { setF(v => ({ ...v, [k]: e.target.value })); setErr(''); };

  if (done) return (
    <div className="sp-done" role="status">
      <span className="sp-tick"><Icon name="check" /></span>
      <h2>Registration received</h2>
      <p>{info.institute.name || 'Your institute'} will check your details and activate your login.</p>
      <p>Once approved, sign in with the username <b>{f.username.trim().toLowerCase()}</b>.</p>
      <button className="sp-btn" onClick={goLogin}>Go to sign in</button>
    </div>);

  const submit = async e => {
    e.preventDefault();
    if (!f.name.trim() || !f.phone.trim() || !f.username.trim() || !f.password) return setErr('Please fill in all the fields');
    if (info.courses.length && !f.course) return setErr('Choose your course');
    if (f.password.length < 6) return setErr('Password must be at least 6 characters');
    if (f.password !== f.again) return setErr('The two passwords do not match');
    setBusy(true); setErr('');
    try {
      const r = await api('POST', `public/student/${token}/register`, { name: f.name, phone: f.phone, course: f.course, username: f.username, password: f.password });
      if (r.pending) { setDone(true); setBusy(false); } else await login('any', f.username, f.password);
    } catch (x) { setErr(net(x.message)); setBusy(false); }
  };
  const mismatch = f.again && f.password !== f.again;
  return (
    <form className="sp-form" onSubmit={submit} noValidate>
      {err && <div className="sp-alert" role="alert">{err}</div>}
      <fieldset>
        <legend>About you</legend>
        <Field id="sr_name" label="Full name"><input id="sr_name" autoComplete="name" value={f.name} onChange={set('name')} /></Field>
        <Field id="sr_phone" label="Mobile number" hint="Your fees and admission details are linked to this number.">
          <input id="sr_phone" type="tel" inputMode="tel" autoComplete="tel" value={f.phone} onChange={set('phone')} /></Field>
        {info.courses.length > 0 && <Field id="sr_course" label="Course">
          <select id="sr_course" value={f.course} onChange={set('course')}><option value="">Choose your course</option>{info.courses.map(c => <option key={c}>{c}</option>)}</select></Field>}
      </fieldset>
      <fieldset>
        <legend>Your login</legend>
        <Field id="sr_user" label="Username" hint="Letters, numbers, dot or underscore. You will use this to sign in.">
          <input id="sr_user" autoComplete="username" autoCapitalize="none" spellCheck="false" placeholder="e.g. riya.patil" value={f.username} onChange={set('username')} /></Field>
        <Password id="sr_pass" label="Password" auto="new-password" placeholder="At least 6 characters" value={f.password} onChange={set('password')} />
        <Password id="sr_again" label="Confirm password" auto="new-password" value={f.again} onChange={set('again')}
          hint={mismatch ? 'Passwords do not match yet.' : f.again && f.again === f.password ? 'Passwords match.' : ''} />
      </fieldset>
      <button className="sp-btn" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
    </form>);
}

// /student-portal = sirf sign in.  /student-portal/<institute link> = sign in + register
export default function StudentPortal() {
  const { token } = useParams();
  const { user } = useAuth();
  const [tab, setTab] = useState('login'), [info, setInfo] = useState(null), [bad, setBad] = useState(false);
  useEffect(() => {
    setInfo(null); setBad(false);
    if (!token) return;
    api('GET', 'public/student/' + token).then(r => { setInfo(r); remember(token); setTab('register'); }).catch(() => { setBad(true); remember(''); });
  }, [token]);

  if (user && homeOf(user) !== '/') return <Navigate to={homeOf(user)} replace />;
  const inst = (info && info.institute) || {}, canRegister = !!info, name = inst.name || 'Student portal';
  return (
    <div className="sp">
      <header className="sp-hero">
        <div className="sp-brand">
          {inst.logo ? <img src={inst.logo} alt="" /> : <i aria-hidden="true">{name.charAt(0).toUpperCase()}</i>}
          <div><b>{name}</b><span>{inst.name ? 'Student portal' : COMPANY}</span></div>
        </div>
        <p className="sp-tag">Attendance, results, fees and assignments — all in one place.</p>
      </header>

      <main className="sp-card">
        {token && !info && !bad ? <p className="sp-load" role="status">Loading your institute…</p> : <>
          <h1>{tab === 'register' && canRegister ? 'Create your account' : 'Sign in'}</h1>
          {canRegister && (
            <div className="sp-seg" role="tablist" aria-label="Sign in or register">
              {[['register', 'Register'], ['login', 'Sign in']].map(([k, n]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{n}</button>)}
            </div>)}
          {bad && <div className="sp-alert" role="alert">This registration link is not valid. Ask your institute to send it again. You can still sign in below.</div>}
          {tab === 'register' && canRegister ? <Register info={info} token={token} goLogin={() => setTab('login')} /> : <SignIn canRegister={canRegister} />}
        </>}
        <p className="sp-foot"><Link to="/">Staff or admin? Sign in here</Link></p>
      </main>
    </div>);
}
