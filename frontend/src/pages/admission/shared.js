import { LOGO } from '../../brand';
import FilePick from '../../components/FilePick';
import './admission.css';

// [key, label, type, required]
export const SECTIONS = [
  ['Personal information', [['fullName', 'Full name', 'text', 1], ['phone', 'Contact number', 'tel', 1], ['dob', 'Date of birth', 'date', 1], ['birthPlace', 'Place of birth'], ['email', 'Email', 'email'], ['nationality', 'Nationality'], ['gender', 'Gender', ['Male', 'Female'], 1], ['parentPhone', 'Parent’s number', 'tel'], ['marital', 'Marital status', ['Single', 'Married']], ['aadhaar', 'Aadhaar number'], ['country', 'Country'], ['startTime', 'Start time', 'time']]],
  ['Address', [['permanentAddress', 'Permanent address', 'text', 1], ['address', 'Correspondence address']]],
  ['Academic details', [['college', 'College name'], ['grade', 'Grade / percentage'], ['stream', 'Stream'], ['university', 'University']]],
  ['Course details', [['course', 'Select course', 'course', 1], ['batch', 'Batch timing']]],
  ['Guardian details', [['father', 'Father’s name'], ['mother', 'Mother’s name'], ['fatherJob', 'Father’s occupation'], ['motherJob', 'Mother’s occupation']]],
];

export const INTRO = 'Welcome to AmpleMind. These Terms and Conditions govern your use of our services, courses, website, and other offerings provided by us. By accessing or using our Services, you agree to comply with and be bound by these Terms.';
export const TERMS = [
  ['Eligibility', 'You must be at least 18 years old (or as per local law) to enroll in any course. If under 18, parental or guardian consent may be required.'],
  ['Registration and Enrollment', 'All students must provide accurate information during registration.', 'Admission is confirmed only after full payment or initial registration fee.', 'Institute reserves the right to accept or reject applications.'],
  ['Payments and Refund Policy', 'Course fees must be paid in full or as per installment plan before classes begin.', 'All payments are non-refundable, except if the course is cancelled by the institute.', 'Special refund cases will be handled at management’s discretion.', 'We can cancel your admission if you do not attend classes regularly, and fees will not be refunded.'],
  ['Course Access and Attendance', 'Students are expected to maintain minimum 80% attendance.', 'Syllabus topics will not be repeated if you are not present in class. Recorded sessions or missed class materials may be provided (if applicable).', 'Institute is not liable for any missed classes due to student absence.'],
  ['Code of Conduct', 'Respectful behavior towards trainers, staff, and fellow students is mandatory.', 'Any form of harassment, cheating, or disruptive behavior may lead to termination of enrollment without refund.', 'Plagiarism or misuse of course material is strictly prohibited.'],
  ['Intellectual Property', 'All course materials (videos, PDFs, slides, source code) are the intellectual property of Amplemind.', 'You may not distribute, reproduce, or sell the materials without written permission.'],
  ['Certification', 'Successful completion of course.', 'Minimum attendance and assignment completion.'],
  ['Changes to Courses', 'The institute may update course content, timing, trainers, or fees with prior notice.', 'We reserve the right to discontinue or merge courses, syllabus or batches depending on enrollment or industry needs.'],
  ['Limitation of Liability', 'Amplemind is not responsible for any job placement guarantee.', 'We do not accept responsibility for any indirect or consequential loss due to use of training material.'],
  ['Privacy Policy', 'We respect your privacy. Personal data will be handled according to our Privacy Policy. Your information will not be shared with third parties without consent.'],
  ['Dispute Resolution', 'Any disputes will be resolved under the jurisdiction of Nagpur, Maharashtra, and Indian laws will apply.'],
];

// Quotation wala header. Amplemind ke account me hamesha company ki ye hi details; baaki clients me unki Settings wali.
const AMPLE = { name: 'Amplemind Technologies Pvt Ltd', tagline: 'Technologies.Pvt.Ltd', lines: ['contact@amplemindtechnologies.com', 'amplemindtechnologies.com'] };
export function Head({ c }) {
  const own = /ample\s*mind/i.test(c.name);
  const logo = own ? LOGO : c.logo;
  const [first, ...rest] = c.name.toUpperCase().split(/\s+/);
  const h = own ? AMPLE : { name: c.name, tagline: c.tagline, lines: [c.email, c.website, c.phone, c.address].filter(Boolean) };
  return (
    <header className="adm-head">
      <div className="adm-brand"><span>{logo ? <img src={logo} alt="" /> : c.name.charAt(0)}</span><div><b>{own ? <>AMPLE<i>MIND</i></> : <>{first} <i>{rest.join(' ')}</i></>}</b>{h.tagline && <small>{h.tagline}</small>}</div></div>
      <address><strong>{h.name}</strong>{h.lines.map(l => <div key={l}>{l}</div>)}</address>
    </header>);
}
// Documents upload (sab optional). values: { slot: dataUrl | '' }  existing: pehle se saved docs (admin edit me)
export function DocFields({ slots = [], values, onChange, existing = [], onOpen }) {
  return (
    <section><h2>Documents</h2>
      <p className="adm-hint">Upload clear photos or PDF / Word files (max 3 MB each). All documents are optional.</p>
      <div className="adm-docs-grid">
        {slots.map(([k, label]) => {
          const ex = existing.find(x => x.slot === k), v = values[k];
          const saved = ex && v === undefined;
          return (
            <div className="adm-doc" key={k}>
              <b>{label}</b>
              {saved ? (
                <div className="adm-saved"><span>✓ Uploaded</span>
                  <button type="button" className="btn sm" onClick={() => onOpen(ex)}>View</button>
                  <button type="button" className="btn sm" onClick={() => onChange(k, '')}>Remove</button>
                  <span className="adm-rep"><FilePick label="Replace" onChange={u => onChange(k, u)} /></span></div>
              ) : <FilePick id={'adm_' + k} value={v || ''} label="Choose file" onChange={u => onChange(k, u)} />}
              {ex && v === '' && <small className="adm-warn">This document will be removed when you save.</small>}
            </div>);
        })}
      </div>
    </section>);
}
export const Terms = () => <><p>{INTRO}</p><ol>{TERMS.map(([h, ...l]) => <li key={h}><b>{h}</b><ul>{l.map(x => <li key={x}>{x}</li>)}</ul></li>)}</ol></>;
