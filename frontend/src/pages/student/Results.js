import { useState } from 'react';
import { pctOf } from './util';

export default function Results({ results }) {
  const [sort, setSort] = useState('new');
  if (!results) return <p className="stp-empty">Loading…</p>;
  const ps = results.map(pctOf), avg = ps.length ? Math.round(ps.reduce((a, b) => a + b, 0) / ps.length) : 0;
  const list = [...results].sort((a, b) => sort === 'high' ? pctOf(b) - pctOf(a) : sort === 'low' ? pctOf(a) - pctOf(b) : 0);
  const trend = [...results].reverse(), grade = p => (p >= 75 ? 'ok' : p >= 50 ? 'mid' : 'warn');
  return (
    <>
      <h1 className="stp-title">Results</h1>
      <p className="stp-lead">Your test scores, progress and trainer remarks.</p>
      {!results.length ? <section className="stp-card"><p className="stp-empty">Your results will appear here after your trainer adds them.</p></section> : <>
        <div className="stp-tiles three"><div><small>Tests</small><b>{results.length}</b></div><div><small>Average</small><b>{avg}%</b></div><div><small>Best</small><b>{Math.max(...ps)}%</b></div></div>
        <section className="stp-card stp-wide"><h2>Progress</h2>
          <div className="stp-chart" role="img" aria-label="Score of each test">{trend.map(r => <div key={r.id}><em>{pctOf(r)}%</em><span className={grade(pctOf(r))} style={{ height: Math.max(6, pctOf(r)) + '%' }} /><small>{r.title.length > 9 ? r.title.slice(0, 8) + '…' : r.title}</small></div>)}</div></section>
        <div className="stp-tools"><label>Sort <select value={sort} onChange={e => setSort(e.target.value)}><option value="new">Newest first</option><option value="high">Highest score</option><option value="low">Lowest score</option></select></label></div>
        {list.map(r => <section className="stp-card stp-test" key={r.id}>
          <div className="stp-head"><div><b>{r.title}</b><small>{r.date}</small></div><span className={'stp-big ' + grade(pctOf(r))}>{pctOf(r)}%</span></div>
          <div className="stp-bar"><i className={grade(pctOf(r))} style={{ width: pctOf(r) + '%' }} /></div>
          <div className="stp-head"><span>Marks <b>{r.marks}</b> / {r.total}</span>{r.grade && <span className="stp-pill ok">Grade {r.grade}</span>}</div>
          {r.remarks && <p className="stp-remark">“{r.remarks}”</p>}</section>)}</>}
    </>);
}
