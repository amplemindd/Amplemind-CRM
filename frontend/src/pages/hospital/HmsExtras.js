import { useEffect, useState } from 'react';
import { api } from '../../api';
import { useUI } from '../../components/UI';

export const pickFile = (f) =>
  new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(r.result);
    r.onerror = no;
    r.readAsDataURL(f);
  });

// Code 39 barcode (SVG): kisi bhi barcode scanner se padha ja sakta hai
const C39 = {
  0: '000110100',
  1: '100100001',
  2: '001100001',
  3: '101100000',
  4: '000110001',
  5: '100110000',
  6: '001110000',
  7: '000100101',
  8: '100100100',
  9: '001100100',
  A: '100001001',
  B: '001001001',
  C: '101001000',
  D: '000011001',
  E: '100011000',
  F: '001011000',
  G: '000001101',
  H: '100001100',
  I: '001001100',
  J: '000011100',
  K: '100000011',
  L: '001000011',
  M: '101000010',
  N: '000010011',
  O: '100010010',
  P: '001010010',
  Q: '000000111',
  R: '100000110',
  S: '001000110',
  T: '000010110',
  U: '110000001',
  V: '011000001',
  W: '111000000',
  X: '010010001',
  Y: '110010000',
  Z: '011010000',
  '-': '010000101',
  '*': '010010100',
};
export const barcode = (v) => {
  const text = String(v || '')
    .toUpperCase()
    .replace(/[^0-9A-Z-]/g, '');
  if (!text) return '';
  let x = 0,
    bars = '';
  [...`*${text}*`].forEach((ch) => {
    [...C39[ch]].forEach((w, i) => {
      const size = w === '1' ? 3 : 1;
      if (i % 2 === 0) bars += `<rect x="${x}" width="${size}" height="40"/>`;
      x += size;
    });
    x += 1;
  });
  return `<div style="margin:8px 0"><svg width="${x * 1.3}" height="40" viewBox="0 0 ${x} 40" preserveAspectRatio="none">${bars}</svg><div style="font-size:12px">${text}</div></div>`;
};

export function Files({ mod, row, onClose }) {
  const ui = useUI();
  const [list, setList] = useState([]);
  const url = `hms/r/${mod}/${row.id}/files`;
  const load = () =>
    api('GET', url)
      .then(setList)
      .catch((e) => ui.toast(e.message, 'err'));
  useEffect(() => {
    load();
  }, [url]); // eslint-disable-line react-hooks/exhaustive-deps
  const add = async (file) => {
    if (!file) return;
    if (file.size > 5e6) return ui.toast('File must be under 5 MB', 'err');
    try {
      await api('POST', url, { name: file.name, data: await pickFile(file) });
      ui.toast('Uploaded');
      load();
    } catch (e) {
      ui.toast(e.message, 'err');
    }
  };
  return (
    <div className="card">
      <b>Documents: {row.patient || row.Name}</b>{' '}
      <button type="button" className="btn sm" onClick={onClose}>
        Close
      </button>
      {list.map((f) => (
        <p key={f.id}>
          <a href={f.data} download={f.name}>
            {f.name}
          </a>
        </p>
      ))}
      <p>
        <input type="file" accept="image/*,application/pdf" onChange={(e) => add(e.target.files[0])} />
      </p>
    </div>
  );
}

const save = (name, data) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
};

