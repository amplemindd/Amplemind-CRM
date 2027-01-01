import { useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation, useParams } from 'react-router-dom';
import { api } from '../api';
import { capOf } from '../config';
import { useAuth } from './AuthContext';
import Shell from './Shell';

// Har department ka apna sidebar. b = panel ka link (/hr, /doctor ...)
const navFor = b => {
  const HOME = [b, 'Dashboard', 'grid'];
  const MY_TASKS = [`${b}/tasks`, 'My tasks', 'tasks', 'openTasks'];
  const ME = ['Me', [[`${b}/attendance`, 'My attendance', 'calendar'], [`${b}/salary`, 'My salary slips', 'rupee'], [`${b}/profile`, 'My profile', 'user']]];
  // Sidebar department ki power (cap) se banta hai, naam se nahi: har business ki department ka naam alag hota hai
  return {
    hr: [['Management', [HOME, [`${b}/team`, 'Employees', 'id'], [`${b}/team-attendance`, 'Team attendance', 'calendar'], [`${b}/salary-slips`, 'Salary slips', 'rupee'], [`${b}/offer-letters`, 'Offer letter', 'mail'], MY_TASKS]], ME],
    marketing: [['Work', [HOME, [`${b}/campaigns`, 'Campaigns', 'mega'], MY_TASKS]], ME],
    sales: [['Work', [HOME, [`${b}/leads`, 'My leads', 'users'], [`${b}/followups`, 'Follow-ups', 'bell', 'followups'], MY_TASKS]], ME],
    _default: [['Work', [HOME, MY_TASKS]], ME],
  };
};

