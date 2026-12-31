import { useEffect, useState } from 'react';
import { api } from '../../api';
import ImagePick from '../../components/ImagePick';
import { useAuth } from '../../components/AuthContext';
import { useUI } from '../../components/UI';
import { fmtDate, fmtDateTime } from '../../utils';
import { Loading, useData } from './shared';

const Row = ({ k, v }) => <div className="stp-kv"><small>{k}</small><b className={v ? '' : 'na'}>{v || 'Not added'}</b></div>;

export default function StudentProfile() {
  // eslint-disable-next-line no-unused-vars
  const ui = useUI(), { logout, updateUser } = useAuth();
  const [d, err, load] = useData('student/profile');
  const [f, setF] = useState(null), [busy, setBusy] = useState(false), [pe, setPe] = useState('');
  const [pw, setPw] = useState({ current: '', next: '', again: '' }), [pwErr, setPwErr] = useState(''), [pwBusy, setPwBusy] = useState(false);
  useEffect(() => { if (d) setF({ email: d.email, address: d.address, photo: d.photo }); }, [d]);
  if (!d || !f) return <Loading err={err} retry={load} />;
  const dirty = f.email !== d.email || f.address !== d.address || f.photo !== d.photo;

  const save = async e => {
    e.preventDefault(); setBusy(true); setPe('');
    try { await api('PUT', 'student/profile', f); ui.toast('Profile saved'); load(); } catch (x) { setPe(x.message); } finally { setBusy(false); }
  };
  const change = async e => {
    e.preventDefault(); setPwErr('');
    if (!pw.current) return setPwErr('Enter your current password');
    if (pw.next.length < 6) return setPwErr('New password must be at least 6 characters');
    if (pw.next !== pw.again) return setPwErr('The two new passwords do not match');
    setPwBusy(true);
    try { await api('POST', 'student/password', { current: pw.current, next: pw.next }); ui.toast('Password changed'); setPw({ current: '', next: '', again: '' }); } catch (x) { setPwErr(x.message); } finally { setPwBusy(false); }
  };
  const setp = (k, v) => { setPw(s => ({ ...s, [k]: v })); setPwErr(''); };
  return (
    <>
      <div className="stp-pagehead"><h1>My profile</h1><p>Your details at the institute.</p></div>
      <section className="stp-card stp-pcard">
        <span className="stp-av xl">{d.photo ? <img src={d.photo} alt="" /> : String(d.name || '?')[0].toUpperCase()}</span>
        <div><h2>{d.name}</h2><p>{d.course || 'Student'}</p><span className="stp-chip ok">@{d.username}</span></div>
      </section>

      <section className="stp-card">
        <div className="stp-ch"><h3>Details</h3></div>
        <div className="stp-kvs">
          <Row k="Full name" v={d.name} /><Row k="Course" v={d.course} />
          <Row k="Phone" v={d.phone} /><Row k="Username" v={d.username} />
          <Row k="Joined" v={d.joined ? fmtDate(d.joined) : ''} /><Row k="Last login" v={d.lastLogin ? fmtDateTime(d.lastLogin) : ''} />
        </div>
        <p className="stp-note">To change your name, phone number or course, please contact the institute.</p>
      </section>

      <form className="stp-card" onSubmit={save}>
        <div className="stp-ch"><h3>Update my info</h3></div>
        <div className="stp-form">
          <div><label>Profile photo</label><ImagePick round value={f.photo} onChange={v => setF({ ...f, photo: v })} maxPx={400} label="Choose photo" /></div>
          <label>Email<input type="email" autoComplete="email" placeholder="you@example.com" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} /></label>
          <label>Address<textarea rows="3" placeholder="Your address" value={f.address} onChange={e => setF({ ...f, address: e.target.value })} /></label>
        </div>
        {pe && <p className="stp-err" role="alert">{pe}</p>}
        <button className="stp-btn" disabled={busy || !dirty}>{busy ? 'Saving…' : 'Save changes'}</button>
      </form>

      <form className="stp-card" onSubmit={change}>
        <div className="stp-ch"><h3>Change password</h3></div>
        <div className="stp-form">
          <label>Current password<input type="password" autoComplete="current-password" value={pw.current} onChange={e => setp('current', e.target.value)} /></label>
          <label>New password<input type="password" autoComplete="new-password" value={pw.next} onChange={e => setp('next', e.target.value)} /><small>At least 6 characters</small></label>
          <label>Repeat new password<input type="password" autoComplete="new-password" value={pw.again} onChange={e => setp('again', e.target.value)} /></label>
        </div>
        {pwErr && <p className="stp-err" role="alert">{pwErr}</p>}
        <button className="stp-btn" disabled={pwBusy}>{pwBusy ? 'Changing…' : 'Change password'}</button>
      </form>

      <button className="stp-btn ghost block" onClick={logout}>Log out</button>
    </>);
}
