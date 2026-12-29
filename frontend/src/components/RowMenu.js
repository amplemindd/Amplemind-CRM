import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon';
import './rowmenu.css';

// Table row ka ⋮ menu. Menu body me khulta hai (position: fixed), isliye table ke scroll me kat nahi jata.
export default function RowMenu({ items }) {
  const [pos, setPos] = useState(null), btn = useRef(), menu = useRef();
  const close = () => setPos(null);
  const toggle = () => {
    if (pos) return close();
    const r = btn.current.getBoundingClientRect(), h = items.length * 44 + 14, below = window.innerHeight - r.bottom > h + 8;
    return setPos({ top: below ? r.bottom + 6 : Math.max(8, r.top - h - 6), right: Math.max(8, window.innerWidth - r.right) });
  };
  useEffect(() => {
    if (!pos) return undefined;
    const off = e => { if (menu.current && !menu.current.contains(e.target) && !btn.current.contains(e.target)) close(); };
    const key = e => {
      if (e.key === 'Escape') { close(); btn.current.focus(); }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); const els = [...menu.current.querySelectorAll('button')], i = els.indexOf(document.activeElement);
        els[(i + (e.key === 'ArrowDown' ? 1 : -1) + els.length) % els.length].focus();
      }
    };
    document.addEventListener('mousedown', off); document.addEventListener('touchstart', off); document.addEventListener('keydown', key);
    window.addEventListener('scroll', close, true); window.addEventListener('resize', close);
    const first = menu.current && menu.current.querySelector('button');
    if (first) first.focus({ preventScroll: true });
    return () => { document.removeEventListener('mousedown', off); document.removeEventListener('touchstart', off); document.removeEventListener('keydown', key); window.removeEventListener('scroll', close, true); window.removeEventListener('resize', close); };
  }, [pos]);
  return (
    <>
      <button ref={btn} type="button" className="btn icon rm-btn" aria-label="Actions" aria-haspopup="menu" aria-expanded={!!pos} title="Actions" onClick={toggle}><Icon name="dots" /></button>
      {pos && createPortal(
        <div ref={menu} className="rm-menu" role="menu" style={{ top: pos.top, right: pos.right }}>
          {items.map(([l, ic, fn, kind]) => <button key={l} role="menuitem" type="button" className={'rm-i' + (kind ? ' ' + kind : '')} onClick={() => { close(); fn(); }}><Icon name={ic} />{l}</button>)}
        </div>, document.body)}
    </>);
}
