import { api } from './api';

// HR ke signatures (naam -> image). PDF print karte waqt yahin se milte hain.
// Page khulte hi loadHrSigs(base) chala do: base = 'employees' (admin), 'hr/employees' (HR) ya 'my' (employee)
export const HR_SIGS = {};
export const loadHrSigs = async base => {
  try { Object.assign(HR_SIGS, await api('GET', `${base}/signatures`)); } catch (e) { /* signature na mile to naam hi dikhega */ }
};