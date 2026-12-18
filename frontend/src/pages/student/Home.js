import Mark from './Mark';
import { inr, pctOf } from './util';

const wk = (att) => Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; return { k, n: d.toLocaleDateString('en-IN', { weekday: 'short' }), day: d.getDate(), p: att.recent.includes(k) }; });

export default function Home({ notices, tasks, prof, user, att, loadAtt, results, fees, go, greet, course }) {
  const total = fees ? fees.plans.reduce((a, p) => a + p.total, 0) : 0, paid = fees ? fees.plans.reduce((a, p) => a + p.paid, 0) : 0, due = Math.max(0, total - paid);
  const next = fees && fees.plans.find(p => p.next_due && p.total > p.paid), last = results && results[0];
  const pct = att && att.classDays ? Math.round(att.dates.length * 100 / att.classDays) : 0;
  const pending = tasks ? tasks.filter(t => !t.submitted) : [];
  const present = !!(att && att.dates.includes(att.today));
  const dateLabel = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
  // Mobile par order: hero, aaj ki hazri, tiles, notice, assignment, hafta. Laptop par: hero, tiles, [hafta + assignment] | [aaj ki hazri + notice]
  return (
    <>
      <section className="stp-hero"><div><small>{greet}</small><h1>{user.name.split(' ')[0]} 👋</h1><p>{course}</p>
        <div className="stp-hchips"><span className="stp-hchip">📅 {dateLabel}</span>{att && <span className="stp-hchip">{present ? '✔ Present today' : 'Attendance not marked yet'}</span>}</div></div>
        {prof && prof.photo ? <img src={prof.photo} alt="" /> : <i>{user.name.charAt(0).toUpperCase()}</i>}</section>
      <div className="stp-tiles stp-o2">
        <button onClick={() => go('attendance')}><span className="ic g">✔</span><small>Attendance this month</small><b>{pct}%</b><em>{att ? att.dates.length : 0} of {att ? att.classDays : 0} days</em></button>
        <button onClick={() => go('payments')}><span className="ic o">₹</span><small>Fees pending</small><b className={due ? 'bad' : 'ok'}>{fees && fees.plans.length ? inr(due) : '–'}</b><em>{!fees || !fees.plans.length ? 'No fee plan yet' : next ? 'Due ' + next.next_due : due ? 'Balance due' : 'All paid'}</em></button>
        <button onClick={() => go('results')}><span className="ic b">★</span><small>Latest result</small><b>{last ? pctOf(last) + '%' : '–'}</b><em>{last ? last.title : 'No result yet'}</em></button>
        <button onClick={() => go('assignments')}><span className="ic p">✎</span><small>Assignments to do</small><b className={pending.length ? 'bad' : 'ok'}>{tasks ? pending.length : '–'}</b><em>{!tasks ? 'Loading…' : pending.length ? 'Open and submit' : 'All caught up'}</em></button>
      </div>
      <div className="stp-cols">
        <div className="stp-colA">
          {att && <section className="stp-card stp-o5"><div className="stp-head"><h2>Last 7 days</h2><button className="stp-link" onClick={() => go('attendance')}>Full calendar</button></div>
            <div className="stp-week">{wk(att).map(x => <div key={x.k} className={(x.p ? 'p ' : '') + (x.k === att.today ? 't' : '')}><small>{x.n}</small><i>{x.p ? '✔' : x.day}</i></div>)}</div></section>}
          <section className="stp-card stp-o4"><div className="stp-head"><h2>Assignments to do</h2><button className="stp-link" onClick={() => go('assignments')}>View all</button></div>
            {!tasks ? <p className="stp-empty">Loading…</p> : pending.length ? pending.slice(0, 4).map(t => <div className="stp-line" key={t.id}><div><b>{t.title}</b><small>{t.due ? 'Due ' + t.due.split('-').reverse().join('-') : 'No due date'}</small></div><span className="stp-pill warn">Pending</span></div>) : <p className="stp-empty">No pending assignments. Great work!</p>}</section>
        </div>
        <div className="stp-colB">
          <section className="stp-card stp-o1"><h2>Today’s attendance</h2>{att ? <Mark d={att} reload={loadAtt} /> : <p className="stp-empty">Loading…</p>}</section>
          <section className="stp-card stp-o3"><h2>Notice board</h2>{!notices ? <p className="stp-empty">Loading…</p> : notices.length ? notices.slice(0, 4).map(n => <div className="stp-line" key={n.id}><div><b>{n.title}</b><small>{n.posted_on}{n.message ? ' · ' + String(n.message).slice(0, 140) : ''}</small></div></div>) : <p className="stp-empty">No notices right now.</p>}</section>
        </div>
      </div>
    </>);
}
