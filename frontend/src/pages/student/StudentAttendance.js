import { useState } from 'react';
import { pctOf, Bar, Loading, useData } from './shared';
import MarkCard from './MarkCard';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const ym = (y, m) => `${y}-${String(m + 1).padStart(2, '0')}`;

export default function StudentAttendance() {
  const [cur, setCur] = useState(() => { const n = new Date(); return [n.getFullYear(), n.getMonth()]; });
  const month = ym(cur[0], cur[1]);
  const [d, err, load] = useData('student?month=' + month);
  if (!d) return <Loading err={err} retry={load} />;
  const shift = n => setCur(([y, m]) => { const t = new Date(y, m + n, 1); return [t.getFullYear(), t.getMonth()]; });
  const first = (new Date(cur[0], cur[1], 1).getDay() + 6) % 7, count = new Date(cur[0], cur[1] + 1, 0).getDate();
  const nice = new Date(cur[0], cur[1], 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const isNow = month === d.today.slice(0, 7), present = d.dates.length, absent = d.classDates.filter(x => !d.dates.includes(x) && x <= d.today).length;
  const pct = pctOf(present, d.classDays), allPct = pctOf(d.totalPresent, d.totalDays);
  const todayDone = !!d.markedAt;
  return (
    <>
      <div className="stp-pagehead"><h1>Attendance</h1><p>Mark your attendance and track every class.</p></div>
      <MarkCard today={d.today} markedAt={d.markedAt} present={todayDone} needsCode={d.needsCode} onDone={load} />

      <section className="stp-card">
        <div className="stp-nav"><button onClick={() => shift(-1)} aria-label="Previous month">‹</button><b>{nice}</b><button onClick={() => shift(1)} aria-label="Next month" disabled={isNow}>›</button></div>
        <div className="stp-stats4">
          <div><b className="ok">{present}</b><span>Present</span></div>
          <div><b className="bad">{absent}</b><span>Absent</span></div>
          <div><b>{d.classDays}</b><span>Class days</span></div>
          <div><b>{d.classDays ? pct + '%' : '—'}</b><span>Attendance</span></div>
        </div>
        <div className="stp-cal" role="grid" aria-label={'Attendance ' + nice}>
          {DAYS.map(x => <i key={x}>{x}</i>)}
          {Array.from({ length: first }, (_, i) => <span className="e" key={'e' + i} />)}
          {Array.from({ length: count }, (_, i) => {
            const k = `${month}-${String(i + 1).padStart(2, '0')}`, p = d.dates.includes(k), a = !p && d.classDates.includes(k) && k <= d.today;
            return <span key={k} className={(p ? 'p ' : '') + (a ? 'a ' : '') + (k === d.today ? 't' : '')} title={p ? 'Present' : a ? 'Absent' : ''}>{i + 1}</span>;
          })}
        </div>
        <p className="stp-note"><b className="dot p" />Present <b className="dot a" />Absent <b className="dot n" />No class</p>
      </section>

      <section className="stp-card">
        <div className="stp-ch"><h3>Overall attendance</h3><span className={'stp-chip ' + (d.totalDays && allPct < 75 ? 'bad' : 'ok')}>{d.totalDays ? allPct + '%' : '—'}</span></div>
        <Bar value={allPct} tone={allPct < 75 ? 'warn' : 'ok'} />
        <p className="stp-note">{d.totalPresent} present out of {d.totalDays} class days since you joined.{d.totalDays > 0 && allPct < 75 ? ' Your attendance is below 75% — please try not to miss classes.' : ''}</p>
      </section>
    </>);
}
