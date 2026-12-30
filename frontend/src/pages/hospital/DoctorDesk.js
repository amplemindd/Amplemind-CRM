import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../api';
import PageHead from '../../components/PageHead';
import { useAuth } from '../../components/AuthContext';
import { useUI } from '../../components/UI';
import { brand } from '../../company';
import { pickFile, barcode } from './HmsExtras';
import './hms.css';

const TIMES = ['Morning', 'Afternoon', 'Evening', 'Night'];
const today = () => new Date().toLocaleDateString('en-CA');
const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const blank = { name: '', strength: '', dose: '1 Tablet', times: ['Morning'], days: '5' };
const lineOf = m => `${m.name} ${m.strength} | ${m.dose} | ${m.times.join(', ')} | ${m.days} days`;

export function Dashboard({ name }) {
  const ui = useUI();
  const { slug } = useParams();
  const [d, setD] = useState({ cards: [], appts: [] });
  const load = () => api('GET', 'hms/doctor-dashboard').then(setD).catch(e => ui.toast(e.message, 'err'));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const demo = async method => {
    if (method === 'DELETE' && !(await ui.confirm('Remove all demo records? Your own records stay. Demo records you edited are removed too.', 'Remove demo'))) return;
    try { await api(method, 'hms/demo'); ui.toast(method === 'POST' ? 'Demo data added' : 'Demo data removed'); load(); } catch (e) { ui.toast(e.message, 'err'); }
  };
  return (
    <>
      <PageHead title={`Welcome, ${name}`} desc="Doctor dashboard"><Link className="btn primary" to={`/${slug}/hms/rx`}>New prescription</Link></PageHead>
      <p><button type="button" className="btn sm tint" onClick={() => demo('POST')}>Add demo data</button> <button type="button" className="btn sm" onClick={() => demo('DELETE')}>Remove demo data</button></p>
      <div className="hms-cards">{d.cards.map(([l, n, to]) => <Link className="card" key={l} to={`/${slug}/hms/${to}`}><b>{n}</b><span>{l}</span></Link>)}</div>
      <div className="card"><b>Today’s appointments</b>
        {d.appts.map(a => <p key={a.id}>{a.Time} · <b>{a.patient}</b> · {a.status}</p>)}
        {!d.appts.length && <p className="muted">No appointments today.</p>}
      </div>
    </>
  );
}

export function Profile() {
  const ui = useUI();
  const { user } = useAuth();
  const [sign, setSign] = useState('');
  const fail = e => ui.toast(e.message, 'err');
  useEffect(() => { api('GET', 'hms/settings').then(s => setSign(s.signature)).catch(() => {}); }, []);
  const upload = f => f && pickFile(f).then(signature => api('PUT', 'hms/settings', { signature }).then(() => { setSign(signature); ui.toast('Signature saved'); })).catch(fail);
  return (
    <>
      <PageHead title="Profile & signature" desc={`${user.name} · ${user.department}`} />
      <div className="card">{sign && <p><img src={sign} alt="Your signature" style={{ height: 70 }} /></p>}<input type="file" accept="image/*" onChange={e => upload(e.target.files[0])} /></div>
    </>
  );
}

