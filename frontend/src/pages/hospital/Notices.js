import { useEffect, useState } from 'react';
import { api } from '../../api';

export default function Notices() {
  const [list, setList] = useState([]);
  useEffect(() => { api('GET', 'my/announcements').then(setList).catch(() => {}); }, []);
  if (!list.length) return null;
  return (
    <details className="card">
      <summary>Notices from admin ({list.length})</summary>
      {list.map(n => <p key={n.id}><b>{n.title}</b> {n.message || n.body}</p>)}
    </details>
  );
}
