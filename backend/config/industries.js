// Registration par jo "kis business ke liye CRM" chunte hain uski list.
// Har business ke liye: kisko "lead" bolenge (Student / Patient / Guest ...), "product" ko kya bolenge (Course / Treatment / Room ...),
// form me kaunse sawal aayenge, aur Products page me pehle se kya-kya bhara hoga.
// Naya business jodna ho to neeche ek line add karo (key unique rakho). Server restart ke baad registration me dikhega.
//
// ind(key, group, emoji, name, [lead, leads], [item, items], whoLabel, contactLabel|null, [seed items], [extra sawal])
// Extra sawal: T = text, A = lambi text, N = number, D = date, S = dropdown, C = multi-select, F = file upload
//   map = lead ke kis column me jawab jaye (budget, timeline, best_time, address, gst_no, business_type, designation, website, referred_by, value)
//   map na do to jawab lead ke "Form answers" me question ke naam ke saath dikhta hai.
const T = (label, map) => ({ type: 'text', label, map });
const A = (label, map) => ({ type: 'textarea', label, map });
const N = (label, map) => ({ type: 'number', label, map });
const D = (label, map) => ({ type: 'date', label, map });
const S = (label, options, map) => ({ type: 'select', label, options, map });
const C = (label, options) => ({ type: 'checkbox', label, options });
const F = label => ({ type: 'file', label });
const BUDGET = label => T(label || 'Budget', 'budget');
const WHEN = label => T(label || 'When do you need it?', 'timeline');
const SLOT = (label, options) => S(label || 'Best time to call', options || ['Morning', 'Afternoon', 'Evening', 'Anytime'], 'best_time');

const list = [];
const ind = (key, group, emoji, name, lead, item, who, contact, items, extras) =>
  list.push({ key, group, emoji, name, lead, item, who, contact, items, extras: extras || [] });

// ---------- Default (purana "Business" CRM) ----------
const GENERAL = { key: 'general', group: 'Business', emoji: '💼', name: 'General Business CRM', lead: ['Customer', 'Customers'], item: ['Product', 'Products'],
  who: 'Business name', contact: 'Full name', items: [], extras: [], general: true };

// ---------- Education ----------
ind('it-training', 'Education', '💻', 'IT Training Institute CRM', ['Student', 'Students'], ['Course', 'Courses'], 'Student name', 'Parent / guardian name (if any)',
  ['Basic Computer Course (MS-CIT)', 'MS Office & Advanced Excel', 'Tally & Accounting', 'C & C++ Programming', 'Python Programming', 'Java Programming', 'Data Structures & Algorithms',
   'Full Stack Web Development (MERN)', 'Front-End Development (HTML, CSS, JavaScript)', 'React JS', 'Node JS & Express', 'PHP & MySQL', 'WordPress Development',
   'Python Full Stack (Django)', 'Java Full Stack (Spring Boot)', '.NET / C# Development', 'Android App Development', 'Flutter App Development',
   'Data Science & AI', 'Machine Learning', 'Data Analytics (Excel, SQL, Power BI)', 'SQL & Database', 'Software Testing (Manual + Automation)',
   'UI / UX Designing', 'Graphic Designing', 'Video Editing', 'Digital Marketing', 'Ethical Hacking & Cyber Security', 'Cloud & DevOps (AWS)'],
  [S('Highest qualification', ['10th', '12th', 'Diploma', 'Graduate', 'Post graduate']), S('Current status', ['Student', 'Working professional', 'Job seeker', 'Other']),
   S('Preferred batch', ['Morning', 'Afternoon', 'Evening', 'Weekend'], 'best_time'), S('Mode of learning', ['Classroom', 'Online', 'Either']), S('Need placement help?', ['Yes', 'No'])]);
ind('school', 'Education', '🏫', 'School CRM', ['Student', 'Students'], ['Class', 'Classes'], 'Student name', 'Parent / guardian name',
  ['Nursery', 'LKG', 'UKG', 'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10'],
  [D('Date of birth'), S('Gender', ['Male', 'Female', 'Other']), T('Previous school (if any)'), S('Medium', ['English', 'Hindi', 'Marathi', 'Semi-English']), S('Need school transport?', ['Yes', 'No'])]);
ind('college', 'Education', '🎓', 'College CRM', ['Student', 'Students'], ['Course', 'Courses'], 'Student name', 'Parent / guardian name',
  ['B.Com', 'B.Sc', 'B.A', 'BCA', 'BBA', 'M.Com', 'MBA', 'MCA'],
  [S('Last qualification', ['12th', 'Diploma', 'Graduate', 'Post graduate']), T('Percentage / marks in last exam'), S('Category', ['General', 'OBC', 'SC', 'ST', 'Other']), S('Hostel required?', ['Yes', 'No']), T('Previous school / college')]);
ind('coaching', 'Education', '📚', 'Coaching Classes CRM', ['Student', 'Students'], ['Batch', 'Batches'], 'Student name', 'Parent / guardian name',
  ['10th Board', '11th Science', '12th Science', 'NEET', 'JEE', 'MHT-CET', 'Commerce (11th-12th)', 'Spoken English'],
  [T('Current class / standard'), T('School / college name'), S('Medium', ['English', 'Hindi', 'Marathi', 'Semi-English']), S('Preferred timing', ['Morning', 'Afternoon', 'Evening'], 'best_time'), T('Last exam percentage')]);

// ---------- Healthcare ----------
ind('hospital', 'Healthcare', '🏥', 'Hospital CRM', ['Patient', 'Patients'], ['Department', 'Departments'], 'Patient name', 'Attendant / relative name',
  ['General Medicine', 'Orthopaedics', 'Paediatrics', 'Gynaecology', 'Cardiology', 'ENT', 'Dermatology', 'Health Checkup Package'],
  [N('Age'), S('Gender', ['Male', 'Female', 'Other']), A('Problem / symptoms'), D('Preferred appointment date'), S('Do you have health insurance?', ['Yes', 'No'])]);
ind('clinic', 'Healthcare', '🩺', 'Clinic CRM', ['Patient', 'Patients'], ['Service', 'Services'], 'Patient name', null,
  ['General Consultation', 'Follow-up Visit', 'Vaccination', 'Minor Procedure', 'Health Checkup', 'Physiotherapy', 'Online Consultation'],
  [N('Age'), S('Gender', ['Male', 'Female', 'Other']), A('Problem / symptoms'), D('Preferred appointment date'), SLOT('Preferred time', ['Morning', 'Afternoon', 'Evening'])]);
