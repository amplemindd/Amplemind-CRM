import { useEffect, useRef, useState } from 'react';
import { brand } from '../company';
import { copyText } from '../utils';
import { drawQr } from '../qr';
import Icon from './Icon';
import { useUI } from './UI';

const slug = s => String(s || 'form').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'form';

// QR code (poore QR ke peeche company ka halka logo) + Download button. logo = alag logo dena ho to (Settings ke preview me), nahi to company ka QR logo
export function QrPanel({ url, title, logo, size = 220, compact = false }) {
  const ref = useRef(null);
  const [err, setErr] = useState('');
  const useLogo = logo !== undefined ? logo : brand().qrLogo;

  useEffect(() => {
    let on = true;
    setErr('');
    if (ref.current) drawQr(ref.current, url, { logo: useLogo, caption: compact ? '' : title, sub: compact ? '' : 'Scan to open the form', px: 900 }).catch(e => { if (on) setErr(e.message || 'Could not make the QR code'); });
    return () => { on = false; };
  }, [url, title, useLogo, compact]);

  const download = () => {
    if (!ref.current) return;
    ref.current.toBlob(blob => {
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = `${slug(title)}-qr.png`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }, 'image/png');
  };

  return (
    <div style={{ display: 'grid', gap: 10, justifyItems: 'center' }}>
      {err ? <div className="alert" role="alert">{err}</div> : (
        <canvas ref={ref} aria-label={`QR code for ${title || 'the form'}`} style={{ width: size, maxWidth: '100%', height: 'auto', borderRadius: 12, border: '1px solid var(--line, #e3e7ee)', background: '#fff' }} />)}
      {!compact && <button type="button" className="btn primary" onClick={download} disabled={!!err}><Icon name="file" />Download QR (PNG)</button>}
    </div>
  );
}

// Poori screen par QR dikhao: scan karte hi wahi form khulta hai
export default function QrModal({ url, title, onClose }) {
  const ui = useUI();
  const [saved, setSaved] = useState(false);
  const [noLogo, setNoLogo] = useState(false);        // is QR se logo hatao (sirf isi QR ke liye)
  const hasLogo = !!brand().qrLogo;
  useEffect(() => {
    const k = e => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  const copy = async () => { const ok = await copyText(url); ui.toast(ok ? 'Link copied' : 'Could not copy. Please copy it manually.'); setSaved(ok); };

  return (
    <div role="presentation" onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(15,27,51,.55)', display: 'grid', placeItems: 'center', padding: 16, overflowY: 'auto' }}>
      <div role="dialog" aria-modal="true" aria-label="QR code" onClick={e => e.stopPropagation()}
        style={{ background: '#fff', borderRadius: 16, padding: 22, width: 'min(420px, 100%)', boxShadow: '0 20px 60px rgba(0,0,0,.3)' }}>
        <div className="row-gap" style={{ marginBottom: 12, alignItems: 'center' }}>
          <h3 style={{ margin: 0, flex: 1 }}>QR code</h3>
          <button className="btn icon" aria-label="Close" onClick={onClose}><Icon name="x" /></button>
        </div>
        <QrPanel url={url} title={title} size={300} logo={noLogo ? '' : undefined} />
        {hasLogo && (
          <div style={{ textAlign: 'center', marginTop: 8 }}>
            <button type="button" className="btn sm" onClick={() => setNoLogo(x => !x)}>
              <Icon name={noLogo ? 'upload' : 'x'} />{noLogo ? 'Add logo back' : 'Remove logo from QR'}
            </button>
          </div>)}
        <p className="muted" style={{ fontSize: 13, textAlign: 'center', margin: '12px 0 0' }}>Download it, print it or send it. When someone scans it with their phone camera, this form opens directly.</p>
        <div className="row-gap" style={{ justifyContent: 'center', marginTop: 12 }}>
          <button className="btn" onClick={copy}><Icon name="copy" />{saved ? 'Copied' : 'Copy link'}</button>
          <button className="btn" onClick={onClose}>Close</button>
        </div>
        <p className="muted" style={{ fontSize: 12, textAlign: 'center', margin: '10px 0 0' }}>To change or remove the logo for all QR codes, go to Settings, Company branding.</p>
      </div>
    </div>
  );
}
