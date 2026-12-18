import { useState } from 'react';
import { api } from '../../api';
import PhotoCropper from '../../components/PhotoCropper';
import { dmy } from './util';

export default function Profile({ user, prof, att, course, loadProf, logout }) {
  const [ph, setPh] = useState(null);
  const [crop, setCrop] = useState(null); // chuni hui photo, crop hone ke liye
  const pick = e => { const file = e.target.files[0]; e.target.value = ''; if (file) { setPh(null); setCrop(file); } };
  const upload = async data => {
    setCrop(null); setPh(['wait', 'Uploading…']);
    try { await api('POST', 'student/photo', { photo: data }); await loadProf(); setPh(['ok', 'Photo updated']); } catch (x) { setPh(['bad', x.message]); }
  };
  const drop = async () => { try { await api('DELETE', 'student/photo'); await loadProf(); setPh(['ok', 'Photo removed']); } catch (x) { setPh(['bad', x.message]); } };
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
      <div className="stp-cols lft">
        <div className="stp-colA">
          <section className="stp-prof stp-o1">
            <div className="stp-avatar">{prof && prof.photo ? <img src={prof.photo} alt="Your profile" /> : <i>{user.name.charAt(0).toUpperCase()}</i>}
              <label className="stp-cam" title="Change photo"><input type="file" accept="image/*" onChange={pick} aria-label="Change profile photo" /><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8a2 2 0 0 1 2-2h1.5l1.3-2h6.4l1.3 2H18a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" /><circle cx="12" cy="13" r="3.6" /></svg></label></div>
            {prof && prof.photo && <button className="stp-rm" onClick={drop}>Remove photo</button>}
            {ph && <small className={'stp-phmsg ' + ph[0]} role="status">{ph[1]}</small>}<h1>{user.name}</h1><p>{course}</p><span>{att && att.institute && att.institute.name}</span></section>
          <form className="stp-card stp-o3" onSubmit={save}><h2>Change password</h2>
            <input type="password" placeholder="Current password" required autoComplete="current-password" value={p.current} onChange={e => setP({ ...p, current: e.target.value })} />
            <input type="password" placeholder="New password (6+ characters)" required minLength="6" autoComplete="new-password" value={p.password} onChange={e => setP({ ...p, password: e.target.value })} />
            <button className="stp-go small" disabled={busy}>{busy ? 'Saving…' : 'Update password'}</button>
            {m && <p className={m[0] === 'ok' ? 'stp-okmsg' : 'stp-err'} role="status">{m[1]}</p>}</form>
          <button type="button" className="stp-logout stp-o4" onClick={() => window.confirm('Log out of your student account?') && logout()}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l-5-5 5-5M5 12h11" /></svg>Log out</button>
        </div>
        <div className="stp-colB groups">
          {!prof && <p className="stp-empty stp-o2">Loading…</p>}
          {groups.map(([t, rows]) => <section className="stp-card stp-o2" key={t}><h2>{t}</h2>{rows.map(([k, v]) => <div className="stp-line" key={k}><small>{k}</small><b>{v}</b></div>)}</section>)}
          {prof && !prof.form.fullName && <p className="stp-note stp-o2">Your admission form details will show here once the office links them to your login.</p>}
        </div>
      </div>
      {crop && <PhotoCropper file={crop} onCancel={() => setCrop(null)} onDone={upload} />}
    </>);
}
