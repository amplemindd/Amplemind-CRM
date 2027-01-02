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
import './visit.css';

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
      <PageHead title="New prescription" desc="Select a waiting patient, record the check-up and finish the visit." />
      <Workspace />
    </div>
  );
}

function MedicineEditor({ meds, setMeds, lists, reload, applyTemplate }) {
  const [opened, open] = useState(0);
  const [library, showLibrary] = useState(false);
  const [removed, undo] = useState(null);
  const count = meds.filter((m) => m.name.trim()).length;
  const change = (i, patch) => setMeds(meds.map((m, j) => (i === j ? { ...m, ...patch } : m)));
  const remove = (i) => {
    const m = meds[i];
    undo(m.name.trim() ? { m, i } : null);
    setMeds(meds.filter((_, j) => i !== j));
    open(opened === i ? -1 : opened > i ? opened - 1 : opened);
  };
  const add = () => {
    let index = meds.findIndex((m) => !m.name.trim());
    if (index < 0) {
      index = meds.length;
      setMeds([...meds, { ...blank }]);
    }
    open(index);
    requestAnimationFrame(() => document.getElementById('rx-name-' + index)?.focus());
  };
  return (
    <div
      className="rx-editor"
      onKeyDown={(e) => {
        if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.preventDefault();
      }}
    >
      <div className="rx-tools">
        <b>
          Prescription <span>{count}</span>
        </b>
        <button className="rx-library" type="button" aria-expanded={library} onClick={() => showLibrary(!library)}>
          <Icon name="search" />
          {library ? 'Hide library' : 'Saved medicines'}
        </button>
        <select
          aria-label="Add from favourite"
          value=""
          disabled={!lists.templates.length}
          onChange={(e) => {
            applyTemplate(e.target.value);
            open(count);
          }}
        >
          <option value="">{lists.templates.length ? '★ Add from favourite' : 'No favourites yet'}</option>
          {lists.templates.map((t) => (
            <option key={t.id} value={t.id}>
              {t.Name}
            </option>
          ))}
        </select>
      </div>
      {library && (
        <MedPicker
          master={lists.master}
          meds={meds}
          onChange={(next) => {
            setMeds(next);
            open(next.length - 1);
          }}
          reload={reload}
        />
      )}
      <datalist id="rx-meds">
        {lists.master.map((m) => (
          <option key={m.id} value={m.Name}>
            {m.Strength}
          </option>
        ))}
      </datalist>
      {removed && (
        <div className="rx-undo" role="status">
          <span>{removed.m.name} removed</span>
          <button
            type="button"
            onClick={() => {
              const next = meds.slice(),
                i = Math.min(removed.i, next.length);
              next.splice(i, 0, removed.m);
              setMeds(next);
              open(i);
              undo(null);
            }}
          >
            Undo
          </button>
        </div>
      )}
      {meds.map((m, i) => {
        const active = i === opened;
        const title = m.name.trim() ? [m.name, m.strength].filter(Boolean).join(' ') : 'Medicine ' + (i + 1);
        const summary = [
          m.dose,
          m.times.join(' + '),
          m.days && m.days + (Number(m.days) === 1 ? ' day' : ' days'),
          m.food || 'After food',
          m.note,
        ]
          .filter(Boolean)
          .join('  ·  ');
        const incomplete =
          !m.name.trim() || !m.dose.trim() || !m.times.length || !Number.isInteger(+m.days) || +m.days < 1;
        return (
          <section key={i} className={'rx-entry' + (active ? ' is-open' : '')}>
            <div className="rx-top">
              <button
                type="button"
                className="rx-toggle"
                aria-expanded={active}
                aria-controls={'rx-edit-' + i}
                onClick={() => open(active ? -1 : i)}
              >
                <span className="rx-index">{String(i + 1).padStart(2, '0')}</span>
                <span className="rx-text">
                  <b>{title}</b>
                  {!active && <span>{m.name.trim() ? summary : 'Select or enter a medicine'}</span>}
                </span>
                {!active && incomplete && <span className="rx-warning">Incomplete</span>}
                <span className="rx-edit">
                  <Icon name={active ? 'check' : 'edit'} />
                  {active ? 'Done' : 'Edit'}
                </span>
              </button>
              <button
                type="button"
                className="rx-delete"
                aria-label={'Remove medicine ' + (i + 1)}
                title="Remove medicine"
                onClick={() => remove(i)}
              >
                <Icon name="trash" />
              </button>
            </div>
            <div id={'rx-edit-' + i} hidden={!active}>
              <div className="rx-fields">
                <label className="rx-name">
                  Medicine name
                  <input
                    id={'rx-name-' + i}
                    placeholder="Search or type a name"
                    list="rx-meds"
                    value={m.name}
                    onChange={(e) => {
                      const matches = lists.master.filter((x) => x.Name === e.target.value);
                      change(i, matches.length === 1 ? fromMaster(matches[0]) : { name: e.target.value });
                    }}
                  />
                </label>
                <label>
                  Strength
                  <input
                    placeholder="Ex. 100 mg"
                    value={m.strength}
                    onChange={(e) => change(i, { strength: e.target.value })}
                  />
                </label>
                <label>
                  Dose per use
                  <input
                    placeholder="Ex. 1 tablet"
                    value={m.dose}
                    onChange={(e) => change(i, { dose: e.target.value })}
                  />
                </label>
                <label>
                  Days
                  <input
                    type="number"
                    min="1"
                    disabled={!active}
                    placeholder="Ex. 5"
                    value={m.days}
                    onChange={(e) => change(i, { days: e.target.value })}
                  />
                </label>
                <div className="rx-schedule" role="group" aria-label="Dose timings">
                  <div>
                    When to take{' '}
                    <span>
                      {m.times.length
                        ? m.times.length + (m.times.length === 1 ? ' time' : ' times') + ' a day'
                        : 'Choose a time'}
                    </span>
                  </div>
                  <div className="rx-times">
                    {TIMES.map((time, j) => (
                      <button
                        key={time}
                        type="button"
                        aria-pressed={m.times.includes(time)}
                        onClick={() =>
                          change(i, {
                            times: TIMES.filter((x) => (x === time ? !m.times.includes(x) : m.times.includes(x))),
                          })
                        }
                      >
                        <Icon name={['sun', 'cloudsun', 'sunset', 'moon'][j]} />
                        {time}
                        <span>{m.times.includes(time) ? '✓' : ''}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <label className="rx-food">
                  Meal timing
                  <select value={m.food || 'After food'} onChange={(e) => change(i, { food: e.target.value })}>
                    <option>Before food</option>
                    <option>After food</option>
                  </select>
                </label>
                <label className="rx-note">
                  Extra instructions (optional)
                  <input
                    placeholder="Ex. Take with water"
                    value={m.note || ''}
                    onChange={(e) => change(i, { note: e.target.value })}
                  />
                </label>
              </div>
            </div>
          </section>
        );
      })}
      <button className="rx-new" type="button" onClick={add}>
        <Icon name="plus" />
        Add medicine
      </button>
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
  const [query, search] = useState('');
  const [queue, update] = useState([]);
  const [problem, warn] = useState('');
  const [noRx, skip] = useState(false);
  const refresh = () =>
    api('GET', 'hms/my-waiting')
      .then((visits) => {
        update(visits);
        warn('');
      })
      .catch((e) => {
        warn(e.message);
        update([]);
      });
  useEffect(() => {
    refresh();
    const timer = setInterval(() => {
      if (!document.hidden) refresh();
    }, 15000);
    return () => clearInterval(timer);
  }, []);
  const DRAFT = `hms_rx_draft_${crm.name}_${user.id}`;
  const fail = (e) => ui.toast(e.message, 'err');
  const load = () =>
    Promise.all(
      ['r/medmaster', 'r/templates', 'settings', 'modules'].map((u) =>
        api('GET', `hms/${u}`).catch((e) => {
          if (u.startsWith('r/')) return [];
          throw e;
        }),
      ),
    )
      .then(([master, templates, s, modules]) =>
        setLists({
          canPrint: modules.find((m) => m.key === 'prescriptions')?.caps.Print,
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
      if (x?.f?.visit && (!requested || requested === x.f.visit)) {
        skip(!!x.noRx);
        setF(x.f);
        setMeds(x.meds);
      }
    } catch (e) {}
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [requested, request] = useState(() => Number(new URLSearchParams(window.location.search).get('visit')));
  useEffect(() => {
    const visit = queue.find((p) => p.visit === requested);
    if (visit && !f.visit) {
      setF((prev) => ({ ...prev, visit: visit.visit, patient: visit.label }));
      request(0);
    }
  }, [queue, requested, f.visit]);
  const patient = queue.find((x) => x.visit === f.visit && x.label === f.patient);
  const options = queue.filter((x) =>
    (x.label + ' ' + (x.phone || '')).toLowerCase().includes(query.toLowerCase().trim()),
  );
  const selectPatient = (p) => {
    if (f.visit && p?.visit !== f.visit && !window.confirm('Change patient and clear the current form?')) return;
    setF({ ...empty, patient: p?.label || '', visit: p?.visit });
    setMeds([{ ...blank }]);
    skip(false);
    setTab('opd');
    setDocs(null);
    setHistory([]);
    search('');
    window.sessionStorage.removeItem(DRAFT);
  };
  useEffect(() => {
    let current = true;
    setHistory([]);
    setDocs(null);
    if (patient)
      api('GET', `hms/timeline?patient=${encodeURIComponent(patient.label)}`)
        .then((x) => {
          if (current) setHistory(x);
        })
        .catch(fail);
    return () => {
      current = false;
    };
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
    window.sessionStorage.setItem(DRAFT, JSON.stringify({ f, meds, noRx }));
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
  const examples = {
    complaint: 'Ex. 3 din se bukhar aur khansi',
    diagnosis: 'Ex. Viral fever suspected',
    notes: 'Ex. Temperature 100°F, reports pending',
    advice: 'Ex. Next visit par test reports saath laayein',
    lab: 'Ex. CBC',
    nurse: 'Ex. Record temperature',
  };
  const field = (k, label, type = 'text') => (
    <label>
      {label}
      <input
        type={type}
        required={['complaint', 'diagnosis'].includes(k)}
        placeholder={examples[k]}
        value={f[k] === ' ' ? '' : f[k]}
        onChange={(e) => setF({ ...f, [k]: e.target.value || (['nurse', 'lab'].includes(k) ? ' ' : '') })}
      />
    </label>
  );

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
    const p = patient;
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
    if (!patient || busy) return;
    if (!f.complaint.trim() || !f.diagnosis.trim()) return ui.toast('Enter symptoms and assessment', 'err');
    if (
      !noRx &&
      (!filled.length ||
        filled.some((m) => !m.dose.trim() || !m.times.length || !Number.isInteger(+m.days) || +m.days < 1))
    )
      return ui.toast('Check medicine name, dose, timing and days', 'err');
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
      await api('POST', 'hms/consultation', { visit: f.visit, withoutMedicine: noRx, base, prescription, orders });
      update((old) => old.filter((x) => x.visit !== f.visit));
      search('');
      refresh();
      skip(false);
      setTab('opd');
      ui.toast('Check-up complete · Visit saved to history');
      if (lists.canPrint && !noRx) print();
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
      <div className="visit">
        <section className="v-card v-queue">
          <div className="v-title">
            <h2>
              <i>1</i> Select patient <small>{queue.length} waiting</small>
            </h2>
            <button type="button" className="btn sm" disabled={busy} onClick={refresh}>
              Refresh list
            </button>
          </div>
          {problem && <p role="alert">{problem}</p>}
          {patient ? (
            <div className="v-selected">
              <div>
                <small>SELECTED PATIENT · VISIT #{patient.visit}</small>
                <h2>{patient.name}</h2>
                <p>
                  {patient.uhid} · {patient.date}
                </p>
              </div>
              <button type="button" className="btn" disabled={busy} onClick={() => selectPatient(null)}>
                Change patient
              </button>
            </div>
          ) : (
            <>
              <label>
                Patient ka naam, UHID ya mobile number yahan likhein
                <input
                  type="search"
                  placeholder="Ex. Priya Sharma or UH000123"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              </label>
              <div className="v-choices">
                {options.map((p) => (
                  <button key={p.visit} type="button" onClick={() => selectPatient(p)}>
                    <b>{p.name} →</b>
                    <span>
                      {p.uhid} · {p.date} · #{p.visit}
                    </span>
                  </button>
                ))}
              </div>
              {!options.length && !problem && (
                <p>
                  {queue.length
                    ? 'No matching patient. Check the name or UHID.'
                    : 'No patients waiting. Reception se apne naam par check-in karwayein.'}
                </p>
              )}
              {f.visit && (
                <button className="btn" onClick={() => selectPatient(null)}>
                  Clear previous selection
                </button>
              )}
              <p>Completed visits are available in Patient history.</p>
            </>
          )}
        </section>
        {patient && (
          <>
            <div className="dx-grid">
              <aside className="dx-panel">
                <header>Patient history</header>
                <div className="dx-body">
                  {patient ? (
                    <div className="dx-patient">
                      <i>{patient.name.slice(0, 1)}</i>
                      <div>
                        <b>{patient.name}</b>
                        <small>UHID: {patient.uhid}</small>
                        <small>
                          {[patient.age && `${patient.age} Y`, patient.gender, patient.blood]
                            .filter(Boolean)
                            .join(' · ')}
                        </small>
                        <small>{patient.phone}</small>
                      </div>
                    </div>
                  ) : (
                    <p className="hx-empty">Choose a patient to see the history.</p>
                  )}
                  {TABS.map(([t, l, ic]) => (
                    <button
                      type="button"
                      key={t}
                      className={'dx-tab' + (tab === t ? ' on' : '')}
                      onClick={() => openTab(t)}
                    >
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
                <header>2 &nbsp; Check-up details</header>
                <div className="dx-body">
                  <div className="hms-form">
                    {field('complaint', 'Patient ko kya takleef hai? *')}
                    {field('diagnosis', 'Doctor ka nateeja (Diagnosis) *')}
                    {field('notes', 'Check-up ke extra notes')}
                  </div>
                  <div className="v-title">
                    <h3>3 &nbsp; Medicines</h3>
                    <label className="dx-check">
                      <input type="checkbox" checked={noRx} onChange={(e) => skip(e.target.checked)} />
                      No medicine needed
                    </label>
                  </div>
                  {!noRx && (
                    <MedicineEditor
                      key={patient.visit}
                      meds={meds}
                      setMeds={setMeds}
                      lists={lists}
                      reload={load}
                      applyTemplate={applyTemplate}
                    />
                  )}
                  <h3>4 &nbsp; Advice & next visit</h3>
                  <div className="hms-form">
                    {field('advice', 'Patient ke liye salah')}
                    {field('follow', 'Agli visit ki date', 'date')}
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
                    {lists.canPrint && !noRx && (
                      <button type="button" className="btn" onClick={() => print(true)}>
                        Preview
                      </button>
                    )}
                    <button type="submit" className="btn primary" disabled={busy}>
                      {noRx ? 'Complete check-up' : 'Finish check-up & sign'}
                    </button>
                  </div>
                </div>
              </form>
            </div>
            {docs && docs.UHID === patient.uhid && <Files mod="patients" row={docs} onClose={() => setDocs(null)} />}
            <details>
              <summary>Medicine library, favourites & timings</summary>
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
                    <p className="muted">
                      Prescription goes to Pharmacy, tests to Laboratory, instructions to Nursing.
                    </p>
                  </div>
                </section>
              </div>
            </details>
          </>
        )}
      </div>
    </>
  );
}
