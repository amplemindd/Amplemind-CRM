import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setUnauthorizedHandler } from '../api';
import { fitsMode } from '../appMode';
import { clearSession, getSession, saveSession } from '../auth';
import { LEGACY_DEPARTMENTS, STAGES } from '../config';
import { DEFAULT_CRM } from '../industry';
import { setStageTones } from '../utils';
import { loadBrand, setBrandTenant, setBrandTerms } from '../company';
import { unsubscribePush } from '../push';
import { useUI } from './UI';

// Login state poori app me yahin se milti hai: const { user, login, logout } = useAuth()
// Login phone me save rehta hai, sirf logout() dabane par hi logout hota hai.
const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const ui = useUI();
  const [user, setUser] = useState(() => { const u = (getSession() || {}).user || null; return fitsMode(u) ? u : null; });

  // Ye CRM kis business ka hai (terms + form ke sawal). Reload par turant mile isliye yaad rakhte hain.
  const [crm, setCrm] = useState(() => { try { return JSON.parse(localStorage.getItem('amplemind_crm') || 'null'); } catch (e) { return null; } });
  const uid = user ? `${user.role}${user.id}` : '';
  useEffect(() => {
    if (!uid) { setCrm(null); try { localStorage.removeItem('amplemind_crm'); } catch (e) { /* ignore */ } return; }
    loadBrand(); // company ka logo / stamp / template (PDF ke liye)
    api('GET', 'auth/crm').then(c => { setCrm(c); try { localStorage.setItem('amplemind_crm', JSON.stringify(c)); } catch (e) { /* ignore */ } }).catch(() => {});
  }, [uid]);

  const login = useCallback(async (role, username, password, department) => {
    const r = await api('POST', role === 'any' ? 'auth/login' : `auth/${role}-login`, { username, password, department });
    if (!fitsMode(r.user)) throw new Error('This app is not for this login.');
    saveSession(r.token, r.user); setUser(r.user); return r.user;
  }, []);

  // Registration: naya fresh CRM ban kar seedha login ho jata hai
  const register = useCallback(async form => {
    const r = await api('POST', 'auth/register', form);
    saveSession(r.token, r.user); setUser(r.user); return r.user;
  }, []);

  const logout = useCallback(async () => {
    // Is phone par notification band karo (max 2 sec ruko), phir logout
    try { await Promise.race([unsubscribePush(), new Promise(r => setTimeout(r, 2000))]); } catch (e) { /* ignore */ }
    clearSession(); setUser(null);
  }, []);

  useEffect(() => {
    // Admin ne employee ka login band kar diya / user delete ho gaya to hi yahan se bahar (token lamba chalta hai)
    setUnauthorizedHandler(msg => { clearSession(); setUser(null); ui.toast(/disabled|not active/i.test(msg || '') ? msg : 'Session ended. Please log in again.', 'err'); });
    // App khulte hi profile fresh karo
    const s = getSession();
    if (s && s.token) api('GET', 'auth/me').then(u => { if (fitsMode(u)) { saveSession(s.token, u); setUser(u); } else { clearSession(); setUser(null); } }).catch(() => {});
  }, [ui]);

  // Profile badalne par naam / username turant har jagah badal jaye
  const updateUser = useCallback(patch => {
    const s = getSession();
    setUser(u => { const n = { ...(u || {}), ...patch }; if (s && s.token) saveSession(s.token, n); return n; });
  }, []);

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
