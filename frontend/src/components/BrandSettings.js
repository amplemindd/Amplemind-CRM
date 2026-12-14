import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { brand, loadBrand, TEMPLATES, DEFAULT_COLOR } from '../company';
import { printQuotation, printSalarySlip, quotationDoc, slipDoc } from '../printA4';
import { addDays, today } from '../utils';
import BrandImage from './BrandImage';
import Icon from './Icon';
import { QrPanel } from './QrCard';
import SignaturePick from './SignaturePick';
import { useUI } from './UI';

// Admin login page me: company ka apna branding. Quotation, salary slip aur offer letter ke PDF me yahi dikhta hai.
const EMPTY = { name: '', tagline: '', phone: '', email: '', website: '', address: '', gst_no: '', logo: '', stamp: '', signature: '', qr_logo: '', qr_off: 0,
  signatory_name: '', signatory_title: '', template: 'classic', color: '', dark: '', footer_note: '' };

const SAMPLE_Q = {
  no: 'QT-0001', qdate: today(), valid_till: addDays(today(), 15), client: 'Sample Client Pvt Ltd', contact: 'Mr. Sharma', client_phone: '+91 98765 43210', client_address: 'Nagpur, Maharashtra',
  items_json: JSON.stringify([{ name: 'Website design', desc: '5 pages, mobile friendly', qty: 1, rate: 25000, disc: 0 }, { name: 'Hosting (1 year)', desc: 'Domain and hosting', qty: 1, rate: 6000, disc: 10 }]),
  gst_on: 1, gst_rate: 18, terms: 'This quotation is valid until the date shown above.\nPayment terms: 50% advance and the balance on delivery.\nAll prices are in Indian Rupees (INR).', notes: '',
};
const SAMPLE_S = { employee: 'Rahul Sharma', employee_id: 1, designation: 'Senior Executive', slip_month: today().slice(0, 7), basic: 25000, hra: 5000, allowances: 2000, bonus: 1000, deductions: 1500, paid_on: today(), hr_name: '' };

// Template ka chhota asli preview (A4 page chhota karke)
function Thumb({ form, tpl, kind }) {
  const doc = useMemo(() => {
    const b = brand({ ...form, template: tpl });
    const d = kind === 'q' ? quotationDoc(SAMPLE_Q, b) : slipDoc(SAMPLE_S, b);
    return `<!doctype html><html><head><meta charset="utf-8"><style>${d.css} html,body{margin:0;background:#fff;overflow:hidden}</style></head><body>${d.html}</body></html>`;
  }, [form, tpl, kind]);
  return (
    <div style={{ width: 150, height: 212, overflow: 'hidden', borderRadius: 6, border: '1px solid var(--line, #e3e7ee)', background: '#fff', position: 'relative' }}>
      <iframe title={tpl} srcDoc={doc} tabIndex={-1} style={{ width: 794, height: 1123, border: 0, transform: 'scale(0.189)', transformOrigin: 'top left', pointerEvents: 'none' }} />
    </div>
  );
}

