import { Component, useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api';
import { stageInfo, termsOf } from '../../industry';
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
    return <section className="dsh-card"><div className="dsh-head"><h3>{this.props.label}</h3></div><p className="dsh-empty">This section could not be shown. Please refresh the page.</p></section>;
  }
}
const pct = (v, max) => Math.min(100, (v / Math.max(1, max)) * 100) + '%';


const n = v => Number(v) || 0;
const PAL = ['#2557d6', '#17a673', '#f0a020', '#8b5cf6', '#e0533d', '#14b8c4', '#94a3b8'];
// Stage ka rang position se: 1st gray, 2nd blue, 3rd purple, 4th amber, jeet green, haar red
const STAGE_COLORS = ['#94a3b8', '#4a8fe0', '#8b5cf6', '#f0a020', '#17a673', '#e0533d'];
const TEMP_COL = { Hot: '#e0533d', Warm: '#f0a020', Cold: '#4a8fe0' };
const QUOTE_COL = { Draft: '#94a3b8', Sent: '#4a8fe0', Accepted: '#17a673', Rejected: '#e0533d', Expired: '#f0a020' };

// 1200 -> 1.2k, 150000 -> 1.5L, 20000000 -> 2Cr
const short = v => {
  const a = Math.abs(v), f = (x, s) => String(Number(x.toFixed(1))) + s;
  return a >= 1e7 ? f(v / 1e7, 'Cr') : a >= 1e5 ? f(v / 1e5, 'L') : a >= 1e3 ? f(v / 1e3, 'k') : String(Math.round(v * 10) / 10);
};
const sInr = v => '₹' + short(v);
const niceStep = (x, int) => {
  if (!(x > 0)) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(x))), f = x / p;
  const s = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
  return int ? Math.max(1, s) : s;
};
const pad2 = v => String(v).padStart(2, '0');
const lastMonths = () => Array.from({ length: 6 }, (_, i) => {
  const t = new Date(); t.setDate(1); t.setMonth(t.getMonth() - (5 - i));
  return { key: `${t.getFullYear()}-${pad2(t.getMonth() + 1)}`, label: t.toLocaleString('en-IN', { month: 'short' }) };
});
const lastDays = () => Array.from({ length: 7 }, (_, i) => {
  const t = new Date(); t.setDate(t.getDate() - (6 - i));
  return { key: `${t.getFullYear()}-${pad2(t.getMonth() + 1)}-${pad2(t.getDate())}`, label: t.toLocaleString('en-IN', { weekday: 'short' }) };
});

const CSS = `
.dc-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;margin-bottom:22px}
.dc-grid .wide{grid-column:span 2}
.dc-sub{margin-left:auto;font-size:12.5px;color:var(--muted);white-space:nowrap}
.dc-body{box-sizing:border-box;height:244px;padding:0 18px 18px;display:flex;flex-direction:column;justify-content:center;overflow-x:hidden;overflow-y:auto}
.dc-plot{width:100%;height:210px;flex:none}
.dc-plot svg{display:block}
.dc-empty{margin:auto;padding:0;color:var(--muted);text-align:center}
.dc-donut{display:flex;align-items:center;justify-content:center;gap:20px;flex-wrap:wrap}
.dc-donut svg{width:128px;height:128px;flex:none}
.dc-leg{list-style:none;margin:0;padding:0;flex:1;min-width:150px;max-width:260px;display:grid;gap:9px}
.dc-leg li{display:flex;align-items:center;gap:8px;font-size:13px}
.dc-leg s{width:10px;height:10px;border-radius:3px;flex:none}
.dc-leg span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dc-leg b{font-weight:800}
.dc-leg em{font-style:normal;color:var(--muted);font-size:12px;width:36px;text-align:right}
.dc-hb{display:grid;gap:14px;width:100%}
.dc-hb-top{display:flex;justify-content:space-between;align-items:baseline;gap:10px;font-size:13px}
.dc-hb-top b{font-weight:700;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dc-hb-top span{color:var(--muted);font-size:12.5px;white-space:nowrap}
.dc-hb-bar{margin-top:6px;height:9px;border-radius:99px;background:#eef1f6;overflow:hidden}
.dc-hb-bar i{display:block;height:100%;border-radius:99px;min-width:3px}
@media(max-width:1100px){.dc-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:640px){.dc-grid{grid-template-columns:minmax(0,1fr);gap:14px;margin-bottom:16px}.dc-grid .wide{grid-column:auto}.dc-body{padding:0 14px 16px}}
`;

