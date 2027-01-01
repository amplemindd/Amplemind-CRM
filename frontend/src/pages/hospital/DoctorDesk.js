import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../api';
import PageHead from '../../components/PageHead';
import { useAuth } from '../../components/AuthContext';
import { useUI } from '../../components/UI';
import Icon from '../../components/Icon';
import { pickFile, Files } from './HmsExtras';
import printSlip from './printSlip';
import MedPicker, { fromMaster } from './MedPicker';
import './hms.css';

const TIMES = ['Morning', 'Afternoon', 'Evening', 'Night'];
const CLOCK = { Morning: '08:00 AM', Afternoon: '02:00 PM', Evening: '08:00 PM', Night: '10:00 PM' };
const TABS = [
  ['opd', 'Consultation', 'id'],
  ['patients', 'Medical history', 'file'],
  ['vitals', 'Vitals', 'bell'],
  ['lab', 'Lab reports', 'tasks'],
  ['radiology', 'Radiology', 'grid'],
  ['prescriptions', 'Prescriptions', 'print'],
  ['docs', 'Documents', 'box'],
];
const summary = (r) =>
  [
    r.Symptoms,
    r.Diagnosis,
    r['Medical history'],
    r.Allergies,
    r.BP && `BP ${r.BP}`,
    r.Pulse && `Pulse ${r.Pulse}`,
    r.Temperature && `Temp ${r.Temperature}`,
    r.SpO2 && `SpO2 ${r.SpO2}`,
    r['Test name'],
    r.Scan,
    r.Result,
    r.Report,
    r['Medicines and dosage'],
  ]
    .filter(Boolean)
    .join(' · ');
const today = () => new Date().toLocaleDateString('en-CA');
const blank = { name: '', strength: '', dose: '1 Tablet', times: ['Morning'], days: '5' };
const lineOf = (m) =>
  `${m.name} ${m.strength} | ${m.dose} | ${m.times.join(', ')} | ${m.days} days | ${m.food || 'After food'} | ${String(m.note || '').replace(/[|\n]/g, ' ')}`;

