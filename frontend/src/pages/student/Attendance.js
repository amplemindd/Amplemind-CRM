import Mark from './Mark';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function Attendance({ att, loadAtt, cur, month, shift, err }) {
  if (!att) return <p className="stp-empty">{err || 'Loading…'}</p>;
  const pct = att.classDays ? Math.round(att.dates.length * 100 / att.classDays) : 0, all = att.overall.classDays ? Math.round(att.overall.days * 100 / att.overall.classDays) : 0;
  const first = (new Date(cur[0], cur[1], 1).getDay() + 6) % 7, count = new Date(cur[0], cur[1] + 1, 0).getDate();
  const nice = new Date(cur[0], cur[1], 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const R = 52, C = 2 * Math.PI * R, list = [...att.dates].sort().reverse();
  return (
    <>
      <h1 className="stp-title">Attendance</h1>
      <p className="stp-lead">Mark your attendance every class and keep above 75%.</p>
      <div className="stp-cols wideL">
        <div className="stp-colA">
          <section className="stp-card stp-o3">
            <div className="stp-nav"><button onClick={() => shift(-1)} aria-label="Previous month">‹</button><b>{nice}</b><button onClick={() => shift(1)} aria-label="Next month">›</button></div>
            <div className="stp-cal">{DAYS.map(x => <i key={x}>{x}</i>)}{Array.from({ length: first }, (_, i) => <span className="e" key={'e' + i} />)}
              {Array.from({ length: count }, (_, i) => { const k = `${month}-${String(i + 1).padStart(2, '0')}`; return <span key={k} className={(att.dates.includes(k) ? 'p ' : '') + (k === att.today ? 't' : '')}>{i + 1}</span>; })}</div>
            <div className="stp-legend"><span><i className="p" />Present</span><span><i />Not marked</span><span><i className="t" />Today</span></div>
          </section>
        </div>
        <div className="stp-colB">
          <section className="stp-card stp-ring stp-o1">
            <svg viewBox="0 0 120 120" width="132" height="132" role="img" aria-label={`${pct}% attendance this month`}><circle cx="60" cy="60" r={R} fill="none" stroke="#e4ebe6" strokeWidth="11" />
              <circle cx="60" cy="60" r={R} fill="none" stroke={pct >= 75 ? '#2f7d36' : '#d98a00'} strokeWidth="11" strokeLinecap="round" strokeDasharray={`${C * pct / 100} ${C}`} transform="rotate(-90 60 60)" /><text x="60" y="66" textAnchor="middle" fontSize="24" fontWeight="800" fill="#10241d">{pct}%</text></svg>
            <div><b>{att.dates.length} of {att.classDays} days</b><small>present in {nice}</small><span className={'stp-pill ' + (pct >= 75 ? 'ok' : 'warn')}>{pct >= 75 ? 'On track (75% needed)' : 'Below 75%'}</span><small>Overall: {att.overall.days} of {att.overall.classDays} days ({all}%)</small></div>
          </section>
          <section className="stp-card stp-o2"><h2>Mark today</h2><Mark d={att} reload={loadAtt} /></section>
          <section className="stp-card stp-o4"><h2>Days present in {nice}</h2>
            {list.map(k => <div className="stp-line" key={k}><span>{new Date(k + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}</span><span className="stp-pill ok">Present</span></div>)}
            {!list.length && <p className="stp-empty">No attendance marked this month.</p>}</section>
        </div>
      </div>
    </>);
}
