// Department-wise login. Har BUSINESS TYPE ki apni departments hoti hain (School = Teaching Staff, Hospital = Doctors ...).
// Har department ka apna login page (/<slug>) aur apna sidebar hota hai.
//
// cap = department ko kaunsi khaas power milti hai:
//   'hr'        = staff manage kare (Employees, Team attendance, Salary slips, Offer letter) + signature compulsory
//   'sales'     = My leads + Follow-ups dikhte hain
//   'marketing' = Campaigns page dikhta hai
//   (khali)     = normal staff: My tasks, attendance, salary slips
//
// Kisi business ki departments badalni ho to neeche BY_INDUSTRY me us business ki line badlo.
// Format: 'Department ka naam' ya 'Department ka naam|cap'.  Har business me pehli department 'hr' wali hoti hai.
// (industry keys backend/config/industries.js me hain)

const RESERVED = ['admin', 'api', 'register', 'login', 'form', 'icons', 'app', 'static', 'employee', 'messages', 'tasks', 'my', 'student', 'student-login', 'chat', 'mentor'];

// Purane (original) 5 departments: naam + link badle nahi, taaki purana data aur purane login chalte rahein
const LEGACY = [
  { key: 'HR', slug: 'hr', label: 'HR', cap: 'hr', desc: 'Employees, team attendance and salary slips.' },
  { key: 'Developer', slug: 'developer', label: 'Developer', cap: '', desc: 'Your tasks, attendance and salary slips.' },
  { key: 'Trainer', slug: 'trainer', label: 'Trainer', cap: '', desc: 'Your tasks, attendance and salary slips.' },
  { key: 'Digital Marketing', slug: 'digital-marketing', label: 'Digital Marketing', cap: 'marketing', desc: 'Campaigns, your tasks and salary slips.' },
  { key: 'Sales Team', slug: 'sales', label: 'Sales Team', cap: 'sales', desc: 'Your leads, follow-ups and tasks.' },
];

