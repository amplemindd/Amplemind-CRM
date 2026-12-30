import { useEffect, useState } from 'react';
import { api } from '../../api';
import { useUI } from '../../components/UI';

export const pickFile = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); });

// Code 39 barcode (SVG): kisi bhi barcode scanner se padha ja sakta hai
const C39 = { 0: '000110100', 1: '100100001', 2: '001100001', 3: '101100000', 4: '000110001', 5: '100110000', 6: '001110000', 7: '000100101', 8: '100100100', 9: '001100100',
  A: '100001001', B: '001001001', C: '101001000', D: '000011001', E: '100011000', F: '001011000', G: '000001101', H: '100001100', I: '001001100', J: '000011100',
  K: '100000011', L: '001000011', M: '101000010', N: '000010011', O: '100010010', P: '001010010', Q: '000000111', R: '100000110', S: '001000110', T: '000010110',
  U: '110000001', V: '011000001', W: '111000000', X: '010010001', Y: '110010000', Z: '011010000', '-': '010000101', '*': '010010100' };
export const barcode = v => {
  const text = String(v || '').toUpperCase().replace(/[^0-9A-Z-]/g, '');
  if (!text) return '';
  let x = 0, bars = '';
  [...`*${text}*`].forEach(ch => { [...C39[ch]].forEach((w, i) => { const size = w === '1' ? 3 : 1; if (i % 2 === 0) bars += `<rect x="${x}" width="${size}" height="40"/>`; x += size; }); x += 1; });
  return `<div style="margin:8px 0"><svg width="${x * 1.3}" height="40" viewBox="0 0 ${x} 40" preserveAspectRatio="none">${bars}</svg><div style="font-size:12px">${text}</div></div>`;
};

export function Files({ mod, row, onClose }) {
  const ui = useUI();
  const [list, setList] = useState([]);
  const url = `hms/r/${mod}/${row.id}/files`;
  const load = () => api('GET', url).then(setList).catch(e => ui.toast(e.message, 'err'));
  useEffect(() => { load(); }, [url]); // eslint-disable-line react-hooks/exhaustive-deps
  const add = async file => {
    if (!file) return;
    if (file.size > 5e6) return ui.toast('File must be under 5 MB', 'err');
    try { await api('POST', url, { name: file.name, data: await pickFile(file) }); ui.toast('Uploaded'); load(); } catch (e) { ui.toast(e.message, 'err'); }
  };
  return (
    <div className="card">
      <b>Documents: {row.patient || row.Name}</b> <button type="button" className="btn sm" onClick={onClose}>Close</button>
      {list.map(f => <p key={f.id}><a href={f.data} download={f.name}>{f.name}</a></p>)}
      <p><input type="file" accept="image/*,application/pdf" onChange={e => add(e.target.files[0])} /></p>
    </div>);
}

const save = (name, data) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })); a.download = name; a.click(); URL.revokeObjectURL(a.href); };

export default function Extras({ mods, onSign }) {
  const ui = useUI();
  const [s, setS] = useState(null);
  const [tab, setTab] = useState('');
  const [data, setData] = useState(null);
  const [range, setRange] = useState({ from: '', to: '' });
  const fail = e => ui.toast(e.message, 'err');
  useEffect(() => { api('GET', 'hms/settings').then(setS).catch(() => {}); }, []);
  const show = (t, r = range) => {
    setTab(t); setData(null);
    if (t === 'report') api('GET', `hms/report?from=${r.from}&to=${r.to}`).then(setData).catch(fail);
    if (t === 'audit') api('GET', 'hms/audit').then(setData).catch(fail);
  };
  if (!s) return null;
  const toggle = (dept, key, on) => {
    const departments = s.departments.map(([d, keys]) => [d, d === dept ? (on ? [...keys, key] : keys.filter(k => k !== key)) : keys]);
    setS({ ...s, departments });
    api('PUT', 'hms/settings', { access: Object.fromEntries(departments) }).catch(fail);
  };
  return (
    <div className="card">
      <div className="hms-nav">
        <label>My signature (for prints) <input type="file" accept="image/*" onChange={e => e.target.files[0] && onSign(e.target.files[0])} /></label>
        {s.admin && <div>
          <button type="button" onClick={() => show('report')}>Reports</button><button type="button" onClick={() => show('access')}>Permissions</button>
          <button type="button" onClick={() => show('audit')}>Activity log</button>
          <button type="button" onClick={() => api('GET', 'hms/backup').then(d => save('hospital-backup.json', d)).catch(fail)}>Download backup</button>
        </div>}
      </div>
      {tab === 'report' && <>
        <div className="hms-nav">{['from', 'to'].map(k => <label key={k}>{k === 'from' ? 'From' : 'To'} <input type="date" value={range[k]} onChange={e => { const r = { ...range, [k]: e.target.value }; setRange(r); show('report', r); }} /></label>)}</div>
        {data && data.totals && [...data.totals, ...data.modules].map(([l, v]) => <p key={l}>{l}: <b>{v}</b></p>)}
      </>}
      {tab === 'audit' && Array.isArray(data) && data.map((a, i) => <p key={i}><b>{a.who}</b> {a.action} · {a.module} #{a.record_id} <span className="muted">{a.at}</span></p>)}
      {tab === 'access' && s.departments.map(([d, keys]) => (
        <fieldset key={d}><legend><b>{d}</b></legend><div className="hms-nav">
          {mods.map(m => <label key={m.key}><input type="checkbox" checked={keys.includes(m.key)} onChange={e => toggle(d, m.key, e.target.checked)} /> {m.title}</label>)}
        </div></fieldset>))}
    </div>);
}
