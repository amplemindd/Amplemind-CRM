import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { api } from '../../api';
import PageHead from '../../components/PageHead';
import { useAuth } from '../../components/AuthContext';
import { useUI } from '../../components/UI';
import CheckIn from './CheckIn';
import Worklist from './Worklist';
import './workspace.css';
import printSlip from './printSlip';
import { Dashboard, NewPrescription, Profile } from './DoctorDesk';
import Extras, { Files, pickFile } from './HmsExtras';
import SupportDesk from './SupportDesk';
import AdminDesk from './AdminDesk';
import Notices from './Notices';
import './hms.css';

const today = () => new Date().toLocaleDateString('en-CA');
function DeskReport() {
  const ui = useUI();
  const [day, setDay] = useState(today());
  const [list, setList] = useState([]);
  useEffect(() => {
    api('GET', `hms/desk-report?day=${day}`)
      .then(setList)
      .catch((e) => ui.toast(e.message, 'err'));
  }, [day, ui]);
  return (
    <>
      <PageHead title="Reports" desc="Records added on the selected day" />
      <div className="card">
        <input type="date" aria-label="Report date" value={day} onChange={(e) => setDay(e.target.value)} />
        {list.map(([l, v]) => (
          <p key={l}>
            {l}: <b>{v}</b>
          </p>
        ))}
      </div>
    </>
  );
}

export default function Hms() {
  const { mod } = useParams();
  const [params] = useSearchParams();
  if (mod === 'admin') return <AdminDesk />;
  return <ModulePage key={JSON.stringify([mod, params.get('m'), params.get('record')])} />;
}

