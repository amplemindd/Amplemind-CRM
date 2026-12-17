import { useEffect, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { api } from '../../api';
import { homeOf } from '../../appMode';
import { COMPANY } from '../../config';
import { useAuth } from '../../components/AuthContext';
import Icon from '../../components/Icon';
import './portal.css';

const KEY = 'amplemind_student_link';
const remember = t => { try { t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY); } catch (e) { /* ignore */ } };
export const portalPath = () => { try { const t = localStorage.getItem(KEY); return t ? '/student-login/' + t : '/student-login'; } catch (e) { return '/student-login'; } };
const net = m => (/failed to fetch|networkerror/i.test(m) ? 'Cannot reach the server. Please check your internet and try again.' : m);

const PATHS = {
  phone: 'M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z',
  book: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5',
  at: 'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8',
};
const Ico = ({ name }) => PATHS[name]
  ? <svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>
  : <Icon name={name} />;

function Field({ id, label, hint, err, icon, children }) {
  return (
    <div className={'sp-field' + (err ? ' bad' : '')}>
      <label htmlFor={id}>{label}</label>
      <div className="sp-in">{icon && <span className="sp-lead"><Ico name={icon} /></span>}{children}</div>
      {err ? <small className="sp-err" role="alert">{err}</small> : hint && <small>{hint}</small>}
    </div>);
}

function Password({ id, label, value, onChange, auto, placeholder, hint, err }) {
  const [show, setShow] = useState(false);
  return (
    <Field id={id} label={label} hint={hint} err={err} icon="lock">
      <input id={id} className="sp-pad-r" type={show ? 'text' : 'password'} autoComplete={auto} placeholder={placeholder} value={value} onChange={onChange} />
      <button type="button" className="sp-eye" aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show} onClick={() => setShow(s => !s)}><Icon name={show ? 'eyeoff' : 'eye'} /></button>
    </Field>);
}

