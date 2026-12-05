import { useRef } from 'react';
import Icon from './Icon';
import { useUI } from './UI';

// Signature chunne ka box. Safed kagaz par sign karke saaf photo / scan upload karo:
// safed background apne aap transparent ho jata hai, taaki PDF me signature seedha chhapa dikhe.
const toTransparentPng = file => new Promise((resolve, reject) => {
  if (!file || !/^image\//.test(file.type)) return reject(new Error('Please choose an image of the signature'));
  const url = URL.createObjectURL(file), img = new Image();
  img.onload = () => {
    const k = Math.min(1, 700 / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
    const g = c.getContext('2d'); g.drawImage(img, 0, 0, c.width, c.height);
    const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
    let minX = c.width, minY = c.height, maxX = 0, maxY = 0;
    for (let i = 0; i < p.length; i += 4) {
      const lum = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
      const a = lum > 225 ? 0 : Math.min(255, (225 - lum) * 3.2); // jitna halka, utna transparent
      if (a > 30) { const px = (i / 4) % c.width, py = Math.floor(i / 4 / c.width); if (px < minX) minX = px; if (px > maxX) maxX = px; if (py < minY) minY = py; if (py > maxY) maxY = py; }
      p[i + 3] = a; p[i] = Math.min(p[i], 40); p[i + 1] = Math.min(p[i + 1], 50); p[i + 2] = Math.min(p[i + 2], 140); // gehri neeli / kali syahi
    }
    URL.revokeObjectURL(url);
    if (maxX <= minX || maxY <= minY) return reject(new Error('No signature found in this image. Sign on white paper with a dark pen.'));
    g.putImageData(d, 0, 0);
    const w = maxX - minX + 1, h = maxY - minY + 1, o = document.createElement('canvas'); o.width = w; o.height = h; // khali kinare kaat do
    o.getContext('2d').drawImage(c, minX, minY, w, h, 0, 0, w, h);
    resolve(o.toDataURL('image/png'));
  };
  img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read this image')); };
  img.src = url;
});

export default function SignaturePick({ value, onChange, id }) {
  const ui = useUI();
  const ref = useRef();
  const pick = async e => {
    const f = e.target.files && e.target.files[0]; e.target.value = '';
    if (!f) return;
    try { onChange(await toTransparentPng(f)); } catch (er) { ui.toast(er.message, 'err'); }
  };
  return (
    <div className="sigpick">
      <div className={'sigbox ' + (value ? 'has' : '')}>{value ? <img src={value} alt="Signature preview" /> : <span><Icon name="edit" />No signature added</span>}</div>
      <div className="imgbtns">
        <input ref={ref} id={id} type="file" accept="image/*" hidden onChange={pick} />
        <button type="button" className="btn sm" onClick={() => ref.current.click()}><Icon name="plus" />{value ? 'Change signature' : 'Add signature'}</button>
        {value && <button type="button" className="btn sm" onClick={() => onChange('')}>Remove</button>}
      </div>
    </div>
  );
}