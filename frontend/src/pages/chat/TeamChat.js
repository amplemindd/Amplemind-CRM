import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../../api';
import { useAuth } from '../../components/AuthContext';
import Icon from '../../components/Icon';
import { useLive } from '../../components/LiveProvider';
import { useUI } from '../../components/UI';
import { fileToDataUrl, fmtTime, toDate } from '../../utils';
import './chat.css';

const REACTS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
const EMOJIS = '😀 😁 😂 🤣 😊 😍 😘 😎 🤔 😅 😢 😭 😡 👍 👎 👏 🙏 💪 🎉 🔥 ❤️ 💯 ✅ ❌ 👌 🙌 🤝 👀 ⭐ 🚀 ☕ 🎂 📌 📎 📞 ⏰'.split(' ');
const MAX_FILE = 3.5 * 1024 * 1024, MAX_REC = 180;
const COLORS = ['#0f766e', '#2557d6', '#a8326a', '#b45309', '#6d3fc0', '#0e7490', '#b3261e', '#4d7c0f'];
const colorOf = s => { let h = 0; String(s || '').split('').forEach(c => { h = (h * 31 + c.charCodeAt(0)) >>> 0; }); return COLORS[h % COLORS.length]; };
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
// Lamba dabane (hold) par select: touch + right-click dono
const lp = { t: 0, id: 0 };
const press = fn => ({ onTouchStart: () => { clearTimeout(lp.id); lp.id = setTimeout(() => { lp.t = Date.now(); fn(); }, 450); }, onTouchEnd: () => clearTimeout(lp.id), onTouchMove: () => clearTimeout(lp.id), onTouchCancel: () => clearTimeout(lp.id), onContextMenu: e => { e.preventDefault(); lp.t = Date.now(); fn(); } });
const justHeld = () => Date.now() - lp.t < 700;
const readAsDataUrl = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(new Error('Could not read this file')); r.readAsDataURL(f); });

const dayLabel = s => {
  const d = toDate(s); if (!d || isNaN(d)) return '';
  const t = new Date(), y = new Date(); y.setDate(t.getDate() - 1);
  return d.toDateString() === t.toDateString() ? 'Today' : d.toDateString() === y.toDateString() ? 'Yesterday' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
};
const listTime = s => { const d = toDate(s); if (!d || isNaN(d)) return ''; return dayLabel(s) === 'Today' ? fmtTime(s) : dayLabel(s) === 'Yesterday' ? 'Yesterday' : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }); };
const seenText = p => (p.online ? 'online' : p.last_seen ? 'last seen ' + (dayLabel(p.last_seen) === 'Today' ? 'today at ' : dayLabel(p.last_seen) === 'Yesterday' ? 'yesterday at ' : dayLabel(p.last_seen) + ' ') + fmtTime(p.last_seen) : 'offline');

// Profile photo lazy aati hai (list halki rehti hai), phir cache me
const photos = new Map();
const getPhoto = key => {
  if (!photos.has(key)) photos.set(key, api('GET', `tc/photo/${key.replace(':', '/')}`).then(r => r.data || null).catch(() => { photos.delete(key); return null; }));
  return photos.get(key);
};
function Avatar({ name, group, size = 44, online, pkey, photo }) {
  const [src, setSrc] = useState(null);
  useEffect(() => { if (!pkey || !photo || group) { setSrc(null); return undefined; } let ok = true; getPhoto(pkey).then(d => ok && setSrc(d)); return () => { ok = false; }; }, [pkey, photo, group]);
  return (
    <span className="tc-av" style={{ width: size, height: size, background: group ? '#64708a' : colorOf(name), fontSize: size * 0.4 }}>
      {group ? <Icon name="team" /> : String(name || '?')[0].toUpperCase()}
      {src && <img className="tc-avimg" src={src} alt="" />}
      {online && <i className="tc-on-dot" />}
    </span>);
}

// Photo / voice / document ek baar server se aate hain, phir cache
const cache = new Map();
const getFile = id => {
  if (!cache.has(id)) {
    if (cache.size > 50) cache.delete(cache.keys().next().value);
    cache.set(id, api('GET', `tc/messages/${id}/file`).catch(e => { cache.delete(id); throw e; }));
  }
  return cache.get(id);
};

function Voice({ src, secs }) {
  const au = useRef();
  const [on, setOn] = useState(false), [t, setT] = useState(0), [d, setD] = useState(secs || 0);
  const sync = () => { const a = au.current; if (!a) return; setT(a.currentTime); if (isFinite(a.duration) && a.duration > 0) setD(a.duration); };
  return (
    <div className="tc-voice">
      <button type="button" aria-label={on ? 'Pause' : 'Play voice message'} disabled={!src} onClick={() => { const a = au.current; if (a) (on ? a.pause() : a.play().catch(() => {})); }}><Icon name={on ? 'pause' : 'play'} /></button>
      <div><input type="range" min="0" max="1000" aria-label="Seek" disabled={!src} value={d ? Math.min(1000, Math.round((t / d) * 1000)) : 0} onChange={e => { const a = au.current; if (a && d) a.currentTime = (e.target.value / 1000) * d; }} />
        <small>{on || t > 0 ? mmss(t) : d ? mmss(d) : '0:00'}</small></div>
      <audio ref={au} src={src || undefined} preload="metadata" hidden onLoadedMetadata={sync} onTimeUpdate={sync} onPlay={() => setOn(true)} onPause={() => setOn(false)} onEnded={() => { setOn(false); setT(0); }} />
    </div>);
}

function Att({ m, onOpen, onMedia }) {
  const [f, setF] = useState(null), [err, setErr] = useState(false);
  const auto = m.attach_type !== 'file';
  useEffect(() => { if (!auto) return undefined; let ok = true; getFile(m.id).then(r => ok && setF(r)).catch(() => ok && setErr(true)); return () => { ok = false; }; }, [m.id, auto]);
  if (m.attach_type === 'image') return f ? <img className="tc-img" src={f.data} alt="Shared" onLoad={onMedia} onClick={() => onOpen(f.data)} /> : <div className="tc-imgph">{err ? 'Photo unavailable' : <Icon name="image" />}</div>;
  if (m.attach_type === 'audio') return <Voice src={f && f.data} secs={Number(m.attach_name) || 0} />;
  return (
    <button type="button" className="tc-doc" onClick={async () => { try { const r = await getFile(m.id); const a = document.createElement('a'); a.href = r.data; a.download = r.name || 'document'; document.body.appendChild(a); a.click(); a.remove(); } catch (e) { setErr(true); } }}>
      <Icon name="file" /><span>{err ? 'Unavailable' : m.attach_name || 'Document'}</span><Icon name="download" />
    </button>);
}

