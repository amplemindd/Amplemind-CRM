// Form builder wala form: public link par client ko dikhta hai, aur admin ke builder me "Preview" me bhi yahi dikhta hai.
import { useRef, useState } from 'react';
import { LOGO } from '../../brand';
import { API_BASE, COMPANY, EMAIL, WEBSITE } from '../../config';
import { fileToDataUrl } from '../../utils';
import './leadform.css';

const MAX_MB = 3;
const EXT_MIME = { pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
const sizeText = n => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');
const readAsDataUrl = file => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result);
  r.onerror = () => reject(new Error('Could not read this file'));
  r.readAsDataURL(file);
});
// Photo chhoti ho kar JPG banti hai, PDF / Word jaisi hai waisi (max 3 MB)
const toData = async file => {
  if (/^image\//.test(file.type)) return fileToDataUrl(file, 1600, 0.78);
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  if (!EXT_MIME[ext]) throw new Error('Please choose a photo, PDF or Word file');
  if (file.size > MAX_MB * 1024 * 1024) throw new Error(`File is too large (max ${MAX_MB} MB)`);
  const url = await readAsDataUrl(file);
  return 'data:' + EXT_MIME[ext] + ';base64,' + String(url).split(',')[1];
};

const INPUT_TYPE = { text: 'text', phone: 'tel', email: 'email', number: 'text', date: 'date' };

// company = { name, logo, phone, email, website } us CRM ki apni branding. Na ho to Amplemind ka logo / naam.
export const Head = ({ company }) => {
  const own = !!(company && (company.name || company.logo));
  const name = own ? company.name || '' : COMPANY, logo = own ? company.logo : LOGO;
  return (
    <header className="lf-head">
      <span className="lf-logo">{logo ? <img src={logo} alt={name || 'Logo'} /> : <b style={{ fontSize: 22, color: '#0f1b33' }}>{(name || '?').slice(0, 1).toUpperCase()}</b>}</span>
      <div className="lf-hn"><b>{name}</b><small>Enquiry form</small></div>
      {own && company.phone && <a className="lf-call" href={'tel:' + String(company.phone).replace(/[^\d+]/g, '')} aria-label={'Call ' + name}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" /></svg><span>Call us</span></a>}
    </header>);
};
export const Foot = ({ company }) => {
  const own = !!(company && (company.name || company.logo));
  const items = own ? [company.name, company.phone, company.email, company.website] : [COMPANY, EMAIL, WEBSITE];
  return <footer className="lf-foot">{items.filter(Boolean).map((x, i) => <span key={i}>{x}</span>)}</footer>;
};

export default function BuilderForm({ token, info, preview = false }) {
  const [v, setV] = useState({});         // { fieldId: text | [choices] }
  const [files, setFiles] = useState({}); // { fieldId: { name, data, size } }
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);
  const [sendErr, setSendErr] = useState('');
  const [done, setDone] = useState(false);
  const [page, setPage] = useState('main'); // 'main' = poora form, 'others' = "Others" chunne par khula alag khali page
  const top = useRef();

  // showWhen wale sawal tabhi dikhte hain jab trigger wala option chuna ho (e.g. Product = Others)
  const visible = f => {
    if (!f.showWhen) return true;
    const p = v[f.showWhen.id];
    return Array.isArray(p) ? p.includes(f.showWhen.value) : p === f.showWhen.value;
  };
  // "Others" wale sawal alag page par dikhte hain, main form me nahi
  const isOther = f => !!(f.showWhen && f.showWhen.value === 'Others');
  const otherFields = info.fields.filter(isOther);
  const trigger = otherFields.length ? otherFields[0].showWhen.id : null;
  const goto = p => { setPage(p); setTimeout(() => { if (top.current) top.current.scrollIntoView({ behavior: 'smooth' }); }, 0); };
  const clear = id => setErrs(e => ({ ...e, [id]: '' }));
  const set = (id, val) => { setV(s => ({ ...s, [id]: val })); clear(id); };
  const choose = (id, val) => { set(id, val); if (id === trigger && val === 'Others') goto('others'); };
  const toggle = (id, opt) => { const cur = v[id] || []; set(id, cur.includes(opt) ? cur.filter(x => x !== opt) : [...cur, opt]); };

  const pickFile = async (f, e) => {
    const file = e.target.files && e.target.files[0]; e.target.value = '';
    if (!file) return;
    try {
      const data = await toData(file);
      const name = /^image\//.test(file.type) ? file.name.replace(/\.[^.]+$/, '') + '.jpg' : file.name;
      setFiles(s => ({ ...s, [f.id]: { name, data, size: Math.round((data.length * 3) / 4) } })); clear(f.id);
    } catch (er) { setErrs(x => ({ ...x, [f.id]: er.message })); }
  };

  const validate = () => {
    const e = {};
    for (const f of info.fields) {
      if (f.type === 'section' || !visible(f)) continue;
      const val = v[f.id];
      const empty = f.type === 'file' ? !files[f.id] : f.type === 'checkbox' ? !(val && val.length) : !String(val || '').trim();
      if (empty) { if (f.required) e[f.id] = 'This question is required'; continue; }
      const t = String(val || '').trim();
      if (f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) e[f.id] = 'Please enter a valid email address';
      if (f.type === 'phone' && t.replace(/\D/g, '').length < 10) e[f.id] = 'Please enter a valid phone number';
      if (f.type === 'number' && !/^-?\d+(\.\d+)?$/.test(t)) e[f.id] = 'Please enter a number';
    }
    return e;
  };

  const submit = async ev => {
    ev.preventDefault();
    if (preview) return;
    const e = validate();
    setErrs(e); setSendErr('');
    if (Object.keys(e).length) {
      if (otherFields.some(f => e[f.id])) { goto('others'); return; }
      const first = document.querySelector('.lf-f.err');
      if (first) first.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setBusy(true);
    try {
      const answers = {};
      for (const f of info.fields) {
        if (f.type === 'section' || !visible(f)) continue;
        if (f.type === 'file') { if (files[f.id]) answers[f.id] = { name: files[f.id].name, data: files[f.id].data }; }
        else if (v[f.id] !== undefined) answers[f.id] = v[f.id];
      }
      const r = await fetch(`${API_BASE}public/form/${token}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ answers }) });
      if (!r.ok) throw new Error(r.status === 413 ? 'Your files are too large. Please upload smaller files.' : (await r.text()) || 'Could not submit. Please try again.');
      setDone(true);
      if (top.current) top.current.scrollIntoView({ behavior: 'smooth' });
    } catch (er) { setSendErr(er.message || 'Could not submit. Please check your internet and try again.'); }
    setBusy(false);
  };

  const again = () => { setV({}); setFiles({}); setErrs({}); setDone(false); setPage('main'); };

  if (done) return (
    <div className="lf-page" ref={top}><Head company={info.company} />
      <main className="lf-card lf-msg"><div className="lf-ic ok">✓</div><h1>Thank you!</h1>
        <p>{info.thanks || `Your response has been received. Our team at ${(info.company && info.company.name) || COMPANY} will contact you shortly.`}</p>
        <p style={{ marginTop: 18 }}><button type="button" className="lf-btn" onClick={again}>Submit another response</button></p></main><Foot company={info.company} /></div>);

  const renderField = f => {
    const val = v[f.id];
            // help me "Example: ..." ho to wo input ke andar halke example ki tarah dikhta hai
            const ex = /\s*Example:\s*(.+)$/i.exec(f.help || '');
            const ph = ex ? 'e.g. ' + ex[1].trim() : undefined;
            const hint = ex ? (f.help || '').slice(0, ex.index).trim() : f.help;
            return (
              <div key={f.id} className={'lf-f' + (f._full || ['textarea', 'radio', 'checkbox', 'file'].includes(f.type) ? ' full' : '') + (errs[f.id] ? ' err' : '')}>
                <span>{f.label}{f.required && <i> *</i>}</span>
                {hint && <small>{hint}</small>}

                {INPUT_TYPE[f.type] && (
                  <input type={INPUT_TYPE[f.type]} inputMode={f.type === 'phone' ? 'tel' : f.type === 'number' ? 'decimal' : undefined}
                    value={val || ''} maxLength={500} placeholder={ph} onChange={e => set(f.id, e.target.value)} aria-label={f.label} />)}
                {f.type === 'textarea' && <textarea rows={4} maxLength={3000} placeholder={ph} value={val || ''} onChange={e => set(f.id, e.target.value)} aria-label={f.label} />}
                {f.type === 'select' && (
                  <select value={val || ''} onChange={e => choose(f.id, e.target.value)} aria-label={f.label}>
                    <option value="">Select</option>{f.options.map(o => <option key={o}>{o}</option>)}</select>)}
                {f.type === 'radio' && (
                  <div className="lf-opts">{f.options.map(o => (
                    <label key={o} className="lf-opt"><input type="radio" name={'r_' + f.id} checked={val === o} onChange={() => choose(f.id, o)} /> {o}</label>))}</div>)}
                {f.type === 'checkbox' && (
                  <div className="lf-opts">{f.options.map(o => (
                    <label key={o} className="lf-opt"><input type="checkbox" checked={(val || []).includes(o)} onChange={() => toggle(f.id, o)} /> {o}</label>))}</div>)}
                {f.type === 'file' && (
                  <div className={'lf-doc' + (files[f.id] ? ' has' : '')}>
                    <div className="lf-docinfo"><b>{files[f.id] ? files[f.id].name : 'No file chosen'}</b>
                      <small>{files[f.id] ? sizeText(files[f.id].size) : `Photo, PDF or Word · up to ${MAX_MB} MB`}</small></div>
                    <div className="lf-docbtn">
                      <label className="lf-btn sm">{files[f.id] ? 'Change' : 'Choose file'}
                        <input type="file" hidden accept="image/*,application/pdf,.pdf,.doc,.docx" onChange={e => pickFile(f, e)} /></label>
                      {files[f.id] && <button type="button" className="lf-btn sm ghost" onClick={() => setFiles(s => { const n = { ...s }; delete n[f.id]; return n; })}>Remove</button>}
                    </div>
                  </div>)}
                {f.id === trigger && val === 'Others' && (
                  <small style={{ marginTop: 6 }}>
                    {otherFields.filter(x => x.type !== 'section' && v[x.id]).map(x => <span key={x.id}>{String(v[x.id]).slice(0, 80)} </span>)}
                    <button type="button" onClick={() => goto('others')} style={{ background: 'none', border: 0, padding: 0, color: '#2a56d8', fontWeight: 700, cursor: 'pointer', font: 'inherit' }}>Edit</button>
                  </small>)}
                {errs[f.id] && <em>{errs[f.id]}</em>}
              </div>);
  };

  // Others page: sirf "Others" ke sawal, alag khali page par
  const othersPage = () => {
    const sec = otherFields.find(f => f.type === 'section');
    const asks = otherFields.filter(f => f.type !== 'section');
    const back = () => { set(trigger, ''); goto('main'); };
    const next = ev => {
      ev.preventDefault();
      const e = {};
      for (const f of asks) if (f.required && !String(v[f.id] || '').trim()) e[f.id] = 'This question is required';
      setErrs(x => ({ ...x, ...e }));
      if (!Object.keys(e).length) goto('main');
    };
    const content = (
      <>
        <div className="lf-intro">
          <h1>{sec ? sec.label : 'Tell us what you need'}</h1>
          {sec && sec.help && <p style={{ whiteSpace: 'pre-line' }}>{sec.help}</p>}
        </div>
        <form className="lf-card" onSubmit={next} noValidate>
          <div className="lf-grid">{asks.map(f => renderField({ ...f, _full: true }))}</div>
          <div style={{ display: 'flex', gap: 10, marginTop: 18, flexWrap: 'wrap' }}>
            <button type="button" className="lf-btn ghost big" onClick={back}>Back</button>
            <button type="submit" className="lf-btn primary big" style={{ flex: 1 }}>Continue</button>
          </div>
        </form>
      </>);
    return preview
      ? <div className="lf-page lf-prev" ref={top}><main>{content}</main></div>
      : <div className="lf-page" ref={top}><Head company={info.company} /><main>{content}</main><Foot company={info.company} /></div>;
  };
  if (page === 'others' && otherFields.length) return othersPage();

  // Sawal sections me bante hain: har section ek alag card (1, 2, 3 ...)
  const groups = [];
  info.fields.forEach(f => {
    if (!visible(f) || isOther(f)) return;
    if (f.type === 'section') groups.push({ sec: f, items: [] });
    else { if (!groups.length) groups.push({ sec: null, items: [] }); groups[groups.length - 1].items.push(f); }
  });
  const asked = info.fields.filter(f => f.type !== 'section' && f.required && visible(f) && !isOther(f));
  const doneN = asked.filter(f => (f.type === 'file' ? files[f.id] : f.type === 'checkbox' ? (v[f.id] || []).length : String(v[f.id] || '').trim())).length;
  const pct = asked.length ? Math.round((doneN / asked.length) * 100) : 0;
  let secNo = 0;

  const body = (
    <>
      <div className="lf-intro">
        <h1>{info.title}</h1>
        {info.intro && <p style={{ whiteSpace: 'pre-line' }}>{info.intro}</p>}
        {asked.length > 0 && (
          <div className="lf-prog" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Required questions filled">
            <div className="lf-prog-t"><span>Required details</span><b>{doneN} of {asked.length}</b></div>
            <div className="lf-prog-bar"><i style={{ width: pct + '%' }} /></div>
          </div>)}
      </div>
      <form className="lf-form" onSubmit={submit} noValidate>
        {groups.map((g, gi) => (
          <section key={g.sec ? g.sec.id : 'g' + gi} className="lf-block">
            {g.sec && (
              <header className="lf-bh">
                <span className="lf-n" aria-hidden="true">{++secNo}</span>
                <div><h2>{g.sec.label}</h2>{g.sec.help && <p>{g.sec.help}</p>}</div>
              </header>)}
            <div className="lf-grid">{g.items.map(renderField)}</div>
          </section>))}
        {sendErr && <p className="lf-error" role="alert">{sendErr}</p>}
        <div className="lf-submit">
          <button className="lf-btn primary big" type="submit" disabled={busy}>{busy ? 'Submitting…' : 'Submit enquiry'}</button>
          {!preview && <p>Your details are safe with us and are used only to contact you about this enquiry.</p>}
          {preview && <p>Preview only. Nothing is sent from here.</p>}
        </div>
      </form>
    </>);

  return preview
    ? <div className="lf-page lf-prev" ref={top}><main>{body}</main></div>
    : <div className="lf-page" ref={top}><Head company={info.company} /><main>{body}</main><Foot company={info.company} /></div>;
}