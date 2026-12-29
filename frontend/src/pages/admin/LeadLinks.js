import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../api';
import Icon from '../../components/Icon';
import PageHead from '../../components/PageHead';
import { useUI } from '../../components/UI';
import { COMPANY } from '../../config';
import { copyText, fmtDate, wa } from '../../utils';
import QrModal, { QrPanel } from '../../components/QrCard';
import FormBuilder from './FormBuilder';

const TONE = { Active: 'green', Submitted: 'blue', Disabled: 'gray', Expired: 'amber', Submitting: 'amber' };
const linkOf = t => `${window.location.origin}/form/${t}`;
const msgOf = (title, url) => `Hello,\nThis is ${COMPANY}. Please fill in this form:\n${title}\n${url}`;

export default function LeadLinks() {
  const ui = useUI();
  const nav = useNavigate();
  const [rows, setRows] = useState(null);
  const [emps, setEmps] = useState([]);
  const [edit, setEdit] = useState(null);   // null = list, {} = naya form, row = edit
  const [fresh, setFresh] = useState(null); // abhi save hua form ka link
  const [qr, setQr] = useState(null);       // QR code dikhane wala form { url, title }

  const load = useCallback(() => api('GET', 'lead_forms').then(setRows).catch(e => { setRows([]); ui.toast(e.message, 'err'); }), [ui]);
  useEffect(() => { load(); api('GET', 'employees').then(l => setEmps(l.filter(e => e.status !== 'Inactive'))).catch(() => {}); }, [load]);

  const copy = async url => ui.toast((await copyText(url)) ? 'Link copied' : 'Could not copy. Please copy it manually.');
  const toggle = async r => {
    try { await api('PUT', `lead_forms/${r.id}/status`, { status: r.state === 'Disabled' ? 'Active' : 'Disabled' }); ui.toast(r.state === 'Disabled' ? 'Form enabled' : 'Form disabled'); load(); }
    catch (e) { ui.toast(e.message, 'err'); }
  };
  const remove = async r => {
    if (!(await ui.confirm('This link will stop working and the form will move to Recently deleted for 30 days. Leads that already came from it will stay in Customers & leads.'))) return;
    try { await api('DELETE', `lead_forms/${r.id}`); ui.toast('Form deleted'); load(); } catch (e) { ui.toast(e.message, 'err'); }
  };
  const duplicate = async r => {
    try {
      const x = await api('POST', 'lead_forms', { title: (r.title || r.label) + ' (copy)', intro: r.intro, thanks: r.thanks, assigned_id: r.assigned_id, max_responses: r.max_responses, fields: r.fields });
      ui.toast('Form duplicated'); load(); return x;
    } catch (e) { ui.toast(e.message, 'err'); }
  };

  if (edit) {
    return (
      <>
        <PageHead title={edit.id ? 'Edit form' : 'Create a form'} desc="The form has the same fields as Add lead. Share one link and every response becomes a lead." />
        <FormBuilder form={edit.id ? edit : null} emps={emps} onCancel={() => setEdit(null)}
          onSaved={(token, edited) => {
            setEdit(null); load();
            api('GET', 'lead_forms').then(l => { const f = l.find(x => x.token === token); setFresh({ title: f ? f.title || f.label : 'Your form', url: linkOf(token), edited }); }).catch(() => setFresh({ title: 'Your form', url: linkOf(token), edited }));
          }} />
      </>);
  }

  return (
    <>
      <PageHead title="Lead form links" desc="Create a form link with the same fields as Add lead. Share it anywhere and every response lands in Customers & leads.">
        <button className="btn primary" onClick={() => { setFresh(null); setEdit({}); }}><Icon name="plus" />Create new form</button>
      </PageHead>

      {fresh && (
        <div className="fb-link" style={{ margin: '0 0 16px', padding: 14, borderRadius: 12, background: 'var(--green-t)', display: 'flex', gap: 18, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ flex: 1, minWidth: 240 }}>
            <b>{fresh.edited ? 'Form updated' : 'Form is ready'}: {fresh.title}</b>
            <div style={{ margin: '8px 0 10px', wordBreak: 'break-all', fontFamily: 'monospace', fontSize: 13.5 }}>{fresh.url}</div>
            <div className="row-gap">
              <button className="btn" onClick={() => copy(fresh.url)}><Icon name="copy" />Copy link</button>
              <button className="btn wa" onClick={() => wa('', msgOf(fresh.title, fresh.url))}><Icon name="chat" />Share on WhatsApp</button>
              <button className="btn sm" onClick={() => setFresh(null)}>Close</button>
            </div>
          </div>
          <div style={{ textAlign: 'center' }}>
            <QrPanel url={fresh.url} title={fresh.title} size={170} compact />
            <button className="btn sm" style={{ marginTop: 8 }} onClick={() => setQr({ url: fresh.url, title: fresh.title })}><Icon name="grid" />QR code & download</button>
          </div>
        </div>)}

      <div className="panel">
        {rows === null ? (
          <div style={{ padding: 20, display: 'grid', gap: 16 }}>{[1, 2, 3].map(i => <div className="sk" key={i} />)}</div>
        ) : rows.length === 0 ? (
          <div className="empty"><Icon name="send" /><h3>No forms yet</h3><p>Create your first form, copy its link and share it with anyone.</p>
            <button className="btn primary" onClick={() => setEdit({})}><Icon name="plus" />Create new form</button></div>
        ) : (
          <div className="scroll"><table className="rt">
            <thead><tr><th>Form</th><th>Status</th><th>Responses</th><th>Assigned to</th><th>Valid till</th><th className="act-cell">Actions</th></tr></thead>
            <tbody>{rows.map(r => {
              const url = linkOf(r.token), live = r.state === 'Active', custom = !!r.fields, name = r.title || r.label;
              return (
                <tr key={r.id}>
                  <td data-label="Form"><div className="prim"><b>{name}</b><small>{custom ? `${r.fields.filter(f => f.type !== 'section').length} questions · created ${fmtDate(r.created_at)}` : `One client only${r.contact ? ' · ' + r.contact : ''}`}</small></div></td>
                  <td data-label="Status"><span className={'pill ' + (TONE[r.state] || 'gray')}>{r.state}</span></td>
                  <td data-label="Responses">{custom ? <b>{r.responses}{r.max_responses ? ` / ${r.max_responses}` : ''}</b> : r.customer_id ? '1' : <span className="muted">0</span>}</td>
                  <td data-label="Assigned to">{r.assigned_to || <span className="muted">—</span>}</td>
                  <td data-label="Valid till">{r.expires_on ? fmtDate(r.expires_on) : <span className="muted">No expiry</span>}</td>
                  <td className="act-cell"><div className="acts">
                    {live && <button className="btn icon" title="Copy link" aria-label="Copy link" onClick={() => copy(url)}><Icon name="copy" /></button>}
                    {live && <button className="btn icon" title="QR code" aria-label="QR code" onClick={() => setQr({ url, title: name })}><Icon name="grid" /></button>}
                    {live && <button className="btn icon wa-i" title="Share on WhatsApp" aria-label="Share on WhatsApp" onClick={() => wa(r.phone || '', msgOf(name, url))}><Icon name="chat" /></button>}
                    {custom && <button className="btn icon" title="Edit form" aria-label="Edit form" onClick={() => { setFresh(null); setEdit(r); }}><Icon name="edit" /></button>}
                    {custom && <button className="btn icon" title="Duplicate form" aria-label="Duplicate form" onClick={() => duplicate(r)}><Icon name="file" /></button>}
                    {(r.customer_id || r.responses > 0) && <button className="btn icon" title="View leads" aria-label="View leads" onClick={() => nav('/admin/customers')}><Icon name="eye" /></button>}
                    {(live || r.state === 'Disabled') && <button className="btn icon" title={live ? 'Disable link' : 'Enable link'} aria-label="Toggle link" onClick={() => toggle(r)}><Icon name={live ? 'pause' : 'play'} /></button>}
                    <button className="btn icon del" title="Delete" aria-label="Delete" onClick={() => remove(r)}><Icon name="trash" /></button>
                  </div></td>
                </tr>);
            })}</tbody>
          </table></div>)}
      </div>
      {qr && <QrModal url={qr.url} title={qr.title} onClose={() => setQr(null)} />}
    </>
  );
}
