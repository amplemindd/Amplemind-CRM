import { useRef } from 'react';
import Icon from './Icon';
import { useUI } from './UI';

// Logo / stamp chunne ka box. Image PNG hi rehti hai (transparent hissa kaayam), badi ho to chhoti kar di jati hai.
// "Remove white background" = scan / photo ka safed background transparent kar deta hai (stamp ke liye kaam ka)
const toPng = (file, maxPx) => new Promise((resolve, reject) => {
  if (!file || !/^image\//.test(file.type)) return reject(new Error('Please choose an image file'));
  if (file.size > 12 * 1024 * 1024) return reject(new Error('Image is too large (max 12 MB)'));
  const url = URL.createObjectURL(file), img = new Image();
  img.onload = () => {
    const k = Math.min(1, maxPx / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url); resolve(c.toDataURL('image/png'));
  };
  img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read this image')); };
  img.src = url;
});

const whiteToClear = src => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
    for (let i = 0; i < p.length; i += 4) {
      const lum = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
      if (lum > 245) p[i + 3] = 0; else if (lum > 205) p[i + 3] = Math.min(p[i + 3], Math.round((245 - lum) / 40 * 255)); // kinare smooth
    }
    g.putImageData(d, 0, 0); resolve(c.toDataURL('image/png'));
  };
  img.onerror = () => reject(new Error('Could not read this image'));
  img.src = src;
});

export default function BrandImage({ value, onChange, maxPx = 600, label = 'Choose image', id, clearable = false }) {
  const ui = useUI();
  const ref = useRef();
  const pick = async e => {
    const f = e.target.files && e.target.files[0]; e.target.value = '';
    if (!f) return;
    try { onChange(await toPng(f, maxPx)); } catch (er) { ui.toast(er.message, 'err'); }
  };
  const clean = async () => { try { onChange(await whiteToClear(value)); } catch (er) { ui.toast(er.message, 'err'); } };
  return (
    <div className="imgpick">
      <div className="imgbox" style={{ width: 110, height: 90, background: 'repeating-conic-gradient(#eef0f4 0% 25%, #fff 0% 50%) 0 0/14px 14px' }}>
        {value ? <img src={value} alt="Preview" style={{ objectFit: 'contain' }} /> : <Icon name="file" />}
      </div>
      <div className="imgbtns">
        <input ref={ref} id={id} type="file" accept="image/*" hidden onChange={pick} />
        <button type="button" className="btn sm" onClick={() => ref.current.click()}><Icon name="upload" />{value ? 'Change' : label}</button>
        {value && clearable && <button type="button" className="btn sm" onClick={clean}>Remove white background</button>}
        {value && <button type="button" className="btn sm" onClick={() => onChange('')}>Remove</button>}
      </div>
    </div>
  );
}
