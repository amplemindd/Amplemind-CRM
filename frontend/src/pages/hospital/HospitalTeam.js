import { useState, useEffect } from 'react';
import { Link, Navigate, Outlet, useLocation, useParams } from 'react-router-dom';
import { api } from '../../api';
import { useAuth } from '../../components/AuthContext';
import Shell from '../../components/Shell';
import Icon from '../../components/Icon';
import Notices from './Notices';
import './team.css';

const icons = {
  patients: 'users',
  appointments: 'calendar',
  requests: 'inbox',
  opd: 'user',
  admissions: 'id',
  beds: 'grid',
  lab: 'tasks',
  prescriptions: 'file',
  medicines: 'box',
  accounts: 'wallet',
  bills: 'rupee',
  insurance: 'shield',
  ambulance: 'phone',
  leave: 'calendar',
  roster: 'clock',
  service: 'settings',
  support: 'team',
  followups: 'clock',
  radiology: 'image',
  handover: 'reply',
  inventory: 'box',
};
const priorities = {
  Doctors: 'appointments opd admissions followups',
  'Nursing Staff': 'admissions nursing vitals handover',
  'Support Staff': 'support housekeeping service beds',
  Pharmacy: 'prescriptions medicines purchases returns',
  Receptionist: 'requests appointments patients opdreg',
  'Reception & Billing': 'requests appointments patients bills',
  'Billing Staff': 'bills closing insurance patients',
  'Hospital Accountant': 'accounts bills settlements closing',
  'Hospital Administration': 'appointments beds feedback roster',
  Laboratory: 'lab tests blood',
  Pathologist: 'lab tests',
  Radiologist: 'radiology',
  'Radiology Technician': 'radiology assets',
  'Hospital HR': 'leave roster',
  'Emergency Staff': 'emergency vitals beds',
  'Theatre Staff': 'ot beds',
  'Patient Coordinator': 'requests feedback appointments enquiries',
  'Inventory Manager': 'inventory purchases assets',
};
const special = { Doctors: 'home', 'Nursing Staff': 'desk', 'Support Staff': 'desk' };
export function HospitalTeam({ badges }) {
  const { user } = useAuth();
  const { slug } = useParams();
  const { pathname } = useLocation();
  const [mods, setMods] = useState(null);
  const [error, fail] = useState('');
  useEffect(() => {
    let live = true;
    const load = () =>
      api('GET', 'hms/modules')
        .then((x) => {
          if (live) {
            setMods(x);
            fail('');
          }
        })
        .catch((e) => live && fail(e.message));
    load();
    const t = setInterval(() => !document.hidden && load(), 30000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [user.id, pathname]);
  const d = user.department,
    base = '/' + slug;
  const page = (path, title, icon = 'file', badge) => [base + '/' + path, title, icon, badge];
  const h = (k, t, i) => page('hms/' + k, t, i || icons[k] || 'file');
  const can = (k) => mods?.find((m) => m.key === k);
  const home = base + '/hms/work';
  const first = [h('work', 'Dashboard', 'grid')];
  if (d === 'Doctors') {
    if (can('prescriptions')?.canAdd)
      first.push(h('home', 'Consultation desk', 'id'), h('rx', 'New prescription', 'edit'));
    if (can('patients')) first.push(h('history', 'Patient history', 'clock'));
    if (can('admissions')) first.push(h('discharge', 'Discharge summaries', 'file'));
    first.push(h('signature', 'Profile & signature', 'user'));
  }
  if (special[d] === 'desk') first.push(h('desk', 'Ward dashboard', 'grid'));
  if (['Doctors', 'Reception & Billing'].includes(d)) first.push(h('reports', 'Daily report', 'chart'));
  if (['Reception & Billing', 'Receptionist'].includes(d) && can('patients')?.canAdd)
    first.unshift(h('register', 'Patient registration', 'userplus'));
  const nav = [[d, first]];
  for (const group of new Set((mods || []).map((m) => m.group)))
    nav.push([
      group,
      mods.filter((m) => m.group === group).map((m) => h(m.key, m.key === 'patients' ? 'Patient directory' : m.title)),
    ]);
  if (['Hospital HR', 'Hospital Administration'].includes(d)) {
    const hr = [page('team', 'Employees', 'team'), page('team-attendance', 'Team attendance', 'calendar')];
    if (d === 'Hospital HR')
      hr.push(page('salary-slips', 'Payroll', 'wallet'), page('offer-letters', 'Offer letters', 'mail'));
    nav.push(['Team', hr]);
  }
  if (d === 'Hospital Marketing') nav.push(['Outreach', [page('campaigns', 'Campaigns', 'mega')]]);
  nav.push([
    'Personal',
    [
      page('tasks', 'My tasks', 'tasks', 'openTasks'),
      page('attendance', 'My attendance', 'calendar'),
      page('salary', 'My salary slips', 'rupee'),
      page('messages', 'Notifications', 'bell', 'unread'),
      page('chat', 'Team chat', 'chat', 'teamChat'),
      page('profile', 'My profile', 'user'),
    ],
  ]);
  if (pathname === base || pathname === base + '/' || pathname === base + '/hms')
    return mods ? <Navigate to={first[0][0]} replace /> : <p>Opening workspace…</p>;
  if (mods && !nav.some(([, links]) => links.some(([to]) => to === pathname.replace(/\/$/, ''))))
    return <Navigate to={home} replace />;
  return (
    <Shell portal={d} root={base} nav={nav} badges={badges} theme="hospital-ui">
      {error ? (
        <div className="card" role="alert">
          {error}{' '}
          <button className="btn" onClick={() => window.location.reload()}>
            Retry
          </button>
        </div>
      ) : !mods ? (
        <p role="status">Opening workspace…</p>
      ) : pathname === home ? (
        <TeamHome mods={mods} base={base} user={user} />
      ) : (
        <Outlet />
      )}
    </Shell>
  );
}

function TeamHome({ mods, base, user }) {
  const d = user.department;
  const keys = [...new Set([...(priorities[d] || '').split(' '), ...mods.map((m) => m.key)])];
  const list = keys.map((k) => mods.find((m) => m.key === k)).filter(Boolean);
  const [key, choose] = useState('');
  const active = list.find((m) => m.key === key) || list[0];
  const [data, set] = useState(null);
  const path = base + '/hms/';
  const queue = active?.key;
  useEffect(() => {
    if (!queue) return;
    let live = true;
    set(null);
    const load = () =>
      api('GET', 'hms/r/' + queue)
        .then((rows) => live && set({ rows }))
        .catch((e) => live && set({ error: e.message }));
    load();
    const t = setInterval(() => !document.hidden && load(), 30000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [queue]);
  const rows = data?.rows || [];
  const pending = rows.filter(
    (r) =>
      ![
        'Closed',
        'Resolved',
        'Completed',
        'Cancelled',
        'Checked out',
        'Discharged',
        'Done',
        'Approved',
        'Dispensed',
        'Paid',
        'Rejected',
        'Settled',
        'Verified',
      ].includes(r.status),
  );
  const date = new Date().toLocaleDateString('en-CA');
  const alerts = rows.filter(
    (r) =>
      (r.Expiry && r.Expiry <= date) ||
      (r['Reorder level'] && +r.Quantity <= +r['Reorder level']) ||
      r.Critical === 'Yes' ||
      r.Priority === 'High' ||
      r.Triage === 'Red',
  );
  const sum = (arr, k) => arr.reduce((n, r) => n + (Number(r[k]) || 0), 0);
  const money = (n) => '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  const financial = queue === 'accounts' || queue === 'bills';
  const first = alerts.length ? alerts : pending.length ? pending : rows;
  return (
    <div className="hw ht-home">
      <header className="ht-hero">
        <div>
          <small>
            {d} · {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', weekday: 'long' })}
          </small>
          <h1>Welcome, {user.name}</h1>
          <p>Hospital workspace</p>
        </div>
        {active && (
          <Link
            className="btn"
            to={
              path + (d === 'Doctors' && mods.some((m) => m.key === 'prescriptions' && m.canAdd) ? 'home' : active.key)
            }
          >
            {d === 'Doctors' && mods.some((m) => m.key === 'prescriptions' && m.canAdd)
              ? 'Consultation desk'
              : active.title}{' '}
            →
          </Link>
        )}
      </header>
      <Notices />
      <div className="ht-cards">
        {list.slice(0, 4).map((m, i) => (
          <button key={m.key} className={'card tint' + i} aria-pressed={queue === m.key} onClick={() => choose(m.key)}>
            <Icon name={icons[m.key] || 'file'} />
            <span>{m.title}</span>
            <b>{m.count}</b>
            <small>{m.pending ? m.pending + ' ' + m.status[0].toLowerCase() : 'Total records'}</small>
          </button>
        ))}
      </div>
      {active && (
        <div className="ht-grid">
          <section className="card">
            <div className="ht-head">
              <h3>{active.title}</h3>
              <Link to={path + queue}>Open register →</Link>
            </div>
            {data?.error ? (
              <p role="alert">{data.error}</p>
            ) : !data ? (
              'Loading…'
            ) : (
              <>
                {financial && (
                  <div className="ht-strip">
                    {queue === 'bills' ? (
                      <>
                        Net collection <b>{money(sum(rows, 'Paid') - sum(rows, 'Refund'))}</b> · Outstanding{' '}
                        <b>{money(sum(rows, 'Amount') - sum(rows, 'Paid') - sum(rows, 'Discount'))}</b>
                      </>
                    ) : (
                      <>
                        Income{' '}
                        <b>
                          {money(
                            sum(
                              rows.filter((x) => x.Type === 'Income'),
                              'Amount',
                            ),
                          )}
                        </b>{' '}
                        · Expenses{' '}
                        <b>
                          {money(
                            sum(
                              rows.filter((x) => ['Vendor payment', 'Salary', 'Expense', 'Refund'].includes(x.Type)),
                              'Amount',
                            ),
                          )}
                        </b>
                      </>
                    )}
                    <small> · latest {rows.length} records</small>
                  </div>
                )}
                <p className="muted">
                  {alerts.length ? 'Flagged records' : pending.length ? 'Open work' : 'Latest entries'}
                </p>
                {first.slice(0, 7).map((r) => (
                  <Link key={r.id} className="ht-line" to={path + queue + '?record=' + r.id}>
                    <div>
                      <b>
                        {r.patient ||
                          r.Name ||
                          r.Staff ||
                          r['Bed no'] ||
                          r.Supplier ||
                          r.Request ||
                          r.Type ||
                          r['Room / area'] ||
                          r['Vehicle no'] ||
                          r['Blood group'] ||
                          '#' + r.id}
                      </b>
                      <small>
                        {[
                          r.Date || r.From || r['Admit date'],
                          r.Time,
                          r['Test name'] || r.Task || r.Scan || r.Batch || r.Shift || r.Details || r.Doctor,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </small>
                    </div>
                    <span>{r.status || r.UHID || r.Quantity || '#' + r.id}</span>
                  </Link>
                ))}
                {!first.length && (
                  <div className="hw-empty">
                    <Icon name="inbox" />
                    <p>No entries yet</p>
                  </div>
                )}
              </>
            )}
          </section>
          <section className="card">
            <h3>Department shortcuts</h3>
            {list.map((m) => (
              <Link className="ht-line" to={path + m.key} key={m.key}>
                <Icon name={icons[m.key] || 'file'} />
                {m.title}
                <span>{m.count}</span>
              </Link>
            ))}
          </section>
        </div>
      )}
    </div>
  );
}
export function Permissions() {
  const [dept, choose] = useState('Doctors'),
    [employee, person] = useState(0),
    [data, set] = useState(null),
    [rules, update] = useState({}),
    [message, notice] = useState(''),
    [busy, lock] = useState(false),
    [version, reload] = useState(0);
  useEffect(() => {
    let live = true;
    set(null);
    api('GET', 'hms/permissions?dept=' + encodeURIComponent(dept) + '&employee=' + employee)
      .then((x) => {
        if (!live) return;
        set(x);
        update(Object.fromEntries(x.modules.map((m) => [m.key, x.actions.filter((a) => m.current[a])])));
      })
      .catch((e) => live && notice(e.message));
    return () => {
      live = false;
    };
  }, [dept, employee, version]);
  const save = async (reset) => {
    if (reset && !window.confirm('Restore inherited permissions?')) return;
    lock(true);
    try {
      await api('PUT', 'hms/settings', { permission: { dept, employee, rules: reset ? null : rules } });
      notice('Permissions saved');
      reload((x) => x + 1);
    } catch (e) {
      notice(e.message);
    } finally {
      lock(false);
    }
  };
  return (
    <>
      <p role="status">{message}</p>
      {data && (
        <>
          <div className="hw-tools">
            <select
              aria-label="Department"
              disabled={busy}
              value={dept}
              onChange={(e) => {
                person(0);
                choose(e.target.value);
                notice('');
              }}
            >
              {data.departments.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
            <select
              aria-label="Employee"
              disabled={busy}
              value={employee}
              onChange={(e) => {
                person(Number(e.target.value));
                notice('');
              }}
            >
              <option value={0}>Entire department</option>
              {data.staff.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name} · #{x.id}
                </option>
              ))}
            </select>
          </div>
          <p className="muted">
            Grey cells are outside the role’s access. Individual limits apply within department permissions. Print,
            sharing and CSV switches control the app’s tools.
          </p>
          <div className="ht-table">
            <table>
              <thead>
                <tr>
                  <th>Hospital module</th>
                  {data.actions.map((a) => (
                    <th key={a}>{a}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.modules.map((m) => (
                  <tr key={m.key}>
                    <td>{m.title}</td>
                    {data.actions.map((a) => (
                      <td key={a}>
                        <input
                          aria-label={m.title + ' ' + a}
                          type="checkbox"
                          disabled={busy || !m.maximum[a] || (a !== 'View' && !rules[m.key].includes('View'))}
                          checked={rules[m.key].includes(a) && rules[m.key].includes('View')}
                          onChange={(e) =>
                            update({
                              ...rules,
                              [m.key]: e.target.checked ? [...rules[m.key], a] : rules[m.key].filter((x) => x !== a),
                            })
                          }
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="hw-tools">
            <button className="btn primary" disabled={busy} onClick={() => save(false)}>
              Save permissions
            </button>
            <button disabled={busy} className="btn" onClick={() => save(true)}>
              Restore defaults
            </button>
          </div>
        </>
      )}
    </>
  );
}
