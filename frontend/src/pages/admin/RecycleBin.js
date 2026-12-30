import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api';
import PageHead from '../../components/PageHead';
import { useUI } from '../../components/UI';
import { csvDownload } from '../../utils';
import './recyclebin.css';

// Table ka naam -> user ko dikhne wala naam
const KINDS = {
  customers: 'Lead / customer', products: 'Product / course', quotations: 'Quotation', payments: 'Payment plan', payment_history: 'Receipt',
  employees: 'Employee', tasks: 'Task', campaigns: 'Campaign', salary_slips: 'Salary slip', offer_letters: 'Offer letter', announcements: 'Notice',
  attendance: 'Attendance', lead_forms: 'Form link', students: 'Student', student_results: 'Result', assignments: 'Assignment', admissions: 'Admission', tc_rooms: 'Chat group', hms_records: 'Hospital record',
};
const name = k => KINDS[k] || k;
const initials = s => String(s || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const SORTS = { new: ['Newest first', (a, b) => b.id - a.id], old: ['Oldest first', (a, b) => a.id - b.id], soon: ['Expiring first', (a, b) => a.days_left - b.days_left], az: ['Name A to Z', (a, b) => String(a.label).localeCompare(String(b.label))] };

export default function RecycleBin() {
  const ui = useUI();
  const [rows, setRows] = useState(null);
  const [kind, setKind] = useState('');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('new');
  const [picked, setPicked] = useState([]);
  const [open, setOpen] = useState(0);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => api('GET', 'recycle').then(setRows).catch(e => { setRows([]); ui.toast(e.message, 'err'); }), [ui]);
  useEffect(() => { load(); }, [load]);

  const all = rows || [];
  const text = q.trim().toLowerCase();
  const view = all.filter(r => (!kind || r.kind === kind) && [r.label, r.deleted_by, ...(r.info || []).map(x => x[1])].join(' ').toLowerCase().includes(text)).sort(SORTS[sort][1]);
  const chosen = view.filter(r => picked.includes(r.id)); // sirf wahi jo screen par dikh rahe hain
  const soon = all.filter(r => r.days_left <= 5).length;
  const week = all.filter(r => r.days_left >= 23).length;

  // Ek ya kai items par kaam. Results aakhir me, taaki unka student pehle wapas aa jaye
  const run = async (list, method, path, done) => {
    setBusy(true);
    let ok = 0; const notes = [];
    for (const r of [...list].sort((a, b) => (a.kind === 'student_results') - (b.kind === 'student_results'))) {
      try { const x = await api(method, `recycle/${r.id}${path}`); ok += 1; if (x.note) notes.push(`${r.label}: ${x.note}`); } catch (e) { ui.toast(`${r.label}: ${e.message}`, 'err'); }
    }
    notes.forEach(n => ui.toast(n));
    if (ok) ui.toast(`${ok} item${ok === 1 ? '' : 's'} ${done}`);
    setPicked([]); await load(); setBusy(false);
  };
  const restore = list => run(list, 'POST', '/restore', 'restored');
  const forever = async (list, what) => { if (await ui.confirm(`Delete ${what} forever? This cannot be undone.`, 'Delete forever')) run(list, 'DELETE', '', 'deleted forever'); };
  const exportCsv = () => csvDownload('recently-deleted', ['Name', 'Type', 'Deleted on', 'Deleted by', 'Days left'], view.map(r => [r.label, name(r.kind), r.deleted_on, r.deleted_by, r.days_left]));

  return (
    <>
      <PageHead title="Recently deleted" desc="Deleted items stay here for 30 days. After that they are removed forever.">
        <button type="button" className="btn" disabled={!view.length} onClick={exportCsv}>Export</button>{' '}
        <button type="button" className="btn danger" disabled={busy || !all.length} onClick={() => forever(all, `all ${all.length} item(s)`)}>Empty bin</button>
      </PageHead>
      <div className="rb-stats">
        {[['In the bin', all.length], ['Deleted in last 7 days', week], ['Expiring within 5 days', soon]].map(([l, n]) => <div className="card" key={l}><b>{n}</b><span>{l}</span></div>)}
      </div>
      <div className="card">
        <div className="rb-bar">
          <input type="search" placeholder="Search name, phone, course…" aria-label="Search" value={q} onChange={e => setQ(e.target.value)} />
          <select aria-label="Sort" value={sort} onChange={e => setSort(e.target.value)}>{Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select>
        </div>
        <div className="rb-bar">
          {['', ...new Set(all.map(r => r.kind))].map(k => (
            <button type="button" key={k} className={'rb-chip' + (kind === k ? ' on' : '')} onClick={() => setKind(k)}>{k ? name(k) : 'All'} ({k ? all.filter(r => r.kind === k).length : all.length})</button>))}
        </div>
        {view.length > 0 && (
          <div className="rb-bar">
            <label className="rb-all"><input type="checkbox" checked={chosen.length === view.length} onChange={e => setPicked(e.target.checked ? view.map(r => r.id) : [])} />{chosen.length ? `${chosen.length} selected` : 'Select all'}</label>
            {chosen.length > 0 && <>
              <button type="button" className="btn sm tint" disabled={busy} onClick={() => restore(chosen)}>Restore selected</button>
              <button type="button" className="btn sm" disabled={busy} onClick={() => forever(chosen, `${chosen.length} item(s)`)}>Delete selected forever</button>
            </>}
          </div>)}
        {!rows ? <p className="muted">Loading…</p> : !view.length ? <p className="muted">{all.length ? 'Nothing matches.' : 'Nothing has been deleted in the last 30 days.'}</p> : view.map(r => (
          <div className="rb-item" key={r.id}>
            <input type="checkbox" aria-label={`Select ${r.label}`} checked={picked.includes(r.id)} onChange={e => setPicked(e.target.checked ? [...picked, r.id] : picked.filter(i => i !== r.id))} />
            {r.photo ? <img className="rb-av" src={r.photo} alt="" /> : <span className="rb-av" aria-hidden="true">{initials(r.label)}</span>}
            <div className="rb-main">
              <b>{r.label}</b> <span className="pill">{name(r.kind)}</span>
              <small>{(r.info || []).filter(x => ['Phone', 'Course', 'Role', 'Email', 'Business'].includes(x[0]) && x[1] !== r.label).slice(0, 3).map(x => x[1]).join(' · ')}</small>
              <small>Deleted {r.deleted_on}{r.deleted_by ? ` by ${r.deleted_by}` : ''}</small>
            </div>
            <div className={'rb-left' + (r.days_left <= 5 ? ' soon' : '')}>{r.days_left} days left<i><u style={{ width: `${(r.days_left / 30) * 100}%` }} /></i></div>
            <div className="rb-acts">
              <button type="button" className="btn sm" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? 0 : r.id)}>{open === r.id ? 'Hide' : 'Details'}</button>
              <button type="button" className="btn sm tint" disabled={busy} onClick={() => restore([r])}>Restore</button>
              <button type="button" className="btn sm" disabled={busy} onClick={() => forever([r], `“${r.label}”`)}>Delete forever</button>
            </div>
            {open === r.id && (
              <dl className="rb-info">
                {(r.info || []).map(([l, v]) => <div key={l}><dt>{l}</dt><dd>{v}</dd></div>)}
                {(r.linked || []).length > 0 && <div><dt>Restores along with it</dt><dd>{r.linked.join(', ')}</dd></div>}
              </dl>)}
          </div>))}
      </div>
    </>
  );
}
