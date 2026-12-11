import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { api } from '../../api';
import { openDataUrl } from '../../components/FilePick';
import Icon from '../../components/Icon';
import ListPage from '../../components/ListPage';
import { manageLogin } from '../../components/manageLogin';
import { useAuth } from '../../components/AuthContext';
import { capOf } from '../../config';
import { printEmployee } from '../../printA4';
import { F, fmtDate } from '../../utils';
import './employeeDocs.css';

const DOCS = [['signature', 'Signature'], ['aadhaar_photo', 'Aadhaar card'], ['passbook_photo', 'Bank passbook'], ['address_proof', 'Address proof'], ['resume', 'Resume'], ['offer_letter', 'Offer letter'], ['degree', 'Degree'], ['other_doc', 'Other document']];

// Side panel me employee ke documents (kholne ke liye View dabao)
function Docs({ resource, id, name, dept, other }) {
  const [d, setD] = useState(null);
  useEffect(() => { let on = true; api('GET', `${resource}/${id}/documents`).then(x => { if (on) setD(x); }).catch(() => { if (on) setD({}); }); return () => { on = false; }; }, [resource, id]);
  return (
    <div className="docs" style={{ marginTop: 14 }}>
      <div className="kv" style={{ display: 'block' }}><span>Documents</span></div>
      {d === null ? <p className="muted">Loading…</p> : (
        <div className="edocs">
          {DOCS.filter(([k]) => k !== 'signature' || capOf(dept) === 'hr').map(([k, label]) => {
            const v = d[k], isImg = /^data:image\//.test(v || ''), nm = k === 'other_doc' && other ? `Other: ${other}` : label, open = () => openDataUrl(v, `${name || 'employee'}-${k}`);
            return (
              <div className={'edoc' + (v ? '' : ' none')} key={k}>
                {v ? (
                  <button type="button" className="edoc-pic" onClick={open} aria-label={'Open ' + nm}>
                    {isImg ? <img src={v} alt={nm} /> : <span><b>{/^data:application\/pdf/.test(v) ? 'PDF' : 'DOC'}</b><small>Tap to open</small></span>}
                  </button>) : <div className="edoc-pic empty"><Icon name="file" /></div>}
                <div className="edoc-cap"><b>{nm}</b>{v ? <button type="button" className="btn sm" onClick={open}>Open full size</button> : <small className="muted">Not added</small>}</div>
              </div>);
          })}
        </div>)}
    </div>);
}

