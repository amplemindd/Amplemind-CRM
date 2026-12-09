// Pipeline ke stages: har BUSINESS TYPE ke apne stages hote hain (School = Enquiry > Counselling > Campus Visit ...).
// Har list me EXACT 6 naam, is order me:
//   [0] naya lead / enquiry   [1] [2] [3] beech ke steps   [4] JEET (admission / booking / sale ...)   [5] HAAR (Lost)
// Purane CRM me stages 'Lead, Contacted, Quotation, Negotiation, Customer, Lost' the. Purana data kharab na ho isliye
// purana naam apne aap isi position ke naye naam me badal ke dikhta hai (Lead -> [0], Customer -> [4] ...).
// Kisi business ke stages badalne ho to neeche us business ki line badlo (6 hi rakhna, aur pehle / aakhri ka matlab na badalna).
const LEGACY = ['Lead', 'Contacted', 'Quotation', 'Negotiation', 'Customer', 'Lost'];

const BY_INDUSTRY = {
  // ---------- Education ----------
  'it-training': ['Enquiry', 'Counselling', 'Demo Class', 'Fees Discussion', 'Enrolled', 'Lost'],
  school: ['Enquiry', 'Counselling', 'Campus Visit', 'Form Submitted', 'Admitted', 'Lost'],
  college: ['Enquiry', 'Counselling', 'Documents Verified', 'Fees Discussion', 'Admitted', 'Lost'],
  coaching: ['Enquiry', 'Demo Class', 'Counselling', 'Fees Discussion', 'Enrolled', 'Lost'],

  // ---------- Healthcare ----------
  hospital: ['Enquiry', 'Appointment Booked', 'Consulted', 'Treatment Planned', 'Treated', 'Lost'],
  clinic: ['Enquiry', 'Appointment Booked', 'Consulted', 'Follow-up Planned', 'Treated', 'Lost'],
  diagnostic: ['Enquiry', 'Test Booked', 'Sample Collected', 'Report Pending', 'Report Delivered', 'Lost'],
  dental: ['Enquiry', 'Appointment Booked', 'Consultation Done', 'Treatment Planned', 'Treatment Completed', 'Lost'],
  veterinary: ['Enquiry', 'Appointment Booked', 'Checkup Done', 'Treatment Planned', 'Treated', 'Lost'],

  // ---------- Beauty & fitness ----------
  'salon-spa': ['Enquiry', 'Appointment Booked', 'Package Discussed', 'Confirmed', 'Service Done', 'Lost'],
  'beauty-parlour': ['Enquiry', 'Appointment Booked', 'Package Discussed', 'Confirmed', 'Service Done', 'Lost'],
  gym: ['Enquiry', 'Trial Session', 'Plan Discussion', 'Payment Pending', 'Member Joined', 'Lost'],

  // ---------- Property & construction ----------
  'real-estate': ['Enquiry', 'Site Visit Scheduled', 'Site Visit Done', 'Negotiation', 'Booked', 'Lost'],
  construction: ['Enquiry', 'Site Visit', 'Quotation', 'Negotiation', 'Work Order Received', 'Lost'],
  interior: ['Enquiry', 'Design Consultation', 'Quotation', 'Negotiation', 'Project Confirmed', 'Lost'],
  architecture: ['Enquiry', 'Site Study', 'Design Proposal', 'Fee Negotiation', 'Project Confirmed', 'Lost'],
  'property-mgmt': ['Enquiry', 'Property Inspection', 'Proposal Sent', 'Agreement Discussion', 'Agreement Signed', 'Lost'],

  // ---------- Retail & trade ----------
  retail: ['Enquiry', 'Product Shown', 'Price Discussed', 'Payment Pending', 'Sold', 'Lost'],
  wholesale: ['Enquiry', 'Price List Sent', 'Sample Sent', 'Negotiation', 'Order Received', 'Lost'],
  ecommerce: ['Enquiry', 'Contacted', 'Order Pending', 'Payment Pending', 'Order Placed', 'Lost'],
  furniture: ['Enquiry', 'Showroom Visit', 'Quotation', 'Negotiation', 'Order Confirmed', 'Lost'],
  electronics: ['Enquiry', 'Product Demo', 'Price Discussed', 'Payment Pending', 'Sold', 'Lost'],
  'mobile-shop': ['Enquiry', 'Product Demo', 'Price Discussed', 'Payment Pending', 'Sold', 'Lost'],
  jewellery: ['Enquiry', 'Showroom Visit', 'Design Selected', 'Price Discussed', 'Sold', 'Lost'],
  manufacturing: ['Enquiry', 'Requirement Study', 'Quotation', 'Negotiation', 'Order Received', 'Lost'],
  'import-export': ['Enquiry', 'Sample Sent', 'Quotation', 'Negotiation', 'Order Confirmed', 'Lost'],
  agriculture: ['Enquiry', 'Field Visit', 'Quotation', 'Negotiation', 'Order Confirmed', 'Lost'],

  // ---------- Travel & hospitality ----------
  travel: ['Enquiry', 'Itinerary Sent', 'Quotation', 'Negotiation', 'Trip Booked', 'Lost'],
  hotel: ['Enquiry', 'Rates Shared', 'Availability Confirmed', 'Advance Pending', 'Booked', 'Lost'],
  restaurant: ['Enquiry', 'Menu Shared', 'Booking Requested', 'Advance Pending', 'Booked', 'Lost'],
  'car-rental': ['Enquiry', 'Quote Shared', 'Vehicle Selected', 'Advance Pending', 'Booked', 'Lost'],
  event: ['Enquiry', 'Requirement Discussion', 'Quotation', 'Negotiation', 'Event Booked', 'Lost'],
  photography: ['Enquiry', 'Package Shared', 'Date Check', 'Advance Pending', 'Booked', 'Lost'],

  // ---------- Finance & legal ----------
  insurance: ['Enquiry', 'Needs Analysis', 'Quote Shared', 'Documents Pending', 'Policy Issued', 'Lost'],
  finance: ['Enquiry', 'Documents Collected', 'Under Verification', 'Approved', 'Disbursed', 'Lost'],
  legal: ['Enquiry', 'Consultation Done', 'Fee Discussion', 'Documents Pending', 'Case Accepted', 'Lost'],
  consultancy: ['Enquiry', 'Discovery Call', 'Proposal Sent', 'Negotiation', 'Client Onboarded', 'Lost'],
  recruitment: ['Applied', 'Screening', 'Interview Scheduled', 'Offer Made', 'Placed', 'Lost'],
  'hr-mgmt': ['Enquiry', 'Discovery Call', 'Proposal Sent', 'Negotiation', 'Client Onboarded', 'Lost'],

  // ---------- Technology & marketing ----------
  'digital-marketing': ['Enquiry', 'Strategy Call', 'Proposal Sent', 'Negotiation', 'Client Onboarded', 'Lost'],
  advertising: ['Enquiry', 'Brief Received', 'Proposal Sent', 'Negotiation', 'Campaign Confirmed', 'Lost'],
  software: ['Enquiry', 'Requirement Discussion', 'Proposal Sent', 'Negotiation', 'Project Confirmed', 'Lost'],
  freelance: ['Enquiry', 'Requirement Discussion', 'Quotation', 'Negotiation', 'Project Confirmed', 'Lost'],
  sales: LEGACY,

  // ---------- Local & home services ----------
  'auto-service': ['Enquiry', 'Vehicle Inspection', 'Estimate Shared', 'Approval Pending', 'Job Booked', 'Lost'],
  'pest-control': ['Enquiry', 'Site Inspection', 'Quotation', 'Negotiation', 'Service Booked', 'Lost'],
  laundry: ['Enquiry', 'Pickup Scheduled', 'Clothes Received', 'Ready for Delivery', 'Delivered', 'Lost'],
  repair: ['Enquiry', 'Technician Assigned', 'Estimate Shared', 'Approval Pending', 'Job Done', 'Lost'],
  courier: ['Enquiry', 'Rates Shared', 'Pickup Scheduled', 'In Transit', 'Delivered', 'Lost'],
  ngo: ['Enquiry', 'Contacted', 'Pledge Received', 'Follow-up Pending', 'Contributed', 'Lost'],
};

