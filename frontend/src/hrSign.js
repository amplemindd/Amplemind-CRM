import { api } from './api';

export const HR_SIGS = {};
export const HR_SIG_STATE = HR_SIGS;

export const loadHrSigs = async base => {
  try {
    const fresh = await api('GET', `${base}/signatures?t=${Date.now()}`);
    Object.keys(HR_SIGS).forEach(k => delete HR_SIGS[k]); // purani / hataayi hui signatures saaf
    Object.assign(HR_SIGS, fresh);
  } catch (e) { }
};