const BY_INDUSTRY = {
  // ---------- Education ----------
  'it-training': ['HR|hr', 'Trainer', 'Developer', 'Digital Marketing|marketing', 'Sales Team|sales'],
  school: ['School Administration|hr', 'Teaching Staff', 'Admission Office|sales', 'Accounts & Fees', 'Transport', 'Library & Lab'],
  college: ['College Administration|hr', 'Faculty', 'Admission Cell|sales', 'Accounts Office', 'Exam Cell', 'Placement Cell'],
  coaching: ['Coaching Administration|hr', 'Faculty', 'Admission Counsellor|sales', 'Study Material & Exams', 'Front Desk'],

  // ---------- Healthcare ----------
  hospital: ['Hospital Administration|hr', 'Doctors', 'Nursing Staff', 'Reception & Billing|sales', 'Pharmacy', 'Laboratory', 'Support Staff'],
  clinic: ['Clinic Administration|hr', 'Doctors', 'Nursing Staff', 'Reception & Appointments|sales', 'Pharmacy'],
  diagnostic: ['Centre Administration|hr', 'Lab Technicians', 'Radiology & Imaging', 'Sample Collection', 'Reception & Reports|sales'],
  dental: ['Clinic Administration|hr', 'Dentists', 'Dental Assistants', 'Reception & Appointments|sales'],
  veterinary: ['Clinic Administration|hr', 'Veterinary Doctors', 'Pet Grooming', 'Pet Boarding', 'Reception & Appointments|sales'],

  // ---------- Beauty & fitness ----------
  'salon-spa': ['Salon Administration|hr', 'Hair Stylists', 'Beauty Therapists', 'Spa Therapists', 'Reception & Bookings|sales'],
  'beauty-parlour': ['Parlour Administration|hr', 'Beauticians', 'Hair Stylists', 'Makeup Artists', 'Reception & Bookings|sales'],
  gym: ['Gym Administration|hr', 'Fitness Trainers', 'Group Class Instructors', 'Membership Desk|sales', 'Front Desk'],

  // ---------- Property & construction ----------
  'real-estate': ['Realty Administration|hr', 'Property Sales Team|sales', 'Site Visit Executives', 'Legal & Documentation', 'Digital Marketing|marketing'],
  construction: ['Construction Administration|hr', 'Site Engineers', 'Site Supervisors', 'Estimation & Billing', 'Business Development|sales', 'Labour & Contractors'],
  interior: ['Studio Administration|hr', 'Interior Designers', '3D Visualisers', 'Site Execution Team', 'Sales & Consultation|sales'],
  architecture: ['Firm Administration|hr', 'Architects', 'Draftsmen & 3D Artists', 'Site Engineers', 'Client Relations|sales'],
  'property-mgmt': ['Property Administration|hr', 'Property Managers', 'Maintenance Team', 'Rent & Collections', 'Leasing Executives|sales'],

  // ---------- Retail & trade ----------
  retail: ['Store Administration|hr', 'Sales Associates|sales', 'Cashiers & Billing', 'Inventory & Stock', 'Home Delivery'],
  wholesale: ['Wholesale Administration|hr', 'Field Sales Executives|sales', 'Warehouse & Dispatch', 'Accounts & Billing', 'Purchase Team'],
  ecommerce: ['E-commerce Administration|hr', 'Customer Support', 'Order Processing', 'Warehouse & Packing', 'Digital Marketing|marketing', 'Sales Team|sales'],
  furniture: ['Showroom Administration|hr', 'Showroom Sales|sales', 'Carpenters & Workshop', 'Delivery & Fitting', 'Design Team'],
  electronics: ['Shop Administration|hr', 'Counter Sales|sales', 'Service & Repair Technicians', 'Delivery & Installation', 'Accounts & Billing'],
  'mobile-shop': ['Shop Administration|hr', 'Counter Sales|sales', 'Repair Technicians', 'Accounts & Billing'],
  jewellery: ['Showroom Administration|hr', 'Showroom Sales|sales', 'Goldsmiths & Karigars', 'Old Gold & Valuation', 'Accounts & Billing'],
  manufacturing: ['Factory Administration|hr', 'Production Team', 'Quality Control', 'Stores & Dispatch', 'Maintenance', 'Sales & Marketing|sales'],
  'import-export': ['Trade Administration|hr', 'Export Sales|sales', 'Documentation & Shipping', 'Procurement', 'Accounts & Compliance'],
  agriculture: ['Agri Administration|hr', 'Field Officers', 'Dealer Sales|sales', 'Warehouse & Stock', 'Agronomy Advisors'],

  // ---------- Travel & hospitality ----------
  travel: ['Agency Administration|hr', 'Travel Consultants|sales', 'Ticketing & Visa', 'Tour Operations', 'Accounts & Billing', 'Digital Marketing|marketing'],
  hotel: ['Hotel Administration|hr', 'Front Office|sales', 'Housekeeping', 'Food & Beverage', 'Banquet & Events', 'Maintenance'],
  restaurant: ['Restaurant Administration|hr', 'Kitchen Staff', 'Service Staff', 'Reservations & Billing|sales', 'Delivery Team'],
  'car-rental': ['Fleet Administration|hr', 'Drivers', 'Booking Desk|sales', 'Vehicle Maintenance', 'Accounts & Billing'],
  event: ['Event Administration|hr', 'Event Planners|sales', 'Decor & Production', 'Catering', 'Vendor Management'],
  photography: ['Studio Administration|hr', 'Photographers', 'Videographers', 'Photo & Video Editors', 'Client Bookings|sales'],

  // ---------- Finance & legal ----------
  insurance: ['Agency Administration|hr', 'Insurance Advisors|sales', 'Claims Team', 'Policy Servicing', 'Accounts & Billing'],
  finance: ['Finance Administration|hr', 'Loan Officers|sales', 'Credit & Verification', 'Collections', 'Accounts & Operations'],
  legal: ['Law Firm Administration|hr', 'Advocates', 'Legal Assistants', 'Client Relations|sales', 'Documentation & Filing'],
  consultancy: ['Consultancy Administration|hr', 'Consultants', 'Business Development|sales', 'Research & Analysis', 'Client Support'],
  recruitment: ['Agency Administration|hr', 'Recruiters', 'Business Development|sales', 'Candidate Sourcing', 'Client Coordination'],
  'hr-mgmt': ['Firm Administration|hr', 'Payroll & Compliance', 'Recruiters', 'Training Team', 'Client Relations|sales'],

  // ---------- Technology & marketing ----------
  'digital-marketing': ['HR|hr', 'Developer', 'Digital Marketing|marketing', 'Content & Design', 'Sales Team|sales'],
  advertising: ['Agency Administration|hr', 'Creative Team', 'Media Planning', 'Print & Production', 'Digital Marketing|marketing', 'Client Servicing|sales'],
  software: ['HR|hr', 'Developer', 'QA & Testing', 'Digital Marketing|marketing', 'Sales Team|sales'],
  freelance: ['Agency Administration|hr', 'Developer', 'Designers', 'Content Writers', 'Project Managers', 'Sales Team|sales'],
  sales: ['Sales Administration|hr', 'Sales Team|sales', 'Telecallers', 'Field Sales', 'Customer Support'],

  // ---------- Local & home services ----------
  'auto-service': ['Workshop Administration|hr', 'Mechanics', 'Service Advisors|sales', 'Denting & Painting', 'Car Wash & Detailing', 'Spare Parts & Stock'],
  'pest-control': ['Service Administration|hr', 'Pest Control Technicians', 'Field Supervisors', 'Service Bookings|sales', 'Accounts & Billing'],
  laundry: ['Laundry Administration|hr', 'Washing & Ironing', 'Pickup & Delivery', 'Counter & Bookings|sales'],
  repair: ['Service Administration|hr', 'Technicians', 'Service Coordinators|sales', 'Accounts & Billing'],
  courier: ['Logistics Administration|hr', 'Delivery Executives', 'Pickup Team', 'Warehouse & Sorting', 'Drivers', 'Booking Desk|sales'],
  ngo: ['NGO Administration|hr', 'Programme Coordinators', 'Field Volunteers', 'Fundraising & Donors|sales', 'Accounts & Reports'],
};