ind('diagnostic', 'Healthcare', '🔬', 'Diagnostic Centre CRM', ['Patient', 'Patients'], ['Test', 'Tests'], 'Patient name', null,
  ['Blood Test', 'Full Body Checkup', 'X-Ray', 'Sonography', 'MRI', 'CT Scan', 'ECG', 'Thyroid Profile', 'Diabetes Profile'],
  [N('Age'), S('Gender', ['Male', 'Female', 'Other']), S('Sample collection', ['Visit the centre', 'Home collection']), D('Preferred date'), T('Doctor who advised the test', 'referred_by'), F('Doctor prescription (optional)')]);
ind('dental', 'Healthcare', '🦷', 'Dental Clinic CRM', ['Patient', 'Patients'], ['Treatment', 'Treatments'], 'Patient name', null,
  ['Dental Checkup', 'Teeth Cleaning', 'Root Canal', 'Teeth Whitening', 'Braces / Aligners', 'Dental Implants', 'Tooth Extraction', 'Dentures'],
  [N('Age'), A('Describe your dental problem'), S('Pain right now?', ['Yes', 'No']), D('Preferred appointment date'), SLOT('Preferred time', ['Morning', 'Afternoon', 'Evening'])]);
ind('veterinary', 'Healthcare', '🐾', 'Veterinary Clinic CRM', ['Pet owner', 'Pet owners'], ['Service', 'Services'], 'Pet owner name', null,
  ['Consultation', 'Vaccination', 'Grooming', 'Deworming', 'Surgery', 'Pet Boarding', 'Lab Test'],
  [T('Pet name'), S('Pet type', ['Dog', 'Cat', 'Bird', 'Rabbit', 'Cattle', 'Other']), T('Breed'), T('Pet age'), A('Problem / symptoms')]);

// ---------- Beauty, fitness & personal services ----------
ind('salon-spa', 'Beauty & Fitness', '💇', 'Salon & Spa CRM', ['Client', 'Clients'], ['Service', 'Services'], 'Client name', null,
  ['Haircut & Styling', 'Hair Colour', 'Facial', 'Manicure & Pedicure', 'Waxing', 'Bridal Makeup', 'Full Body Massage', 'Spa Package'],
  [S('Gender', ['Female', 'Male', 'Other']), D('Preferred appointment date'), SLOT('Preferred time', ['Morning', 'Afternoon', 'Evening']), S('Where do you want the service?', ['At the salon', 'At my home'])]);
ind('beauty-parlour', 'Beauty & Fitness', '💄', 'Beauty Parlour CRM', ['Client', 'Clients'], ['Service', 'Services'], 'Client name', null,
  ['Facial', 'Hair Cut', 'Hair Spa', 'Bridal Makeup', 'Party Makeup', 'Threading & Waxing', 'Manicure & Pedicure', 'Mehendi'],
  [D('Appointment / function date'), SLOT('Preferred time', ['Morning', 'Afternoon', 'Evening']), S('Where do you want the service?', ['At the parlour', 'At my home']), A('Any special request')]);
ind('gym', 'Beauty & Fitness', '🏋️', 'Gym & Fitness CRM', ['Member', 'Members'], ['Membership plan', 'Membership plans'], 'Member name', null,
  ['Monthly Plan', 'Quarterly Plan', 'Half-Yearly Plan', 'Yearly Plan', 'Personal Training', 'Zumba / Aerobics', 'Yoga Classes', 'Weight Loss Program'],
  [N('Age'), S('Gender', ['Male', 'Female', 'Other']), S('Fitness goal', ['Weight loss', 'Muscle gain', 'General fitness', 'Strength', 'Flexibility']), SLOT('Preferred batch', ['Morning', 'Afternoon', 'Evening']), A('Any medical condition or injury')]);

// ---------- Real estate & construction ----------
ind('real-estate', 'Property & Construction', '🏠', 'Real Estate CRM', ['Client', 'Clients'], ['Property type', 'Property types'], 'Client name', null,
  ['1 BHK Flat', '2 BHK Flat', '3 BHK Flat', 'Villa / Bungalow', 'Plot / Land', 'Commercial Shop', 'Office Space', 'Rental Property'],
  [S('You want to', ['Buy', 'Rent', 'Sell', 'Invest']), T('Preferred location / area'), BUDGET('Budget range'), WHEN('When do you want to move / buy?'), S('Home loan required?', ['Yes', 'No'])]);
ind('construction', 'Property & Construction', '🏗️', 'Construction CRM', ['Client', 'Clients'], ['Service', 'Services'], 'Client name', null,
  ['Residential Construction', 'Commercial Construction', 'Renovation', 'Plumbing & Electrical Work', 'Boundary Wall / Fencing', 'Waterproofing', 'Painting Work'],
  [T('Site location'), T('Plot / site size'), S('Is the building plan ready?', ['Yes', 'No']), BUDGET(), WHEN('When do you want to start?')]);
ind('interior', 'Property & Construction', '🛋️', 'Interior Design CRM', ['Client', 'Clients'], ['Project type', 'Project types'], 'Client name', null,
  ['Full Home Interior', 'Modular Kitchen', 'Living Room', 'Bedroom', 'Wardrobe', 'Office Interior', 'Home Renovation'],
  [S('Property type', ['1 BHK', '2 BHK', '3 BHK', 'Villa', 'Office / Shop']), N('Approx area (sq ft)'), S('Site status', ['Under construction', 'Ready to move', 'Already living']), BUDGET(), WHEN('When do you want to start?')]);
ind('architecture', 'Property & Construction', '📐', 'Architecture Firm CRM', ['Client', 'Clients'], ['Project type', 'Project types'], 'Client name', null,
  ['Residential Design', 'Commercial Design', 'Layout & Planning', '3D Elevation', 'Structural Design', 'Project Consultation'],
  [T('Plot size'), T('Project location'), S('Do you have the plot / land?', ['Yes', 'No']), BUDGET(), WHEN('When do you want to start?')]);
