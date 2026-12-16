import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../../api';
import Icon from '../../components/Icon';
import PageHead from '../../components/PageHead';
import { useUI } from '../../components/UI';
import './mentors.css';

const COLORS = ['#0f766e', '#2557d6', '#a8326a', '#b45309', '#6d3fc0', '#0e7490', '#b3261e', '#4d7c0f'];
const colorOf = s => { let h = 0; String(s || '').split('').forEach(c => { h = (h * 31 + c.charCodeAt(0)) >>> 0; }); return COLORS[h % COLORS.length]; };
const Av = ({ name, size = 38 }) => <span className="mm-av" style={{ width: size, height: size, fontSize: size * 0.42, background: colorOf(name) }}>{String(name || '?')[0].toUpperCase()}</span>;
const sub = p => [p.role, p.department].filter(Boolean).join(' · ') || 'Employee';

// Mentor (Team leader) banana aur unki team (max 12) set karna
export default function Mentors() {
  const ui = useUI();
  const [d, setD] = useState(null), [err, setErr] = useState(''), [sel, setSel] = useState(null), [busy, setBusy] = useState(false);
  const [q, setQ] = useState(''), [flt, setFlt] = useState('all'), [pick, setPick] = useState([]), [mk, setMk] = useState(false), [mq, setMq] = useState('');

  const load = useCallback(() => api('GET', 'mentors').then(x => { setD(x); setErr(''); setSel(s => (s === 'free' || x.mentors.some(m => m.id === s) ? s : x.mentors.length ? x.mentors[0].id : null)); }).catch(e => setErr(e.message)), []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPick([]); setQ(''); setFlt('all'); }, [sel]);
  const run = async (fn, ok) => { setBusy(true); try { await fn(); if (ok) ui.toast(ok); await load(); } catch (e) { ui.toast(e.message, 'err'); } setBusy(false); };

  const m = useMemo(() => (d && d.mentors.find(x => x.id === sel)) || null, [d, sel]);
  const mentorName = useMemo(() => Object.fromEntries(((d && d.mentors) || []).map(x => [x.id, x.name])), [d]);
  if (!d) return <p className="muted">{err || 'Loading…'}</p>;

  const inTeams = d.mentors.reduce((n, x) => n + x.team.length, 0), free = d.people.filter(p => !p.lead_id);
  const slots = m ? d.max - m.team.length : 0;
  const saveTeam = (mm, ids, ok) => run(() => api('POST', `mentors/${mm.id}/team`, { members: ids }), ok);

  // "Add people" list: is team ke bahar ke sab employees (dusri team wale bhi, unhe yahan se move kar sakte ho)
  const cand = m ? d.people.filter(p => p.lead_id !== m.id && (`${p.name} ${p.role} ${p.department}`).toLowerCase().includes(q.toLowerCase()) && (flt === 'all' || (flt === 'free' ? !p.lead_id : !!p.lead_id))) : [];
  const moving = pick.filter(id => { const p = d.people.find(x => x.id === id); return p && p.lead_id; }).length;
  const toggle = id => setPick(a => (a.includes(id) ? a.filter(x => x !== id) : a.length < slots ? [...a, id] : a));
  const addPicked = () => saveTeam(m, [...m.team.map(x => x.id), ...pick], `${pick.length} added to ${m.name}'s team`).then(() => setPick([]));
  const makeList = d.candidates.filter(c => (`${c.name} ${c.role} ${c.department}`).toLowerCase().includes(mq.toLowerCase()));

  return (
    <>
      <PageHead title="Mentors & teams" desc={`A mentor (team leader) can lead up to ${d.max} employees, give them tasks and chat with them. A team group chat is created automatically.`}>
        <button className="btn primary" onClick={() => { setMk(true); setMq(''); }}><Icon name="plus" />Add mentor</button>
      </PageHead>

      <div className="mm-stats">
        <div className="panel"><span>Mentors</span><b>{d.mentors.length}</b></div>
        <div className="panel"><span>Employees in teams</span><b>{inTeams}</b></div>
        <div className="panel"><span>Without a mentor</span><b className={free.length ? 'warn' : ''}>{free.length}</b></div>
        <div className="panel"><span>Open spots</span><b>{d.mentors.length * d.max - inTeams}</b></div>
      </div>

      {!d.mentors.length ? (
        <div className="panel mm-empty"><span><Icon name="team" /></span><h3>No mentors yet</h3><p>Choose an employee as the first mentor. Then add up to {d.max} people to their team.</p><button className="btn primary" onClick={() => setMk(true)}><Icon name="plus" />Add mentor</button></div>
      ) : (
        <div className="mm">
          <nav className="mm-list" aria-label="Mentors">
            {d.mentors.map(x => (
              <button key={x.id} type="button" className={'mm-m' + (sel === x.id ? ' on' : '')} onClick={() => setSel(x.id)} aria-current={sel === x.id}>
                <Av name={x.name} size={42} />
                <span className="mm-mi"><b>{x.name}</b><small>{x.department || x.role || 'Mentor'}</small>
                  <span className="mm-mini"><i style={{ width: (x.team.length / d.max) * 100 + '%' }} className={x.team.length >= d.max ? 'full' : ''} /></span></span>
                <span className="mm-cnt">{x.team.length}<small>/{d.max}</small></span>
              </button>))}
            <button type="button" className={'mm-m free' + (sel === 'free' ? ' on' : '')} onClick={() => setSel('free')}>
              <span className="mm-av ghost"><Icon name="user" /></span><span className="mm-mi"><b>No mentor yet</b><small>Employees not in any team</small></span><span className={'mm-cnt' + (free.length ? ' warn' : '')}>{free.length}</span>
            </button>
          </nav>

          <section className="mm-detail">
            {sel === 'free' ? (
              <div className="panel mm-pane">
                <header className="mm-h"><div><h2>Employees without a mentor</h2><p>Open a mentor on the left, then add these people to their team.</p></div></header>
                {!free.length ? <p className="mm-none">Everyone is in a team. 🎉</p> : <ul className="mm-rows">{free.map(p => <li key={p.id}><Av name={p.name} /><div><b>{p.name}</b><small>{sub(p)}</small></div>{!p.login && <span className="mm-tag">No login</span>}</li>)}</ul>}
              </div>
            ) : m && (
              <>
                <div className="panel mm-pane">
                  <header className="mm-h">
                    <Av name={m.name} size={54} />
                    <div><h2>{m.name}</h2><p>{m.department || m.role || 'Mentor'}{m.phone ? ' · ' + m.phone : ''}</p></div>
                    <button type="button" className="btn sm" disabled={busy} onClick={async () => (await ui.confirm(`Remove ${m.name} as mentor? Their team will be unassigned. The team group chat stays.`, 'Remove mentor')) && run(() => api('POST', `mentors/${m.id}/mentor`, { on: false }), 'Mentor removed')}>Remove mentor</button>
                  </header>
                  <div className="mm-cap"><div><b>{m.team.length} of {d.max}</b> team members{m.team.length >= d.max && <em className="mm-full">Team is full</em>}</div>
                    <div className="mm-bar"><i style={{ width: Math.min(100, (m.team.length / d.max) * 100) + '%' }} className={m.team.length >= d.max ? 'full' : ''} /></div></div>
                </div>

                <div className="mm-two">
                  <div className="panel mm-pane">
                    <h3 className="mm-t">Team members <span>{m.team.length}</span></h3>
                    {!m.team.length ? <div className="mm-none"><Icon name="team" /><b>No one in this team yet</b><p>Pick people from “Add people” and save.</p></div> : (
                      <ul className="mm-rows">{m.team.map(t => (
                        <li key={t.id}><Av name={t.name} /><div><b>{t.name}</b><small>{sub(t)}</small></div>
                          {t.overdue > 0 && <span className="mm-tag red">{t.overdue} late</span>}{t.open > 0 && <span className="mm-tag blue">{t.open} open</span>}
                          <button type="button" className="mm-x" aria-label={`Remove ${t.name} from team`} title="Remove from team" disabled={busy} onClick={() => saveTeam(m, m.team.filter(x => x.id !== t.id).map(x => x.id), `${t.name} removed from the team`)}><Icon name="x" /></button></li>))}</ul>)}
                  </div>

                  <div className="panel mm-pane">
                    <h3 className="mm-t">Add people <span>{slots > 0 ? `${slots} spot${slots === 1 ? '' : 's'} left` : 'full'}</span></h3>
                    {slots <= 0 ? <p className="mm-none">This team has {d.max} members. Remove someone to add a new person.</p> : <>
                      <div className="mm-tools"><label className="mm-search"><Icon name="search" /><input placeholder="Search by name or role" aria-label="Search employees" value={q} onChange={e => setQ(e.target.value)} /></label>
                        <select aria-label="Filter" value={flt} onChange={e => setFlt(e.target.value)}><option value="all">Everyone</option><option value="free">No mentor</option><option value="other">In another team</option></select></div>
                      {cand.some(p => p.login) && <div className="mm-sel"><small>{cand.length} {cand.length === 1 ? 'person' : 'people'}</small>
                        {pick.length ? <button type="button" className="mm-link" onClick={() => setPick([])}>Clear selection ({pick.length})</button>
                          : <button type="button" className="mm-link" onClick={() => setPick(cand.filter(p => p.login).slice(0, slots).map(p => p.id))}>{cand.filter(p => p.login).length <= slots ? 'Select all' : `Select first ${slots}`}</button>}</div>}
                      {!cand.length ? <p className="mm-none">{q || flt !== 'all' ? 'No one matches.' : 'No other employees found.'}</p> : (
                        <ul className="mm-rows pick">{cand.map(p => (
                          <li key={p.id}><label className={(pick.includes(p.id) ? 'on ' : '') + (!p.login ? 'dis' : '')}>
                            <input type="checkbox" disabled={!p.login || (!pick.includes(p.id) && pick.length >= slots)} checked={pick.includes(p.id)} onChange={() => toggle(p.id)} />
                            <Av name={p.name} size={34} /><span><b>{p.name}</b><small>{sub(p)}</small></span>
                            {!p.login ? <span className="mm-tag">No login</span> : p.lead_id ? <span className="mm-tag amber" title="Will move to this team">With {String(mentorName[p.lead_id] || 'another mentor').split(' ')[0]}</span> : <span className="mm-tag green">Free</span>}</label></li>))}</ul>)}
                      <div className="mm-bottom"><small>{moving > 0 ? `${moving} will move from another team.` : 'Only employees with a login can be added.'}</small>
                        <button type="button" className="btn primary" disabled={!pick.length || busy} onClick={addPicked}>{busy ? 'Saving…' : pick.length ? `Add ${pick.length} to team` : 'Add to team'}</button></div></>}
                  </div>
                </div>
              </>)}
          </section>
        </div>)}

      {mk && (
        <div className="mm-bg" onMouseDown={e => e.target === e.currentTarget && setMk(false)}>
          <div className="mm-modal" role="dialog" aria-modal="true" aria-label="Add mentor">
            <header><b>Add a mentor</b><button type="button" className="mm-x" aria-label="Close" onClick={() => setMk(false)}><Icon name="x" /></button></header>
            <p>Choose an employee. They need a login to use the mentor panel.</p>
            <label className="mm-search"><Icon name="search" /><input autoFocus placeholder="Search employee" aria-label="Search employee" value={mq} onChange={e => setMq(e.target.value)} /></label>
            <ul className="mm-rows pick">{!makeList.length ? <li className="mm-none">No employee with a login found.</li> : makeList.map(c => (
              <li key={c.id}><button type="button" className="mm-choose" disabled={busy} onClick={() => run(async () => { await api('POST', `mentors/${c.id}/mentor`, { on: true }); setMk(false); setSel(c.id); }, `${c.name} is now a mentor`)}>
                <Av name={c.name} size={34} /><span><b>{c.name}</b><small>{sub(c)}</small></span><span className="mm-tag blue">Make mentor</span></button></li>))}</ul>
          </div>
        </div>)}
    </>);
}
