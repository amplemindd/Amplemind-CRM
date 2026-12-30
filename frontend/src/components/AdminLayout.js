import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from './AuthContext';
import Shell from './Shell';
import { payOf, termsOf } from '../industry';

// Admin ka sidebar. Aur page chahiye to yahan ek line add karo (route App.js me pehle se hai).
const makeNav = (crm) => {
  const t = crm.terms, g = crm.general, pay = payOf(crm), qs = termsOf(crm).quotes;
  return [
    ['Menu', [['/admin/dashboard', 'Dashboard', 'grid'], ...(crm.industry === 'hospital' ? [['/admin/hms', 'Hospital modules', 'box']] : []), ['/admin/customers', g ? 'Customers & leads' : `${t.leads} & enquiries`, 'users'], ['/admin/lead-links', g ? 'Lead form links' : 'Enquiry form links', 'send'], ['/admin/products', t.items, 'box'], ...(crm.industry === 'it-training' ? [['/admin/admissions', 'Admissions', 'id'], ['/admin/students', 'Student logins', 'users']] : []),
      ['/admin/quotations', qs, 'file'], ['/admin/payments', pay.title, 'wallet', 'paymentReminders'], ['/admin/payment-history', pay.history, 'clock'],
      ['/admin/employees', 'Employees', 'id'], ['/admin/mentors', 'Mentors & teams', 'team'], ['/admin/chat', 'Team chat', 'chat', 'teamChat'], ['/admin/followups', 'Follow-ups', 'bell', 'followups'], ['/admin/pipeline', 'Pipeline', 'columns'],
      ['/admin/tasks', 'Tasks', 'tasks', 'tasksDone'], ['/admin/analytics', 'Analytics', 'chart'],
      ['/admin/salary-slips', 'Salary slips', 'rupee'], ['/admin/offer-letters', 'Offer letter', 'mail'], ['/admin/recycle-bin', 'Recently deleted', 'trash']]],
    ['Employee Login', [['/admin/employee-logins', 'Employee logins', 'key']]],
    ['Admin Login', [['/admin/settings', 'Admin login', 'shield']]],
  ];
};

export default function AdminLayout() {
  const { crm } = useAuth();
  const [badges, setBadges] = useState({});
  const { pathname } = useLocation();

  useEffect(() => { api('GET', 'dashboard').then(d => setBadges(b => ({ ...b, followups: d.followups, paymentReminders: d.paymentReminders }))).catch(() => {}); }, [pathname]);

  // Har 10 sec me: naye messages, task complete alerts, payment reminders
  useEffect(() => {
    let stop = false;
    const tick = async () => {
      if (document.hidden) return;
      try {
        const s = await api('GET', 'messages/summary');
        const c = await api('GET', 'tc/summary').catch(() => ({ unread: 0 }));
        if (stop) return;
        setBadges(b => ({ ...b, messages: s.messages, tasksDone: s.tasksDone, paymentReminders: s.paymentReminders, teamChat: c.unread }));
        // Toast + sound ab LiveProvider (Shell) dikhata hai, yahan sirf badges update hote hain
      } catch (e) { /* network issue, agli baar */ }
    };
    tick();
    const t = setInterval(tick, 10000);
    return () => { stop = true; clearInterval(t); };
  }, []);

  return <Shell portal="Admin" root="/admin" nav={makeNav(crm)} badges={badges}><Outlet /></Shell>;
}