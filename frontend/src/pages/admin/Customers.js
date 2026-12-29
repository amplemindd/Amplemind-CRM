import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import LeadDocs from '../../components/LeadDocs';
import ListPage from '../../components/ListPage';
import { useAuth } from '../../components/AuthContext';
import { lc, stageInfo } from '../../industry';
import './leads.css';
import { F, daysFrom, fmtDate, inr, wa } from '../../utils';
import { COMPANY } from '../../config';

const SOURCES = ['Referral', 'Meta campaign', 'Google', 'Website', 'Walk-in', 'Cold call', 'Form link', 'Other'];
const monthKey = () => new Date().toISOString().slice(0, 7);


// ---------- Enquiry form ke sawal (crm.enquiry) se Add form + detail banana ----------
// Link wala form aur "Add" wala form ek hi sawal use karte hain, isliye dono me same fields milte hain.
const TYPE = { text: 'text', phone: 'text', email: 'text', textarea: 'textarea', number: 'number', date: 'date', checkbox: 'text', radio: 'select', select: 'select' };
const uniq = a => Array.from(new Set(a));
const specFields = spec => {
  const out = []; let section = '';
  spec.forEach(q => {
    if (q.type === 'section') { section = q.label; return; }
    if (q.type === 'file' || !q.map) return;
    const o = section ? { section } : {};
    section = '';
    if (q.map === 'product') out.push(F('product', q.label, 'ref', { src: 'products', ...o }));
    else if (q.map === 'lead_source') out.push(F('lead_source', q.label, 'select', { opts: uniq([...(q.options || []), ...SOURCES]), ...o }));
    else {
      const type = TYPE[q.type] || 'text';
      out.push(F(q.map, q.label, type, type === 'select' ? { opts: q.options || [], ...o } : o));
    }
  });
  return out;
};

// Enquiry kab aayi: date + time (created_at "2026-12-29 15:45:00" format me aata hai)
const timeOf = s => { const m = /(\d{2}):(\d{2})/.exec(String(s || '').slice(11)); if (!m) return ''; const h = Number(m[1]); return `${h % 12 || 12}:${m[2]} ${h >= 12 ? 'PM' : 'AM'}`; };
const AV = ['#2557d6', '#1c9a4d', '#b3261e', '#9a5b00', '#6b3fc0', '#0f766e', '#c2410c'];
const avColor = n => AV[[...String(n || '?')].reduce((a, c) => a + c.charCodeAt(0), 0) % AV.length];
const whenCell = r => {
  if (!r.created_at) return <span className="lead-none">—</span>;
  const d = daysFrom(String(r.created_at).slice(0, 10));
  return <div className="lead-when">{d === 0 ? <span className="lead-tag">Today</span> : d === -1 ? <span className="lead-tag">Yesterday</span> : null}<b>{fmtDate(r.created_at)}</b><small>{timeOf(r.created_at)}</small></div>;
};