ind('property-mgmt', 'Property & Construction', '🏢', 'Property Management CRM', ['Client', 'Clients'], ['Service', 'Services'], 'Client name', null,
  ['Rent Collection', 'Tenant Search', 'Property Maintenance', 'Property Inspection', 'Society / Building Management', 'Lease & Agreement'],
  [S('You are a', ['Owner', 'Tenant', 'Builder / Society']), S('Property type', ['Flat', 'House', 'Shop', 'Office', 'Building']), N('Number of units'), T('Property address', 'address')]);

// ---------- Retail & trade ----------
ind('retail', 'Retail & Trade', '🏬', 'Retail Store CRM', ['Customer', 'Customers'], ['Product category', 'Product categories'], 'Customer name', null,
  ['Clothing', 'Footwear', 'Grocery', 'Gift Items', 'Home Needs', 'Stationery'],
  [T('Product you are looking for'), BUDGET(), S('How do you want it?', ['I will visit the store', 'Home delivery'])]);
ind('wholesale', 'Retail & Trade', '📦', 'Wholesale Business CRM', ['Buyer', 'Buyers'], ['Product', 'Products'], 'Shop / company name', 'Contact person',
  ['Bulk Order', 'Distributor Enquiry', 'Dealer Enquiry', 'Price List Request'],
  [T('Products you need'), N('Monthly requirement (quantity)'), T('GST number', 'gst_no'), BUDGET('Monthly budget')]);
ind('ecommerce', 'Retail & Trade', '🛒', 'E-commerce CRM', ['Customer', 'Customers'], ['Product category', 'Product categories'], 'Customer name', null,
  ['Product Enquiry', 'Bulk Order', 'Wholesale Enquiry', 'Custom Order', 'Return / Replacement'],
  [T('Product name / SKU'), N('Quantity'), A('Delivery address', 'address'), S('Payment preference', ['Online / UPI', 'Card', 'Cash on delivery'])]);
ind('furniture', 'Retail & Trade', '🪑', 'Furniture Business CRM', ['Customer', 'Customers'], ['Product', 'Products'], 'Customer name', null,
  ['Sofa Set', 'Bed & Mattress', 'Dining Table', 'Wardrobe', 'Office Furniture', 'Modular Kitchen', 'Custom Furniture'],
  [S('Furniture is for', ['Home', 'Office', 'Shop / Restaurant']), BUDGET(), WHEN('When do you need delivery?'), S('Delivery & fitting required?', ['Yes', 'No'])]);
ind('electronics', 'Retail & Trade', '🔌', 'Electrical & Electronics Shop CRM', ['Customer', 'Customers'], ['Product', 'Products'], 'Customer name', null,
  ['LED TV', 'Refrigerator', 'Washing Machine', 'Air Conditioner', 'Fan / Cooler', 'Inverter & Battery', 'Wiring & Switches', 'Repair / Service'],
  [T('Preferred brand'), BUDGET(), S('Payment', ['Cash', 'Card / UPI', 'EMI']), S('Home delivery & installation?', ['Yes', 'No'])]);
ind('mobile-shop', 'Retail & Trade', '📱', 'Mobile Shop CRM', ['Customer', 'Customers'], ['Product', 'Products'], 'Customer name', null,
  ['New Smartphone', 'Second-hand Phone', 'Mobile Accessories', 'Screen Replacement', 'Mobile Repair', 'Smartwatch', 'SIM / Recharge'],
  [T('Preferred brand / phone model'), BUDGET(), S('Payment', ['Cash', 'Card / UPI', 'EMI']), A('Problem (for repair)')]);
ind('jewellery', 'Retail & Trade', '💍', 'Jewellery Shop CRM', ['Customer', 'Customers'], ['Category', 'Categories'], 'Customer name', null,
  ['Gold Jewellery', 'Silver Jewellery', 'Diamond Jewellery', 'Bridal Set', 'Gold Coins / Bars', 'Custom Design', 'Old Gold Exchange'],
  [S('Occasion', ['Wedding', 'Gifting', 'Festival', 'Investment', 'Self use']), D('Date of function (if any)'), BUDGET(), N('Approx weight (grams)')]);
ind('manufacturing', 'Retail & Trade', '🏭', 'Manufacturing CRM', ['Client', 'Clients'], ['Product', 'Products'], 'Company name', 'Contact person',
  ['Custom Manufacturing', 'Bulk Production', 'Spare Parts', 'Prototype / Sample', 'Job Work'],
  [T('GST number', 'gst_no'), N('Required quantity'), T('Material / specification'), WHEN('Delivery needed by'), F('Drawing / specification (optional)')]);
ind('import-export', 'Retail & Trade', '🌍', 'Import & Export Business CRM', ['Buyer', 'Buyers'], ['Product', 'Products'], 'Company name', 'Contact person',
  ['Agri Products', 'Textiles', 'Spices', 'Handicrafts', 'Machinery', 'Chemicals', 'Electronics'],
  [T('Country'), N('Required quantity'), S('Shipment type', ['Import', 'Export']), T('IEC / GST number', 'gst_no'), WHEN('Delivery needed by')]);
ind('agriculture', 'Retail & Trade', '🌾', 'Agriculture Business CRM', ['Farmer', 'Farmers'], ['Product', 'Products'], 'Farmer / business name', null,
  ['Seeds', 'Fertilizers', 'Pesticides', 'Farm Equipment', 'Irrigation Systems', 'Organic Produce', 'Dairy / Poultry Feed', 'Soil Testing'],
  [T('Village / taluka'), N('Land size (acres)'), T('Crop'), S('Season', ['Kharif', 'Rabi', 'Zaid'])]);

// ---------- Travel & hospitality ----------
ind('travel', 'Travel & Hospitality', '✈️', 'Travel Agency CRM', ['Traveller', 'Travellers'], ['Package', 'Packages'], 'Traveller name', null,
  ['Goa Package', 'Kashmir Package', 'Kerala Package', 'Rajasthan Tour', 'Dubai Package', 'Thailand Package', 'Char Dham Yatra', 'Flight Tickets', 'Hotel Booking', 'Visa Assistance'],
  [T('Destination'), D('Travel date'), N('Number of travellers'), BUDGET('Budget per person')]);
