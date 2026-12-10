import { useEffect, useState } from 'react';
import { api } from '../../api';
import { useAuth } from '../../components/AuthContext';
import Icon from '../../components/Icon';
import { useUI } from '../../components/UI';
import { brand } from '../../company';
import BuilderForm from '../public/BuilderForm';
import './formbuilder.css';

// Customer ke liye form: sirf 7 sawal (+ Product = Others chunne par ek requirement box) (Business name, Full name, Phone, City, State, Product, Email).
// Product dropdown me Products page ke naam + aakhir me "Others".
// Baaki internal fields (Stage, Temperature, Lead value, Follow-up) customer ko nahi dikhte, lead banne par apne aap set hote hain.
const OTHERS_WHEN = { id: 'f_product', value: 'Others' };
const buildFields = (products, crm) => {
  const q = (map, type, label, x = {}) => ({ id: 'f_' + map, type, label, help: '', required: false, options: [], map, ...x });
  const sec = (id, label, help = '') => ({ id: 'f_' + id, type: 'section', label, help, required: false, options: [], map: '' });
  const options = [...products.filter(p => p !== 'Others').slice(0, 29), 'Others']; // dropdown me max 30 option, isliye 29 + Others
  const t = crm.terms;
  const I = String(t.item || 'product').toLowerCase();
  // "Others" chunne par client ko ek alag khali page khulta hai (BuilderForm.js), jahan wo apna khud ka option type karta hai.
  // Jo type kare wo lead ke Requirement me jata hai aur Customers list me "Others - <jo likha>" dikhta hai.
  const others = [
    { ...sec('others', `Tell us which ${I} you want`, `You chose Others. Please type the ${I} you are looking for.`), showWhen: OTHERS_WHEN },
    q('requirement', 'text', `Type the ${I} you want`, { required: true, help: 'Example: Advanced Excel with VBA', showWhen: OTHERS_WHEN }),
    { id: 'f_others_more', type: 'textarea', label: 'Anything else you want to tell us? (optional)', help: '', required: false, options: [], map: '', showWhen: OTHERS_WHEN },
  ];

  // Purana General CRM: wahi 7 sawal
  if (crm.general) return [
    sec('you', 'Your details', 'We will use these details to contact you.'),
    q('business', 'text', 'Business name', { required: true, help: 'Example: Sharma Traders' }),
    q('contact', 'text', 'Full name', { required: true, help: 'Example: Rahul Sharma' }),
    q('phone', 'phone', 'Phone number', { required: true, help: 'We will call or WhatsApp you on this number. Example: 98765 43210' }),
    q('city', 'text', 'City', { required: true, help: 'Example: Nashik' }),
    q('state', 'text', 'State', { help: 'Example: Maharashtra' }),
    q('product', 'select', 'Product', { required: true, options }),
    q('email', 'email', 'Email', { help: 'Example: rahul@sharmatraders.com' }),
    ...others,
  ];

  // Business ke hisaab se Enquiry form (backend se aata hai). Add form me bhi yahi sawal hote hain.
  if (crm.enquiry) return [...crm.enquiry.map(e => (e.map === 'product' ? { ...e, options } : e)), ...others];

  // Purana tarika (agar backend purana ho): us business ke hisaab se sawal (Student name, Course, Preferred batch ...)
  const extras = ((crm.form && crm.form.extras) || []).map((e, i) => ({
    id: e.map ? 'f_' + e.map : 'x' + i, type: e.type, label: e.label, help: '', required: false, options: e.options || [], map: e.map || '',
  }));
  return [
    sec('you', 'Your details', 'We will use these details to contact you.'),
    q('business', 'text', t.who, { required: true }),
    ...(t.contact ? [q('contact', 'text', t.contact)] : []),
    q('phone', 'phone', 'Phone number', { required: true, help: 'We will call or WhatsApp you on this number. Example: 98765 43210' }),
    q('city', 'text', 'City', { help: 'Example: Nashik' }),
    q('email', 'email', 'Email', { help: 'Optional' }),
    q('product', 'select', t.item, { required: true, options }),
    ...(extras.length ? [sec('more', 'A few more details')] : []),
    ...extras,
    ...others,
  ];
};

