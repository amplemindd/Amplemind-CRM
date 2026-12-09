import { useMemo } from 'react';
import ListPage from '../../components/ListPage';
import { useAuth } from '../../components/AuthContext';
import { stageInfo } from '../../industry';
import { F, wa } from '../../utils';
import { COMPANY } from '../../config';

// Employee ko sirf wahi leads dikhti hain jo admin ne use assign ki hain (ya jo usne khud add ki)
// Stages is business ke hisaab se aate hain (School = Enquiry > Counselling ..., Hospital = Appointment Booked ...)
const makeConfig = st => ({
  noun: 'lead', primary: 'business', secondary: r => [r.contact, r.phone].filter(Boolean).join(', '), badges: ['stage', 'temperature'],
  filter: { field: 'stage', opts: st.all }, required: ['business'], noDelete: true,
  title: 'My leads', desc: 'Your leads and customers. Update the stage and follow-up date after every call.',
  fields: [F('business', 'Business'), F('contact', 'Contact person'), F('phone', 'Phone'), F('city', 'City'),
    F('product', 'Product', 'ref', { src: 'my/products' }), F('stage', 'Stage', 'select', { opts: st.all, def: () => st.first }),
    F('temperature', 'Temperature', 'select', { opts: ['Hot', 'Warm', 'Cold'] }), F('value', 'Value ₹', 'money'),
    F('followup_date', 'Follow-up date', 'date'), F('renewal_date', 'Renewal date', 'date'), F('notes', 'Notes', 'textarea')],
  cols: ['business', 'product', 'stage', 'temperature', 'value', 'followup_date'],
  actions: r => [['WhatsApp', () => wa(r.phone, `Hi ${r.contact || ''}, this is ${COMPANY}. `)]],
});

export default function MyLeads() {
  const { crm } = useAuth();
  const cfg = useMemo(() => makeConfig(stageInfo(crm)), [crm]);
  return <ListPage resource="my/customers" cfg={cfg} />;
}