const make = (hr, depts, openLink, openView) => ({
  noun: 'employee', primary: 'name', secondary: r => r.email || r.phone, badges: ['status'], required: ['name'], drawerWide: true,
  title: 'Employees', desc: hr ? 'Manage your team, roles and details.' : 'Manage your team and roles. Logins are created from the Employee logins page.', addLabel: 'Add employee',
  onView: openView,
  headerActions: () => [['Employee link', openLink, 'send']],
  tabs: [['All employees', () => true], ['Active', r => r.status === 'Active'], ['Inactive', r => r.status === 'Inactive']],
  filters: [...(hr ? [] : [{ field: 'department', label: 'Department', opts: depts.map(d => d.key) }]), { field: 'role', label: 'Role' }],
  cards: rows => [
    ['Total employees', rows.length, true, 'users', 'blue'],
    ['Active employees', rows.filter(r => r.status === 'Active').length, true, 'check', 'green'],
    ['Inactive', rows.filter(r => r.status === 'Inactive').length, true, 'clock', 'amber'],
    ['With login', rows.filter(r => r.username).length, true, 'key', 'violet'],
    ['Departments', new Set(rows.map(r => r.department).filter(Boolean)).size, true, 'columns', 'red'],
  ],
  labels: { login: 'Portal login', role: 'Role / designation', id: 'Employee ID', referred_by: 'Referred by', aadhaar: 'Aadhaar number', bank_holder: 'Account holder',
    bank_name: 'Bank', bank_account: 'Account number', ifsc: 'IFSC code', branch: 'Branch', upi: 'UPI ID', joined: 'Joining date', other_doc_name: 'Other document name' },
  fields: [
    F('photo', 'Profile photo', 'image', { round: true, maxPx: 400, pick: 'Choose photo' }),
    F('name', 'Full name'), F('role', 'Role / designation'),
    ...(hr ? [] : [F('department', 'Department', 'select', { opts: depts.map(d => d.key) })]),
    F('phone', 'Phone'), F('email', 'Email'), F('joined', 'Joining date', 'date'),
    F('status', 'Status', 'select', { opts: ['Active', 'Inactive'], def: () => 'Active' }),
    F('referred_by', 'Referred by (optional)', 'text', { hint: 'Name of the person who referred this employee' }),
    F('address', 'Address', 'textarea'),
    F('aadhaar', 'Aadhaar number (12 digits)', 'text', { section: 'Aadhaar card' }),
    F('aadhaar_photo', 'Card photo or scan (optional)', 'image', { lazy: true, maxPx: 1100, quality: 0.7, pick: 'Choose file' }),
    F('bank_holder', 'Account holder name', 'text', { section: 'Bank details' }), F('bank_name', 'Bank name'), F('bank_account', 'Account number'),
    F('ifsc', 'IFSC code'), F('branch', 'Branch'), F('upi', 'UPI ID (optional)'),
    F('passbook_photo', 'Bank passbook photo (optional)', 'file', { lazy: true, pick: 'Choose photo / PDF' }),
    F('address_proof', 'Address proof (optional)', 'file', { lazy: true, pick: 'Choose photo / PDF', section: 'Documents', hint: 'Photo, PDF or Word file, max 3 MB each' }),
    F('resume', 'Resume (optional)', 'file', { lazy: true, pick: 'Choose PDF / Word' }),
    F('offer_letter', 'Offer letter (optional)', 'file', { lazy: true, pick: 'Choose PDF / Word' }),
    F('degree', 'Degree / qualification certificate (optional)', 'file', { lazy: true, pick: 'Choose photo / PDF' }),
    F('other_doc_name', 'Other document name (optional)', 'text', { hint: 'For example: Experience letter, PAN card, Relieving letter' }),
    F('other_doc', 'Other document (optional)', 'file', { lazy: true, pick: 'Choose photo / PDF' }),
    F('signature', 'Signature', 'signature', { lazy: true, section: 'Signature (administration staff)', requiredIf: v => capOf(v.department) === 'hr', hint: 'Compulsory for the administration department (the one that manages staff, salary slips and offer letters). Sign on white paper with a dark pen and upload a clear photo. It appears automatically on salary slips and offer letters issued by this person.' }),
    F('notes', 'Notes', 'textarea', { section: 'Other' }),
  ],
  cols: ['id', 'name', 'department', 'role', 'phone', 'joined', 'status', ...(hr ? [] : ['login'])],
  detailFields: ['id', 'department', 'role', 'phone', 'email', 'joined', 'referred_by', 'address', 'aadhaar', 'bank_holder', 'bank_name', 'bank_account', 'ifsc', 'branch', 'upi', 'other_doc_name', 'notes', ...(hr ? [] : ['login'])],
  detailExtra: r => <Docs key={r.id} resource={hr ? 'hr/employees' : 'employees'} id={r.id} name={r.name} dept={r.department} other={r.other_doc_name} />,
  detailTop: r => (r.photo ? <img className="dphoto" src={r.photo} alt={r.name} /> : null),
  render: {
    name: r => (
      <div className="pn">
        <span className="av sm">{r.photo ? <img src={r.photo} alt="" /> : String(r.name || '?')[0].toUpperCase()}</span>
        <div><b>{r.name || '—'}</b><small>{r.email || r.phone}</small></div>
      </div>),
    id: r => <b style={{ color: 'var(--primary)' }}>EMP-{String(r.id).padStart(3, '0')}</b>,
    login: r => r.username ? (
      <div><span className={'pill ' + (r.login_enabled ? 'green' : 'gray')}>{r.login_enabled ? 'Enabled' : 'Disabled'}</span>
        <small>@{r.username}{r.last_login ? ' · last seen ' + fmtDate(r.last_login) : ' · never logged in'}</small></div>
    ) : <span className="muted">No login yet</span>,
  },
  csv: { id: r => 'EMP-' + String(r.id).padStart(3, '0'), login: r => (r.username ? r.username + (r.login_enabled ? '' : ' (disabled)') : '') },
  actions: (r, reload, ui) => [['Print', () => printEmployee(r)], ...(hr ? [] : [['Login', manageLogin(r, reload, ui, depts)]])],
});

// base = 'employees' (admin) ya 'hr/employees' (HR login)
// Employee form link: ye link bhejo, employee khud apni details aur documents bhar deta hai
function LinkModal({ close, base }) {
  const [token, setToken] = useState(null), [msg, setMsg] = useState('');
  useEffect(() => { api('GET', (base === 'employees' ? '' : 'hr/') + 'employee-form/link').then(r => setToken(r.token)).catch(e => setMsg(e.message)); }, []);
  const link = token ? `${window.location.origin}/employee-form/${token}` : '';
  const copy = () => navigator.clipboard.writeText(link).then(() => setMsg('Link copied')).catch(() => setMsg('Select the link and copy it'));
  return createPortal(
    <div className="elink-bg" onClick={close}>
      <div className="elink" role="dialog" aria-label="Employee form link" onClick={e => e.stopPropagation()}>
        <button className="btn icon" aria-label="Close" onClick={close} style={{ float: 'right' }}><Icon name="x" /></button>
        <h3>Employee form link</h3>
        <p className="muted">Send this link to a new employee. They fill in their details and upload Aadhaar card, bank passbook, degree, offer letter and other documents. Their record appears in this Employees list.</p>
        {token ? <input readOnly value={link} onFocus={e => e.target.select()} aria-label="Employee form link" /> : <p className="muted">{msg || 'Loading…'}</p>}
        {token && <div className="row-gap" style={{ marginTop: 12 }}>
          <button className="btn primary" onClick={copy}>Copy link</button>
          <button className="btn tint" onClick={() => window.open('https://wa.me/?text=' + encodeURIComponent('Please fill in your employee details and upload your documents: ' + link), '_blank', 'noopener')}>WhatsApp</button>
          <button className="btn" onClick={() => window.open(link, '_blank', 'noopener')}>Open form</button>
        </div>}
        {msg && token && <p role="status" className="muted">{msg}</p>}
      </div>
    </div>, document.body);
}

