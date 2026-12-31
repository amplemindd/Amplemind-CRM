import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../api';
import PageHead from '../../components/PageHead';
import { useUI } from '../../components/UI';
import './support.css';

export default function SupportDesk({ name }) {
  const ui = useUI();
  const { slug } = useParams();
  const [d, setD] = useState({ cards: [], patients: [], requests: [] });
  const [tasks, setTasks] = useState([]);
  const [att, setAtt] = useState(null);
  useEffect(() => {
    const fail = e => ui.toast(e.message, 'err');
    api('GET', 'hms/support-dashboard').then(setD).catch(fail);
    api('GET', 'my/tasks').then(t => setTasks(t.filter(x => x.status !== 'Done').slice(0, 6))).catch(fail);
    api('GET', 'my/attendance').then(setAtt).catch(() => {});
  }, [ui]);
  const now = att && att.today;
  const to = p => `/${slug}/${p}`;
  const box = (title, link, rows, empty) => (
    <section className="card">
      <div className="sd-head"><b>{title}</b><Link to={to(link)}>View all</Link></div>
      {rows.length ? rows : <p className="muted">{empty}</p>}
    </section>
  );
  return (
    <div className="sd">
      <PageHead title={`Welcome, ${name}`} desc="Staff dashboard (support and operations)" />
      <div className="sd-cards">
        {d.cards.map(([l, n, k]) => <Link key={l} to={to(`hms/${k}`)} className="card"><span>{l}</span><b>{n}</b></Link>)}
      </div>
      <div className="sd-grid">
        {box('My tasks', 'tasks', tasks.map(t => <p key={t.id}><span>{t.title}</span><em>{t.status}</em></p>), 'No pending tasks')}
        {box('Assigned patients', 'hms/support', d.patients.map(p => <p key={p.id}><span>{p.patient} · {p.room} · {p.type}</span><em>{p.status}</em></p>), 'No patients assigned')}
        {box('Service requests', 'hms/service', d.requests.map(r => <p key={r.id}><span>{r.title} · {r.room}</span><em className={`sd-${r.priority}`}>{r.priority}</em></p>), 'No open requests')}
        {box('My attendance', 'attendance', [<p key="a"><span>Today</span><em>{now && now.check_in ? 'Present' : 'Not marked'}</em></p>], '')}
      </div>
    </div>
  );
}
