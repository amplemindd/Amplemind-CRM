// Demo records: [module, patient, status, data]. Sab naam nakli hain.
module.exports = doctor => {
  const day = n => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const [a, b, c] = [{}, {}, {}];
  const D = { Date: day(0), Doctor: doctor };
  const patient = (ref, Name, Age, Gender, history) => ['patients', null, null, { Name, Age, Gender, Phone: '', 'Blood group': 'B+', 'Medical history': history, ref }];
  return [
    patient(a, 'Demo Rohit', '32', 'Male', 'Seasonal allergy'),
    patient(b, 'Demo Sneha', '45', 'Female', 'Diabetes for 3 years'),
    patient(c, 'Demo Imran', '60', 'Male', 'High blood pressure'),
    ['appointments', a, 'Booked', { ...D, Time: '10:00', Token: '1', Type: 'New' }],
    ['appointments', b, 'Checked in', { ...D, Time: '10:30', Token: '2', Type: 'Follow-up' }],
    ['opd', a, 'Waiting', { ...D, Symptoms: 'Fever, body pain, headache' }],
    ['opd', b, 'Completed', { ...D, Diagnosis: 'Type 2 diabetes review', 'Treatment plan': 'Diet control and daily walk' }],
    ['prescriptions', a, 'Sent to pharmacy', { ...D, 'Chief complaint': 'Fever', Diagnosis: 'Viral fever', 'Medicines and dosage': 'Demo Paracetamol 650 mg | 1 Tablet | Morning, Evening | 5 days', Advice: 'Drink plenty of fluids' }],
    ['admissions', c, 'Admitted', { 'Admit date': day(-1), Doctor: doctor, 'Ward / room / bed': 'General ward, bed 4', Reason: 'Observation for blood pressure' }],
    ['certificates', a, null, { ...D, Type: 'Sick leave', Details: 'Advised rest for 3 days' }],
    ['vitals', c, null, { ...D, Time: '09:00', BP: '150/95', Pulse: '88', Temperature: '98.4', SpO2: '97' }],
    ['nursing', c, 'Pending', { ...D, Time: '11:00', Type: 'Doctor instruction', Details: 'Check BP every 4 hours' }],
    ['lab', a, 'Requested', { ...D, 'Test name': 'CBC' }],
    ['lab', b, 'Approved', { ...D, 'Test name': 'HbA1c', Result: '7.1 % (demo value)', 'Approved by': 'Demo pathologist' }],
    ['radiology', c, 'Requested', { ...D, Scan: 'X-Ray' }],
    ['plans', b, 'Active', { Date: day(0), Plan: 'Diet, exercise, review monthly', Goal: 'HbA1c below 7' }],
    ['notes', c, null, { Date: day(0), Notes: 'Patient stable, continue monitoring' }],
    ['followups', b, 'Pending', { Date: day(0), Reason: 'Sugar review' }],
    ['medmaster', null, null, { Name: 'Demo Paracetamol', Strength: '650 mg', Type: 'Tablet', Category: 'Fever', Dosage: '1 Tablet', Timing: 'Morning, Evening', Days: '5' }],
    ['medmaster', null, null, { Name: 'Demo Pantoprazole', Strength: '40 mg', Type: 'Tablet', Category: 'Acidity', Dosage: '1 Tablet', Timing: 'Morning', Days: '5' }],
    ['templates', null, null, { Name: 'Demo fever kit', Medicines: 'Demo Paracetamol 650 mg | 1 Tablet | Morning, Evening | 5 days\nDemo Pantoprazole 40 mg | 1 Tablet | Morning | 5 days', Instructions: 'Rest and fluids' }],
    ['schedule', null, 'Available', { Day: 'Monday', From: '10:00', To: '14:00' }],
  ];
};
