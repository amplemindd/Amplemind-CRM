import { useMemo } from 'react';
import ListPage from '../../components/ListPage';
import { useAuth } from '../../components/AuthContext';
import { lc } from '../../industry';
import { F } from '../../utils';

const LOW = 5; // is se kam stock = low stock

// Is page ka naam business ke hisaab se badalta hai: Products / Courses / Treatments / Rooms ...
const makeConfig = crm => {
  const t = crm.terms, g = crm.general, I = lc(t.item), Is = lc(t.items);
  return {
    noun: g ? 'product' : I, primary: 'name', secondary: r => r.description, badges: ['status'], required: ['name'],
    title: t.items, desc: g ? 'Manage your product catalogue, pricing and stock for sales and quotations.' : `Manage your ${Is} and their fees / prices. These also appear as choices in your enquiry forms.`,
    addLabel: `Add ${I}`,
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
};

export default function Products() {
  const { crm } = useAuth();
  const cfg = useMemo(() => makeConfig(crm), [crm]);
  return <ListPage resource="products" cfg={cfg} />;
}
