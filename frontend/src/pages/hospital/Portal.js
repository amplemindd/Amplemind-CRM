import { useEffect, useState } from 'react';
import { API_BASE } from '../../config';
import Icon from '../../components/Icon';
import { api } from '../../api';
import './team.css';

export function StaffLogin() {
  const [roles, set] = useState([]),
    [q, search] = useState(''),
    [error, fail] = useState('');
  useEffect(() => {
    api('GET', 'auth/hospital-departments')
      .then(set)
      .catch((e) => fail(e.message));
  }, []);
  return (
    <main className="ht-portal hw">
      <header className="ht-hero">
        <div>
          <small>AMPLEMIND · HOSPITAL</small>
          <h1>Choose your workspace</h1>
          <p>Use your staff account to sign in to your department.</p>
        </div>
        <div className="hw-tools">
          <a className="btn" href="/admin?hospital=1">
            Admin sign in
          </a>
          <a className="btn" href="/hospital-patient">
            Patient portal →
          </a>
        </div>
      </header>
      <section className="card">
        <input
          type="search"
          placeholder="Find a department"
          aria-label="Find a department"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        <p role="alert">{error}</p>
        <div className="ht-logins">
          {roles
            .filter((x) => x.label.toLowerCase().includes(q.toLowerCase()))
            .map((x) => (
              <a href={'/' + x.slug + '?hospital=1'} key={x.slug}>
                <Icon name="id" />
                {x.label}
                <Icon name="arrow" />
              </a>
            ))}
        </div>
      </section>
    </main>
  );
}
const titles = {
  appointments: 'Appointments',
  requests: 'Booking requests',
  prescriptions: 'Prescriptions',
  lab: 'Laboratory',
  radiology: 'Imaging',
  admissions: 'Discharge summaries',
  bills: 'Bills & payments',
  followups: 'Follow-ups',
  feedback: 'Feedback',
};
export default function Portal() {
  const [code, enter] = useState(''),
    [patient, set] = useState(null),
    [busy, lock] = useState(false),
    [msg, tell] = useState(''),
    [tab, show] = useState('appointments');
  const request = async (values) => {
    if (busy) return;
    lock(true);
    tell('');
    try {
      const response = await fetch(API_BASE + 'hospital-portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...values, code: code.trim() }),
        cache: 'no-store',
      });
      if (!response.ok) {
        if (response.status === 401) set(null);
        throw new Error(await response.text());
      }
      set(await response.json());
      if (values.action) {
        show(values.action === 'cancel' ? 'appointments' : values.action);
        tell(
          values.action === 'requests'
            ? 'Request sent. Reception will confirm your appointment.'
            : values.action === 'cancel'
              ? 'Appointment cancelled.'
              : 'Feedback submitted.',
        );
      }
    } catch (e) {
      tell(e.message);
    } finally {
      lock(false);
    }
  };
  useEffect(() => {
    if (!patient) return;
    const timer = setTimeout(() => {
      set(null);
      enter('');
      tell('Please sign in again.');
    }, 15 * 60000);
    return () => clearTimeout(timer);
  }, [patient]);
  const submit = (e) => {
    e.preventDefault();
    request(Object.fromEntries(new FormData(e.currentTarget)));
  };
  if (!patient)
    return (
      <main className="ht-portal hw">
        <form className="card ht-access" onSubmit={submit}>
          <Icon name="shield" />
          <h1>Patient portal</h1>
          <p>Enter the private 24-hour access code issued by your hospital. Keep this code confidential.</p>
          <input
            type="password"
            autoComplete="off"
            aria-label="Access code"
            placeholder="Hospital access code"
            required
            value={code}
            onChange={(e) => enter(e.target.value)}
          />
          <button className="btn primary" disabled={busy}>
            Open my records →
          </button>
          <p role="alert">{msg}</p>
          <a href="/hospital-login">Staff sign in</a>
        </form>
      </main>
    );
  const items = patient.rows.filter((r) => r.type === tab);
  return (
    <main className="ht-portal hw">
      <header className="ht-hero">
        <div>
          <small>
            {patient.hospital} · {patient.uhid}
          </small>
          <h1>{patient.name}</h1>
          <p>My health records</p>
        </div>
        <button
          className="btn"
          disabled={busy}
          onClick={() => {
            set(null);
            enter('');
            tell('');
          }}
        >
          Sign out
        </button>
      </header>
      <div className="ht-grid">
        <section className="card">
          <div className="hw-tabs">
            {Object.entries(titles).map(([k, v]) => (
              <button aria-pressed={tab === k} key={k} onClick={() => show(k)}>
                {v}
              </button>
            ))}
          </div>
          <p role="status">{msg}</p>
          <div className="ht-head">
            <h3>{titles[tab]}</h3>
            <button className="btn sm" disabled={busy} onClick={() => request({})}>
              Refresh
            </button>
          </div>
          {items.map((r) => (
            <article className="ht-patient" key={r.id}>
              <b>
                #{r.id} · {r.status}
              </b>
              {Object.entries(r.details).map(([k, v]) => (
                <p key={k}>
                  <strong>{k}</strong> {v}
                </p>
              ))}
              {tab === 'appointments' && r.status === 'Booked' && (
                <button
                  className="btn"
                  disabled={busy}
                  onClick={() => window.confirm('Cancel this appointment?') && request({ action: 'cancel', id: r.id })}
                >
                  Cancel appointment
                </button>
              )}
            </article>
          ))}
          {!items.length ? (
            <p className="muted">No records available yet.</p>
          ) : (
            <button className="btn" onClick={() => window.print()}>
              Print / Save PDF
            </button>
          )}
        </section>
        <aside>
          <form className="card" onSubmit={submit}>
            <h3>Request an appointment</h3>
            <input type="hidden" name="action" value="requests" />
            <label>
              Doctor
              <select name="doctor" required>
                <option value="">Choose a doctor</option>
                {patient.doctors.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </label>
            <label>
              Date
              <input name="date" type="date" required min={new Date().toLocaleDateString('en-CA')} />
            </label>
            <label>
              Preferred time
              <input name="time" type="time" required />
            </label>
            <button className="btn primary" disabled={busy}>
              Send request
            </button>
          </form>
          <form className="card" onSubmit={submit}>
            <h3>Feedback</h3>
            <input type="hidden" name="action" value="feedback" />
            <textarea aria-label="Feedback" name="message" required maxLength={3000} />
            <button disabled={busy} className="btn">
              Submit feedback
            </button>
          </form>
        </aside>
      </div>
    </main>
  );
}
