import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api';

// GET data laane ka chhota hook: [data, error, reload]
export const useData = url => {
  const [d, setD] = useState(null), [err, setErr] = useState('');
  const load = useCallback(() => { setErr(''); return api('GET', url).then(setD).catch(e => setErr(e.message)); }, [url]);
  useEffect(() => { setD(null); load(); }, [load]);
  return [d, err, load];
};

export const pctOf = (a, b) => (b ? Math.round((a * 1000) / b) / 10 : 0);
// Grade: 90+ A+, 80+ A, 70+ B+, 60+ B, 50+ C, 40+ D, uske neeche F (40% se kam = Fail)
export const gradeOf = p => (p >= 90 ? ['A+', 'g1'] : p >= 80 ? ['A', 'g1'] : p >= 70 ? ['B+', 'g2'] : p >= 60 ? ['B', 'g2'] : p >= 50 ? ['C', 'g3'] : p >= 40 ? ['D', 'g3'] : ['F', 'g4']);
export const PASS = 40;

// Subject rows ko exam ke hisaab se group karo
export const groupExams = rows => {
  const m = new Map();
  rows.forEach(r => {
    const k = r.exam + '|' + (r.exam_date || '');
    if (!m.has(k)) m.set(k, { key: k, exam: r.exam, date: r.exam_date, remarks: '', rows: [] });
    const g = m.get(k); g.rows.push(r); if (r.remarks && !g.remarks) g.remarks = r.remarks;
  });
  return [...m.values()].map(g => {
    const got = g.rows.reduce((a, r) => a + r.marks, 0), max = g.rows.reduce((a, r) => a + r.max_marks, 0);
    return { ...g, got, max, pct: pctOf(got, max) };
  });
};

export const Loading = ({ err, retry }) => (
  <div className="stp-card stp-center">{err ? <><p className="stp-err" role="alert">{err}</p>{retry && <button className="stp-btn ghost" onClick={retry}>Try again</button>}</> : <div className="stp-spin" role="status" aria-label="Loading" />}</div>
);
export const Empty = ({ icon = '📭', title, children }) => <div className="stp-card stp-empty"><span aria-hidden="true">{icon}</span><b>{title}</b>{children && <p>{children}</p>}</div>;
export const Bar = ({ value, tone = '' }) => <div className="stp-bar" aria-hidden="true"><i className={tone} style={{ width: Math.max(0, Math.min(100, value)) + '%' }} /></div>;
