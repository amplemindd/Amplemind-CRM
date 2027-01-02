import { useState } from 'react';
import { api } from '../../api';
import { Link } from 'react-router-dom';
import './visit.css';

const hints = { Name: 'Ex. Priya Sharma', Phone: 'Ex. 9876543210', Age: 'Ex. 32', Address: 'Ex. Civil Lines, Nagpur' };
export default function CheckIn({ doctors, patients, fields, allowed, refresh }) {
  const [returning, mode] = useState(false),
    [record, change] = useState({}),
    [doctor, assign] = useState(''),
    [search, find] = useState(''),
    [selected, choose] = useState(null);
  const [busy, lock] = useState(false),
    [error, fail] = useState(''),
    [done, receipt] = useState(null);
  const matches = patients.filter((p) =>
    (p.label + ' ' + (p.phone || '')).toLowerCase().includes(search.trim().toLowerCase()),
  );
  function reset() {
    change({});
    assign('');
    find('');
    choose(null);
    fail('');
  }
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    if (returning && !selected) return fail('Select a patient from the results.');
    lock(true);
    fail('');
    try {
      const result = await api('POST', 'hms/check-in', {
        doctor,
        record: returning ? undefined : record,
        existing: selected?.label,
      });
      receipt(result);
      reset();
      mode(false);
      refresh();
    } catch (err) {
      fail(err.message);
    } finally {
      lock(false);
    }
  }
  return (
    <div className="visit">
      <div className="v-title">
        <div>
          <small>RECEPTION &nbsp; / &nbsp; OPD</small>
          <h1>Patient registration</h1>
          <p>Patient ki details bharein aur check-up ke liye doctor chunein.</p>
        </div>
        <Link className="btn" to="../patients" relative="path">
          Patient directory →
        </Link>
      </div>
      {done && (
        <div className="v-success" role="status">
          <b>✓ {done.patient}</b> · Visit #{done.visit} added to {done.doctor}’s waiting list.{' '}
          <button type="button" onClick={() => receipt(null)}>
            Dismiss
          </button>
        </div>
      )}
      <form className="v-split" onSubmit={submit}>
        <div className="v-card">
          <h2>
            <i>1</i> Patient details
          </h2>
          <div className="v-switch">
            {['New patient', 'Returning patient'].map((title, i) => (
              <button
                key={title}
                type="button"
                disabled={busy}
                aria-pressed={returning === !!i}
                onClick={() => {
                  mode(!!i);
                  choose(null);
                  fail('');
                  receipt(null);
                }}
              >
                {title}
              </button>
            ))}
          </div>
          {returning ? (
            <>
              <label>
                Patient name, UHID or phone
                <input
                  type="search"
                  placeholder="Ex. Priya or UH000123"
                  value={search}
                  onChange={(e) => {
                    find(e.target.value);
                    choose(null);
                  }}
                />
              </label>
              <div className="v-choices">
                {matches.slice(0, 30).map((p) => (
                  <button type="button" key={p.uhid} aria-pressed={selected?.uhid === p.uhid} onClick={() => choose(p)}>
                    <b>{p.name}</b>
                    <span>
                      {p.uhid} · {p.phone || p.gender}
                    </span>
                  </button>
                ))}
                {!matches.length && <p>No matching patient found.</p>}
              </div>
            </>
          ) : (
            <div className="v-fields">
              {fields.map(({ label: k, type, opts }) => {
                const props = {
                  value: record[k] || '',
                  onChange: (e) => change({ ...record, [k]: e.target.value }),
                  required: k === 'Name',
                };
                return (
                  <label key={k}>
                    {{
                      Name: 'Patient full name *',
                      Age: 'Age in years',
                      Phone: 'Mobile number',
                      Address: 'Home address',
                      'WhatsApp consent': 'May we send WhatsApp updates?',
                    }[k] || k}
                    {opts ? (
                      <select {...props}>
                        <option value="">Choose {k === 'WhatsApp consent' ? 'Yes or No' : k.toLowerCase()}</option>
                        {opts.map((x) => (
                          <option key={x}>{x}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        {...props}
                        type={k === 'Phone' ? 'tel' : type === 'number' ? 'number' : 'text'}
                        min="0"
                        placeholder={hints[k] || 'Enter ' + k.toLowerCase()}
                      />
                    )}
                  </label>
                );
              })}
            </div>
          )}
        </div>
        <div className="v-card v-assign">
          <h2>
            <i>2</i> Assign doctor
          </h2>
          <label>
            Refer patient to *
            <select required value={doctor} onChange={(e) => assign(e.target.value)}>
              <option value="">Select a doctor</option>
              {doctors.map((d) => (
                <option key={d.label}>{d.label}</option>
              ))}
            </select>
          </label>
          {!doctors.length && <p role="alert">No active doctor available. Check doctor logins or refresh.</p>}
          <div className="v-route">
            <small>OPD CHECK-IN</small>
            <strong>{(returning ? selected?.label : record.Name) || 'Patient name'}</strong>
            <p>↓ &nbsp; Sent to</p>
            <strong>{doctor || 'Choose a doctor'}</strong>
          </div>
          <p>Patient sirf selected doctor ki waiting list mein dikhega.</p>
          {!allowed && <p role="alert">OPD registration permission required.</p>}
          {error && <p role="alert">{error}</p>}
          <button type="submit" className="btn primary" disabled={busy || !allowed || !doctors.length}>
            {busy ? 'Saving…' : returning ? 'Send to doctor →' : 'Register & send to doctor →'}
          </button>
        </div>
      </form>
    </div>
  );
}