export default function Extras({ mods, onSign, initialTab }) {
  const ui = useUI();
  const [settings, setSettings] = useState(null);
  const [tab, select] = useState(initialTab || 'Reports');
  const [range, setRange] = useState({ from: '', to: '' });
  const [data, setData] = useState(null);
  const [error, fail] = useState('');
  const [saving, setSaving] = useState(false);
  const [dept, choose] = useState('');
  const admin = settings?.admin;
  useEffect(() => {
    api('GET', 'hms/settings')
      .then(setSettings)
      .catch((e) => fail(e.message));
  }, []);
  useEffect(() => {
    if (!admin) return;
    let stale = false;
    setData(null);
    fail('');
    const url =
      tab === 'Reports'
        ? 'hms/report?from=' + range.from + '&to=' + range.to
        : tab === 'Activity log'
          ? 'hms/audit'
          : '';
    if (url)
      api('GET', url)
        .then((d) => {
          if (!stale) setData(d);
        })
        .catch((e) => {
          if (!stale) fail(e.message);
        });
    return () => {
      stale = true;
    };
  }, [admin, tab, range]);
  if (!settings) return <p>{error || 'Loading settings…'}</p>;
  const departments = settings.departments;
  const [name, keys] = departments.find(([d]) => d === dept) || departments[0] || ['', []];
  const fixed = ['Doctors', 'Support Staff', 'Reception & Billing'].includes(name);
  const toggle = async (key, on) => {
    const changed = departments.map(([d, list]) => [
      d,
      d !== name ? list : on ? [...list, key] : list.filter((k) => k !== key),
    ]);
    setSaving(true);
    try {
      await api('PUT', 'hms/settings', { access: Object.fromEntries(changed) });
      setSettings({ ...settings, departments: changed });
      ui.toast('Permissions saved');
    } catch (e) {
      ui.toast(e.message, 'err');
    } finally {
      setSaving(false);
    }
  };
  return (
    <section className="card">
      {admin && (
        <div className="hw-tabs">
          {['Reports', 'Activity log', 'Permissions', 'Backup', 'Signature'].map((t) => (
            <button key={t} aria-pressed={tab === t} onClick={() => select(t)}>
              {t}
            </button>
          ))}
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {admin && tab === 'Reports' && (
        <>
          <div className="hw-tools">
            {['from', 'to'].map((k) => (
              <label key={k}>
                {k === 'from' ? 'Created from' : 'Through'}
                <input
                  type="date"
                  value={range[k]}
                  min={k === 'to' ? range.from : undefined}
                  max={k === 'from' ? range.to : undefined}
                  onChange={(e) => setRange({ ...range, [k]: e.target.value })}
                />
              </label>
            ))}
          </div>
          {data?.totals ? (
            <>
              <div className="hw-metrics">
                {data.totals.map(([l, v]) => (
                  <div key={l}>
                    {l === 'Beds occupied' ? 'Current bed occupancy' : l}
                    <strong>{typeof v === 'number' ? '₹' + v.toLocaleString('en-IN') : v}</strong>
                  </div>
                ))}
              </div>
              <h3>Records by module</h3>
              <div className="hw-options">
                {data.modules.map(([l, n]) => (
                  <p key={l}>
                    {l} · <b>{n}</b>
                  </p>
                ))}
              </div>
              {!data.modules.length && <p>No entries in this period.</p>}
            </>
          ) : (
            !error && 'Loading report…'
          )}
        </>
      )}
      {admin &&
        tab === 'Activity log' &&
        (Array.isArray(data)
          ? data.length
            ? data.map((a, i) => (
                <div className="hw-row" key={i}>
                  <b>{a.who}</b> · {a.action} · {a.module} #{a.record_id} <small>{a.at}</small>
                </div>
              ))
            : 'No activity recorded.'
          : !error && 'Loading activity…')}
      {admin && tab === 'Permissions' && (
        <>
          <div className="hw-tools">
            <select aria-label="Department" value={name} onChange={(e) => choose(e.target.value)}>
              {departments.map(([d]) => (
                <option key={d}>{d}</option>
              ))}
            </select>
            {fixed ? 'This role has fixed access.' : saving ? 'Saving…' : 'Changes save automatically.'}
          </div>
          <div className="hw-options">
            {mods.map((m) => (
              <label key={m.key}>
                <input
                  type="checkbox"
                  checked={keys.includes(m.key)}
                  disabled={fixed || saving}
                  onChange={(e) => toggle(m.key, e.target.checked)}
                />{' '}
                {m.title}
              </label>
            ))}
          </div>
        </>
      )}
      {admin && tab === 'Backup' && (
        <>
          <h3>Hospital records · JSON</h3>
          <p>Includes patient data. Store the downloaded file securely.</p>
          <button
            className="btn primary"
            onClick={() =>
              api('GET', 'hms/backup')
                .then((d) => save('hospital-backup.json', d))
                .catch((e) => ui.toast(e.message, 'err'))
            }
          >
            Download backup
          </button>
        </>
      )}
      {(!admin || tab === 'Signature') && (
        <label>
          My signature for printed documents
          <input type="file" accept="image/*" onChange={(e) => e.target.files[0] && onSign(e.target.files[0])} />
        </label>
      )}
    </section>
  );
}
