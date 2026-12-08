// Frontend alag host par ho to API_BASE me backend ka poora URL do (e.g. 'https://api.example.com/api/')
export const API_BASE = '/api/';
export const COMPANY = 'Amplemind Technologies Pvt Ltd';
export const EMAIL = 'contact@amplemindtechnologies.com';
export const WEBSITE = 'amplemindtechnologies.com';
export const STAGES = ['Lead', 'Contacted', 'Quotation', 'Negotiation', 'Customer', 'Lost'];
export const TASK_STATUS = ['Open', 'In Progress', 'Done'];
export const PRIORITIES = ['High', 'Medium', 'Low'];

// Department-wise login. slug = login page ka link (/<slug>)
// cap = department ki khaas power: 'hr' (staff manage), 'sales' (leads), 'marketing' (campaigns), khali = normal staff
// Har business type ki apni departments hoti hain (School = Teaching Staff ..., Hospital = Doctors ...).
// Ye purani 5 hain (General Business CRM ki). Baaki saari departments server se aati hain (backend/config/departments.js).
export const LEGACY_DEPARTMENTS = [
  { key: 'HR', slug: 'hr', label: 'HR', cap: 'hr', desc: 'Employees, team attendance and salary slips.' },
  { key: 'Developer', slug: 'developer', label: 'Developer', cap: '', desc: 'Your tasks, attendance and salary slips.' },
  { key: 'Trainer', slug: 'trainer', label: 'Trainer', cap: '', desc: 'Your tasks, attendance and salary slips.' },
  { key: 'Digital Marketing', slug: 'digital-marketing', label: 'Digital Marketing', cap: 'marketing', desc: 'Campaigns, your tasks and salary slips.' },
  { key: 'Sales Team', slug: 'sales', label: 'Sales Team', cap: 'sales', desc: 'Your leads, follow-ups and tasks.' },
];

// DEPARTMENTS = saare businesses ki saari departments (sirf login link pehchanne ke liye). Admin ke dropdown / lists
// ke liye apne business ki departments useAuth().crm.departments me milti hain.
export const DEPARTMENTS = [...LEGACY_DEPARTMENTS];
export const deptBySlug = s => DEPARTMENTS.find(d => d.slug === s);
export const deptByKey = k => DEPARTMENTS.find(d => d.key === k);
export const capOf = k => (deptByKey(k) || {}).cap || '';

// App start hone se pehle ek baar chalta hai: server se saari departments le aata hai (3 sec me na aaye to purani 5 se hi chalta hai)
export const loadDepartments = () => {
  const get = fetch(API_BASE + 'auth/departments').then(r => (r.ok ? r.json() : Promise.reject(new Error('departments')))).then(list => {
    if (Array.isArray(list) && list.length) DEPARTMENTS.splice(0, DEPARTMENTS.length, ...list);
  });
  return Promise.race([get, new Promise(r => setTimeout(r, 3000))]).catch(() => {});
};