function ModulePage() {
  const ui = useUI();
  const { crm, user } = useAuth();
  const navigate = useNavigate();
  const { slug } = useParams();
  const reception = ['Receptionist', 'Reception & Billing'].includes(user.department);
  const desk = user && user.role === 'employee' && user.department === 'Reception & Billing';
  const { mod } = useParams();
  const [loading, busy] = useState(true);
  const [error, setError] = useState('');
  const [saving, lock] = useState(false);
  const [params, setParams] = useSearchParams();
  const [mods, setMods] = useState([]);
  const [rows, setRows] = useState([]);
  const [directory, setDirectory] = useState({ people: [], beds: [] });
  const [patients, setPatients] = useState([]);
  const [form, setForm] = useState(null);
  const [line, setLine] = useState(null);

  const [files, setFiles] = useState(null);
  const [sign, setSign] = useState('');
  const want = { register: 'patients', history: 'patients', discharge: 'admissions' }[mod] || mod || params.get('m');
  const admin = user.role === 'admin';
  const center = admin && (mod === 'control' || !want);
  const m = center ? null : mods.find((x) => x.key === want) || (want ? undefined : mods[0]);
  const key = m && m.key;
  const fail = useCallback((e) => ui.toast(e.message, 'err'), [ui]);
  const load = useCallback(() => {
    setError('');
    api('GET', 'hms/modules')
      .then(setMods)
      .catch((e) => setError(e.message));
    if (center || !key) return;
    api('GET', 'hms/directory').then(setDirectory).catch(fail);
    api('GET', 'hms/patients').then(setPatients).catch(fail);
    api('GET', 'hms/settings')
      .then((s) => setSign(s.signature))
      .catch(() => {});
    if (key) {
      busy(true);
      api('GET', `hms/r/${key}`)
        .then(setRows)
        .catch((e) => setError(e.message))
        .finally(() => busy(false));
    }
  }, [key, fail, center]);
  useEffect(() => {
    setRows([]);
    setForm(null);
    setFiles(null);
    load();
  }, [load, mod]);
  // "Patient Registration" menu: form seedha khula mile
  useEffect(() => {
    if (mod === 'register' && key) setForm({ patient: '' });
  }, [mod, key]);
  useEffect(() => {
    const t = setInterval(
      () =>
        !document.hidden &&
        api('GET', 'hms/modules')
          .then((next) =>
            setMods((old) => {
              next.forEach((n) => {
                const o = old.find((x) => x.key === n.key);
                if (o && n.pending > o.pending) ui.toast(`New in ${n.title}`);
              });
              return next;
            }),
          )
          .catch(() => {}),
      20000,
    );
    return () => clearInterval(t);
  }, [ui]);
  const dispense = async (r) => {
    try {
      const meds = (await api('GET', 'hms/r/medicines')).filter((x) => x.Expiry > today() && Number(x.Quantity) > 0);
      const name = (x) => `${x.Name} ${x.Batch || ''} (stock ${x.Quantity || 0}) #${x.id}`;
      if (!meds.length) return ui.toast('No eligible batches in stock', 'err');
      const v = await ui.ask(
        `Dispense for ${r.patient}`,
        [
          { name: 'm', label: 'Medicine', opts: meds.map(name), def: name(meds[0]) },
          { name: 'qty', label: 'Quantity', type: 'number' },
          {
            name: 'complete',
            label: 'Prescription fulfilment',
            opts: ['More items pending', 'Complete prescription'],
            def: 'More items pending',
          },
        ],
        'Dispense',
      );
      if (!v) return null;
      await api('POST', `hms/r/prescriptions/${r.id}/dispense`, {
        medicine: v.m.split('#').pop(),
        qty: v.qty,
        complete: v.complete === 'Complete prescription',
      });
      return load();
    } catch (x) {
      return fail(x);
    }
  };
  const portal = async (r, revoke) => {
    if (
      !(await ui.confirm(
        (revoke ? 'Revoke portal access for ' : 'Issue a new private 24-hour access code for ') +
          r.Name +
          '? Previous codes will stop working.',
        revoke ? 'Revoke' : 'Issue code',
      ))
    )
      return;
    try {
      const { code } = await api('POST', 'hms/portal/' + r.id, { revoke });
      if (code)
        ui.notice(
          'Give only to the verified patient',
          window.location.origin + '/hospital-patient\n' + code + '\nExpires in 24 hours.',
        );
      else ui.toast('Access revoked');
    } catch (e) {
      fail(e);
    }
  };
  const whatsapp = (r) => {
    const p = patients.find((x) => x.label === (r.patient || `${r.Name} (${r.UHID})`));
    const phone = String((p && p.phone) || '').replace(/\D/g, '');
    if (!p?.consent) return ui.toast('Patient consent is required for WhatsApp', 'err');
    if (!phone) return ui.toast('No phone number for this patient', 'err');
    const msg = `Dear ${p.label.split(' (')[0]}, this is a message from ${crm.name || 'our hospital'} about your ${m.title.toLowerCase()}${r.Date ? ` dated ${r.Date}` : ''}${r['Follow-up date'] ? `. Follow-up: ${r['Follow-up date']}` : ''}.`;
    return window.open(
      `https://wa.me/${phone.length === 10 ? '91' + phone : phone}?text=${encodeURIComponent(msg)}`,
      '_blank',
    );
  };

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    lock(true);
    try {
      await api(form.id ? 'PUT' : 'POST', `hms/r/${key}${form.id ? '/' + form.id : ''}`, form);
      ui.toast('Saved');
      setForm(null);
      load();
    } catch (x) {
      fail(x);
    } finally {
      lock(false);
    }
  };
  const del = async (r) => {
    if (!(await ui.confirm('Delete this record? It will move to Recently deleted for 30 days.', 'Delete'))) return;
    try {
      await api('DELETE', `hms/r/${key}/${r.id}`);
      load();
    } catch (x) {
      fail(x);
    }
  };
  const print = (r) => {
    const p = patients.find((x) => x.label === r.patient);
    if (!printSlip({ mod: key, title: m.title, fields: m.fields, r, p, sign, crm }))
      ui.toast('Please allow pop-ups to print', 'err');
  };

  if (mod === 'desk')
    return (
      <>
        <Notices />
        <SupportDesk name={user.name} />
      </>
    );
  if (mod === 'reports') return <DeskReport />;
  if (mod === 'home')
    return (
      <>
        <Notices />
        <Dashboard name={user.name} />
      </>
    );
  if (reception && mod === 'register' && m?.canAdd)
    return (
      <CheckIn
        doctors={directory.people.filter((x) => x.department === 'Doctors')}
        patients={patients}
        fields={m.fields}
        refresh={load}
        allowed={mods.some((x) => x.key === 'opdreg' && x.canAdd)}
      />
    );
  if (mod === 'rx') return <NewPrescription />;
  if (mod === 'signature') return <Profile />;
  if (error)
    return (
      <div className="card" role="alert">
        {error}{' '}
        <button className="btn" onClick={load}>
          Retry
        </button>
      </div>
    );
  const extras = (
    <Extras
      key={params.get('tab') || 'default'}
      initialTab={center && params.get('tab') === 'audit' ? 'Activity log' : 'Reports'}
      mods={mods}
      onSign={(file) =>
        pickFile(file)
          .then((signature) => api('PUT', 'hms/settings', { signature }))
          .then(() => {
            ui.toast('Signature saved');
            load();
          })
          .catch(fail)
      }
    />
  );
  if (center)
    return (
      <div className="hx hw">
        <PageHead title="Reports & settings" desc="Hospital administration" />
        <div className="hw-tools">
          <a className="btn" href="/hospital-login" target="_blank" rel="noreferrer">
            Staff sign-in pages ↗
          </a>
          <a className="btn" href="/hospital-patient" target="_blank" rel="noreferrer">
            Patient portal ↗
          </a>
        </div>
        {extras}
        <details className="card">
          <summary>All hospital modules</summary>
          <div className="hw-tools">
            {mods.map((x) => (
              <Link key={x.key} className="btn" to={'/admin/hms/' + x.key}>
                {x.title} · {x.count}
              </Link>
            ))}
          </div>
        </details>
      </div>
    );
  if (!m)
    return (
      <PageHead title="Hospital modules" desc={mods.length ? 'You do not have access to this section.' : 'Loading…'} />
    );
  const top = () => window.scrollTo(0, 0);
  const edit = (r) => {
    setFiles(null);
    setLine(null);
    setForm(r);
    top();
  };
  const timeline = async (r) => {
    const who = r.patient || `${r.Name} (${r.UHID})`;
    try {
      const records = await api('GET', `hms/timeline?patient=${encodeURIComponent(who)}`);
      setLine({ who, rows: records });
      setFiles(null);
      setForm(null);
      top();
    } catch (e) {
      fail(e);
    }
  };
  const add = (selectedDate) =>
    edit({
      patient: '',
      status: m.status[0],
      ...(m.fields.some((f) => f.label === 'Date') ? { Date: selectedDate || today() } : {}),
      ...(key === 'admissions' ? { 'Admit date': today() } : {}),
    });
  const queue =
    form && ['appointments', 'opdreg'].includes(key) && form.Date
      ? rows.filter((r) => r.Date === form.Date && r.id !== form.id)
      : null;
  const nextToken = queue ? Math.max(0, ...queue.map((r) => Number(r.Token) || 0)) + 1 : 0;
  const collision = queue?.some(
    (r) =>
      r.status !== 'Cancelled' &&
      form.Time &&
      form.Time === r.Time &&
      form.Doctor &&
      form.Doctor.trim().toLowerCase() === (r.Doctor || '').trim().toLowerCase(),
  );
  const pageTitle =
    { history: 'Patient medical history', discharge: 'Discharge summaries', register: 'Patient registration' }[mod] ||
    (key === 'patients' ? 'Patient directory' : m.title);
  const title = (k) => (mods.find((x) => x.key === k) || {}).title || k;

  return (
    <div className="hx hw">
      {(form || files || line) && (
        <PageHead title={pageTitle} desc={m.group}>
          <button
            className="btn"
            disabled={saving}
            onClick={() => {
              setFiles(null);
              setForm(null);
              setLine(null);
            }}
          >
            ← Back to list
          </button>
        </PageHead>
      )}
      {!mod && !admin && (
        <nav className="hms-nav">
          {[...new Set(mods.map((x) => x.group))].map((g) => (
            <div key={g}>
              <small>{g}</small>
              {mods
                .filter((x) => x.group === g)
                .map((x) => (
                  <button
                    type="button"
                    key={x.key}
                    className={x.key === key ? 'on' : ''}
                    onClick={() => setParams({ m: x.key })}
                  >
                    {x.title} <b>{x.pending ? `${x.pending} new` : x.count}</b>
                  </button>
                ))}
            </div>
          ))}
        </nav>
      )}
      <datalist id="hms-patients">
        {patients.map((p) => (
          <option key={p.label} value={p.label} />
        ))}
      </datalist>
      {form && (
        <form className="card hms-form" onSubmit={submit}>
          <h3 className="wide ha-formtitle">
            {form.id ? 'Update' : 'New'} · {m.title} {form.id ? '#' + form.id : ''}
          </h3>
          {form.id && m.status.length > 0 && rows.find((r) => r.id === form.id)?.status !== form.status && (
            <div className="wide hw-change">
              Status on save ·{' '}
              <b>
                {rows.find((r) => r.id === form.id)?.status} → {form.status}
              </b>
            </div>
          )}
          {queue && !loading && (
            <div className="wide hw-change">
              {queue.length} other bookings on {form.Date} ·{' '}
              <button type="button" className="btn sm" onClick={() => setForm({ ...form, Token: String(nextToken) })}>
                Use suggested token {nextToken}
              </button>
              {collision && <p role="alert">This doctor already has a booking at this time.</p>}
              {form.Token && queue.some((r) => Number(r.Token) === Number(form.Token)) && (
                <p role="alert">This token is already in use for this date.</p>
              )}
            </div>
          )}
          {key === 'bills' && form.Amount && (
            <div className="wide hw-change">
              Balance due · ₹
              {Math.max(
                0,
                Number(form.Amount) - (Number(form.Discount) || 0) - (Number(form.Paid) || 0),
              ).toLocaleString('en-IN')}
            </div>
          )}
          {['medicines', 'inventory'].includes(key) && form.id && (
            <div className="wide hw-change">
              Previous count · {rows.find((r) => r.id === form.id)?.Quantity || '—'} · Enter the new total in Quantity.
            </div>
          )}
          {m.patient && (
            <label>
              Patient
              <input
                readOnly={!!form.id}
                list="hms-patients"
                required
                value={form.patient || ''}
                onChange={(e) => setForm({ ...form, patient: e.target.value })}
                placeholder="Search name or UHID"
              />
            </label>
          )}
          {key === 'requests' && (
            <p className="wide hw-change">Choose Booked and save to create a confirmed appointment.</p>
          )}
          {key === 'fees' && (
            <p className="wide hw-change">
              Match the name to the test, scan or surgery. Use OPD or Emergency for general charges.
            </p>
          )}
          {key === 'closing' && (
            <p className="wide hw-change">
              Cash difference · ₹
              {Number(form['Counted cash'] || 0) -
                Number(form.Opening || 0) -
                Number(form['Cash collected'] || 0) +
                Number(form.Refunds || 0)}
            </p>
          )}
          {key === 'bills' && admin && (+form['Discount requested'] || +form['Refund requested']) > 0 && (
            <div className="wide hw-change">
              Review · {form['Request reason']}{' '}
              <button
                type="button"
                className="btn"
                onClick={() =>
                  setForm({
                    ...form,
                    Discount: form['Discount requested'] || form.Discount,
                    Refund: form['Refund requested'] || form.Refund,
                    'Discount requested': '',
                    'Refund requested': '',
                  })
                }
              >
                Apply requested amounts
              </button>{' '}
              <button
                type="button"
                className="btn"
                onClick={() => setForm({ ...form, 'Discount requested': '', 'Refund requested': '' })}
              >
                Decline
              </button>{' '}
              Save to confirm.
            </div>
          )}
          {m.fields.map((f) => {
            const role = {
              Doctor: 'Doctors',
              'Assigned nurse': 'Nursing Staff',
              Driver: 'Ambulance Driver',
              Surgeon: 'Doctors',
            }[f.label];
            const options =
              f.label === 'Ward / room / bed'
                ? directory.beds
                : role || ['Staff', 'Assigned to'].includes(f.label)
                  ? directory.people.filter((x) => !role || x.department === role).map((x) => x.label)
                  : null;
            if (key === 'leave' && m.self && f.label === 'Staff') return null;
            const p = {
              value: form[f.label] ?? '',
              step: f.type === 'number' ? 'any' : undefined,
              onChange: (e) => setForm({ ...form, [f.label]: e.target.value }),
              disabled: f.ro || (key === 'opdreg' && !!form.id && f.label === 'Doctor'),
              placeholder: {
                Symptoms: 'Ex. 3 din se bukhar',
                Diagnosis: 'Ex. Viral fever suspected',
                'Treatment plan': 'Ex. Review reports at next visit',
                Doctor: 'Select doctor',
              }[f.label],
            };
            return (
              <label key={f.label} className={f.type === 'area' ? 'wide' : ''}>
                {f.label}
                {options && !f.ro ? (
                  <select {...p}>
                    <option value="">Select</option>
                    {[...new Set([form[f.label], ...options].filter(Boolean))].map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </select>
                ) : f.type === 'area' ? (
                  <textarea rows="3" {...p} />
                ) : f.type === 'select' ? (
                  <select {...p}>
                    <option value="">Select</option>
                    {f.opts.map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </select>
                ) : (
                  <input type={f.type} {...p} />
                )}
              </label>
            );
          })}
          {m.status.length > 0 && (
            <label>
              Status
              <select
                disabled={key === 'opdreg' || m.locked || (m.status.length === 1 && !!form.id)}
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                {form.status && !m.status.includes(form.status) && <option>{form.status}</option>}
                {m.status.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          )}
          {key === 'bills' && !form.id && (
            <p className="wide muted">Leave Amount empty to add this patient’s unbilled charges automatically.</p>
          )}
          <div className="wide ha-save">
            <button type="submit" disabled={saving} className="btn primary">
              {saving ? 'Saving…' : 'Save'}
            </button>{' '}
            <button type="button" className="btn" onClick={() => setForm(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}
      {files && <Files mod={key} row={files} onClose={() => setFiles(null)} />}
      {line && (
        <div className="card">
          <b>Patient timeline: {line.who}</b>{' '}
          <button type="button" className="btn sm" onClick={() => setLine(null)}>
            Close
          </button>
          {!line.rows.length && <p>No timeline entries for this patient.</p>}
          {line.rows.map((r) => (
            <p className="ha-timeline" key={r.id}>
              <b>{title(r.module)}</b> {r.Date || r['Admit date'] || ''} {r.status || ''}
              <br />
              <span className="muted">
                {r.Diagnosis ||
                  r.Result ||
                  r['Test name'] ||
                  r['Medicines and dosage'] ||
                  r.Details ||
                  r.Particulars ||
                  r.BP ||
                  r.Surgery ||
                  r['Medical history'] ||
                  ''}
              </span>
            </p>
          ))}
        </div>
      )}
      <div hidden={!!form || !!files || !!line}>
        <Worklist
          portal={portal}
          record={params.get('record')}
          pageTitle={pageTitle}
          mode={mod}
          m={key === 'opdreg' ? { ...m, locked: true } : m}
          rows={rows}
          loading={loading}
          admin={admin}
          today={today()}
          user={user}
          reload={load}
          edit={(r) =>
            user.department === 'Doctors' &&
            key === 'opd' &&
            r.status === 'Completed' &&
            rows.some((old) => old.id === r.id && old.status === 'Waiting') &&
            mods.some((x) => x.key === 'prescriptions' && x.canAdd)
              ? navigate('/' + slug + '/hms/rx?visit=' + r.id)
              : edit(r)
          }
          timeline={timeline}
          files={(r) => {
            setFiles(r);
            top();
          }}
          print={print}
          whatsapp={whatsapp}
          remove={desk ? null : del}
          dispense={dispense}
          add={
            ['discharge', 'history'].includes(mod) || m.canAdd === false
              ? null
              : reception && key === 'patients'
                ? () => navigate('/' + slug + '/hms/register')
                : user.department === 'Doctors' && key === 'prescriptions'
                  ? () => navigate('/' + slug + '/hms/rx')
                  : add
          }
        />
      </div>
      {!mod && !admin && !desk && user.department !== 'Doctors' && (
        <details className="card">
          <summary>Hospital settings</summary>
          {extras}
        </details>
      )}
    </div>
  );
}
