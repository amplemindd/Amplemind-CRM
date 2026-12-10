// CRM kis business ka hai (Student / Patient / Guest ...) ye backend se aata hai (/api/auth/crm) aur useAuth().crm me milta hai.
// Jab tak load nahi hota, ye default (General Business) chalta hai.
import { LEGACY_DEPARTMENTS, STAGES } from './config';

export const DEFAULT_CRM = {
  industry: 'general', label: '', emoji: '💼', general: true, name: '',
  terms: { lead: 'Customer', leads: 'Customers', item: 'Product', items: 'Products', who: 'Business name', contact: 'Full name', quote: 'Quotation', quotes: 'Quotations' },
  pay: null,        // Payments page ke naam (null = purane naam)
  itemSpec: null,   // Course / Treatment ... ke extra fields (null = purana Products page)
  enquiry: null,    // Enquiry form ke sawal (null = purana 7 sawal)
  form: null,
  departments: LEGACY_DEPARTMENTS,
  stages: STAGES,
};

// Is CRM ke pipeline stages: [0] naya lead, [4] jeet (admission / booking / sale), [5] haar. Baaki beech ke steps.
export const stageInfo = crm => {
  const all = (crm && crm.stages) || STAGES;
  return { all, first: all[0], won: all[4], lost: all[5], open: all.slice(0, 4), closed: [all[4], all[5], 'Customer', 'Lost'] };
};
export const lc = s => String(s || '').toLowerCase();

// Purane saved CRM me naye naam nahi hote, isliye har jagah default ke saath milate hain
export const termsOf = crm => ({ ...DEFAULT_CRM.terms, ...((crm && crm.terms) || {}) });
export const PAY_DEFAULT = { title: 'Payments', history: 'Payment history', add: 'Add payment plan', noun: 'payment plan', client: 'Client', forWhat: 'For (e.g. Website)', total: 'Total ₹',
  plan: 'Payment plan', plans: ['Full payment', 'Advance + balance', 'Installments', 'Custom plan'], desc: 'Track customer payments and instalments. Auto reminders tell you when an instalment is due.' };
export const payOf = crm => ({ ...PAY_DEFAULT, ...((crm && crm.pay) || {}) });
