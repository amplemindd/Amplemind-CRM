import { useEffect, useState } from 'react';
import { api } from '../../api';
import Icon from '../../components/Icon';
import { useUI } from '../../components/UI';
import BuilderForm from '../public/BuilderForm';
import './formbuilder.css';

// Customer ke liye form: sirf 7 sawal (+ Product = Others chunne par ek requirement box) (Business name, Full name, Phone, City, State, Product, Email).
// Product dropdown me Products page ke naam + aakhir me "Others".
// Baaki internal fields (Stage, Temperature, Lead value, Follow-up) customer ko nahi dikhte, lead banne par apne aap set hote hain.
const OTHERS_WHEN = { id: 'f_product', value: 'Others' };
const buildFields = products => {
  const q = (map, type, label, x = {}) => ({ id: 'f_' + map, type, label, help: '', required: false, options: [], map, ...x });
  const sec = (id, label, help = '') => ({ id: 'f_' + id, type: 'section', label, help, required: false, options: [], map: '' });
  const options = [...products.filter(p => p !== 'Others'), 'Others'];
  return [
    sec('you', 'Your details', 'We will use these details to contact you.'),
    q('business', 'text', 'Business name', { required: true, help: 'Example: Sharma Traders' }),
    q('contact', 'text', 'Full name', { required: true, help: 'Example: Rahul Sharma' }),
    q('phone', 'phone', 'Phone number', { required: true, help: 'We will call or WhatsApp you on this number. Example: 98765 43210' }),
    q('city', 'text', 'City', { required: true, help: 'Example: Nashik' }),
    q('state', 'text', 'State', { help: 'Example: Maharashtra' }),
    q('product', 'select', 'Product', { required: true, options }),
    q('email', 'email', 'Email', { help: 'Example: rahul@sharmatraders.com' }),

    // "Others" chunne par ye sawal customer ko dikhta hai; jawab lead ke Requirement me jata hai
    { ...sec('others', 'Tell us what you need', 'You chose Others. Please describe the product or service you are looking for.'), showWhen: OTHERS_WHEN },
    q('requirement', 'textarea', 'Your requirement', { required: true, help: 'Example: I need a custom billing app for my 2 retail shops', showWhen: OTHERS_WHEN }),
  ];
};

export default function FormBuilder({ form, emps, onCancel, onSaved }) {
  const ui = useUI();
  const [tab, setTab] = useState('edit');
  const [busy, setBusy] = useState(false);
  const [products, setProducts] = useState(null); // null = abhi load ho rahe hain
  const [title, setTitle] = useState(form ? form.title || form.label : 'Business enquiry form');
  const [intro, setIntro] = useState(form ? form.intro || '' : 'Please share a few details about your business and what you need. Our team will contact you shortly.');
  const [thanks, setThanks] = useState(form ? form.thanks || '' : 'Thank you! We have received your details and our team will contact you shortly.');
  const [assigned, setAssigned] = useState(form && form.assigned_id ? String(form.assigned_id) : '');
  const [expires, setExpires] = useState(form && form.expires_on ? form.expires_on.slice(0, 10) : '');
  const [max, setMax] = useState(form && form.max_responses ? String(form.max_responses) : '');

  // Product dropdown me aapke Products page ke naam aate hain
  useEffect(() => {
    api('GET', 'products')
      .then(list => setProducts((Array.isArray(list) ? list : []).filter(p => p.status !== 'Inactive').map(p => p.name).filter(Boolean)))
      .catch(() => setProducts([]));
  }, []);

  const fields = buildFields(products || []);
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

  const preview = { builder: true, title: title || 'Untitled form', intro, thanks, fields };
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