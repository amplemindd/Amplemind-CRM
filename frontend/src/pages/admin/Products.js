import { useMemo } from 'react';
import ListPage from '../../components/ListPage';
import { api } from '../../api';
import { useAuth } from '../../components/AuthContext';
import { lc } from '../../industry';
import { F } from '../../utils';

const LOW = 5; // is se kam stock = low stock

// "Add standard courses" button: us business ke standard items jodta hai (jo pehle se hain unhe nahi chhuta). Delete / edit hamesha ho sakta hai.
const defaultsAction = (crm, Is) => (rows, reload, ui) => (crm.general ? [] : [[`Add standard ${Is}`, async () => {
  try {
    const r = await api('POST', 'products/defaults');
    ui.toast(r.added ? `${r.added} ${Is} added` : `All standard ${Is} are already in the list`);
    reload();
  } catch (e) { ui.toast(e.message, 'err'); }
}, 'plus']]);

// Is page ka naam aur fields business ke hisaab se badalte hain: Products / Courses / Treatments / Rooms ...
// Course (IT institute): Course name, Duration, Fees, Course code, Category, Mode, Technology, Course status, Trainer
const makeConfig = crm => {
  const t = crm.terms, g = crm.general, I = lc(t.item), Is = lc(t.items), sp = crm.itemSpec;

  // ---------- Purana General Business CRM (koi badlav nahi) ----------
  if (g || !sp) {
    return {
      noun: g ? 'product' : I, primary: 'name', secondary: r => r.description, badges: ['status'], required: ['name'],
      title: t.items, desc: g ? 'Manage your product catalogue, pricing and stock for sales and quotations.' : `Manage your ${Is} and their fees / prices. These also appear as choices in your enquiry forms.`,
      addLabel: `Add ${I}`, headerActions: defaultsAction(crm, Is),
      filters: [{ field: 'category', label: 'Category' }, { field: 'status', label: 'Status', opts: ['Active', 'Inactive'] }],
      cards: rows => [
        [`Total ${Is}`, rows.length, true, 'box', 'blue'],
        [`Active ${Is}`, rows.filter(r => (r.status || 'Active') === 'Active').length, true, 'check', 'green'],
        ['Low stock', rows.filter(r => r.stock !== null && r.stock !== undefined && r.stock > 0 && r.stock <= LOW).length, true, 'bell', 'amber'],
        ['Out of stock', rows.filter(r => r.stock !== null && r.stock !== undefined && r.stock <= 0).length, true, 'x', 'red'],
        ['Categories', new Set(rows.map(r => r.category).filter(Boolean)).size, true, 'columns', 'violet'],
      ],
      fields: [F('name', `${t.item} name`), F('category', 'Category'), F('sku', 'SKU / code'), F('price', g ? 'Price (₹)' : 'Fees / price (₹)', 'money'),
        F('stock', 'Stock (leave blank for services)', 'number'), F('status', 'Status', 'select', { opts: ['Active', 'Inactive'], def: () => 'Active' }),
        F('description', 'Description', 'textarea')],
      cols: ['name', 'category', 'sku', 'price', 'stock', 'status'],
      labels: { sku: 'SKU / Code', price: g ? 'Price (₹)' : 'Fees / price (₹)' },
      render: { stock: r => (r.stock === null || r.stock === undefined ? <span className="muted">—</span> : <span className={r.stock <= 0 ? 'late' : ''}>{r.stock}</span>) },
    };
  }

  // ---------- Business ke hisaab se fields ----------
  const ex = sp.extra.map(e => F(e.key, e.label, e.type === 'select' ? 'select' : 'text', e.type === 'select' ? { opts: e.options } : { hint: e.hint }));
  const by = Object.fromEntries(ex.map(e => [e.name, e]));
  const first = sp.statuses[0];
  const fields = [
    F('name', `${t.item} name`),
    ...(by.f1 ? [by.f1] : []),
    F('price', sp.fees, 'money'),
    F('sku', sp.code),
    F('category', 'Category'),
    ...['f2', 'f3'].filter(k => by[k]).map(k => by[k]),
    F('status', sp.statusLabel, 'select', { opts: sp.statuses, def: () => first }),
    ...['f4', 'f5', 'f6'].filter(k => by[k]).map(k => by[k]),
    ...(sp.noStock ? [] : [F('stock', 'Stock (leave blank for services)', 'number')]),
    F('description', 'Description', 'textarea'),
  ];
  const labels = { sku: sp.code, price: sp.fees, status: sp.statusLabel, ...Object.fromEntries(sp.extra.map(e => [e.key, e.label])) };
  const third = sp.statuses.includes('Upcoming') ? 'Upcoming' : sp.statuses[sp.statuses.length - 1];
  return {
    noun: I, primary: 'name', secondary: r => r.description, badges: ['status'], required: ['name'],
    title: t.items, desc: `Manage your ${Is} and their fees / prices. These also appear as choices in your enquiry forms.`,
    addLabel: `Add ${I}`, headerActions: defaultsAction(crm, Is),
    filters: [{ field: 'category', label: 'Category' }, { field: 'status', label: sp.statusLabel, opts: sp.statuses }],
    cards: rows => [
      [`Total ${Is}`, rows.length, true, 'box', 'blue'],
      [`${first} ${Is}`, rows.filter(r => (r.status || first) === first).length, true, 'check', 'green'],
      [`${third} ${Is}`, rows.filter(r => r.status === third).length, true, 'bell', 'amber'],
      ['Categories', new Set(rows.map(r => r.category).filter(Boolean)).size, true, 'columns', 'violet'],
      ['Average price', rows.length ? Math.round(rows.reduce((a, r) => a + (+r.price || 0), 0) / rows.length) : 0, false, 'rupee', 'blue'],
    ],
    fields,
    cols: ['name', 'category', 'sku', 'price', ...['f1', 'f2'].filter(k => by[k]), 'status'],
    labels,
    detailFields: fields.map(f => f.name).filter(k => k !== 'name'),
    render: sp.noStock ? {} : { stock: r => (r.stock === null || r.stock === undefined ? <span className="muted">—</span> : <span className={r.stock <= 0 ? 'late' : ''}>{r.stock}</span>) },
  };
};

export default function Products() {
  const { crm } = useAuth();
  const cfg = useMemo(() => makeConfig(crm), [crm]);
  return <ListPage resource="products" cfg={cfg} />;
}
