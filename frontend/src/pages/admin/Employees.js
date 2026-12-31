import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { api } from '../../api';
import { openDataUrl } from '../../components/FilePick';
import Icon from '../../components/Icon';
import ListPage from '../../components/ListPage';
import { manageLogin } from '../../components/manageLogin';
import { useAuth } from '../../components/AuthContext';
import { capOf } from '../../config';
import { printEmployee } from '../../printA4';
import { F, fmtDate, timeAgo, wa } from '../../utils';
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
  noun: 'employee', primary: 'name', secondary: r => r.email || '', badges: ['status'], required: ['name'], drawerWide: true,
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
  labels: { name: 'Employee', department: 'Department / role', login: 'Portal login', role: 'Role / designation', id: 'Employee ID', referred_by: 'Referred by', aadhaar: 'Aadhaar number', bank_holder: 'Account holder',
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
  tableClass: 'emp-t',
  cols: ['name', 'department', 'phone', 'joined', 'status', ...(hr ? [] : ['login'])],
  csvCols: ['id', 'name', 'department', 'role', 'phone', 'email', 'joined', 'status', ...(hr ? [] : ['login'])],
  csvLabels: { name: 'Full name', department: 'Department' },
  detailFields: ['id', 'department', 'role', 'phone', 'email', 'joined', 'referred_by', 'address', 'aadhaar', 'bank_holder', 'bank_name', 'bank_account', 'ifsc', 'branch', 'upi', 'other_doc_name', 'notes', ...(hr ? [] : ['login'])],
  detailExtra: r => <Docs key={r.id} resource={hr ? 'hr/employees' : 'employees'} id={r.id} name={r.name} dept={r.department} other={r.other_doc_name} />,
  detailTop: r => (r.photo ? <img className="dphoto" src={r.photo} alt={r.name} /> : null),
  render: {
    name: r => (
      <div className="pn">
        <span className="av sm">{r.photo ? <img src={r.photo} alt="" /> : String(r.name || '?')[0].toUpperCase()}</span>
        <div><b title={r.name}>{r.name || '—'}</b><small><span className="emp-id">EMP-{String(r.id).padStart(3, '0')}</span>{r.email ? ` · ${r.email}` : ''}</small></div>
      </div>),
    id: r => <b className="emp-nw" style={{ color: 'var(--primary)' }}>EMP-{String(r.id).padStart(3, '0')}</b>,
    department: r => (r.department || r.role ? (
      <div className="emp-dr">
        {r.department ? <span className="emp-dept">{r.department}</span> : null}
        {r.role && r.role !== r.department ? <small title={r.role}>{r.role}</small> : null}
      </div>) : <span className="muted">—</span>),
    role: r => <span className="emp-nw">{r.role || '—'}</span>,
    phone: r => (r.phone ? <a className="emp-nw emp-tel" href={'tel:' + String(r.phone).replace(/[^\d+]/g, '')} onClick={e => e.stopPropagation()}>{r.phone}</a> : <span className="muted">—</span>),
    joined: r => (r.joined ? <span className="emp-nw">{fmtDate(r.joined)}</span> : <span className="muted">—</span>),
    login: r => r.username ? (
      <div className="emp-login">
        <span className="emp-lr"><span className={'pill ' + (r.login_enabled ? 'green' : 'gray')}>{r.login_enabled ? 'Enabled' : 'Disabled'}</span><b title={'@' + r.username}>@{r.username}</b></span>
        <small>{r.last_login ? 'Seen ' + timeAgo(r.last_login) : 'Never logged in'}</small>
      </div>
    ) : <span className="muted emp-nw">No login yet</span>,
  },
  csv: { id: r => 'EMP-' + String(r.id).padStart(3, '0'), login: r => (r.username ? r.username + (r.login_enabled ? '' : ' (disabled)') : '') },
  actions: (r, reload, ui) => [['Print', () => printEmployee(r)], ...(hr ? [] : [['Login', manageLogin(r, reload, ui, depts)]])],
});