const previewOf = m => (m.deleted ? 'Deleted message' : m.attach_type === 'image' ? '📷 Photo' : m.attach_type === 'audio' ? '🎤 Voice message' : m.attach_type === 'file' ? '📎 Document' : m.body);

function ForwardPick({ close, onSend }) {
  const [rooms, setRooms] = useState(null), [sel, setSel] = useState([]), [busy, setBusy] = useState(false);
  useEffect(() => { api('GET', 'tc/rooms').then(setRooms).catch(() => setRooms([])); }, []);
  return (
    <div className="tc-modal-bg" onMouseDown={e => e.target === e.currentTarget && close()}>
      <div className="tc-modal" role="dialog" aria-modal="true" aria-label="Forward to">
        <header><b>Forward to…</b><button type="button" className="tc-ib" aria-label="Close" onClick={close}><Icon name="x" /></button></header>
        <div className="tc-plist big">{rooms === null ? <p className="tc-empty">Loading…</p> : !rooms.length ? <p className="tc-empty">No chats yet.</p> : rooms.filter(r => !r.blocked).map(r => (
          <label className="tc-person" key={r.id}><input type="checkbox" checked={sel.includes(r.id)} onChange={e => setSel(s => (e.target.checked ? [...s, r.id] : s.filter(x => x !== r.id)))} /><Avatar pkey={r.other} photo={r.has_photo} name={r.name} group={r.is_group} size={40} /><span><b>{r.name}</b><small>{r.is_group ? 'Group' : 'Chat'}</small></span></label>))}</div>
        <footer><button type="button" className="btn" onClick={close}>Cancel</button><button type="button" className="btn primary" disabled={!sel.length || busy} onClick={async () => { setBusy(true); await onSend(sel); setBusy(false); }}>{busy ? 'Sending…' : `Forward${sel.length ? ' (' + sel.length + ')' : ''}`}</button></footer>
      </div>
    </div>);
}

