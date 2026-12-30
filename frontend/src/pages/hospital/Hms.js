import { useCallback, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { api } from '../../api';
import PageHead from '../../components/PageHead';
import { useAuth } from '../../components/AuthContext';
import { useUI } from '../../components/UI';
import { csvDownload } from '../../utils';
import { brand } from '../../company';
import { Dashboard, NewPrescription, Profile } from './DoctorDesk';
import Extras, { Files, barcode, pickFile } from './HmsExtras';
import './hms.css';

const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const today = () => new Date().toLocaleDateString('en-CA');
const low = r => r['Reorder level'] && Number(r.Quantity) <= Number(r['Reorder level']);
const expired = r => r.Expiry && r.Expiry <= today();

function DeskReport() {
  const ui = useUI();
  const [day, setDay] = useState(today());
  const [list, setList] = useState([]);
  useEffect(() => { api('GET', `hms/desk-report?day=${day}`).then(setList).catch(e => ui.toast(e.message, 'err')); }, [day, ui]);
  return (
    <>
      <PageHead title="Reports" desc="Records added on the selected day" />
      <div className="card">
        <input type="date" aria-label="Report date" value={day} onChange={e => setDay(e.target.value)} />
        {list.map(([l, v]) => <p key={l}>{l}: <b>{v}</b></p>)}
      </div>
    </>
  );
}

export default function Hms() {
  const ui = useUI();
  const { crm, user } = useAuth();
  const desk = user && user.role === 'employee' && user.department === 'Reception & Billing';
  const { mod } = useParams();
  const [st, setSt] = useState('');
  const [day, setDay] = useState('');
  const [params, setParams] = useSearchParams();
  const [mods, setMods] = useState([]);
  const [rows, setRows] = useState([]);
  const [patients, setPatients] = useState([]);
  const [form, setForm] = useState(null);
  const [line, setLine] = useState(null);
  const [q, setQ] = useState('');
  const [files, setFiles] = useState(null);
  const [sign, setSign] = useState('');
  const want = { register: 'patients', history: 'patients', discharge: 'admissions' }[mod] || mod || params.get('m');
  const m = mods.find(x => x.key === want) || (mod ? undefined : mods[0]);
  const key = m && m.key;
  const fail = useCallback(e => ui.toast(e.message, 'err'), [ui]);
  const load = useCallback(() => {
    api('GET', 'hms/modules').then(setMods).catch(fail);
    api('GET', 'hms/patients').then(setPatients).catch(fail);
    api('GET', 'hms/settings').then(s => setSign(s.signature)).catch(() => {});
    if (key) api('GET', `hms/r/${key}`).then(setRows).catch(fail);
  }, [key, fail]);
  useEffect(() => { setRows([]); setForm(null); setFiles(null); setQ(''); setSt(''); setDay(''); load(); }, [load, mod]);
  // "Patient Registration" menu: form seedha khula mile
  useEffect(() => { if (mod === 'register' && key) setForm({ patient: '' }); }, [mod, key]);
  // Department alert: har 20 sec me naya pending kaam aaya to message
  useEffect(() => {
    const t = setInterval(() => !document.hidden && api('GET', 'hms/modules').then(next => setMods(old => {
      next.forEach(n => { const o = old.find(x => x.key === n.key); if (o && n.pending > o.pending) ui.toast(`New in ${n.title}`); });
      return next;
    })).catch(() => {}), 20000);
    return () => clearInterval(t);
  }, [ui]);
  const dispense = async r => {
    try {
      const meds = await api('GET', 'hms/r/medicines');
      const name = x => `${x.Name} ${x.Batch || ''} (stock ${x.Quantity || 0}) #${x.id}`;
      if (!meds.length) return ui.toast('Add medicines in Medicine stock first', 'err');
      const v = await ui.ask(`Dispense for ${r.patient}`, [{ name: 'm', label: 'Medicine', opts: meds.map(name), def: name(meds[0]) }, { name: 'qty', label: 'Quantity' }], 'Dispense');
      if (!v) return null;
      await api('POST', `hms/r/prescriptions/${r.id}/dispense`, { medicine: v.m.split('#').pop(), qty: v.qty });
      return load();
    } catch (x) { return fail(x); }
  };
  const whatsapp = r => {
    const p = patients.find(x => x.label === (r.patient || `${r.Name} (${r.UHID})`));
    const phone = String((p && p.phone) || '').replace(/\D/g, '');
    if (!phone) return ui.toast('No phone number for this patient', 'err');
    const msg = `Dear ${p.label.split(' (')[0]}, this is a message from ${crm.name || 'our hospital'} about your ${m.title.toLowerCase()}${r.Date ? ` dated ${r.Date}` : ''}${r['Follow-up date'] ? `. Follow-up: ${r['Follow-up date']}` : ''}.`;
    return window.open(`https://wa.me/${phone.length === 10 ? '91' + phone : phone}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const submit = async e => {
    e.preventDefault();
    try { await api(form.id ? 'PUT' : 'POST', `hms/r/${key}${form.id ? '/' + form.id : ''}`, form); ui.toast('Saved'); setForm(null); load(); } catch (x) { fail(x); }
  };
  const del = async r => {
    if (!(await ui.confirm('Delete this record? It will move to Recently deleted for 30 days.', 'Delete'))) return;
    try { await api('DELETE', `hms/r/${key}/${r.id}`); load(); } catch (x) { fail(x); }
  };
  const print = r => {
    const w = window.open('', '_blank');
    if (!w) return ui.toast('Please allow pop-ups to print', 'err');
    const lines = [['UHID', r.UHID], ['Patient', r.patient], ...m.fields.map(f => [f.label, r[f.label]]), ['Status', r.status]].filter(x => x[1]);
    w.document.write(`<title>${esc(m.title)}</title><body style="font-family:sans-serif;padding:30px">${brand().logo ? `<img src="${brand().logo}" style="height:60px">` : ''}<h2 style="margin:0">${esc(crm.name || brand().name || 'Hospital')}</h2>${r.UHID || r['Sample ID'] || r.patient ? barcode((r.patient || '').match(/UH\d+/)?.[0] || r.UHID || r['Sample ID']) : ''}<h3>${esc(m.title)}</h3><table cellpadding="8" style="width:100%;border-collapse:collapse">${lines.map(([a, b]) => `<tr style="border-bottom:1px solid #ddd"><th align="left" width="30%">${esc(a)}</th><td style="white-space:pre-wrap">${esc(b)}</td></tr>`).join('')}</table><div style="margin-top:50px;text-align:right">${sign ? `<img src="${sign}" style="height:60px">` : '<br><br>'}<p>Authorised signature</p></div>`);
    w.document.close(); setTimeout(() => w.print(), 400); // images load hone do
    return null;
  };

  if (mod === 'reports') return <DeskReport />;
  if (mod === 'home') return <Dashboard name={user.name} />;
  if (mod === 'rx') return <NewPrescription />;
  if (mod === 'signature') return <Profile />;
  if (!m) return <PageHead title="Hospital modules" desc={mods.length ? 'You do not have access to this section.' : 'Loading…'} />;
  const cols = m.fields.filter(f => f.type !== 'area').slice(0, 5);
  const view = rows.filter(r => (!st || r.status === st) && (!day || r.Date === day) && JSON.stringify(r).toLowerCase().includes(q.toLowerCase()));
  const title = k => (mods.find(x => x.key === k) || {}).title || k;

  return (
    <>
      <PageHead title={mod === 'register' ? 'Patient registration' : key === 'patients' ? 'Patient directory' : m.title} desc={desk ? 'Reception' : user.department === 'Doctors' ? 'Doctor' : 'Hospital modules'}>
        <button type="button" className="btn" onClick={() => csvDownload(key, ['Patient', ...m.fields.map(f => f.label), 'Status'], view.map(r => [r.patient || '', ...m.fields.map(f => r[f.label]), r.status || '']))}>Export</button>{' '}
        <button type="button" className="btn primary" onClick={() => setForm({ patient: '', status: m.status[0], ...(m.fields.some(f => f.label === 'Date') ? { Date: today() } : {}) })}>Add</button>
      </PageHead>
      {!mod && <nav className="hms-nav">
        {[...new Set(mods.map(x => x.group))].map(g => (
          <div key={g}><small>{g}</small>{mods.filter(x => x.group === g).map(x => (
            <button type="button" key={x.key} className={x.key === key ? 'on' : ''} onClick={() => setParams({ m: x.key })}>{x.title} <b>{x.pending ? `${x.pending} new` : x.count}</b></button>))}</div>))}
      </nav>}
      <datalist id="hms-patients">{patients.map(p => <option key={p.label} value={p.label} />)}</datalist>
      {form && (
        <form className="card hms-form" onSubmit={submit}>
          {m.patient && <label>Patient<input list="hms-patients" required value={form.patient || ''} onChange={e => setForm({ ...form, patient: e.target.value })} placeholder="Search name or UHID" /></label>}
          {m.fields.map(f => {
            const p = { value: form[f.label] || '', onChange: e => setForm({ ...form, [f.label]: e.target.value }), disabled: f.ro };
            return (
              <label key={f.label} className={f.type === 'area' ? 'wide' : ''}>{f.label}
                {f.type === 'area' ? <textarea rows="3" {...p} /> : f.type === 'select' ? <select {...p}><option value="">Select</option>{f.opts.map(o => <option key={o}>{o}</option>)}</select> : <input type={f.type} {...p} />}
              </label>);
          })}
          {m.status.length > 0 && <label>Status<select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>{m.status.map(s => <option key={s}>{s}</option>)}</select></label>}
          {key === 'bills' && !form.id && <p className="wide muted">Leave Amount empty to add this patient’s unbilled charges automatically.</p>}
          <div className="wide"><button type="submit" className="btn primary">Save</button> <button type="button" className="btn" onClick={() => setForm(null)}>Cancel</button></div>
        </form>)}
      {files && <Files mod={key} row={files} onClose={() => setFiles(null)} />}
      {line && (
        <div className="card">
          <b>Patient timeline: {line.who}</b> <button type="button" className="btn sm" onClick={() => setLine(null)}>Close</button>
          {line.rows.map(r => <p key={r.id}><b>{title(r.module)}</b> {r.Date || r['Admit date'] || ''} {r.status || ''}<br /><span className="muted">{r.Diagnosis || r.Result || r['Test name'] || r['Medicines and dosage'] || r.Details || r.Particulars || r.BP || r.Surgery || r['Medical history'] || ''}</span></p>)}
        </div>)}
      <div className="card">
        <div className="hms-nav"><div>
          <input type="search" placeholder="Search" aria-label="Search" value={q} onChange={e => setQ(e.target.value)} />
          {m.fields.some(f => f.label === 'Date') && <input type="date" aria-label="Filter by date" value={day} onChange={e => setDay(e.target.value)} />}
          {m.status.length > 0 && ['', ...m.status].map(s => <button type="button" key={s} className={st === s ? 'on' : ''} onClick={() => setSt(s)}>{s || 'All'}</button>)}
        </div></div>
        <div className="hms-scroll">
          <table>
            <thead><tr>{key === 'patients' && <th>UHID</th>}{m.patient && <th>Patient</th>}{cols.map(f => <th key={f.label}>{f.label}</th>)}{m.status.length > 0 && <th>Status</th>}<th>Actions</th></tr></thead>
            <tbody>
              {view.map(r => (
                <tr key={r.id} className={low(r) || expired(r) || r.Critical === 'Yes' ? 'hms-alert' : ''}>
                  {key === 'patients' && <td>{r.UHID}</td>}{m.patient && <td><b>{r.patient}</b></td>}
                  {cols.map(f => <td key={f.label}>{r[f.label]}</td>)}
                  {m.status.length > 0 && <td><span className="pill">{r.status}</span></td>}
                  <td className="hms-acts">
                    {(m.patient || key === 'patients') && <button type="button" className="btn sm" onClick={() => { const who = r.patient || `${r.Name} (${r.UHID})`; api('GET', `hms/timeline?patient=${encodeURIComponent(who)}`).then(x => setLine({ who, rows: x })).catch(fail); }}>Timeline</button>}
                    <button type="button" className="btn sm" onClick={() => { setForm(r); window.scrollTo(0, 0); }}>Edit</button>
                    <button type="button" className="btn sm" onClick={() => print(r)}>Print</button>
                    <button type="button" className="btn sm" onClick={() => setFiles(r)}>Files</button>
                    {(m.patient || key === 'patients') && <button type="button" className="btn sm" onClick={() => whatsapp(r)}>WhatsApp</button>}
                    {key === 'prescriptions' && !r.billed && <button type="button" className="btn sm tint" onClick={() => dispense(r)}>Dispense</button>}
                    {!desk && (user.department !== 'Doctors' || r.demo || ['templates', 'medmaster', 'schedule'].includes(key)) && <button type="button" className="btn sm" onClick={() => del(r)}>Delete</button>}
                  </td>
                </tr>))}
            </tbody>
          </table>
        </div>
        {!view.length && <p className="muted">No records yet.</p>}
      </div>
      {!desk && user.department !== 'Doctors' && <Extras mods={mods} onSign={file => pickFile(file).then(signature => api('PUT', 'hms/settings', { signature })).then(() => { ui.toast('Signature saved'); load(); }).catch(fail)} />}
    </>
  );
}
