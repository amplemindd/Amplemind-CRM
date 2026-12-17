import Mark from './Mark';
import { inr, pctOf } from './util';

const wk = (att) => Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; return { k, n: d.toLocaleDateString('en-IN', { weekday: 'short' }), day: d.getDate(), p: att.recent.includes(k) }; });

export default function Home({ notices, tasks, prof, user, att, loadAtt, results, fees, go, greet, course }) {
  const total = fees ? fees.plans.reduce((a, p) => a + p.total, 0) : 0, paid = fees ? fees.plans.reduce((a, p) => a + p.paid, 0) : 0, due = Math.max(0, total - paid);
  const next = fees && fees.plans.find(p => p.next_due && p.total > p.paid), last = results && results[0];
  const pct = att && att.classDays ? Math.round(att.dates.length * 100 / att.classDays) : 0;
  return (
    <>
      <section className="stp-hero"><div><small>{greet}</small><h1>{user.name.split(' ')[0]} 👋</h1><p>{course}</p></div>{prof && prof.photo ? <img src={prof.photo} alt="" /> : <i>{user.name.charAt(0).toUpperCase()}</i>}</section>
      <section className="stp-card"><h2>Today’s attendance</h2>{att ? <Mark d={att} reload={loadAtt} /> : <p className="stp-empty">Loading…</p>}</section>
      <div className="stp-tiles">
        <button onClick={() => go('attendance')}><span className="ic g">✔</span><small>Attendance this month</small><b>{pct}%</b><em>{att ? att.dates.length : 0} of {att ? att.classDays : 0} days</em></button>
        <button onClick={() => go('payments')}><span className="ic o">₹</span><small>Fees pending</small><b className={due ? 'bad' : 'ok'}>{fees && fees.plans.length ? inr(due) : '–'}</b><em>{!fees || !fees.plans.length ? 'No fee plan yet' : next ? 'Due ' + next.next_due : due ? 'Balance due' : 'All paid'}</em></button>
        <button onClick={() => go('results')}><span className="ic b">★</span><small>Latest result</small><b>{last ? pctOf(last) + '%' : '–'}</b><em>{last ? last.title : 'No result yet'}</em></button>
        <button onClick={() => go('profile')}><span className="ic p">☺</span><small>My profile</small><b className="sm">View</b><em>Details & password</em></button>
      </div>
      {notices && notices.length > 0 && <section className="stp-card"><h2>Notice board</h2>{notices.slice(0, 3).map(n => <div className="stp-line" key={n.id}><div><b>{n.title}</b><small>{n.posted_on}{n.message ? ' · ' + String(n.message).slice(0, 140) : ''}</small></div></div>)}</section>}
      {tasks && tasks.some(t => !t.submitted) && <section className="stp-card"><div className="stp-head"><h2>Assignments to do</h2><button className="stp-link" onClick={() => go('assignments')}>View all</button></div>
        {tasks.filter(t => !t.submitted).slice(0, 2).map(t => <div className="stp-line" key={t.id}><div><b>{t.title}</b><small>{t.due ? 'Due ' + t.due.split('-').reverse().join('-') : 'No due date'}</small></div><span className="stp-pill warn">Pending</span></div>)}</section>}
      {att && <section className="stp-card"><div className="stp-head"><h2>Last 7 days</h2><button className="stp-link" onClick={() => go('attendance')}>Full calendar</button></div>
        <div className="stp-week">{wk(att).map(x => <div key={x.k} className={(x.p ? 'p ' : '') + (x.k === att.today ? 't' : '')}><small>{x.n}</small><i>{x.p ? '✔' : x.day}</i></div>)}</div></section>}
    </>);
}
