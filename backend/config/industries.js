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
    terms: { lead: i.lead[0], leads: i.lead[1], item: i.item[0], items: i.item[1], who: i.who, contact: i.contact },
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
