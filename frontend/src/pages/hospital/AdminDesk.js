import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api';
import PageHead from '../../components/PageHead';
import { useUI } from '../../components/UI';
import './support.css';

const Bars = ({ title, rows }) => {
  const max = Math.max(1, ...rows.map(r => r.slice(1).reduce((a, b) => a + b, 0)));
  return (
    <section className="card">
      <b>{title}</b>
      {rows.map(([l, ...v]) => (
        <div className="sd-bar" key={l}><span>{l}</span><div>{v.map((n, i) => <i key={i} style={{ width: `${(Math.max(0, n) / max) * 100}%` }} />)}</div><em>{v.join(' / ')}</em></div>
      ))}
    </section>
  );
};

const QUICK = [['Add doctor / staff', 'employee-logins'], ['Patients', 'hms/patients'], ['Appointments', 'hms/appointments'], ['Bed management', 'hms/beds'],
  ['Billing & payments', 'hms/bills'], ['Pharmacy', 'hms/medicines'], ['Purchase & inventory', 'hms/purchases'], ['Reports & settings', 'hms']];

export default function AdminDesk() {
  const ui = useUI();
  const [d, setD] = useState(null);
  useEffect(() => { api('GET', 'hms/admin-dashboard').then(setD).catch(e => ui.toast(e.message, 'err')); }, [ui]);
  if (!d) return <PageHead title="Hospital administration" desc="Loading…" />;
  return (
    <div className="sd">
      <PageHead title="Welcome, Admin" desc="Hospital administration dashboard" />
      <div className="sd-cards">
        {d.cards.map(([l, n, k]) => <Link key={l} className="card" to={k ? `/admin/hms/${k}` : '/admin/employees'}><span>{l}</span><b>{n}</b></Link>)}
      </div>
      <div className="sd-grid">
        <Bars title="Patient trend, last 7 days (OPD / IPD)" rows={d.trend} />
        <Bars title="Department wise records" rows={d.departments} />
        <Bars title="Revenue, last 7 days (₹)" rows={d.revenue} />
        <section className="card">
          <b>Recent activities</b>
          {d.activity.map((a, i) => <p key={i}><span>{a.who}: {a.action}, {a.title}</span><em>{a.at}</em></p>)}
          {!d.activity.length && <p className="muted">No activity yet</p>}
        </section>
        <section className="card">
          <b>Quick access</b>
          <div className="sd-quick">{QUICK.map(([l, to]) => <Link key={to} className="btn" to={`/admin/${to}`}>{l}</Link>)}</div>
        </section>
        <section className="card">
          <b>Bed occupancy: {d.beds[0] ? Math.round((d.beds[1] / d.beds[0]) * 100) : 0}%</b>
          <p><span>Total beds</span><em>{d.beds[0]}</em></p><p><span>Occupied</span><em>{d.beds[1]}</em></p><p><span>Available</span><em>{d.beds[2]}</em></p>
        </section>
      </div>
    </div>
  );
}
