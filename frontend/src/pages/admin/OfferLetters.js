import { useAuth } from '../../components/AuthContext';
import ListPage from '../../components/ListPage';
import { DEPARTMENTS } from '../../config';
import { printOfferLetter } from '../../printA4';
import { F, addDays, fmtDate, inr, today } from '../../utils';

const STATUS = ['Draft', 'Sent', 'Accepted', 'Declined'];
const thisMonth = () => today().slice(0, 7);

// Offer letter banao, manage karo aur PDF print karo (company stamp + HR signature ke saath)
// base = 'offer_letters' (admin) ya 'hr/offer_letters' (HR login)
const make = (hr, me) => ({
  noun: 'offer letter', primary: 'candidate', secondary: r => r.designation, required: ['candidate', 'designation'],
  title: 'Offer letters', desc: 'Create offer letters for new joiners and print them as PDF.', addLabel: 'Create offer letter',
  filters: [{ field: 'status', label: 'Status' }, { field: 'designation', label: 'Designation' }],
  cards: rows => [
    ['Total offers', rows.length, true, 'file', 'blue'],
    ['This month', rows.filter(r => String(r.issue_date || r.created_at || '').slice(0, 7) === thisMonth()).length, true, 'calendar', 'green'],
    ['Sent', rows.filter(r => r.status === 'Sent').length, true, 'send', 'amber'],
    ['Accepted', rows.filter(r => r.status === 'Accepted').length, true, 'check', 'violet'],
  ],
  labels: { candidate: 'Candidate', joining_date: 'Joining date', issue_date: 'Offer date', valid_till: 'Valid till', work_location: 'Work location',
    salary: 'Salary', salary_type: 'Salary type', work_hours: 'Working hours', hr_name: 'HR name' },
  fields: [F('candidate', 'Candidate name', 'text'), F('phone', 'Phone'), F('email', 'Email'), F('address', 'Candidate address', 'textarea'),
    F('designation', 'Designation', 'text', { section: 'Job details' }), F('department', 'Department', 'select', { opts: DEPARTMENTS.map(d => d.label) }),
    F('joining_date', 'Joining date', 'date'), F('work_location', 'Work location', 'text', { def: () => 'Amplemind Technologies Pvt Ltd office' }),
    F('salary', 'Salary ₹', 'money'), F('salary_type', 'Salary is', 'select', { opts: ['Per month', 'Per year'], def: () => 'Per month' }),
    F('probation', 'Probation period', 'text', { def: () => '3 months' }), F('work_hours', 'Working hours', 'text', { def: () => '9:30 AM to 6:30 PM, Monday to Saturday' }),
    F('issue_date', 'Offer date', 'date', { section: 'Offer details', def: () => today() }), F('valid_till', 'Offer valid till', 'date', { def: () => addDays(7) }),
    F('hr_name', 'HR name (shown on the PDF)', 'ref', { src: hr ? 'hr/employees' : 'employees', where: x => x.department === 'HR', def: () => (hr ? me : ''), hint: 'Select the HR who is issuing this letter. The name appears as the HR signature on the PDF.' }),
    F('status', 'Status', 'select', { opts: STATUS, def: () => 'Draft' }), F('notes', 'Extra note for the letter (optional)', 'textarea')],
  cols: ['candidate', 'designation', 'joining_date', 'salary', 'status', 'issue_date'],
  render: { candidate: r => <b>{r.candidate}</b>, designation: r => r.designation || <span className="muted">—</span>,
    joining_date: r => fmtDate(r.joining_date), issue_date: r => fmtDate(r.issue_date),
    salary: r => (r.salary ? <b>{inr(r.salary)}<span className="muted"> {r.salary_type === 'Per year' ? '/yr' : '/mo'}</span></b> : <span className="muted">—</span>),
    status: r => <span className={'pill ' + (r.status === 'Accepted' ? 'green' : r.status === 'Declined' ? 'red' : r.status === 'Sent' ? 'amber' : 'gray')}>{r.status || 'Draft'}</span> },
  detailFields: ['phone', 'email', 'department', 'joining_date', 'work_location', 'salary', 'salary_type', 'probation', 'work_hours', 'valid_till', 'hr_name', 'status', 'notes'],
  actions: r => [['Print', () => printOfferLetter(r)]],
});

export default function OfferLetters({ base = 'offer_letters' }) {
  const { user } = useAuth();
  return <ListPage resource={base} cfg={make(base !== 'offer_letters', (user && user.name) || '')} />;
}
