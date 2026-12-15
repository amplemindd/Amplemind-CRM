import { Link } from 'react-router-dom';
import Icon from '../../components/Icon';
import { fmtDate, greeting, inr } from '../../utils';
import MarkCard from './MarkCard';
import { Bar, Loading, gradeOf, pctOf, useData } from './shared';

export default function StudentHome() {
  const [d, err, load] = useData('student/dashboard');
  if (!d) return <Loading err={err} retry={load} />;
  const att = pctOf(d.month.present, d.month.classDays), present = d.week.some(x => x.d === d.today && x.state === 'present') || !!d.markedAt;
  const f = d.fees, r = d.result, paidPct = f && f.total ? pctOf(f.paid, f.total) : 0;
  const [grade, gt] = r ? gradeOf(r.pct) : ['', ''];
  return (
    <>
      <section className="stp-welcome">
        <div><small>{greeting()}</small><h1>{String(d.name || '').split(' ')[0] || 'Student'} 👋</h1><p>{d.course || 'Welcome to your student portal'}</p></div>
      </section>

      <MarkCard today={d.today} markedAt={d.markedAt} present={present} needsCode={d.needsCode} onDone={load} />

      <div className="stp-tiles">
        <Link to="attendance" className="stp-tile"><span className="ic a"><Icon name="calendar" /></span><small>Attendance this month</small><b>{d.month.classDays ? att + '%' : '—'}</b><em>{d.month.present} of {d.month.classDays} days</em></Link>
        <Link to="payments" className={'stp-tile' + (f && f.overdue ? ' warn' : '')}><span className="ic f"><Icon name="rupee" /></span><small>Fees pending</small><b>{f && f.plans ? inr(f.pending) : '—'}</b><em>{!f || !f.plans ? 'No fee plan yet' : f.pending <= 0 ? 'All fees paid' : f.nextDue ? 'Next due ' + fmtDate(f.nextDue) : 'Balance remaining'}</em></Link>
        <Link to="results" className="stp-tile"><span className="ic r"><Icon name="chart" /></span><small>Latest result</small><b>{r ? r.pct + '%' : '—'}</b><em>{r ? r.exam : 'No result yet'}</em></Link>
        <Link to="profile" className="stp-tile"><span className="ic p"><Icon name="user" /></span><small>My profile</small><b className="sm">View</b><em>Details & password</em></Link>
      </div>

      <div className="stp-two">
        <section className="stp-card">
          <div className="stp-ch"><h3>Last 7 days</h3><Link to="attendance">Full calendar</Link></div>
          <div className="stp-week">{d.week.map(x => <div key={x.d} className={'wd ' + x.state + (x.d === d.today ? ' now' : '')}><small>{x.label}</small><span>{x.state === 'present' ? '✔' : x.state === 'absent' ? '✕' : '·'}</span><i>{x.day}</i></div>)}</div>
          <p className="stp-note"><b className="dot p" />Present <b className="dot a" />Absent <b className="dot n" />No class</p>
        </section>

        <section className="stp-card">
          <div className="stp-ch"><h3>Fees</h3><Link to="payments">Details</Link></div>
          {!f || !f.plans ? <p className="stp-muted">No fee plan is linked to your account yet. Please contact the institute.</p> : <>
            <div className="stp-money"><div><small>Paid</small><b>{inr(f.paid)}</b></div><div><small>Total</small><b>{inr(f.total)}</b></div></div>
            <Bar value={paidPct} tone={f.pending <= 0 ? 'ok' : ''} />
            <p className="stp-note">{f.pending <= 0 ? '🎉 Your fees are fully paid.' : <>{paidPct}% paid · <b className={f.overdue ? 'bad' : ''}>{inr(f.pending)}</b> pending{f.nextDue ? <> · {f.overdue ? 'was due ' : 'due '}<b className={f.overdue ? 'bad' : ''}>{fmtDate(f.nextDue)}</b>{f.nextAmount ? ' (' + inr(f.nextAmount) + ')' : ''}</> : ''}</>}</p>
          </>}
        </section>
      </div>

      <section className="stp-card">
        <div className="stp-ch"><h3>Latest result</h3><Link to="results">All results</Link></div>
        {!r ? <p className="stp-muted">Your results will appear here once your trainer adds them.</p> : <div className="stp-res">
          <div className="stp-score"><b>{r.pct}%</b><span className={'stp-grade ' + gt}>{grade}</span></div>
          <div className="stp-res-b"><b>{r.exam}</b><small>{r.date ? fmtDate(r.date) + ' · ' : ''}{r.got} / {r.max} marks</small>
            <div className="stp-subs">{r.subjects.slice(0, 4).map(s => <div key={s.subject}><span>{s.subject}</span><Bar value={pctOf(s.marks, s.max)} /><em>{s.marks}/{s.max}</em></div>)}</div></div>
        </div>}
      </section>
    </>);
}