const Empty = () => <p className="dsh-empty dc-empty">No data yet.</p>;

// Chart card (andar koi dikkat aaye to sirf wahi card "could not be shown" dikhata hai)
function ChartCard({ title, sub, wide, to, children }) {
  return (
    <Safe label={title}>
      <section className={'dsh-card' + (wide ? ' wide' : '')} aria-label={title}>
        <div className="dsh-head"><h3>{title}</h3>{sub && <span className="dc-sub">{sub}</span>}
          {to && <Link className="dsh-link" style={sub ? { marginLeft: 10 } : undefined} to={to}>Open<Icon name="arrow" /></Link>}</div>
        <div className="dc-body">{children}</div>
      </section>
    </Safe>
  );
}

// Donut / pie: data = [{ label, value, color }]
function Donut({ data, fmt = String, centerFmt, centerLabel = 'Total' }) {
  const items = data.filter(x => n(x.value) > 0);
  const total = items.reduce((s, x) => s + n(x.value), 0);
  if (!total) return <Empty />;
  let acc = 0;
  return (
    <div className="dc-donut">
      <svg viewBox="0 0 42 42" role="img" aria-label={items.map(x => `${x.label} ${fmt(n(x.value))}`).join(', ')}>
        <circle cx="21" cy="21" r="15.9155" fill="none" stroke="#eef1f6" strokeWidth="6" />
        {items.map(x => {
          const p = (n(x.value) / total) * 100;
          const c = (
            <circle key={x.label} cx="21" cy="21" r="15.9155" fill="none" stroke={x.color} strokeWidth="6"
              strokeDasharray={`${p} ${100 - p}`} strokeDashoffset={25 - acc}><title>{`${x.label}: ${fmt(n(x.value))}`}</title></circle>);
          acc += p;
          return c;
        })}
        <text x="21" y="21.6" textAnchor="middle" fontSize="5.6" fontWeight="800" fill="#16213a">{(centerFmt || fmt)(total)}</text>
        <text x="21" y="26.6" textAnchor="middle" fontSize="2.9" fill="#64708a">{centerLabel}</text>
      </svg>
      <ul className="dc-leg">
        {items.map(x => (
          <li key={x.label}><s style={{ background: x.color }} /><span title={x.label}>{x.label}</span><b>{fmt(n(x.value))}</b><em>{Math.round((n(x.value) / total) * 100)}%</em></li>))}
      </ul>
    </div>
  );
}

