import { MODE } from './appMode';

const BASE = 'amplemind_session' + (MODE ? '_' + MODE : '');
const store = () => window.localStorage;
export const isStudentPath = path => /^\/student(-login|-portal)?(\/|$)/.test(path);
const onStudentPage = () => typeof window !== 'undefined' && isStudentPath(window.location.pathname);
const STUDENT = BASE + '_student';
const KEY = () => (onStudentPage() ? STUDENT : BASE);
export const crmKey = () => { const u = (getSession() || {}).user; return 'amplemind_crm' + (onStudentPage() ? '_student' : '') + (u ? `_${u.role}_${u.id}_${u.tenant || u.tenant_id || u.username || ''}` : ''); };

const tab = () => window.sessionStorage;
const parse = v => { try { return JSON.parse(v); } catch (e) { return null; } };
const read = k => { try { return parse(store().getItem(k)); } catch (e) { return null; } };
const mine = k => { try { return tab().getItem(k); } catch (e) { return null; } };
const keep = (k, v) => { try { tab().setItem(k, v); } catch (e) { /* ignore */ } };
const OUT = BASE + '_out';
const loggedOut = token => (read(OUT) || []).includes(String(token).slice(-40));
const keyFor = user => (user && user.role === 'student' ? STUDENT : BASE);
export const saveSession = (token, user) => {
  const k = keyFor(user), value = JSON.stringify({ token, user });
  const same = (parse(mine(k)) || {}).token === token;
  keep(k, value);
  const last = read(k);
  try { if (!same || !last || last.token === token) store().setItem(k, value); } catch (e) { }
};
export const clearSession = user => {
  const k = user ? keyFor(user) : KEY();
  const s = parse(mine(k)) || read(k);
  keep(k, 'out');
  if (!s) return;
  try {
    store().setItem(OUT, JSON.stringify([...(read(OUT) || []), String(s.token).slice(-40)].slice(-30)));
    if ((read(k) || {}).token === s.token) store().removeItem(k);
  } catch (e) { /* ignore */ }
};
export const getSession = () => {
  const old = read(BASE);
  if (old && old.user && old.user.role === 'student') {
    try { if (!store().getItem(STUDENT)) store().setItem(STUDENT, JSON.stringify(old)); store().removeItem(BASE); } catch (e) { /* ignore */ }
  }
  const k = KEY(), v = mine(k);
  if (v === 'out') return null;
  const s = parse(v);
  if (s) {
    if (!loggedOut(s.token)) return s;
    keep(k, 'out'); return null;
  }
  const last = read(k);
  if (!last || loggedOut(last.token)) return null;
  keep(k, JSON.stringify(last));
  return last;
};
