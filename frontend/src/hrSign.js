import { api } from './api';

// HR ke signatures (naam -> image). PDF print karte waqt yahin se milte hain.
// Page khulte hi loadHrSigs(base) chala do: base = 'employees' (admin), 'hr/employees' (HR) ya 'my' (employee)
export const HR_SIGS = {};
export const HR_SIG_STATE = { error: '' }; // load fail ho to wajah yahan rehti hai
export const loadHrSigs = async base => {
  try { Object.assign(HR_SIGS, await api('GET', `${base}/signatures`)); HR_SIG_STATE.error = ''; }
  catch (e) { HR_SIG_STATE.error = String((e && e.message) || e || 'unknown error').slice(0, 160); }
};