// Screen ke naam is CRM ke business ke hisaab se badalte hain (Student / Patient / Guest ...). General CRM me purane naam hi rehte hain.
const makeConfig = crm => {
  const t = crm.terms, g = crm.general, L = lc(t.lead), Ls = lc(t.leads);
  const st = stageInfo(crm), STAGES = st.all; // pipeline stages is business ke hisaab se
  const rend = {
    created_at: whenCell,
    business: r => <div className="lead-who"><span className="lead-av" style={{ background: avColor(r.business) }} aria-hidden="true">{String(r.business || '?').trim().charAt(0).toUpperCase()}</span>
      <div className="prim"><b title={r.business}>{r.business || '—'}</b>{r.contact && r.contact !== r.business && <small>{r.contact}</small>}</div></div>,
    product: r => (r.product ? <span className="lead-course" title={r.product}>{r.product}</span> : <span className="lead-none">—</span>),
    value: r => (Number(r.value) > 0 ? inr(r.value) : <span className="lead-none">—</span>),
    followup_date: r => {
      if (!r.followup_date) return <span className="lead-none">—</span>;
      const d = daysFrom(r.followup_date.slice(0, 10)), open = !st.closed.includes(r.stage);
      const cls = open && d < 0 ? 'late' : open && d === 0 ? 'today' : '';
      return <div className={'lead-fu ' + cls}><b>{fmtDate(r.followup_date)}</b>{open && <small>{d < 0 ? `${-d} day${d === -1 ? '' : 's'} overdue` : d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : `In ${d} days`}</small>}</div>;
    },
  };
  const base = {
    actionsMenu: true, // View / WhatsApp / Edit / Delete ek ⋮ menu me
    noun: g ? 'lead' : L, primary: 'business', secondary: r => r.contact, badges: ['stage', 'temperature'], required: ['business'],
    title: g ? 'Customers & leads' : `${t.leads} & enquiries`,
    desc: g ? 'Manage prospects, track conversations and grow customer relationships.' : `Manage ${Ls}, track conversations and follow-ups, and turn enquiries into admissions, bookings and sales.`,
    addLabel: g ? 'Add lead' : `Add ${L}`,
    tabs: [[g ? 'All leads' : `All ${Ls}`, () => true], ...STAGES.map(s => [s, r => r.stage === s])],
    filters: [{ field: 'temperature', label: 'Temperature', opts: ['Hot', 'Warm', 'Cold'] }, { field: 'lead_source', label: 'Source', opts: SOURCES }, { field: 'product', label: t.item }, { field: 'city', label: 'City' }],
    period: { field: 'created_at' },
    cards: rows => [
      [g ? 'Total leads' : `Total ${Ls}`, rows.length, true, 'users', 'blue'],
      ['New this month', rows.filter(r => String(r.created_at || '').slice(0, 7) === monthKey()).length, true, 'plus', 'violet'],
      [g ? 'Hot leads' : `Hot ${Ls}`, rows.filter(r => r.temperature === 'Hot' && !st.closed.includes(r.stage)).length, true, 'bell', 'red'],
      ['Follow-ups due', rows.filter(r => r.followup_date && daysFrom(r.followup_date.slice(0, 10)) <= 0 && !st.closed.includes(r.stage)).length, true, 'calendar', 'amber'],
      ['Converted', rows.filter(r => r.stage === st.won).length, true, 'check', 'green'],
    ],
    fields: [F('business', t.who), F('contact', t.contact || 'Contact person'), F('phone', 'Phone'), F('city', 'City'),
      F('product', t.item, 'ref', { src: 'products' }), F('stage', 'Stage', 'select', { opts: STAGES, def: () => st.first }),
      F('temperature', 'Temperature', 'select', { opts: ['Hot', 'Warm', 'Cold'] }),
      F('lead_source', 'Lead source', 'select', { opts: SOURCES }), F('referred_by', 'Referred by', 'text', { hint: 'If the lead came by a referral, who referred them?' }), F('value', g ? 'Lead value ₹' : 'Expected value ₹', 'money'),
      F('due', 'Amount due ₹', 'money'), F('followup_date', 'Next follow-up', 'date'), F('renewal_date', 'Renewal date', 'date'), F('notes', 'Notes', 'textarea'),
      F('email', 'Email', 'text', { section: 'More details' }), F('whatsapp', 'WhatsApp number'), F('designation', 'Designation'), F('state', 'State'),
      F('address', 'Address', 'textarea'), F('gst_no', 'GST number'), F('website', 'Website / social link'), F('business_type', 'Business type'),
      F('requirement', 'Requirement', 'textarea'), F('budget', 'Budget'), F('timeline', 'Timeline'), F('best_time', 'Best time to call')],
    cols: ['business', 'phone', 'city', 'product', 'created_at', 'stage', 'temperature', 'value', 'followup_date'],
    detailFields: ['created_at', 'phone', 'whatsapp', 'email', 'designation', 'city', 'state', 'address', 'business_type', 'gst_no', 'website', 'product', 'requirement', 'budget', 'timeline', 'best_time',
      'lead_source', 'referred_by', 'value', 'due', 'followup_date', 'renewal_date', 'notes'],
    labels: { created_at: 'Enquiry time', business: t.who, contact: t.contact || 'Contact person', product: t.item, lead_source: 'Lead source', referred_by: 'Referred by', temperature: 'Temp.', followup_date: 'Follow-up', whatsapp: 'WhatsApp', gst_no: 'GST number', business_type: 'Business type',
      best_time: 'Best time to call', website: 'Website / social' },
    tableClass: 'leads',
    render: { ...rend, phone: r => <div className="prim"><span>{r.phone || '—'}</span>{r.city && <small className="only-narrow">{r.city}</small>}</div> },
    actions: r => [['WhatsApp', () => wa(r.whatsapp || r.phone, `Hi ${r.contact || r.business || ''}, this is ${crm.name || COMPANY}. `)]],
    detailExtra: r => <LeadDocs row={r} />,
  };
  if (g || !crm.enquiry) return base;

  // ---------- Business ke hisaab se enquiry fields ----------
  const sf = specFields(crm.enquiry), have = new Set(sf.map(f => f.name));
  const internal = [
    F('stage', 'Stage', 'select', { opts: STAGES, def: () => st.first, section: 'Follow-up & status' }),
    F('temperature', 'Temperature', 'select', { opts: ['Hot', 'Warm', 'Cold'] }),
    ...(have.has('lead_source') ? [] : [F('lead_source', 'Lead source', 'select', { opts: SOURCES })]),
    ...(have.has('referred_by') ? [] : [F('referred_by', 'Referred by', 'text', { hint: 'If the lead came by a referral, who referred them?' })]),
    F('value', 'Expected value ₹', 'money'), F('due', 'Amount due ₹', 'money'), F('followup_date', 'Next follow-up', 'date'), F('renewal_date', 'Renewal date', 'date'), F('notes', 'Notes', 'textarea'),
  ];
  const labels = { ...base.labels, ...Object.fromEntries(sf.map(f => [f.name, f.label])) };
  const hasCity = have.has('city');
  const srcOpts = (sf.find(f => f.name === 'lead_source') || {}).opts || SOURCES;
  return {
    ...base,
    filters: [{ field: 'temperature', label: 'Temperature', opts: ['Hot', 'Warm', 'Cold'] }, { field: 'lead_source', label: 'Source', opts: srcOpts }, { field: 'product', label: labels.product || t.item }, ...(hasCity ? [{ field: 'city', label: 'City' }] : [])],
    fields: [...sf, ...internal],
    addFields: sf, addDefaults: { stage: st.first, temperature: 'Warm' }, // Add form me sirf enquiry ke sawal; baaki (stage, follow-up ...) Edit me
    cols: ['business', 'phone', ...(hasCity ? ['city'] : []), 'product', 'created_at', 'stage', 'temperature', 'value', 'followup_date'],
    detailFields: ['created_at', ...sf.map(f => f.name).filter(k => k !== 'business'), ...internal.map(f => f.name).filter(k => k !== 'stage' && !have.has(k))],
    labels,
    tableClass: 'leads',
    render: { ...rend, phone: r => <div className="prim"><span>{r.phone || '—'}</span>{r.city && <small className="only-narrow">{r.city}</small>}</div> },
  };
};

export default function Customers() {
  const nav = useNavigate();
  const { crm } = useAuth();
  const cfg = useMemo(() => ({ ...makeConfig(crm), headerActions: () => [['Form link', () => nav('/admin/lead-links'), 'send']] }), [nav, crm]);
  return <ListPage resource="customers" cfg={cfg} />;
}
