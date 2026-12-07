import { Component, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api';
import { fmtTime, greeting, inr } from '../../utils';
import { useAuth } from '../../components/AuthContext';
import Icon from '../../components/Icon';
import PageHead from '../../components/PageHead';
import { useUI } from '../../components/UI';
import './dashboard.css';

const PRODUCTS_SHOWN = 6;

// Ek card me koi dikkat aaye to baaki dashboard na bigde: wahi card "could not be shown" dikhata hai (aur console me error)
class Safe extends Component {
  constructor(p) { super(p); this.state = { bad: false }; }
  static getDerivedStateFromError() { return { bad: true }; }
  componentDidCatch(e) { console.error('Dashboard section failed:', this.props.label, e); }
  render() {
    if (!this.state.bad) return this.props.children;
    return <section className="ad-card"><div className="ad-head"><h3>{this.props.label}</h3></div><p className="ad-empty">This section could not be shown. Please refresh the page.</p></section>;
  }
}
const pct = (v, max) => Math.min(100, (v / Math.max(1, max)) * 100) + '%';

// Admin ka Dashboard (backend: GET /api/dashboard sirf admin ke liye hai)
export default function Dashboard() {
  const ui = useUI();
  const { user } = useAuth();
  const [d, setD] = useState(null);
  const [failed, setFailed] = useState(false);
  const [allProducts, setAllProducts] = useState(false);

  const load = useCallback(() => api('GET', 'dashboard').then(r => { setD(r); setFailed(false); }), []);
  useEffect(() => {
    load().catch(e => { setFailed(true); ui.toast(e.message, 'err'); });
    const t = setInterval(() => { if (!document.hidden) load().catch(() => {}); }, 60000);
    return () => clearInterval(t);
  }, [load, ui]);

  if (failed && !d) {
    return <div className="panel empty"><Icon name="inbox" /><h3>Could not load the dashboard</h3><p>Please check your connection and try again.</p>
      <button className="btn primary" onClick={() => load().catch(e => ui.toast(e.message, 'err'))}>Try again</button></div>;
  }
  if (!d) {
    return (
      <div aria-busy="true">
        <div className="ad-kpis">{[1, 2, 3, 4, 5, 6].map(i => <div className="sk" style={{ height: 112, borderRadius: 16 }} key={i} />)}</div>
        <div className="ad-grid"><div className="sk" style={{ height: 320, borderRadius: 16 }} /><div className="sk" style={{ height: 320, borderRadius: 16 }} /></div>
      </div>
    );
  }

  const n = v => Number(v) || 0;
  const first = String((user && user.name) || '').split(' ')[0];
  const team = d.team || [];
  const present = team.filter(m => n(m.present));
  const absent = team.filter(m => !n(m.present));
  const attn = [
    ['Follow-ups due', n(d.followups), 'followups', 'bell', 'amber', 'Leads waiting for your call'],
    ['Payment reminders', n(d.paymentReminders), 'payments', 'wallet', 'amber', 'Reminders ready to send'],
    ['Overdue payments', n(d.overduePayments), 'payments', 'clock', 'red', 'Amount past its due date', true],
    ['Overdue tasks', n(d.overdueTasks), 'tasks', 'tasks', 'red', 'Tasks past their deadline'],
    ['Renewals in 30 days', n(d.renewals), 'customers', 'calendar', '', 'Customers due for renewal'],
  ].filter(x => x[1] > 0);

  const tasksDone = n(d.tasksDone), tasksLate = Math.min(n(d.overdueTasks), n(d.tasksOpen));
  const tasksOpen = n(d.tasksOpen) - tasksLate; // backend ka tasksOpen overdue ko bhi ginta hai, isliye alag kiya
  const tasksAll = tasksDone + tasksOpen + tasksLate;
  const products = [...(d.byProduct || [])].sort((a, b) => (n(b.customers) + n(b.leads)) - (n(a.customers) + n(a.leads)));
  const maxProd = Math.max(1, ...products.map(p => n(p.customers) + n(p.leads)));
  const shownProducts = allProducts ? products : products.slice(0, PRODUCTS_SHOWN);
  const cpl = n(d.adLeads) ? Math.round(n(d.adSpend) / n(d.adLeads)) : 0;
  const attPct = team.length ? Math.round((present.length / team.length) * 100) : 0;

  // [label, value, sub, subWarn?, icon, link]
  const kpis = [
    ['Customers', n(d.customers), n(d.renewals) ? `${n(d.renewals)} renewal${n(d.renewals) > 1 ? 's' : ''} in 30 days` : 'Active customers', false, 'users', 'customers'],
    ['Open leads', n(d.openLeads), n(d.followups) ? `${n(d.followups)} follow-up${n(d.followups) > 1 ? 's' : ''} due` : 'Nothing waiting', false, 'columns', 'pipeline'],
    ['Pipeline value', inr(d.pipeline), 'Value of open leads', false, 'chart', 'pipeline'],
    ['Pending payments', inr(d.pending), n(d.overduePayments) ? `${inr(d.overduePayments)} overdue` : 'Nothing overdue', n(d.overduePayments) > 0, 'wallet', 'payments'],
    ['Collected this month', inr(d.collectedMonth), `${inr(d.collected)} in total`, false, 'rupee', 'payment-history'],
    ['Attendance', `${n(d.presentToday)} / ${n(d.activeEmployees)}`, `${absent.length} not checked in`, false, 'check', 'attendance'],
  ];

  return (
    <>
      <PageHead title={`${greeting()}${first ? ', ' + first : ''}`}
        desc={`${new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}. ${attn.length ? 'Here is what needs your attention today.' : 'Everything looks good today.'}`}>
        <div className="row-gap">
          <Link className="btn" to="/admin/quotations/new"><Icon name="file" />New quotation</Link>
          <Link className="btn primary" to="/admin/customers"><Icon name="plus" />Add lead</Link>
        </div>
      </PageHead>

      <div className="ad-kpis">
        {kpis.map(([label, value, sub, warn, icon, to]) => (
          <Link className="ad-kpi" to={'/admin/' + to} key={label}>
            <div className="ad-kpi-top"><span>{label}</span><i className="ad-kpi-ico"><Icon name={icon} /></i></div>
            <b>{value}</b>
            <small className={warn ? 'warn' : ''}>{sub}</small>
          </Link>))}
      </div>

      <div className="ad-grid">
        <div className="ad-col">
          <Safe label="Needs your attention"><section className="ad-card" aria-label="Needs your attention">
            <div className="ad-head"><h3>Needs your attention</h3>{attn.length > 0 && <span className="ad-count red">{attn.length}</span>}</div>
            {attn.length === 0 ? (
              <div className="ad-clear"><i className="ad-attn-ico"><Icon name="check" /></i><div><b>All clear</b><small>No follow-ups, overdue payments or late tasks right now.</small></div></div>
            ) : (
              <div>{attn.map(([label, v, to, icon, tone, sub, money]) => (
                <Link className={'ad-attn ' + tone} to={'/admin/' + to} key={label}>
                  <i className="ad-attn-ico"><Icon name={icon} /></i>
                  <div className="ad-attn-txt"><b>{label}</b><small>{sub}</small></div>
                  <span className="ad-attn-val">{money ? inr(v) : v}</span>
                  <Icon name="arrow" />
                </Link>))}</div>)}
          </section></Safe>

          <Safe label="Attendance today"><section className="ad-card" aria-label="Attendance today">
            <div className="ad-head"><h3>Attendance today</h3><span className="ad-count">{present.length}/{team.length}</span><Link className="ad-link" to="/admin/attendance">Open attendance<Icon name="arrow" /></Link></div>
            <div className="ad-body">
              {team.length === 0 ? <p className="muted">No active employees yet.</p> : (
                <>
                  <div className="ad-prog"><div className="bar"><i style={{ width: attPct + '%' }} /></div><span><b>{present.length}</b> present · <b>{absent.length}</b> not checked in</span></div>
                  <div className="ad-team">
                    {present.map(m => (
                      <div className="ad-person" key={m.id}>
                        <span className="av sm">{String(m.name || '?')[0].toUpperCase()}</span>
                        <div className="ad-person-main"><b>{m.name}</b><small>{m.role || 'Employee'}</small></div>
                        <div className="ad-person-st"><b>In {fmtTime(m.check_in)}</b>{m.check_out ? `Out ${fmtTime(m.check_out)}` : 'Working'}</div>
                      </div>))}
                    {absent.map(m => (
                      <div className="ad-person off" key={m.id}>
                        <span className="av sm">{String(m.name || '?')[0].toUpperCase()}</span>
                        <div className="ad-person-main"><b>{m.name}</b><small>{m.role || 'Employee'}</small></div>
                        <span className="pill gray">Absent</span>
                      </div>))}
                  </div>
                </>)}
            </div>
          </section></Safe>

          <Safe label="Products"><section className="ad-card" aria-label="Products">
            <div className="ad-head"><h3>Products</h3>{products.length > 0 && <span className="ad-count">{products.length}</span>}<Link className="ad-link" to="/admin/products">Manage<Icon name="arrow" /></Link></div>
            {products.length === 0 ? <p className="ad-empty">Add products to see them here.</p> : (
              <>
                {shownProducts.map(p => {
                  const total = n(p.customers) + n(p.leads);
                  return (
                    <div className={'ad-prod' + (total ? '' : ' zero')} key={p.name}>
                      <div className="ad-prod-top"><b>{p.name}</b><small>{n(p.customers)} customers · {n(p.leads)} leads</small></div>
                      <div className="hbar"><i style={{ width: pct(total, maxProd) }} /></div>
                    </div>);
                })}
                {products.length > PRODUCTS_SHOWN && (
                  <div className="ad-more"><button className="btn sm" onClick={() => setAllProducts(v => !v)}>{allProducts ? 'Show less' : `Show all ${products.length} products`}</button></div>)}
              </>)}
          </section></Safe>
        </div>

        <div className="ad-col">
          <Safe label="Money"><section className="ad-card" aria-label="Money">
            <div className="ad-head"><h3>Money</h3><Link className="ad-link" to="/admin/payments">Payments<Icon name="arrow" /></Link></div>
            <div className="ad-big"><small>Collected this month</small><b>{inr(d.collectedMonth)}</b></div>
            <div className="ad-rows">
              <div className="ad-row"><span>Total collected</span><b>{inr(d.collected)}</b></div>
              <div className="ad-row"><span>Pending</span><b>{inr(d.pending)}</b></div>
              <div className="ad-row"><span>Overdue</span><b className={n(d.overduePayments) ? 'late' : ''}>{inr(d.overduePayments)}</b></div>
            </div>
          </section></Safe>

          <Safe label="Tasks"><section className="ad-card" aria-label="Tasks">
            <div className="ad-head"><h3>Tasks</h3><Link className="ad-link" to="/admin/tasks">See all<Icon name="arrow" /></Link></div>
            <div className="ad-stats">
              <div className="ad-stat"><b>{tasksDone}</b><small>Completed</small></div>
              <div className="ad-stat"><b>{tasksOpen}</b><small>Open</small></div>
              <div className={'ad-stat' + (tasksLate ? ' red' : '')}><b>{tasksLate}</b><small>Overdue</small></div>
            </div>
            {tasksAll > 0 && (
              <>
                <div className="ad-seg" role="img" aria-label={`${tasksDone} completed, ${tasksOpen} open, ${tasksLate} overdue`}>
                  <i className="done" style={{ width: pct(tasksDone, tasksAll) }} /><i className="open" style={{ width: pct(tasksOpen, tasksAll) }} /><i className="late" style={{ width: pct(tasksLate, tasksAll) }} />
                </div>
                <div className="ad-legend"><span><s style={{ background: 'var(--green)' }} />Completed</span><span><s style={{ background: '#4a8fe0' }} />Open</span><span><s style={{ background: 'var(--red)' }} />Overdue</span></div>
              </>)}
            {tasksAll === 0 && <p className="ad-empty">No tasks yet.</p>}
          </section></Safe>

          <Safe label="Ads"><section className="ad-card" aria-label="Ads">
            <div className="ad-head"><h3>Ads</h3><span className="muted" style={{ fontSize: 12.5 }}>Last 30 days</span></div>
            <div className="ad-stats" style={{ paddingBottom: 18 }}>
              <div className="ad-stat"><b>{inr(d.adSpend)}</b><small>Spend</small></div>
              <div className="ad-stat"><b>{n(d.adLeads)}</b><small>Leads</small></div>
              <div className="ad-stat"><b>{n(d.adLeads) ? inr(cpl) : '—'}</b><small>Cost per lead</small></div>
            </div>
          </section></Safe>
        </div>
      </div>
    </>
  );
}