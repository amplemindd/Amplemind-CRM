import { useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from './AuthContext';
import Shell from './Shell';
import { payOf, termsOf } from '../industry';

const makeNav = (crm) => {
  const t = crm.terms,
    g = crm.general,
    pay = payOf(crm),
    qs = termsOf(crm).quotes;
  return [
    [
      'Menu',
      [
        ['/admin/dashboard', 'Dashboard', 'grid'],
        ...(crm.industry === 'hospital' ? [['/admin/hms', 'Hospital modules', 'box']] : []),
        ['/admin/customers', g ? 'Customers & leads' : `${t.leads} & enquiries`, 'users'],
        ['/admin/lead-links', g ? 'Lead form links' : 'Enquiry form links', 'send'],
        ['/admin/products', t.items, 'box'],
        ...(crm.industry === 'it-training'
          ? [
              ['/admin/admissions', 'Admissions', 'id'],
              ['/admin/students', 'Student logins', 'users'],
            ]
          : []),
        ['/admin/quotations', qs, 'file'],
        ['/admin/payments', pay.title, 'wallet', 'paymentReminders'],
        ['/admin/payment-history', pay.history, 'clock'],
        ['/admin/employees', 'Employees', 'id'],
        ['/admin/mentors', 'Mentors & teams', 'team'],
        ['/admin/chat', 'Team chat', 'chat', 'teamChat'],
        ['/admin/followups', 'Follow-ups', 'bell', 'followups'],
        ['/admin/pipeline', 'Pipeline', 'columns'],
        ['/admin/tasks', 'Tasks', 'tasks', 'tasksDone'],
        ['/admin/analytics', 'Analytics', 'chart'],
        ['/admin/salary-slips', 'Salary slips', 'rupee'],
        ['/admin/offer-letters', 'Offer letter', 'mail'],
        ['/admin/recycle-bin', 'Recently deleted', 'trash'],
      ],
    ],
    ['Employee Login', [['/admin/employee-logins', 'Employee logins', 'key']]],
    ['Admin Login', [['/admin/settings', 'Admin login', 'shield']]],
  ];
};

const H = (to, label, icon) => [`/admin/${to}`, label, icon];
const hospitalNav = (crm) => [
  [
    'Hospital',
    [
      H('hms/admin', 'Dashboard', 'grid'),
      H('hms/patients', 'Patient directory', 'team'),
      H('hms/appointments', 'Appointments', 'calendar'),
      H('hms/requests','Booking requests','inbox'),
      H('hms/feedback','Patient feedback','chat'),
      H('hms/enquiries','Enquiries','users'),
      H('hms/opdreg','OPD registration','id'),
      H('hms/opd', 'OPD consultations', 'user'),
      H('hms/admissions', 'IPD admissions', 'id'),
      H('hms/beds', 'Wards & beds', 'grid'),
    ],
  ],
  [
    'Departments',
    [
      H('hms/prescriptions','Prescriptions','file'),
      H('hms/medicines', 'Pharmacy', 'clip'),
      H('hms/lab', 'Laboratory', 'tasks'),
      H('hms/radiology', 'Radiology', 'grid'),
      H('hms/ot', 'Operation theatre', 'check'),
      H('hms/emergency', 'Emergency', 'bell'),
      H('hms/blood', 'Blood bank', 'shield'),
      H('hms/ambulance', 'Ambulance', 'phone'),
      H('hms/inventory', 'Inventory & stores', 'box'),
    ],
  ],
  [
    'Accounts & admin',
    [
      H('hms/fees','Service rates','rupee'),
      H('hms/closing','Cash closing','wallet'),
      H('hms/bills', 'Billing', 'rupee'),
      H('hms/accounts', 'Income & expenses', 'wallet'),
      H('hms/insurance', 'Insurance / TPA', 'shield'),
      H('employee-logins', 'Users & doctor logins', 'key'),
      H('attendance', 'Attendance', 'calendar'),
      H('employees','Staff directory','users'),
      H('hms/roster','Duty roster','clock'),
      H('hms/leave','Leave approvals','check'),
      H('salary-slips','Payroll','wallet'),
      H('offer-letters','Offer letters','file'),
      H('hms/branches','Branches','grid'),
      H('recycle-bin','Recently deleted','trash'),
      H('hms/control', 'Reports & settings', 'chart'),
      H('settings', 'Admin login', 'shield'),
    ],
  ],
];

function HospitalBar({ nav }) {
  const { user, crm } = useAuth();
  const { pathname } = useLocation();
  const [term, setTerm] = useState('');
  const dialog = useRef(null);
  const input = useRef(null);
  const show = () => {
    setTerm('');
    dialog.current.showModal();
    input.current.focus();
  };
  useEffect(() => {
    const shortcut = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        show();
      }
    };
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);
  useEffect(() => {
    dialog.current.close();
  }, [pathname]);
  const matches = nav
    .flatMap(([group, list]) => list.map(([to, label, icon]) => ({ group, to, label, icon })))
    .filter((x) => (x.label + ' ' + x.group + ' ' + x.to).toLowerCase().includes(term.trim().toLowerCase()));
  return (
    <div className="ha-bar">
      <Link to="/admin/hms/admin">
        <Icon name="grid" />
        Hospital
      </Link>
      <span>/</span>
      <strong>{crm.name && crm.name.toLowerCase() !== 'hospital' ? crm.name : 'Administration'}</strong>
      <button type="button" onClick={show}>
        <Icon name="search" />
        Find a page <kbd>Ctrl K</kbd>
      </button>
      <Link to="/admin/settings" aria-label="My profile" title={user.name} className="ha-avatar">
        {(user.name || 'A')[0]}
      </Link>
      <dialog
        ref={dialog}
        aria-label="Find a page"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <div>
          <header>
            <Icon name="search" />
            <input
              ref={input}
              type="search"
              value={term}
              placeholder="Search hospital and CRM pages"
              aria-label="Find a page"
              onChange={(e) => setTerm(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') dialog.current.querySelector('a')?.click();
              }}
            />
            <button aria-label="Close search" onClick={() => dialog.current.close()}>
              <Icon name="x" />
            </button>
          </header>
          <nav>
            {matches.map(({ to, label, icon, group }) => (
              <Link key={to} to={to} onClick={() => dialog.current.close()}>
                <Icon name={icon} />
                {label}
                <small>{group}</small>
              </Link>
            ))}
            {!matches.length && <p>No pages match this search.</p>}
          </nav>
        </div>
      </dialog>
    </div>
  );
}

