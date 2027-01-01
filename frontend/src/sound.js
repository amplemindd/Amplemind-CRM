let ctx = null;
const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
const getCtx = () => {
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
};

let unlocked = false;
export const unlockAudio = () => {
  if (unlocked || typeof window === 'undefined') return;
  unlocked = true;
  const on = () => { getCtx(); };
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => window.addEventListener(ev, on, { once: true, passive: true }));
};

const tone = (c, freq, t0, dur, vol = 0.5) => {
  const o = c.createOscillator(), g = c.createGain();
  o.type = 'triangle'; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(c.destination);
  o.start(t0); o.stop(t0 + dur + 0.05);
};

const buzz = pattern => { try { if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(pattern); } catch (e) { /* ignore */ } };

export const chime = () => {
  buzz([700, 200, 700, 200, 1000]);
  const c = getCtx(); if (!c) return;
  const t = c.currentTime;
  tone(c, 880, t, 0.3); tone(c, 1175, t + 0.2, 0.3); tone(c, 1568, t + 0.4, 0.7); // 3 notes: ting-ting-tiing
};

export const startRing = kind => {
  const c = getCtx();
  if (!c) { if (kind === 'in') { const v = () => buzz([1500, 400, 1500]); v(); const vid = setInterval(v, 2800); return () => { clearInterval(vid); buzz(0); }; } return () => {}; }
  const play = () => {
    if (kind === 'in') buzz([1500, 400, 1500]);
    const t = c.currentTime;
    if (kind === 'in') [0, 0.55, 1.1].forEach(o => { tone(c, 440, t + o, 0.45, 0.55); tone(c, 480, t + o, 0.45, 0.55); });
    else tone(c, 425, t, 1.2, 0.2);
  };
  play();
  const id = setInterval(play, kind === 'in' ? 2800 : 3500);
  return () => { clearInterval(id); if (kind === 'in') buzz(0); };
};

export const desktopNotify = (title, body, tag) => {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    if (!document.hidden && document.hasFocus()) return;
    const seg = String(window.__APP__ || '').trim() || 'admin';
    const icon = '/icons/' + seg + '-192.png', badge = '/icons/badge.png';
    const call = tag === 'crm-call';
    const opts = { body: body || '', tag: tag || undefined, renotify: !!tag, icon, badge, silent: false, requireInteraction: call,
      vibrate: call ? [1500, 400, 1500, 400, 1500] : [700, 200, 700, 200, 1000], data: { url: window.location.pathname || '/' } };
    const legacy = () => { try { const n = new Notification(title, { body: opts.body, tag: opts.tag }); n.onclick = () => { window.focus(); n.close(); }; } catch (e) { /* ignore */ } };
    if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) {
      navigator.serviceWorker.getRegistration().then(reg => (reg ? reg.showNotification(title, opts) : legacy())).catch(legacy);
    } else legacy();
  } catch (e) { }
};
