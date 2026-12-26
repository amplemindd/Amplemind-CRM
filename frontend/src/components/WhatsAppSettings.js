import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useUI } from './UI';
import './whatsapp.css';

const GROUPS = [['Admin', 'Alerts to you'], ['Customer', 'Customers & students'], ['Student', 'Customers & students'], ['Student / client', 'Customers & students'], ['Students of the course', 'Customers & students'], ['Employee', 'Employees']];
const groupOf = who => (GROUPS.find(g => g[0] === who) || [0, 'Other'])[1];

export default function WhatsAppSettings() {
  const ui = useUI();
  const [s, setS] = useState(null), [f, setF] = useState(null), [token, setToken] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const [log, setLog] = useState([]), [test, setTest] = useState({ to: '', type: 'hello' }), [res, setRes] = useState(null), [sending, setSending] = useState(false);
  const apply = x => { setS(x); const o = { phone_number_id: x.phone_number_id, enabled: x.enabled, remind_hour: x.remind_hour, admin_phone: x.admin_phone }; x.meta.forEach(m => { o[m.k] = x[m.k]; }); setF(o); };
  const loadLog = useCallback(() => api('GET', 'whatsapp/log').then(setLog).catch(() => {}), []);
  useEffect(() => { api('GET', 'whatsapp/settings').then(apply).catch(e => setErr(e.message)); loadLog(); }, [loadLog]);
  if (!f) return <div className="card"><h3>WhatsApp</h3><p className="hint">{err || 'Loading…'}</p></div>;

  const ROWS = s.meta, TESTS = [['hello', 'Meta sample (hello_world) – works without approval'], ...ROWS.map(m => [m.k, m.label + ' (my template)'])];
  const groups = [...new Set(ROWS.map(m => groupOf(m.who)))];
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
      <p className="hint">Automatic WhatsApp messages from your own WhatsApp Business number (Meta Cloud API): thank-you messages when a form is submitted, fee and attendance reminders, and more. Turn on only the messages you want. Each one needs a template approved in your Meta WhatsApp Manager. Your token is stored encrypted and is never shown again.</p>
      <form onSubmit={save}>
        <label className="wa-switch"><input type="checkbox" checked={f.enabled} onChange={e => setF({ ...f, enabled: e.target.checked })} /><span>WhatsApp messages are <b>{f.enabled ? 'ON' : 'OFF'}</b></span></label>
        <div className="fg">
          <div><label htmlFor="wa_id">Phone Number ID</label><input id="wa_id" inputMode="numeric" autoComplete="off" value={f.phone_number_id} onChange={e => setF({ ...f, phone_number_id: e.target.value })} placeholder="e.g. 109876543210987" /></div>
          <div><label htmlFor="wa_tok">Permanent Access Token</label><input id="wa_tok" type="password" autoComplete="new-password" value={token} onChange={e => setToken(e.target.value)} placeholder={s.token_mask ? `Saved ${s.token_mask} – leave blank to keep` : 'Paste the token'} /></div>
        </div>
        {s.tokenLost && <div className="alert" role="alert">The saved token can no longer be read. Please paste the Access Token again.</div>}
        {groups.map(g => (
          <div key={g}>
            <h4 className="wa-h">{g}</h4>
            <div className="wa-types">
              {ROWS.filter(m => groupOf(m.who) === g).map(m => { const k = m.k; return (
                <div className="wa-type" key={k}>
                  <label className="wa-switch"><input type="checkbox" checked={f[k].on} onChange={e => setType(k, { on: e.target.checked })} /><span><b>{m.label}</b> <small className="hint">· {m.when}</small></span></label>
                  <div className="wa-tpl"><div><label htmlFor={'t_' + k}>Template name</label><input id={'t_' + k} value={f[k].template} onChange={e => setType(k, { template: e.target.value.trim() })} spellCheck="false" /></div>
                    <div className="wa-lang"><label htmlFor={'l_' + k}>Language</label><input id={'l_' + k} value={f[k].lang} onChange={e => setType(k, { lang: e.target.value.trim() })} spellCheck="false" /></div></div>
                  <small className="hint">Template variables: {m.vars}</small>
                  {k === 'admin_lead' && <div><label htmlFor="wa_admin">Your mobile number (alerts come here)</label><input id="wa_admin" inputMode="tel" value={f.admin_phone} onChange={e => setF({ ...f, admin_phone: e.target.value })} placeholder="e.g. 98765 43210" /></div>}
                  {k === 'attendance' && <div className="wa-hour"><label htmlFor="wa_hr">Send reminder after (hour, 0–23)</label><input id="wa_hr" type="number" min="0" max="23" value={f.remind_hour} onChange={e => setF({ ...f, remind_hour: e.target.value })} /> <small className="hint">e.g. 10 = 10 AM (India time)</small></div>}
                </div>); })}
            </div>
          </div>))}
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
