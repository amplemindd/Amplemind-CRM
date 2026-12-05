import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../api';
import Icon from '../../components/Icon';
import PageHead from '../../components/PageHead';
import { useUI } from '../../components/UI';
import { COMPANY } from '../../config';
import { copyText, fmtDate, wa } from '../../utils';

const TONE = { Active: 'green', Submitted: 'blue', Disabled: 'gray', Expired: 'amber', Submitting: 'amber' };
const EXPIRY = [['7', '7 days'], ['15', '15 days'], ['30', '30 days'], ['0', 'No expiry']];
const linkOf = t => `${window.location.origin}/form/${t}`;
const EMPTY = { label: '', contact: '', phone: '', assigned_id: '', days: '15', note: '' };

export default function LeadLinks() {
  const ui = useUI();
  const nav = useNavigate();
  const [rows, setRows] = useState(null);
  const [emps, setEmps] = useState([]);
  const [f, setF] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState(null); // abhi banaya hua link

  const load = useCallback(() => api('GET', 'lead_forms').then(setRows).catch(e => { setRows([]); ui.toast(e.message, 'err'); }), [ui]);
  useEffect(() => { load(); api('GET', 'employees').then(l => setEmps(l.filter(e => e.status !== 'Inactive'))).catch(() => {}); }, [load]);

  const set = (k, v) => setF(s => ({ ...s, [k]: v }));
  const msg = (r, url) => `Hello ${r.contact || ''},\nThis is ${COMPANY}. Please fill in your business details using this link:\n${url}`;
  const copy = async url => ui.toast((await copyText(url)) ? 'Link copied' : 'Could not copy. Please copy it manually.');

  const create = async () => {
    if (!f.label.trim()) return ui.toast('Please enter the client / business name', 'err');
    setBusy(true);
    try {
      const r = await api('POST', 'lead_forms', f);
      setFresh({ ...f, url: linkOf(r.token) });
      setF(EMPTY); load();
    } catch (e) { ui.toast(e.message, 'err'); }
    setBusy(false);
  };
  const toggle = async r => {
    try { await api('PUT', `lead_forms/${r.id}/status`, { status: r.state === 'Disabled' ? 'Active' : 'Disabled' }); ui.toast(r.state === 'Disabled' ? 'Link enabled' : 'Link disabled'); load(); }
    catch (e) { ui.toast(e.message, 'err'); }
  };
  const remove = async r => {
    if (!(await ui.confirm(r.customer_id ? 'This link will be deleted. The lead that was created from it will stay in Customers & leads.' : 'This link will stop working and be deleted.'))) return;
    try { await api('DELETE', `lead_forms/${r.id}`); ui.toast('Link deleted'); load(); } catch (e) { ui.toast(e.message, 'err'); }
  };

  return (
    <>
      <PageHead title="Lead form links" desc="Create a private link, send it to your client, and their details land in Customers & leads." />

      <div className="panel" style={{ padding: 20, marginBottom: 18 }}>
        <h3 style={{ margin: '0 0 14px' }}>Create a new link</h3>
        <div className="fg">
          <div className="w"><label htmlFor="ll_label">Client / business name *</label><input id="ll_label" value={f.label} onChange={e => set('label', e.target.value)} placeholder="e.g. Sharma Traders" /></div>
          <div><label htmlFor="ll_contact">Contact person</label><input id="ll_contact" value={f.contact} onChange={e => set('contact', e.target.value)} /></div>
          <div><label htmlFor="ll_phone">Client phone (for WhatsApp)</label><input id="ll_phone" type="tel" value={f.phone} onChange={e => set('phone', e.target.value)} /></div>
          <div><label htmlFor="ll_emp">Assign lead to</label>
            <select id="ll_emp" value={f.assigned_id} onChange={e => set('assigned_id', e.target.value)}>
              <option value="">Not assigned</option>{emps.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select></div>
          <div><label htmlFor="ll_days">Link valid for</label>
            <select id="ll_days" value={f.days} onChange={e => set('days', e.target.value)}>{EXPIRY.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
          <div className="w"><label htmlFor="ll_note">Internal note (client will not see this)</label><input id="ll_note" value={f.note} onChange={e => set('note', e.target.value)} /></div>
        </div>
        <div style={{ marginTop: 16 }}><button className="btn primary" disabled={busy} onClick={create}><Icon name="plus" />{busy ? 'Creating…' : 'Generate link'}</button></div>

        {fresh && (
          <div style={{ marginTop: 16, padding: 14, borderRadius: 12, background: 'var(--green-t)' }}>
            <b>Link ready for {fresh.label}</b>
            <div style={{ margin: '8px 0 10px', wordBreak: 'break-all', fontFamily: 'monospace', fontSize: 13.5 }}>{fresh.url}</div>
            <div className="row-gap">
              <button className="btn" onClick={() => copy(fresh.url)}><Icon name="copy" />Copy link</button>
              <button className="btn wa" onClick={() => wa(fresh.phone, msg(fresh, fresh.url))}><Icon name="chat" />Send on WhatsApp</button>
              <button className="btn sm" onClick={() => setFresh(null)}>Close</button>
            </div>
          </div>)}
      </div>

      <div className="panel">
        {rows === null ? (
          <div style={{ padding: 20, display: 'grid', gap: 16 }}>{[1, 2, 3].map(i => <div className="sk" key={i} />)}</div>
        ) : rows.length === 0 ? (
          <div className="empty"><Icon name="send" /><h3>No links yet</h3><p>Create your first link above and send it to a client.</p></div>
        ) : (
          <div className="scroll"><table className="rt">
            <thead><tr><th>For</th><th>Status</th><th>Assigned to</th><th>Created</th><th>Valid till</th><th className="act-cell">Actions</th></tr></thead>
            <tbody>{rows.map(r => {
              const url = linkOf(r.token), live = r.state === 'Active';
              return (
                <tr key={r.id}>
                  <td data-label="For"><div className="prim"><b>{r.label}</b><small>{r.contact || r.phone || ''}</small></div></td>
                  <td data-label="Status"><span className={'pill ' + (TONE[r.state] || 'gray')}>{r.state}</span>{r.state === 'Submitted' && <small className="muted"> {fmtDate(r.submitted_at)}</small>}</td>
                  <td data-label="Assigned to">{r.assigned_to || <span className="muted">—</span>}</td>
                  <td data-label="Created">{fmtDate(r.created_at)}</td>
                  <td data-label="Valid till">{r.expires_on ? fmtDate(r.expires_on) : <span className="muted">No expiry</span>}</td>
                  <td className="act-cell"><div className="acts">
                    {live && <button className="btn icon" title="Copy link" aria-label="Copy link" onClick={() => copy(url)}><Icon name="copy" /></button>}
                    {live && <button className="btn icon wa-i" title="Send on WhatsApp" aria-label="Send on WhatsApp" onClick={() => wa(r.phone, msg(r, url))}><Icon name="chat" /></button>}
                    {r.customer_id && <button className="btn icon" title="View lead" aria-label="View lead" onClick={() => nav('/admin/customers')}><Icon name="eye" /></button>}
                    {(live || r.state === 'Disabled') && <button className="btn icon" title={live ? 'Disable link' : 'Enable link'} aria-label="Toggle link" onClick={() => toggle(r)}><Icon name={live ? 'pause' : 'play'} /></button>}
                    <button className="btn icon del" title="Delete" aria-label="Delete" onClick={() => remove(r)}><Icon name="trash" /></button>
                  </div></td>
                </tr>);
            })}</tbody>
          </table></div>)}
      </div>
    </>
  );
}