export default function AdminLayout() {
  const { crm } = useAuth();
  const [badges, setBadges] = useState({});
  const { pathname } = useLocation();

  useEffect(() => {
    api('GET', 'dashboard')
      .then((d) => setBadges((b) => ({ ...b, followups: d.followups, paymentReminders: d.paymentReminders })))
      .catch(() => {});
  }, [pathname]);

  useEffect(() => {
    let stop = false;
    const tick = async () => {
      if (document.hidden) return;
      try {
        const s = await api('GET', 'messages/summary');
        const c = await api('GET', 'tc/summary').catch(() => ({ unread: 0 }));
        if (stop) return;
        setBadges((b) => ({
          ...b,
          messages: s.messages,
          tasksDone: s.tasksDone,
          paymentReminders: s.paymentReminders,
          teamChat: c.unread,
        }));
      } catch (e) {
        /* network issue, agli baar */
      }
    };
    tick();
    const t = setInterval(tick, 10000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, []);

  const hospital = crm.industry === 'hospital';
  if (hospital && /^\/admin(\/dashboard)?\/?$/.test(pathname)) return <Navigate to="/admin/hms/admin" replace />;

  const nav = hospital ? hospitalNav(crm) : makeNav(crm);
  const inHospital = hospital && pathname.startsWith('/admin/hms');
  return (
    <Shell portal="Admin" theme={inHospital ? 'hospital-ui' : ''} root="/admin" nav={nav} badges={badges}>
      {inHospital && <HospitalBar nav={nav} />}
      <Outlet />
    </Shell>
  );
}
