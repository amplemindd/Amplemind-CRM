const modules = require('./hospital');
const list = (s) => (s || '').split(' ').filter(Boolean);
const policy = (write, read = '', status = '', approve = '') => ({
  write: list(write),
  read: list(read),
  status: list(status),
  approve: list(approve),
});
const POLICY = {
  'Hospital Administration': policy(
    'appointments opdreg beds roster feedback service housekeeping support ambulance inventory assets enquiries branches',
    'patients admissions leave schedule emergency ot',
    '',
    'leave',
  ),
  Doctors: policy(
    'patients appointments opd prescriptions admissions certificates vitals nursing lab radiology medmaster templates plans notes followups schedule',
    'beds',
    '',
    'admissions',
  ),
  'Nursing Staff': policy(
    'vitals nursing handover emergency housekeeping service',
    'patients admissions prescriptions lab radiology support',
    'beds',
  ),
  'Reception & Billing': policy(
    'patients appointments opdreg admissions bills insurance requests enquiries closing',
    'beds schedule',
  ),
  Receptionist: policy('patients appointments opdreg admissions requests enquiries', 'beds schedule'),
  'Billing Staff': policy('bills closing', 'patients insurance'),
  Pharmacy: policy('medicines purchases returns', 'prescriptions'),
  Laboratory: policy('lab tests', 'blood'),
  Pathologist: policy('lab', 'tests', '', 'lab'),
  'Radiology Technician': policy('radiology assets'),
  Radiologist: policy('radiology', '', '', 'radiology'),
  'Support Staff': policy('support housekeeping service', '', 'beds'),
  'Hospital HR': policy('roster leave', '', '', 'leave'),
  'Hospital Accountant': policy('accounts settlements closing', 'bills purchases insurance', '', 'closing'),
  'Insurance Desk': policy('insurance', 'patients bills'),
  'Inventory Manager': policy('inventory purchases assets', 'medicines'),
  'Blood Bank Staff': policy('blood'),
  'Ambulance Driver': policy('ambulance'),
  Housekeeping: policy('housekeeping', '', 'beds'),
  'Maintenance Staff': policy('service assets'),
  'Emergency Staff': policy('emergency vitals', 'patients beds'),
  'Theatre Staff': policy('ot', 'beds'),
  'Patient Coordinator': policy('feedback requests appointments enquiries', 'patients schedule'),
  'Hospital Marketing': policy('enquiries'),
};
const front = ['Receptionist', 'Reception & Billing'];
const clinical = ['Doctors', 'Nursing Staff', 'Emergency Staff'];
const restricted = [
  'prescriptions',
  'lab',
  'radiology',
  'admissions',
  'bills',
  'patients',
  'appointments',
  'opd',
  'vitals',
  'nursing',
  'insurance',
  'ot',
  'emergency',
  'closing',
  'accounts',
  'returns',
  'leave',
];
const actions = ['View', 'Add', 'Edit', 'Delete', 'Approve', 'Print', 'Export', 'Files', 'Share', 'Dispense'];
const locked = (key, row) =>
  !!row &&
  (key === 'prescriptions' ||
    (key === 'requests' && row.status === 'Booked') ||
    (['lab', 'radiology', 'returns'].includes(key) && row.status === 'Approved') ||
    (key === 'admissions' && row.status === 'Discharged') ||
    (key === 'closing' && row.status === 'Verified') ||
    (key === 'bills' && row.status === 'Refunded') ||
    (row.billed && key !== 'admissions'));
