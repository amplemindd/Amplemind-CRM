export const API_BASE = '/api/';
export const COMPANY = 'Amplemind Technologies Pvt Ltd';
export const EMAIL = 'contact@amplemindtechnologies.com';
export const WEBSITE = 'amplemindtechnologies.com';
export const STAGES = ['Lead', 'Contacted', 'Quotation', 'Negotiation', 'Customer', 'Lost'];
export const TASK_STATUS = ['Open', 'In Progress', 'Done'];
export const PRIORITIES = ['High', 'Medium', 'Low'];

export const LEGACY_DEPARTMENTS = [
  { key: 'HR', slug: 'hr', label: 'HR', cap: 'hr', desc: 'Employees, team attendance and salary slips.' },
  { key: 'Developer', slug: 'developer', label: 'Developer', cap: '', desc: 'Your tasks, attendance and salary slips.' },
  { key: 'Trainer', slug: 'trainer', label: 'Trainer', cap: '', desc: 'Your tasks, attendance and salary slips.' },
  { key: 'Digital Marketing', slug: 'digital-marketing', label: 'Digital Marketing', cap: 'marketing', desc: 'Campaigns, your tasks and salary slips.' },
  { key: 'Sales Team', slug: 'sales', label: 'Sales Team', cap: 'sales', desc: 'Your leads, follow-ups and tasks.' },
];

export const DEPARTMENTS = [...LEGACY_DEPARTMENTS];
export const deptBySlug = s => DEPARTMENTS.find(d => d.slug === s);
export const deptByKey = k => DEPARTMENTS.find(d => d.key === k);
export const capOf = k => (deptByKey(k) || {}).cap || '';

export const loadDepartments = () => {
  const get = fetch(API_BASE + 'auth/departments').then(r => (r.ok ? r.json() : Promise.reject(new Error('departments')))).then(list => {
    if (Array.isArray(list) && list.length) DEPARTMENTS.splice(0, DEPARTMENTS.length, ...list);
  });
  return Promise.race([get, new Promise(r => setTimeout(r, 3000))]).catch(() => {});
};
