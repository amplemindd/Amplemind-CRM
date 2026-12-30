import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../api';
import PageHead from '../../components/PageHead';
import { useAuth } from '../../components/AuthContext';
import { useUI } from '../../components/UI';
import { csvDownload } from '../../utils';
import './hms.css';

const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const today = () => new Date().toLocaleDateString('en-CA');
const low = r => r['Reorder level'] && Number(r.Quantity) <= Number(r['Reorder level']);
const expired = r => r.Expiry && r.Expiry <= today();

export default function Hms() {
  const ui = useUI();
  const { crm } = useAuth();
  const [params, setParams] = useSearchParams();
  const [mods, setMods] = useState([]);
  const [rows, setRows] = useState([]);
  const [patients, setPatients] = useState([]);
  const [form, setForm] = useState(null);
  const [line, setLine] = useState(null);
  const [q, setQ] = useState('');
  const m = mods.find(x => x.key === params.get('m')) || mods[0];
  const key = m && m.key;
  const fail = useCallback(e => ui.toast(e.message, 'err'), [ui]);
  const load = useCallback(() => {
    api('GET', 'hms/modules').then(setMods).catch(fail);
    api('GET', 'hms/patients').then(setPatients).catch(fail);
    if (key) api('GET', `hms/r/${key}`).then(setRows).catch(fail);
  }, [key, fail]);
  useEffect(() => { setRows([]); setForm(null); setQ(''); load(); }, [load]);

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
    w.document.write(`<title>${esc(m.title)}</title><body style="font-family:sans-serif;padding:30px"><h2 style="margin:0">${esc(crm.name || 'Hospital')}</h2><h3>${esc(m.title)}</h3><table cellpadding="8" style="width:100%;border-collapse:collapse">${lines.map(([a, b]) => `<tr style="border-bottom:1px solid #ddd"><th align="left" width="30%">${esc(a)}</th><td style="white-space:pre-wrap">${esc(b)}</td></tr>`).join('')}</table><p style="margin-top:70px;text-align:right">Authorised signature</p>`);
    w.document.close(); w.print();
    return null;
  };

  if (!m) return <PageHead title="Hospital modules" desc="No modules for your department yet." />;
  const cols = m.fields.filter(f => f.type !== 'area').slice(0, 5);
  const view = rows.filter(r => JSON.stringify(r).toLowerCase().includes(q.toLowerCase()));
  const title = k => (mods.find(x => x.key === k) || {}).title || k;

  return (
    <>
      <PageHead title={m.title} desc="Hospital modules">
        <button type="button" className="btn" onClick={() => csvDownload(key, ['Patient', ...m.fields.map(f => f.label), 'Status'], view.map(r => [r.patient || '', ...m.fields.map(f => r[f.label]), r.status || '']))}>Export</button>{' '}
        <button type="button" className="btn primary" onClick={() => setForm({ patient: '', status: m.status[0], ...(m.fields.some(f => f.label === 'Date') ? { Date: today() } : {}) })}>Add</button>
      </PageHead>
      <nav className="hms-nav">
        {[...new Set(mods.map(x => x.group))].map(g => (
          <div key={g}><small>{g}</small>{mods.filter(x => x.group === g).map(x => (
            <button type="button" key={x.key} className={x.key === key ? 'on' : ''} onClick={() => setParams({ m: x.key })}>{x.title} <b>{x.count}</b></button>))}</div>))}
      </nav>
      <datalist id="hms-patients">{patients.map(p => <option key={p} value={p} />)}</datalist>
      {form && (
        <form className="card hms-form" onSubmit={submit}>
          {m.patient && <label>Patient<input list="hms-patients" required value={form.patient || ''} onChange={e => setForm({ ...form, patient: e.target.value })} placeholder="Search name or UHID" /></label>}
          {m.fields.map(f => {
            const p = { value: form[f.label] || '', onChange: e => setForm({ ...form, [f.label]: e.target.value }) };
            return (
              <label key={f.label} className={f.type === 'area' ? 'wide' : ''}>{f.label}
                {f.type === 'area' ? <textarea rows="3" {...p} /> : f.type === 'select' ? <select {...p}><option value="">Select</option>{f.opts.map(o => <option key={o}>{o}</option>)}</select> : <input type={f.type} {...p} />}
              </label>);
          })}
          {m.status.length > 0 && <label>Status<select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>{m.status.map(s => <option key={s}>{s}</option>)}</select></label>}
          {key === 'bills' && !form.id && <p className="wide muted">Leave Amount empty to add this patient’s unbilled charges automatically.</p>}
          <div className="wide"><button type="submit" className="btn primary">Save</button> <button type="button" className="btn" onClick={() => setForm(null)}>Cancel</button></div>
        </form>)}
      {line && (
        <div className="card">
          <b>Patient timeline: {line.who}</b> <button type="button" className="btn sm" onClick={() => setLine(null)}>Close</button>
          {line.rows.map(r => <p key={r.id}><b>{title(r.module)}</b> {r.Date || r['Admit date'] || ''} {r.status || ''}<br /><span className="muted">{r.Diagnosis || r.Result || r['Test name'] || r['Medicines and dosage'] || r.Details || r.Particulars || r.BP || r.Surgery || r['Medical history'] || ''}</span></p>)}
        </div>)}
      <div className="card">
        <input type="search" placeholder="Search" aria-label="Search" value={q} onChange={e => setQ(e.target.value)} />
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
                    <button type="button" className="btn sm" onClick={() => del(r)}>Delete</button>
                  </td>
                </tr>))}
            </tbody>
          </table>
        </div>
        {!view.length && <p className="muted">No records yet.</p>}
      </div>
    </>
  );
}