const DESC = {
  hr: 'Staff, team attendance, salary slips and offer letters.',
  sales: 'Your leads, follow-ups and tasks.',
  marketing: 'Campaigns, your tasks and salary slips.',
  '': 'Your tasks, attendance and salary slips.',
};
const slugify = s => {
  let x = String(s).toLowerCase().replace(/&/g, ' ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (RESERVED.includes(x)) x += '-team';
  return x;
};

// Saari departments (sab businesses ki) ek registry me. key = department ka naam (employees.department me yahi save hota hai)
const ALL = [];
const byKey = new Map();
const add = d => {
  const old = byKey.get(d.key);
  if (old) {
    if (old.cap !== d.cap) throw new Error(`Department "${d.key}" ki cap alag-alag jagah alag hai (${old.cap || '-'} / ${d.cap || '-'})`);
    return old;
  }
  byKey.set(d.key, d); ALL.push(d); return d;
};
LEGACY.forEach(add);

const parse = s => {
  const [label, cap = ''] = String(s).split('|');
  const old = byKey.get(label);
  if (old) return old;
  return add({ key: label, slug: slugify(label), label, cap, desc: DESC[cap] });
};
const lists = {};
Object.keys(BY_INDUSTRY).forEach(k => { lists[k] = BY_INDUSTRY[k].map(parse); });

// slug duplicate nahi hona chahiye (do departments ka ek hi login link)
const seen = {};
ALL.forEach(d => { if (seen[d.slug]) throw new Error(`Department slug "${d.slug}" duplicate hai`); seen[d.slug] = 1; });

// Is business ki departments (General / unknown business = purani 5)
const forIndustry = industry => lists[industry] || LEGACY;
const has = key => byKey.has(key);
const find = key => byKey.get(key) || null;
const capOf = key => (byKey.get(key) || {}).cap || '';
const keysWithCap = cap => ALL.filter(d => d.cap === cap).map(d => d.key);

module.exports = { ALL, forIndustry, has, find, capOf, keysWithCap };
