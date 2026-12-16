export const inr = n => '₹' + Number(n || 0).toLocaleString('en-IN');
export const pctOf = r => Math.round(r.marks * 100 / r.total);
export const dmy = s => (s ? String(s).split('-').reverse().join('-') : '');
