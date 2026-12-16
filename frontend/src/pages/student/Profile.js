import { useState } from 'react';
import { api } from '../../api';
import { dmy } from './util';

export default function Profile({ user, prof, att, course }) {
  const [p, setP] = useState({ current: '', password: '' }), [m, setM] = useState(null), [busy, setBusy] = useState(false);
  const f = (prof && prof.form) || {};
  const groups = prof ? [
    ['Student', [['Full name', prof.name], ['Course', prof.course], ['Phone', prof.phone], ['Email', f.email], ['Username', prof.username]]],
    ['Personal', [['Date of birth', dmy(f.dob)], ['Gender', f.gender], ['Place of birth', f.birthPlace], ['Nationality', f.nationality]]],
    ['Address', [['Permanent', f.permanentAddress], ['Correspondence', f.address]]],
    ['Guardian', [['Father', f.father], ['Mother', f.mother], ['Parent’s number', f.parentPhone]]],
    ['Education', [['College', f.college], ['Stream', f.stream], ['Batch timing', f.batch]]]].map(([t, r]) => [t, r.filter(x => x[1])]).filter(x => x[1].length) : [];
  const save = async e => { e.preventDefault(); setM(null); setBusy(true); try { await api('POST', 'student/password', p); setP({ current: '', password: '' }); setM(['ok', 'Password changed']); } catch (x) { setM(['bad', x.message]); } finally { setBusy(false); } };
  return (
    <>
      <section className="stp-prof"><i>{user.name.charAt(0).toUpperCase()}</i><h1>{user.name}</h1><p>{course}</p><span>{att && att.institute && att.institute.name}</span></section>
      {!prof && <p className="stp-empty">Loading…</p>}
      {groups.map(([t, rows]) => <section className="stp-card" key={t}><h2>{t}</h2>{rows.map(([k, v]) => <div className="stp-line" key={k}><small>{k}</small><b>{v}</b></div>)}</section>)}
      {prof && !prof.form.fullName && <p className="stp-note">Your admission form details will show here once the office links them to your login.</p>}
      <form className="stp-card" onSubmit={save}><h2>Change password</h2>
        <input type="password" placeholder="Current password" required autoComplete="current-password" value={p.current} onChange={e => setP({ ...p, current: e.target.value })} />
        <input type="password" placeholder="New password (6+ characters)" required minLength="6" autoComplete="new-password" value={p.password} onChange={e => setP({ ...p, password: e.target.value })} />
        <button className="stp-go small" disabled={busy}>{busy ? 'Saving…' : 'Update password'}</button>
        {m && <p className={m[0] === 'ok' ? 'stp-okmsg' : 'stp-err'} role="status">{m[1]}</p>}</form>
    </>);
}
