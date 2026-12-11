import { API_BASE } from './config.js';
import { getSession } from './auth';

let onUnauthorized = () => {};
export const setUnauthorizedHandler = fn => { onUnauthorized = fn; };

// Login / register ke jawab me 401 ka matlab "galat password" hai, session khatam nahi
const isLoginCall = url => /^auth\/(login|register|[a-z-]+-login)/.test(url);

// Har request me login token apne aap jata hai.
// Logout sirf tab hota hai jab server saaf bole ki ye login ab valid nahi (jaise admin ne access band kar diya). Network / server ki dikkat par kabhi logout nahi.
export const api = async (method, url, body) => {
  const s = getSession();
  const headers = { 'Content-Type': 'application/json' };
  if (s && s.token) headers.Authorization = 'Bearer ' + s.token;
  const r = await fetch(API_BASE + url, { method, headers, body: body ? JSON.stringify(body) : undefined });
  if (r.status === 401 && s && s.token && !isLoginCall(url)) {
    const text = await r.text();
    // Ek saath kai request fail ho sakti hain: sirf wahi request logout kare jiska token abhi bhi saved login ka hai (baaki chup-chaap band)
    const now = getSession();
    if (now && now.token === s.token) onUnauthorized(text);
    const e = new Error(text);
    e.status = 401;
    throw e;
  }
  if (!r.ok) throw new Error(await r.text());
  return r.json();
};
