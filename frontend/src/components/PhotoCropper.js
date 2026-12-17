import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './photocropper.css';

const OUT = 256; // final photo 256x256 JPEG (~20 KB)
const MAX_ZOOM = 4;

// Photo crop karne ka popup: ungli / mouse se khiskao, zoom karo, ghumao, phir "Save photo".
// Props: file (image File), onCancel(), onDone(dataUrl JPEG 256x256), title
export default function PhotoCropper({ file, onCancel, onDone, title = 'Adjust your photo' }) {
  const [img, setImg] = useState(null), [err, setErr] = useState('');
  const [zoom, setZoom] = useState(1), [rot, setRot] = useState(0), [pos, setPos] = useState({ x: 0, y: 0 }), [busy, setBusy] = useState(false);
  const V = useMemo(() => Math.max(220, Math.min(340, (typeof window !== 'undefined' ? window.innerWidth : 360) - 64)), []);
  const ptrs = useRef(new Map()), last = useRef({ d: 0 }), box = useRef();

  // photo kholo
  useEffect(() => {
    if (!file || !/^image\//.test(file.type)) { setErr('Please choose an image file.'); return undefined; }
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => setImg(im);
    im.onerror = () => setErr('This image cannot be opened. Try another photo.');
    im.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // Ghumane par width/height badal jati hai
  const sw = img ? (rot % 180 ? img.height : img.width) : 1, sh = img ? (rot % 180 ? img.width : img.height) : 1;
  const base = V / Math.min(sw, sh), s = base * zoom;   // zoom 1 = poora square bhar jaye (cover)
  const clamp = useCallback((p, z = zoom, r = rot) => {
    if (!img) return p;
    const w = (r % 180 ? img.height : img.width) * base * z, h = (r % 180 ? img.width : img.height) * base * z;
    const mx = Math.max(0, (w - V) / 2), my = Math.max(0, (h - V) / 2);
    return { x: Math.min(mx, Math.max(-mx, p.x)), y: Math.min(my, Math.max(-my, p.y)) };
  }, [img, base, V, zoom, rot]);

  const setZ = z => { const nz = Math.min(MAX_ZOOM, Math.max(1, z)); setZoom(nz); setPos(p => clamp(p, nz)); };
  const rotate = () => { const nr = (rot + 90) % 360; setRot(nr); setPos(p => clamp({ x: 0, y: 0 }, zoom, nr)); };
  const reset = () => { setZoom(1); setRot(0); setPos({ x: 0, y: 0 }); };

  // mouse / touch: ek ungli = khiskao, do ungli = pinch zoom
  const down = e => { e.currentTarget.setPointerCapture(e.pointerId); ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); last.current.d = 0; };
  const move = e => {
    const m = ptrs.current; if (!m.has(e.pointerId)) return;
    const prev = m.get(e.pointerId), cur = { x: e.clientX, y: e.clientY };
    if (m.size === 1) setPos(p => clamp({ x: p.x + cur.x - prev.x, y: p.y + cur.y - prev.y }));
    m.set(e.pointerId, cur);
    if (m.size === 2) {
      const [a, b] = [...m.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (last.current.d) setZ(zoom * (d / last.current.d));
      last.current.d = d;
    }
  };
  const up = e => { ptrs.current.delete(e.pointerId); last.current.d = 0; };
  const wheel = e => { e.preventDefault(); setZ(zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08)); };
  useEffect(() => { const el = box.current; if (!el) return undefined; const h = e => wheel(e); el.addEventListener('wheel', h, { passive: false }); return () => el.removeEventListener('wheel', h); }); // eslint-disable-line
  const key = e => {
    const st = 12;
    if (e.key === 'ArrowLeft') { e.preventDefault(); setPos(p => clamp({ ...p, x: p.x + st })); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); setPos(p => clamp({ ...p, x: p.x - st })); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setPos(p => clamp({ ...p, y: p.y + st })); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setPos(p => clamp({ ...p, y: p.y - st })); }
    else if (e.key === '+' || e.key === '=') setZ(zoom * 1.1);
    else if (e.key === '-') setZ(zoom / 1.1);
  };
  useEffect(() => { const h = e => e.key === 'Escape' && onCancel(); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [onCancel]);

  const save = () => {
    if (!img) return;
    setBusy(true);
    const c = document.createElement('canvas'), k = OUT / V; c.width = c.height = OUT;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, OUT, OUT);
    g.translate(OUT / 2 + pos.x * k, OUT / 2 + pos.y * k); g.rotate((rot * Math.PI) / 180); g.scale(s * k, s * k);
    g.drawImage(img, -img.width / 2, -img.height / 2);
    onDone(c.toDataURL('image/jpeg', 0.86));
  };

  return (
    <div className="pc-bg" onMouseDown={e => e.target === e.currentTarget && onCancel()}>
      <div className="pc" role="dialog" aria-modal="true" aria-label={title}>
        <h3>{title}</h3>
        <p className="pc-hint">Drag to move. Pinch or use the slider to zoom.</p>
        {err ? <p className="pc-err" role="alert">{err}</p> : !img ? <div className="pc-load" style={{ width: V, height: V }}>Loading…</div> : (
          <div className="pc-view" ref={box} style={{ width: V, height: V }} tabIndex={0} role="application" aria-label="Photo crop area. Use arrow keys to move, plus and minus to zoom."
            onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}>
            <img src={img.src} alt="" draggable={false} style={{ width: img.width, height: img.height, transform: `translate(-50%,-50%) translate(${pos.x}px,${pos.y}px) rotate(${rot}deg) scale(${s})` }} />
            <span className="pc-mask" /><span className="pc-grid" />
          </div>)}
        {img && <>
          <div className="pc-zoom"><button type="button" aria-label="Zoom out" onClick={() => setZ(zoom / 1.2)}>−</button>
            <input type="range" min="1" max={MAX_ZOOM} step="0.01" value={zoom} aria-label="Zoom" onChange={e => setZ(Number(e.target.value))} />
            <button type="button" aria-label="Zoom in" onClick={() => setZ(zoom * 1.2)}>+</button></div>
          <div className="pc-tools"><button type="button" onClick={rotate}>⟳ Rotate</button><button type="button" onClick={reset}>Reset</button></div></>}
        <div className="pc-act"><button type="button" className="pc-cancel" onClick={onCancel}>Cancel</button><button type="button" className="pc-save" disabled={!img || busy} onClick={save}>{busy ? 'Saving…' : 'Save photo'}</button></div>
      </div>
    </div>);
}
