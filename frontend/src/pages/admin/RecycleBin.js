import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api';
import PageHead from '../../components/PageHead';
import { useUI } from '../../components/UI';

// Table ka naam -> user ko dikhne wala naam
const KINDS = {
  customers: 'Lead / customer', products: 'Product / course', quotations: 'Quotation', payments: 'Payment plan', payment_history: 'Receipt',
  employees: 'Employee', tasks: 'Task', campaigns: 'Campaign', salary_slips: 'Salary slip', offer_letters: 'Offer letter', announcements: 'Notice',
  attendance: 'Attendance', lead_forms: 'Form link', students: 'Student', student_results: 'Result', assignments: 'Assignment', admissions: 'Admission', tc_rooms: 'Chat group',
};

export default function RecycleBin() {
  const ui = useUI();
  const [rows, setRows] = useState(null);
  const [kind, setKind] = useState('');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => api('GET', 'recycle').then(setRows).catch(e => { setRows([]); ui.toast(e.message, 'err'); }), [ui]);
  useEffect(() => { load(); }, [load]);

  const act = async (fn, ok) => {
    setBusy(true);
    try { const r = await fn(); ui.toast(r.note || ok); } catch (e) { ui.toast(e.message, 'err'); }
    await load();
    setBusy(false);
  };
  const restore = r => act(() => api('POST', `recycle/${r.id}/restore`), 'Restored');
  const forever = async r => {
    if (await ui.confirm(`Delete “${r.label}” forever? This cannot be undone.`, 'Delete forever')) act(() => api('DELETE', `recycle/${r.id}`), 'Deleted forever');
  };

  const all = rows || [];
  const view = all.filter(r => (!kind || r.kind === kind) && (r.label || '').toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <>
      <PageHead title="Recently deleted" desc="Deleted items stay here for 30 days. After that they are removed forever." />
      <div className="card">
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
          <input style={{ flex: '1 1 200px' }} placeholder="Search by name" aria-label="Search by name" value={q} onChange={e => setQ(e.target.value)} />
          <select style={{ flex: '0 1 220px' }} aria-label="Type" value={kind} onChange={e => setKind(e.target.value)}>
            <option value="">All types</option>
            {[...new Set(all.map(r => r.kind))].map(k => <option key={k} value={k}>{KINDS[k] || k}</option>)}
          </select>
        </div>
        {!rows ? <p className="muted">Loading…</p> : !view.length ? <p className="muted">{all.length ? 'Nothing matches.' : 'Nothing has been deleted in the last 30 days.'}</p> : (
          <div style={{ overflowX: 'auto' }}>
            <table>
              <thead><tr><th>Name</th><th>Type</th><th>Deleted</th><th>Days left</th><th>Actions</th></tr></thead>
              <tbody>
                {view.map(r => (
                  <tr key={r.id}>
                    <td><b>{r.label}</b></td>
                    <td>{KINDS[r.kind] || r.kind}</td>
                    <td>{r.deleted_on}{r.deleted_by && <div className="muted">by {r.deleted_by}</div>}</td>
                    <td className={r.days_left <= 5 ? 'late' : ''}>{r.days_left}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 8, whiteSpace: 'nowrap' }}>
                        <button type="button" className="btn sm tint" disabled={busy} onClick={() => restore(r)}>Restore</button>
                        <button type="button" className="btn sm" disabled={busy} onClick={() => forever(r)}>Delete forever</button>
                      </div>
                    </td>
                  </tr>))}
              </tbody>
            </table>
          </div>)}
      </div>
    </>
  );
}