ind('hotel', 'Travel & Hospitality', '🏨', 'Hotel CRM', ['Guest', 'Guests'], ['Room type', 'Room types'], 'Guest name', null,
  ['Standard Room', 'Deluxe Room', 'Suite', 'Family Room', 'Banquet Hall', 'Conference Hall'],
  [D('Check-in date'), D('Check-out date'), N('Number of adults'), N('Number of children'), A('Special request')]);
ind('restaurant', 'Travel & Hospitality', '🍽️', 'Restaurant CRM', ['Customer', 'Customers'], ['Service', 'Services'], 'Customer name', null,
  ['Table Booking', 'Party Booking', 'Catering Order', 'Takeaway Order', 'Birthday Celebration'],
  [D('Date'), N('Number of guests'), S('Occasion', ['Birthday', 'Anniversary', 'Family dinner', 'Corporate', 'Other']), SLOT('Time', ['Breakfast', 'Lunch', 'Dinner'])]);
ind('car-rental', 'Travel & Hospitality', '🚙', 'Car Rental CRM', ['Customer', 'Customers'], ['Vehicle', 'Vehicles'], 'Customer name', null,
  ['Hatchback', 'Sedan', 'SUV', 'Tempo Traveller', 'Luxury Car', 'Self-drive Car', 'Bus'],
  [D('Pickup date'), D('Drop date'), T('Pickup location'), T('Destination'), N('Number of passengers'), S('Driver required?', ['With driver', 'Self drive'])]);
ind('event', 'Travel & Hospitality', '🎉', 'Event Management CRM', ['Client', 'Clients'], ['Event type', 'Event types'], 'Client name', null,
  ['Wedding', 'Engagement', 'Birthday Party', 'Corporate Event', 'Anniversary', 'Concert / Show', 'Exhibition'],
  [D('Event date'), N('Expected guests'), T('Venue / city'), BUDGET(), C('Services needed', ['Decoration', 'Catering', 'Photography', 'Music / DJ', 'Venue booking'])]);
ind('photography', 'Travel & Hospitality', '📸', 'Photography Studio CRM', ['Client', 'Clients'], ['Shoot type', 'Shoot types'], 'Client name', null,
  ['Wedding Photography', 'Pre-wedding Shoot', 'Baby / Maternity Shoot', 'Event Coverage', 'Product Shoot', 'Portfolio Shoot', 'Video / Reels'],
  [D('Shoot date'), T('Location'), S('You need', ['Photos', 'Video', 'Both']), N('Hours needed'), BUDGET()]);

// ---------- Finance & legal ----------
ind('insurance', 'Finance & Legal', '🛡️', 'Insurance CRM', ['Customer', 'Customers'], ['Policy', 'Policies'], 'Customer name', null,
  ['Life Insurance', 'Term Plan', 'Health Insurance', 'Motor Insurance', 'Travel Insurance', 'Home Insurance', 'Business Insurance'],
  [D('Date of birth'), T('Occupation', 'designation'), S('Do you already have a policy?', ['Yes', 'No']), BUDGET('Premium budget (per year)'), SLOT()]);
ind('finance', 'Finance & Legal', '💰', 'Finance CRM', ['Customer', 'Customers'], ['Product', 'Products'], 'Customer name', null,
  ['Personal Loan', 'Home Loan', 'Business Loan', 'Loan Against Property', 'Gold Loan', 'Education Loan', 'Mutual Fund / SIP', 'Credit Card'],
  [T('Occupation', 'designation'), N('Monthly income (₹)'), N('Loan / investment amount (₹)', 'value'), S('Any running loan / EMI?', ['Yes', 'No']), SLOT()]);
ind('legal', 'Finance & Legal', '⚖️', 'Legal CRM', ['Client', 'Clients'], ['Case type', 'Case types'], 'Client name', null,
  ['Civil Case', 'Criminal Case', 'Property / Land Dispute', 'Family / Divorce', 'Cheque Bounce', 'Consumer Complaint', 'Company Registration & Compliance', 'Agreement / Notary'],
  [A('Brief about your matter'), S('Case status', ['New matter', 'Already in court']), S('How urgent is it?', ['Very urgent', 'Within a month', 'Just enquiring']), SLOT()]);
ind('consultancy', 'Finance & Legal', '🧠', 'Consultancy CRM', ['Client', 'Clients'], ['Service', 'Services'], 'Client name', null,
  ['Business Consulting', 'Tax & GST Consulting', 'Career Counselling', 'Study Abroad', 'IT Consulting', 'HR Consulting', 'Management Consulting'],
  [A('What help do you need?'), BUDGET(), WHEN('When do you want to start?'), SLOT()]);
ind('recruitment', 'Finance & Legal', '🧑‍💼', 'Recruitment CRM', ['Candidate', 'Candidates'], ['Job role', 'Job roles'], 'Candidate name', null,
  ['Software Developer', 'Sales Executive', 'Accountant', 'HR Executive', 'Customer Support', 'Teacher', 'Driver', 'Back Office / Data Entry'],
  [S('Experience', ['Fresher', '1-3 years', '3-5 years', '5+ years']), T('Current company'), N('Current salary (₹ per month)'), N('Expected salary (₹ per month)'), S('Notice period', ['Immediate', '15 days', '1 month', '2-3 months']), F('Upload your resume')]);
ind('hr-mgmt', 'Finance & Legal', '👥', 'HR Management CRM', ['Client', 'Clients'], ['Service', 'Services'], 'Company name', 'Contact person',
  ['Payroll Management', 'Recruitment Support', 'Staff Outsourcing', 'PF / ESI Compliance', 'HR Policy & Documents', 'Training & Development'],
  [N('Number of employees'), T('Industry', 'business_type'), BUDGET('Monthly budget'), WHEN('When do you want to start?')]);

// ---------- Technology, marketing & services ----------
ind('digital-marketing', 'Tech & Marketing', '📣', 'Digital Marketing Agency CRM', ['Client', 'Clients'], ['Service', 'Services'], 'Business / client name', 'Contact person',
  ['SEO', 'Social Media Marketing', 'Google Ads', 'Meta Ads', 'Website Design', 'Content Writing', 'Branding & Logo', 'Video Production'],
  [T('Type of business', 'business_type'), T('Website / social media link', 'website'), BUDGET('Monthly marketing budget'), A('What do you want to achieve?')]);