export function NewPrescription() {
  const ui = useUI();
  const { user, crm } = useAuth();
  const empty = { patient: '', complaint: '', diagnosis: '', notes: '', advice: '', follow: '', lab: '', scan: '', nurse: '', admit: false };
  const [f, setF] = useState(empty);
  const [meds, setMeds] = useState([{ ...blank }]);
  const [lists, setLists] = useState({ patients: [], master: [], templates: [], sign: '' });
  const [busy, setBusy] = useState(false);
  const fail = e => ui.toast(e.message, 'err');
  const load = () => Promise.all(['patients', 'r/medmaster', 'r/templates', 'settings'].map(u => api('GET', `hms/${u}`)))
    .then(([patients, master, templates, s]) => setLists({ patients, master, templates, sign: s.signature })).catch(fail);
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const field = (k, label, type = 'text') => <label>{label}<input type={type} value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} /></label>;
  const setMed = (i, patch) => setMeds(meds.map((m, j) => (j === i ? { ...m, ...patch } : m)));
  const filled = meds.filter(m => m.name.trim());
  const text = () => filled.map(lineOf).join('\n');

  // Template ki lines wapas table me
  const applyTemplate = id => {
    const t = lists.templates.find(x => String(x.id) === id);
    if (!t) return;
    const rows = String(t.Medicines || '').split('\n').filter(Boolean).map(l => {
      const [name, dose = '1 Tablet', times = 'Morning', days = '5'] = l.split('|').map(x => x.trim());
      return { name, strength: '', dose, times: times.split(', '), days: days.replace(/\D/g, '') };
    });
    setMeds([...filled, ...rows]);
    if (t.Instructions) setF(x => ({ ...x, advice: t.Instructions }));
  };
  const saveTemplate = async () => {
    if (!filled.length) return ui.toast('Add a medicine first', 'err');
    const v = await ui.ask('Save as template / favourite', [{ name: 'name', label: 'Name (e.g. Fever kit)' }], 'Save');
    if (v && v.name) api('POST', 'hms/r/templates', { Name: v.name, Medicines: text(), Instructions: f.advice }).then(() => { ui.toast('Template saved'); load(); }).catch(fail);
    return null;
  };
  const print = () => {
    const w = window.open('', '_blank');
    if (!w) return ui.toast('Saved. Allow pop-ups to print it from My prescriptions.', 'err');
    const uhid = (f.patient.match(/UH\d+/) || [''])[0];
    const rows = filled.map((m, i) => `<tr><td>${i + 1}</td><td>${esc(m.name)} ${esc(m.strength)}</td><td>${esc(m.dose)}</td><td>${esc(m.times.join(', '))}</td><td>${esc(m.days)} days</td></tr>`).join('');
    w.document.write(`<title>Prescription</title><body style="font-family:sans-serif;padding:30px">${brand().logo ? `<img src="${brand().logo}" style="height:60px">` : ''}<h2 style="margin:0">${esc(crm.name || brand().name)}</h2><h3>Medical prescription</h3><p><b>${esc(f.patient)}</b> · ${today()}</p>${barcode(uhid)}<p>Complaint: ${esc(f.complaint)}<br>Diagnosis: ${esc(f.diagnosis)}</p><table border="1" cellpadding="6" style="width:100%;border-collapse:collapse"><tr><th>#</th><th>Medicine</th><th>Dosage</th><th>Timing</th><th>Duration</th></tr>${rows}</table><p>${esc(f.advice)}</p>${f.follow ? `<p>Follow-up: ${esc(f.follow)}</p>` : ''}<div style="text-align:right;margin-top:50px">${lists.sign ? `<img src="${lists.sign}" style="height:60px">` : '<br><br>'}<p>${esc(user.name)}</p></div>`);
    w.document.close(); setTimeout(() => w.print(), 400);
    return null;
  };
  const finalize = async e => {
    e.preventDefault();
    if (!f.diagnosis.trim() || !filled.length) return ui.toast('Diagnosis and at least one medicine are needed', 'err');
    setBusy(true);
    const base = { patient: f.patient, Date: today(), Doctor: user.name };
    const post = (mod, body) => api('POST', `hms/r/${mod}`, { ...base, ...body });
    try {
      await post('prescriptions', { 'Chief complaint': f.complaint, Diagnosis: f.diagnosis, 'Clinical notes': f.notes, 'Medicines and dosage': text(), Advice: f.advice, 'Follow-up date': f.follow });
      // Saath ke orders apne apne department me pahunch jate hain
      const orders = [f.lab && ['lab', { 'Test name': f.lab }], f.scan && ['radiology', { Scan: f.scan }], f.nurse && ['nursing', { Type: 'Doctor instruction', Details: f.nurse }],
        f.admit && ['admissions', { Reason: f.diagnosis }], f.follow && ['followups', { Date: f.follow, Reason: f.diagnosis }]].filter(Boolean);
      const failed = [];
      for (const [mod, body] of orders) await post(mod, body).catch(() => failed.push(mod));
      if (failed.length) ui.toast(`Prescription saved, but these orders failed: ${failed.join(', ')}`, 'err'); else ui.toast('Prescription sent to pharmacy');
      print(); setF(empty); setMeds([{ ...blank }]);
    } catch (x) { fail(x); }
    return setBusy(false);
  };

  return (
    <>
      <PageHead title="New prescription" desc="Digital prescription" />
      <form className="card" onSubmit={finalize}>
        <div className="hms-form">
          <label>Patient<input list="rx-patients" required value={f.patient} onChange={e => setF({ ...f, patient: e.target.value })} placeholder="Name or UHID" /></label>
          {field('complaint', 'Chief complaint')}{field('diagnosis', 'Diagnosis')}{field('notes', 'Clinical notes')}
          <label>Add from favourite<select value="" onChange={e => applyTemplate(e.target.value)}><option value="">Select</option>{lists.templates.map(t => <option key={t.id} value={t.id}>{t.Name}</option>)}</select></label>
        </div>
        <datalist id="rx-patients">{lists.patients.map(p => <option key={p.label} value={p.label} />)}</datalist>
        <datalist id="rx-meds">{lists.master.map(m => <option key={m.id} value={m.Name}>{m.Strength}</option>)}</datalist>
        {meds.map((m, i) => (
          <div className="hms-med" key={i}>
            <input list="rx-meds" aria-label="Medicine" placeholder="Medicine" value={m.name} onChange={e => { const hit = lists.master.find(x => x.Name === e.target.value); setMed(i, { name: e.target.value, ...(hit ? { strength: hit.Strength } : {}) }); }} />
            <input aria-label="Strength" placeholder="Strength" value={m.strength} onChange={e => setMed(i, { strength: e.target.value })} />
            <input aria-label="Dosage" placeholder="Dosage" value={m.dose} onChange={e => setMed(i, { dose: e.target.value })} />
            <span>{TIMES.map(t => <label key={t}><input type="checkbox" checked={m.times.includes(t)} onChange={e => setMed(i, { times: TIMES.filter(x => (x === t ? e.target.checked : m.times.includes(x))) })} /> {t}</label>)}</span>
            <input type="number" min="1" aria-label="Days" value={m.days} onChange={e => setMed(i, { days: e.target.value })} />
            <button type="button" className="btn sm" onClick={() => setMeds(meds.filter((_, j) => j !== i))}>Remove</button>
          </div>))}
        <p><button type="button" className="btn sm tint" onClick={() => setMeds([...meds, { ...blank }])}>+ Add medicine</button></p>
        <div className="hms-form">
          {field('advice', 'Instructions')}{field('follow', 'Follow-up date', 'date')}{field('lab', 'Order lab test (optional)')}
          <label>Order radiology<select value={f.scan} onChange={e => setF({ ...f, scan: e.target.value })}><option value="">None</option>{['X-Ray', 'CT', 'MRI', 'Ultrasound'].map(x => <option key={x}>{x}</option>)}</select></label>
          {field('nurse', 'Nursing instruction (optional)')}
          <label>Admission (IPD)<select value={f.admit ? 'yes' : ''} onChange={e => setF({ ...f, admit: !!e.target.value })}><option value="">No</option><option value="yes">Yes, admit</option></select></label>
        </div>
        <p><button type="button" className="btn" onClick={saveTemplate}>Save as template</button> <button type="submit" className="btn primary" disabled={busy}>Finalize & sign</button></p>
      </form>
    </>
  );
}
