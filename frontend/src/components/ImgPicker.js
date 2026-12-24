import { useRef, useState } from 'react';
import { openDataUrl } from './FilePick';
import './imgpicker.css';

// Photo ko chhota (max 1400px JPEG) karke data URL banata hai taaki upload halka rahe
const shrink = file => new Promise((ok, no) => {
  const r = new FileReader();
  r.onerror = () => no(new Error('Could not read the photo'));
  r.onload = () => {
    const img = new Image();
    img.onerror = () => no(new Error('This file is not a valid photo'));
    img.onload = () => {
      const k = Math.min(1, 1400 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      ok(c.toDataURL('image/jpeg', 0.78));
    };
    img.src = r.result;
  };
  r.readAsDataURL(file);
});

export const MAX_PICS = 6;

// old = purani saved photos [{id,name,data}], fresh = nayi [{name,data}]
export function ImgPicker({ old = [], setOld, fresh, setFresh, onError }) {
  const ref = useRef(null), cam = useRef(null), [busy, setBusy] = useState(false);
  const total = old.length + fresh.length;
  const add = async e => {
    const files = [...e.target.files].filter(f => f.type.startsWith('image/')); e.target.value = '';
    if (!files.length) return onError && onError('Please choose photos (JPG / PNG)');
    setBusy(true); onError && onError('');
    try {
      const got = [];
      for (const f of files.slice(0, MAX_PICS - total)) got.push({ name: f.name.replace(/\.[^.]+$/, '').slice(0, 100) + '.jpg', data: await shrink(f) });
      setFresh([...fresh, ...got]);
      if (files.length > MAX_PICS - total && onError) onError(`Only ${MAX_PICS} photos are allowed`);
    } catch (x) { onError && onError(x.message); } finally { setBusy(false); }
  };
  return (
    <div className="ip">
      <div className="ip-grid">
        {old.map(p => <figure key={'o' + p.id}><img src={p.data} alt={p.name} onClick={() => openDataUrl(p.data, p.name)} /><button type="button" aria-label="Remove photo" onClick={() => setOld(old.filter(o => o.id !== p.id))}>×</button></figure>)}
        {fresh.map((p, i) => <figure key={'n' + i}><img src={p.data} alt={p.name} onClick={() => openDataUrl(p.data, p.name)} /><button type="button" aria-label="Remove photo" onClick={() => setFresh(fresh.filter((_, j) => j !== i))}>×</button></figure>)}
      </div>
      {total < MAX_PICS && <div className="ip-btns">
        <button type="button" disabled={busy} onClick={() => cam.current.click()}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8h3l1.6-2h6.8L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" /><circle cx="12" cy="13" r="3.6" /></svg>{busy ? 'Adding…' : 'Camera'}</button>
        <button type="button" disabled={busy} onClick={() => ref.current.click()}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="8.5" cy="9.5" r="1.6" /><path d="M21 16l-5-5-8 9" /></svg>Gallery</button>
      </div>}
      <input ref={ref} type="file" accept="image/*" multiple hidden onChange={add} />
      <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={add} />
      <small className="ip-hint">{total} of {MAX_PICS} photos · tap a photo to view it</small>
    </div>);
}

export function Thumbs({ files }) {
  if (!files || !files.length) return null;
  return <div className="ip-grid ro">{files.map(p => <figure key={p.id}><img src={p.data} alt={p.name} onClick={() => openDataUrl(p.data, p.name)} /></figure>)}</div>;
}
