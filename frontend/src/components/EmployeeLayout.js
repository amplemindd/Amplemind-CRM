import {HospitalTeam} from '../pages/hospital/HospitalTeam';
import { useEffect, useState } from 'react';
import { Outlet, useLocation, useParams } from 'react-router-dom';
import { api } from '../api';
import { capOf } from '../config';
import { useAuth } from './AuthContext';
import Shell from './Shell';

const navFor = b => {
  const HOME = [b, 'Dashboard', 'grid'];
  const MY_TASKS = [`${b}/tasks`, 'My tasks', 'tasks', 'openTasks'];
  const ME = ['Me', [[`${b}/attendance`, 'My attendance', 'calendar'], [`${b}/salary`, 'My salary slips', 'rupee'], [`${b}/profile`, 'My profile', 'user']]];
  return {
    hr: [['Management', [HOME, [`${b}/team`, 'Employees', 'id'], [`${b}/team-attendance`, 'Team attendance', 'calendar'], [`${b}/salary-slips`, 'Salary slips', 'rupee'], [`${b}/offer-letters`, 'Offer letter', 'mail'], MY_TASKS]], ME],
    marketing: [['Work', [HOME, [`${b}/campaigns`, 'Campaigns', 'mega'], MY_TASKS]], ME],
    sales: [['Work', [HOME, [`${b}/leads`, 'My leads', 'users'], [`${b}/followups`, 'Follow-ups', 'bell', 'followups'], MY_TASKS]], ME],
    _default: [['Work', [HOME, MY_TASKS]], ME],
  };
};

export default function EmployeeLayout() {
  const [badges, setBadges] = useState({});

  const { slug } = useParams();
  const {pathname}=useLocation();
  const { user, crm } = useAuth();
  const dept = (user && user.department) || '';
  const base = '/' + slug;
  const navs = Object.fromEntries(Object.entries(navFor(base)).map(([k, groups]) => [k, groups.map((g, i) => (i ? g : [g[0], [...g[1], [`${base}/chat`, 'Team chat', 'chat', 'teamChat'], ...(crm.industry === 'hospital' ? [[`${base}/hms`, 'Hospital modules', 'box']] : []), ...(user && user.is_mentor ? [[`${base}/mentor`, 'My team', 'team']] : [])]]))]));

  useEffect(() => { api('GET', 'my/dashboard').then(d => setBadges(b => ({ ...b, openTasks: d.openTasks, followups: d.followups }))).catch(() => {}); }, [pathname]);

  useEffect(() => {
    let stop = false;
    const tick = async () => {
      if (document.hidden) return;
      try {
        const s = await api('GET', 'my/messages/summary');
        const c = await api('GET', 'tc/summary').catch(() => ({ unread: 0 }));
        if (stop) return;
        setBadges(b => ({ ...b, unread: s.unread, openTasks: s.openTasks, teamChat: c.unread }));
      } catch (e) { /* agli baar */ }
    };
    tick();
    const t = setInterval(tick, 10000);
    return () => { stop = true; clearInterval(t); };
  }, []);

  if(crm.industry==='hospital')return <HospitalTeam badges={badges}/>;
  return <Shell portal={dept || 'Employee'} root={base} nav={navs[capOf(dept)] || navs._default} badges={badges} theme="employee"><Outlet /></Shell>;
}
