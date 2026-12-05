import { api } from './api';

// HR ke signatures (naam -> image). PDF print karte waqt yahin se milte hain.
// Page khulte hi loadHrSigs(base) chala do: base = 'employees' (admin), 'hr/employees' (HR) ya 'my' (employee)
export const HR_SIGS = {};
// Kuch files isse import karti hain, isliye same object ka dusra naam (build error na aaye)
export const HR_SIG_STATE = HR_SIGS;

export const loadHrSigs = async base => {
  try {
    // ?t= = browser cache se purani signature na aaye
    const fresh = await api('GET', `${base}/signatures?t=${Date.now()}`);
    Object.keys(HR_SIGS).forEach(k => delete HR_SIGS[k]); // purani / hataayi hui signatures saaf
    Object.assign(HR_SIGS, fresh);
  } catch (e) { /* signature na mile to naam hi dikhega */ }
};