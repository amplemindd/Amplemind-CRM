import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import ListPage from '../../components/ListPage';
import { useAuth } from '../../components/AuthContext';
import { lc, termsOf } from '../../industry';
import { COMPANY } from '../../config';
import { printQuotation } from '../../printA4';
import { itemsOf } from '../../quote';
import { fmtDate, inr, today, wa } from '../../utils';

const STATUS = ['Draft', 'Sent', 'Accepted', 'Rejected'];
const summary = r => itemsOf(r).filter(i => i.name).slice(0, 2).map(i => i.name).join(', ');

const make = (nav, crm) => {
  const T = termsOf(crm), Q = T.quote, Qs = T.quotes, q = lc(Q), qs = lc(Qs);
  return {
  noun: q, primary: 'no', secondary: r => r.client, badges: ['status'],
  title: Qs, desc: crm.general ? 'Create, manage and track price quotations for your customers.' : `Create, manage and track ${qs} for your ${lc(T.leads)}.`, addLabel: `Create ${q}`,
  onAdd: () => nav('/admin/quotations/new'), onEdit: r => nav('/admin/quotations/' + r.id),
  tabs: [['All', () => true], ...STATUS.map(s => [s, r => r.status === s])],
  filters: [{ field: 'status', label: 'Status', opts: STATUS }],
  period: { field: 'qdate' },
  cards: rows => [
    [`Total ${qs}`, rows.length, true, 'file', 'blue'],
    ['Sent', rows.filter(r => r.status === 'Sent').length, true, 'arrow', 'violet'],
    ['Pending (draft)', rows.filter(r => r.status === 'Draft').length, true, 'clock', 'amber'],
    ['Accepted', rows.filter(r => r.status === 'Accepted').length, true, 'check', 'green'],
    ['Rejected', rows.filter(r => r.status === 'Rejected').length, true, 'x', 'red'],
  ],
  fields: [{ name: 'no', label: `${Q} no.` }, { name: 'client', label: crm.general ? 'Client' : T.who }, { name: 'qdate', label: 'Date', type: 'date' },
    { name: 'valid_till', label: 'Valid till', type: 'date' }, { name: 'total', label: 'Total', type: 'money' }],
  cols: ['no', 'client', 'items', 'total', 'valid_till', 'status'],
  labels: { no: `${Q} no.`, client: crm.general ? 'Client' : T.who, items: 'Items / description', total: 'Amount (₹)', valid_till: 'Validity', client_phone: 'Phone', subtotal: 'Subtotal (₹)', discount_pct: 'Extra discount (%)', gst_amount: 'GST (₹)' },
  render: { client: r => <b>{r.client}</b>, no: r => <b style={{ color: 'var(--primary)' }}>{r.no}</b>, items: r => <span className="muted">{summary(r) || '—'}</span>,
    subtotal: r => inr(r.subtotal), gst_amount: r => (r.gst_amount ? inr(r.gst_amount) : '—'), discount_pct: r => (r.discount_pct ? r.discount_pct + '%' : '—') },
  detailFields: ['client', 'client_phone', 'qdate', 'valid_till', 'subtotal', 'discount_pct', 'gst_amount', 'total', 'notes'],
  csv: { items: r => summary(r) },
  // Import: ek quotation = ek item. Total / GST server par items se nikalta hai (GST % khali ho to GST nahi lagta)
  import: {
    fields: [{ name: 'client', label: crm.general ? 'Client' : T.who }, { name: 'client_phone', label: 'Phone' }, { name: 'qdate', label: 'Date', type: 'date', def: () => today() },
      { name: 'valid_till', label: 'Valid till', type: 'date' }, { name: 'item', label: 'Item / service' }, { name: 'amount', label: 'Amount (₹)', type: 'money' },
      { name: 'gst_percent', label: 'GST %', type: 'number' }, { name: 'status', label: 'Status', type: 'select', opts: STATUS, def: () => 'Draft' }, { name: 'notes', label: 'Notes', type: 'textarea' }],
    required: ['client', 'amount'], noDup: true,
    transform: d => {
      const { item, amount, gst_percent: g, ...rest } = d; const gst = Number(g) || 0;
      return { ...rest, items_json: JSON.stringify([{ name: item || 'Services', desc: '', qty: 1, rate: Number(amount) || 0, disc: 0 }]), gst_on: gst > 0 ? 1 : 0, gst_rate: gst || 18 };
    },
  },
  actions: r => [
    ['Print', () => printQuotation(r)],
    ['WhatsApp', () => wa(r.client_phone, `Hello ${r.contact || r.client}, ${q} ${r.no} from ${crm.name || COMPANY}. Total: ${inr(r.total)}. Valid till ${fmtDate(r.valid_till)}.`)],
  ],
  };
};

export default function Quotations() {
  const nav = useNavigate();
  const { crm } = useAuth();
  const cfg = useMemo(() => make(nav, crm), [nav, crm]);
  return <ListPage resource="quotations" cfg={cfg} />;
}
