import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api, setUnauthorizedHandler } from '../api';
import { fitsMode, homeOf } from '../appMode';
import { clearSession, crmKey, getSession, isStudentPath, saveSession } from '../auth';
import { LEGACY_DEPARTMENTS, STAGES } from '../config';
import { DEFAULT_CRM } from '../industry';
import { setStageTones } from '../utils';
import { loadBrand, setBrandTenant, setBrandTerms } from '../company';
import { unsubscribePush } from '../push';
import { useUI } from './UI';

const savedUser = () => { const u = (getSession() || {}).user || null; return fitsMode(u) ? u : null; };

// Login state poori app me yahin se milti hai: const { user, login, logout } = useAuth()
// Login phone me save rehta hai, sirf logout() dabane par hi logout hota hai.
const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const ui = useUI();
  const area = isStudentPath(useLocation().pathname) ? 'student' : 'crm';
  const navigate = useNavigate();
  const [state, setState] = useState(() => ({ area, user: savedUser() }));
  // Student pages aur CRM pages ke beech jate hi us jagah ka apna login padho (purana wala na chipka rahe)
  if (state.area !== area) setState({ area, user: savedUser() });
  const { user } = state;
  const setUser = useCallback(next => setState(s => ({ ...s, user: typeof next === 'function' ? next(s.user) : next })), []);
  const leaving = useRef(false);

  // Dusre tab me login / logout ho to is tab me bhi turant wahi dikhe
  useEffect(() => {
    const sync = () => setUser(savedUser());
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [setUser]);

  // Ye CRM kis business ka hai (terms + form ke sawal). Reload par turant mile isliye yaad rakhte hain.
  const [crm, setCrm] = useState(() => { try { return JSON.parse(localStorage.getItem(crmKey()) || 'null'); } catch (e) { return null; } });
  const uid = user ? `${user.role}${user.id}` : '';
  useEffect(() => {
    if (!uid) { setCrm(null); try { localStorage.removeItem(crmKey()); } catch (e) { /* ignore */ } return; }
    loadBrand(); // company ka logo / stamp / template (PDF ke liye)
    api('GET', 'auth/crm').then(c => { setCrm(c); try { localStorage.setItem(crmKey(), JSON.stringify(c)); } catch (e) { /* ignore */ } }).catch(() => {});
  }, [uid, area]);

  const login = useCallback(async (role, username, password, department) => {
    const r = await api('POST', role === 'any' ? 'auth/login' : `auth/${role}-login`, { username, password, department });
    if (!fitsMode(r.user)) throw new Error('This app is not for this login.');
    saveSession(r.token, r.user); setUser(r.user); return r.user;
  }, [setUser]);

  // Registration: naya fresh CRM ban kar seedha login ho jata hai
  const register = useCallback(async form => {
    const r = await api('POST', 'auth/register', form);
    saveSession(r.token, r.user); setUser(r.user); return r.user;
  }, [setUser]);

  const logout = useCallback(async () => {
    // Is phone par notification band karo (max 2 sec ruko), phir logout
    if (leaving.current) return; // button do baar dab jaye to ek hi logout
    leaving.current = true;
    try { await Promise.race([unsubscribePush(), new Promise(r => setTimeout(r, 2000))]); } catch (e) { /* ignore */ }
    clearSession(user); setUser(null);
    leaving.current = false;
    if (user && user.role !== 'student') navigate(homeOf(user), { replace: true }); // apne hi login page par
  }, [user, setUser, navigate]);

  useEffect(() => {
    // Admin ne employee ka login band kar diya / user delete ho gaya to hi yahan se bahar (token lamba chalta hai)
    setUnauthorizedHandler(msg => { clearSession(); setUser(null); ui.toast(/disabled|not active/i.test(msg || '') ? msg : 'Session ended. Please log in again.', 'err'); });
    // App khulte hi profile fresh karo
    const s = getSession();
    // Jawab aane tak logout ho chuka ho to purana login wapas save nahi karna
    if (s && s.token) api('GET', 'auth/me').then(u => {
      const now = getSession();
      if (!now || now.token !== s.token) return;
      if (fitsMode(u)) { saveSession(s.token, u); setUser(u); } else { clearSession(); setUser(null); }
    }).catch(() => {});
  }, [ui, area, setUser]);

  // Profile badalne par naam / username turant har jagah badal jaye
  const updateUser = useCallback(patch => {
    const s = getSession();
    setUser(u => { const n = { ...(u || {}), ...patch }; if (s && s.token) saveSession(s.token, n); return n; });
  }, [setUser]);

  // Purane saved crm me departments nahi hoti (update se pehle ka) - tab tak purani 5 chalti hain, fresh load par business ki aa jaati hain
  const crmFull = useMemo(() => {
    const c = crm || DEFAULT_CRM;
    const full = c.departments && c.stages ? c : { ...c, departments: c.departments || LEGACY_DEPARTMENTS, stages: c.stages || STAGES };
    setStageTones(full.stages); // stage ke rang is business ke stages ke hisaab se
    setBrandTenant(full.name);  // PDF me company ka naam (main CRM me khali)
    setBrandTerms(full.terms);  // PDF / screens me Quotation ka naam (Enquiry Quotation ...)
    return full;
  }, [crm]);
  const value = useMemo(() => ({ user, crm: crmFull, login, register, logout, updateUser }), [user, crmFull, login, register, logout, updateUser]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
