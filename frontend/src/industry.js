// CRM kis business ka hai (Student / Patient / Guest ...) ye backend se aata hai (/api/auth/crm) aur useAuth().crm me milta hai.
// Jab tak load nahi hota, ye default (General Business) chalta hai.
import { LEGACY_DEPARTMENTS, STAGES } from './config';

export const DEFAULT_CRM = {
  industry: 'general', label: '', emoji: '💼', general: true, name: '',
  terms: { lead: 'Customer', leads: 'Customers', item: 'Product', items: 'Products', who: 'Business name', contact: 'Full name' },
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
