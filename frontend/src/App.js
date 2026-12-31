import { Routes, Route, Navigate, useParams } from 'react-router-dom';
import RequireRole from './components/RequireRole';
import AdminLayout from './components/AdminLayout';
import EmployeeLayout from './components/EmployeeLayout';

import Welcome from './pages/Welcome';
import LeadForm from './pages/public/LeadForm';
import PlatformApp from './pages/platform/PlatformApp';

import AdminDashboard from './pages/admin/Dashboard';
import Customers from './pages/admin/Customers';
import Pipeline from './pages/admin/Pipeline';
import Followups from './pages/admin/Followups';
import Quotations from './pages/admin/Quotations';
import Payments from './pages/admin/Payments';
import PaymentHistory from './pages/admin/PaymentHistory';
import Employees from './pages/admin/Employees';
import Tasks from './pages/admin/Tasks';
import Attendance from './pages/admin/Attendance';
import Announcements from './pages/admin/Announcements';
import Products from './pages/admin/Products';
import AdmissionForm from './pages/admission/AdmissionForm';
import EmployeeForm from './pages/employee-form/EmployeeForm';
import Admissions from './pages/admission/Admissions';
import Students from './pages/admin/Students';
import StudentApp from './pages/student/StudentApp';
import StudentPortal from './pages/student/StudentPortal';
import Mentors from './pages/admin/Mentors';
import TeamChat from './pages/chat/TeamChat';
import MyTeam from './pages/employee/MyTeam';
import Campaigns from './pages/admin/Campaigns';
import Analytics from './pages/admin/Analytics';
import Settings from './pages/admin/Settings';
import QuotationForm from './pages/admin/QuotationForm';
import Messages from './pages/admin/Messages';
import EmployeeLogins from './pages/admin/EmployeeLogins';
import OfferLetters from './pages/admin/OfferLetters';
import SalarySlips from './pages/admin/SalarySlips';
import LeadLinks from './pages/admin/LeadLinks';
import RecycleBin from './pages/admin/RecycleBin';
import Hms from './pages/hospital/Hms';

import EmployeeDashboard from './pages/employee/Dashboard';
import MyTasks from './pages/employee/MyTasks';
import MyLeads from './pages/employee/MyLeads';
import MyFollowups from './pages/employee/MyFollowups';
import MyAttendance from './pages/employee/MyAttendance';
import MyProfile from './pages/employee/MyProfile';
import MySalary from './pages/employee/MySalary';
import MyMessages from './pages/employee/MyMessages';
import { useAuth } from './components/AuthContext';
import { capOf } from './config';

// Sirf us power (cap) wali department ko dikhao: 'hr' (staff manage), 'marketing' (campaigns). Baaki ko apne dashboard par bhejo.
function OnlyCap({ cap, children }) {
  const { user } = useAuth();
  const { slug } = useParams();
  return user && capOf(user.department) === cap ? children : <Navigate to={'/' + slug} replace />;
}
// Sirf Mentor (Team leader) ko dikhao
function OnlyMentor({ children }) {
  const { user } = useAuth();
  const { slug } = useParams();
  return user && user.is_mentor ? children : <Navigate to={'/' + slug} replace />;
}
// Employee panel ke andar galat page -> apna dashboard
function ToHome() { const { slug } = useParams(); return <Navigate to={'/' + slug} replace />; }
// Purane links (/login/hr, /admin/login, /employee) naye saaf links par
function OldLogin() { const { slug } = useParams(); return <Navigate to={'/' + slug} replace />; }

