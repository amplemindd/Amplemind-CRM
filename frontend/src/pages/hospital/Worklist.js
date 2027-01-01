import { useState } from 'react';
import { Link } from 'react-router-dom';
import { csvDownload } from '../../utils';
import PageHead from '../../components/PageHead';
import Icon from '../../components/Icon';

const money = (n) => '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const due = (r) => Math.max(0, (+r.Amount || 0) - (+r.Discount || 0) - (+r.Paid || 0));
const low = (r) => r.Quantity !== '' && r['Reorder level'] !== '' && +r.Quantity <= +r['Reorder level'];
const expired = (r, d) => r.Expiry && r.Expiry <= d;
const number = (rows, k) => rows.reduce((a, r) => a + (+r[k] || 0), 0);
const names = {
  requests: ['Log request', 'Patient', 'Date|Time|Doctor|Department', 'Doctor', 'Review request'],
  feedback: ['New case', 'Subject', 'Patient|Date|Details|Response', null, 'Respond'],
  fees: ['New rate', 'Name', 'Service|Price', 'Service', 'Update rate'],
  closing: ['Close shift', 'Cashier', 'Date|Opening|Cash collected|Refunds|Counted cash', null, 'Reconcile'],
  settlements: ['New settlement', 'Doctor', 'From|To|Amount|Reference', 'Doctor', 'Settle'],
  returns: ['Request return', 'Name', 'Batch|Quantity|Type|Reason', 'Type', 'Review return'],
  leave: ['Request leave', 'Staff', 'From|To|Reason', null, 'Review leave'],
  roster: ['Assign shift', 'Staff', 'Date|Ward|Shift|From|To', 'Shift', 'Change shift'],
  enquiries: ['New enquiry', 'Name', 'Phone|Follow-up date|Assigned to|Source', 'Source', 'Follow up'],
  assets: ['Book service', 'Equipment', 'Serial no|Department|Next service|Supplier', 'Department', 'Service log'],
  branches: ['Add branch', 'Name', 'Location|Contact|Manager', null, 'Branch profile'],
  history: ['Register patient', 'Patient', 'Allergies|Medical history|Blood group', 'Gender', 'Timeline'],
  discharge: [
    'Admit patient',
    'Patient',
    'Discharge date|Discharge summary|Ward / room / bed|Doctor',
    'Doctor',
    'Edit summary',
  ],
  opdreg: ['Issue token', 'Token', 'Patient|Doctor|Department|Type|Amount', 'Department', 'Registration'],
  certificates: ['Issue certificate', 'Patient', 'Date|Type|Doctor|Details', 'Type', 'Certificate'],
  medmaster: ['Add medicine', 'Name', 'Type|Strength|Dosage|Timing|Days', 'Category', 'Edit medicine'],
  templates: ['New template', 'Name', 'Medicines|Instructions', null, 'Edit template'],
  plans: ['Create plan', 'Patient', 'Date|Plan|Goal', null, 'Review plan'],
  notes: ['Write note', 'Patient', 'Date|Notes', null, 'Clinical note'],
  followups: ['Plan follow-up', 'Patient', 'Date|Reason|Notes', null, 'Follow-up details'],
  schedule: ['Add time slot', 'Day', 'From|To', 'Day', 'Change hours'],
  patients: ['Register patient', 'Patient', 'Phone|Age|Gender|Blood group', 'Blood group', 'Profile'],
  appointments: ['Book appointment', 'Time|Token', 'Patient|Doctor|Department|Type', 'Doctor', 'Reschedule'],
  opd: ['Start visit', 'Patient', 'Date|Doctor|Follow-up date|Diagnosis', 'Doctor', 'Consultation'],
  admissions: [
    'Admit patient',
    'Ward / room / bed',
    'Patient|Admit date|Doctor|Discharge date',
    'Doctor',
    'Stay details',
  ],
  beds: ['Add bed', 'Bed no', 'Category|Patient name|Charge per day', 'Category', 'Manage bed'],
  medicines: ['Add batch', 'Name', 'Batch|Expiry|Quantity|Reorder level|Price', 'Category', 'Adjust stock'],
  lab: ['Request test', 'Test name', 'Patient|Sample ID|Doctor|Critical', 'Test name', 'Test details'],
  radiology: ['Request scan', 'Scan', 'Patient|Date|Radiologist|Doctor', 'Scan', 'Scan details'],
  ot: ['Book theatre', 'Time|Surgery', 'Patient|Surgeon|Anaesthetist', 'Surgeon', 'Surgery notes'],
  emergency: ['Register arrival', 'Triage', 'Patient|Time|Doctor|Vitals', 'Triage', 'Treatment'],
  blood: ['Log entry', 'Blood group', 'Entry|Units|Donor / patient|Expiry', 'Entry', 'Unit details'],
  ambulance: ['Request trip', 'Vehicle no', 'Driver|Pickup|Drop|Fuel cost', 'Driver', 'Trip details'],
  inventory: ['Add item', 'Name', 'Type|Quantity|Reorder level|Supplier|Expiry', 'Type', 'Update count'],
  bills: ['Create bill', 'Patient', 'Date|Amount|Paid|Balance|Mode', 'Mode', 'Review bill'],
  accounts: ['Record entry', 'Type', 'Date|Details|Amount', 'Type', 'Edit entry'],
  insurance: ['Register claim', 'Company', 'Patient|Policy no|Claim amount|Approved amount', 'Company', 'Review claim'],
  prescriptions: ['New prescription', 'Patient', 'Doctor|Date|Medicines and dosage', 'Doctor', 'Prescription'],
  purchases: ['New order', 'Supplier', 'Invoice no|Date|Amount', 'Supplier', 'Order details'],
  tests: ['Add test', 'Name', 'Category|Price|Normal range', 'Category', 'Edit test'],
  nursing: ['Log nursing care', 'Patient', 'Time|Type|Nurse|Details', 'Type', 'Care notes'],
  vitals: ['Record vitals', 'Patient', 'Time|BP|Pulse|Temperature|SpO2', 'Date', 'Observations'],
  handover: ['New handover', 'Shift', 'Date|From nurse|To nurse|Notes', 'Shift', 'Shift notes'],
  support: ['Assign assistance', 'Room / bed', 'Patient|Type|Assigned to', 'Type', 'Assignment'],
  housekeeping: ['Schedule task', 'Room / area', 'Task|Assigned to|Date', 'Task', 'Task details'],
  service: ['Open request', 'Request', 'Priority|Room / area|Type|Assigned to', 'Priority', 'Service details'],
};
const next = {
  support: { Pending: 'Finish assistance' },
  housekeeping: { Pending: 'Finish task' },
  nursing: { Pending: 'Record completion' },
  followups: { Pending: 'Close follow-up' },
  plans: { Active: 'Complete plan' },
  opdreg: { Waiting: 'Complete registration' },
  appointments: { Booked: 'Check in', 'Checked in': 'Mark consulted', Consulted: 'Check out' },
  admissions: { Admitted: 'Plan discharge', 'Discharge planned': 'Discharge' },
  lab: {
    Requested: 'Collect sample',
    'Sample collected': 'Start processing',
    Processing: 'Complete test',
    Completed: 'Review result',
  },
  radiology: { Requested: 'Schedule scan', Scheduled: 'Write report', Reported: 'Review report' },
  ambulance: { Requested: 'Dispatch', 'On trip': 'Finish trip' },
  purchases: { Ordered: 'Receive order' },
  service: { Open: 'Start work', 'In progress': 'Resolve' },
  opd: { Waiting: 'Complete visit' },
  ot: { Booked: 'Complete surgery' },
  insurance: { Registered: 'Pre-authorise', 'Pre-authorised': 'Assess claim', Approved: 'Settle claim' },
  beds: { Available: 'Assign bed', Reserved: 'Check in', Occupied: 'Start cleaning', Cleaning: 'Mark available' },
};
const links = {
  medicines: ['purchases', 'Purchase orders'],
  lab: ['tests', 'Test catalogue'],
  admissions: ['beds', 'Bed board'],
  beds: ['admissions', 'Admissions'],
  opd: ['prescriptions', 'Prescriptions'],
  appointments: ['opd', 'OPD queue'],
  inventory: ['purchases', 'Purchases'],
  bills: ['insurance', 'Claims'],
  insurance: ['bills', 'Patient bills'],
  patients: ['appointments', 'Appointments'],
  radiology: ['lab', 'Lab orders'],
  emergency: ['admissions', 'Admissions'],
};
const colors = {
  Red: 'red',
  Yellow: 'amber',
  Green: 'green',
  Available: 'green',
  Completed: 'green',
  Paid: 'green',
  Approved: 'green',
  Cancelled: 'red',
  Rejected: 'red',
  Occupied: 'amber',
  Waiting: 'amber',
  Pending: 'amber',
  Active: 'red',
};
const cost = [
  'Price',
  'Charge per day',
  'Amount',
  'Discount',
  'Paid',
  'Refund',
  'Claim amount',
  'Approved amount',
  'Fuel cost',
];
export default function Worklist({
  m,
  mode,
  portal,
  record,
  pageTitle,
  rows,
  edit,
  timeline,
  print,
  files,
  whatsapp,
  remove,
  dispense,
  admin,
  user,
  today,
  loading,
  reload,
  add,
}) {
  const k = m.key;
  const [selected, pick] = useState(record);
  const [query, search] = useState('');
  const [date, filterDate] = useState('');
  const [choice, choose] = useState('');
  const [status, select] = useState(mode === 'discharge' ? 'Discharge planned' : '');
  const [limit, more] = useState(30);
  const [open, toggle] = useState(null);
  const [group, setGroup] = useState('');
  const [alert, flag] = useState('');
  const [create, primary, detail, facet, action] = names[mode] ||
    names[k] || [
      'Add ' + m.title,
      m.patient ? 'Patient' : m.fields[0].label,
      m.fields
        .slice(m.patient ? 0 : 1, 5)
        .map((f) => f.label)
        .join('|'),
      m.fields.find((f) => f.opts)?.label,
      'Edit ' + m.title,
    ];
  const day = mode === 'discharge' ? 'Discharge date' : m.fields.find((f) => f.type === 'date')?.label;
  const options =
    facet &&
    [
      ...new Set([
        ...(m.fields.find((f) => f.label === facet)?.opts || []),
        ...rows.map((r) => r[facet]).filter(Boolean),
      ]),
    ].sort();
  const stock = ['medicines', 'inventory'].includes(k);
  const alerts =
    k === 'bills'
      ? {
          'Approval requested': (r) => +r['Discount requested'] > 0 || +r['Refund requested'] > 0,
          'Balance due': (r) => due(r) > 0,
        }
      : stock
        ? { 'Low stock': low, 'Expired / due today': (r) => expired(r, today) }
        : k === 'bills'
          ? { 'Balance due': (r) => due(r) > 0 }
          : k === 'lab'
            ? { Critical: (r) => r.Critical === 'Yes' }
            : k === 'patients'
              ? { 'Missing phone': (r) => !r.Phone }
              : k === 'opd'
                ? { 'Follow-up today': (r) => r['Follow-up date'] === today }
                : k === 'blood'
                  ? { 'Expired / due today': (r) => expired(r, today) }
                  : {};
  const base = rows.filter(
    (r) =>
      (!selected || String(r.id) === selected) &&
      (!date || r[day] === date) &&
      (!choice || r[facet] === choice) &&
      (!alert || alerts[alert](r)) &&
      Object.values(r).join(' ').toLowerCase().includes(query.trim().toLowerCase()),
  );
  const filtered = base.filter((r) => !status || r.status === status);
  const view = filtered.filter((r) => !group || r['Blood group'] === group);
  if (['appointments', 'ot'].includes(k))
    view.sort(
      (a, b) =>
        String(a.Date || '').localeCompare(String(b.Date || '')) ||
        String(a.Time || '').localeCompare(String(b.Time || '')) ||
        a.Token - b.Token,
    );
  if (k === 'emergency') {
    const rank = (r) => (r.status === 'Active' ? 0 : 5) + ({ Red: 0, Yellow: 1, Green: 2 }[r.Triage] ?? 3);
    view.sort((a, b) => rank(a) - rank(b));
  }
  const totals =
    k === 'accounts'
      ? ['Income', 'Expense', 'Vendor payment', 'Salary', 'Refund', 'Bank'].map((t) => [
          t,
          number(
            view.filter((r) => r.Type === t),
            'Amount',
          ),
        ])
      : k === 'bills'
        ? [
            ['Billed', number(view, 'Amount') - number(view, 'Discount')],
            ['Net collected', number(view, 'Paid') - number(view, 'Refund')],
            ['Outstanding', view.reduce((s, r) => s + due(r), 0)],
          ]
        : k === 'insurance'
          ? [
              ['Claimed', number(view, 'Claim amount')],
              ['Approved amount', number(view, 'Approved amount')],
            ]
          : k === 'ambulance'
            ? [
                ['Trip charges', number(view, 'Amount')],
                ['Fuel cost', number(view, 'Fuel cost')],
              ]
            : [];
  const calendar = ['appointments', 'ot'].includes(k);
  const [anchor, setAnchor] = useState(today);
  const offset = (days) => {
    const dt = new Date(anchor + 'T12:00:00');
    dt.setDate(dt.getDate() + days);
    return dt;
  };
  const move = (n) => {
    const nextDate = offset(n).toLocaleDateString('en-CA');
    setAnchor(nextDate);
    if (date) filterDate(nextDate);
  };
  const first = (offset(0).getDay() + 6) % 7;
  const month = offset(0).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const week = calendar
    ? Array.from({ length: 7 }, (_, i) => {
        const dt = offset(i - first);
        return {
          key: dt.toLocaleDateString('en-CA'),
          label: dt.toLocaleDateString('en-IN', { weekday: 'short' }),
          num: dt.getDate(),
        };
      })
    : [];
  const support = user.department === 'Support Staff';
  const patient = m.patient || k === 'patients';
  const columns = [
    ...(k === 'patients' ? ['UHID'] : []),
    ...(m.patient ? ['Patient'] : []),
    ...m.fields.map((f) => f.label),
    ...(m.status.length ? ['Status'] : []),
  ];
  const value = (r, f) => (f === 'Patient' ? r.patient || r.Name : f === 'Status' ? r.status : r[f]);
  const display = (r, f) =>
    f === 'Balance' ? money(due(r)) : cost.includes(f) && r[f] ? money(r[f]) : value(r, f) || '—';
  const chart = ['beds', 'blood', 'emergency'].includes(k);
  const link = links[k];
  const clear = () => {
    pick(null);
    search('');
    choose('');
    setAnchor(today);
    filterDate('');
    select('');
    setGroup('');
    flag('');
    more(30);
  };
  return (
    <>
      <PageHead
        title={pageTitle}
        desc={
          m.group +
          '  /  ' +
          (loading
            ? 'Loading…'
            : rows.length.toLocaleString('en-IN') + ' ' + (rows.length === 1 ? 'record' : 'records'))
        }
      >
        {m.caps.Export && (
          <button
            className="btn"
            onClick={() =>
              csvDownload(
                k,
                columns,
                view.map((r) => columns.map((f) => value(r, f) ?? '')),
              )
            }
          >
            <Icon name="download" />
            Export CSV
          </button>
        )}
        {admin && link && (
          <Link className="btn" to={'/admin/hms/' + link[0]}>
            {link[1]} →
          </Link>
        )}
        {add && (
          <button className="btn primary" onClick={() => add(calendar ? date : undefined)}>
            <Icon name="plus" />
            {create}
          </button>
        )}
      </PageHead>
      {calendar && (
        <div className="ha-week">
          <button aria-label="Previous week" onClick={() => move(-7)}>
            ‹
          </button>
          {week.map((d) => (
            <button
              key={d.key}
              aria-pressed={date === d.key}
              className={d.key === today ? 'is-today' : ''}
              aria-label={d.key + ' · ' + rows.filter((r) => r.Date === d.key).length + ' bookings'}
              onClick={() => {
                setAnchor(d.key);
                filterDate(date === d.key ? '' : d.key);
              }}
            >
              <small>{d.label}</small>
              <b>{d.num}</b>
              <span>{rows.filter((r) => r.Date === d.key).length}</span>
            </button>
          ))}
          <button aria-label="Next week" onClick={() => move(7)}>
            ›
          </button>
          <label>
            <span>{month}</span>
            <input
              type="date"
              aria-label="Date"
              value={date}
              onChange={(e) => {
                filterDate(e.target.value);
                setAnchor(e.target.value || today);
              }}
            />
          </label>
        </div>
      )}
      {!!totals.length && (
        <div className="hw-metrics">
          {totals.map(([label, n]) => (
            <div key={label}>
              {label}
              <strong>{money(n)}</strong>
            </div>
          ))}
        </div>
      )}
      {k === 'blood' && (
        <div className="hw-metrics">
          {m.fields
            .find((f) => f.label === 'Blood group')
            .opts.map((g) => (
              <button key={g} aria-pressed={group === g} onClick={() => setGroup(group === g ? '' : g)}>
                {g} · available donations
                <strong>
                  {number(
                    filtered.filter(
                      (r) =>
                        r.Entry === 'Donation' &&
                        r['Blood group'] === g &&
                        r.status === 'Available' &&
                        r.Expiry > today,
                    ),
                    'Units',
                  )}
                </strong>
              </button>
            ))}
        </div>
      )}
      <section className="card hw-list">
        <div className="hw-tools">
          <div className="ha-search">
            <Icon name="search" />
            <input
              type="search"
              aria-label="Search records"
              placeholder={'Search ' + (k === 'patients' ? 'name, UHID or phone' : m.title.toLowerCase())}
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </div>
          {day && !calendar && (
            <label>
              {day}
              <input type="date" value={date} onChange={(e) => filterDate(e.target.value)} />
            </label>
          )}
          {options?.length > 0 && facet !== day && (
            <select aria-label={facet} value={choice} onChange={(e) => choose(e.target.value)}>
              <option value="">All · {facet}</option>
              {options.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          )}
          {(selected || group || date || choice || query || status || alert) && (
            <button className="btn sm" onClick={clear}>
              Reset
            </button>
          )}
        </div>

        <div className="hw-tabs">
          {['', ...m.status].map((s) => (
            <button key={s} aria-pressed={s === status} onClick={() => select(s)}>
              {s || 'All'} <b>{s ? base.filter((r) => r.status === s).length : base.length}</b>
            </button>
          ))}
          {Object.keys(alerts).map((a) => (
            <button key={a} aria-pressed={alert === a} onClick={() => flag(a === alert ? '' : a)}>
              {a} · {rows.filter(alerts[a]).length}
            </button>
          ))}
          <button className="ha-refresh" onClick={reload} disabled={loading}>
            ↻ Refresh
          </button>
        </div>
        {rows.length >= 2000 && <p>Showing the latest 2,000 records. Filters and totals cover this selection.</p>}
        {loading ? (
          <p role="status">Loading records…</p>
        ) : !view.length ? (
          <div className="hw-empty">
            <Icon name="file" />
            <h3>{rows.length ? 'No matching records' : 'No entries in ' + m.title.toLowerCase()}</h3>
            {rows.length ? (
              <button className="btn" onClick={clear}>
                Clear filters
              </button>
            ) : (
              add && (
                <button className="btn" onClick={() => add(calendar ? date : undefined)}>
                  {create}
                </button>
              )
            )}
          </div>
        ) : (
          <div className={chart ? 'hw-board' : ''}>
            {view.slice(0, limit).map((r) => {
              const step = mode === 'discharge' ? null : next[k]?.[r.status];
              const target =
                k === 'beds'
                  ? { Available: 'Occupied', Reserved: 'Occupied', Occupied: 'Cleaning', Cleaning: 'Available' }[
                      r.status
                    ]
                  : m.status[m.status.indexOf(r.status) + 1];
              const advance =
                !m.locked &&
                !m.statusOnly &&
                !(k === 'lab' && r.status === 'Completed' && !m.caps.Approve) &&
                step &&
                target &&
                m.status.includes(r.status) &&
                !support;
              const editRow = () => edit(r);
              const focus =
                k === 'patients' && !support
                  ? () => timeline(r)
                  : advance
                    ? () =>
                        edit({
                          ...r,
                          status: target === 'Approved' ? r.status : target,
                          ...(k === 'beds' && target === 'Cleaning' ? { 'Patient name': '' } : {}),
                          ...(k === 'admissions' && target === 'Discharged' && !r['Discharge date']
                            ? { 'Discharge date': today }
                            : {}),
                        })
                    : editRow;
              const label =
                k === 'patients' && !support
                  ? 'Timeline'
                  : advance
                    ? step
                    : k === 'bills' && due(r)
                      ? 'Record payment'
                      : action;
              return (
                <article key={r.id} className="hw-row">
                  <div className="hw-main">
                    <div className={k === 'patients' ? 'ha-identity' : ''}>
                      {k === 'patients' && (
                        <i aria-hidden="true">
                          {String(r.Name || '?')
                            .trim()
                            .split(/\s+/)
                            .slice(0, 2)
                            .map((p) => p[0])
                            .join('')
                            .toUpperCase()}
                        </i>
                      )}
                      <small>
                        {k === 'patients'
                          ? r.UHID
                          : k === 'beds'
                            ? 'Bed'
                            : k === 'appointments'
                              ? 'Time · token'
                              : primary.replace('|', ' · ')}
                      </small>
                      <strong className={colors[r.Triage]}>
                        {primary
                          .split('|')
                          .map((f) => display(r, f))
                          .join(' · ')}
                      </strong>
                      {day && !detail.split('|').includes(day) && r[day] && (
                        <small>
                          {day} · {r[day]}
                        </small>
                      )}
                      {stock && low(r) && <span className="red">Low stock</span>}{' '}
                      {expired(r, today) && <span className="red">Expiry reached</span>}
                    </div>
                    <div className="hw-data">
                      {detail
                        .split('|')
                        .filter((f) => columns.includes(f) || f === 'Balance')
                        .map((f) => (
                          <div key={f}>
                            <small>{f}</small>
                            <span
                              title={String(display(r, f))}
                              className={f === 'Critical' && r[f] === 'Yes' ? 'red' : ''}
                            >
                              {display(r, f)}
                            </span>
                          </div>
                        ))}
                    </div>
                    <div className="hw-actions">
                      {k === 'bills' && (+r['Discount requested'] > 0 || +r['Refund requested'] > 0) && (
                        <span className="hw-tag amber">Review request</span>
                      )}
                      {r.status && <span className={'hw-tag ' + (colors[r.status] || '')}>{r.status}</span>}
                      {(k === 'patients' || (!r.final && m.canEdit)) && (
                        <button className="btn sm" onClick={focus}>
                          {label}
                        </button>
                      )}
                      <button
                        aria-label="More actions"
                        aria-expanded={open === r.id}
                        className="btn sm"
                        onClick={() => toggle(open === r.id ? null : r.id)}
                      >
                        •••
                      </button>
                    </div>
                  </div>
                  {open === r.id && (
                    <div className="hw-tools">
                      <div className="ht-detail">
                        {r.Dispensed && (
                          <div>
                            <small>Dispensed</small>
                            <div>{r.Dispensed}</div>
                          </div>
                        )}
                        {m.fields
                          .filter((f) => r[f.label])
                          .map((f) => (
                            <div key={f.label}>
                              <small>{f.label}</small>
                              <div>{r[f.label]}</div>
                            </div>
                          ))}
                      </div>
                      {admin && k === 'patients' && (
                        <>
                          <button className="btn sm" onClick={() => portal(r, false)}>
                            Issue portal code
                          </button>
                          <button className="btn sm" onClick={() => portal(r, true)}>
                            Revoke portal access
                          </button>
                        </>
                      )}

                      {focus !== editRow && m.canEdit && !r.final && (
                        <button className="btn sm" onClick={editRow}>
                          Edit
                        </button>
                      )}
                      {m.patient && !support && (
                        <button className="btn sm" onClick={() => timeline(r)}>
                          Timeline
                        </button>
                      )}
                      {m.caps.Print && (
                        <button className="btn sm" onClick={() => print(r)}>
                          Print
                        </button>
                      )}
                      {m.caps.Files && (
                        <button className="btn sm" onClick={() => files(r)}>
                          Files
                        </button>
                      )}
                      {patient && m.caps.Share && (
                        <button className="btn sm" onClick={() => whatsapp(r)}>
                          WhatsApp
                        </button>
                      )}
                      {k === 'prescriptions' && m.caps.Dispense && !r.billed && r.status !== 'Dispensed' && (
                        <button className="btn sm" onClick={() => dispense(r)}>
                          Dispense
                        </button>
                      )}
                      {remove && m.canDelete && (
                        <button className="btn sm red" onClick={() => remove(r)}>
                          Delete
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
        {limit < view.length && (
          <button className="btn" onClick={() => more(limit + 30)}>
            Show more · {view.length - limit} remaining
          </button>
        )}
      </section>
    </>
  );
}
