import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { homeOf } from '../../appMode';
import { useAuth } from '../../components/AuthContext';
import Icon from '../../components/Icon';
import StudentAttendance from './StudentAttendance';
import StudentFees from './StudentFees';
import StudentHome from './StudentHome';
import StudentProfile from './StudentProfile';
import StudentResults from './StudentResults';
import './student.css';

const NAV = [['', 'Home', 'grid', true], ['attendance', 'Attendance', 'calendar'], ['results', 'Results', 'chart'], ['payments', 'Payments', 'rupee'], ['profile', 'Profile', 'user']];

// Student portal: Home (dashboard), Attendance, Results, Payments, Profile
export default function StudentApp() {
  const { user, crm, logout } = useAuth();
  if (!user) return <Navigate to="/" replace />;
  if (user.role !== 'student') return <Navigate to={homeOf(user)} replace />;
  const inst = (crm && crm.name) || 'Student portal';
  const link = ([to, label, icon, end]) => <NavLink key={label} to={to ? '/student/' + to : '/student'} end={!!end || !to} className={({ isActive }) => 'stp-nl' + (isActive ? ' on' : '')}><Icon name={icon} /><span>{label}</span></NavLink>;
  return (
    <div className="stp">
      <aside className="stp-side">
        <div className="stp-brand"><span className="stp-logo">{inst[0].toUpperCase()}</span><div><b>{inst}</b><small>Student portal</small></div></div>
        <nav aria-label="Student menu">{NAV.map(link)}</nav>
        <div className="stp-me"><span className="stp-av">{String(user.name || '?')[0].toUpperCase()}</span><div><b>{user.name}</b><small>{user.course || 'Student'}</small></div></div>
        <button className="stp-out" onClick={logout}><Icon name="logout" />Log out</button>
      </aside>
      <header className="stp-top"><div className="stp-brand"><span className="stp-logo">{inst[0].toUpperCase()}</span><div><b>{inst}</b><small>{user.name}</small></div></div><button onClick={logout} aria-label="Log out"><Icon name="logout" /></button></header>
      <main className="stp-main">
        <Routes>
          <Route index element={<StudentHome />} />
          <Route path="attendance" element={<StudentAttendance />} />
          <Route path="results" element={<StudentResults />} />
          <Route path="payments" element={<StudentFees />} />
          <Route path="profile" element={<StudentProfile />} />
          <Route path="*" element={<Navigate to="/student" replace />} />
        </Routes>
      </main>
      <nav className="stp-bottom" aria-label="Student menu">{NAV.map(link)}</nav>
    </div>);
}
