import { fmtDate } from '../../utils';
import { Bar, Empty, Loading, PASS, gradeOf, groupExams, pctOf, useData } from './shared';

export default function StudentResults() {
  const [d, err, load] = useData('student/results');
  if (!d) return <Loading err={err} retry={load} />;
  const exams = groupExams(d.rows), avg = exams.length ? Math.round(exams.reduce((a, x) => a + x.pct, 0) * 10 / exams.length) / 10 : 0, best = exams.reduce((b, x) => (x.pct > b ? x.pct : b), 0);
  return (
    <>
      <div className="stp-pagehead"><h1>Results</h1><p>Your marks in every test and exam.</p></div>
      {!exams.length ? <Empty icon="file" title="No results yet">Your trainer will add your test and exam marks here.</Empty> : <>
        <div className="stp-stats4 three stp-card">
          <div><b>{exams.length}</b><span>Exams</span></div>
          <div><b>{avg}%</b><span>Average</span></div>
          <div><b className="ok">{best}%</b><span>Best score</span></div>
        </div>
        {exams.map(x => {
          const [g, gt] = gradeOf(x.pct), pass = x.pct >= PASS;
          return (
            <section className="stp-card stp-exam" key={x.key}>
              <header>
                <div><h3>{x.exam}</h3><small>{x.date ? fmtDate(x.date) : 'Date not added'}</small></div>
                <div className="stp-score sm"><b>{x.pct}%</b><span className={'stp-grade ' + gt}>{g}</span></div>
              </header>
              <div className="stp-trows" role="table" aria-label={x.exam}>
                <div className="th" role="row"><span>Subject</span><span>Marks</span></div>
                {x.rows.map(r => <div className="tr" role="row" key={r.id}><span>{r.subject}</span><Bar value={pctOf(r.marks, r.max_marks)} tone={pctOf(r.marks, r.max_marks) < PASS ? 'bad' : ''} /><em>{r.marks} / {r.max_marks}</em></div>)}
                <div className="tr total" role="row"><span>Total</span><span /><em>{x.got} / {x.max}</em></div>
              </div>
              <footer><span className={'stp-chip ' + (pass ? 'ok' : 'bad')}>{pass ? 'Pass' : 'Needs improvement'}</span>{x.remarks && <p>“{x.remarks}”</p>}</footer>
            </section>);
        })}
        <p className="stp-note center">Grades: A+ 90%+ · A 80%+ · B+ 70%+ · B 60%+ · C 50%+ · D 40%+ · F below 40%</p>
      </>}
    </>);
}