// base = 'employees' (admin) ya 'hr/employees' (HR login)
// Employee form link: ye link bhejo, employee khud apni details aur documents bhar deta hai
function LinkModal({ close, base }) {
  const [token, setToken] = useState(null), [msg, setMsg] = useState('');
  // eslint-disable-next-line react-hooks/exhaustive-deps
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

// Lambe numbers (Aadhaar / account) default me chhupe rehte hain, "Show" dabane par dikhte hain
const mask = (v, keep = 4) => { const t = String(v || '').replace(/\s+/g, ''); return t.length > keep ? '•••• ' + t.slice(-keep) : t; };
const tenure = j => {
  const d = j ? new Date(String(j).slice(0, 10) + 'T00:00:00') : null, n = new Date();
  if (!d || isNaN(d)) return '';
  let m = (n.getFullYear() - d.getFullYear()) * 12 + n.getMonth() - d.getMonth();
  if (n.getDate() < d.getDate()) m--;
  if (m < 0) return 'Joining soon';
  if (m < 1) return 'Joined recently';
  const y = Math.floor(m / 12), mo = m % 12;
  return [y ? `${y} yr` : '', mo ? `${mo} mo` : ''].filter(Boolean).join(' ') + ' with us';
};

function Row({ label, value, wide, always }) {
  const has = !!String(value ?? '').trim();
  if (!has && !always) return null;
  return <div className={'ev-row' + (wide ? ' wide' : '')}><dt>{label}</dt><dd className={has ? '' : 'na'}>{has ? value : 'Not added'}</dd></div>;
}
function Secret({ label, value }) {
  const [show, setShow] = useState(false);
  if (!String(value || '').trim()) return null;
  return (
    <div className="ev-row"><dt>{label}</dt>
      <dd className="sec"><span className="mono">{show ? value : mask(value)}</span>
        <button type="button" className="ev-link" onClick={() => setShow(s => !s)} aria-pressed={show}><Icon name={show ? 'eyeoff' : 'eye'} />{show ? 'Hide' : 'Show'}</button></dd></div>);
}

// View: employee ki poori details + uploaded documents (photo seedhe dikhti hai). Print alag button hai aur usme documents nahi aate.
export function EmployeeView({ r, resource, dept, close }) {
  const [d, setD] = useState(null);
  const closeRef = useRef(null);
  useEffect(() => { let on = true; api('GET', `${resource}/${r.id}/documents`).then(x => on && setD(x)).catch(() => on && setD({})); return () => { on = false; }; }, [resource, r.id]);
  // Esc se band, peeche ka page scroll na ho, aur Close button par focus
  useEffect(() => {
    const key = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', key);
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    if (closeRef.current) closeRef.current.focus();
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = prev; };
  }, [close]);

  const id = 'EMP-' + String(r.id).padStart(3, '0');
  const list = DOCS.filter(([k]) => k !== 'signature' || capOf(dept) === 'hr');
  const nm = (k, label) => (k === 'other_doc' && r.other_doc_name ? `Other: ${r.other_doc_name}` : label);
  const added = d ? list.filter(([k]) => d[k]) : [], pending = d ? list.filter(([k]) => !d[k]) : [];
  const title = r.role && r.role !== r.department ? [r.role, r.department].filter(Boolean).join(' · ') : (r.department || r.role || '');
  const digits = String(r.phone || '').replace(/[^\d+]/g, '');
  const hasBank = ['bank_holder', 'bank_name', 'bank_account', 'ifsc', 'branch', 'upi', 'aadhaar'].some(k => String(r[k] || '').trim());
  const open = (v, k) => openDataUrl(v, `${r.name || 'employee'}-${k}`);

  return createPortal(
    <div className="ev-bg" role="dialog" aria-modal="true" aria-label={'Employee ' + (r.name || id)}>
      <div className="ev-bar"><div className="ev-bar-in">
        <button ref={closeRef} className="btn" onClick={close}><Icon name="back" />Back</button>
        <h1>Employee profile</h1>
        <button className="btn primary" onClick={() => printEmployee({ ...r, _docs: d })}><Icon name="print" /><span className="ev-hide-sm">Print details</span><span className="ev-show-sm">Print</span></button>
      </div></div>

      <div className="ev-wrap">
        <aside className="ev-side">
          <span className="ev-av">{r.photo ? <img src={r.photo} alt={r.name || ''} /> : String(r.name || '?')[0].toUpperCase()}</span>
          <div className="ev-who">
            <h2>{r.name}</h2>
            {title && <p className="ev-title">{title}</p>}
            <div className="ev-chips">
              <span className={'pill ' + (r.status === 'Active' ? 'green' : 'gray')}>{r.status || 'Active'}</span>
              <span className="ev-id">{id}</span>
            </div>
            {r.joined && <p className="ev-join"><Icon name="calendar" />Joined {fmtDate(r.joined)}{tenure(r.joined) && <small>{tenure(r.joined)}</small>}</p>}
          </div>
          {(digits || r.email) && (
            <div className="ev-quick">
              {digits && <a className="btn" href={'tel:' + digits}>Call</a>}
              {digits && <button type="button" className="btn" onClick={() => wa(r.phone, `Hi ${String(r.name || '').split(' ')[0]}, `)}>WhatsApp</button>}
              {r.email && <a className="btn" href={'mailto:' + r.email}>Email</a>}
            </div>)}
          {r.username && (
            <div className="ev-login">
              <b>Portal login</b>
              <span><span className={'pill ' + (r.login_enabled ? 'green' : 'gray')}>{r.login_enabled ? 'Enabled' : 'Disabled'}</span> @{r.username}</span>
              <small>{r.last_login ? 'Last seen ' + timeAgo(r.last_login) : 'Never logged in'}</small>
            </div>)}
        </aside>

        <div className="ev-main">
          <section className="ev-card">
            <h3>Contact &amp; work</h3>
            <dl className="ev-dl">
              <Row label="Phone" value={r.phone} always />
              <Row label="Email" value={r.email} always />
              <Row label="Department" value={r.department} always />
              <Row label="Role / designation" value={r.role} always />
              <Row label="Joining date" value={r.joined ? fmtDate(r.joined) : ''} always />
              <Row label="Referred by" value={r.referred_by} />
              <Row label="Address" value={r.address} wide />
            </dl>
          </section>

          <section className="ev-card">
            <h3>Identity &amp; bank</h3>
            {hasBank ? (
              <dl className="ev-dl">
                <Secret label="Aadhaar number" value={r.aadhaar} />
                <Row label="Account holder" value={r.bank_holder} />
                <Row label="Bank" value={r.bank_name} />
                <Secret label="Account number" value={r.bank_account} />
                <Row label="IFSC code" value={r.ifsc} />
                <Row label="Branch" value={r.branch} />
                <Row label="UPI ID" value={r.upi} />
              </dl>) : <p className="ev-empty">No identity or bank details added yet.</p>}
          </section>

          {r.notes && <section className="ev-card"><h3>Notes</h3><p className="ev-notes">{r.notes}</p></section>}

          <section className="ev-card">
            <div className="ev-dh"><h3>Documents</h3>{d && <span className="ev-count">{added.length} of {list.length} added</span>}</div>
            {d === null ? <p className="muted">Loading documents…</p> : (
              <>
                {d && <div className="ev-prog" aria-hidden="true"><span style={{ width: (list.length ? Math.round((added.length / list.length) * 100) : 0) + '%' }} /></div>}
                {added.length > 0 ? (
                  <div className="ev-docs">
                    {added.map(([k, label]) => {
                      const v = d[k], img = /^data:image\//.test(v || '');
                      return (
                        <figure key={k} className="ev-doc">
                          <button type="button" className="ev-pic" onClick={() => open(v, k)} aria-label={'Open ' + nm(k, label)}>
                            {img ? <img src={v} alt={nm(k, label)} /> : <span><b>{/^data:application\/pdf/.test(v) ? 'PDF' : 'DOC'}</b><small>Tap to open</small></span>}
                          </button>
                          <figcaption><b>{nm(k, label)}</b><button type="button" className="ev-link" onClick={() => open(v, k)}>Open full size</button></figcaption>
                        </figure>);
                    })}
                  </div>) : <p className="ev-empty">No documents uploaded yet.</p>}
                {pending.length > 0 && (
                  <div className="ev-pend"><span>Not added yet</span>{pending.map(([k, label]) => <i key={k}>{nm(k, label)}</i>)}</div>)}
              </>)}
          </section>
        </div>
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
