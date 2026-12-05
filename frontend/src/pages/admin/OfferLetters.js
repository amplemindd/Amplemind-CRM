import ListPage from '../../components/ListPage';
import { DEPARTMENTS } from '../../config';
import { printOfferLetter } from '../../printA4';
import { F, fmtDate, inr, today } from '../../utils';

const STATUS = ['Draft', 'Sent', 'Accepted', 'Declined'];
const thisMonth = () => today().slice(0, 7);

// Har line PDF me ek bullet banti hai. Ye default text edit kar sakte ho (form me), har role ke hisaab se badlo.
const D_DURATION = "Your initial employment period will be subject to the company's policies and terms of employment. During the initial period, your technical performance, communication, discipline, teamwork, problem-solving ability, and overall contribution will be evaluated.";
const D_ROLES = [
  'Develop, maintain, test, and enhance full-stack web and application solutions assigned by the development team.',
  'Work across frontend, backend, database, API, and deployment layers as required by project needs.',
  'Develop responsive and user-friendly web interfaces using React.js and Next.js.',
  'Contribute to cross-platform mobile application development using React Native.',
  'Develop and integrate REST APIs and backend services using technologies such as Java, Spring Boot, Python, Fast API, or other project-specific frameworks.',
  'Work with SQL, PostgreSQL, MongoDB, and related database technologies for application development and data management.',
  'Assist with authentication, authorization, API security, database connectivity, and application functionality.',
  'Use AWS services and cloud deployment practices as required for application hosting, environments, storage, monitoring, and related infrastructure tasks.',
  'Participate in debugging, testing, code review, deployment, and maintenance of live projects.',
  'Build and maintain admin panels, dashboards, business modules, and application workflows as assigned.',
  'Collaborate with senior developers, project teams, and management to understand requirements and deliver assigned tasks.',
  'Maintain clean, readable, documented, secure, and maintainable code following company development standards.',
  'Use tools and version-control systems such as VS Code, Eclipse, Git, and GitHub as required.',
  'Prepare and maintain technical documentation and provide regular updates on assigned tasks, progress, issues, and completed work.',
  'Follow company development practices, security requirements, professional standards, and confidentiality policies.',
].join('\n');
const D_TECH = ['Frontend: React.js, Next.js, HTML5, CSS, Bootstrap', 'Mobile: React Native', 'Backend: Java, Spring Boot, Python, Fast API, JDBC, JSP, Servlets',
  'Database: SQL, PostgreSQL, MongoDB', 'Cloud: AWS', 'Tools: VS Code, Eclipse, Git, GitHub'].join('\n');
const D_INCR = ['Salary Increment: An increment of Rs. 2,000/- after every 2 months, based on performance, until the salary reaches a maximum of Rs. 16,000/- per month.',
  'Any additional incentive or performance-linked benefit, if applicable, will be communicated by management separately.'].join('\n');
const D_TERMS = ['You are expected to maintain punctuality, discipline, professional conduct, and a collaborative working environment.',
  'All company, client, project, employee, and technical information must be kept confidential.',
  "You are required to follow the company's rules, policies, development practices, and procedures.",
  'Your employment will be subject to satisfactory performance and organizational requirements.',
  'Any changes in salary, designation, responsibilities, or employment terms will be communicated by management as applicable.'].join('\n');

// base = 'offer_letters' (admin) ya 'hr/offer_letters' (HR login)
const make = () => ({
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
    responsibilities: 'Roles & responsibilities', technologies: 'Technology & project exposure', increment: 'Incentive & increment', terms: 'General terms',
    duration: 'Employment duration', signatory: 'Signatory name', signatory_title: 'Signatory designation' },
  fields: [F('candidate', 'Candidate name', 'text'), F('phone', 'Phone'), F('email', 'Email'), F('address', 'Candidate address (city, state)', 'textarea'),
    F('designation', 'Designation', 'text', { section: 'Job details', hint: 'Example: Full Stack Developer' }), F('department', 'Department', 'select', { opts: DEPARTMENTS.map(d => d.label) }),
    F('joining_date', 'Joining date', 'date', { def: () => today() }), F('issue_date', 'Offer date', 'date', { def: () => today() }),
    F('salary', 'Salary ₹', 'money', { section: 'Salary' }), F('salary_type', 'Salary is', 'select', { opts: ['Per month', 'Per year'], def: () => 'Per month' }),
    F('duration', 'Employment duration', 'textarea', { section: 'Letter content', def: () => D_DURATION }),
    F('responsibilities', 'Roles & responsibilities (one point per line)', 'textarea', { def: () => D_ROLES }),
    F('technologies', 'Technology & project exposure (one point per line)', 'textarea', { def: () => D_TECH }),
    F('increment', 'Incentive & salary increment (one point per line)', 'textarea', { def: () => D_INCR }),
    F('terms', 'General terms & conditions (one point per line)', 'textarea', { def: () => D_TERMS }),
    F('signatory', 'Signatory name (Warm Regards)', 'text', { section: 'Signature', def: () => 'Sunny Mate' }),
    F('signatory_title', 'Signatory designation', 'text', { def: () => 'CEO & Founder' }),
    F('status', 'Status', 'select', { opts: STATUS, def: () => 'Draft' })],
  cols: ['candidate', 'designation', 'joining_date', 'salary', 'status', 'issue_date'],
  render: { candidate: r => <b>{r.candidate}</b>, designation: r => r.designation || <span className="muted">—</span>,
    joining_date: r => fmtDate(r.joining_date), issue_date: r => fmtDate(r.issue_date),
    salary: r => (r.salary ? <b>{inr(r.salary)}<span className="muted"> {r.salary_type === 'Per year' ? '/yr' : '/mo'}</span></b> : <span className="muted">—</span>),
    status: r => <span className={'pill ' + (r.status === 'Accepted' ? 'green' : r.status === 'Declined' ? 'red' : r.status === 'Sent' ? 'amber' : 'gray')}>{r.status || 'Draft'}</span> },
  detailFields: ['phone', 'email', 'department', 'joining_date', 'salary', 'salary_type', 'signatory', 'signatory_title', 'status'],
  actions: r => [['Print', () => printOfferLetter(r)]],
});

export default function OfferLetters({ base = 'offer_letters' }) {
  return <ListPage resource={base} cfg={make()} />;
}