/* ------------------------------------------------------------------ Conversation */
function Conversation({ roomId, meKey, user, onBack, onChanged, onOpenRoom }) {
  const ui = useUI(), { startCall, inCall } = useLive();
  const [info, setInfo] = useState(null), [msgs, setMsgs] = useState(null), [reads, setReads] = useState({}), [typing, setTyping] = useState([]), [more, setMore] = useState(false);
  const [text, setText] = useState(''), [reply, setReply] = useState(null), [edit, setEdit] = useState(null), [pend, setPend] = useState(null), [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState(null), [emoji, setEmoji] = useState(false), [att, setAtt] = useState(false), [big, setBig] = useState(null), [rec, setRec] = useState(null), [panel, setPanel] = useState(false);
  const box = useRef(), R = useRef({ last: 0, since: '', stick: true, typed: 0, rec: null }).current;
  const gal = useRef(), camIn = useRef(), docIn = useRef(), ta = useRef();
  const [selM, setSelM] = useState([]), [selMenu, setSelMenu] = useState(false), [fwdOpen, setFwdOpen] = useState(false), [pin, setPin] = useState(null);

  const loadInfo = useCallback(() => api('GET', `tc/rooms/${roomId}`).then(setInfo).catch(() => {}), [roomId]);
  const toBottom = () => { const b = box.current; if (b) b.scrollTop = b.scrollHeight; };

  const apply = useCallback((r, initial) => {
    R.since = r.now; setReads(r.reads || {}); setTyping(r.typing || []); setPin(r.pin || null);
    setMsgs(old => {
      let list = initial ? r.messages : [...(old || [])];
      if (!initial) {
        const have = new Set(list.map(x => x.id));
        r.messages.forEach(x => { if (!have.has(x.id)) list.push(x); });
        const chg = new Map((r.changed || []).map(x => [x.id, x]));
        if (chg.size) list = list.map(x => chg.get(x.id) || x);
      }
      R.last = list.length ? list[list.length - 1].id : R.last;
      return list;
    });
  }, [R]);

  // pehli baar load + har 2.5 sec me naye message (tab khula ho tab hi)
  useEffect(() => {
    let stop = false;
    R.last = 0; R.since = ''; R.stick = true; setMsgs(null); setInfo(null); setReply(null); setEdit(null); setText(''); setPend(null); setPanel(false); setSelM([]); setSelMenu(false); setPin(null);
    loadInfo();
    api('GET', `tc/rooms/${roomId}/messages`).then(r => { if (stop) return; setMore(!!r.more); apply(r, true); onChanged(); setTimeout(toBottom, 30); }).catch(e => ui.toast(e.message, 'err'));
    const tick = async () => {
      if (stop || document.hidden || R.busy || !R.last) return;
      R.busy = true;
      try {
        const r = await api('GET', `tc/rooms/${roomId}/messages?after=${R.last}&since=${encodeURIComponent(R.since)}`);
        if (stop) return;
        const had = r.messages.length > 0;
        apply(r, false);
        if (had) onChanged();
      } catch (e) { /* network, agli baar */ } finally { R.busy = false; }
    };
    const t = setInterval(tick, 2500);
    return () => { stop = true; clearInterval(t); };
  }, [roomId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (msgs && R.stick) setTimeout(toBottom, 20); }, [msgs, typing, R]);
  const onScroll = () => { const b = box.current; if (b) R.stick = b.scrollHeight - b.scrollTop - b.clientHeight < 100; };

  // Recording band karo agar chat badli / page chhoda
  useEffect(() => () => { const r = R.rec; if (r) { r.cancel = true; clearInterval(r.timer); if (r.mr.state !== 'inactive') r.mr.stop(); r.stream.getTracks().forEach(t => t.stop()); } }, [roomId, R]);

  const loadOlder = async () => {
    if (!msgs || !msgs.length) return;
    try {
      const r = await api('GET', `tc/rooms/${roomId}/messages?before=${msgs[0].id}&peek=1`);
      const b = box.current, h = b ? b.scrollHeight : 0;
      setMsgs(old => [...r.messages, ...old]); setMore(!!r.more);
      setTimeout(() => { if (b) b.scrollTop = b.scrollHeight - h; }, 20);
    } catch (e) { ui.toast(e.message, 'err'); }
  };

  const send = async (a, bodyText) => {
    const body = (bodyText === undefined ? text : bodyText).trim(), at = a || pend;
    if (busy) return;
    if (edit) {
      if (!body) return;
      setBusy(true);
      try { await api('PUT', `tc/messages/${edit.id}`, { body }); setEdit(null); setText(''); const r = await api('GET', `tc/rooms/${roomId}/messages?after=${R.last}&since=${encodeURIComponent(R.since)}`); apply(r, false); } catch (e) { ui.toast(e.message, 'err'); }
      setBusy(false); return;
    }
    if (!body && !at) return;
    setBusy(true);
    try {
      await api('POST', `tc/rooms/${roomId}/messages`, { body, reply_to: reply ? reply.id : undefined, ...(at ? { attach: at.data, attach_type: at.type, attach_name: at.name } : {}) });
      if (bodyText === undefined) { setText(''); if (ta.current) ta.current.style.height = 'auto'; }
      setPend(null); setReply(null); setAtt(false); setEmoji(false); R.stick = true;
      const r = await api('GET', `tc/rooms/${roomId}/messages?after=${R.last}&since=${encodeURIComponent(R.since)}`);
      apply(r, false); onChanged();
    } catch (e) { ui.toast(e.message, 'err'); }
    setBusy(false);
  };
  const sendRef = useRef(send); sendRef.current = send;

  const typed = v => {
    setText(v);
    if (Date.now() - R.typed > 3000 && v.trim()) { R.typed = Date.now(); api('POST', `tc/rooms/${roomId}/typing`).catch(() => {}); }
  };

  const pickImage = async e => { const f = e.target.files && e.target.files[0]; e.target.value = ''; setAtt(false); if (!f) return; try { setPend({ type: 'image', data: await fileToDataUrl(f, 1280, 0.8), name: f.name || 'photo.jpg' }); } catch (er) { ui.toast(er.message, 'err'); } };
  const pickDoc = async e => { const f = e.target.files && e.target.files[0]; e.target.value = ''; setAtt(false); if (!f) return; if (f.size > MAX_FILE) return ui.toast('File is too large (max 3.5 MB)', 'err'); try { setPend({ type: 'file', data: await readAsDataUrl(f), name: f.name }); } catch (er) { ui.toast(er.message, 'err'); } };

  const startRec = async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) return ui.toast('Voice recording is not supported here. Open the site on https.', 'err');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find(t => window.MediaRecorder.isTypeSupported(t));
      const mr = new window.MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 32000 } : undefined), chunks = [], r = { mr, stream, cancel: false, secs: 0, timer: null };
      mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
      mr.onstop = async () => {
        clearInterval(r.timer); stream.getTracks().forEach(t => t.stop()); R.rec = null; setRec(null);
        if (r.cancel || !chunks.length) return;
        try { sendRef.current({ type: 'audio', data: await readAsDataUrl(new Blob(chunks, { type: mr.mimeType || 'audio/webm' })), name: String(Math.max(1, r.secs)) }, ''); } catch (e) { ui.toast(e.message, 'err'); }
      };
      r.timer = setInterval(() => { r.secs += 1; setRec(r.secs); if (r.secs >= MAX_REC && mr.state !== 'inactive') mr.stop(); }, 1000);
      R.rec = r; setRec(0); mr.start();
    } catch (e) { ui.toast('Microphone permission is needed to record', 'err'); }
  };
  const stopRec = ok => { const r = R.rec; if (!r) return; r.cancel = !ok; if (r.mr.state !== 'inactive') r.mr.stop(); };

  const act = async (fn, okMsg) => { try { await fn(); if (okMsg) ui.toast(okMsg); const r = await api('GET', `tc/rooms/${roomId}/messages?after=${R.last}&since=${encodeURIComponent(R.since)}`); apply(r, false); } catch (e) { ui.toast(e.message, 'err'); } };
  const del = m => ui.confirm ? ui.confirm('Delete this message for everyone?', 'Delete').then(ok => ok && act(() => api('POST', `tc/messages/${m.id}/delete`))) : act(() => api('POST', `tc/messages/${m.id}/delete`));
  const call = video => {
    if (!info || !info.other) return;
    if (inCall) return ui.toast('You are already on a call', 'err');
    const [r, id] = info.other.split(':'), oid = Number(id);
    // admin -> employee: employee_id | employee -> admin: apna id | employee -> employee: peer_id
    const target = user.role === 'admin' ? { employee_id: oid } : r === 'admin' ? { employee_id: user.id } : { employee_id: user.id, peer_id: oid };
    startCall({ ...target, name: info.name, video });
  };

  // ---- Message select (hold) actions ----
  const selMsgs = (msgs || []).filter(m => selM.includes(m.id)), one = selMsgs.length === 1 ? selMsgs[0] : null;
  const canEdit = m => m.sender === meKey && !!m.body && !m.attach_type && !m.deleted && Date.now() - toDate(m.created_at).getTime() < 5 * 60 * 1000;
  const beginSel = m => { if (m.kind === 'system' || m.deleted) return; setSelM(s => (s.includes(m.id) ? s : [...s, m.id])); setMenu(null); };
  const toggleSel = m => { if (justHeld()) return; setSelM(s => (s.includes(m.id) ? s.filter(x => x !== m.id) : [...s, m.id])); };
  const clearSel = () => { setSelM([]); setSelMenu(false); };
  const doReply = () => { setReply(one); setEdit(null); clearSel(); if (ta.current) ta.current.focus(); };
  const doEdit = () => { setEdit(one); setReply(null); setText(one.body); clearSel(); if (ta.current) ta.current.focus(); };
  const doCopy = () => { const t = selMsgs.filter(m => m.body).map(m => m.body).join('\n'); clearSel(); if (!t) return ui.toast('Nothing to copy', 'err'); if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => ui.toast('Copied')).catch(() => ui.toast('Could not copy', 'err')); };
  const doPin = () => { const m = one; clearSel(); act(() => api('POST', `tc/rooms/${roomId}/pin`, { message_id: m.id }), 'Message pinned'); };
  const unpin = () => act(() => api('POST', `tc/rooms/${roomId}/pin`, { message_id: null }), 'Unpinned');
  const doDelete = async () => {
    const list = selMsgs.filter(m => m.sender === meKey || (info && info.me.is_admin)), n = selMsgs.length;
    if (!list.length) return ui.toast('You can delete only your own messages', 'err');
    const ok = ui.confirm ? await ui.confirm(`Delete ${n > 1 ? n + ' messages' : 'this message'} for everyone?`, 'Delete') : true;
    if (!ok) return;
    clearSel(); act(async () => { for (const m of list) await api('POST', `tc/messages/${m.id}/delete`); }, 'Deleted');
  };
  const doForward = async ids => {
    try { for (const m of selMsgs) await api('POST', `tc/messages/${m.id}/forward`, { rooms: ids }); ui.toast('Forwarded'); setFwdOpen(false); clearSel(); onChanged(); } catch (e) { ui.toast(e.message, 'err'); }
  };
  const toggleBlock = () => api('POST', `tc/rooms/${roomId}/block`, { blocked: false }).then(() => { loadInfo(); onChanged(); ui.toast('Unblocked'); }).catch(e => ui.toast(e.message, 'err'));

  const others = info ? info.members.filter(m => !m.me) : [];
  const minRead = others.length ? Math.min(...others.map(m => reads[m.key] || 0)) : 0;
  const nameOf = key => (info && (info.members.find(m => m.key === key) || {}).name) || '';
  const sub = !info ? '' : typing.length ? (info.is_group ? typing.join(', ') + ' typing…' : 'typing…') : info.is_group ? info.members.slice(0, 6).map(m => (m.me ? 'You' : m.name.split(' ')[0])).join(', ') + (info.members.length > 6 ? '…' : '') : others[0] ? seenText(others[0]) : '';
  const canSend = info && !(info.only_admins && !info.me.is_admin) && !info.me.blocked;
  let lastDay = '';

  return (
    <div className="tc-conv">
      {selM.length > 0 && (
        <header className="tc-head tc-sel">
          <button type="button" className="tc-ib" aria-label="Cancel selection" onClick={clearSel}><Icon name="x" /></button>
          <b className="tc-selc">{selM.length} selected</b><span className="tc-sp" />
          {one && <button type="button" className="tc-ib" aria-label="Reply" title="Reply" onClick={doReply}><Icon name="reply" /></button>}
          {one && canEdit(one) && <button type="button" className="tc-ib" aria-label="Edit" title="Edit (within 5 minutes)" onClick={doEdit}><Icon name="edit" /></button>}
          <button type="button" className="tc-ib" aria-label="Delete" title="Delete" onClick={doDelete}><Icon name="trash" /></button>
          <button type="button" className="tc-ib" aria-label="Forward" title="Forward" onClick={() => setFwdOpen(true)}><Icon name="forward" /></button>
          <span className="tc-dotw"><button type="button" className="tc-ib" aria-label="More" title="More" onClick={() => setSelMenu(v => !v)}><Icon name="dots" /></button>
            {selMenu && <div className="tc-menu r tc-selmenu">{one && <button type="button" onClick={doPin}><Icon name="pin" />Pin message</button>}<button type="button" onClick={doCopy}><Icon name="copy" />Copy message</button></div>}</span>
        </header>)}
      <header className="tc-head" hidden={selM.length > 0}>
        <button type="button" className="tc-ib tc-back" aria-label="Back to chats" onClick={onBack}><Icon name="back" /></button>
        <button type="button" className="tc-who" onClick={() => setPanel(true)} aria-label="Chat info">
          <Avatar pkey={others[0] && others[0].key} photo={info && !info.is_group && others[0] && others[0].has_photo} name={info ? info.name : ''} group={info && info.is_group} size={40} online={info && !info.is_group && others[0] && others[0].online} />
          <span><b>{info ? info.name : 'Loading…'}</b><small className={typing.length ? 'typing' : ''}>{sub}</small></span>
        </button>
        {info && !info.is_group && info.other && !(user.role === 'admin' && info.other.startsWith('admin:')) && <>
          <button type="button" className="tc-ib" aria-label="Voice call" title="Voice call" onClick={() => call(false)}><Icon name="phone" /></button>
          <button type="button" className="tc-ib" aria-label="Video call" title="Video call" onClick={() => call(true)}><Icon name="video" /></button></>}
        <button type="button" className="tc-ib" aria-label="Chat info" title="Info" onClick={() => setPanel(true)}><Icon name="info" /></button>
      </header>

      {pin && <div className="tc-pinned"><Icon name="pin" /><div><b>Pinned message</b><span>{pin.body || previewOf(pin)}</span></div><button type="button" className="tc-ib sm" aria-label="Unpin" title="Unpin" onClick={unpin}><Icon name="x" /></button></div>}
      <div className="tc-msgs" ref={box} onScroll={onScroll} onClick={() => { setMenu(null); setEmoji(false); }}>
        {more && <button type="button" className="tc-more" onClick={loadOlder}>Load older messages</button>}
        {msgs === null ? <p className="tc-empty">Loading…</p> : !msgs.length ? <p className="tc-empty">No messages yet. Say hello 👋</p> : msgs.map(m => {
          const day = dayLabel(m.created_at), head = day !== lastDay ? day : ''; lastDay = day;
          const mine = m.sender === meKey;
          const seen = mine && minRead >= m.id;
          return (
            <div key={m.id} className="tc-row-w">
              {head && <div className="tc-day"><span>{head}</span></div>}
              {m.kind === 'system' ? <div className="tc-sys"><span>{m.body}</span></div> : (
                <div className={'tc-row ' + (mine ? 'me' : 'them') + (selM.includes(m.id) ? ' sel' : '')} {...press(() => beginSel(m))} onClick={selM.length ? () => toggleSel(m) : undefined}>
                  <div className={'tc-bub' + (m.deleted ? ' del' : '') + (m.attach_type === 'image' ? ' img' : '')}>
                    {!mine && info && info.is_group && <b className="tc-sn" style={{ color: colorOf(m.sender_name) }}>{m.sender_name}</b>}
                    {m.fwd && !m.deleted && <small className="tc-fwd"><Icon name="forward" /> Forwarded</small>}
                    {m.reply && <div className="tc-quote"><b>{m.reply.sender_name || 'Message'}</b><span>{previewOf(m.reply) || 'Message'}</span></div>}
                    {m.deleted ? <p className="tc-deleted"><Icon name="x" /> This message was deleted</p> : <>
                      {m.attach_type && <Att m={m} onOpen={setBig} onMedia={() => R.stick && toBottom()} />}
                      {m.body && <p>{m.body}</p>}</>}
                    <span className="tc-meta">{m.edited && !m.deleted && <em>edited</em>}{fmtTime(m.created_at)}{mine && !m.deleted && <i className={'tc-tick' + (seen ? ' seen' : '')} title={seen ? 'Seen' : 'Sent'}>{seen ? '✓✓' : '✓'}</i>}</span>
                    {!m.deleted && <button type="button" className="tc-dd" aria-label="Message options" onClick={e => { e.stopPropagation(); setMenu(menu === m.id ? null : m.id); }}><Icon name="down" /></button>}
                    {Object.keys(m.reacts || {}).length > 0 && <div className="tc-reacts">{Object.entries(m.reacts).map(([e, who]) => <button type="button" key={e} className={who.includes(meKey) ? 'on' : ''} title={who.map(nameOf).filter(Boolean).join(', ')} onClick={() => act(() => api('POST', `tc/messages/${m.id}/react`, { emoji: e }))}>{e} {who.length}</button>)}</div>}
                    {menu === m.id && (
                      <div className={'tc-menu ' + (mine ? 'r' : 'l')} onClick={e => e.stopPropagation()}>
                        <div className="tc-rx">{REACTS.map(e => <button type="button" key={e} onClick={() => { setMenu(null); act(() => api('POST', `tc/messages/${m.id}/react`, { emoji: e })); }}>{e}</button>)}</div>
                        <button type="button" onClick={() => { setReply(m); setEdit(null); setMenu(null); if (ta.current) ta.current.focus(); }}><Icon name="reply" />Reply</button>
                        {m.body && <button type="button" onClick={() => { setMenu(null); navigator.clipboard && navigator.clipboard.writeText(m.body).then(() => ui.toast('Copied')).catch(() => {}); }}><Icon name="copy" />Copy</button>}
                        {canEdit(m) && <button type="button" onClick={() => { setEdit(m); setReply(null); setText(m.body); setMenu(null); if (ta.current) ta.current.focus(); }}><Icon name="edit" />Edit</button>}
                        {info && info.is_group && mine && <button type="button" onClick={() => { setMenu(null); const n = others.filter(o => (reads[o.key] || 0) >= m.id).map(o => o.name); ui.toast(n.length ? 'Seen by ' + n.join(', ') : 'Not seen yet'); }}><Icon name="eye" />Seen by</button>}
                        {(mine || (info && info.me.is_admin)) && <button type="button" className="dng" onClick={() => { setMenu(null); del(m); }}><Icon name="trash" />Delete</button>}
                      </div>)}
                  </div>
                </div>)}
            </div>);
        })}
        {typing.length > 0 && <div className="tc-row them"><div className="tc-bub tc-typing"><i /><i /><i /></div></div>}
      </div>

      {!canSend ? <div className="tc-locked">{info && info.me.blocked ? <>You blocked this contact. <button type="button" className="tc-link" onClick={toggleBlock}>Unblock</button></> : 'Only group admins can send messages in this group.'}</div> : <>
        {(reply || edit) && <div className="tc-bar"><Icon name={edit ? 'edit' : 'reply'} /><div><b>{edit ? 'Edit message' : 'Replying to ' + (reply.sender === meKey ? 'yourself' : reply.sender_name)}</b><span>{previewOf(edit || reply)}</span></div><button type="button" className="tc-ib" aria-label="Cancel" onClick={() => { setReply(null); setEdit(null); setText(''); }}><Icon name="x" /></button></div>}
        {pend && <div className="tc-bar pend">{pend.type === 'image' ? <img src={pend.data} alt="Selected" /> : <Icon name="file" />}<div><b>{pend.type === 'image' ? 'Photo' : pend.name}</b><span>Add a caption below, then send</span></div><button type="button" className="tc-ib" aria-label="Remove attachment" onClick={() => setPend(null)}><Icon name="x" /></button></div>}
        {emoji && <div className="tc-emoji" onClick={e => e.stopPropagation()}>{EMOJIS.map(e => <button type="button" key={e} onClick={() => { setText(t => t + e); if (ta.current) ta.current.focus(); }}>{e}</button>)}</div>}
        {att && <div className="tc-att" onClick={e => e.stopPropagation()}>
          <button type="button" onClick={() => gal.current.click()}><span style={{ background: '#6d3fc0' }}><Icon name="image" /></span>Photo</button>
          <button type="button" onClick={() => camIn.current.click()}><span style={{ background: '#a8326a' }}><Icon name="camera" /></span>Camera</button>
          <button type="button" onClick={() => docIn.current.click()}><span style={{ background: '#2557d6' }}><Icon name="file" /></span>Document</button></div>}
        {rec !== null ? (
          <div className="tc-in rec"><button type="button" className="tc-ib" aria-label="Cancel recording" onClick={() => stopRec(false)}><Icon name="trash" /></button><span className="tc-rdot" /><b>{mmss(rec)}</b><small>Recording…</small>
            <button type="button" className="tc-send" aria-label="Send voice message" onClick={() => stopRec(true)}><Icon name="send" /></button></div>
        ) : (
          <div className="tc-in">
            <button type="button" className="tc-ib" aria-label="Emoji" onClick={e => { e.stopPropagation(); setEmoji(v => !v); setAtt(false); }}><Icon name="smile" /></button>
            <button type="button" className="tc-ib" aria-label="Attach" onClick={e => { e.stopPropagation(); setAtt(v => !v); setEmoji(false); }}><Icon name="clip" /></button>
            <textarea ref={ta} rows={1} value={text} maxLength={4000} aria-label="Message" placeholder={pend ? 'Add a caption…' : 'Type a message'}
              onChange={e => { typed(e.target.value); e.target.style.height = 'auto'; e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px'; }}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !('ontouchstart' in window)) { e.preventDefault(); send(); } if (e.key === 'Escape') { setReply(null); setEdit(null); } }} />
            {text.trim() || pend ? <button type="button" className="tc-send" aria-label="Send" disabled={busy} onClick={() => send()}><Icon name="send" /></button>
              : <button type="button" className="tc-send" aria-label="Record voice message" disabled={busy} onClick={startRec}><Icon name="mic" /></button>}
          </div>)}
      </>}
      <input ref={gal} type="file" accept="image/*" hidden onChange={pickImage} />
      <input ref={camIn} type="file" accept="image/*" capture="environment" hidden onChange={pickImage} />
      <input ref={docIn} type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip" hidden onChange={pickDoc} />

      {big && <div className="tc-light" role="dialog" aria-modal="true" aria-label="Photo" onClick={() => setBig(null)}><img src={big} alt="Full size" /><button type="button" className="tc-ib" aria-label="Close" onClick={() => setBig(null)}><Icon name="x" /></button></div>}
      {fwdOpen && <ForwardPick close={() => setFwdOpen(false)} onSend={doForward} />}
      {panel && info && <InfoPanel info={info} meKey={meKey} user={user} close={() => setPanel(false)} reload={() => { loadInfo(); onChanged(); }} onGone={() => { setPanel(false); onChanged(true); }} onOpenRoom={onOpenRoom} />}
    </div>);
}

/* ------------------------------------------------------------------ Group / contact info */
function InfoPanel({ info, meKey, user, close, reload, onGone, onOpenRoom }) {
  const ui = useUI();
  const [people, setPeople] = useState(null), [adding, setAdding] = useState(false), [sel, setSel] = useState([]), [q, setQ] = useState('');
  const [name, setName] = useState(info.name), [desc, setDesc] = useState(info.description || '');
  const admin = info.me.is_admin, group = info.is_group;
  const run = async (fn, ok) => { try { await fn(); if (ok) ui.toast(ok); reload(); } catch (e) { ui.toast(e.message, 'err'); } };
  useEffect(() => { if (adding && !people) api('GET', 'tc/people').then(setPeople).catch(() => setPeople([])); }, [adding, people]);
  const inGroup = new Set(info.members.map(m => m.key));
  const avail = (people || []).filter(p => !inGroup.has(p.key) && p.name.toLowerCase().includes(q.toLowerCase()));
  const confirm = (msg, label, fn, ok) => ui.confirm(msg, label).then(y => y && run(fn, ok));
  const openDm = async m => { if (m.me) return; try { const r = await api('POST', 'tc/rooms', { kind: 'dm', with: m.key }); close(); onOpenRoom(r.id); } catch (e) { ui.toast(e.message, 'err'); } };
  return (
    <div className="tc-modal-bg" onMouseDown={e => e.target === e.currentTarget && close()}>
      <aside className="tc-info" role="dialog" aria-modal="true" aria-label="Chat info">
        <header><button type="button" className="tc-ib" aria-label="Close" onClick={close}><Icon name="x" /></button><b>{group ? 'Group info' : 'Contact info'}</b></header>
        <div className="tc-info-b">
          <div className="tc-info-top"><Avatar pkey={!group ? (info.members.find(m => !m.me) || {}).key : ''} photo={!group && (info.members.find(m => !m.me) || {}).has_photo} name={info.name} group={group} size={84} />
            {group && admin ? <input className="tc-name" value={name} maxLength={60} aria-label="Group name" onChange={e => setName(e.target.value)} onBlur={() => name.trim() && name !== info.name && run(() => api('PUT', `tc/rooms/${info.id}`, { name }), 'Name updated')} /> : <h2>{info.name}</h2>}
            <small>{group ? `${info.team ? 'Team group' : 'Group'} · ${info.members.length} members` : ''}</small></div>
          {group && <label className="tc-fld">Description{admin ? <textarea rows="2" maxLength={300} value={desc} placeholder="Add a group description" onChange={e => setDesc(e.target.value)} onBlur={() => desc !== (info.description || '') && run(() => api('PUT', `tc/rooms/${info.id}`, { description: desc }), 'Description updated')} /> : <p>{info.description || 'No description'}</p>}</label>}
          <div className="tc-sw"><span>Mute notifications</span><button type="button" role="switch" aria-checked={info.me.muted} className={info.me.muted ? 'on' : ''} onClick={() => run(() => api('POST', `tc/rooms/${info.id}/mute`, { muted: !info.me.muted }), info.me.muted ? 'Unmuted' : 'Muted')}><i /></button></div>
          {group && admin && <div className="tc-sw"><span>Only admins can send messages<small>Good for announcements</small></span><button type="button" role="switch" aria-checked={info.only_admins} className={info.only_admins ? 'on' : ''} onClick={() => run(() => api('PUT', `tc/rooms/${info.id}`, { only_admins: !info.only_admins }))}><i /></button></div>}

          {group && <div className="tc-sec"><div className="tc-sec-h"><b>{info.members.length} members</b>{admin && !info.team && <button type="button" className="tc-link" onClick={() => setAdding(v => !v)}><Icon name="userplus" />{adding ? 'Close' : 'Add'}</button>}</div>
            {adding && <div className="tc-add"><input placeholder="Search people" aria-label="Search people" value={q} onChange={e => setQ(e.target.value)} />
              <div className="tc-plist">{people === null ? <p className="tc-empty">Loading…</p> : !avail.length ? <p className="tc-empty">No one left to add.</p> : avail.map(p => <label key={p.key}><input type="checkbox" checked={sel.includes(p.key)} onChange={e => setSel(s => (e.target.checked ? [...s, p.key] : s.filter(x => x !== p.key)))} /><Avatar pkey={p.key} photo={p.has_photo} name={p.name} size={30} /><span>{p.name}<small>{p.department}</small></span></label>)}</div>
              <button type="button" className="btn primary sm" disabled={!sel.length} onClick={() => run(async () => { await api('POST', `tc/rooms/${info.id}/members`, { add: sel }); setSel([]); setAdding(false); }, 'Members added')}>Add {sel.length || ''} selected</button></div>}
            {info.members.map(m => (
              <div className="tc-mem" key={m.key}>
                <button type="button" className="tc-mem-b" onClick={() => openDm(m)} title={!m.me ? 'Send message' : ''}><Avatar pkey={m.key} photo={m.has_photo} name={m.name} size={38} online={m.online} />
                  <span><b>{m.name}{m.me ? ' (You)' : ''}</b><small>{[m.mentor ? 'Mentor' : '', m.title || m.department].filter(Boolean).join(' · ') || (m.online ? 'online' : '')}</small></span></button>
                {m.is_admin && <em className="tc-badge">Admin</em>}
                {admin && !m.me && !info.team && <div className="tc-mem-a">
                  <button type="button" className="tc-link" onClick={() => run(() => api('POST', `tc/rooms/${info.id}/admin`, { key: m.key, admin: !m.is_admin }))}>{m.is_admin ? 'Remove admin' : 'Make admin'}</button>
                  <button type="button" className="tc-link dng" onClick={() => confirm(`Remove ${m.name} from this group?`, 'Remove', () => api('POST', `tc/rooms/${info.id}/remove`, { key: m.key }), 'Removed')}>Remove</button></div>}
              </div>))}
            {info.team && <p className="tc-hint">Team members are managed by the admin in “Mentors & teams”.</p>}
          </div>}

          {!group && info.members.filter(m => !m.me).map(m => <div className="tc-sec" key={m.key}><div className="tc-sec-h"><b>About</b></div><p className="tc-hint" style={{ margin: 0 }}>{[m.mentor ? 'Mentor' : '', m.title, m.department].filter(Boolean).join(' · ') || '—'}<br />{seenText(m)}</p></div>)}

          {group && !info.team && <button type="button" className="tc-danger" onClick={() => confirm('Exit this group?', 'Exit', async () => { await api('POST', `tc/rooms/${info.id}/leave`); onGone(); }, 'You left the group')}><Icon name="logout" />Exit group</button>}
          {group && admin && (!info.team || user.role === 'admin') && <button type="button" className="tc-danger" onClick={() => confirm('Delete this group and all its messages for everyone? The admin can restore it for 30 days.', 'Delete group', async () => { await api('DELETE', `tc/rooms/${info.id}`); onGone(); }, 'Group deleted')}><Icon name="trash" />Delete group</button>}
        </div>
      </aside>
    </div>);
}

/* ------------------------------------------------------------------ New chat / new group */
function NewChat({ mode, user, close, onOpen }) {
  const ui = useUI();
  const [people, setPeople] = useState(null), [q, setQ] = useState(''), [sel, setSel] = useState([]), [name, setName] = useState(''), [desc, setDesc] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { api('GET', 'tc/people').then(setPeople).catch(() => setPeople([])); }, []);
  const list = (people || []).filter(p => (p.name + ' ' + p.department + ' ' + p.title).toLowerCase().includes(q.toLowerCase()));
  const startDm = async p => { try { const r = await api('POST', 'tc/rooms', { kind: 'dm', with: p.key }); onOpen(r.id); } catch (e) { ui.toast(e.message, 'err'); } };
  const create = async () => {
    if (!name.trim()) return ui.toast('Enter a group name', 'err');
    if (!sel.length) return ui.toast('Add at least one member', 'err');
    setBusy(true);
    try { const r = await api('POST', 'tc/rooms', { kind: 'group', name, description: desc, members: sel }); onOpen(r.id); } catch (e) { ui.toast(e.message, 'err'); setBusy(false); }
  };
  return (
    <div className="tc-modal-bg" onMouseDown={e => e.target === e.currentTarget && close()}>
      <div className="tc-modal" role="dialog" aria-modal="true" aria-label={mode === 'dm' ? 'New chat' : 'New group'}>
        <header><b>{mode === 'dm' ? 'New chat' : 'New group'}</b><button type="button" className="tc-ib" aria-label="Close" onClick={close}><Icon name="x" /></button></header>
        {mode === 'group' && <div className="tc-gf"><input placeholder="Group name" aria-label="Group name" value={name} maxLength={60} onChange={e => setName(e.target.value)} /><input placeholder="Description (optional)" aria-label="Description" value={desc} maxLength={300} onChange={e => setDesc(e.target.value)} /></div>}
        <div className="tc-search"><Icon name="search" /><input placeholder="Search people" aria-label="Search people" value={q} onChange={e => setQ(e.target.value)} /></div>
        {mode === 'group' && sel.length > 0 && <div className="tc-chips">{sel.map(k => { const p = people.find(x => x.key === k); return p && <button type="button" key={k} onClick={() => setSel(s => s.filter(x => x !== k))}>{p.name.split(' ')[0]} ✕</button>; })}</div>}
        <div className="tc-plist big">
          {people === null ? <p className="tc-empty">Loading…</p> : !list.length ? <p className="tc-empty">No one found.</p> : list.map(p => mode === 'dm'
            ? <button type="button" className="tc-person" key={p.key} onClick={() => startDm(p)}><Avatar pkey={p.key} photo={p.has_photo} name={p.name} size={40} online={p.online} /><span><b>{p.name}</b><small>{[p.mentor ? 'Mentor' : '', p.title || p.department].filter(Boolean).join(' · ')}</small></span></button>
            : <label className="tc-person" key={p.key}><input type="checkbox" checked={sel.includes(p.key)} onChange={e => setSel(s => (e.target.checked ? [...s, p.key] : s.filter(x => x !== p.key)))} /><Avatar pkey={p.key} photo={p.has_photo} name={p.name} size={40} online={p.online} /><span><b>{p.name}</b><small>{[p.mentor ? 'Mentor' : '', p.title || p.department].filter(Boolean).join(' · ')}</small></span></label>)}
        </div>
        {mode === 'group' && <footer><button type="button" className="btn" onClick={close}>Cancel</button><button type="button" className="btn primary" disabled={busy} onClick={create}>{busy ? 'Creating…' : `Create group${sel.length ? ' (' + sel.length + ')' : ''}`}</button></footer>}
      </div>
    </div>);
}

