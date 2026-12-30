import { MODE } from './appMode';

// Login phone me save rehta hai (localStorage): ek baar login ke baad dobara login nahi maangta, jab tak Logout na dabao.
// Har app (Admin / HR / Trainer ...) ka apna alag session hota hai, isliye ek app ka login doosre me nahi dikhta.
const BASE = 'amplemind_session' + (MODE ? '_' + MODE : '');
const store = () => window.localStorage;
// Student pages (/student-login, /student-portal, /student) ka session ALAG save hota hai.
// Isse ek hi browser me admin aur student dono saath chalte hain: registration link dusre tab me kholne par admin CRM nahi khulta,
// aur student login karne se admin ka login nahi hilta.
export const isStudentPath = path => /^\/student(-login|-portal)?(\/|$)/.test(path);
const onStudentPage = () => typeof window !== 'undefined' && isStudentPath(window.location.pathname);
const STUDENT = BASE + '_student';
const KEY = () => (onStudentPage() ? STUDENT : BASE);
// Company ki jaankari bhi har account ki alag, taaki dusre tab wali company ka naam na dikhe
export const crmKey = () => { const u = (getSession() || {}).user; return 'amplemind_crm' + (onStudentPage() ? '_student' : '') + (u ? `_${u.role}_${u.id}_${u.tenant || u.tenant_id || u.username || ''}` : ''); };

// Har tab apna login yaad rakhta hai (sessionStorage): refresh karne par wahi account rehta hai,
// chahe dusre tab me koi aur login kiya ho. localStorage me aakhri login rehta hai (naya tab / app dobara kholne ke liye).
const tab = () => window.sessionStorage;
const parse = v => { try { return JSON.parse(v); } catch (e) { return null; } };
const read = k => { try { return parse(store().getItem(k)); } catch (e) { return null; } };
const mine = k => { try { return tab().getItem(k); } catch (e) { return null; } };
const keep = (k, v) => { try { tab().setItem(k, v); } catch (e) { /* ignore */ } };
// Logout ho chuke login: isse dusre tabs bhi logout ho jate hain
const OUT = BASE + '_out';
const loggedOut = token => (read(OUT) || []).includes(String(token).slice(-40));
// Session kis jagah save hoga ye login karne wale ke role se tay hota hai, page ke link se nahi:
// student ka session kabhi admin / employee wali jagah par nahi jata.
const keyFor = user => (user && user.role === 'student' ? STUDENT : BASE);
export const saveSession = (token, user) => {
  const k = keyFor(user), value = JSON.stringify({ token, user });
  const same = (parse(mine(k)) || {}).token === token; // isi login ka update hai, naya login nahi
  keep(k, value);
  const last = read(k);
  try { if (!same || !last || last.token === token) store().setItem(k, value); } catch (e) { /* storage band hai */ }
};
export const clearSession = user => {
  const k = user ? keyFor(user) : KEY();
  const s = parse(mine(k)) || read(k);
  keep(k, 'out'); // is tab me refresh ke baad koi aur account apne aap na khule
  if (!s) return;
  try {
    store().setItem(OUT, JSON.stringify([...(read(OUT) || []), String(s.token).slice(-40)].slice(-30)));
    if ((read(k) || {}).token === s.token) store().removeItem(k);
  } catch (e) { /* ignore */ }
};
export const getSession = () => {
  // Purani galti theek karo: admin wali jagah me student ka login pada ho to use student wali jagah bhejo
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