ind('advertising', 'Tech & Marketing', '📢', 'Advertising Agency CRM', ['Client', 'Clients'], ['Service', 'Services'], 'Business / client name', 'Contact person',
  ['Hoarding / Outdoor Ads', 'Newspaper Ads', 'Radio / TV Ads', 'Digital Ads', 'Branding', 'Brochure & Print Design', 'Event Promotion'],
  [T('Type of business', 'business_type'), T('Target city / audience'), BUDGET('Campaign budget'), WHEN('Campaign start date')]);
ind('software', 'Tech & Marketing', '🖥️', 'Software Company CRM', ['Client', 'Clients'], ['Service', 'Services'], 'Company / client name', 'Contact person',
  ['Custom Software', 'Website Development', 'Mobile App', 'ERP / CRM Software', 'E-commerce Website', 'Software Maintenance', 'Cloud & Hosting'],
  [T('Type of business', 'business_type'), A('Describe your project'), BUDGET(), WHEN('When do you want to start?')]);
ind('freelance', 'Tech & Marketing', '🧑‍💻', 'Freelancing Agency CRM', ['Client', 'Clients'], ['Service', 'Services'], 'Client name', null,
  ['Web Development', 'Mobile App Development', 'Logo & Graphic Design', 'Video Editing', 'Content Writing', 'SEO', 'Data Entry'],
  [A('Project details'), T('Reference link (if any)', 'website'), BUDGET(), WHEN('Deadline')]);
ind('sales', 'Tech & Marketing', '📈', 'Sales CRM', ['Customer', 'Customers'], ['Product', 'Products'], 'Customer / company name', 'Contact person',
  ['Standard Package', 'Premium Package', 'Custom Solution', 'Bulk Order', 'Annual Contract'],
  [T('Type of business', 'business_type'), BUDGET(), WHEN('When do you plan to buy?'), SLOT()]);

// ---------- Local & home services ----------
ind('auto-service', 'Local Services', '🚗', 'Automobile Service CRM', ['Customer', 'Customers'], ['Service', 'Services'], 'Customer name', null,
  ['General Service', 'Oil Change', 'Car Wash & Detailing', 'Tyre & Alignment', 'Denting & Painting', 'AC Service', 'Battery Replacement', 'Insurance Claim Work'],
  [T('Vehicle make & model'), T('Vehicle number'), S('Vehicle type', ['Bike', 'Car', 'SUV', 'Commercial vehicle']), S('Pickup & drop needed?', ['Yes', 'No']), A('Problem / issue')]);
ind('pest-control', 'Local Services', '🐜', 'Pest Control Service CRM', ['Customer', 'Customers'], ['Service', 'Services'], 'Customer name', null,
  ['General Pest Control', 'Termite Control', 'Cockroach Control', 'Bed Bug Control', 'Rodent Control', 'Mosquito Control', 'Commercial Pest Control'],
  [S('Property type', ['Flat', 'House', 'Shop', 'Office', 'Restaurant', 'Warehouse']), N('Approx area (sq ft)'), A('Service address', 'address'), SLOT('Preferred time', ['Morning', 'Afternoon', 'Evening'])]);
ind('laundry', 'Local Services', '🧺', 'Laundry & Dry Cleaning CRM', ['Customer', 'Customers'], ['Service', 'Services'], 'Customer name', null,
  ['Wash & Fold', 'Wash & Iron', 'Dry Cleaning', 'Steam Iron', 'Shoe Cleaning', 'Carpet Cleaning', 'Curtain / Blanket Cleaning'],
  [S('Pickup & delivery needed?', ['Yes', 'No']), A('Pickup address', 'address'), T('Approx number of clothes / kg'), S('Delivery speed', ['Normal', 'Express'])]);
ind('repair', 'Local Services', '🔧', 'Repair & Maintenance CRM', ['Customer', 'Customers'], ['Service', 'Services'], 'Customer name', null,
  ['AC Repair', 'Plumbing', 'Electrician', 'Appliance Repair', 'Carpentry', 'Painting', 'RO / Water Purifier Service'],
  [A('Describe the problem'), A('Service address', 'address'), S('How urgent is it?', ['Today', 'Within 2-3 days', 'This week']), SLOT('Preferred time', ['Morning', 'Afternoon', 'Evening'])]);
ind('courier', 'Local Services', '🚚', 'Courier & Logistics CRM', ['Customer', 'Customers'], ['Service', 'Services'], 'Customer name', null,
  ['Domestic Courier', 'International Courier', 'Cargo / Freight', 'Packers & Movers', 'Same-day Delivery', 'Warehouse Storage'],
  [T('Pickup city / address'), T('Delivery city / address'), T('What are you sending?'), N('Approx weight (kg)'), D('Pickup date')]);
ind('ngo', 'Local Services', '🤝', 'NGO Management CRM', ['Donor / Volunteer', 'Donors & Volunteers'], ['Cause', 'Causes'], 'Name', null,
  ['Education Support', 'Food Distribution', 'Health Camp', 'Women Empowerment', 'Tree Plantation', 'Disaster Relief', 'Volunteering'],
  [S('I want to', ['Donate', 'Volunteer', 'Partner / CSR', 'Know more']), N('Donation amount (₹)', 'value'), T('Organisation (if CSR / partner)'), SLOT()]);


// =====================================================================================================================
// Har business ke hisaab se: Quotation ka naam, Payments ke naam + plan, Item (Course / Treatment ...) ke extra fields,
// aur Enquiry form ke sawal. Jo business yahan nahi likha, usse apne group ka default milta hai.
// =====================================================================================================================
const Q = (one, many) => [one, many || one + 's'];
const GROUP_QUOTE = {
  Education: Q('Enquiry Quotation'), Healthcare: Q('Treatment Estimate'), 'Beauty & Fitness': Q('Service Quotation'), 'Property & Construction': Q('Project Quotation'),
  'Retail & Trade': Q('Price Quotation'), 'Travel & Hospitality': Q('Booking Quotation'), 'Finance & Legal': Q('Proposal'), 'Tech & Marketing': Q('Project Quotation'), 'Local Services': Q('Service Estimate'),
};
const QUOTE = {
  diagnostic: Q('Test Quotation'), gym: Q('Membership Quotation'), 'real-estate': Q('Property Quotation'), construction: Q('Work Estimate'), interior: Q('Design Quotation'),
  architecture: Q('Design Proposal'), 'property-mgmt': Q('Service Quotation'), wholesale: Q('Bulk Quotation'), jewellery: Q('Jewellery Estimate'), restaurant: Q('Booking Estimate'),
  'car-rental': Q('Trip Quotation'), event: Q('Event Quotation'), photography: Q('Shoot Quotation'), travel: Q('Package Quotation'), insurance: Q('Policy Quotation'),
  finance: Q('Loan Proposal'), legal: Q('Fee Proposal'), consultancy: Q('Service Proposal'), recruitment: Q('Hiring Proposal'), ngo: Q('Donation Proposal'),
  'hr-mgmt': Q('Service Quotation'), 'digital-marketing': Q('Marketing Proposal'), advertising: Q('Campaign Quotation'), software: Q('Project Quotation'),
};