const forIndustry = industry => BY_INDUSTRY[industry] || LEGACY;
const first = i => forIndustry(i)[0];
const won = i => forIndustry(i)[4];
const lost = i => forIndustry(i)[5];

// Purana ya khali stage -> is business ka stage (naya naam ho to jaisa hai waisa)
const normalize = (industry, stage) => {
  const list = forIndustry(industry);
  const s = String(stage == null ? '' : stage);
  if (!s) return list[0];
  if (list.includes(s)) return s;
  const k = LEGACY.indexOf(s);
  return k >= 0 ? list[k] : s;
};

// SQL ke tukde. Purane naam (Customer / Lost) bhi jod diye hain, taaki purana data bhi sahi gine
const q = v => "'" + String(v).replace(/'/g, "''") + "'";
const closedList = i => [...new Set([won(i), lost(i), 'Customer', 'Lost'])].map(q).join(',');
const openSql = (i, col = 'stage') => `${col} NOT IN (${closedList(i)})`;
const wonSql = (i, col = 'stage') => `${col} IN (${[...new Set([won(i), 'Customer'])].map(q).join(',')})`;

// API ke jawab me customers ke stage naye naam me badal do (list ya ek record)
const fixRows = (industry, body) => {
  const fix = r => (r && typeof r === 'object' && 'stage' in r ? { ...r, stage: normalize(industry, r.stage) } : r);
  return Array.isArray(body) ? body.map(fix) : fix(body);
};

// Naam + number ke hisaab se rows jod do (e.g. 'Lead' aur naya 'Enquiry' ek hi bar me aaye)
const mergeByStage = (industry, rows, numKeys) => {
  const out = new Map();
  (rows || []).forEach(r => {
    const name = normalize(industry, r.name);
    const o = out.get(name) || { ...r, name };
    if (out.has(name)) numKeys.forEach(k => { o[k] = (Number(o[k]) || 0) + (Number(r[k]) || 0); });
    out.set(name, o);
  });
  return [...out.values()];
};

module.exports = { LEGACY, forIndustry, first, won, lost, normalize, openSql, wonSql, fixRows, mergeByStage };