/* ------------------------------------------------------------------ Page */
export default function TeamChat() {
  const { user } = useAuth();
  const ui = useUI();
  const meKey = `${user.role}:${user.id}`;
  const [rooms, setRooms] = useState(null), [sel, setSel] = useState(() => Number(new URLSearchParams(window.location.search).get('room')) || null), [tab, setTab] = useState('all'), [q, setQ] = useState(''), [found, setFound] = useState(null), [modal, setModal] = useState(null), [selR, setSelR] = useState([]), [rMenu, setRMenu] = useState(false);
  const [fabHide] = useState(() => { document.body.classList.add('tc-on'); return true; });
  useEffect(() => () => document.body.classList.remove('tc-on'), []);

  const load = useCallback(() => api('GET', 'tc/rooms').then(setRooms).catch(() => setRooms(r => r || [])), []);
  useEffect(() => { load(); const t = setInterval(() => !document.hidden && load(), 5000); return () => clearInterval(t); }, [load]);

  // Search: naam se chats, 2+ akshar par messages me bhi
  useEffect(() => {
    if (q.trim().length < 2) { setFound(null); return undefined; }
    const t = setTimeout(() => api('GET', 'tc/search?q=' + encodeURIComponent(q.trim())).then(setFound).catch(() => setFound([])), 300);
    return () => clearTimeout(t);
  }, [q]);

  const open = id => { setModal(null); setSel(id); setQ(''); load(); };
  const list = useMemo(() => (rooms || []).filter(r => (tab === 'unread' ? r.unread > 0 : tab === 'groups' ? r.is_group : tab === 'fav' ? r.fav : true) && (!q.trim() || r.name.toLowerCase().includes(q.trim().toLowerCase()))), [rooms, tab, q]);
  const unread = (rooms || []).reduce((n, r) => n + (r.muted ? 0 : r.unread), 0);
  const roomName = id => ((rooms || []).find(r => r.id === id) || {}).name || 'Chat';
  // ---- Chats select (hold) actions ----
  const chosen = (rooms || []).filter(r => selR.includes(r.id)), allFav = chosen.length > 0 && chosen.every(r => r.fav), dms = chosen.filter(r => !r.is_group);
  const toggleR = r => { if (justHeld()) return; setSelR(s => (s.includes(r.id) ? s.filter(x => x !== r.id) : [...s, r.id])); };
  const doneR = () => { setSelR([]); setRMenu(false); };
  const bulk = async (fn, okMsg) => { try { for (const r of chosen) await fn(r); ui.toast(okMsg); } catch (e) { ui.toast(e.message, 'err'); } doneR(); load(); };
  const favR = () => bulk(r => api('POST', `tc/rooms/${r.id}/fav`, { fav: !allFav }), allFav ? 'Removed from favourites' : 'Added to favourites');
  const delR = async () => { if (!(await ui.confirm(`Delete ${chosen.length > 1 ? chosen.length + ' chats' : 'this chat'}? Messages are removed only for you.`, 'Delete'))) return; if (chosen.some(r => r.id === sel)) setSel(null); bulk(r => api('POST', `tc/rooms/${r.id}/clear`, { hide: true }), 'Chat deleted'); };
  const clearR = async () => { if (!(await ui.confirm('Clear all messages in the selected chats? Only for you.', 'Clear'))) return; bulk(r => api('POST', `tc/rooms/${r.id}/clear`, { hide: false }), 'Chats cleared'); };
  const blockR = async () => { if (!dms.length) return ui.toast('You can block only personal chats', 'err'); const unblock = dms.every(r => r.blocked); if (!unblock && !(await ui.confirm('Block the selected contact(s)? They will not be able to message you.', 'Block'))) return; setRMenu(false); try { for (const r of dms) await api('POST', `tc/rooms/${r.id}/block`, { blocked: !unblock }); ui.toast(unblock ? 'Unblocked' : 'Blocked'); } catch (e) { ui.toast(e.message, 'err'); } doneR(); load(); };
  void fabHide;

  return (
    <div className={'tc' + (sel ? ' open' : '')}>
      <aside className="tc-list">
        {selR.length > 0 && (
          <header className="tc-selr">
            <button type="button" className="tc-ib" aria-label="Cancel selection" onClick={doneR}><Icon name="x" /></button>
            <b className="tc-selc">{selR.length} selected</b><span className="tc-sp" />
            <button type="button" className="tc-ib" aria-label="Favourite" title={allFav ? 'Remove from favourites' : 'Add to favourites'} onClick={favR}><Icon name="star" /></button>
            <button type="button" className="tc-ib" aria-label="Delete chat" title="Delete chat" onClick={delR}><Icon name="trash" /></button>
            <span className="tc-dotw"><button type="button" className="tc-ib" aria-label="More" title="More" onClick={() => setRMenu(v => !v)}><Icon name="dots" /></button>
              {rMenu && <div className="tc-menu r tc-selmenu">
                <button type="button" onClick={() => { setRMenu(false); setSelR(list.map(r => r.id)); }}><Icon name="checkall" />Select all</button>
                <button type="button" onClick={() => { setRMenu(false); clearR(); }}><Icon name="x" />Clear chats</button>
                <button type="button" onClick={blockR}><Icon name="ban" />{dms.length && dms.every(r => r.blocked) ? 'Unblock' : 'Block'}</button></div>}</span>
          </header>)}
        <header hidden={selR.length > 0}>
          <h1>Team chat{unread > 0 && <span className="cnt">{unread}</span>}</h1>
          <div>
            <button type="button" className="tc-ib" aria-label="New chat" title="New personal chat" onClick={() => setModal('dm')}><Icon name="chat" /></button>
            <button type="button" className="tc-ib" aria-label="New group" title="New group" onClick={() => setModal('group')}><Icon name="userplus" /></button>
          </div>
        </header>
        <div className="tc-search"><Icon name="search" /><input placeholder="Search chats and messages" aria-label="Search" value={q} onChange={e => setQ(e.target.value)} />{q && <button type="button" className="tc-ib sm" aria-label="Clear search" onClick={() => setQ('')}><Icon name="x" /></button>}</div>
        <div className="tc-tabs" role="tablist">{[['all', 'All'], ['unread', 'Unread'], ['groups', 'Groups'], ['fav', 'Favourites']].map(([k, l]) => <button type="button" role="tab" aria-selected={tab === k} key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
        <div className="tc-rooms">
          {rooms === null ? <p className="tc-empty">Loading…</p> : !list.length && !(found && found.length) ? (
            <div className="tc-none"><Icon name="chat" /><b>{q ? 'No chats found' : tab === 'all' ? 'No chats yet' : 'Nothing here'}</b>
              <p>{q ? 'Try a different name.' : 'Start a personal chat or create a group.'}</p>
              {!q && <div className="tc-none-a"><button type="button" className="btn primary sm" onClick={() => setModal('dm')}>New chat</button><button type="button" className="btn sm" onClick={() => setModal('group')}>New group</button></div>}</div>
          ) : list.map(r => (
            <button type="button" key={r.id} className={'tc-room' + (sel === r.id ? ' on' : '') + (selR.includes(r.id) ? ' chk' : '')} {...press(() => { setSelR(s => (s.includes(r.id) ? s : [...s, r.id])); })} onClick={() => (selR.length ? toggleR(r) : !justHeld() && setSel(r.id))}>
              <Avatar pkey={r.other} photo={r.has_photo} name={r.name} group={r.is_group} online={r.online} />
              <span className="tc-rm"><span className="tc-r1"><b>{r.name}{r.team && <em className="tc-badge">Team</em>}</b><small className={r.unread && !r.muted ? 'new' : ''}>{r.last ? listTime(r.last.at) : ''}</small></span>
                <span className="tc-r2"><span>{r.last ? <>{r.last.mine && !r.last.system ? 'You: ' : r.is_group && !r.last.system && r.last.sender_name ? r.last.sender_name.split(' ')[0] + ': ' : ''}{r.last.text}</> : 'No messages yet'}</span>
                  {r.fav && <i className="tc-fav" title="Favourite">★</i>}{r.blocked && <i className="tc-mute" title="Blocked">🚫</i>}{r.muted && <i className="tc-mute" title="Muted">🔕</i>}{r.unread > 0 && <span className={'cnt' + (r.muted ? ' mut' : '')}>{r.unread}</span>}</span></span>
            </button>))}
          {found && found.length > 0 && <><div className="tc-sech">Messages</div>{found.map(f => <button type="button" key={f.id} className="tc-hit" onClick={() => open(f.room_id)}><b>{roomName(f.room_id)}</b><span>{f.sender_name}: {f.body}</span><small>{listTime(f.created_at)}</small></button>)}</>}
        </div>
      </aside>

      <section className="tc-main">
        {sel ? <Conversation key={sel} roomId={sel} meKey={meKey} user={user} onBack={() => setSel(null)} onOpenRoom={open} onChanged={gone => { if (gone === true) setSel(null); load(); }} />
          : <div className="tc-welcome"><span><Icon name="chat" /></span><h2>Team chat</h2><p>Chat with your colleagues, make groups, share photos, files and voice notes, and call them.<br />Select a chat to start.</p></div>}
      </section>

      {modal && <NewChat mode={modal} user={user} close={() => setModal(null)} onOpen={open} />}
    </div>);
}
