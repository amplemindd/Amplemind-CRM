import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api';
import Icon from '../../components/Icon';
import PageHead from '../../components/PageHead';

const format = (n) => Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const QUICK = [
  ['Register patient', 'hms/register', 'userplus'],
  ['Appointments', 'hms/appointments', 'calendar'],
  ['Bed board', 'hms/beds', 'grid'],
  ['Billing', 'hms/bills', 'rupee'],
  ['Pharmacy', 'hms/medicines', 'box'],
  ['Purchases', 'hms/purchases', 'inbox'],
  ['Staff logins', 'employee-logins', 'key'],
  ['Reports', 'hms/control', 'chart'],
];

function Trend({ d }) {
  const [revenue, change] = useState(false);
  const rows = revenue ? d.revenue : d.trend;
  const labels = revenue ? ['Revenue'] : ['OPD', 'IPD'];
  const values = rows.flatMap((r) => r.slice(1).map(Number));
  const high = Math.max(1, ...values),
    low = Math.min(0, ...values);
  const step = Math.max(1, Math.ceil((high - low) / 4));
  const bottom = Math.floor(low / step) * step;
  const top = Math.ceil(high / step) * step;
  const pct = (n) => (100 * n) / (top - bottom) + '%';
  const ticks = Array.from({ length: 1 + (top - bottom) / step }, (_, i) => bottom + i * step);
  return (
    <section className="card ha-trend">
      <div className="ha-heading">
        <h3>{revenue ? 'Daily revenue' : 'Patient visits'}</h3>
        <div className="ha-switch">
          {['Visits', 'Revenue'].map((t, i) => (
            <button key={t} aria-pressed={revenue === !!i} onClick={() => change(!!i)}>
              {t}
            </button>
          ))}
        </div>
      </div>
      <div className="ha-legend">
        {labels.map((l, i) => (
          <span key={l}>
            <i />
            {l}{' '}
            <b>
              {revenue ? '₹' : ''}
              {format(rows.reduce((n, r) => n + Number(r[i + 1]), 0))}
            </b>
          </span>
        ))}
        <small>Last 7 days</small>
      </div>
      <div className="ha-plot">
        {ticks.map((n) => (
          <div key={n} className="ha-guide" style={{ bottom: pct(n - bottom) }}>
            <span>{n.toLocaleString('en-IN', { notation: 'compact' })}</span>
          </div>
        ))}
        {rows.map(([date, ...v]) => {
          const desc = v.map((n, i) => labels[i] + ' ' + (revenue ? '₹' : '') + format(n)).join(' · ');
          return (
            <div className="ha-day" tabIndex={0} key={date} aria-label={date + ' ' + desc}>
              {v.map((n, i) => (
                <i
                  key={labels[i]}
                  style={{
                    height: pct(Math.abs(n)),
                    bottom: pct(Math.min(0, n) - bottom),
                    backgroundColor: n < 0 ? '#cb445c' : undefined,
                  }}
                />
              ))}
              <small>
                {date.slice(-2)}/{date.slice(0, 2)}
              </small>
              <b>{desc}</b>
            </div>
          );
        })}
        {!values.some(Boolean) && (
          <span className="ha-zero">{revenue ? 'No revenue recorded' : 'No visits recorded'}</span>
        )}
      </div>
    </section>
  );
}
export default function AdminDesk() {
  const [d, setD] = useState(null);
  const [error, fail] = useState('');
  const [run, retry] = useState(0);
  useEffect(() => {
    let active = true;
    fail('');
    api('GET', 'hms/admin-dashboard')
      .then((v) => {
        if (active) setD(v);
      })
      .catch((e) => {
        if (active) fail(e.message);
      });
    return () => {
      active = false;
    };
  }, [run]);
  if (error)
    return (
      <div className="card" role="alert">
        {error}{' '}
        <button className="btn" onClick={() => retry(run + 1)}>
          Retry
        </button>
      </div>
    );
  if (!d)
    return (
      <div className="hw ha-loading" role="status">
        Loading hospital overview…
      </div>
    );
  const [total, used, free] = d.beds.map(Number);
  const occupied = total ? (100 * used) / total : 0;
  const other = total - used - free;
  const max = Math.max(1, ...d.departments.map((r) => r[1]));
  return (
    <div className="hw ha-home">
      <PageHead
        title="Hospital overview"
        desc={new Date().toLocaleDateString('en-IN', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })}
      >
        <Link className="btn" to="/admin/hms/appointments">
          <Icon name="calendar" />
          Appointments
        </Link>
        <Link className="btn primary" to="/admin/hms/register">
          <Icon name="plus" />
          Register patient
        </Link>
      </PageHead>
      <div className="ha-stats">
        {[0, 1, 4, 6].map((index, i) => {
          const [title, n, key] = d.cards[index];
          return (
            <Link key={key} className="card" to={'/admin/hms/' + key}>
              <div>
                <Icon name={['users', 'calendar', 'id', 'rupee'][i]} />
                <span>{title.replace(' (₹)', '')}</span>
              </div>
              <strong>
                {i === 3 ? '₹' : ''}
                {format(n)}
              </strong>
              <span className="ha-go">
                <Icon name="arrow" />
              </span>
            </Link>
          );
        })}
      </div>
      <div className="ha-layout">
        <Trend d={d} />
        <section className="card">
          <div className="ha-heading">
            <h3>Bed occupancy</h3>
            <Link to="/admin/hms/beds">Bed board →</Link>
          </div>
          <div className="ha-capacity">
            <div
              className="hw-ring"
              style={{ '--used': occupied + '%', '--free': (total ? (100 * (used + free)) / total : 0) + '%' }}
            >
              <div>
                <b>{total ? Math.round(occupied) + '%' : '—'}</b>
                <small>Occupied</small>
              </div>
            </div>
            <div>
              {[
                ['Occupied', used],
                ['Available', free],
                ['Other', other],
              ].map(([t, n]) => (
                <p key={t}>
                  <i />
                  {t}
                  <b>{n}</b>
                </p>
              ))}
              <p>
                Total beds<b>{total}</b>
              </p>
            </div>
          </div>
          <Link className="ha-people" to="/admin/employees">
            {[2, 3].map((i) => (
              <span key={i}>
                <Icon name={i === 2 ? 'user' : 'team'} />
                <b>{format(d.cards[i][1])}</b>
                {i === 2 ? 'Doctors' : 'Total staff'}
              </span>
            ))}
          </Link>
        </section>
        <section className="card">
          <div className="ha-heading">
            <h3>Recent activity</h3>
            <Link to="/admin/hms/control?tab=audit">View log →</Link>
          </div>
          {d.activity.map((a, i) => (
            <div className="ha-event" key={i}>
              <i>{(a.who || 'A').trim().slice(0, 1)}</i>
              <div>
                <strong>{a.who}</strong> {a.action} · {a.title}
              </div>
              <small>{a.at}</small>
            </div>
          ))}
          {!d.activity.length && <p className="muted">Activity will appear here when records change.</p>}
        </section>
        <section className="card">
          <h3>Department records</h3>
          {d.departments.map(([name, n], i) => (
            <div className="ha-dept" key={name}>
              <span>{name}</span>
              <div>
                <i
                  style={{
                    width: (100 * n) / max + '%',
                    background: ['#365de9', '#14afa1', '#8970de', '#e9a040', '#6498dd'][i],
                  }}
                />
              </div>
              <b>{format(n)}</b>
            </div>
          ))}
        </section>
      </div>
      <section className="card ha-quick">
        <h3>Quick access</h3>
        <div>
          {QUICK.map(([l, to, icon]) => (
            <Link key={to} to={'/admin/' + to}>
              <Icon name={icon} />
              {l}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
