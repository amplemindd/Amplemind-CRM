import { useEffect } from 'react';
import { useAuth } from '../../components/AuthContext';
import { HR_SIGS, HR_SIG_STATE, loadHrSigs } from '../../hrSign';
import ListPage from '../../components/ListPage';
import { DEPARTMENTS } from '../../config';
import { fillOffer } from '../../offerTemplates';
import { printOfferLetter } from '../../printA4';
import { F, fmtDate, inr, today } from '../../utils';

const STATUS = ['Draft', 'Sent', 'Accepted', 'Declined'];
const thisMonth = () => today().slice(0, 7);

// base = 'offer_letters' (admin) ya 'hr/offer_letters' (HR login)
const make = (hr = false, me = '') => ({
  noun: 'offer letter', primary: 'candidate', secondary: r => r.designation, required: ['candidate', 'designation'],
  title: 'Offer letters', desc: 'Create offer letters for new joiners and print them as PDF.', addLabel: 'Create offer letter',
  filters: [{ field: 'status', label: 'Status' }, { field: 'designation', label: 'Designation' }],
  cards: rows => [
    ['Total offers', rows.length, true, 'file', 'blue'],
    ['This month', rows.filter(r => String(r.issue_date || r.created_at || '').slice(0, 7) === thisMonth()).length, true, 'calendar', 'green'],
    ['Sent', rows.filter(r => r.status === 'Sent').length, true, 'send', 'amber'],
    ['Accepted', rows.filter(r => r.status === 'Accepted').length, true, 'check', 'violet'],
  ],
  labels: { candidate: 'Candidate', joining_date: 'Joining date', issue_date: 'Offer date', salary: 'Salary', salary_type: 'Salary type',
    responsibilities: 'Roles & responsibilities', technologies: 'Technology / tools exposure', increment: 'Incentive & increment', terms: 'General terms',
    duration: 'Employment duration', signatory: 'Signatory name', hr_name: 'HR name', signatory_title: 'Signatory designation' },
  fields: [F('candidate', 'Candidate name', 'text'), F('phone', 'Phone'), F('email', 'Email'), F('address', 'Candidate address (city, state)', 'textarea'),
    F('designation', 'Designation', 'text', { section: 'Job details', hint: 'Example: Full Stack Developer, Trainer, Sales Executive' }),
    F('department', 'Department (fills the letter text)', 'select', { opts: DEPARTMENTS.map(d => d.label), fill: fillOffer, hint: 'Choose Developer, Trainer, Sales Team or Digital Marketing: the roles, technology / tools, increment and terms below fill automatically. You can edit them.' }),
    F('joining_date', 'Joining date', 'date', { def: () => today() }), F('issue_date', 'Offer date', 'date', { def: () => today() }),
    F('salary', 'Salary ₹', 'money', { section: 'Salary' }), F('salary_type', 'Salary is', 'select', { opts: ['Per month', 'Per year'], def: () => 'Per month' }),
    F('duration', 'Employment duration', 'textarea', { section: 'Letter content', rows: 4 }),
    F('responsibilities', 'Roles & responsibilities (one point per line)', 'textarea', { rows: 8 }),
    F('exposure_title', 'Heading for the next box', 'text', { hint: 'Example: Technology & Project Exposure / Training Areas & Exposure / Sales Areas & Tools' }),
    F('technologies', 'Technology / tools exposure (one point per line)', 'textarea', { rows: 6 }),
    F('increment', 'Incentive & salary increment (one point per line)', 'textarea', { rows: 4 }),
    F('terms', 'General terms & conditions (one point per line)', 'textarea', { rows: 5 }),
    F('hr_name', 'HR name (signature shown on the PDF)', 'ref', { section: 'Signature', src: hr ? 'hr/employees' : 'employees', where: x => x.department === 'HR', def: () => (hr ? me : ''), hint: 'The HR signature added in the employee profile appears automatically on the offer letter.' }),
    F('signatory', 'Signatory name (Warm Regards)', 'text', { section: 'Signature', def: () => 'Sunny Mate' }),
    F('signatory_title', 'Signatory designation', 'text', { def: () => 'CEO & Founder' }),
    F('status', 'Status', 'select', { opts: STATUS, def: () => 'Draft' })],
  cols: ['candidate', 'designation', 'joining_date', 'salary', 'status', 'issue_date'],
  render: { candidate: r => <b>{r.candidate}</b>, designation: r => r.designation || <span className="muted">—</span>,
    joining_date: r => fmtDate(r.joining_date), issue_date: r => fmtDate(r.issue_date),
    salary: r => (r.salary ? <b>{inr(r.salary)}<span className="muted"> {r.salary_type === 'Per year' ? '/yr' : '/mo'}</span></b> : <span className="muted">—</span>),
    status: r => <span className={'pill ' + (r.status === 'Accepted' ? 'green' : r.status === 'Declined' ? 'red' : r.status === 'Sent' ? 'amber' : 'gray')}>{r.status || 'Draft'}</span> },
  detailFields: ['phone', 'email', 'department', 'joining_date', 'salary', 'salary_type', 'signatory', 'signatory_title', 'hr_name', 'status'],
  actions: (r, load, ui) => [['Print', () => {
    if (!Object.keys(HR_SIGS).length) ui.toast(HR_SIG_STATE.error ? 'HR signature could not be loaded: ' + HR_SIG_STATE.error : 'No HR signature is saved yet. Open Employees, edit the HR and add the HR signature.', 'err');
    printOfferLetter(r);
  }]],
});

export default function OfferLetters({ base = 'offer_letters' }) {
  const { user } = useAuth();
  const hr = base !== 'offer_letters';
  useEffect(() => { loadHrSigs(hr ? 'hr/employees' : 'employees'); }, [hr]);
  return <ListPage resource={base} cfg={make(hr, (user && user.name) || '')} />;
}