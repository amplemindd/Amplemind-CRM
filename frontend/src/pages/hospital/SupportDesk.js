import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../../api';
import { Hero, Panel, Row, Stat } from './DeskUI';
import { useUI } from '../../components/UI';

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
  const ICONS = ['users', 'box', 'grid', 'check', 'bell'];
  const none = text => <p className="muted">{text}</p>;
  return (
    <div className="sd">
      <Hero title={`Welcome, ${name}`} sub="Staff dashboard: patient support and ward work" />
      <div className="sd-stats">
        {d.cards.map(([l, n, k], i) => <Stat key={l} i={i} icon={ICONS[i]} label={l} value={n} to={to(`hms/${k}`)} />)}
      </div>
      <div className="sd-grid">
        <Panel title="My tasks" to={to('tasks')}>
          {tasks.length ? tasks.map(t => <Row key={t.id} main={t.title} tag={t.status} />) : none('No pending tasks')}
        </Panel>
        <Panel title="Assigned patients" to={to('hms/support')}>
          {d.patients.length ? d.patients.map(p => <Row key={p.id} main={p.patient} sub={`${p.room} · ${p.type}`} tag={p.status} />) : none('No patients assigned')}
        </Panel>
        <Panel title="Service requests" to={to('hms/service')}>
          {d.requests.length ? d.requests.map(r => <Row key={r.id} main={r.title} sub={r.room} tag={r.priority} tone={r.priority} />) : none('No open requests')}
        </Panel>
        <Panel title="My attendance" to={to('attendance')}>
          <Row main="Today" tag={now && now.check_in ? 'Present' : 'Not marked'} tone={now && now.check_in ? 'Low' : 'Medium'} />
        </Panel>
      </div>
    </div>
  );
}