function allowed(user, cfg = {}) {
  const admin = user.role === 'admin',
    d = user.department,
    p = POLICY[d];
  if (!admin && !p) return [];
  return modules.flatMap((m) => {
    const k = m.key;
    const self = !admin && k === 'leave' && !p.write.includes(k);
    const statusOnly = !admin && p.status.includes(k);
    const ownRoster = !admin && k === 'roster' && !p.write.includes(k);
    const write = admin || p.write.includes(k) || self;
    if (!write && !ownRoster && !statusOnly && !p.read.includes(k)) return [];
    const hidden = [],
      ro = [];
    const hide = (...keys) => hidden.push(...keys);
    if (!admin) {
      if (k === 'patients' && !clinical.includes(d)) hide('Medical history', 'Allergies');
      if (k === 'patients' && ['Nursing Staff', 'Insurance Desk', 'Billing Staff'].includes(d))
        hide('Address', 'Phone', 'WhatsApp consent');
      if (k === 'admissions' && !clinical.includes(d)) hide('Reason', 'Discharge summary', 'Discharge date');
      if (k === 'prescriptions' && d !== 'Doctors') hide('Clinical notes', 'Chief complaint', 'Diagnosis');
      if (k === 'beds' && statusOnly) hide('Charge per day');
      if (k === 'bills') ro.push('Discount', 'Refund');
      if (k === 'lab' && d === 'Doctors') ro.push('Sample ID', 'Result', 'Critical', 'Approved by');
      if (k === 'radiology' && d === 'Doctors') ro.push('Report', 'Radiologist', 'Approved by');
      if (d === 'Radiology Technician') ro.push('Report', 'Radiologist');
      if (['lab', 'radiology'].includes(k)) ro.push('Approved by');
      if (
        [
          'Doctors',
          'Nursing Staff',
          'Laboratory',
          'Radiologist',
          'Radiology Technician',
          'Pathologist',
          'Emergency Staff',
          'Theatre Staff',
          'Ambulance Driver',
        ].includes(d)
      )
        hide('Amount');
      if (['Doctors', 'Ambulance Driver'].includes(d)) ro.push('Doctor');
    }
    const approve = admin ? ['bills', 'leave', 'returns', 'closing'].includes(k) : p.approve.includes(k);
    const clinicalOnly =
      admin &&
      ['opd', 'prescriptions', 'certificates', 'vitals', 'nursing', 'notes', 'plans', 'lab', 'radiology'].includes(k);
    const caps = {
      View: true,
      Add: write && (self || !['Pathologist', 'Radiologist'].includes(d)),
      Edit: (write || statusOnly) && !self && k !== 'prescriptions',
      Delete: admin ? !restricted.includes(k) : d === 'Doctors' && ['templates', 'medmaster'].includes(k),
      Approve: approve,
      Print: admin || (!statusOnly && d !== 'Support Staff' && !self),
      Export: admin || ['Hospital Accountant', 'Hospital HR', 'Inventory Manager'].includes(d),
      Files:
        admin ||
        (!statusOnly &&
          ['Doctors', 'Laboratory', 'Radiologist', 'Radiology Technician', 'Pathologist', 'Insurance Desk'].includes(
            d,
          ) &&
          ['patients', 'lab', 'radiology', 'insurance', 'admissions'].includes(k)),
      Share: (admin || front.includes(d) || d === 'Doctors') && ['patients', 'appointments', 'followups'].includes(k),
      Dispense: k === 'prescriptions' && d === 'Pharmacy',
    };
    if (clinicalOnly) caps.Add = caps.Edit = caps.Delete = caps.Files = false;
    const legacy = cfg.access?.[d];
    const role = cfg.rules?.[d]?.[k] || (legacy && !legacy.includes(k) && !self ? [] : actions);
    const personal = cfg.staff?.[user.id]?.[d]?.[k] || actions;
    for (const a of actions) caps[a] = !!(caps[a] && (admin || (role.includes(a) && personal.includes(a))));
    if (!caps.View) return [];
    let status = m.status;
    if (['lab', 'radiology'].includes(k)) {
      if (d === 'Doctors') status = ['Requested'];
      else if (!caps.Approve) status = status.filter((s) => s !== 'Approved');
      if (d === 'Radiology Technician') status = ['Requested', 'Scheduled'];
    }
    if (k === 'admissions' && !caps.Approve) status = status.filter((s) => s !== 'Discharged');
    if (k === 'bills' && !caps.Approve) status = status.filter((s) => s !== 'Refunded');
    if (['leave', 'closing', 'returns'].includes(k) && !caps.Approve) status = status.slice(0, 1);
    if (statusOnly) status = ['Cleaning', 'Available'];
    return [
      {
        ...m,
        hidden,
        statusOnly,
        status,
        caps,
        self,
        ownRoster,
        locked: d === 'Doctors' && ['lab', 'radiology'].includes(k),
        fields: m.fields
          .filter((f) => !hidden.includes(f.label))
          .map((f) => ({ ...f, ro: statusOnly || ro.includes(f.label) })),
        canAdd: caps.Add,
        canEdit: caps.Edit,
        canDelete: caps.Delete,
        readOnly: !caps.Edit && !caps.Add,
      },
    ];
  });
}
module.exports = { POLICY, allowed, actions, locked, DEPARTMENTS: Object.keys(POLICY) };
