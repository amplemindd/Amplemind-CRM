import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api';
import { useAuth } from '../../components/AuthContext';
import Icon from '../../components/Icon';
import { useLive } from '../../components/LiveProvider';
import PageHead from '../../components/PageHead';
import { useUI } from '../../components/UI';
import { daysFrom, fmtDate, today } from '../../utils';
import './mentor.css';

const Av = ({ name }) => <span className="mt-av">{String(name || '?')[0].toUpperCase()}</span>;
const PRI = { High: 'red', Medium: 'amber', Low: 'gray' }, ST = { Open: 'amber', 'In Progress': 'blue', Done: 'green' };

function TaskModal({ team, preset, close, saved }) {
  const ui = useUI();
  const [f, setF] = useState({ title: '', description: '', priority: 'Medium', deadline: today(), deadline_time: '' }), [who, setWho] = useState(preset ? [preset] : []), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const k = n => ({ value: f[n], onChange: e => setF({ ...f, [n]: e.target.value }) });
  const submit = async e => {
    e.preventDefault(); setErr('');
    if (!who.length) return setErr('Choose at least one team member');
    setBusy(true);
    try { const r = await api('POST', 'team/tasks', { ...f, employee_ids: who }); ui.toast(`Task given to ${r.count} ${r.count === 1 ? 'person' : 'people'}`); saved(); } catch (x) { setErr(x.message); setBusy(false); }
  };
  return (
    <div className="mt-modal-bg" onMouseDown={e => e.target === e.currentTarget && close()}>
      <div className="mt-modal" role="dialog" aria-modal="true" aria-label="Give a task">
        <header><b>Give a task</b><button type="button" className="btn icon" aria-label="Close" onClick={close}><Icon name="x" /></button></header>
        <form onSubmit={submit}>
          <div className="mt-mb">
            <label>Task title *<input required maxLength={250} autoFocus placeholder="e.g. Prepare weekly report" {...k('title')} /></label>
            <label>Details<textarea rows="3" placeholder="What exactly should be done?" {...k('description')} /></label>
            <div className="row2">
              <label>Priority<select {...k('priority')}><option>High</option><option>Medium</option><option>Low</option></select></label>
              <label>Deadline<input type="date" min={today()} {...k('deadline')} /></label>
            </div>
            <label>Deadline time (optional)<input type="time" {...k('deadline_time')} /></label>
            <div><b style={{ fontSize: 13 }}>Give to *</b>
              <div className="mt-who" style={{ marginTop: 6 }}>
                <label className={who.length === team.length ? 'on' : ''}><input type="checkbox" checked={who.length === team.length} onChange={e => setWho(e.target.checked ? team.map(t => t.id) : [])} />Everyone</label>
                {team.map(t => <label key={t.id} className={who.includes(t.id) ? 'on' : ''}><input type="checkbox" checked={who.includes(t.id)} onChange={e => setWho(w => (e.target.checked ? [...w, t.id] : w.filter(x => x !== t.id)))} />{t.name}</label>)}
              </div></div>
            {err && <p className="mt-err" role="alert">{err}</p>}
          </div>
          <footer><button type="button" className="btn" onClick={close}>Cancel</button><button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Give task'}</button></footer>
        </form>
      </div>
    </div>);
}

