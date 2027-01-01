// Hospital CRM ke modules. Field: 'Label' = text, ':d' date, ':t' time, ':n' number, ':a' bada text, '=A,B' dropdown.
// Departments: D Doctors, N Nursing, R Reception & Billing, P Pharmacy, L Laboratory (Admin aur Hospital Administration sab dekhte hain)
const M = (group, key, title, depts, fields, status, patient) => ({ group, key, title, depts, patient: !!patient,
  status: status ? status.split(',') : [], fields: fields.split('|').map(f => {
    const [head, opts] = f.split('='); const [label, type] = head.split(':');
    return { label, type: opts ? 'select' : ({ d: 'date', t: 'time', n: 'number', a: 'area' }[type] || 'text'), opts: opts ? opts.split(',') : undefined };
  }) });
const P = (g, k, t, d, f, s) => M(g, k, t, d, f, s, true);

module.exports = [
  M('Patients', 'patients', 'Patient registration', 'RDN', 'Name|Phone|Age:n|Gender=Male,Female,Other|Blood group=A+,A-,B+,B-,O+,O-,AB+,AB-|Address|Allergies|Medical history:a'),
  P('Patients', 'appointments', 'Appointments & tokens', 'RD', 'Date:d|Time:t|Doctor|Department|Token:n|Type=New,Follow-up', 'Booked,Checked in,Consulted,Checked out,Cancelled'),
  P('Patients', 'opdreg', 'OPD registration', 'R', 'Date:d|Doctor|Department|Token:n|Type=New,Follow-up|Amount:n', 'Waiting,Completed'),
  P('Clinical', 'opd', 'OPD consultation', 'DR', 'Date:d|Doctor|Symptoms:a|Diagnosis:a|Treatment plan:a|Follow-up date:d|Amount:n', 'Waiting,Completed'),
  P('Clinical', 'prescriptions', 'Prescriptions', 'DPN', 'Date:d|Doctor|Chief complaint|Diagnosis|Clinical notes:a|Medicines and dosage:a|Advice:a|Follow-up date:d|Amount:n', 'Sent to pharmacy,Dispensed'),
  P('Clinical', 'admissions', 'IPD admission & discharge', 'RDN', 'Admit date:d|Doctor|Ward / room / bed|Reason:a|Discharge date:d|Discharge summary:a|Amount:n', 'Admitted,Discharge planned,Discharged'),
  P('Clinical', 'certificates', 'Medical certificates', 'D', 'Date:d|Doctor|Type=Fitness,Sick leave,Birth,Death,Other|Details:a'),
  M('Doctor', 'medmaster', 'Medicine master', 'D', 'Name|Strength|Type=Tablet,Capsule,Syrup,Injection,Ointment,Drops|Category|Dosage|Timing|Days|Food=After food,Before food|Instructions'),
  M('Doctor', 'templates', 'Templates & favourites', 'D', 'Name|Medicines:a|Instructions:a'),
  P('Doctor', 'plans', 'Treatment plans', 'D', 'Date:d|Plan:a|Goal', 'Active,Completed'),
  P('Doctor', 'notes', 'Clinical notes', 'D', 'Date:d|Notes:a'),
  P('Doctor', 'followups', 'Follow-ups', 'D', 'Date:d|Reason|Notes:a', 'Pending,Done'),
  M('Doctor', 'schedule', 'My schedule', 'D', 'Day=Monday,Tuesday,Wednesday,Thursday,Friday,Saturday,Sunday|From:t|To:t', 'Available,Not available'),
  P('Nursing', 'vitals', 'Vitals', 'ND', 'Date:d|Time:t|BP|Pulse:n|Temperature|SpO2:n|Notes:a'),
  P('Nursing', 'nursing', 'Nursing notes & medication', 'ND', 'Date:d|Time:t|Type=Doctor instruction,Medication,Injection,Dressing,Intake / output,Note|Details:a|Nurse', 'Pending,Done'),
  M('Nursing', 'handover', 'Shift handover', 'N', 'Date:d|Shift=Morning,Evening,Night|From nurse|To nurse|Notes:a'),
  M('Wards & OT', 'beds', 'Wards & beds', 'RN', 'Bed no|Category=General,Private,ICU,NICU,Emergency|Patient name|Charge per day:n', 'Available,Occupied,Reserved,Cleaning'),
  P('Wards & OT', 'ot', 'Operation theatre', 'DN', 'Date:d|Time:t|Surgery|Surgeon|Anaesthetist|Pre-op checklist:a|Post-op notes:a|Amount:n', 'Booked,Completed,Cancelled'),
  P('Wards & OT', 'emergency', 'Emergency', 'DNR', 'Date:d|Time:t|Triage=Red,Yellow,Green|Doctor|Vitals|Treatment:a|Amount:n', 'Active,Admitted,Discharged'),
  P('Laboratory', 'lab', 'Lab tests & reports', 'LD', 'Date:d|Doctor|Test name|Sample ID|Result:a|Critical=No,Yes|Approved by|Amount:n', 'Requested,Sample collected,Processing,Completed,Approved,Rejected'),
  P('Laboratory', 'radiology', 'Radiology / imaging', 'LD', 'Date:d|Scan=X-Ray,CT,MRI,Ultrasound|Doctor|Report:a|Radiologist|Amount:n', 'Requested,Scheduled,Reported,Approved'),
  M('Laboratory', 'tests', 'Test catalogue', 'L', 'Name|Category|Price:n|Normal range'),
  M('Pharmacy', 'medicines', 'Medicine stock', 'PD', 'Name|Generic name|Category|Batch|Expiry:d|Quantity:n|Reorder level:n|Price:n'),
  M('Pharmacy', 'purchases', 'Purchases & suppliers', 'P', 'Date:d|Supplier|Items:a|Invoice no|Amount:n', 'Ordered,Received,Returned'),
  P('Billing', 'bills', 'Patient bills', 'R', 'Date:d|Particulars:a|Amount:n|Discount:n|Paid:n|Discount requested:n|Refund requested:n|Request reason|Mode=Cash,UPI,Card,Insurance|Refund:n', 'Pending,Partly paid,Paid,Refunded'),
  P('Billing', 'insurance', 'Insurance / TPA claims', 'R', 'Company|Policy no|Pre-auth no|Claim amount:n|Approved amount:n|Notes:a', 'Registered,Pre-authorised,Approved,Rejected,Settled'),
  // Support staff: patient ki sirf naam / room wali jaankari, koi medical detail nahi
  P('Support', 'support', 'Patient support', 'SN', 'Date:d|Type=Transfer,Wheelchair,Assistance,Mobility,Bed care|Room / bed|Assigned to', 'Pending,Done'),
  M('Support', 'housekeeping', 'Housekeeping', 'SN', 'Room / area|Date:d|Task=Room cleaning,Bed setup,Linen supply,Waste disposal,Hygiene|Assigned to', 'Pending,Done'),
  M('Support', 'service', 'Service & maintenance requests', 'SNR', 'Request|Date:d|Room / area|Type=AC,Bed,Equipment,Electrical,Cleaning,Other|Priority=High,Medium,Low', 'Open,In progress,Resolved'),
  M('Services', 'blood', 'Blood bank', 'LDN', 'Date:d|Entry=Donation,Issue,Request|Blood group=A+,A-,B+,B-,O+,O-,AB+,AB-|Units:n|Donor / patient|Expiry:d', 'Testing,Available,Issued'),
  M('Services', 'ambulance', 'Ambulance trips', 'R', 'Date:d|Vehicle no|Driver|Pickup|Drop|Fuel cost:n|Amount:n', 'Requested,On trip,Completed'),
  M('Services', 'inventory', 'Inventory & stores', 'N', 'Name|Type=Equipment,Consumable,Reagent|Quantity:n|Reorder level:n|Expiry:d|Supplier'),
  M('Accounts', 'accounts', 'Income & expenses', 'R', 'Date:d|Type=Income,Expense,Bank,Vendor payment,Salary,Refund|Details|Amount:n'),
];