export default function EmployeeLayout() {
  const [badges, setBadges] = useState({});
  const { pathname } = useLocation();
  const { slug } = useParams();
  const { user, crm } = useAuth();
  const dept = (user && user.department) || '';
  const base = '/' + slug;
  // Team chat sab ko, "My team" sirf Mentor ko: har department ke pehle group me jodo
  const navs = Object.fromEntries(Object.entries(navFor(base)).map(([k, groups]) => [k, groups.map((g, i) => (i ? g : [g[0], [...g[1], [`${base}/chat`, 'Team chat', 'chat', 'teamChat'], ...(crm.industry === 'hospital' ? [[`${base}/hms`, 'Hospital modules', 'box']] : []), ...(user && user.is_mentor ? [[`${base}/mentor`, 'My team', 'team']] : [])]]))]));

  useEffect(() => { api('GET', 'my/dashboard').then(d => setBadges(b => ({ ...b, openTasks: d.openTasks, followups: d.followups }))).catch(() => {}); }, [pathname]);

  // Har 10 sec me: admin ka naya message, naya task
  useEffect(() => {
    let stop = false;
    const tick = async () => {
      if (document.hidden) return;
      try {
        const s = await api('GET', 'my/messages/summary');
        const c = await api('GET', 'tc/summary').catch(() => ({ unread: 0 }));
        if (stop) return;
        setBadges(b => ({ ...b, unread: s.unread, openTasks: s.openTasks, teamChat: c.unread }));
        // Toast + sound ab LiveProvider (Shell) dikhata hai, yahan sirf badges update hote hain
      } catch (e) { /* agli baar */ }
    };
    tick();
    const t = setInterval(tick, 10000);
    return () => { stop = true; clearInterval(t); };
  }, []);

  // Hospital Reception: apna menu, dashboard nahi, aur menu ke bahar koi page nahi khulta
  const desk = crm.industry === 'hospital' && dept === 'Reception & Billing';
  const deskNav = [['Reception', [['register', 'Patient registration', 'user'], ['hms/appointments', 'Appointments', 'calendar'],
    ['hms/opdreg', 'OPD registration', 'id'], ['hms/admissions', 'IPD admission', 'box'], ['hms/beds', 'Bed availability', 'grid'], ['hms/bills', 'Billing & payments', 'rupee'],
    ['hms/patients', 'Patient directory', 'team'], ['hms/reports', 'Reports (Reception)', 'print'],
    ['messages', 'Notifications', 'bell', 'unread']].map(([to, ...rest]) => [`${base}/${to === 'register' ? 'hms/register' : to}`, ...rest])]];
  // Hospital Doctor ka menu
  const doc = crm.industry === 'hospital' && dept === 'Doctors';
  const link = list => list.map(([to, ...rest]) => [`${base}/${to}`, ...rest]);
  const docNav = [['Doctor', link([['hms/home', 'Dashboard', 'grid'], ['hms/appointments', 'My appointments', 'calendar'], ['hms/patients', 'Patient directory', 'team'],
    ['hms/opd', 'OPD consultation', 'user'], ['hms/admissions', 'IPD / admitted patients', 'box'], ['hms/history', 'Patient medical history', 'id']])],
    ['Digital prescription', link([['hms/rx', 'New prescription', 'mail'], ['hms/prescriptions', 'My prescriptions', 'print'], ['hms/templates', 'Templates & favourites', 'check'], ['hms/medmaster', 'Medicine master', 'box']])],
    ['Clinical', link([['hms/lab', 'Lab test requests', 'tasks'], ['hms/radiology', 'Radiology / imaging', 'grid'], ['hms/plans', 'Treatment plan', 'check'], ['hms/nursing', 'Nursing instructions', 'users'],
      ['hms/vitals', 'Vitals & observations', 'bell'], ['hms/notes', 'Clinical notes', 'mail'], ['hms/followups', 'Follow-up management', 'calendar'], ['hms/discharge', 'Discharge summary', 'print'], ['hms/certificates', 'Medical certificates', 'id']])],
    ['Me', link([['hms/schedule', 'My schedule', 'calendar'], ['hms/reports', 'Reports & analytics', 'tasks'], ['hms/signature', 'Profile & signature', 'user'], ['messages', 'Notifications', 'bell', 'unread']])]];
  // Sabhi ke liye: tasks, attendance, salary slip, profile, team chat
  const common = ['Me', link([['tasks', 'My tasks', 'tasks'], ['attendance', 'My attendance', 'calendar'], ['salary', 'My salary slips', 'rupee'], ['profile', 'My profile', 'user'], ['chat', 'Team chat', 'chat', 'teamChat']])];
  deskNav.push(common); docNav.push(common);
  if (crm.industry === 'hospital' && dept === 'Hospital Administration' && navs._default && !navs._default[0][1].some(i => i[0] === `${base}/hms/reports`)) navs._default[0][1].push([`${base}/hms/reports`, 'Hospital reports', 'chart']);
  if (crm.industry === 'hospital' && dept === 'Hospital Administration') Object.values(navs).forEach(g => g.forEach(group => { group[1] = group[1].filter(i => !/\/(salary-slips|offer-letters)$/.test(i[0])); }));
  if (doc && !new RegExp(`^${base}/(hms/[a-z]+|messages|tasks|attendance|salary|profile|chat)/?$`).test(pathname)) return <Navigate to={`${base}/hms/home`} replace />;
  if (desk && !new RegExp(`^${base}/(hms/[a-z]+|messages|tasks|attendance|salary|profile|chat)/?$`).test(pathname)) return <Navigate to={`${base}/hms/register`} replace />;

  // Hospital Support Staff: apna dashboard + normal employee menu
  const support = crm.industry === 'hospital' && dept === 'Support Staff';
  const supportNav = [['Support', link([['hms/desk', 'Dashboard', 'grid'], ['hms/support', 'Patient support', 'users'], ['hms/beds', 'Ward / bed status', 'box'], ['hms/housekeeping', 'Housekeeping', 'check'], ['hms/service', 'Service requests', 'bell']])],
    ...(navs._default || []).map(([t, items]) => [t, items.filter(i => i[0] !== base && i[0] !== `${base}/hms`)])];
  // Nursing Staff: wahi dashboard aur ward ke kaam, saath me nursing ke clinical page
  const nurse = crm.industry === 'hospital' && dept === 'Nursing Staff';
  const nurseNav = [supportNav[0], ['Nursing', link([['hms/vitals', 'Vitals', 'bell'], ['hms/nursing', 'Nursing notes & medication', 'mail'], ['hms/handover', 'Shift handover', 'calendar'], ['hms', 'All hospital modules', 'box']])], ...supportNav.slice(1)];
  if ((support || nurse) && (pathname === base || pathname === `${base}/`)) return <Navigate to={`${base}/hms/desk`} replace />;

  return <Shell portal={dept || 'Employee'} root={base} nav={nurse ? nurseNav : support ? supportNav : doc ? docNav : desk ? deskNav : navs[capOf(dept)] || navs._default} badges={badges} theme="employee"><Outlet /></Shell>;
}