const FACTS = [['id', 'Employee ID'], ['department', 'Department'], ['role', 'Role / designation'], ['phone', 'Phone'], ['email', 'Email'], ['joined', 'Joining date'], ['status', 'Status'], ['referred_by', 'Referred by'],
  ['address', 'Address'], ['aadhaar', 'Aadhaar number'], ['bank_holder', 'Account holder'], ['bank_name', 'Bank'], ['bank_account', 'Account number'], ['ifsc', 'IFSC code'], ['branch', 'Branch'], ['upi', 'UPI ID'], ['notes', 'Notes']];

// View: employee ki poori details + uploaded documents (photo seedhe dikhti hai). Print alag button hai aur usme documents nahi aate.
export function EmployeeView({ r, resource, dept, close }) {
  const [d, setD] = useState(null);
  useEffect(() => { let on = true; api('GET', `${resource}/${r.id}/documents`).then(x => on && setD(x)).catch(() => on && setD({})); return () => { on = false; }; }, [resource, r.id]);
  const val = k => (k === 'id' ? 'EMP-' + String(r.id).padStart(3, '0') : k === 'joined' ? (r.joined ? fmtDate(r.joined) : '') : r[k]);
  const list = DOCS.filter(([k]) => k !== 'signature' || capOf(dept) === 'hr');
  const nm = (k, label) => (k === 'other_doc' && r.other_doc_name ? `Other: ${r.other_doc_name}` : label);
  return createPortal(
    <div className="ev-bg">
      <div className="ev-bar"><button className="btn" onClick={close}><Icon name="x" />Close</button><button className="btn primary" onClick={() => printEmployee(r)}><Icon name="print" />Print details</button></div>
      <div className="ev-card">
        <div className="ev-head">
          <span className="ev-av">{r.photo ? <img src={r.photo} alt="" /> : String(r.name || '?')[0].toUpperCase()}</span>
          <div><h2>{r.name}</h2><p>{[r.role, r.department].filter(Boolean).join(' · ')}</p></div>
          <span className={'pill ' + (r.status === 'Active' ? 'green' : 'gray')}>{r.status}</span>
        </div>
        <h3>Details</h3>
        <dl className="ev-dl">{FACTS.filter(([k]) => k !== 'status').map(([k, l]) => <div key={k}><dt>{l}</dt><dd>{val(k) || '-'}</dd></div>)}</dl>
        <h3>Documents</h3>
        {d === null ? <p className="muted">Loading documents…</p> : (
          <div className="ev-docs">
            {list.map(([k, label]) => {
              const v = d[k], img = /^data:image\//.test(v || ''), open = () => openDataUrl(v, `${r.name || 'employee'}-${k}`);
              return (
                <figure key={k} className={'ev-doc' + (v ? '' : ' none')}>
                  {v ? <button type="button" className="ev-pic" onClick={open} aria-label={'Open ' + nm(k, label)}>{img ? <img src={v} alt={nm(k, label)} /> : <span><b>{/^data:application\/pdf/.test(v) ? 'PDF' : 'DOC'}</b><small>Tap to open</small></span>}</button>
                    : <div className="ev-pic empty"><Icon name="file" /></div>}
                  <figcaption><b>{nm(k, label)}</b>{v ? <button type="button" className="btn sm" onClick={open}>Open full size</button> : <small className="muted">Not added</small>}</figcaption>
                </figure>);
            })}
          </div>)}
      </div>
    </div>, document.body);
}

export default function Employees({ base = 'employees' }) {
  const { crm } = useAuth();
  const [linkOpen, setLinkOpen] = useState(false), [view, setView] = useState(null);
  return (<>
    <ListPage resource={base} cfg={make(base !== 'employees', crm.departments, () => setLinkOpen(true), r => setView(r))} />
    {linkOpen && <LinkModal base={base} close={() => setLinkOpen(false)} />}
    {view && <EmployeeView r={view} resource={base} dept={view.department} close={() => setView(null)} />}
  </>);
}