// Payments: page ka naam, button, "kiske liye" ke naam aur payment plan ke options
const PAY = {
  Education: { title: 'Fees & installments', history: 'Fee payment history', add: 'Add fee plan', noun: 'fee plan', client: 'Student', forWhat: 'Course', total: 'Total course fees ₹',
    plan: 'Fee plan', plans: ['Full payment (one time)', '2 installments', '3 installments', 'Monthly installments', 'Custom plan'],
    desc: 'Track student fees and installments. Auto reminders tell you when an installment is due.' },
  Healthcare: { title: 'Bills & payments', history: 'Payment history', add: 'Add bill', noun: 'bill', client: 'Patient', forWhat: 'Treatment / service', total: 'Total bill ₹',
    plan: 'Payment plan', plans: ['Full payment', 'Part payment', 'Treatment-wise installments', 'Insurance + patient share'], desc: 'Track patient bills and part payments. Auto reminders tell you when a payment is due.' },
  'Beauty & Fitness': { title: 'Fees & packages', history: 'Payment history', add: 'Add payment plan', noun: 'payment plan', client: 'Client', forWhat: 'Package / service', total: 'Total amount ₹',
    plan: 'Payment plan', plans: ['Pay per visit', 'Full package payment', 'Monthly payment', 'Installments'], desc: 'Track package payments and installments. Auto reminders tell you when a payment is due.' },
  'Property & Construction': { title: 'Payment schedule', history: 'Payment history', add: 'Add payment schedule', noun: 'payment schedule', client: 'Client', forWhat: 'Property / project', total: 'Total amount ₹',
    plan: 'Payment plan', plans: ['Booking amount + installments', 'Construction-linked plan', 'Full payment', 'Custom schedule'], desc: 'Track booking amounts, stage-wise payments and balances. Auto reminders tell you when a payment is due.' },
  'Retail & Trade': { title: 'Payments', history: 'Payment history', add: 'Add payment plan', noun: 'payment plan', client: 'Customer', forWhat: 'Order / items', total: 'Total amount ₹',
    plan: 'Payment plan', plans: ['Full payment', 'Advance + balance', 'Installments / EMI', 'Credit (pay later)'], desc: 'Track customer payments, advances and credit. Auto reminders tell you when a payment is due.' },
  'Travel & Hospitality': { title: 'Bookings & payments', history: 'Payment history', add: 'Add payment plan', noun: 'payment plan', client: 'Guest / traveller', forWhat: 'Package / booking', total: 'Total booking amount ₹',
    plan: 'Payment plan', plans: ['Full payment', 'Advance + balance', 'Installments'], desc: 'Track booking advances and balance payments. Auto reminders tell you when a payment is due.' },
  'Finance & Legal': { title: 'Fees & payments', history: 'Payment history', add: 'Add payment plan', noun: 'payment plan', client: 'Client', forWhat: 'Service / policy', total: 'Total amount ₹',
    plan: 'Payment plan', plans: ['One time', 'Monthly', 'Quarterly', 'Yearly'], desc: 'Track fees, premiums and instalments. Auto reminders tell you when a payment is due.' },
  'Tech & Marketing': { title: 'Project payments', history: 'Payment history', add: 'Add payment plan', noun: 'payment plan', client: 'Client', forWhat: 'Project / service', total: 'Total project value ₹',
    plan: 'Payment plan', plans: ['50% advance + 50% on delivery', 'Milestone based', 'Monthly retainer', 'Full payment'], desc: 'Track project payments, milestones and retainers. Auto reminders tell you when a payment is due.' },
  'Local Services': { title: 'Payments', history: 'Payment history', add: 'Add payment plan', noun: 'payment plan', client: 'Customer', forWhat: 'Service', total: 'Total amount ₹',
    plan: 'Payment plan', plans: ['Pay after service', 'Advance + balance', 'Full payment'], desc: 'Track service payments and advances. Auto reminders tell you when a payment is due.' },
};
const PAY_OVERRIDE = {
  school: { title: 'School fees', history: 'Fee payment history', forWhat: 'Class', plans: ['Annual fees (one time)', 'Term-wise (3 terms)', 'Quarterly', 'Monthly'] },
  college: { title: 'College fees', history: 'Fee payment history', forWhat: 'Course', plans: ['Full year fees', 'Semester-wise', 'Monthly installments', 'Scholarship + balance'] },
  coaching: { forWhat: 'Batch', plans: ['Full payment (one time)', 'Half-yearly', 'Quarterly', 'Monthly'] },
  gym: { title: 'Membership fees', history: 'Fee payment history', add: 'Add membership payment', noun: 'membership payment', client: 'Member', forWhat: 'Membership plan', plans: ['Full payment', 'Monthly payment', 'Quarterly payment', 'Installments'] },
  hospital: { title: 'Patient bills', forWhat: 'Department / treatment' },
  diagnostic: { forWhat: 'Test / package' },
  'real-estate': { forWhat: 'Property', plans: ['Booking amount + installments', 'Loan linked plan', 'Full payment', 'Rent (monthly)'] },
  hotel: { forWhat: 'Room / event', client: 'Guest' },
  insurance: { forWhat: 'Policy', plans: ['Yearly premium', 'Half-yearly', 'Quarterly', 'Monthly', 'Single premium'] },
  finance: { forWhat: 'Loan / plan', plans: ['Monthly EMI', 'Quarterly', 'Yearly', 'One time'] },
  ngo: { title: 'Donations', history: 'Donation history', add: 'Add donation', noun: 'donation', client: 'Donor', forWhat: 'Cause', total: 'Total pledge ₹', plans: ['One time', 'Monthly donation', 'Yearly donation'], desc: 'Track donations and pledges. Auto reminders tell you when a donation is due.' },
};
const PAY_GENERAL = { title: 'Payments', history: 'Payment history', add: 'Add payment plan', noun: 'payment plan', client: 'Client', forWhat: 'For (e.g. Website)', total: 'Total ₹',
  plan: 'Payment plan', plans: ['Full payment', 'Advance + balance', 'Installments', 'Custom plan'], desc: 'Track customer payments and instalments. Auto reminders tell you when an instalment is due.' };