// Mentor (Team leader) ka panel: team, uske task, chat
export default function MyTeam() {
  const ui = useUI(), nav = useNavigate(), { slug } = useParams(), { user } = useAuth(), { startCall, inCall } = useLive();
  const [d, setD] = useState(null), [tasks, setTasks] = useState(null), [err, setErr] = useState(''), [tab, setTab] = useState('team'), [modal, setModal] = useState(null), [flt, setFlt] = useState({ who: '', st: 'active' });
  const load = useCallback(() => { api('GET', 'team/overview').then(setD).catch(e => setErr(e.message)); api('GET', 'team/tasks').then(setTasks).catch(() => setTasks([])); }, []);
  useEffect(() => { load(); const t = setInterval(() => !document.hidden && load(), 30000); return () => clearInterval(t); }, [load]);

  const chat = async id => {
    try { const r = await api('POST', 'tc/rooms', { kind: 'dm', with: 'employee:' + id }); nav(`/${slug}/chat?room=${r.id}`); } catch (e) { ui.toast(e.message, 'err'); }
  };
  const teamChat = async () => {
    try { const rooms = await api('GET', 'tc/rooms'), r = rooms.find(x => x.team); r ? nav(`/${slug}/chat?room=${r.id}`) : nav(`/${slug}/chat`); } catch (e) { ui.toast(e.message, 'err'); }
  };
  const call = (t, video) => { if (inCall) return ui.toast('You are already on a call', 'err'); startCall({ employee_id: user.id, peer_id: t.id, name: t.name, video }); };
  const upd = (t, body, ok) => api('PUT', `team/tasks/${t.id}`, body).then(() => { if (ok) ui.toast(ok); load(); }).catch(e => ui.toast(e.message, 'err'));

  if (!d) return <p className="muted">{err || 'Loading…'}</p>;
  const shown = (tasks || []).filter(t => (!flt.who || String(t.employee_id) === flt.who) && (flt.st === 'all' || (flt.st === 'active' ? t.status !== 'Done' : t.status === 'Done')));
  const late = t => t.status !== 'Done' && t.deadline && daysFrom(t.deadline.slice(0, 10)) < 0;

  return (
    <>
      <PageHead title="My team" desc="You are the mentor of this team. Give tasks, track their work and talk to them.">
        <div className="mt-acts"><button className="btn" onClick={teamChat}><Icon name="chat" />Team group chat</button><button className="btn primary" disabled={!d.team.length} onClick={() => setModal({})}><Icon name="plus" />Give task</button></div>
      </PageHead>
      {!d.team.length ? <div className="panel empty"><Icon name="team" /><h3>No team members yet</h3><p>Your admin will add up to 12 employees to your team.</p></div> : <>
        <div className="mt-kpis">
          <div className="panel mt-kpi"><small>Team size</small><b>{d.team.length}</b></div>
          <div className="panel mt-kpi"><small>Present today</small><b>{d.total.present} / {d.team.length}</b></div>
          <div className="panel mt-kpi"><small>Open tasks</small><b>{d.total.open}</b></div>
          <div className={'panel mt-kpi' + (d.total.overdue ? ' warn' : '')}><small>Overdue</small><b>{d.total.overdue}</b></div>
        </div>
        <div className="mt-tabs" role="tablist">{[['team', 'Team'], ['tasks', `Tasks${tasks ? ' (' + tasks.filter(t => t.status !== 'Done').length + ')' : ''}`]].map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>

        {tab === 'team' ? (
          <div className="mt-people">{d.team.map(t => (
            <section className="panel mt-p" key={t.id}>
              <header><Av name={t.name} /><div><b>{t.name}</b><small>{t.department || t.role || 'Employee'}</small></div>
                {t.today ? <span className="mt-att in" title="Checked in today">In {t.today.in}{t.today.out ? ' · Out ' + t.today.out : ''}</span> : <span className="mt-att out">Not in yet</span>}</header>
              <div className="mt-nums"><div><b>{t.open}</b><span>Open</span></div><div className={t.overdue ? 'bad' : ''}><b>{t.overdue}</b><span>Overdue</span></div><div><b>{t.done}</b><span>Done this month</span></div></div>
              <div className="mt-acts">
                <button className="btn sm primary" onClick={() => setModal({ preset: t.id })}><Icon name="plus" />Task</button>
                <button className="btn sm" onClick={() => chat(t.id)}><Icon name="chat" />Message</button>
                {t.login && <><button className="btn sm" onClick={() => call(t, false)} aria-label={`Call ${t.name}`}><Icon name="phone" />Call</button><button className="btn sm" onClick={() => call(t, true)} aria-label={`Video call ${t.name}`}><Icon name="video" />Video</button></>}
                <button className="btn sm" onClick={() => { setFlt({ who: String(t.id), st: 'active' }); setTab('tasks'); }}>Tasks</button>
              </div>
            </section>))}</div>
        ) : (
          <>
            <div className="mt-tabs">
              <select aria-label="Team member" style={{ height: 36, borderRadius: 99, border: '1px solid var(--line)', padding: '0 12px', font: 'inherit', background: 'var(--surface)' }} value={flt.who} onChange={e => setFlt({ ...flt, who: e.target.value })}><option value="">All members</option>{d.team.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
              {[['active', 'Active'], ['done', 'Done'], ['all', 'All']].map(([k, l]) => <button key={k} className={flt.st === k ? 'on' : ''} onClick={() => setFlt({ ...flt, st: k })}>{l}</button>)}
            </div>
            {tasks === null ? <p className="muted">Loading…</p> : !shown.length ? <div className="panel empty"><Icon name="tasks" /><h3>No tasks here</h3><p>Tap “Give task” to assign work to your team.</p></div> : (
              <div className="mt-tasks">{shown.map(t => (
                <section className={'panel mt-t' + (t.status === 'Done' ? ' done' : '')} key={t.id}>
                  <div><b>{t.title}</b><span><span className={'pill ' + (PRI[t.priority] || 'gray')}>{t.priority}</span> <span className={'pill ' + (ST[t.status] || 'gray')}>{t.status}</span></span></div>
                  {t.description && <p>{t.description}</p>}
                  <footer><span><Icon name="user" /> {t.employee}</span>{t.deadline && <span style={{ color: late(t) ? 'var(--red)' : undefined, fontWeight: late(t) ? 800 : 500 }}>Due {fmtDate(t.deadline)}{t.deadline_time ? ' ' + t.deadline_time : ''}{late(t) ? ' · overdue' : ''}</span>}{t.remark && <span>Note: {t.remark}</span>}
                    <span style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
                      <select aria-label="Status" value={t.status} onChange={e => upd(t, { status: e.target.value }, 'Status updated')}><option>Open</option><option>In Progress</option><option>Done</option></select>
                      <button className="btn icon" aria-label="Delete task" onClick={async () => (await ui.confirm(`Delete “${t.title}”? The admin can restore it for 30 days.`)) && api('DELETE', `team/tasks/${t.id}`).then(() => { ui.toast('Task deleted'); load(); }).catch(e => ui.toast(e.message, 'err'))}><Icon name="trash" /></button></span></footer>
                </section>))}</div>)}
          </>)}
      </>}
      {modal && <TaskModal team={d.team} preset={modal.preset} close={() => setModal(null)} saved={() => { setModal(null); setTab('tasks'); setFlt({ who: '', st: 'active' }); load(); }} />}
    </>);
}