export default function App() {
  return (
    <Routes>
      {/* Public: / par Login page, /register par Registration. Har role ka apna link: /admin aur har department ka link (/hr, /doctor, /teaching-staff ...) */}
      <Route path="/" element={<Welcome />} />
      <Route path="/register" element={<Navigate to="/" replace />} />
      <Route path="/login" element={<Welcome />} />
      <Route path="/admin/login" element={<Navigate to="/admin" replace />} />
      <Route path="/login/:slug" element={<OldLogin />} />
      <Route path="/admission/:token" element={<AdmissionForm />} />
      <Route path="/employee-form/:token" element={<EmployeeForm />} />
      <Route path="/form/:token" element={<LeadForm />} />
      {/* Owner console: sirf aapke liye, apna alag login. Kahin link nahi diya gaya. */}
      <Route path="/platform" element={<PlatformApp />} />

      {/* Admin panel */}
      <Route path="/admin" element={<RequireRole role="admin"><AdminLayout /></RequireRole>}>
        <Route index element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="dashboard" element={<AdminDashboard />} />
        <Route path="employee-logins" element={<EmployeeLogins />} />
        <Route path="salary-slips" element={<SalarySlips />} />
        <Route path="offer-letters" element={<OfferLetters />} />
        <Route path="customers" element={<Customers />} />
        <Route path="lead-links" element={<LeadLinks />} />
        <Route path="pipeline" element={<Pipeline />} />
        <Route path="followups" element={<Followups />} />
        <Route path="quotations" element={<Quotations />} />
        <Route path="quotations/new" element={<QuotationForm />} />
        <Route path="quotations/:id" element={<QuotationForm />} />
        <Route path="messages" element={<Messages />} />
        <Route path="chat" element={<TeamChat />} />
        <Route path="mentors" element={<Mentors />} />
        <Route path="payments" element={<Payments />} />
        <Route path="payment-history" element={<PaymentHistory />} />
        <Route path="employees" element={<Employees />} />
        <Route path="tasks" element={<Tasks />} />
        <Route path="attendance" element={<Attendance />} />
        <Route path="announcements" element={<Announcements />} />
        <Route path="products" element={<Products />} />
        <Route path="admissions" element={<Admissions />} />
        <Route path="students" element={<Students />} />
        <Route path="campaigns" element={<Campaigns />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="settings" element={<Settings />} />
        <Route path="recycle-bin" element={<RecycleBin />} />
        <Route path="hms" element={<Hms />} />
        <Route path="hms/:mod" element={<Hms />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>

      {/* Employee panel */}
      <Route path="/student/*" element={<StudentApp />} />
      <Route path="/student-login" element={<StudentPortal />} />
      <Route path="/student-login/:token" element={<StudentPortal />} />
      <Route path="/student-portal" element={<StudentPortal />} />
      <Route path="/student-portal/:token" element={<StudentPortal />} />
      <Route path="/:slug" element={<RequireRole role="employee"><EmployeeLayout /></RequireRole>}>
        <Route path="hms" element={<Hms />} />
        <Route path="hms/:mod" element={<Hms />} />
        <Route index element={<EmployeeDashboard />} />
        <Route path="tasks" element={<MyTasks />} />
        <Route path="leads" element={<MyLeads />} />
        <Route path="followups" element={<MyFollowups />} />
        <Route path="attendance" element={<MyAttendance />} />
        <Route path="profile" element={<MyProfile />} />
        <Route path="salary" element={<MySalary />} />
        <Route path="messages" element={<MyMessages />} />
        <Route path="chat" element={<TeamChat />} />
        <Route path="mentor" element={<OnlyMentor><MyTeam /></OnlyMentor>} />
        <Route path="team" element={<OnlyCap cap="hr"><Employees base="hr/employees" /></OnlyCap>} />
        <Route path="team-attendance" element={<OnlyCap cap="hr"><Attendance base="hr/attendance" /></OnlyCap>} />
        <Route path="salary-slips" element={<OnlyCap cap="hr"><SalarySlips base="hr/salary_slips" /></OnlyCap>} />
        <Route path="offer-letters" element={<OnlyCap cap="hr"><OfferLetters base="hr/offer_letters" /></OnlyCap>} />
        <Route path="campaigns" element={<OnlyCap cap="marketing"><Campaigns base="dm/campaigns" /></OnlyCap>} />
        <Route path="*" element={<ToHome />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}