// Item (Course / Treatment / Room ...) ke extra fields. Ye products table ke f1..f6 columns me jaate hain.
// code = "SKU / code" ka naam, fees = price ka naam, status = status ka naam + options, noStock = stock ka box nahi dikhega
const T_ = (label, hint) => ({ label, type: 'text', hint });
const S_ = (label, options) => ({ label, type: 'select', options });
const ITEM = {
  Education: { code: 'Course code', fees: 'Course fees (₹)', statusLabel: 'Course status', statuses: ['Active', 'Upcoming', 'Inactive'], noStock: true,
    extra: [T_('Duration', 'e.g. 3 months'), S_('Mode', ['Classroom', 'Online', 'Hybrid']), T_('Technology', 'e.g. HTML, CSS, JavaScript'), T_('Trainer')] },
  Healthcare: { code: 'Code', fees: 'Charges (₹)', statusLabel: 'Status', statuses: ['Active', 'Inactive'], noStock: true,
    extra: [T_('Doctor / specialist'), T_('Duration / time', 'e.g. 30 minutes'), T_('Available days', 'e.g. Mon - Sat')] },
  'Beauty & Fitness': { code: 'Code', fees: 'Price (₹)', statusLabel: 'Status', statuses: ['Active', 'Inactive'], noStock: true,
    extra: [T_('Duration', 'e.g. 45 minutes'), T_('Staff / trainer'), T_('Validity', 'e.g. 3 months')] },
  'Property & Construction': { code: 'Code', fees: 'Price / charges (₹)', statusLabel: 'Availability', statuses: ['Available', 'Booked', 'Sold', 'Inactive'], noStock: true,
    extra: [T_('Location'), T_('Size / area', 'e.g. 1200 sq ft'), T_('Possession / delivery time')] },
  'Retail & Trade': { code: 'SKU / code', fees: 'Price (₹)', statusLabel: 'Status', statuses: ['Active', 'Inactive'], noStock: false,
    extra: [T_('Brand'), T_('Unit', 'e.g. pcs, kg, box'), T_('GST %')] },
  'Travel & Hospitality': { code: 'Code', fees: 'Price per person (₹)', statusLabel: 'Status', statuses: ['Active', 'Inactive'], noStock: true,
    extra: [T_('Duration', 'e.g. 4 days / 3 nights'), T_('Destination / location'), T_('Inclusions', 'e.g. Hotel, meals, transport')] },
  'Finance & Legal': { code: 'Code', fees: 'Fees / premium (₹)', statusLabel: 'Status', statuses: ['Active', 'Inactive'], noStock: true,
    extra: [T_('Tenure / duration'), T_('Eligibility'), T_('Documents required')] },
  'Tech & Marketing': { code: 'Code', fees: 'Price (₹)', statusLabel: 'Status', statuses: ['Active', 'Inactive'], noStock: true,
    extra: [T_('Delivery time', 'e.g. 2 weeks'), T_('Technology / platform'), T_('Support / maintenance')] },
  'Local Services': { code: 'Code', fees: 'Charges (₹)', statusLabel: 'Status', statuses: ['Active', 'Inactive'], noStock: true,
    extra: [T_('Duration / turnaround'), T_('Staff / technician'), T_('Service area')] },
};
const ITEM_OVERRIDE = {
  school: { code: 'Class code', fees: 'Annual fees (₹)', extra: [S_('Medium', ['English', 'Hindi', 'Marathi', 'Semi-English']), T_('Seats'), T_('Class teacher'), T_('Timings')] },
  college: { code: 'Course code', fees: 'Annual fees (₹)', extra: [T_('Duration', 'e.g. 3 years'), T_('Seats'), T_('Eligibility'), T_('Affiliation / university')] },
  coaching: { code: 'Batch code', fees: 'Batch fees (₹)', extra: [T_('Duration', 'e.g. 6 months'), T_('Batch timing'), T_('Faculty'), T_('Seats')] },
  gym: { code: 'Plan code', fees: 'Membership fees (₹)', extra: [T_('Duration', 'e.g. 3 months'), T_('Trainer'), T_('Facilities included')] },
  hotel: { fees: 'Price per night (₹)', extra: [T_('Capacity', 'e.g. 3 guests'), T_('Amenities'), T_('Room size')] },
  'real-estate': { fees: 'Price (₹)', extra: [T_('Location'), T_('Size / area', 'e.g. 1200 sq ft'), T_('Possession / availability'), T_('Facilities')] },
  hospital: { fees: 'Consultation / charges (₹)' }, diagnostic: { fees: 'Test price (₹)', extra: [T_('Report time', 'e.g. same day'), T_('Sample type'), T_('Fasting needed?')] },
  restaurant: { fees: 'Price (₹)' }, 'car-rental': { fees: 'Rate (₹)', extra: [T_('Seats'), T_('Fuel type'), T_('Rate per km / per day')] },
  ecommerce: { noStock: false }, wholesale: { noStock: false }, manufacturing: { noStock: false }, agriculture: { noStock: false, extra: [T_('Brand'), T_('Unit', 'e.g. kg, bag'), T_('Season')] },
  'import-export': { noStock: false }, furniture: { noStock: false }, electronics: { noStock: false }, 'mobile-shop': { noStock: false }, jewellery: { noStock: false },
};
const itemSpec = i => {
  if (i.general) return null;
  const base = ITEM[i.group] || ITEM['Local Services'], o = ITEM_OVERRIDE[i.key] || {};
  return { code: o.code || base.code, fees: o.fees || base.fees, statusLabel: o.statusLabel || base.statusLabel, statuses: o.statuses || base.statuses,
    noStock: o.noStock !== undefined ? o.noStock : base.noStock,
    extra: (o.extra || base.extra).slice(0, 6).map((x, n) => ({ key: 'f' + (n + 1), ...x })) };
};
const payInfo = i => (i.general ? PAY_GENERAL : { ...(PAY[i.group] || PAY['Local Services']), ...(PAY_OVERRIDE[i.key] || {}) });
const quoteInfo = i => (i.general ? Q('Quotation') : QUOTE[i.key] || GROUP_QUOTE[i.group] || Q('Quotation'));