export default function BrandSettings() {
  const ui = useUI();
  const [v, setV] = useState(null);
  const [kind, setKind] = useState('q');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    let on = true;
    api('GET', 'company').then(p => { if (on) setV({ ...EMPTY, ...Object.fromEntries(Object.entries(p || {}).map(([k, x]) => [k, x == null ? '' : x])) }); })
      .catch(e => { if (on) { setV(EMPTY); ui.toast(e.message, 'err'); } });
    return () => { on = false; };
  }, [ui]);

  if (!v) return <div className="card"><div className="sk" style={{ height: 200 }} /></div>;
  const set = (k, x) => { setV(s => ({ ...s, [k]: x })); setErr(''); };
  const b = brand(v);
  const qrOff = Number(v.qr_off) === 1;                    // 1 = QR me koi logo nahi
  const qrShown = qrOff ? '' : (v.qr_logo || b.logo);     // QR me abhi jo logo dikhega
  const input = (k, label, ph, type = 'text') => <div><label htmlFor={'bs_' + k}>{label}</label><input id={'bs_' + k} type={type} placeholder={ph || ''} value={v[k]} onChange={e => set(k, e.target.value)} /></div>;

  const save = async () => {
    setBusy(true); setErr('');
    try { await api('PUT', 'company', v); await loadBrand(); ui.toast('Branding saved. New PDFs will use it.'); }
    catch (e) { setErr(e.message); }
    setBusy(false);
  };

  return (
    <div className="card" style={{ marginTop: 18 }}>
      <h3>Company branding for PDFs</h3>
      <p className="hint">Your logo, stamp, signature and design for <b>quotations, salary slips and offer letters</b>. Leave a box empty to skip it.</p>

      <h4 style={{ margin: '18px 0 10px' }}>1. Company details</h4>
      <div className="fg">
        {input('name', 'Company name', b.name)}
        {input('tagline', 'Tagline (under the name, optional)', 'e.g. Fresh food, every day')}
        {input('phone', 'Phone', '9876543210')}
        {input('email', 'Email', 'info@yourcompany.com', 'email')}
        {input('website', 'Website', 'yourcompany.com')}
        {input('gst_no', 'GST number (optional)', '')}
        <div className="w"><label htmlFor="bs_address">Address (optional)</label><textarea id="bs_address" rows={2} value={v.address} onChange={e => set('address', e.target.value)} /></div>
      </div>

      <h4 style={{ margin: '22px 0 10px' }}>2. Logo, stamp and signature</h4>
      <div className="fg">
        <div><label>Logo</label><BrandImage id="bs_logo" value={v.logo} onChange={x => set('logo', x)} label="Upload logo" maxPx={600} clearable />
          <div className="hint">Square or round logos look best. PNG with a transparent background is ideal.</div></div>
        <div><label>Company stamp</label><BrandImage id="bs_stamp" value={v.stamp} onChange={x => set('stamp', x)} label="Upload stamp" maxPx={500} clearable />
          <div className="hint">Appears on salary slips, offer letters and quotations. Use “Remove white background” for a scanned stamp.</div></div>
        <div><label>Authorised signature</label><SignaturePick id="bs_sign" value={v.signature} onChange={x => set('signature', x)} />
          <div className="hint">Sign on white paper with a dark pen and upload a clear photo.</div></div>
        <div>
          {input('signatory_name', 'Signatory name', 'e.g. Rahul Sharma')}
          <div style={{ marginTop: 12 }}>{input('signatory_title', 'Signatory designation', 'e.g. Director')}</div>
        </div>
      </div>

      <h4 style={{ margin: '22px 0 10px' }}>3. QR code logo</h4>
      <p className="hint" style={{ marginTop: 0 }}>The QR codes of your enquiry forms show this image faintly across the whole QR, in the background. Scanning still opens the form directly. Leave it empty to use your company logo.</p>
      <div className="fg">
        <div><label>Logo in the QR code background</label>
          {qrOff ? (
            <div>
              <p className="hint" style={{ margin: '0 0 8px' }}>Your QR codes will be plain, with no logo.</p>
              <button type="button" className="btn sm" onClick={() => set('qr_off', 0)}><Icon name="upload" />Show a logo again</button>
            </div>
          ) : (
            <>
              <BrandImage id="bs_qrlogo" value={v.qr_logo} onChange={x => set('qr_logo', x)} label="Upload QR logo" maxPx={400} clearable />
              <div className="hint">{v.qr_logo ? 'Using the image you uploaded.' : b.logo ? 'No QR image uploaded, so your company logo is used.' : 'No logo is used right now.'} A bold, simple logo works best. It is shown light, so the QR stays easy to scan.</div>
              {qrShown && <button type="button" className="btn sm" style={{ marginTop: 8 }} onClick={() => { set('qr_logo', ''); set('qr_off', 1); }}><Icon name="x" />Remove logo from QR</button>}
            </>
          )}
        </div>
        <div style={{ display: 'grid', justifyItems: 'start' }}><label>Preview</label><QrPanel url="https://yourcompany.com/form/sample" title="Preview" logo={qrShown} size={150} compact /></div>
      </div>

      <h4 style={{ margin: '22px 0 10px' }}>4. Choose a template</h4>
      <div className="row-gap" style={{ marginBottom: 12, flexWrap: 'wrap' }}>
        <span className="muted">Preview with:</span>
        <button type="button" className={'btn sm' + (kind === 'q' ? ' primary' : '')} onClick={() => setKind('q')}>Quotation</button>
        <button type="button" className={'btn sm' + (kind === 's' ? ' primary' : '')} onClick={() => setKind('s')}>Salary slip</button>
      </div>
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        {TEMPLATES.map(t => (
          <button key={t.key} type="button" onClick={() => set('template', t.key)} aria-pressed={b.tpl === t.key}
            style={{ textAlign: 'left', padding: 8, borderRadius: 10, cursor: 'pointer', background: '#fff', width: 168,
              border: b.tpl === t.key ? '2px solid var(--primary, #2f5bea)' : '2px solid var(--line, #e3e7ee)' }}>
            <Thumb form={v} tpl={t.key} kind={kind} />
            <div style={{ fontWeight: 700, marginTop: 8, fontSize: 13.5 }}>{b.tpl === t.key && <Icon name="check" />} {t.name}</div>
            <div className="muted" style={{ fontSize: 12 }}>{t.desc}</div>
          </button>))}
      </div>

      <div className="fg" style={{ marginTop: 18 }}>
        <div><label htmlFor="bs_color">Brand colour</label>
          <div className="row-gap"><input id="bs_color" type="color" value={b.color} onChange={e => set('color', e.target.value)} style={{ width: 54, height: 40, padding: 2 }} />
            <code>{b.color}</code>{v.color && <button type="button" className="btn sm" onClick={() => set('color', '')}>Reset</button>}</div></div>
        <div><label htmlFor="bs_dark">Dark colour (header, totals)</label>
          <div className="row-gap"><input id="bs_dark" type="color" value={b.dark} onChange={e => set('dark', e.target.value)} style={{ width: 54, height: 40, padding: 2 }} />
            <code>{b.dark}</code>{v.dark ? <button type="button" className="btn sm" onClick={() => set('dark', '')}>Auto</button> : <span className="muted">auto from brand colour</span>}</div></div>
        <div className="w">{input('footer_note', 'Footer line on quotations', 'Thank you for your business')}</div>
      </div>

      {err && <div className="alert" role="alert" style={{ marginTop: 12 }}>{err}</div>}
      <div className="row-gap" style={{ marginTop: 18, flexWrap: 'wrap' }}>
        <button type="button" className="btn primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save branding'}</button>
        <button type="button" className="btn" onClick={() => printQuotation(SAMPLE_Q, { preview: true, brand: v })}>Preview quotation</button>
        <button type="button" className="btn" onClick={() => printSalarySlip(SAMPLE_S, { preview: true, brand: v })}>Preview salary slip</button>
        {v.color === '' && v.template === 'classic' && <span className="muted">Default colours: {DEFAULT_COLOR}</span>}
      </div>
    </div>
  );
}
