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

function PasswordField({ id, label, value, onChange, auto, placeholder }) {
  const [show, setShow] = useState(false);
  return (
    <div className="field"><label htmlFor={id}>{label}</label>
      <div className="pw">
        <input id={id} type={show ? 'text' : 'password'} autoComplete={auto} placeholder={placeholder} value={value} onChange={onChange} />
        <button type="button" className="btn icon" aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show} tabIndex={-1}
          onMouseDown={e => e.preventDefault()} onClick={() => setShow(s => !s)}><Icon name={show ? 'eyeoff' : 'eye'} /></button>
      </div>
    </div>);
}

function SignIn({ go }) {
  const { login } = useAuth();
  const [u, setU] = useState(''), [p, setP] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const submit = async e => {
    e.preventDefault();
    if (!u.trim() || !p) return setErr('Please enter your username and password');
    setBusy(true); setErr('');
    try { await login('any', u, p); } catch (x) { setErr(net(x.message)); setBusy(false); }
  };
  return (
    <form className="sp-form" onSubmit={submit} noValidate>
      {err && <div className="alert" role="alert">{err}</div>}
      <div className="field"><label htmlFor="sp_user">Username</label>
        <input id="sp_user" autoFocus autoComplete="username" autoCapitalize="none" spellCheck="false" value={u} onChange={e => { setU(e.target.value); setErr(''); }} /></div>
      <PasswordField id="sp_pass" label="Password" auto="current-password" value={p} onChange={e => { setP(e.target.value); setErr(''); }} />
      <button className="btn primary lg" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      <p className="hint center">New student? <button type="button" className="sp-link" onClick={go}>Create your account</button></p>
    </form>);
}

function Register({ info, token, state, goLogin }) {
  const { login } = useAuth();
  const blank = { name: '', phone: '', course: '', username: '', password: '', again: '' };
  const [f, setF] = useState(blank), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [done, setDone] = useState(null);
  const set = k => e => { setF(v => ({ ...v, [k]: e.target.value })); setErr(''); };

  if (!token) return <div className="sp-note"><b>Registration needs your institute’s link.</b><p>Ask your institute for the student registration link (they can share it on WhatsApp) and open it here. If you already have a username and password, sign in instead.</p><button className="btn primary" onClick={goLogin}>Go to sign in</button></div>;
  if (state === 'bad') return <div className="sp-note bad"><b>This link is not valid.</b><p>Please ask your institute to send the registration link again.</p></div>;
  if (!info) return <p className="sp-load">Loading…</p>;
  if (done === 'pending') return (
    <div className="sp-done" role="status"><span className="sp-tick"><Icon name="check" /></span>
      <h2>Registration received</h2>
      <p>{info.institute.name || 'Your institute'} will check your details and activate your login. Come back and sign in with <b>{f.username.trim().toLowerCase()}</b> once you are approved.</p>
      <button className="btn primary lg" onClick={goLogin}>Go to sign in</button></div>);

  const submit = async e => {
    e.preventDefault();
    if (!f.name.trim() || !f.phone.trim() || !f.username.trim() || !f.password) return setErr('Please fill in all the fields');
    if (info.courses.length && !f.course) return setErr('Choose your course');
    if (f.password.length < 6) return setErr('Password must be at least 6 characters');
    if (f.password !== f.again) return setErr('The two passwords do not match');
    setBusy(true); setErr('');
    try {
      const r = await api('POST', `public/student/${token}/register`, { name: f.name, phone: f.phone, course: f.course, username: f.username, password: f.password });
      if (r.pending) { setDone('pending'); setBusy(false); } else await login('any', f.username, f.password);
    } catch (x) { setErr(net(x.message)); setBusy(false); }
  };
  return (
    <form className="sp-form" onSubmit={submit} noValidate>
      {err && <div className="alert" role="alert">{err}</div>}
      <div className="field"><label htmlFor="sr_name">Full name</label><input id="sr_name" autoFocus autoComplete="name" value={f.name} onChange={set('name')} /></div>
      <div className="field"><label htmlFor="sr_phone">Mobile number</label><input id="sr_phone" type="tel" inputMode="tel" autoComplete="tel" value={f.phone} onChange={set('phone')} />
        <p className="hint">Your fees and admission details are linked to this number.</p></div>
      {info.courses.length > 0 && <div className="field"><label htmlFor="sr_course">Course</label>
        <select id="sr_course" value={f.course} onChange={set('course')}><option value="">Choose your course…</option>{info.courses.map(c => <option key={c}>{c}</option>)}</select></div>}
      <div className="field"><label htmlFor="sr_user">Choose a username</label><input id="sr_user" autoComplete="username" autoCapitalize="none" spellCheck="false" placeholder="e.g. gaurav.gupta" value={f.username} onChange={set('username')} /></div>
      <PasswordField id="sr_pass" label="Password" auto="new-password" placeholder="At least 6 characters" value={f.password} onChange={set('password')} />
      <PasswordField id="sr_again" label="Confirm password" auto="new-password" value={f.again} onChange={set('again')} />
      <button className="btn primary lg" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
      <p className="hint center">Already registered? <button type="button" className="sp-link" onClick={goLogin}>Sign in</button></p>
    </form>);
}

// Student ka apna page: /student-portal (sirf login) aur /student-portal/<institute link> (login + registration)
export default function StudentPortal() {
  const { token } = useParams();
  const { user } = useAuth();
  const [tab, setTab] = useState('login'), [info, setInfo] = useState(null), [state, setState] = useState('');
  useEffect(() => {
    if (!token) { setInfo(null); setState(''); return; }
    setInfo(null); setState('');
    api('GET', 'public/student/' + token).then(r => { setInfo(r); remember(token); }).catch(() => { setState('bad'); remember(''); });
  }, [token]);
  useEffect(() => { if (token) setTab('register'); }, [token]);

  if (user && homeOf(user) !== '/') return <Navigate to={homeOf(user)} replace />;
  const inst = (info && info.institute) || {};
  return (
    <div className="auth sp">
      <section className="auth-art">
        <div className="brand">{inst.logo ? <img className="sp-logo" src={inst.logo} alt="" /> : <i>{(inst.name || 'A').charAt(0).toUpperCase()}</i>}<div><b>{inst.name || 'Student portal'}</b><span>{inst.name ? 'Student portal' : COMPANY}</span></div></div>
        <div>
          <h2>Your classes, attendance and results in one place.</h2>
          <ul className="pts">{['Mark your attendance every day', 'See your results and fee receipts', 'Submit assignments from your phone'].map(x => <li key={x}><Icon name="check" />{x}</li>)}</ul>
        </div>
        <small>© {new Date().getFullYear()} {inst.name || COMPANY}</small>
      </section>
      <main className="auth-main">
        <div className="auth-card sp-card">
          <span className="auth-badge"><Icon name="user" />Student portal</span>
          <h1>{tab === 'login' ? 'Welcome back' : 'Create your student account'}</h1>
          <div className="sp-seg" role="tablist" aria-label="Sign in or register">
            {[['login', 'Sign in'], ['register', 'Register']].map(([k, n]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{n}</button>)}
          </div>
          {tab === 'login' ? <SignIn go={() => setTab('register')} /> : <Register info={info} token={token} state={state} goLogin={() => setTab('login')} />}
          <p className="hint center"><Link to="/">Staff or admin? Sign in here</Link></p>
        </div>
      </main>
    </div>);
}