// ---------- Enquiry form (link wala form + "Add" wala form dono yahi sawal use karte hain) ----------
// Ek sawal: { id, type, label, help, required, options, map }.  map = lead ke kis column me jawab jaye.
// Jin sawalo ka column nahi hai unhe ex1..ex12 (custom columns) me save karte hain, taaki Add form me bhi dikhe aur edit ho sake.
// product ka sawal (map 'product') ke options Products / Courses page se aate hain.
const sec = (id, label, help) => ({ id: 's_' + id, type: 'section', label, help: help || '', required: false, options: [], map: '' });
const qn = (map, type, label, x = {}) => ({ id: 'f_' + map, type, label, help: '', required: false, options: [], map, ...x });
const HOW = ['Google search', 'Instagram', 'Facebook', 'YouTube', 'WhatsApp', 'Friend / relative', 'Walk-in', 'Banner / poster', 'Newspaper / pamphlet', 'Other'];
const years = () => { const y = new Date().getFullYear(); return Array.from({ length: 19 }, (_, n) => String(y + 3 - n)); };

// IT Training Institute: aapka bataya hua Enquiry Form (12 sawal)
const itSpec = () => [
  sec('personal', 'Personal details', 'We will use these details to contact you.'),
  qn('business', 'text', 'Full name', { required: true, help: 'Example: Rahul Sharma' }),
  qn('phone', 'phone', 'Mobile number', { required: true, help: 'We will call or WhatsApp you on this number.' }),
  qn('email', 'email', 'Email'),
  qn('ex1', 'select', 'Gender', { options: ['Male', 'Female', 'Other'] }),
  qn('address', 'textarea', 'Address'),
  sec('education', 'Education details'),
  qn('ex2', 'select', 'Qualification', { options: ['10th', '12th', 'Diploma', 'Graduate', 'Post graduate', 'Other'] }),
  qn('ex3', 'text', 'College / school', { help: 'Name of your college or school' }),
  qn('ex4', 'select', 'Passing year', { options: years() }),
  qn('ex5', 'select', 'Current status', { options: ['Student', 'Working professional', 'Job seeker', 'Other'] }),
  sec('course', 'Course details'),
  qn('product', 'select', 'Interested course', { required: true }),
  qn('ex6', 'date', 'Expected joining date'),
  qn('lead_source', 'select', 'How did you know about us?', { options: HOW }),
];
const SPEC = { 'it-training': itSpec };

const enquiryFields = i => {
  if (i.general) return null;
  if (SPEC[i.key]) return SPEC[i.key]();
  let ex = 0;
  const out = [
    sec('you', 'Your details', 'We will use these details to contact you.'),
    qn('business', 'text', i.who, { required: true }),
    ...(i.contact ? [qn('contact', 'text', i.contact)] : []),
    qn('phone', 'phone', 'Phone number', { required: true, help: 'We will call or WhatsApp you on this number. Example: 98765 43210' }),
    qn('city', 'text', 'City', { help: 'Example: Nashik' }),
    qn('email', 'email', 'Email', { help: 'Optional' }),
    qn('product', 'select', i.item[0], { required: true }),
  ];
  if (i.extras.length) out.push(sec('more', 'A few more details'));
  i.extras.forEach((e, n) => {
    if (e.type === 'file') { out.push({ id: 'x' + n, type: 'file', label: e.label, help: '', required: false, options: [], map: '' }); return; }
    let map = e.map || '';
    if (!map && ex < 12) map = 'ex' + (++ex);
    out.push(map ? qn(map, e.type, e.label, { options: e.options || [] }) : { id: 'x' + n, type: e.type, label: e.label, help: '', required: false, options: e.options || [], map: '' });
  });
  return out;
};

const ALL = [GENERAL, ...list];
const byKey = Object.fromEntries(ALL.map(i => [i.key, i]));

// Wo business jiski key mile; nahi mile to General (purana CRM)
const get = key => byKey[key] || GENERAL;
const exists = key => !!byKey[key];

// Registration page ko bhejne wali list
const publicList = () => list.map(i => ({ key: i.key, group: i.group, emoji: i.emoji, name: i.name, lead: i.lead[0], item: i.item[0] }));

// Logged-in CRM ke liye: terms + form ke sawal (frontend inhe screens aur form me lagata hai)
const crmInfo = key => {
  const i = get(key);
  return {
    industry: i.key, label: i.name, emoji: i.emoji, general: !!i.general,
    terms: { lead: i.lead[0], leads: i.lead[1], item: i.item[0], items: i.item[1], who: i.who, contact: i.contact, quote: quoteInfo(i)[0], quotes: quoteInfo(i)[1] },
    pay: payInfo(i),            // Payments page ke naam + payment plan
    itemSpec: itemSpec(i),      // Course / Treatment ... ke extra fields (null = purana Products page)
    enquiry: enquiryFields(i),  // Enquiry form + Add form ke sawal (null = purana 7 sawal wala form)
    form: {
      title: i.general ? 'Business enquiry form' : `${i.lead[0]} enquiry form`,
      intro: i.general ? 'Please share a few details about your business and what you need. Our team will contact you shortly.'
        : `Please fill in your details and tell us what you are looking for. Our team will contact you shortly.`,
      thanks: 'Thank you! We have received your details and our team will contact you shortly.',
      extras: i.extras,
    },
  };
};

// Naye CRM me Products page ke liye pehle se bhare items
const seedItems = key => get(key).items.map(name => ({ name, category: get(key).item[1], status: 'Active' }));

module.exports = { GENERAL, get, exists, publicList, crmInfo, seedItems, count: list.length };
