// Company ki branding (naam, logo, stamp, signature, template, rang). Har CRM ki apni.
// Quotation / salary slip / offer letter ka PDF yahin se data leta hai. Admin Settings > "Admin login" me badalta hai.
import { api } from './api';
import { getSession } from './auth';
import { COMPANY, EMAIL, WEBSITE } from './config';
import { CONTACT, LOGO } from './brand';
import { SIGN, STAMP } from './stamp';

export const TEMPLATES = [
  { key: 'classic', name: 'Classic Dark', desc: 'Dark header bar with colour accents' },
  { key: 'modern', name: 'Modern Colour', desc: 'Full colour header, rounded boxes' },
  { key: 'clean', name: 'Clean Light', desc: 'White header with a thin colour line' },
  { key: 'elegant', name: 'Elegant Serif', desc: 'Centered header and serif fonts' },
  { key: 'split', name: 'Corporate Split', desc: 'Two-tone header and bold totals' },
];
export const DEFAULT_COLOR = '#5aa02c', DEFAULT_DARK = '#10241d';

let PROFILE = {};   // server se aayi saved branding
let TENANT = '';    // CRM ka naam ('' = main Amplemind CRM)
export const setBrandTenant = name => { TENANT = name || ''; };

// Is CRM ke business ke naam (Quotation -> Enquiry Quotation ...). PDF aur screens yahin se naam lete hain.
let TERMS = { quote: 'Quotation', quotes: 'Quotations' };
export const setBrandTerms = t => { TERMS = { quote: 'Quotation', quotes: 'Quotations', ...(t || {}) }; };
export const quoteTerm = () => TERMS;

// Page khulte hi / save ke baad chalta hai. Fail ho to default branding hi chalti hai.
export const loadBrand = async () => {
  try {
    const s = getSession();
    if (!s || !s.token) { PROFILE = {}; return; }
    PROFILE = (await api('GET', 'company')) || {};
  } catch (e) { /* default branding */ }
  try { window.dispatchEvent(new Event('crm-brand')); } catch (e) { /* ignore */ } // sidebar logo wagairah dobara draw ho
};

// ---------- rang ----------
const hex = h => { const m = /^#?([0-9a-f]{6})$/i.exec(String(h || '')); return m ? [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)) : [90, 160, 44]; };
const toHex = a => '#' + a.map(x => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('');
export const mix = (a, b, t) => { const x = hex(a), y = hex(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); }; // t=0 -> a, t=1 -> b
const ORIG = { dk: '#10241d', dk2: '#1c3d2f', ac: '#5aa02c', ac2: '#8cc63f', title: '#2f7d1f', soft: '#f2f6f3', soft2: '#eaf3ec', line: '#e1e6e3' };
const REPL = { '#10241d': 'dk', '#1c3d2f': 'dk2', '#5aa02c': 'ac', '#8cc63f': 'ac2', '#2f7d1f': 'title', '#2f7d1c': 'title', '#f2f6f3': 'soft', '#f4f8f5': 'soft', '#eaf3ec': 'soft2', '#e1e6e3': 'line', '#dfe8e2': 'line', '#e7eee9': 'line' };

export const palette = b => {
  if (b.color.toLowerCase() === DEFAULT_COLOR && b.dark.toLowerCase() === DEFAULT_DARK) return ORIG;
  return { dk: b.dark, dk2: mix(b.dark, '#ffffff', 0.14), ac: b.color, ac2: mix(b.color, '#ffffff', 0.3), title: mix(b.color, '#000000', 0.25),
    soft: mix(b.color, '#ffffff', 0.92), soft2: mix(b.color, '#ffffff', 0.85), line: mix(b.color, '#ffffff', 0.82) };
};
// CSS me purane (Amplemind) rang is company ke rang se badal do
export const paint = (css, p) => (p === ORIG ? css : css.replace(/#[0-9a-f]{6}/gi, h => (p[REPL[h.toLowerCase()]] || h)));

// ---------- branding object (PDF banate waqt) ----------
const stripSuffix = n => n.replace(/\b(pvt\.?|private|ltd\.?|limited|llp|inc\.?|opc)\b/gi, '').replace(/\s+/g, ' ').trim() || n;
const esc = v => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// over = abhi save nahi hue form ki values (Settings me preview ke liye)
export const brand = (over = {}) => {
  const p = { ...PROFILE, ...over };
  const main = !TENANT;
  const own = !!p.name;                    // admin ne naam khud likha
  const name = p.name || (main ? COMPANY : TENANT) || 'Your Company';
  const defaultMark = main && !own;        // Amplemind ka original AMPLEMIND wordmark
  const words = stripSuffix(name).toUpperCase().split(/\s+/);
  const wordmark = defaultMark ? 'AMPLE<i>MIND</i>' : words.length > 1 ? `${esc(words[0])} <i>${esc(words.slice(1).join(' '))}</i>` : esc(words[0]);
  const tpl = TEMPLATES.some(t => t.key === p.template) ? p.template : 'classic';
  const color = /^#[0-9a-f]{6}$/i.test(p.color || '') ? p.color : DEFAULT_COLOR;
  const dark = /^#[0-9a-f]{6}$/i.test(p.dark || '') ? p.dark : (p.color ? mix(color, '#000000', 0.74) : DEFAULT_DARK);
  return {
    main, name, tpl, color, dark, wordmark,
    short: defaultMark ? 'AMPLEMIND' : stripSuffix(name).toUpperCase(), // offer letter me "at AMPLEMIND"
    long: wordmark.replace(/<[^>]+>/g, '').length > 16,
    initials: words.slice(0, 2).map(w => w[0]).join(''),
    tagline: p.tagline || (defaultMark ? 'Technologies.Pvt.Ltd' : ''),
    phone: p.phone || (main ? CONTACT : ''), email: p.email || (main ? EMAIL : ''), website: p.website || (main ? WEBSITE : ''),
    address: p.address || '', gst: p.gst_no || '',
    logo: p.logo || (main ? LOGO : ''),
    qrLogo: Number(p.qr_off) === 1 ? '' : (p.qr_logo || p.logo || (main ? LOGO : '')), // qr_off = QR me koi logo nahi (plain QR) // QR code ke beech me aane wali image (Settings me alag se set hoti hai)
    stamp: p.stamp || (main ? STAMP : ''),
    sign: p.signature || (main ? SIGN : ''),
    signTilt: p.signature ? 0 : 30,        // Amplemind ki purani sign tilted thi; nayi upload ki hui sign seedhi
    signName: p.signatory_name || (main ? 'Sunny Mate' : ''),
    signTitle: p.signatory_title || (main ? 'CEO & Founder' : ''),
    footer: p.footer_note || 'Thank you for your business',
    set: { phone: !!p.phone, email: !!p.email, website: !!p.website, stamp: !!p.stamp, sign: !!p.signature, signName: !!p.signatory_name }, // admin ne khud bhara
  };
};
