import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api';
import Icon from '../../components/Icon';
import PageHead from '../../components/PageHead';
import { useUI } from '../../components/UI';
import '../employee/mentor.css';

const Av = ({ name, big }) => <span className={'mt-av' + (big ? ' big' : '')}>{String(name || '?')[0].toUpperCase()}</span>;

// Admin: Mentor (Team leader) banao aur uski team (10-12 employee) set karo
export default function Mentors() {
  const ui = useUI();
  const [d, setD] = useState(null), [err, setErr] = useState(''), [pick, setPick] = useState(''), [add, setAdd] = useState({}), [busy, setBusy] = useState(false);
  const load = useCallback(() => api('GET', 'mentors').then(x => { setD(x); setErr(''); }).catch(e => setErr(e.message)), []);
  useEffect(() => { load(); }, [load]);
  const run = async (fn, ok) => { setBusy(true); try { await fn(); if (ok) ui.toast(ok); await load(); } catch (e) { ui.toast(e.message, 'err'); } setBusy(false); };

  if (!d) return <p className="muted">{err || 'Loading…'}</p>;
  const saveTeam = (m, ids, ok) => run(() => api('POST', `mentors/${m.id}/team`, { members: ids }), ok);
  const addMembers = m => { const ids = [...m.team.map(x => x.id), ...(add[m.id] || [])]; setAdd(a => ({ ...a, [m.id]: [] })); return saveTeam(m, ids, 'Team updated'); };
  const toggle = (mid, id) => setAdd(a => { const cur = a[mid] || []; return { ...a, [mid]: cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id] }; });

  return (
    <>
      <PageHead title="Mentors & teams" desc={`Make an employee a Mentor (team leader). A mentor can lead up to ${d.max} employees, give them tasks and chat with them. A team group is created automatically.`} />

      <section className="panel mt-new">
        <div><b>Make a mentor</b><small>Choose an employee who already has a login.</small></div>
        <select aria-label="Employee" value={pick} onChange={e => setPick(e.target.value)}><option value="">Choose employee…</option>{d.candidates.map(c => <option key={c.id} value={c.id}>{c.name}{c.department ? ' · ' + c.department : ''}</option>)}</select>
        <button className="btn primary" disabled={!pick || busy} onClick={() => run(async () => { await api('POST', `mentors/${pick}/mentor`, { on: true }); setPick(''); }, 'Mentor added')}><Icon name="plus" />Make mentor</button>
      </section>

      {!d.mentors.length ? <div className="panel empty"><Icon name="team" /><h3>No mentors yet</h3><p>Pick an employee above to create the first mentor. Then add their team members.</p></div> : (
        <div className="mt-grid">
          {d.mentors.map(m => {
            const full = m.team.length >= d.max, sel = add[m.id] || [], room = d.max - m.team.length;
            return (
              <section className="panel mt-card" key={m.id}>
                <header><Av name={m.name} big /><div><b>{m.name}</b><small>{m.department || m.role || 'Mentor'}</small></div>
                  <button className="btn sm" disabled={busy} onClick={async () => (await ui.confirm(`Remove ${m.name} as mentor? Their team will be unassigned (the team group chat stays).`, 'Remove mentor')) && run(() => api('POST', `mentors/${m.id}/mentor`, { on: false }), 'Mentor removed')}>Remove mentor</button></header>
                <div className="mt-cap"><span>{m.team.length} / {d.max} team members</span><div className="mt-bar"><i style={{ width: Math.min(100, (m.team.length / d.max) * 100) + '%' }} className={full ? 'full' : ''} /></div></div>
                {!m.team.length ? <p className="muted mt-none">No team members yet.</p> : <ul className="mt-team">{m.team.map(t => (
                  <li key={t.id}><Av name={t.name} /><div><b>{t.name}</b><small>{t.department || t.role || 'Employee'}</small></div>
                    {t.open > 0 && <span className="pill blue">{t.open} open</span>}{t.overdue > 0 && <span className="pill red">{t.overdue} late</span>}
                    <button className="btn icon" aria-label={`Remove ${t.name} from team`} disabled={busy} onClick={() => saveTeam(m, m.team.filter(x => x.id !== t.id).map(x => x.id), 'Removed from team')}><Icon name="x" /></button></li>))}</ul>}
                <details className="mt-add" open={!m.team.length}>
                  <summary>{full ? 'Team is full' : `Add team members (${room} more)`}</summary>
                  {!full && (!d.free.length ? <p className="muted">Every other employee already has a mentor.</p> : <>
                    <div className="mt-pick">{d.free.map(f => <label key={f.id} className={sel.includes(f.id) ? 'on' : ''}><input type="checkbox" checked={sel.includes(f.id)} disabled={!sel.includes(f.id) && sel.length >= room} onChange={() => toggle(m.id, f.id)} /><Av name={f.name} /><span>{f.name}<small>{f.department || f.role}</small></span></label>)}</div>
                    <button className="btn primary sm" disabled={!sel.length || busy} onClick={() => addMembers(m)}>Add {sel.length || ''} to team</button></>)}
                </details>
              </section>);
          })}
        </div>)}

      {d.free.length > 0 && d.mentors.length > 0 && <section className="panel mt-free"><b>Employees without a mentor ({d.free.length})</b><div>{d.free.map(f => <span className="pill gray" key={f.id}>{f.name}</span>)}</div></section>}
    </>);
}
