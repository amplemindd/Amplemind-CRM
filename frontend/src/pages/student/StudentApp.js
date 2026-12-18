import { useCallback, useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { api } from '../../api';
import { homeOf } from '../../appMode';
import { useAuth } from '../../components/AuthContext';
import Assignments from './Assignments';
import Attendance from './Attendance';
import Home from './Home';
import Payments from './Payments';
import Profile from './Profile';
import Results from './Results';
import { portalPath } from './StudentPortal';
import './student.css';

const TABS = [['home', 'Home', 'M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z'], ['attendance', 'Attendance', 'M7 2v3M17 2v3M3 8h18M5 5h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM8 15l3 3 5-6'],
  ['assignments', 'Assignments', 'M9 3h6l4 4v14H5V3zM9 12h6M9 16h6M9 8h2'], ['results', 'Results', 'M5 21V10M12 21V3M19 21v-7'], ['payments', 'Payments', 'M3 7h18v12H3zM3 11h18M7 15h3'], ['profile', 'Profile', 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0']];
const Icon = ({ d }) => <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
const PAGES = { home: Home, attendance: Attendance, assignments: Assignments, results: Results, payments: Payments, profile: Profile };
const ymOf = (y, m) => `${y}-${String(m + 1).padStart(2, '0')}`;

export default function StudentApp() {
  const { user, logout } = useAuth();
  const ok = user && user.role === 'student';
  const [tab, setTab] = useState(() => window.location.hash.slice(1));
  const [cur, setCur] = useState(() => { const n = new Date(); return [n.getFullYear(), n.getMonth()]; });
  const [att, setAtt] = useState(null), [results, setResults] = useState(null), [tasks, setTasks] = useState(null), [fees, setFees] = useState(null), [prof, setProf] = useState(null), [notices, setNotices] = useState(null), [err, setErr] = useState('');
  const month = ymOf(cur[0], cur[1]);
  const loadAtt = useCallback(() => api('GET', 'student?month=' + month).then(setAtt).catch(e => setErr(e.message)), [month]);
  useEffect(() => { if (ok) loadAtt(); }, [ok, loadAtt]);
  const loadTasks = useCallback(() => api('GET', 'student/assignments').then(setTasks).catch(() => setTasks([])), []);
  const loadProf = useCallback(() => api('GET', 'student/profile').then(setProf).catch(() => {}), []);
  useEffect(() => {
    if (!ok) return;
    api('GET', 'student/results').then(setResults).catch(() => setResults([]));
    api('GET', 'student/fees').then(setFees).catch(() => setFees({ plans: [], receipts: [] }));
    api('GET', 'student/notices').then(setNotices).catch(() => setNotices([]));
    loadProf(); loadTasks();
  }, [ok, loadProf, loadTasks]);
  useEffect(() => { const on = () => { setTab(window.location.hash.slice(1)); window.scrollTo(0, 0); }; window.addEventListener('hashchange', on); return () => window.removeEventListener('hashchange', on); }, []);
  if (!user) return <Navigate to={portalPath()} replace />;
  if (!ok) return <Navigate to={homeOf(user)} replace />;

  const key = PAGES[tab] ? tab : 'home', Page = PAGES[key];
  const go = t => { window.location.hash = t === 'home' ? '' : t; };
  const shift = n => setCur(([y, m]) => { const t = new Date(y, m + n, 1); return [t.getFullYear(), t.getMonth()]; });
  const inst = (att && att.institute) || {}, hour = new Date().getHours();
  const ctx = { notices, logout, tasks, loadTasks, loadProf, user, att, loadAtt, results, fees, prof, err, go, cur, month, shift, greet: hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening', course: (att && att.course) || user.course || 'Student' };
  return (
    <div className="stp">
      <header className="stp-top">
        <div className="stp-brand">{inst.logo ? <img src={inst.logo} alt="" /> : <i>{(inst.name || user.name).charAt(0).toUpperCase()}</i>}<div><b>{inst.name || 'Student portal'}</b><small>{user.name}</small></div></div>
        <div className="stp-hr">
          <span className="stp-date">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>
          <button type="button" className="stp-chip" onClick={() => go('profile')} title="My profile">{prof && prof.photo ? <img src={prof.photo} alt="" /> : <i>{user.name.charAt(0).toUpperCase()}</i>}<span>{user.name}</span></button>
          <button type="button" className="stp-out" onClick={() => window.confirm('Log out of your student account?') && logout()}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l-5-5 5-5M5 12h11" /></svg>Log out</button>
        </div>
      </header>
      <nav className="stp-tabs" aria-label="Student sections">{TABS.map(([k, n, d]) => <button key={k} className={key === k ? 'on' : ''} onClick={() => go(k)} aria-current={key === k ? 'page' : undefined}><Icon d={d} /><span>{n}</span></button>)}</nav>
      <main className="stp-main" key={key}><Page {...ctx} /></main>
    </div>);
}
