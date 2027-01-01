import { DEPARTMENTS, deptBySlug } from './config';

const raw = typeof window !== 'undefined' ? String(window.__APP__ || '') : '';
export const MODE = raw === 'admin' || deptBySlug(raw) ? raw : '';
export const MODE_DEPT = MODE && MODE !== 'admin' ? deptBySlug(MODE) : null;

export const LOGIN_PATH = MODE ? `/${MODE}` : '/';

export const fitsMode = u => !MODE || !!(u && (MODE === 'admin' ? u.role === 'admin' : u.role === 'employee' && MODE_DEPT && u.department === MODE_DEPT.key));

export const homeOf = u => {
  if (!u) return '/';
  if (u.role === 'admin') return '/admin';
  if (u.role === 'student') return '/student';
  const d = DEPARTMENTS.find(x => x.key === u.department);
  return d ? '/' + d.slug : '/';
};
