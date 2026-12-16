// s=short text, t=long text, l=very long text (photos), n=decimal number, i=whole number, d=date, dt=date + time
// Naya column yahan add karo, server restart par table me khud add ho jayega.
module.exports = {
  products: { name: 's', price: 'n', description: 't', category: 's', sku: 's', stock: 'i', status: 's', f1: 's', f2: 's', f3: 's', f4: 's', f5: 's', f6: 's' }, // f1..f6 = business ke hisaab se extra fields (Course: duration, mode, technology, trainer ...)
  customers: { business: 's', contact: 's', phone: 's', city: 's', product: 's', stage: 's', temperature: 's',
               value: 'n', due: 'n', followup_date: 'd', followup_type: 's', followup_subject: 's', followup_done_at: 'd', renewal_date: 'd',
               lead_source: 's', referred_by: 's', assigned_to: 's', assigned_id: 'i', notes: 't',
               email: 's', whatsapp: 's', designation: 's', state: 's', address: 't', gst_no: 's', website: 's', business_type: 's',
               requirement: 't', budget: 's', timeline: 's', best_time: 's', form_link_id: 'i', form_answers: 'l',
               ex1: 't', ex2: 't', ex3: 't', ex4: 't', ex5: 't', ex6: 't', ex7: 't', ex8: 't', ex9: 't', ex10: 't', ex11: 't', ex12: 't' }, // ex1..ex12 = business ke hisaab se extra enquiry sawal (Gender, Qualification, College ...)
  quotations: { no: 's', qdate: 'd', valid_till: 'd', client: 's', customer_id: 'i', contact: 's', client_phone: 's', client_address: 't', client_gst: 's',
                items: 't', items_json: 'l', subtotal: 'n', discount_pct: 'n', gst_on: 'i', gst_rate: 'n', gst_amount: 'n', total: 'n',
                status: 's', notes: 't', terms: 't' },
  payments: { client: 's', phone: 's', for_what: 's', total: 'n', paid: 'n', next_due: 'd', next_amount: 'n', status: 's',
              auto_reminder: 's', remind_before: 'i', repeat_days: 'i', last_reminded: 'd', method: 's', plan: 's', installments: 'i' },
  payment_history: { payment_id: 'n', receipt_no: 's', client: 's', phone: 's', for_what: 's', method: 's', reference: 's', amount: 'n', paid_on: 'd' },
  employees: { name: 's', role: 's', phone: 's', email: 's', joined: 'd', address: 't', referred_by: 's', photo: 'l',
               aadhaar: 's', aadhaar_photo: 'l', passbook_photo: 'l', address_proof: 'l', resume: 'l', offer_letter: 'l', degree: 'l', other_doc: 'l', other_doc_name: 's', bank: 's', bank_holder: 's', bank_name: 's', bank_account: 's', ifsc: 's', branch: 's', upi: 's', notes: 't',
               status: 's', username: 's', password_hash: 's', login_enabled: 'i', last_login: 'dt', department: 's', signature: 'l',
               is_mentor: 'i', lead_id: 'i' }, // is_mentor = 1: Team leader (Mentor). lead_id = is employee ka mentor (employee id)
  tasks: { title: 's', description: 't', employee: 's', employee_id: 'i', priority: 's', deadline: 'd', deadline_time: 's', related: 's',
           status: 's', remark: 't', completed_at: 'dt' },
  // Chat: task_id khali = employee aur admin ki seedhi baat-cheet, task_id bhara = us task ki chat
  messages: { task_id: 'i', employee_id: 'i', sender: 's', sender_name: 's', body: 't', read_admin: 'i', read_employee: 'i',
               attach: 'l', attach_type: 's', attach_name: 's' }, // attach = photo / audio / document (data URL)
  // Admin ke liye alerts (task complete, naya message, ...)
  notifications: { kind: 's', title: 's', body: 't', link: 's', employee_id: 'i', is_read: 'i' },
  // Live alerts (task / message / missed call) jo admin ya employee ko sound ke saath dikhte hain. to_role='admin' = sab admins
  alerts: { to_role: 's', to_id: 'i', kind: 's', title: 's', body: 't', link: 's' },
  // Voice calls (admin <-> employee). offer / answer = WebRTC description, ping = call zinda hai ya nahi
  calls: { employee_id: 'i', caller_role: 's', caller_name: 's', callee_name: 's', status: 's', offer: 'l', answer: 'l',
           answered_at: 'dt', ended_at: 'dt', ping: 'dt', end_reason: 's', peer_id: 'i' }, // peer_id bhara = employee se employee call (employee_id = call karne wala, peer_id = jise call gayi)
  // Phone / browser jo push notification ke liye register hue (app band ho tab bhi notification). app = admin ya department ka slug, khali = normal website
  push_subs: { user_role: 's', user_id: 'i', app: 's', endpoint: 't', p256dh: 't', auth: 's' },
  campaigns: { name: 's', channel: 's', spend: 'n', leads: 'n', start_date: 'd' },
  attendance: { employee_id: 'i', employee: 's', att_date: 'd', check_in: 'dt', check_out: 'dt', note: 's' },
  salary_slips: { employee_id: 'i', employee: 's', designation: 's', slip_month: 's', working_days: 'n', days_present: 'n', basic: 'n', hra: 'n',
                  allowances: 'n', bonus: 'n', deductions: 'n', net: 'n', paid_on: 'd', notes: 't', hr_name: 's' },
  // Offer letters: HR / admin banate hain, PDF me company stamp + HR signature aata hai
  offer_letters: { candidate: 's', email: 's', phone: 's', address: 't', designation: 's', department: 's', joining_date: 'd', issue_date: 'd',
                   duration: 't', responsibilities: 't', exposure_title: 's', technologies: 't', salary: 'n', salary_type: 's', increment: 't', terms: 't',
                   signatory: 's', signatory_title: 's', hr_name: 's', status: 's' },
  announcements: { title: 's', message: 't', posted_on: 'd' },
  // Lead form links (client ko bhejne wala random link) aur us form se aaye documents
  lead_forms: { token: 's', label: 's', contact: 's', phone: 's', note: 't', assigned_to: 's', assigned_id: 'i', status: 's', expires_on: 'd', submitted_at: 'dt', customer_id: 'i', created_by: 's', title: 's', intro: 't', fields: 'l', thanks: 't', responses: 'i', max_responses: 'i' },
  // Company ki apni branding: quotation / salary slip / offer letter ke PDF me naam, logo, stamp, signature aur template yahin se aata hai (sirf 1 row)
  company_profile: { name: 's', tagline: 's', phone: 's', email: 's', website: 's', address: 't', gst_no: 's', logo: 'l', stamp: 'l', signature: 'l',
                     signatory_name: 's', signatory_title: 's', template: 's', color: 's', dark: 's', footer_note: 's', qr_logo: 'l', qr_off: 'i' },
  lead_docs: { customer_id: 'i', link_id: 'i', doc_type: 's', file_name: 's', file_type: 's', file_size: 'i', data: 'l' },
  // ---------- Team chat (WhatsApp jaisa): employee <-> employee, groups, mentor team group ----------
  // member = 'employee:5' ya 'admin:1'. kind = dm / group. dm_key = dono members ka sorted pair (dm) ya 'team:<mentor id>' (mentor ka team group)
  tc_rooms: { kind: 's', name: 's', description: 't', dm_key: 's', created_by: 's', team_of: 'i', only_admins: 'i', last_msg_id: 'i', last_msg_at: 'dt' },
  tc_members: { room_id: 'i', member: 's', member_name: 's', is_admin: 'i', last_read_id: 'i', muted: 'i' },
  tc_msgs: { room_id: 'i', sender: 's', sender_name: 's', kind: 's', body: 't', attach: 'l', attach_type: 's', attach_name: 's', reply_to: 'i', deleted: 'i', edited: 'i', reacts: 't', upd: 'dt' },
  tc_presence: { member: 's', seen_at: 'dt', typing_room: 'i', typing_at: 'dt', open_room: 'i', open_at: 'dt' },
};