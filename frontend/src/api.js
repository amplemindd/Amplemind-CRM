import { API_BASE } from './config.js';
import { getSession } from './auth';

let onUnauthorized = () => {};
export const setUnauthorizedHandler = fn => { onUnauthorized = fn; };

const isLoginCall = url => /^auth\/(login|register|[a-z-]+-login)/.test(url);

export const api = async (method, url, body) => {
  const s = getSession();
  const headers = { 'Content-Type': 'application/json' };
  if (s && s.token) headers.Authorization = 'Bearer ' + s.token;
  const r = await fetch(API_BASE + url, { method, headers, body: body ? JSON.stringify(body) : undefined });
  if (r.status === 401 && s && s.token && !isLoginCall(url)) {
    const text = await r.text();
    const now = getSession();
    if (now && now.token === s.token) onUnauthorized(text);
    const e = new Error(text);
    e.status = 401;
    throw e;
  }
  if (!r.ok) throw new Error(await r.text());
  return r.json();
};