// Chart ko card ki asli width par banate hain (viewBox se khinchte nahi), isliye text / dots hamesha normal size ke rehte hain
function useWidth() {
  const ref = useRef(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const set = () => setW(Math.floor(el.clientWidth));
    set();
    if (typeof ResizeObserver === 'undefined') { window.addEventListener('resize', set); return () => window.removeEventListener('resize', set); }
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}
function Plot({ empty, render }) {
  const [ref, w] = useWidth();
  return <div className="dc-plot" ref={ref}>{empty ? <Empty /> : w > 0 ? render(w, 210) : null}</div>;
}

const PAD = { L: 40, R: 6, T: 22, B: 26 };
function Axis({ W, h, step, fmt }) {
  const ih = h - PAD.T - PAD.B;
  return [0, 1, 2, 3, 4].map(i => {
    const y = PAD.T + ih - (i / 4) * ih;
    return (
      <g key={i}>
        <line x1={PAD.L} x2={W - PAD.R} y1={y} y2={y} stroke="#e8ecf3" strokeWidth="1" />
        <text x={PAD.L - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#7a8599">{fmt(i * step)}</text>
      </g>);
  });
}
const scale = (vals, floor, int) => {
  const step = niceStep(Math.max(floor || 0, ...vals) / 4, int);
  return { step, top: step * 4 };
};

// Vertical bar chart: data = [{ label, value, color? }]
function Bars({ data, fmt = short, color = PAL[0], int = false, floor = 0, tip }) {
  const vals = data.map(x => n(x.value));
  const { step, top } = scale(vals, floor, int);
  return (
    <Plot empty={!vals.some(v => v > 0)} render={(W, h) => {
      const iw = W - PAD.L - PAD.R, ih = h - PAD.T - PAD.B, bw = iw / data.length;
      const bar = Math.min(44, bw * 0.55), maxCh = Math.max(3, Math.floor(bw / 7));
      return (
        <svg width={W} height={h} role="img" aria-label={data.map(x => `${x.label} ${fmt(n(x.value))}`).join(', ')}>
          <Axis W={W} h={h} step={step} fmt={fmt} />
          {data.map((x, i) => {
            const v = n(x.value), bh = v > 0 ? Math.max(3, (v / top) * ih) : 0, cx = PAD.L + (i + 0.5) * bw, y = PAD.T + ih - bh;
            const label = String(x.label).length > maxCh ? String(x.label).slice(0, maxCh - 1) + '…' : x.label;
            return (
              <g key={x.label}>
                <rect x={cx - bar / 2} y={y} width={bar} height={bh} rx="4" fill={x.color || color}><title>{`${x.label}: ${tip ? tip(v) : fmt(v)}`}</title></rect>
                {v > 0 && <text x={cx} y={y - 6} textAnchor="middle" fontSize="11" fontWeight="700" fill="#16213a">{fmt(v)}</text>}
                <text x={cx} y={h - 8} textAnchor="middle" fontSize="11" fill="#7a8599">{label}</text>
              </g>);
          })}
        </svg>);
    }} />
  );
}

// Line + area chart
function Line({ data, fmt = short, color = PAL[0], int = false }) {
  const vals = data.map(x => n(x.value));
  const { step, top } = scale(vals, 0, int);
  return (
    <Plot empty={!vals.some(v => v > 0)} render={(W, h) => {
      const iw = W - PAD.L - PAD.R, ih = h - PAD.T - PAD.B, bw = iw / data.length, base = PAD.T + ih;
      const pts = data.map((x, i) => [PAD.L + (i + 0.5) * bw, base - (n(x.value) / top) * ih]);
      const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
      const area = `${line} L${pts[pts.length - 1][0].toFixed(1)} ${base} L${pts[0][0].toFixed(1)} ${base} Z`;
      return (
        <svg width={W} height={h} role="img" aria-label={data.map(x => `${x.label} ${fmt(n(x.value))}`).join(', ')}>
          <Axis W={W} h={h} step={step} fmt={fmt} />
          <path d={area} fill={color} opacity="0.12" />
          <path d={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
          {data.map((x, i) => (
            <g key={x.label}>
              <circle cx={pts[i][0]} cy={pts[i][1]} r="4" fill="#fff" stroke={color} strokeWidth="2"><title>{`${x.label}: ${fmt(n(x.value))}`}</title></circle>
              {n(x.value) > 0 && <text x={pts[i][0]} y={pts[i][1] - 10} textAnchor="middle" fontSize="11" fontWeight="700" fill="#16213a">{fmt(n(x.value))}</text>}
              <text x={pts[i][0]} y={h - 8} textAnchor="middle" fontSize="11" fill="#7a8599">{x.label}</text>
            </g>))}
        </svg>);
    }} />
  );
}

// Horizontal bars: data = [{ label, value, note?, color? }]
function HBars({ data, fmt = String, color = PAL[0] }) {
  const max = Math.max(1, ...data.map(x => n(x.value)));
  if (!data.some(x => n(x.value) > 0)) return <Empty />;
  return (
    <div className="dc-hb">
      {data.map(x => (
        <div key={x.label}>
          <div className="dc-hb-top"><b title={x.label}>{x.label}</b><span>{fmt(n(x.value))}{x.note ? ` · ${x.note}` : ''}</span></div>
          <div className="dc-hb-bar"><i style={{ width: (n(x.value) / max) * 100 + '%', background: x.color || color }} /></div>
        </div>))}
    </div>
  );
}
const byName = (list, key) => Object.fromEntries((list || []).map(r => [r.name, n(r[key])]));

// Admin ka Dashboard (backend: GET /api/dashboard sirf admin ke liye hai)
export default function Dashboard() {
  const ui = useUI();
  const { user, crm } = useAuth();
  const st = stageInfo(crm), STAGES = st.all;
  const STAGE_COL = Object.fromEntries(STAGES.map((s, i) => [s, STAGE_COLORS[i]]));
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
        <div className="dsh-kpis">{[1, 2, 3, 4, 5, 6].map(i => <div className="sk" style={{ height: 112, borderRadius: 16 }} key={i} />)}</div>
        <div className="dsh-grid"><div className="sk" style={{ height: 320, borderRadius: 16 }} /><div className="sk" style={{ height: 320, borderRadius: 16 }} /></div>
      </div>
    );
  }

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


  // ---------- Chart data ----------
  const stageMap = byName(d.leadStages, 'c');
  const stageData = [...STAGES, ...Object.keys(stageMap).filter(k => !STAGES.includes(k))].map(s => ({ label: s, value: stageMap[s] || 0, color: STAGE_COL[s] || PAL[6] }));
  const sourceData = (d.leadSources || []).map((r, i) => ({ label: r.name, value: n(r.c), color: PAL[i % PAL.length] }));
  const tempData = (d.leadTemps || []).map((r, i) => ({ label: r.name, value: n(r.c), color: TEMP_COL[r.name] || PAL[(i + 3) % PAL.length] }));
  const collectMap = byName(d.collectMonths, 'v'), leadMonthMap = byName((d.leadMonths || []).map(r => ({ name: r.m, v: r.v })), 'v');
  const monthList = lastMonths();
  const collectData = monthList.map(m => ({ label: m.label, value: collectMap[m.key] || 0 }));
  const newLeadData = monthList.map(m => ({ label: m.label, value: leadMonthMap[m.key] || 0 }));
  const quoteData = (d.quoteStatus || []).map((r, i) => ({ label: r.name, value: n(r.c), color: QUOTE_COL[r.name] || PAL[i % PAL.length] }));
  const attMap = Object.fromEntries((d.attendDays || []).map(r => [String(r.d).slice(0, 10), n(r.c)]));
  const attData = lastDays().map(x => ({ label: x.label, value: attMap[x.key] || 0 }));
  const pipeMap = byName(d.pipeStages, 'v');
  const pipeData = STAGES.filter(s => !st.closed.includes(s)).map(s => ({ label: s, value: pipeMap[s] || 0, color: STAGE_COL[s] }));
  const adData = (d.adChannels || []).map((r, i) => ({ label: r.name, value: n(r.spend), note: `${n(r.leads)} leads`, color: PAL[i % PAL.length] }));
  const payData = [
    { label: 'Collected', value: n(d.collected), color: '#17a673' },
    { label: 'Pending', value: Math.max(0, n(d.pending) - n(d.overduePayments)), color: '#f0a020' },
    { label: 'Overdue', value: n(d.overduePayments), color: '#e0533d' },
  ];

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

      <div className="dsh-kpis">
        {kpis.map(([label, value, sub, warn, icon, to]) => (
          <Link className="dsh-kpi" to={'/admin/' + to} key={label}>
            <div className="dsh-kpi-top"><span>{label}</span><i className="dsh-kpi-ico"><Icon name={icon} /></i></div>
            <b>{value}</b>
            <small className={warn ? 'warn' : ''}>{sub}</small>
          </Link>))}
      </div>


      <style>{CSS}</style>
      <div className="dc-grid">
        <ChartCard title="Leads by stage" sub={`${stageData.reduce((s, x) => s + x.value, 0)} total`} to="/admin/pipeline"><Bars data={stageData} int /></ChartCard>
        <ChartCard title="Lead sources" sub="All leads" to="/admin/customers"><Donut data={sourceData} centerLabel="Leads" /></ChartCard>
        <ChartCard title="Lead temperature" sub="Open leads" to="/admin/customers"><Donut data={tempData} centerLabel="Open leads" /></ChartCard>
        <ChartCard title="Money collected" sub="Last 6 months" wide to="/admin/payment-history"><Bars data={collectData} fmt={sInr} tip={inr} color="#17a673" /></ChartCard>
        <ChartCard title="Payments overview" to="/admin/payments"><Donut data={payData} fmt={inr} centerFmt={sInr} centerLabel="Total" /></ChartCard>
        <ChartCard title="New leads" sub="Last 6 months" wide to="/admin/customers"><Line data={newLeadData} int /></ChartCard>
        <ChartCard title={termsOf(crm).quotes} sub="By status" to="/admin/quotations"><Donut data={quoteData} centerLabel={termsOf(crm).quotes} /></ChartCard>
        <ChartCard title="Attendance" sub="Last 7 days" to="/admin/attendance"><Bars data={attData} int floor={n(d.activeEmployees)} color="#4a8fe0" /></ChartCard>
        <ChartCard title="Pipeline value" sub="Open leads by stage" to="/admin/pipeline"><HBars data={pipeData} fmt={inr} /></ChartCard>
        <ChartCard title="Ad spend by channel" sub="Last 90 days" to="/admin/campaigns"><HBars data={adData} fmt={inr} /></ChartCard>
      </div>

      <div className="dsh-grid">
        <div className="dsh-col">
          <Safe label="Needs your attention"><section className="dsh-card" aria-label="Needs your attention">
            <div className="dsh-head"><h3>Needs your attention</h3>{attn.length > 0 && <span className="dsh-count red">{attn.length}</span>}</div>
            {attn.length === 0 ? (
              <div className="dsh-clear"><i className="dsh-attn-ico"><Icon name="check" /></i><div><b>All clear</b><small>No follow-ups, overdue payments or late tasks right now.</small></div></div>
            ) : (
              <div>{attn.map(([label, v, to, icon, tone, sub, money]) => (
                <Link className={'dsh-attn ' + tone} to={'/admin/' + to} key={label}>
                  <i className="dsh-attn-ico"><Icon name={icon} /></i>
                  <div className="dsh-attn-txt"><b>{label}</b><small>{sub}</small></div>
                  <span className="dsh-attn-val">{money ? inr(v) : v}</span>
                  <Icon name="arrow" />
                </Link>))}</div>)}
          </section></Safe>

          <Safe label="Attendance today"><section className="dsh-card" aria-label="Attendance today">
            <div className="dsh-head"><h3>Attendance today</h3><span className="dsh-count">{present.length}/{team.length}</span><Link className="dsh-link" to="/admin/attendance">Open attendance<Icon name="arrow" /></Link></div>
            <div className="dsh-body">
              {team.length === 0 ? <p className="muted">No active employees yet.</p> : (
                <>
                  <div className="dsh-prog"><div className="bar"><i style={{ width: attPct + '%' }} /></div><span><b>{present.length}</b> present · <b>{absent.length}</b> not checked in</span></div>
                  <div className="dsh-team">
                    {present.map(m => (
                      <div className="dsh-person" key={m.id}>
                        <span className="av sm">{String(m.name || '?')[0].toUpperCase()}</span>
                        <div className="dsh-person-main"><b>{m.name}</b><small>{m.role || 'Employee'}</small></div>
                        <div className="dsh-person-st"><b>In {fmtTime(m.check_in)}</b>{m.check_out ? `Out ${fmtTime(m.check_out)}` : 'Working'}</div>
                      </div>))}
                    {absent.map(m => (
                      <div className="dsh-person off" key={m.id}>
                        <span className="av sm">{String(m.name || '?')[0].toUpperCase()}</span>
                        <div className="dsh-person-main"><b>{m.name}</b><small>{m.role || 'Employee'}</small></div>
                        <span className="pill gray">Absent</span>
                      </div>))}
                  </div>
                </>)}
            </div>
          </section></Safe>

          <Safe label={crm.terms.items}><section className="dsh-card" aria-label={crm.terms.items}>
            <div className="dsh-head"><h3>{crm.terms.items}</h3>{products.length > 0 && <span className="dsh-count">{products.length}</span>}<Link className="dsh-link" to="/admin/products">Manage<Icon name="arrow" /></Link></div>
            {products.length === 0 ? <p className="dsh-empty">{`Add ${crm.terms.items.toLowerCase()} to see them here.`}</p> : (
              <>
                {shownProducts.map(p => {
                  const total = n(p.customers) + n(p.leads);
                  return (
                    <div className={'dsh-prod' + (total ? '' : ' zero')} key={p.name}>
                      <div className="dsh-prod-top"><b>{p.name}</b><small>{n(p.customers)} customers · {n(p.leads)} leads</small></div>
                      <div className="hbar"><i style={{ width: pct(total, maxProd) }} /></div>
                    </div>);
                })}
                {products.length > PRODUCTS_SHOWN && (
                  <div className="dsh-more"><button className="btn sm" onClick={() => setAllProducts(v => !v)}>{allProducts ? 'Show less' : `Show all ${products.length} products`}</button></div>)}
              </>)}
          </section></Safe>
        </div>

        <div className="dsh-col">
          <Safe label="Money"><section className="dsh-card" aria-label="Money">
            <div className="dsh-head"><h3>Money</h3><Link className="dsh-link" to="/admin/payments">Payments<Icon name="arrow" /></Link></div>
            <div className="dsh-big"><small>Collected this month</small><b>{inr(d.collectedMonth)}</b></div>
            <div className="dsh-rows">
              <div className="dsh-row"><span>Total collected</span><b>{inr(d.collected)}</b></div>
              <div className="dsh-row"><span>Pending</span><b>{inr(d.pending)}</b></div>
              <div className="dsh-row"><span>Overdue</span><b className={n(d.overduePayments) ? 'late' : ''}>{inr(d.overduePayments)}</b></div>
            </div>
          </section></Safe>

          <Safe label="Tasks"><section className="dsh-card" aria-label="Tasks">
            <div className="dsh-head"><h3>Tasks</h3><Link className="dsh-link" to="/admin/tasks">See all<Icon name="arrow" /></Link></div>
            <div className="dsh-stats">
              <div className="dsh-stat"><b>{tasksDone}</b><small>Completed</small></div>
              <div className="dsh-stat"><b>{tasksOpen}</b><small>Open</small></div>
              <div className={'dsh-stat' + (tasksLate ? ' red' : '')}><b>{tasksLate}</b><small>Overdue</small></div>
            </div>
            {tasksAll > 0 && (
              <>
                <div className="dsh-seg" role="img" aria-label={`${tasksDone} completed, ${tasksOpen} open, ${tasksLate} overdue`}>
                  <i className="done" style={{ width: pct(tasksDone, tasksAll) }} /><i className="open" style={{ width: pct(tasksOpen, tasksAll) }} /><i className="late" style={{ width: pct(tasksLate, tasksAll) }} />
                </div>
                <div className="dsh-legend"><span><s style={{ background: 'var(--green)' }} />Completed</span><span><s style={{ background: '#4a8fe0' }} />Open</span><span><s style={{ background: 'var(--red)' }} />Overdue</span></div>
              </>)}
            {tasksAll === 0 && <p className="dsh-empty">No tasks yet.</p>}
          </section></Safe>

          <Safe label="Ads"><section className="dsh-card" aria-label="Ads">
            <div className="dsh-head"><h3>Ads</h3><span className="muted" style={{ fontSize: 12.5 }}>Last 30 days</span></div>
            <div className="dsh-stats" style={{ paddingBottom: 18 }}>
              <div className="dsh-stat"><b>{inr(d.adSpend)}</b><small>Spend</small></div>
              <div className="dsh-stat"><b>{n(d.adLeads)}</b><small>Leads</small></div>
              <div className="dsh-stat"><b>{n(d.adLeads) ? inr(cpl) : '—'}</b><small>Cost per lead</small></div>
            </div>
          </section></Safe>
        </div>
      </div>
    </>
  );
}