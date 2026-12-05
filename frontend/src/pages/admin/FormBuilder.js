import { useEffect, useState } from 'react';
import { api } from '../../api';
import Icon from '../../components/Icon';
import { useUI } from '../../components/UI';
import BuilderForm from '../public/BuilderForm';
import './formbuilder.css';

const TYPES = [
  ['text', 'Short answer'], ['textarea', 'Long answer'], ['phone', 'Phone number'], ['email', 'Email'], ['number', 'Number'], ['date', 'Date'],
  ['select', 'Dropdown'], ['radio', 'Single choice'], ['checkbox', 'Multiple choice'], ['file', 'File upload'], ['section', 'Section title'],
];
const CHOICE = ['select', 'radio', 'checkbox'];
const uid = () => 'q' + Math.random().toString(36).slice(2, 9);
const blank = type => ({ id: uid(), type, label: '', help: '', required: false, options: CHOICE.includes(type) ? ['Option 1', 'Option 2'] : [], map: '' });

// Kaunsa "Save answer to" kis type ke saath chalega (server jaisa hi)
const OK_TYPES = { phone: ['phone', 'text'], whatsapp: ['phone', 'text'], email: ['email', 'text'], product: ['select', 'radio', 'checkbox', 'text', 'textarea'] };
const canMap = (map, type) => {
  if (type === 'section' || type === 'file') return false;
  if (OK_TYPES[map]) return OK_TYPES[map].includes(type);
  return true;
};

// Naya form: admin ke "New lead" form jaise saare questions pehle se bhare hote hain.
// Jo question nahi chahiye use delete kar do, ya naye add kar lo.
const q = (type, label, map, extra = {}) => ({ ...blank(type), label, map, ...extra });
const START = () => [
  q('section', 'Basic details', ''),
  q('text', 'Business name', 'business'),
  q('text', 'Contact person', 'contact', { required: true }),
  q('phone', 'Phone', 'phone', { required: true }),
  q('text', 'City', 'city'),
  q('select', 'Product', 'product', { options: ['Option 1', 'Option 2'] }),
  q('text', 'Referred by', 'referred_by', { help: 'If you came by a referral, who referred you?' }),
  q('section', 'More details', ''),
  q('email', 'Email', 'email'),
  q('phone', 'WhatsApp number', 'whatsapp'),
  q('text', 'Designation', 'designation'),
  q('text', 'State', 'state'),
  q('textarea', 'Address', 'address'),
  q('text', 'GST number', 'gst_no'),
  q('text', 'Website / social link', 'website'),
  q('text', 'Business type', 'business_type'),
  q('textarea', 'Requirement', 'requirement'),
  q('text', 'Budget', 'budget'),
  q('text', 'Timeline', 'timeline'),
  q('text', 'Best time to call', 'best_time'),
];

