import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useUI } from './UI';
import './whatsapp.css';

const ROWS = [
  ['fee', 'Fee reminder', '{{1}} student name, {{2}} amount, {{3}} due date'],
  ['enquiry', 'Enquiry thank-you', '{{1}} person name, {{2}} company name'],
  ['assignment', 'New assignment', '{{1}} student name, {{2}} assignment title, {{3}} due date'],
];
const TESTS = [['hello', 'Meta sample (hello_world) – works without approval'], ['fee', 'Fee reminder (my template)'], ['enquiry', 'Enquiry thank-you (my template)'], ['assignment', 'New assignment (my template)']];

export default function WhatsAppSettings() {
  const ui = useUI();
  const [s, setS] = useState(null), [f, setF] = useState(null), [token, setToken] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const [log, setLog] = useState([]), [test, setTest] = useState({ to: '', type: 'hello' }), [res, setRes] = useState(null), [sending, setSending] = useState(false);
  const apply = x => { setS(x); setF({ phone_number_id: x.phone_number_id, enabled: x.enabled, fee: x.fee, enquiry: x.enquiry, assignment: x.assignment }); };
  const loadLog = useCallback(() => api('GET', 'whatsapp/log').then(setLog).catch(() => {}), []);
  useEffect(() => { api('GET', 'whatsapp/settings').then(apply).catch(e => setErr(e.message)); loadLog(); }, [loadLog]);
  if (!f) return <div className="card"><h3>WhatsApp</h3><p className="hint">{err || 'Loading…'}</p></div>;

  const setType = (k, patch) => setF({ ...f, [k]: { ...f[k], ...patch } });
  const save = async e => {
    e.preventDefault(); setBusy(true); setErr('');
    try { apply(await api('PUT', 'whatsapp/settings', { ...f, token })); setToken(''); ui.toast('WhatsApp settings saved'); } catch (x) { setErr(x.message); }
    setBusy(false);
  };
  const send = async () => {
    setSending(true); setRes(null);
    try { setRes(await api('POST', 'whatsapp/test', test)); } catch (x) { setRes({ ok: false, error: x.message }); }
    setSending(false); loadLog();
  };
  return (
    <div className="card wa">
      <h3>WhatsApp</h3>
      <p className="hint">Send fee reminders, enquiry thank-you and new assignment messages from your own WhatsApp Business number (Meta Cloud API). Your token is stored encrypted and is never shown again.</p>
      <form onSubmit={save}>
        <label className="wa-switch"><input type="checkbox" checked={f.enabled} onChange={e => setF({ ...f, enabled: e.target.checked })} /><span>WhatsApp messages are <b>{f.enabled ? 'ON' : 'OFF'}</b></span></label>
        <div className="fg">
          <div><label htmlFor="wa_id">Phone Number ID</label><input id="wa_id" inputMode="numeric" autoComplete="off" value={f.phone_number_id} onChange={e => setF({ ...f, phone_number_id: e.target.value })} placeholder="e.g. 109876543210987" /></div>
          <div><label htmlFor="wa_tok">Permanent Access Token</label><input id="wa_tok" type="password" autoComplete="new-password" value={token} onChange={e => setToken(e.target.value)} placeholder={s.token_mask ? `Saved ${s.token_mask} – leave blank to keep` : 'Paste the token'} /></div>
        </div>
        {s.tokenLost && <div className="alert" role="alert">The saved token can no longer be read. Please paste the Access Token again.</div>}
        <div className="wa-types">
          {ROWS.map(([k, name, hint]) => (
            <div className="wa-type" key={k}>
              <label className="wa-switch"><input type="checkbox" checked={f[k].on} onChange={e => setType(k, { on: e.target.checked })} /><span><b>{name}</b></span></label>
              <div className="wa-tpl"><div><label htmlFor={'t_' + k}>Template name</label><input id={'t_' + k} value={f[k].template} onChange={e => setType(k, { template: e.target.value.trim() })} spellCheck="false" /></div>
                <div className="wa-lang"><label htmlFor={'l_' + k}>Language</label><input id={'l_' + k} value={f[k].lang} onChange={e => setType(k, { lang: e.target.value.trim() })} spellCheck="false" /></div></div>
              <small className="hint">Template variables: {hint}</small>
            </div>))}
        </div>
        {err && <div className="alert" role="alert" style={{ marginTop: 12 }}>{err}</div>}
        <button className="btn primary" style={{ marginTop: 14 }} disabled={busy}>{busy ? 'Saving…' : 'Save WhatsApp settings'}</button>
      </form>

      <h4 className="wa-h">Send a test message</h4>
      <div className="wa-test">
        <input aria-label="Test mobile number" inputMode="tel" placeholder="Mobile number (e.g. 98765 43210)" value={test.to} onChange={e => setTest({ ...test, to: e.target.value })} />
        <select aria-label="Test message type" value={test.type} onChange={e => setTest({ ...test, type: e.target.value })}>{TESTS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
        <button className="btn" type="button" onClick={send} disabled={sending || !test.to.trim() || !s.configured}>{sending ? 'Sending…' : 'Send test'}</button>
      </div>
      {!s.configured && <small className="hint">Save the Phone Number ID and Access Token first.</small>}
      {res && <div className={res.ok ? 'wa-ok' : 'alert'} role="status">{res.ok ? '✔ Message accepted by WhatsApp. It should reach the phone in a few seconds.' : '✕ ' + res.error}</div>}

      <div className="wa-logh"><h4 className="wa-h">Recent messages</h4><button className="btn sm" type="button" onClick={loadLog}>Refresh</button></div>
      <div className="wa-scroll"><table className="wa-log"><thead><tr><th>To</th><th>Message</th><th>Status</th><th>When</th></tr></thead>
        <tbody>{log.map(l => <tr key={l.id}><td>{l.to_phone}</td><td>{l.type}<small>{l.template}</small></td><td><span className={'wa-pill ' + l.status}>{l.status}</span>{l.error && <small className="wa-err">{l.error}</small>}</td><td>{l.at}</td></tr>)}
          {!log.length && <tr><td colSpan="4" className="hint">No messages yet.</td></tr>}</tbody></table></div>
    </div>);
}
