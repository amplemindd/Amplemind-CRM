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
export const crmKey = () => 'amplemind_crm' + (onStudentPage() ? '_student' : '');

const read = k => { try { return JSON.parse(store().getItem(k)); } catch (e) { return null; } };
// Session kis jagah save hoga ye login karne wale ke role se tay hota hai, page ke link se nahi:
// student ka session kabhi admin / employee wali jagah par nahi jata.
const keyFor = user => (user && user.role === 'student' ? STUDENT : BASE);
export const saveSession = (token, user) => { try { store().setItem(keyFor(user), JSON.stringify({ token, user })); } catch (e) { /* storage band hai */ } };
export const clearSession = user => { try { store().removeItem(user ? keyFor(user) : KEY()); } catch (e) { /* ignore */ } };
export const getSession = () => {
  // Purani galti theek karo: admin wali jagah me student ka login pada ho to use student wali jagah bhejo
  const s = read(BASE);
  if (s && s.user && s.user.role === 'student') {
    try { if (!store().getItem(STUDENT)) store().setItem(STUDENT, JSON.stringify(s)); store().removeItem(BASE); } catch (e) { /* ignore */ }
  }
  return read(KEY());
};