function SignIn({ canRegister }) {
  const { login } = useAuth();
  const [u, setU] = useState(''), [p, setP] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const submit = async e => {
    e.preventDefault();
    if (!u.trim() || !p) return setErr('Enter your username and password');
    setBusy(true); setErr('');
    try { await login('student', u.trim(), p); } catch (x) { setErr(net(x.message)); setBusy(false); }
  };
  return (
    <form className="sp-form" onSubmit={submit} noValidate>
      {err && <div className="sp-alert" role="alert">{err}</div>}
      <Field id="sp_user" label="Username" icon="user">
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
  const [step, setStep] = useState(1), [errs, setErrs] = useState({}), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [done, setDone] = useState(false);
  const set = k => e => { setF(v => ({ ...v, [k]: e.target.value })); setErrs(v => ({ ...v, [k]: '' })); setErr(''); };
  const hasCourses = info.courses.length > 0;

  if (done) return (
    <div className="sp-done" role="status">
      <span className="sp-tick"><Icon name="check" /></span>
      <h2>Registration received</h2>
      <p>{info.institute.name || 'Your institute'} will check your details and activate your login.</p>
      <p>Once approved, sign in with the username <b>{f.username.trim().toLowerCase()}</b>.</p>
      <button className="sp-btn" onClick={goLogin}>Go to sign in</button>
    </div>);

  const check = rules => {
    const e = {};
    rules.forEach(([k, bad, msg]) => { if (bad && !e[k]) e[k] = msg; });
    setErrs(e);
    const first = Object.keys(e)[0];
    if (first) { const el = document.getElementById('sr_' + first); if (el) el.focus(); }
    return !first;
  };
  const next = e => {
    e.preventDefault();
    const ok = check([
      ['name', f.name.trim().length < 2, 'Enter your full name'],
      ['phone', !/^\+?[\d ]{10,15}$/.test(f.phone.trim()), 'Enter a valid mobile number (10 digits)'],
      ['course', hasCourses && !f.course, 'Choose your course'],
    ]);
    if (ok) { setStep(2); window.scrollTo(0, 0); }
  };
  const submit = async e => {
    e.preventDefault();
    const ok = check([
      ['user', !/^[a-zA-Z0-9._@-]{3,60}$/.test(f.username.trim()), 'Use 3 to 60 letters, numbers or . _ - @ (no spaces)'],
      ['pass', f.password.length < 6, 'Password must be at least 6 characters'],
      ['again', f.password !== f.again, 'The two passwords do not match'],
    ]);
    if (!ok) return;
    setBusy(true); setErr('');
    try {
      const r = await api('POST', `public/student/${token}/register`, { name: f.name, phone: f.phone, course: f.course, username: f.username, password: f.password });
      if (r.pending) { setDone(true); setBusy(false); } else await login('student', f.username.trim(), f.password);
    } catch (x) { setErr(net(x.message)); setBusy(false); }
  };

  return (
    <div className="sp-reg">
      <div className="sp-steps" role="img" aria-label={`Step ${step} of 2`}><i className="on" /><i className={step === 2 ? 'on' : ''} /></div>
      <p className="sp-stepname"><b>Step {step} of 2</b>{step === 1 ? 'About you' : 'Create your login'}</p>
      {err && <div className="sp-alert" role="alert">{err}</div>}

      {step === 1 ? (
        <form className="sp-form" onSubmit={next} noValidate>
          <Field id="sr_name" label="Full name" err={errs.name} icon="user"><input id="sr_name" autoComplete="name" value={f.name} onChange={set('name')} /></Field>
          <Field id="sr_phone" label="Mobile number" err={errs.phone} icon="phone" hint="Your fees and admission details are linked to this number.">
            <input id="sr_phone" type="tel" inputMode="tel" autoComplete="tel" value={f.phone} onChange={set('phone')} /></Field>
          {hasCourses && <Field id="sr_course" label="Course" err={errs.course} icon="book">
            <select id="sr_course" value={f.course} onChange={set('course')}><option value="">Choose your course</option>{info.courses.map(c => <option key={c}>{c}</option>)}</select></Field>}
          <button className="sp-btn">Continue</button>
        </form>
      ) : (
        <form className="sp-form" onSubmit={submit} noValidate>
          <Field id="sr_user" label="Username" err={errs.user} icon="at" hint="You will use this to sign in. Letters, numbers, dot or underscore.">
            <input id="sr_user" autoComplete="username" autoCapitalize="none" spellCheck="false" placeholder="e.g. riya.patil" value={f.username} onChange={set('username')} /></Field>
          <Password id="sr_pass" label="Password" auto="new-password" placeholder="At least 6 characters" err={errs.pass} value={f.password} onChange={set('password')} />
          <Password id="sr_again" label="Confirm password" auto="new-password" err={errs.again} value={f.again} onChange={set('again')}
            hint={f.again && f.again === f.password ? 'Passwords match.' : ''} />
          <button className="sp-btn" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
          <button type="button" className="sp-back" onClick={() => { setStep(1); setErr(''); setErrs({}); }}><Icon name="back" />Back</button>
        </form>
      )}
    </div>);
}

// /student-login = sirf sign in.  /student-login/<institute link> = sign in + register  (/student-portal purana naam, wo bhi chalta hai)
export default function StudentPortal({ embedded }) {
  const { token: urlToken } = useParams();
  const token = urlToken || (embedded ? (() => { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } })() : '');
  const { user } = useAuth();
  const [tab, setTab] = useState('login'), [info, setInfo] = useState(null), [bad, setBad] = useState(false);
  useEffect(() => {
    setInfo(null); setBad(false);
    if (!token) return;
    api('GET', 'public/student/' + token).then(r => { setInfo(r); remember(token); if (urlToken) setTab('register'); }).catch(() => { setBad(true); remember(''); });
  }, [token, urlToken]);
  useEffect(() => { if (embedded && window.location.hash) window.history.replaceState(null, '', window.location.pathname); }, [embedded]);

  if (user && homeOf(user) !== '/') return <Navigate to={homeOf(user)} replace />;
  const inst = (info && info.institute) || {}, canRegister = !!info, name = inst.name || 'Student portal', registering = tab === 'register' && canRegister;
  return (
    <div className="sp">
      <aside className="sp-side">
        <div className="sp-brand">
          {inst.logo ? <img src={inst.logo} alt="" /> : <i aria-hidden="true">{name.charAt(0).toUpperCase()}</i>}
          <b title={name}>{name}</b>
          <span>{inst.name ? 'Student portal' : COMPANY}</span>
        </div>
        <div className="sp-pitch">
          <h2>Everything about your course, in one place.</h2>
          <ul>{['Mark your attendance every day', 'See your results and fee receipts', 'Submit assignments from your phone'].map(x => <li key={x}><span><Icon name="check" /></span>{x}</li>)}</ul>
        </div>
        <small>© {new Date().getFullYear()} {inst.name || COMPANY}</small>
      </aside>

      <main className="sp-main">
        <div className="sp-card">
          {token && !info && !bad ? <p className="sp-load" role="status">Loading your institute…</p> : <>
            <div className="sp-head">
              <h1>{registering ? 'Create your account' : 'Welcome back'}</h1>
              <p>{registering ? 'Register once. You can sign in any time after the institute approves you.' : 'Sign in to see your attendance, results and fees.'}</p>
            </div>
            {canRegister && (
              <div className="sp-seg" role="tablist" aria-label="Sign in or register">
                {[['login', 'Sign in'], ['register', 'Register']].map(([k, n]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{n}</button>)}
              </div>)}
            {bad && <div className="sp-alert" role="alert">This registration link is not valid. Ask your institute to send it again. You can still sign in below.</div>}
            {registering ? <Register info={info} token={token} goLogin={() => setTab('login')} /> : <SignIn canRegister={canRegister} />}
          </>}
        </div>
      </main>
    </div>);
}
