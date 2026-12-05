import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { LOGO } from '../../brand';
import { API_BASE, COMPANY, EMAIL, WEBSITE } from '../../config';
import { fileToDataUrl } from '../../utils';
import BuilderForm from './BuilderForm';
import './leadform.css';

const BUSINESS_TYPES = ['Retail shop', 'Restaurant / Cafe', 'Wholesale / Distribution', 'Manufacturing', 'Service business', 'Education / Training', 'Healthcare', 'Other'];
const BUDGETS = ['Below ₹25,000', '₹25,000 - ₹50,000', '₹50,000 - ₹1,00,000', '₹1,00,000 - ₹3,00,000', 'Above ₹3,00,000', 'Not sure yet'];
const TIMELINES = ['Immediately', 'Within 1 month', '1 - 3 months', 'Just exploring'];
const BEST_TIMES = ['Morning (9 am - 12 pm)', 'Afternoon (12 pm - 4 pm)', 'Evening (4 pm - 8 pm)', 'Anytime'];
const MAX_MB = 3;
const EXT_MIME = { pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };

const readAsDataUrl = file => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result);
  r.onerror = () => reject(new Error('Could not read this file'));
  r.readAsDataURL(file);
});

// Photo chhoti ho kar JPG banti hai, PDF / Word file jaisi hai waisi (max 3 MB)
const toData = async file => {
  if (/^image\//.test(file.type)) return fileToDataUrl(file, 1600, 0.78);
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  if (!EXT_MIME[ext]) throw new Error('Please choose a photo, PDF or Word file');
  if (file.size > MAX_MB * 1024 * 1024) throw new Error(`File is too large (max ${MAX_MB} MB)`);
  const url = await readAsDataUrl(file);
  return 'data:' + EXT_MIME[ext] + ';base64,' + String(url).split(',')[1];
};
const sizeText = n => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');

const EMPTY = {
  business: '', contact: '', designation: '', phone: '', whatsapp: '', email: '', city: '', state: '', address: '', website: '', gst_no: '', business_type: '',
  products: [], requirement: '', budget: '', timeline: '', best_time: '', referred_by: '', consent: false,
};

function Field({ label, req, err, full, hint, children }) {
  return (
    <label className={'lf-f' + (full ? ' full' : '') + (err ? ' err' : '')}>
      <span>{label}{req && <i> *</i>}</span>
      {children}
      {hint && <small>{hint}</small>}
      {err && <em>{err}</em>}
    </label>
  );
}

export default function LeadForm() {
  const { token } = useParams();
  const [info, setInfo] = useState(null);      // server se: prefill, products, doc types
  const [fail, setFail] = useState('');        // link galat / band / expire
  const [v, setV] = useState(EMPTY);
  const [sameWa, setSameWa] = useState(true);
  const [files, setFiles] = useState({});      // { 'GST certificate': { name, data, size } }
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);
  const [sendErr, setSendErr] = useState('');
  const [done, setDone] = useState(false);
  const top = useRef();

  useEffect(() => {
    let stop = false;
    fetch(`${API_BASE}public/form/${token}`)
      .then(async r => { if (!r.ok) throw new Error((await r.text()) || 'This link is not valid.'); return r.json(); })
      .then(d => { if (stop) return; setInfo(d); setV(s => ({ ...s, business: d.label || '', contact: d.contact || '', phone: d.phone || '' })); })
      .catch(e => !stop && setFail(e.message || 'Something went wrong. Please try again.'));
    return () => { stop = true; };
  }, [token]);

  const set = (k, val) => { setV(s => ({ ...s, [k]: val })); setErrs(e => ({ ...e, [k]: '' })); };
  const bind = k => ({ value: v[k], onChange: e => set(k, e.target.value) });
  const toggleProduct = p => set('products', v.products.includes(p) ? v.products.filter(x => x !== p) : [...v.products, p]);

  const pickFile = async (type, e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = '';
    if (!f) return;
    try {
      const data = await toData(f);
      const name = /^image\//.test(f.type) ? f.name.replace(/\.[^.]+$/, '') + '.jpg' : f.name;
      setFiles(s => ({ ...s, [type]: { name, data, size: Math.round((data.length * 3) / 4) } }));
      setErrs(x => ({ ...x, docs: '' }));
    } catch (er) { setErrs(x => ({ ...x, docs: er.message })); }
  };
  const dropFile = type => setFiles(s => { const n = { ...s }; delete n[type]; return n; });

  const validate = () => {
    const e = {};
    if (!v.business.trim()) e.business = 'Please enter your business name';
    if (!v.contact.trim()) e.contact = 'Please enter the contact person name';
    if (v.phone.replace(/\D/g, '').length < 10) e.phone = 'Please enter a valid phone number';
    if (v.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim())) e.email = 'Please enter a valid email address';
    if (!v.city.trim()) e.city = 'Please enter your city';
    if (!v.consent) e.consent = 'Please tick this box to continue';
    return e;
  };

  const submit = async ev => {
    ev.preventDefault();
    const e = validate();
    setErrs(e); setSendErr('');
    if (Object.keys(e).length) {
      const first = document.querySelector('.lf-f.err, .lf-consent.err');
      if (first) first.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setBusy(true);
    try {
      const body = { ...v, whatsapp: sameWa ? v.phone : v.whatsapp, docs: Object.entries(files).map(([type, f]) => ({ type, name: f.name, data: f.data })) };
      const r = await fetch(`${API_BASE}public/form/${token}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (!r.ok) throw new Error(r.status === 413 ? 'Your files are too large. Please upload smaller files.' : (await r.text()) || 'Could not submit. Please try again.');
      setDone(true);
      if (top.current) top.current.scrollIntoView({ behavior: 'smooth' });
    } catch (er) { setSendErr(er.message || 'Could not submit. Please check your internet and try again.'); }
    setBusy(false);
  };

  const head = (
    <header className="lf-head">
      <span className="lf-logo"><img src={LOGO} alt="Amplemind" /></span>
      <div><b>{COMPANY}</b><small>Business requirement form</small></div>
    </header>);
  const foot = <footer className="lf-foot">{COMPANY} · {EMAIL} · {WEBSITE}</footer>;

  if (fail) return (
    <div className="lf-page" ref={top}>{head}
      <main className="lf-card lf-msg"><div className="lf-ic bad">!</div><h1>Link not available</h1><p>{fail}</p></main>{foot}</div>);
  if (!info) return <div className="lf-page" ref={top}>{head}<main className="lf-card lf-msg"><p>Loading…</p></main>{foot}</div>;
  if (info.builder) return <BuilderForm token={token} info={info} />; // admin ka banaya hua custom form
  if (done) return (
    <div className="lf-page" ref={top}>{head}
      <main className="lf-card lf-msg"><div className="lf-ic ok">✓</div><h1>Thank you!</h1>
        <p>Your details have been received. Our team at {COMPANY} will contact you shortly.</p></main>{foot}</div>);

  return (
    <div className="lf-page" ref={top}>
      {head}
      <main>
        <div className="lf-intro">
          <h1>Tell us about your business</h1>
          <p>Please fill in the details below. It takes about 2 minutes. Fields marked <i>*</i> are required.</p>
        </div>

        <form className="lf-card" onSubmit={submit} noValidate>
          <h2>1. Business details</h2>
          <div className="lf-grid">
            <Field label="Business name" req err={errs.business} full><input {...bind('business')} maxLength={200} autoComplete="organization" /></Field>
            <Field label="Contact person" req err={errs.contact}><input {...bind('contact')} maxLength={200} autoComplete="name" /></Field>
            <Field label="Designation" hint="e.g. Owner, Manager"><input {...bind('designation')} maxLength={100} /></Field>
            <Field label="Phone number" req err={errs.phone}><input {...bind('phone')} type="tel" inputMode="tel" maxLength={20} autoComplete="tel" /></Field>
            <Field label="Email"  err={errs.email}><input {...bind('email')} type="email" maxLength={200} autoComplete="email" /></Field>
            <div className="lf-f full lf-check">
              <label><input type="checkbox" checked={sameWa} onChange={e => setSameWa(e.target.checked)} /> My WhatsApp number is the same as my phone number</label>
            </div>
            {!sameWa && <Field label="WhatsApp number" full><input {...bind('whatsapp')} type="tel" inputMode="tel" maxLength={20} /></Field>}
            <Field label="City" req err={errs.city}><input {...bind('city')} maxLength={100} autoComplete="address-level2" /></Field>
            <Field label="State"><input {...bind('state')} maxLength={100} autoComplete="address-level1" /></Field>
            <Field label="Business address" full><textarea {...bind('address')} rows={2} maxLength={1000} autoComplete="street-address" /></Field>
            <Field label="Business type">
              <select {...bind('business_type')}><option value="">Select</option>{BUSINESS_TYPES.map(o => <option key={o}>{o}</option>)}</select>
            </Field>
            <Field label="GST number" hint="If you have one"><input {...bind('gst_no')} maxLength={30} style={{ textTransform: 'uppercase' }} /></Field>
            <Field label="Website / Instagram / Facebook link" full><input {...bind('website')} maxLength={200} /></Field>
          </div>

          <h2>2. Your requirement</h2>
          <div className="lf-grid">
            {info.products.length > 0 && (
              <div className="lf-f full">
                <span>What are you interested in?</span>
                <div className="lf-chips">
                  {info.products.map(p => (
                    <button type="button" key={p} className={'lf-chip' + (v.products.includes(p) ? ' on' : '')} aria-pressed={v.products.includes(p)} onClick={() => toggleProduct(p)}>{p}</button>))}
                </div>
              </div>)}
            <Field label="Tell us what you need" full><textarea {...bind('requirement')} rows={4} maxLength={3000} placeholder="Describe your requirement, problems you want to solve, features you need…" /></Field>
            <Field label="Budget">
              <select {...bind('budget')}><option value="">Select</option>{BUDGETS.map(o => <option key={o}>{o}</option>)}</select>
            </Field>
            <Field label="When do you want to start?">
              <select {...bind('timeline')}><option value="">Select</option>{TIMELINES.map(o => <option key={o}>{o}</option>)}</select>
            </Field>
            <Field label="Best time to call you">
              <select {...bind('best_time')}><option value="">Select</option>{BEST_TIMES.map(o => <option key={o}>{o}</option>)}</select>
            </Field>
            <Field label="Referred by (if any)"><input {...bind('referred_by')} maxLength={200} /></Field>
          </div>

          <h2>3. Documents <small>(optional)</small></h2>
          <p className="lf-sub">Upload a photo, PDF or Word file. Up to {MAX_MB} MB each.</p>
          <div className="lf-docs">
            {info.docTypes.map(type => {
              const f = files[type];
              return (
                <div className={'lf-doc' + (f ? ' has' : '')} key={type}>
                  <div className="lf-docinfo"><b>{type}</b><small>{f ? `${f.name} · ${sizeText(f.size)}` : 'No file chosen'}</small></div>
                  <div className="lf-docbtn">
                    <label className="lf-btn sm">{f ? 'Change' : 'Choose file'}
                      <input type="file" hidden accept="image/*,application/pdf,.pdf,.doc,.docx" onChange={e => pickFile(type, e)} /></label>
                    {f && <button type="button" className="lf-btn sm ghost" onClick={() => dropFile(type)}>Remove</button>}
                  </div>
                </div>);
            })}
          </div>
          {errs.docs && <p className="lf-error">{errs.docs}</p>}

          <div className={'lf-consent' + (errs.consent ? ' err' : '')}>
            <label><input type="checkbox" checked={v.consent} onChange={e => set('consent', e.target.checked)} /> I confirm that the details given above are correct, and I agree to be contacted by {COMPANY}.</label>
            {errs.consent && <em>{errs.consent}</em>}
          </div>

          {sendErr && <p className="lf-error">{sendErr}</p>}
          <button className="lf-btn primary big" type="submit" disabled={busy}>{busy ? 'Submitting…' : 'Submit details'}</button>
        </form>
      </main>
      {foot}
    </div>
  );
}