import { Link } from 'react-router-dom';
import Icon from '../../components/Icon';
import './support.css';

export const Hero = ({ title, sub }) => (
  <header className="sd-hero">
    <div><h1>{title}</h1><p>{sub}</p></div>
    <time>{new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</time>
  </header>
);

export const Stat = ({ to, label, value, icon, i }) => (
  <Link to={to} className={`sd-stat t${i % 5}`}><span className="sd-ico"><Icon name={icon} /></span><span><small>{label}</small><b>{value}</b></span></Link>
);

export const Panel = ({ title, to, wide, children }) => (
  <section className={`sd-panel${wide ? ' wide' : ''}`}>
    <div className="sd-head"><h2>{title}</h2>{to && <Link to={to}>View all</Link>}</div>
    {children}
  </section>
);

export const Row = ({ main, sub, tag, tone = '' }) => (
  <div className="sd-row"><span><b>{main}</b>{sub && <small>{sub}</small>}</span>{tag && <em className={tone}>{tag}</em>}</div>
);

// Khade bar: rows = [[label, value1, value2?]]
export const Columns = ({ rows, legend }) => {
  const max = Math.max(1, ...rows.flatMap(r => r.slice(1)));
  return (
    <>
      {legend && <div className="sd-legend">{legend.map(l => <span key={l}>{l}</span>)}</div>}
      <div className="sd-cols">
        {rows.map(([l, ...v]) => (
          <div key={l} title={`${l}: ${v.join(' / ')}`}>
            <div>{v.map((n, i) => <i key={i} style={{ height: `${(Math.max(0, n) / max) * 100}%` }} />)}</div>
            <small>{l}</small>
          </div>
        ))}
      </div>
    </>
  );
};

const COLORS = ['#1e6fd9', '#0f8a4b', '#e59a0b', '#7b4fd6', '#e0528c'];
export const Donut = ({ rows, center, label }) => {
  const total = rows.reduce((s, r) => s + r[1], 0);
  let at = 0;
  const parts = rows.map(([, n], i) => { const from = at; at += total ? (n / total) * 100 : 0; return `${COLORS[i]} ${from}% ${at}%`; });
  return (
    <div className="sd-donut">
      <div style={{ background: total ? `conic-gradient(${parts.join(',')})` : '#e3e7ee' }}><span><b>{center}</b><small>{label}</small></span></div>
      <ul>{rows.map(([l, n], i) => <li key={l}><i style={{ background: COLORS[i] }} />{l}<b>{n}</b></li>)}</ul>
    </div>
  );
};
