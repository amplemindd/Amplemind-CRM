// CRM kis business ka hai (Student / Patient / Guest ...) ye backend se aata hai (/api/auth/crm) aur useAuth().crm me milta hai.
// Jab tak load nahi hota, ye default (General Business) chalta hai.
import { LEGACY_DEPARTMENTS } from './config';

export const DEFAULT_CRM = {
  industry: 'general', label: '', emoji: '💼', general: true, name: '',
  terms: { lead: 'Customer', leads: 'Customers', item: 'Product', items: 'Products', who: 'Business name', contact: 'Full name' },
  form: null,
  departments: LEGACY_DEPARTMENTS,
};
export const lc = s => String(s || '').toLowerCase();
