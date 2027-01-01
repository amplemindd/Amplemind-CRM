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

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const ui = useUI();
  const area = isStudentPath(useLocation().pathname) ? 'student' : 'crm';
  const navigate = useNavigate();
  const [state, setState] = useState(() => ({ area, user: savedUser() }));
  if (state.area !== area) setState({ area, user: savedUser() });
  const { user } = state;
  const setUser = useCallback(next => setState(s => ({ ...s, user: typeof next === 'function' ? next(s.user) : next })), []);
  const leaving = useRef(false);

  useEffect(() => {
    const sync = () => setUser(savedUser());
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [setUser]);

  const [crm, setCrm] = useState(() => { try { return JSON.parse(localStorage.getItem(crmKey()) || 'null'); } catch (e) { return null; } });
  const uid = user ? `${user.role}${user.id}` : '';
  useEffect(() => {
    if (!uid) { setCrm(null); try { localStorage.removeItem(crmKey()); } catch (e) { /* ignore */ } return; }
    loadBrand();
    api('GET', 'auth/crm').then(c => { setCrm(c); try { localStorage.setItem(crmKey(), JSON.stringify(c)); } catch (e) { /* ignore */ } }).catch(() => {});
  }, [uid, area]);

  const login = useCallback(async (role, username, password, department) => {
    const r = await api('POST', role === 'any' ? 'auth/login' : `auth/${role}-login`, { username, password, department });
    if (!fitsMode(r.user)) throw new Error('This app is not for this login.');
    saveSession(r.token, r.user); setUser(r.user); return r.user;
  }, [setUser]);

  const register = useCallback(async form => {
    const r = await api('POST', 'auth/register', form);
    saveSession(r.token, r.user); setUser(r.user); return r.user;
  }, [setUser]);

  const logout = useCallback(async () => {
    if (leaving.current) return;
    leaving.current = true;
    try { await Promise.race([unsubscribePush(), new Promise(r => setTimeout(r, 2000))]); } catch (e) { /* ignore */ }
    clearSession(user); setUser(null);
    leaving.current = false;
    if (user && user.role !== 'student') navigate(homeOf(user), { replace: true });
  }, [user, setUser, navigate]);

  useEffect(() => {
    setUnauthorizedHandler(msg => { clearSession(); setUser(null); ui.toast(/disabled|not active/i.test(msg || '') ? msg : 'Session ended. Please log in again.', 'err'); });
    const s = getSession();
    if (s && s.token) api('GET', 'auth/me').then(u => {
      const now = getSession();
      if (!now || now.token !== s.token) return;
      if (fitsMode(u)) { saveSession(s.token, u); setUser(u); } else { clearSession(); setUser(null); }
    }).catch(() => {});
  }, [ui, area, setUser]);

  const updateUser = useCallback(patch => {
    const s = getSession();
    setUser(u => { const n = { ...(u || {}), ...patch }; if (s && s.token) saveSession(s.token, n); return n; });
  }, [setUser]);

  const crmFull = useMemo(() => {
    const c = crm || DEFAULT_CRM;
    const full = c.departments && c.stages ? c : { ...c, departments: c.departments || LEGACY_DEPARTMENTS, stages: c.stages || STAGES };
    setStageTones(full.stages);
    setBrandTenant(full.name);
    setBrandTerms(full.terms);
    return full;
  }, [crm]);
  const value = useMemo(() => ({ user, crm: crmFull, login, register, logout, updateUser }), [user, crmFull, login, register, logout, updateUser]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