export default function FormBuilder({ form, emps, onCancel, onSaved }) {
  const ui = useUI();
  const [maps, setMaps] = useState({});
  const [tab, setTab] = useState('edit');
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState(form ? form.title || form.label : 'Business enquiry form');
  const [intro, setIntro] = useState(form ? form.intro || '' : '');
  const [thanks, setThanks] = useState(form ? form.thanks || '' : '');
  const [assigned, setAssigned] = useState(form && form.assigned_id ? String(form.assigned_id) : '');
  const [expires, setExpires] = useState(form && form.expires_on ? form.expires_on.slice(0, 10) : '');
  const [max, setMax] = useState(form && form.max_responses ? String(form.max_responses) : '');
  const [fields, setFields] = useState(form ? form.fields : START());

  useEffect(() => { api('GET', 'lead_forms/maps').then(setMaps).catch(() => {}); }, []);

  // Naye form me "Product" dropdown me apne products ke naam apne aap aa jate hain
  useEffect(() => {
    if (form) return;
    api('GET', 'products').then(list => {
      const names = (Array.isArray(list) ? list : []).filter(p => p.status !== 'Inactive').map(p => p.name).filter(Boolean);
      if (names.length) setFields(a => a.map(f => (f.map === 'product' ? { ...f, options: names } : f)));
    }).catch(() => {});
  }, [form]);

  const upd = (i, patch) => setFields(a => a.map((f, j) => (j === i ? { ...f, ...patch } : f)));
  const changeType = (i, type) => setFields(a => a.map((f, j) => {
    if (j !== i) return f;
    const options = CHOICE.includes(type) ? (f.options.length ? f.options : ['Option 1', 'Option 2']) : [];
    return { ...f, type, options, map: canMap(f.map, type) ? f.map : '', required: type === 'section' ? false : f.required };
  }));
  const move = (i, d) => setFields(a => { const b = [...a], k = i + d; if (k < 0 || k >= b.length) return a; [b[i], b[k]] = [b[k], b[i]]; return b; });
  const dup = i => setFields(a => { const c = { ...a[i], id: uid(), map: '', options: [...a[i].options] }; return [...a.slice(0, i + 1), c, ...a.slice(i + 1)]; });
  const del = i => setFields(a => a.filter((_, j) => j !== i));
  const add = type => { setFields(a => [...a, blank(type)]); setTimeout(() => { const e = document.querySelectorAll('.fb-card'); if (e.length) e[e.length - 1].scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 50); };

  const mapUsed = (map, i) => fields.some((f, j) => j !== i && f.map === map);
  const payload = () => ({
    title, intro, thanks, assigned_id: assigned, expires_on: expires, max_responses: max,
    fields: fields.map(f => ({ ...f, options: CHOICE.includes(f.type) ? f.options.map(x => x.trim()).filter(Boolean) : [] })),
  });

  const save = async () => {
    if (!title.trim()) return ui.toast('Please enter a form title', 'err');
    setBusy(true);
    try {
      if (form) { await api('PUT', `lead_forms/${form.id}`, payload()); onSaved(form.token, true); }
      else { const r = await api('POST', 'lead_forms', payload()); onSaved(r.token, false); }
    } catch (e) { ui.toast(e.message, 'err'); }
    setBusy(false);
  };

  const preview = { builder: true, title: title || 'Untitled form', intro, thanks, fields: payload().fields.map(f => ({ ...f, label: f.label || '(question)' })) };
  let n = 0;

  return (
    <>
      <div className="row-gap" style={{ marginBottom: 14 }}>
        <button className="btn" onClick={onCancel}><Icon name="back" />Back to forms</button>
        <div style={{ flex: 1 }} />
        <button className="btn primary" disabled={busy} onClick={save}><Icon name="check" />{busy ? 'Saving…' : form ? 'Save changes' : 'Save & get link'}</button>
      </div>

      <div className="fb-tabs">
        <button className={'btn' + (tab === 'edit' ? ' on' : '')} onClick={() => setTab('edit')}><Icon name="edit" />Build</button>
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

          {fields.map((f, i) => {
            const isSec = f.type === 'section', isChoice = CHOICE.includes(f.type);
            if (!isSec) n++;
            return (
              <div className={'fb-card' + (isSec ? ' sec' : '')} key={f.id}>
                <div className="fb-top">
                  <div>
                    <label htmlFor={'fl_' + f.id}>{isSec ? 'Section title' : <><span className="fb-num">{n}</span>Question</>}</label>
                    <input id={'fl_' + f.id} value={f.label} maxLength={200} onChange={e => upd(i, { label: e.target.value })} placeholder={isSec ? 'e.g. Business details' : f.type === 'file' ? 'e.g. Upload your resume' : 'e.g. Your city'} />
                  </div>
                  <div><label htmlFor={'ft_' + f.id}>Answer type</label>
                    <select id={'ft_' + f.id} value={f.type} onChange={e => changeType(i, e.target.value)}>{TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
                </div>

                <div style={{ marginTop: 10 }}>
                  <input value={f.help} maxLength={300} onChange={e => upd(i, { help: e.target.value })} placeholder={isSec ? 'Short description (optional)' : 'Help text under the question (optional)'} />
                </div>

                {isChoice && (
                  <div style={{ marginTop: 10 }}>
                    <label htmlFor={'fo_' + f.id}>Options (one per line)</label>
                    <textarea id={'fo_' + f.id} rows={Math.min(8, Math.max(3, f.options.length + 1))} value={f.options.join('\n')} onChange={e => upd(i, { options: e.target.value.split('\n') })} />
                  </div>)}

                {f.type === 'file' && <p className="fb-hint">Client can upload a photo, PDF or Word file (up to 3 MB). It is saved in the lead's documents under the name "{f.label || 'this question'}".</p>}

                {!isSec && f.type !== 'file' && (
                  <div className="fb-map">
                    <label htmlFor={'fm_' + f.id} style={{ margin: 0 }}>Save answer to</label>
                    <select id={'fm_' + f.id} value={f.map} onChange={e => upd(i, { map: e.target.value })}>
                      <option value="">Just keep it as extra information in the lead</option>
                      {Object.entries(maps).filter(([k]) => canMap(k, f.type)).map(([k, l]) => <option key={k} value={k} disabled={mapUsed(k, i)}>{l}{mapUsed(k, i) ? ' (already used)' : ''}</option>)}
                    </select>
                    <small>Choose the lead field where this answer should go, for example Contact person or Phone.</small>
                  </div>)}

                <div className="fb-foot">
                  {!isSec && <label className="chk" style={{ display: 'flex', gap: 8, alignItems: 'center', marginRight: 'auto', fontWeight: 600, cursor: 'pointer' }}>
                    <input type="checkbox" style={{ width: 18, height: 18, margin: 0 }} checked={f.required} onChange={e => upd(i, { required: e.target.checked })} /> Required</label>}
                  <button className="btn icon" title="Move up" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><Icon name="up" /></button>
                  <button className="btn icon" title="Move down" aria-label="Move down" disabled={i === fields.length - 1} onClick={() => move(i, 1)}><Icon name="down" /></button>
                  <button className="btn icon" title="Duplicate" aria-label="Duplicate" onClick={() => dup(i)}><Icon name="copy" /></button>
                  <button className="btn icon del" title="Delete" aria-label="Delete" onClick={() => del(i)}><Icon name="trash" /></button>
                </div>
              </div>);
          })}

          <div className="fb-add">
            <b>Add:</b>
            {TYPES.map(([v, l]) => <button key={v} className="btn sm" onClick={() => add(v)}><Icon name="plus" />{l}</button>)}
          </div>
          <p className="fb-hint" style={{ marginBottom: 20 }}>Every submitted form becomes a new lead in Customers &amp; leads, and uploaded files appear in that lead's documents.</p>

          <div className="row-gap" style={{ marginBottom: 30 }}>
            <button className="btn primary" disabled={busy} onClick={save}><Icon name="check" />{busy ? 'Saving…' : form ? 'Save changes' : 'Save & get link'}</button>
            <button className="btn" onClick={onCancel}>Cancel</button>
          </div>
        </>)}
    </>
  );
}