export default function FormBuilder({ form, emps, onCancel, onSaved }) {
  const ui = useUI();
  const { crm } = useAuth();
  const [tab, setTab] = useState('edit');
  const [busy, setBusy] = useState(false);
  const [products, setProducts] = useState(null); // null = abhi load ho rahe hain
  const [title, setTitle] = useState(form ? form.title || form.label : (crm.form ? crm.form.title : 'Business enquiry form'));
  const [intro, setIntro] = useState(form ? form.intro || '' : (crm.form ? crm.form.intro : 'Please share a few details about your business and what you need. Our team will contact you shortly.'));
  const [thanks, setThanks] = useState(form ? form.thanks || '' : (crm.form ? crm.form.thanks : 'Thank you! We have received your details and our team will contact you shortly.'));
  const [assigned, setAssigned] = useState(form && form.assigned_id ? String(form.assigned_id) : '');
  const [expires, setExpires] = useState(form && form.expires_on ? form.expires_on.slice(0, 10) : '');
  const [max, setMax] = useState(form && form.max_responses ? String(form.max_responses) : '');

  // Product dropdown me aapke Products page ke naam aate hain
  useEffect(() => {
    api('GET', 'products')
      .then(list => setProducts((Array.isArray(list) ? list : []).filter(p => p.status !== 'Inactive').sort((a, b) => (a.id || 0) - (b.id || 0)).map(p => p.name).filter(Boolean)))
      .catch(() => setProducts([]));
  }, []);

  const fields = buildFields(products || [], crm);
  const payload = () => ({ title, intro, thanks, assigned_id: assigned, expires_on: expires, max_responses: max, fields });

  const save = async () => {
    if (!title.trim()) return ui.toast('Please enter a form title', 'err');
    if (products === null) return ui.toast('Please wait a moment and try again', 'err');
    setBusy(true);
    try {
      if (form) { await api('PUT', `lead_forms/${form.id}`, payload()); onSaved(form.token, true); }
      else { const r = await api('POST', 'lead_forms', payload()); onSaved(r.token, false); }
    } catch (e) { ui.toast(e.message, 'err'); }
    setBusy(false);
  };

  const b = brand();
  const preview = { builder: true, company: { name: b.name, logo: b.logo, phone: b.phone, email: b.email, website: b.website }, title: title || 'Untitled form', intro, thanks, fields };
  const names = fields.filter(f => f.type !== 'section').map(f => f.label);

  return (
    <>
      <div className="row-gap" style={{ marginBottom: 14 }}>
        <button className="btn" onClick={onCancel}><Icon name="back" />Back to forms</button>
        <div style={{ flex: 1 }} />
        <button className="btn primary" disabled={busy} onClick={save}><Icon name="check" />{busy ? 'Saving…' : form ? 'Save changes' : 'Save & get link'}</button>
      </div>

      <div className="fb-tabs">
        <button className={'btn' + (tab === 'edit' ? ' on' : '')} onClick={() => setTab('edit')}><Icon name="edit" />Settings</button>
        <button className={'btn' + (tab === 'preview' ? ' on' : '')} onClick={() => setTab('preview')}><Icon name="eye" />Preview</button>
      </div>

      {tab === 'preview' ? (
        <div className="fb-prev"><BuilderForm info={preview} preview /></div>
      ) : (
        <>
          <div className="panel" style={{ padding: 18, marginBottom: 14 }}>
            <div className="fg">
              <div className="w"><label htmlFor="fb_title">Form title *</label><input id="fb_title" value={title} maxLength={200} onChange={e => setTitle(e.target.value)} placeholder="e.g. Business enquiry form" /></div>
              <div className="w"><label htmlFor="fb_intro">Description (shown at the top of the form)</label><textarea id="fb_intro" rows={2} value={intro} maxLength={1500} onChange={e => setIntro(e.target.value)} placeholder="Tell people what this form is for" /></div>
              <div><label htmlFor="fb_emp">Assign every new lead to</label>
                <select id="fb_emp" value={assigned} onChange={e => setAssigned(e.target.value)}><option value="">Not assigned</option>{emps.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select></div>
              <div><label htmlFor="fb_exp">Link valid till (optional)</label><input id="fb_exp" type="date" value={expires} onChange={e => setExpires(e.target.value)} /></div>
              <div><label htmlFor="fb_max">Stop after this many responses (optional)</label><input id="fb_max" type="number" min="1" value={max} onChange={e => setMax(e.target.value)} placeholder="No limit" /></div>
              <div><label htmlFor="fb_thx">Message after submit</label><input id="fb_thx" value={thanks} maxLength={500} onChange={e => setThanks(e.target.value)} placeholder="Thank you! We will contact you soon." /></div>
            </div>
          </div>

          <div className="panel" style={{ padding: 18, marginBottom: 20 }}>
            <h3 style={{ margin: '0 0 4px' }}>Questions in this form</h3>
            <p className="fb-hint" style={{ marginTop: 0 }}>Simple questions with examples. Every response creates a new lead in Customers &amp; leads (stage Lead, temperature Warm).</p>
            <div className="fb-chips">{names.map(n => <span key={n}>{n}</span>)}</div>
          </div>

          <div className="row-gap" style={{ marginBottom: 30 }}>
            <button className="btn primary" disabled={busy} onClick={save}><Icon name="check" />{busy ? 'Saving…' : form ? 'Save changes' : 'Save & get link'}</button>
            <button className="btn" onClick={onCancel}>Cancel</button>
          </div>
        </>)}
    </>
  );
}