export function Dashboard({ name }) {
  const ui = useUI();
  const { slug } = useParams();
  const [d, setD] = useState({ cards: [], appts: [] });
  const load = () =>
    api('GET', 'hms/doctor-dashboard')
      .then(setD)
      .catch((e) => ui.toast(e.message, 'err'));
  useEffect(() => {
    load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const ICONS = ['clock', 'users', 'box', 'tasks', 'file', 'bell'];
  return (
    <div className="hx">
      <section className="hx-hero">
        <div>
          <small>
            {new Date().toLocaleDateString('en-IN', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
          </small>
          <h1>Welcome, {name}</h1>
          <p>Doctor dashboard</p>
        </div>
      </section>
      <div className="hx-stats">
        {d.cards.map(([l, n, to], k) => (
          <Link className={`hx-stat c${k}`} key={l} to={`/${slug}/hms/${to}`}>
            <i>
              <Icon name={ICONS[k]} />
            </i>
            <div>
              <span>{l}</span>
              <b>{n}</b>
            </div>
          </Link>
        ))}
      </div>
      <Workspace onSaved={load} />
      <div className="card">
        <h3>Today’s appointments</h3>
        {d.appts.map((a) => (
          <div className="hx-row" key={a.id}>
            <b>{a.Time || '--:--'}</b>
            <span>{a.patient}</span>
            <em>{a.status}</em>
          </div>
        ))}
        {!d.appts.length && <p className="hx-empty">No appointments today.</p>}
      </div>
    </div>
  );
}

export function Profile() {
  const ui = useUI();
  const { user } = useAuth();
  const [sign, setSign] = useState('');
  const fail = (e) => ui.toast(e.message, 'err');
  useEffect(() => {
    api('GET', 'hms/settings')
      .then((s) => setSign(s.signature))
      .catch(() => {});
  }, []);
  const upload = (f) =>
    f &&
    pickFile(f)
      .then((signature) =>
        api('PUT', 'hms/settings', { signature }).then(() => {
          setSign(signature);
          ui.toast('Signature saved');
        }),
      )
      .catch(fail);
  return (
    <>
      <PageHead title="Profile & signature" desc={`${user.name} · ${user.department}`} />
      <div className="card">
        {sign && (
          <p>
            <img src={sign} alt="Your signature" style={{ height: 70 }} />
          </p>
        )}
        <input type="file" accept="image/*" onChange={(e) => upload(e.target.files[0])} />
      </div>
    </>
  );
}

export function NewPrescription() {
  return (
    <div className="hx">
      <PageHead title="New prescription" desc="Fill the details, add medicines, then finalize" />
      <Workspace />
    </div>
  );
}

function Workspace({ onSaved }) {
  const ui = useUI();
  const { user, crm } = useAuth();
  const empty = {
    patient: '',
    complaint: '',
    diagnosis: '',
    notes: '',
    advice: '',
    follow: '',
    lab: '',
    scan: '',
    nurse: '',
    admit: false,
  };
  const [f, setF] = useState(empty);
  const [meds, setMeds] = useState([{ ...blank }]);
  const [lists, setLists] = useState({ patients: [], master: [], templates: [], sign: '' });
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState('opd');
  const [history, setHistory] = useState([]);
  const [docs, setDocs] = useState(null);
  const DRAFT = `hms_rx_draft_${user.id}`;
  const fail = (e) => ui.toast(e.message, 'err');
  const load = () =>
    Promise.all(
      ['patients', 'r/medmaster', 'r/templates', 'settings', 'modules'].map((u) =>
        api('GET', `hms/${u}`).catch((e) => {
          if (u.startsWith('r/')) return [];
          throw e;
        }),
      ),
    )
      .then(([patients, master, templates, s, modules]) =>
        setLists({
          canPrint: modules.find((m) => m.key === 'prescriptions')?.caps.Print,
          patients,
          master,
          templates,
          sign: s.signature,
        }),
      )
      .catch(fail);
  useEffect(() => {
    load();
    try {
      const x = JSON.parse(window.sessionStorage.getItem(DRAFT));
      if (x) {
        setF(x.f);
        setMeds(x.meds);
      }
    } catch (e) {}
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const patient = lists.patients.find((x) => x.label === f.patient);
  useEffect(() => {
    setHistory([]);
    setDocs(null);
    if (patient)
      api('GET', `hms/timeline?patient=${encodeURIComponent(patient.label)}`)
        .then(setHistory)
        .catch(fail);
  }, [patient && patient.label]); // eslint-disable-line react-hooks/exhaustive-deps
  const openTab = (t) => {
    setTab(t);
    setDocs(null);
    if (t === 'docs' && patient)
      api('GET', 'hms/r/patients')
        .then((all) => setDocs(all.find((x) => x.UHID === patient.uhid) || null))
        .catch(fail);
  };
  const saveDraft = () => {
    window.sessionStorage.setItem(DRAFT, JSON.stringify({ f, meds }));
    ui.toast('Draft saved');
  };
  const importCsv = async (file) => {
    if (!file) return;
    const lines = (await file.text())
      .split(/\r?\n/)
      .map((l) => l.split(',').map((x) => x.trim()))
      .filter((x) => x[0] && x[0].toLowerCase() !== 'name')
      .slice(0, 200);
    let n = 0;
    // CSV columns: Name, Strength, Type, Category, Dosage, Timing (Morning/Night), Days
    // eslint-disable-next-line no-loop-func
    for (const [Name, Strength = '', Type = 'Tablet', Category = '', Dosage = '', Timing = '', Days = ''] of lines)
      await api('POST', 'hms/r/medmaster', { Name, Strength, Type, Category, Dosage, Timing, Days })
        .then(() => {
          n += 1;
        })
        .catch(() => {});
    ui.toast(`${n} medicines imported`);
    load();
  };
  const field = (k, label, type = 'text') => (
    <label>
      {label}
      <input type={type} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </label>
  );
  const setMed = (i, patch) => setMeds(meds.map((m, j) => (j === i ? { ...m, ...patch } : m)));
  const filled = meds.filter((m) => m.name.trim());
  const text = () => filled.map(lineOf).join('\n');

  const applyTemplate = (id) => {
    const t = lists.templates.find((x) => String(x.id) === id);
    if (!t) return;
    const rows = String(t.Medicines || '')
      .split('\n')
      .filter(Boolean)
      .map((l) => {
        const [name, dose = '1 Tablet', times = 'Morning', days = '5', food = 'After food', note = ''] = l
          .split('|')
          .map((x) => x.trim());
        return { name, strength: '', dose, times: times.split(', '), days: days.replace(/\D/g, ''), food, note };
      });
    setMeds([...filled, ...rows]);
    if (t.Instructions) setF((x) => ({ ...x, advice: t.Instructions }));
  };
  const saveTemplate = async () => {
    if (!filled.length) return ui.toast('Add a medicine first', 'err');
    const v = await ui.ask('Save as template / favourite', [{ name: 'name', label: 'Name (e.g. Fever kit)' }], 'Save');
    if (v && v.name)
      api('POST', 'hms/r/templates', { Name: v.name, Medicines: text(), Instructions: f.advice })
        .then(() => {
          ui.toast('Template saved');
          load();
        })
        .catch(fail);
    return null;
  };
  const print = (preview) => {
    const p = lists.patients.find((x) => x.label === f.patient);
    const r = {
      patient: f.patient,
      Date: today(),
      Doctor: user.name,
      'Medicines and dosage': text(),
      'Chief complaint': f.complaint,
      Diagnosis: f.diagnosis,
      Advice: f.advice,
      'Follow-up date': f.follow,
    };
    const fields = ['Chief complaint', 'Diagnosis', 'Advice', 'Follow-up date'].map((label) => ({ label }));
    if (
      !printSlip({
        mod: 'prescriptions',
        fields,
        r,
        p,
        sign: preview === true ? '' : lists.sign,
        crm,
        preview: preview === true,
      })
    )
      ui.toast('Saved. Allow pop-ups to print it from My prescriptions.', 'err');
  };
  const finalize = async (e) => {
    e.preventDefault();
    if (!f.diagnosis.trim() || !filled.length) return ui.toast('Diagnosis and at least one medicine are needed', 'err');
    if ((f.lab && !f.lab.trim()) || (f.nurse && !f.nurse.trim()))
      return ui.toast('Fill the test name / nursing instruction, or untick it', 'err');
    setBusy(true);
    const base = { patient: f.patient, Date: today(), Doctor: user.name };

    try {
      const prescription = {
        'Chief complaint': f.complaint,
        Diagnosis: f.diagnosis,
        'Clinical notes': f.notes,
        'Medicines and dosage': text(),
        Advice: f.advice,
        'Follow-up date': f.follow,
      };
      const orders = [
        f.lab && ['lab', { 'Test name': f.lab }],
        f.scan && ['radiology', { Scan: f.scan }],
        f.nurse && ['nursing', { Type: 'Doctor instruction', Details: f.nurse }],
        f.admit && ['admissions', { Reason: f.diagnosis }],
        f.follow && ['followups', { Date: f.follow, Reason: f.diagnosis }],
      ].filter(Boolean);
      await api('POST', 'hms/consultation', { base, prescription, orders });
      ui.toast('Prescription and orders saved');
      if (lists.canPrint) print();
      setF(empty);
      setMeds([{ ...blank }]);
      window.sessionStorage.removeItem(DRAFT);
      onSaved && onSaved();
    } catch (x) {
      fail(x);
    }
    return setBusy(false);
  };

  const rows = history.filter((r) => r.module === tab);
  const check = (k, label) => (
    <label className="dx-check">
      <input
        type="checkbox"
        checked={!!f[k]}
        onChange={(e) =>
          setF({
            ...f,
            [k]: e.target.checked ? (k === 'admit' ? true : k === 'scan' ? 'X-Ray' : ' ') : k === 'admit' ? false : '',
          })
        }
      />
      {label}
    </label>
  );
  return (
    <>
      <div className="dx-grid">
        <aside className="dx-panel">
          <header>Consultation</header>
          <div className="dx-body">
            <input
              list="rx-patients"
              aria-label="Patient"
              placeholder="Search patient name or UHID"
              value={f.patient}
              onChange={(e) => setF({ ...f, patient: e.target.value })}
            />
            {patient ? (
              <div className="dx-patient">
                <i>{patient.name.slice(0, 1)}</i>
                <div>
                  <b>{patient.name}</b>
                  <small>UHID: {patient.uhid}</small>
                  <small>
                    {[patient.age && `${patient.age} Y`, patient.gender, patient.blood].filter(Boolean).join(' · ')}
                  </small>
                  <small>{patient.phone}</small>
                </div>
              </div>
            ) : (
              <p className="hx-empty">Choose a patient to see the history.</p>
            )}
            {TABS.map(([t, l, ic]) => (
              <button type="button" key={t} className={'dx-tab' + (tab === t ? ' on' : '')} onClick={() => openTab(t)}>
                <Icon name={ic} />
                {l}
              </button>
            ))}
            {patient && tab !== 'docs' && (
              <div className="dx-history">
                {rows.map((r) => (
                  <p key={r.id}>
                    <b>{r.Date || r.UHID}</b> {summary(r) || r.status}
                  </p>
                ))}
                {!rows.length && <p className="hx-empty">Nothing recorded.</p>}
              </div>
            )}
          </div>
        </aside>
        <form className="dx-panel" onSubmit={finalize}>
          <header>New prescription</header>
          <div className="dx-body">
            <div className="hms-form">
              {field('complaint', 'Chief complaint *')}
              {field('diagnosis', 'Diagnosis *')}
              {field('notes', 'Clinical notes')}
            </div>
            <MedPicker master={lists.master} meds={meds} onChange={setMeds} reload={load} />
            <div className="dx-head">
              <h3>Prescription</h3>
              <select aria-label="Add from favourite" value="" onChange={(e) => applyTemplate(e.target.value)}>
                <option value="">★ Add from favourite</option>
                {lists.templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.Name}
                  </option>
                ))}
              </select>
            </div>
            <datalist id="rx-patients">
              {lists.patients.map((p) => (
                <option key={p.label} value={p.label} />
              ))}
            </datalist>
            <datalist id="rx-meds">
              {lists.master.map((m) => (
                <option key={m.id} value={m.Name}>
                  {m.Strength}
                </option>
              ))}
            </datalist>
            <div className="hms-scroll">
              <table className="dx-meds">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Medicine</th>
                    <th>Strength</th>
                    <th>Dosage</th>
                    {TIMES.map((t) => (
                      <th key={t}>
                        {t}
                        <small>{CLOCK[t]}</small>
                      </th>
                    ))}
                    <th>Days</th>
                    <th>Food</th>
                    <th>Instructions</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {meds.map((m, i) => (
                    <tr key={i}>
                      <td>{i + 1}</td>
                      <td>
                        <input
                          className="wide"
                          list="rx-meds"
                          aria-label="Medicine"
                          value={m.name}
                          onChange={(e) => {
                            const hit = lists.master.find((x) => x.Name === e.target.value);
                            setMed(i, hit ? fromMaster(hit) : { name: e.target.value });
                          }}
                        />
                      </td>
                      <td>
                        <input
                          aria-label="Strength"
                          value={m.strength}
                          onChange={(e) => setMed(i, { strength: e.target.value })}
                        />
                      </td>
                      <td>
                        <input
                          aria-label="Dosage"
                          value={m.dose}
                          onChange={(e) => setMed(i, { dose: e.target.value })}
                        />
                      </td>
                      {TIMES.map((t) => (
                        <td key={t}>
                          <input
                            type="checkbox"
                            aria-label={t}
                            checked={m.times.includes(t)}
                            onChange={(e) =>
                              setMed(i, {
                                times: TIMES.filter((x) => (x === t ? e.target.checked : m.times.includes(x))),
                              })
                            }
                          />
                        </td>
                      ))}
                      <td>
                        <input
                          type="number"
                          min="1"
                          aria-label="Days"
                          value={m.days}
                          onChange={(e) => setMed(i, { days: e.target.value })}
                        />
                      </td>
                      <td>
                        <select
                          aria-label="Before or after food"
                          value={m.food || 'After food'}
                          onChange={(e) => setMed(i, { food: e.target.value })}
                        >
                          <option>After food</option>
                          <option>Before food</option>
                        </select>
                      </td>
                      <td>
                        <input
                          aria-label="Instructions"
                          value={m.note || ''}
                          onChange={(e) => setMed(i, { note: e.target.value })}
                        />
                      </td>
                      <td>
                        <button
                          type="button"
                          className="dx-x"
                          aria-label="Remove medicine"
                          onClick={() => setMeds(meds.filter((_, j) => j !== i))}
                        >
                          ✕
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button type="button" className="btn sm tint" onClick={() => setMeds([...meds, { ...blank }])}>
              + Add medicine
            </button>
            <div className="hms-form">
              {field('advice', 'Instructions')}
              {field('follow', 'Follow-up date', 'date')}
            </div>
            <h3>Also order (optional)</h3>
            <div className="dx-orders">
              {check('lab', 'Lab test')}
              {check('scan', 'Radiology')}
              {check('admit', 'Admission (IPD)')}
              {check('nurse', 'Nursing instructions')}
            </div>
            <div className="hms-form">
              {f.lab && field('lab', 'Test name')}
              {f.scan && (
                <label>
                  Scan
                  <select value={f.scan} onChange={(e) => setF({ ...f, scan: e.target.value })}>
                    {['X-Ray', 'CT', 'MRI', 'Ultrasound'].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
              )}
              {f.nurse && field('nurse', 'Instruction for nurse')}
            </div>
            <div className="dx-actions">
              <button type="button" className="btn" onClick={saveTemplate}>
                Save as template
              </button>
              <span />
              <button type="button" className="btn" onClick={saveDraft}>
                Save draft
              </button>
              {lists.canPrint && (
                <button type="button" className="btn" onClick={() => print(true)}>
                  Preview
                </button>
              )}
              <button type="submit" className="btn primary" disabled={busy}>
                Finalize & sign
              </button>
            </div>
          </div>
        </form>
      </div>
      {docs && <Files mod="patients" row={docs} onClose={() => setDocs(null)} />}
      <div className="dx-three">
        <section className="dx-panel">
          <header>Medicine master</header>
          <div className="dx-body">
            <div className="dx-list">
              {lists.master.map((m) => (
                <button
                  type="button"
                  key={m.id}
                  title="Add to prescription"
                  onClick={() => setMeds([...filled, fromMaster(m)])}
                >
                  <span>{m.Name}</span>
                  <small>
                    {m.Strength} {m.Type}
                  </small>
                  <b>+</b>
                </button>
              ))}
              {!lists.master.length && <p className="hx-empty">No medicines yet.</p>}
            </div>
            <label className="btn sm">
              Import (CSV)
              <input type="file" accept=".csv" hidden onChange={(e) => importCsv(e.target.files[0])} />
            </label>{' '}
            <Link className="btn sm" to="../medmaster" relative="path">
              Manage
            </Link>
          </div>
        </section>
        <section className="dx-panel">
          <header>Favourite medicines</header>
          <div className="dx-body">
            <div className="dx-list">
              {lists.templates.map((t) => (
                <button type="button" key={t.id} onClick={() => applyTemplate(String(t.id))}>
                  <span>{t.Name}</span>
                  <small>
                    {String(t.Medicines || '')
                      .split('\n')
                      .map((l) => l.split('|')[0].trim())
                      .join(', ')}
                  </small>
                  <b>+</b>
                </button>
              ))}
              {!lists.templates.length && <p className="hx-empty">Save a template to see it here.</p>}
            </div>
            <Link className="btn sm" to="../templates" relative="path">
              Manage templates
            </Link>
          </div>
        </section>
        <section className="dx-panel">
          <header>Medicine timing</header>
          <div className="dx-body">
            {TIMES.map((t, i) => (
              <div className="dx-time" key={t}>
                <i>
                  <Icon name={['sun', 'cloudsun', 'sunset', 'moon'][i]} />
                </i>
                <span>
                  <b>{t}</b>
                  <small>{CLOCK[t]}</small>
                </span>
              </div>
            ))}
            <p className="muted">Prescription goes to Pharmacy, tests to Laboratory, instructions to Nursing.</p>
          </div>
        </section>
      </div>
    </>
  );
}
