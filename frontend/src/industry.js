import { LEGACY_DEPARTMENTS, STAGES } from './config';

export const DEFAULT_CRM = {
  industry: 'general', label: '', emoji: '💼', general: true, name: '',
  terms: { lead: 'Customer', leads: 'Customers', item: 'Product', items: 'Products', who: 'Business name', contact: 'Full name', quote: 'Quotation', quotes: 'Quotations' },
  pay: null,
  itemSpec: null,
  enquiry: null,
  form: null,
  departments: LEGACY_DEPARTMENTS,
  stages: STAGES,
};

export const stageInfo = crm => {
  const all = (crm && crm.stages) || STAGES;
  return { all, first: all[0], won: all[4], lost: all[5], open: all.slice(0, 4), closed: [all[4], all[5], 'Customer', 'Lost'] };
};
export const lc = s => String(s || '').toLowerCase();

export const termsOf = crm => ({ ...DEFAULT_CRM.terms, ...((crm && crm.terms) || {}) });
export const PAY_DEFAULT = { title: 'Payments', history: 'Payment history', add: 'Add payment plan', noun: 'payment plan', client: 'Client', forWhat: 'For (e.g. Website)', total: 'Total ₹',
  plan: 'Payment plan', plans: ['Full payment', 'Advance + balance', 'Installments', 'Custom plan'], desc: 'Track customer payments and instalments. Auto reminders tell you when an instalment is due.' };
export const payOf = crm => ({ ...PAY_DEFAULT, ...((crm && crm.pay) || {}) });
