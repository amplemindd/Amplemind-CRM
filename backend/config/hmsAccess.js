// Hospital ke har login ka access. Jo yahan nahi likha, wo band hai.
const MODULES = require('./hospital');
const L = s => s.split(' ').filter(Boolean);
const money = keys => Object.fromEntries(L(keys).map(k => [k, ['Amount']]));
const POLICY = {
  'Hospital Administration': { write: MODULES.map(m => m.key), read: L('prescriptions notes medmaster templates plans certificates'), ro: { opd: ['Diagnosis'] } },
  Doctors: { write: L('patients appointments opd prescriptions admissions certificates vitals nursing lab radiology medmaster templates plans notes followups schedule'),
    hide: money('opd prescriptions admissions lab radiology'), ro: { lab: ['Sample ID', 'Result', 'Critical', 'Approved by'], radiology: ['Report', 'Radiologist'] } },
  'Nursing Staff': { write: L('vitals nursing handover emergency housekeeping service'), read: L('patients admissions prescriptions lab radiology support'), status: ['beds'],
    hide: { ...money('admissions prescriptions lab radiology emergency'), beds: ['Charge per day'], prescriptions: ['Amount', 'Clinical notes'] } },
  'Reception & Billing': { write: L('patients appointments opdreg admissions bills insurance'), read: ['beds'],
    hide: { patients: ['Medical history'], admissions: ['Reason', 'Discharge summary'] }, ro: { bills: ['Discount', 'Refund'] } },
  Pharmacy: { write: L('medicines purchases'), read: ['prescriptions'], hide: { prescriptions: ['Clinical notes', 'Chief complaint', 'Diagnosis'] } },
  Laboratory: { write: L('lab radiology tests'), hide: money('lab radiology') },
  'Support Staff': { write: L('support housekeeping service'), status: ['beds'], hide: { beds: ['Charge per day'] } },
};
// Doctor ko lab / radiology me status aur result sirf padhna hai
const LOCKED = { Doctors: ['lab', 'radiology'] };

function allowed(user, cfg = {}) {
  if (user.role === 'admin') return MODULES.map(m => ({ ...m, canAdd: true, canEdit: true, canDelete: true }));
  const d = user.department, p = POLICY[d];
  if (!p) return [];
  const extra = cfg.access && cfg.access[d]; // admin permission ghata sakta hai, badha nahi sakta
  return MODULES.flatMap(m => {
    const write = (p.write || []).includes(m.key), read = (p.read || []).includes(m.key), statusOnly = (p.status || []).includes(m.key);
    if (!(write || read || statusOnly) || (extra && d !== 'Hospital Administration' && !extra.includes(m.key))) return [];
    const readOnly = read, hidden = (p.hide || {})[m.key] || [], ro = (p.ro || {})[m.key] || [];
    return [{ ...m,
      fields: m.fields.filter(f => !hidden.includes(f.label)).map(f => ({ ...f, ro: readOnly || statusOnly || ro.includes(f.label) })),
      status: d === 'Reception & Billing' ? m.status.filter(s => s !== 'Refunded') : m.status,
      hidden, locked: (LOCKED[d] || []).includes(m.key), statusOnly, readOnly,
      canAdd: !readOnly && !statusOnly, canEdit: !readOnly, canDelete: d === 'Doctors' && ['medmaster', 'templates'].includes(m.key) }];
  });
}
module.exports = { POLICY, allowed, DEPARTMENTS: Object.keys(POLICY) };
