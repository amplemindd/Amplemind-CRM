import { capOf } from './config';

// Offer letter ka standard text, department ke hisaab se alag-alag.
// Form me department chunte hi ye text apne aap bhar jata hai, phir form me jaisa chaho edit kar sakte ho.
// Har line PDF me ek bullet banti hai. Naya department / badlav ho to yahin text badlo.

const DURATION = "Your initial employment period will be subject to the company's policies and terms of employment. During the initial period, your performance, communication, discipline, teamwork, problem-solving ability, and overall contribution will be evaluated.";
const lines = a => a.join('\n');

const COMMON_TERMS = [
  'You are expected to maintain punctuality, discipline, professional conduct, and a collaborative working environment.',
  'All company, client, project, employee, and business information must be kept confidential.',
  "You are required to follow the company's rules, policies, and procedures.",
  'Your employment will be subject to satisfactory performance and organizational requirements.',
  'Any changes in salary, designation, responsibilities, or employment terms will be communicated by management as applicable.',
];
const COMMON_INCR = [
  'Salary increments, if any, will be reviewed by management based on performance, attendance, and company requirements.',
  'Any additional incentive or performance-linked benefit, if applicable, will be communicated by management separately.',
];

export const OFFER_TEMPLATES = {
  Developer: {
    duration: "Your initial employment period will be subject to the company's policies and terms of employment. During the initial period, your technical performance, communication, discipline, teamwork, problem-solving ability, and overall contribution will be evaluated.",
    responsibilities: lines([
      'Develop, maintain, test, and enhance web and application solutions assigned by the development team.',
      'Work across frontend, backend, database, API, and deployment layers as required by project needs.',
      'Develop responsive and user-friendly web interfaces using React.js and Next.js.',
      'Contribute to cross-platform mobile application development using React Native.',
      'Develop and integrate REST APIs and backend services using Java, Spring Boot, Python, Fast API, or other project-specific frameworks.',
      'Work with SQL, PostgreSQL, MongoDB, and related databases for application development and data management.',
      'Assist with authentication, authorization, API security, and database connectivity.',
      'Use AWS services and cloud deployment practices as required for hosting, storage, and monitoring.',
      'Participate in debugging, testing, code review, deployment, and maintenance of live projects.',
      'Build and maintain admin panels, dashboards, business modules, and application workflows as assigned.',
      'Maintain clean, readable, documented, secure, and maintainable code following company standards.',
      'Use tools such as VS Code, Eclipse, Git, and GitHub as required.',
      'Prepare technical documentation and provide regular updates on assigned tasks and progress.',
    ]),
    exposure_title: 'Technology & Project Exposure',
    technologies: lines(['Frontend: React.js, Next.js, HTML5, CSS, Bootstrap', 'Mobile: React Native', 'Backend: Java, Spring Boot, Python, Fast API, JDBC, JSP, Servlets',
      'Database: SQL, PostgreSQL, MongoDB', 'Cloud: AWS', 'Tools: VS Code, Eclipse, Git, GitHub',
      'You may be assigned to web applications, mobile applications, REST APIs, database systems, admin panels, and cloud projects based on organizational requirements.']),
    increment: lines(['Salary Increment: An increment of Rs. 2,000/- after every 2 months, based on performance, until the salary reaches a maximum of Rs. 16,000/- per month.',
      'Any additional incentive or performance-linked benefit, if applicable, will be communicated by management separately.']),
    terms: lines(COMMON_TERMS),
  },
  Trainer: {
    duration: DURATION,
    responsibilities: lines([
      'Deliver classroom and online training sessions as per the approved course curriculum and batch schedule.',
      'Prepare lesson plans, practical assignments, notes, and learning material for every batch.',
      'Explain concepts clearly with live examples, practicals, and real project scenarios.',
      'Conduct regular tests, assignments, and assessments, and track every student\'s progress.',
      'Clear student doubts, guide mini-projects, and support students during their final projects.',
      'Maintain student attendance, batch records, and progress reports.',
      'Support students with interview preparation, communication skills, and career guidance.',
      'Keep course content updated with current industry tools and practices.',
      'Coordinate with the management and counselling team for admissions, batch planning, and feedback.',
      'Maintain a professional, disciplined, and encouraging learning environment.',
    ]),
    exposure_title: 'Training Areas & Exposure',
    technologies: lines(['Courses: Web Development, Programming Fundamentals, Java, Python, SQL / Databases',
      'Mode: Classroom batches, online batches, and weekend / crash-course batches',
      'Tools: PPT, whiteboard, VS Code, Google Meet / Zoom, Git and GitHub',
      'Skills: Soft skills, communication, and interview preparation sessions',
      'You may be assigned to different batches and courses based on organizational requirements.']),
    increment: lines(COMMON_INCR),
    terms: lines([...COMMON_TERMS.slice(0, 1), 'All company, student, course, and business information must be kept confidential.', ...COMMON_TERMS.slice(2)]),
  },
  'Sales Team': {
    duration: DURATION,
    responsibilities: lines([
      'Generate new leads through calls, WhatsApp, email, social media, references, and field / online meetings.',
      'Understand customer requirements and present the company\'s services and products clearly.',
      'Follow up regularly with leads and customers to move them through the sales pipeline.',
      'Prepare and share quotations, negotiate pricing, and close deals.',
      'Update every lead, follow-up, and deal in the company CRM on the same day.',
      'Achieve the monthly lead, conversion, and revenue targets set by management.',
      'Coordinate with the delivery team for smooth onboarding of new customers.',
      'Follow up on pending payments and renewals as assigned.',
      'Handle customer queries professionally and maintain long-term client relationships.',
      'Share daily and weekly sales reports with management.',
    ]),
    exposure_title: 'Sales Areas & Tools',
    technologies: lines(['Lead sources: Calls, WhatsApp, email, social media, references, and online enquiries',
      'Offerings: Website development, mobile apps, digital marketing, and training programs',
      'Tools: Amplemind CRM, quotations, Excel / Google Sheets, and WhatsApp Business',
      'Targets: Monthly lead and conversion targets as communicated by management']),
    increment: lines(['Performance-based incentive on achieved sales targets will be communicated by management separately.', ...COMMON_INCR]),
    terms: lines([...COMMON_TERMS.slice(0, 1), 'All company, customer, pricing, and business information must be kept confidential.', ...COMMON_TERMS.slice(2)]),
  },
  'Digital Marketing': {
    duration: DURATION,
    responsibilities: lines([
      'Plan, create, and run digital marketing campaigns on Google, Facebook, Instagram, LinkedIn, and YouTube.',
      'Manage and optimize paid ad campaigns, budgets, and audiences to improve leads and reduce cost per lead.',
      'Carry out on-page and off-page SEO, keyword research, and website improvements.',
      'Prepare the monthly content calendar and publish posts, reels, and stories on social media.',
      'Coordinate with design and content team members for creatives, videos, and copy.',
      'Generate quality leads and pass them to the sales team on time.',
      'Run email and WhatsApp marketing campaigns as required.',
      'Track performance using analytics tools and prepare weekly and monthly reports.',
      'Research competitors and market trends and suggest improvements.',
      'Maintain the brand image and tone of voice on all platforms.',
    ]),
    exposure_title: 'Platforms & Tools Exposure',
    technologies: lines(['Platforms: Google Ads, Meta Ads Manager, LinkedIn, YouTube, Instagram, Facebook',
      'SEO & analytics: Google Search Console, Google Analytics, keyword research tools',
      'Content & design: Canva, CapCut, and basic video / reel editing',
      'Tools: Meta Business Suite, WhatsApp Business, Excel / Google Sheets',
      'You may be assigned to campaigns for company and client projects based on organizational requirements.']),
    increment: lines(COMMON_INCR),
    terms: lines(COMMON_TERMS),
  },
  HR: {
    duration: DURATION,
    responsibilities: lines([
      'Manage recruitment: job posts, candidate screening, interviews, and offer letters.',
      'Handle onboarding of new employees and collect and verify their documents.',
      'Maintain employee records, attendance, leave, and salary slips accurately.',
      'Support payroll preparation and coordinate with the accounts / management team.',
      'Implement company policies and answer employee queries professionally.',
      'Plan employee engagement, training, and performance review activities.',
      'Maintain a positive, disciplined, and respectful workplace.',
      'Share regular HR reports and updates with management.',
    ]),
    exposure_title: 'Tools & Exposure',
    technologies: lines(['Tools: Amplemind CRM, Excel / Google Sheets, job portals, and email',
      'Areas: Recruitment, onboarding, attendance, payroll support, and employee records']),
    increment: lines(COMMON_INCR),
    terms: lines([...COMMON_TERMS.slice(0, 1), 'All company, employee, and business information must be kept strictly confidential.', ...COMMON_TERMS.slice(2)]),
  },
};

// Department chunne par form ke text fields bhar do
// Naye business ki department ka apna standard text nahi hai to usi power (cap) wali purani department ka text lagta hai
const BY_CAP = { hr: 'HR', sales: 'Sales Team', marketing: 'Digital Marketing' };
export const fillOffer = dept => {
  const t = OFFER_TEMPLATES[dept] || OFFER_TEMPLATES[BY_CAP[capOf(dept)]];
  return t ? { duration: t.duration, responsibilities: t.responsibilities, exposure_title: t.exposure_title, technologies: t.technologies, increment: t.increment, terms: t.terms } : {};
};