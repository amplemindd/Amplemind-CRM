import { MODE } from './appMode';

// Login phone me save rehta hai (localStorage): ek baar login ke baad dobara login nahi maangta, jab tak Logout na dabao.
// Har app (Admin / HR / Trainer ...) ka apna alag session hota hai, isliye ek app ka login doosre me nahi dikhta.
const BASE = 'amplemind_session' + (MODE ? '_' + MODE : '');
const store = () => window.localStorage;
// Student pages (/student-login, /student-portal, /student) ka session ALAG save hota hai.
// Isse ek hi browser me admin aur student dono saath chalte hain: registration link dusre tab me kholne par admin CRM nahi khulta,
// aur student login karne se admin ka login nahi hilta.
const onStudentPage = () => typeof window !== 'undefined' && /^\/student(-login|-portal)?(\/|$)/.test(window.location.pathname);
const KEY = () => BASE + (onStudentPage() ? '_student' : '');
export const crmKey = () => 'amplemind_crm' + (onStudentPage() ? '_student' : '');
export const getSession = () => { try { return JSON.parse(store().getItem(KEY())); } catch (e) { return null; } };
export const saveSession = (token, user) => { try { store().setItem(KEY(), JSON.stringify({ token, user })); } catch (e) { /* storage band hai */ } };
export const clearSession = () => { try { store().removeItem(KEY()); } catch (e) { /* ignore */ } };
