import { useCallback, useEffect, useMemo, useState } from 'react';
import './platform.css';

// /platform : sirf owner ke liye. Apna alag login (backend/.env: PLATFORM_USER / PLATFORM_PASS), apna alag token.
const KEY = 'amplemind_platform_token';
const store = {
  get: () => { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } },
  set: v => { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch (e) { /* ignore */ } },
};
const call = async (method, url, body) => {
  const r = await fetch('/api/platform/' + url, { method, headers: { 'Content-Type': 'application/json', ...(store.get() ? { Authorization: 'Bearer ' + store.get() } : {}) }, body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) { const e = new Error((await r.text()) || 'Something went wrong'); e.status = r.status; throw e; }
  return r.json();
};

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const parse = s => { const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/.exec(String(s || '')); return m ? new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) : null; };
const fdate = s => { const d = parse(s); return d ? `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}` : '-'; };
const ftime = s => { const d = parse(s); if (!d) return '-'; let h = d.getHours(); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return `${fdate(s)}, ${h}:${String(d.getMinutes()).padStart(2, '0')} ${ap}`; };
const ago = s => {
  const d = parse(s); if (!d) return 'Never';
  const m = Math.floor((Date.now() - d.getTime()) / 60000);
  if (m < 1) return 'Just now'; if (m < 60) return m + ' min ago';
  if (m < 1440) return Math.floor(m / 60) + ' hr ago';
  if (m < 43200) return Math.floor(m / 1440) + ' day' + (m >= 2880 ? 's' : '') + ' ago';
  return fdate(s);
};
const place = o => [o.city, o.region, o.country].filter(Boolean).join(', ') || 'Unknown';
const last30 = () => Array.from({ length: 30 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (29 - i)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });

/* ---------------------------------- Login ---------------------------------- */
function Login({ onDone }) {
  const [u, setU] = useState(''), [p, setP] = useState(''), [show, setShow] = useState(false), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const go = async e => {
    e.preventDefault(); setErr(''); setBusy(true);
    try { const r = await call('POST', 'login', { username: u, password: p }); store.set(r.token); onDone(); }
    catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <div className="pf-login">
      <form className="pf-lcard" onSubmit={go}>
        <div className="pf-lock" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg></div>
        <h1>Platform</h1>
        <p>Owner access only</p>
        <label>Username<input value={u} onChange={e => setU(e.target.value)} autoComplete="username" autoFocus required /></label>
        <label>Password
          <span className="pf-pw"><input type={show ? 'text' : 'password'} value={p} onChange={e => setP(e.target.value)} autoComplete="current-password" required />
            <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? 'Hide' : 'Show'}</button></span>
        </label>
        {err && <div className="pf-err" role="alert">{err}</div>}
        <button className="pf-btn" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </div>);
}

/* ------------------------------- Small pieces ------------------------------- */
const Stat = ({ label, value, sub, tone }) => <div className={'pf-stat ' + (tone || '')}><small>{label}</small><b>{value}</b>{sub && <span>{sub}</span>}</div>;

function Bars({ days, data, title }) {
  const map = new Map((data || []).map(r => [r.d, r.n]));
  const vals = days.map(d => map.get(d) || 0), max = Math.max(1, ...vals), sum = vals.reduce((a, b) => a + b, 0);
  return (
    <div className="pf-card">
      <div className="pf-ch"><h3>{title}</h3><span>{sum} in 30 days</span></div>
      <div className="pf-bars" role="img" aria-label={title}>
        {vals.map((v, i) => <i key={i} title={`${fdate(days[i])}: ${v}`} style={{ height: Math.max(v ? 8 : 2, (v / max) * 100) + '%' }} className={v ? 'on' : ''} />)}
      </div>
      <div className="pf-axis"><span>{fdate(days[0])}</span><span>Today</span></div>
    </div>);
}

function HBars({ rows, title, empty }) {
  const max = Math.max(1, ...rows.map(r => r.n));
  return (
    <div className="pf-card">
      <div className="pf-ch"><h3>{title}</h3></div>
      {!rows.length && <p className="pf-muted">{empty}</p>}
      <ul className="pf-hb">{rows.map((r, i) => <li key={i}><span>{r.name}</span><div><i style={{ width: (r.n / max) * 100 + '%' }} /></div><b>{r.n}</b></li>)}</ul>
    </div>);
}

/* --------------------------------- Overview --------------------------------- */
function Overview({ o }) {
  const days = useMemo(last30, []);
  const a = o.accounts, l = o.logins;
  const where = useMemo(() => {
    const m = new Map();
    o.places.forEach(p => { const k = p.city ? `${p.city}, ${p.country}` : p.country; m.set(k, (m.get(k) || 0) + p.n); });
    return [...m].map(([name, n]) => ({ name, n })).sort((x, y) => y.n - x.n).slice(0, 8);
  }, [o]);
  return (
    <>
      <div className="pf-stats">
        <Stat label="Total CRM accounts" value={a.total} sub={`${a.registered} registered + main CRM`} tone="dark" />
        <Stat label="Active accounts" value={a.active} sub={a.disabled ? `${a.disabled} disabled` : 'none disabled'} />
        <Stat label="Registered today" value={a.today} sub={`${a.week} in 7 days · ${a.month} in 30 days`} />
        <Stat label="Logins today" value={l.today} sub={`${l.activeToday} accounts active today`} />
        <Stat label="Logins in 7 days" value={l.week} sub={`${l.activeWeek} accounts active`} />
        <Stat label="Total logins recorded" value={l.total} sub="since tracking started" />
      </div>
      <div className="pf-two"><Bars days={days} data={o.regDays} title="New registrations" /><Bars days={days} data={o.loginDays} title="Logins" /></div>
      <div className="pf-two">
        <HBars rows={o.industry.map(r => ({ name: r.name, n: r.n }))} title="Accounts by business type" empty="No registered accounts yet." />
        <HBars rows={where} title="Registrations by place" empty="Place is saved for new registrations from now on." />
      </div>
    </>);
}

/* --------------------------------- Accounts --------------------------------- */
const save = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); };
const idle = r => !r.lastLogin || Date.now() - parse(r.lastLogin).getTime() > 7 * 86400000;
const FILTERS = [['all', 'All', () => true], ['active', 'Active', r => r.active], ['idle', 'No login in 7 days', r => r.active && idle(r)], ['off', 'Disabled', r => !r.active]];
const SORTS = { new: ['Newest first', (a, b) => b.id - a.id], name: ['Name A to Z', (a, b) => a.name.localeCompare(b.name)], data: ['Most customers', (a, b) => b.customers - a.customers], login: ['Recent login', (a, b) => String(b.lastLogin || '').localeCompare(String(a.lastLogin || ''))] };

function Manage({ r, close, reload, notify }) {
  const [name, setName] = useState(r.name), [notes, setNotes] = useState(r.notes || ''), [pw, setPw] = useState(''), [sure, setSure] = useState(''), [busy, setBusy] = useState(false), [active, setActive] = useState(r.active), [saved, setSaved] = useState(r.name);
  const run = async (fn, msg) => {
    setBusy(true);
    try { await fn(); notify(msg); await reload(); return true; } catch (e) { notify(e.message, true); return false; } finally { setBusy(false); }
  };
  const post = (what, body) => call('POST', `accounts/${r.id}/${what}`, body);
  const backup = () => run(async () => save(`backup-account-${r.id}.json`, JSON.stringify(await call('GET', `accounts/${r.id}/backup`), null, 2), 'application/json'), 'Backup downloaded');
  return (
    <div className="pf-modal" onClick={close}>
      <div className="pf-sheet" onClick={e => e.stopPropagation()} role="dialog" aria-label="Manage account">
        <button className="pf-x" onClick={close} aria-label="Close">×</button>
        <h2>{saved}</h2>
        <dl>
          <dt>Admin login</dt><dd>{r.admin || '-'}</dd>
          <dt>Business type</dt><dd>{r.industryName}</dd>
          <dt>Registered</dt><dd>{ftime(r.created_at)}</dd>
          <dt>From</dt><dd>{r.main ? '-' : place(r)}</dd>
          <dt>IP / Device</dt><dd className="wrap">{r.ip || '-'} / {r.device || '-'}</dd>
          <dt>Customers / Staff</dt><dd>{r.customers} / {r.employees}</dd>
          <dt>Last login</dt><dd>{r.lastLogin ? ftime(r.lastLogin) : 'Never'}</dd>
        </dl>
        {r.main ? <p className="pf-muted">This is your main CRM. It cannot be changed or deleted from here.</p> : <>
          <section className="pf-sec">
            <h4>Details</h4>
            <input value={name} onChange={e => setName(e.target.value)} aria-label="Company name" />
            <textarea rows="3" value={notes} onChange={e => setNotes(e.target.value)} placeholder="Private notes (payment, phone, follow-up)" />
            <button className="pf-btn sm" disabled={busy} onClick={async () => { if (await run(() => post('edit', { name, notes }), 'Details saved')) setSaved(name.trim()); }}>Save details</button>
          </section>
          <section className="pf-sec">
            <h4>Reset admin password</h4>
            <input value={pw} onChange={e => setPw(e.target.value)} placeholder="New password (8+ characters)" autoComplete="off" />
            <button className="pf-btn sm" disabled={busy || pw.length < 8} onClick={async () => { if (await run(() => post('password', { password: pw }), 'Password changed')) setPw(''); }}>Change password</button>
          </section>
          <section className="pf-sec">
            <h4>Access and backup</h4>
            <div className="pf-row">
              <button className="pf-btn sm ghost" disabled={busy} onClick={async () => { if (await run(() => post('active', { active: !active }), active ? 'Account disabled' : 'Account enabled')) setActive(!active); }}>{active ? 'Disable login' : 'Enable login'}</button>
              <button className="pf-btn sm ghost" disabled={busy} onClick={backup}>Download backup</button>
            </div>
          </section>
          <section className="pf-sec danger">
            <h4>Delete account</h4>
            {active ? <p>Disable login first. Then you can delete this account.</p> : <>
              <p>This removes all its customers, staff and records. It cannot be undone. Type <b>{saved}</b> to confirm.</p>
              <input value={sure} onChange={e => setSure(e.target.value)} aria-label="Type company name to confirm" />
              <button className="pf-btn sm red" disabled={busy || sure.trim() !== saved.trim()} onClick={async () => { if (await run(() => post('delete', { confirm: sure }), 'Account deleted')) close(); }}>Delete permanently</button>
            </>}
          </section>
        </>}
      </div>
    </div>);
}

const newPassword = () => { const set = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'; return Array.from(window.crypto.getRandomValues(new Uint32Array(10)), n => set[n % set.length]).join(''); };

function Create({ close, reload, notify }) {
  const [f, setF] = useState(() => ({ company: '', name: '', email: '', industry: '', password: newPassword() }));
  const [types, setTypes] = useState([]), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [done, setDone] = useState(false);
  useEffect(() => { call('GET', 'industries').then(setTypes).catch(e => setErr(e.message)); }, []);
  const field = k => ({ value: f[k], onChange: e => setF({ ...f, [k]: e.target.value }), required: true });
  const submit = async e => {
    e.preventDefault(); setBusy(true); setErr('');
    try { await call('POST', 'accounts', f); setDone(true); reload(); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  const message = `Your CRM is ready.\nLogin: ${window.location.origin}\nEmail: ${f.email.trim().toLowerCase()}\nPassword: ${f.password}`;
  const copy = () => navigator.clipboard.writeText(message).then(() => notify('Login details copied')).catch(() => notify('Could not copy. Select the text and copy it.', true));
  return (
    <div className="pf-modal">
      <div className="pf-sheet" role="dialog" aria-label="Create CRM account">
        <button className="pf-x" onClick={close} aria-label="Close">×</button>
        <h2>{done ? 'Account created' : 'Create CRM account'}</h2>
        {done ? <section className="pf-sec">
          <p>Copy these details now and send them to your client. The password is not shown again.</p>
          <pre className="pf-cred">{message}</pre>
          <div className="pf-row"><button className="pf-btn sm" onClick={copy}>Copy details</button>
            <a className="pf-btn sm ghost" href={'https://wa.me/?text=' + encodeURIComponent(message)} target="_blank" rel="noreferrer">Send on WhatsApp</a></div>
        </section> : <form className="pf-sec" onSubmit={submit}>
          <label>Business type<select {...field('industry')}><option value="">Choose…</option>{types.map(t => <option key={t.key} value={t.key}>{t.name}</option>)}</select></label>
          <label>Company name<input {...field('company')} /></label>
          <label>Person’s name<input {...field('name')} /></label>
          <label>Login email<input type="email" autoComplete="off" {...field('email')} /></label>
          <label>Password<input minLength="8" autoComplete="off" {...field('password')} /></label>
          {err && <div className="pf-err" role="alert">{err}</div>}
          <button className="pf-btn" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
        </form>}
      </div>
    </div>);
}

function Accounts({ rows, reload, notify }) {
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState(''), [f, setF] = useState('all'), [sort, setSort] = useState('new'), [open, setOpen] = useState(null);
  const list = useMemo(() => rows.filter(FILTERS.find(x => x[0] === f)[2]).filter(r => [r.name, r.admin, r.industryName, place(r), r.ip, r.notes].join(' ').toLowerCase().includes(q.toLowerCase())).sort(SORTS[sort][1]), [rows, q, f, sort]);
  const csv = () => {
    const head = ['ID', 'Company', 'Admin login', 'Business type', 'Registered', 'Place', 'Customers', 'Staff', 'Logins', 'Last login', 'Status', 'Notes'];
    const body = list.map(r => [r.id, r.name, r.admin, r.industryName, r.created_at, place(r), r.customers, r.employees, r.logins, r.lastLogin, r.active ? 'Active' : 'Disabled', r.notes]);
    const cell = c => { let v = String(c == null ? '' : c); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
    save('crm-accounts.csv', '\ufeff' + [head, ...body].map(x => x.map(cell).join(',')).join('\n'), 'text/csv');
  };
  return (
    <div className="pf-card flush">
      <div className="pf-tools">
        <input className="pf-search" placeholder="Search company, email, place, notes…" value={q} onChange={e => setQ(e.target.value)} />
        <select className="pf-sort" value={sort} onChange={e => setSort(e.target.value)} aria-label="Sort">{Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select>
        <button className="pf-btn ghost" onClick={csv}>Export CSV</button>
        <button className="pf-btn" onClick={() => setAdding(true)}>Create account</button>
      </div>
      <div className="pf-chips">{FILTERS.map(([k, n, test]) => <button key={k} className={f === k ? 'on' : ''} onClick={() => setF(k)}>{n} <b>{rows.filter(test).length}</b></button>)}</div>
      <div className="pf-tw">
        <table className="pf-t">
          <thead><tr><th>Company</th><th>Registered</th><th>Customers</th><th>Staff</th><th>Last login</th><th>Status</th><th /></tr></thead>
          <tbody>
            {list.map(r => (
              <tr key={r.id}>
                <td data-l="Company"><div className="pf-co"><i aria-hidden="true">{r.name.charAt(0).toUpperCase()}</i><div><b>{r.name}</b><small>{r.admin}</small><small>{r.industryName}</small></div></div></td>
                <td data-l="Registered">{r.created_at ? fdate(r.created_at) : '-'}<small>{r.main ? '' : r.source === 'Platform' ? 'Created by you' : place(r)}</small></td>
                <td data-l="Customers">{r.customers}</td>
                <td data-l="Staff">{r.employees}</td>
                <td data-l="Last login">{ago(r.lastLogin)}<small>{r.logins} logins</small></td>
                <td data-l="Status"><span className={'pf-pill ' + (r.active ? 'ok' : 'off')}>{r.active ? 'Active' : 'Disabled'}</span></td>
                <td className="pf-act"><button className="pf-btn sm ghost" onClick={() => setOpen(r)}>{r.main ? 'View' : 'Manage'}</button></td>
              </tr>))}
            {!list.length && <tr><td colSpan="7" className="pf-empty">No accounts match. Clear the search or pick All.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="pf-foot">{list.length} of {rows.length} accounts</div>
      {adding && <Create close={() => setAdding(false)} reload={reload} notify={notify} />}
      {open && <Manage key={open.id} r={open} close={() => setOpen(null)} reload={reload} notify={notify} />}
    </div>);
}

/* ---------------------------------- Logins ---------------------------------- */
function Logins({ accounts }) {
  const [rows, setRows] = useState(null), [tid, setTid] = useState(''), [role, setRole] = useState(''), [err, setErr] = useState('');
  useEffect(() => {
    setRows(null); setErr('');
    call('GET', `logins?limit=300${tid !== '' ? '&tenant=' + tid : ''}${role ? '&role=' + role : ''}`).then(setRows).catch(e => setErr(e.message));
  }, [tid, role]);
  return (
    <div className="pf-card flush">
      <div className="pf-tools">
        <select className="pf-search" value={tid} onChange={e => setTid(e.target.value)} aria-label="Account">
          <option value="">All accounts</option>
          {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <div className="pf-seg">{[['', 'All'], ['admin', 'Admins'], ['employee', 'Staff']].map(([k, n]) => <button key={k} className={role === k ? 'on' : ''} onClick={() => setRole(k)}>{n}</button>)}</div>
      </div>
      {err && <div className="pf-err">{err}</div>}
      <div className="pf-tw">
        <table className="pf-t">
          <thead><tr><th>When</th><th>Company</th><th>Who</th><th>Role</th><th>Location</th><th>Device</th><th>IP</th></tr></thead>
          <tbody>
            {(rows || []).map(r => (
              <tr key={r.id}>
                <td data-l="When">{ftime(r.created_at)}</td>
                <td data-l="Company"><b>{r.tenant_name}</b></td>
                <td data-l="Who">{r.person || r.username}<small>{r.username}</small></td>
                <td data-l="Role"><span className={'pf-pill ' + (r.role === 'admin' ? 'ok' : 'mid')}>{r.role === 'admin' ? 'Admin' : 'Staff'}</span>{r.department && <small>{r.department}</small>}</td>
                <td data-l="Location">{place(r)}</td>
                <td data-l="Device">{r.device}</td>
                <td data-l="IP">{r.ip}</td>
              </tr>))}
            {rows && !rows.length && <tr><td colSpan="7" className="pf-empty">No logins recorded yet. They appear here from now on.</td></tr>}
            {!rows && !err && <tr><td colSpan="7" className="pf-empty">Loading…</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="pf-foot">Showing the latest {rows ? rows.length : 0} logins</div>
    </div>);
}

/* ---------------------------------- Places ---------------------------------- */
function Places({ o }) {
  const max = Math.max(1, ...o.places.map(p => p.n));
  return (
    <div className="pf-card flush">
      <div className="pf-tw">
        <table className="pf-t">
          <thead><tr><th>Country</th><th>State / Region</th><th>City</th><th>Accounts</th><th /></tr></thead>
          <tbody>
            {o.places.map((p, i) => (
              <tr key={i}><td data-l="Country">{p.country}</td><td data-l="Region">{p.region || '-'}</td><td data-l="City">{p.city || '-'}</td><td data-l="Accounts"><b>{p.n}</b></td>
                <td className="pf-bcell"><div className="pf-mini"><i style={{ width: (p.n / max) * 100 + '%' }} /></div></td></tr>))}
            {!o.places.length && <tr><td colSpan="5" className="pf-empty">No data yet.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="pf-foot">Place is worked out from the IP address at registration, so it is approximate (it shows the internet provider's city, which may differ from the real one). Accounts registered before tracking started show as Unknown.</div>
    </div>);
}

/* ------------------------------------ Shell ------------------------------------ */
export default function PlatformApp() {
  const [authed, setAuthed] = useState(!!store.get());
  const [tab, setTab] = useState('overview');
  const [o, setO] = useState(null), [acc, setAcc] = useState(null), [err, setErr] = useState(''), [toast, setToast] = useState(null), [busy, setBusy] = useState(false);
  const logout = useCallback(() => { store.set(''); setAuthed(false); setO(null); setAcc(null); }, []);
  const notify = (m, bad) => { setToast({ m, bad }); setTimeout(() => setToast(null), 3000); };
  const load = useCallback(async () => {
    setBusy(true); setErr('');
    try { const [a, b] = await Promise.all([call('GET', 'overview'), call('GET', 'accounts')]); setO(a); setAcc(b); }
    catch (e) { if (e.status === 401) logout(); else setErr(e.message); } finally { setBusy(false); }
  }, [logout]);
  useEffect(() => { document.title = 'Platform'; }, []);
  useEffect(() => { if (authed) load(); }, [authed, load]);
  useEffect(() => { if (!authed) return undefined; const t = setInterval(load, 60000); return () => clearInterval(t); }, [authed, load]);

  if (!authed) return <Login onDone={() => setAuthed(true)} />;
  const TABS = [['overview', 'Overview'], ['accounts', 'Accounts'], ['logins', 'Login activity'], ['places', 'Locations']];
  return (
    <div className="pf">
      <header className="pf-top">
        <div className="pf-brand"><span>A</span><div><b>Amplemind Platform</b><small>Owner console</small></div></div>
        <div className="pf-topr">
          <button className="pf-btn ghost sm" onClick={load} disabled={busy}>{busy ? 'Refreshing…' : 'Refresh'}</button>
          <button className="pf-btn sm" onClick={logout}>Log out</button>
        </div>
      </header>
      <nav className="pf-tabs" aria-label="Sections">{TABS.map(([k, n]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{n}{k === 'accounts' && acc ? <em>{acc.length}</em> : null}</button>)}</nav>
      <main className="pf-main">
        {err && <div className="pf-err">{err} <button className="pf-link" onClick={load}>Try again</button></div>}
        {!o && !err && <p className="pf-muted">Loading…</p>}
        {o && acc && tab === 'overview' && <Overview o={o} />}
        {o && acc && tab === 'accounts' && <Accounts rows={acc} reload={load} notify={notify} />}
        {o && acc && tab === 'logins' && <Logins accounts={acc} />}
        {o && acc && tab === 'places' && <Places o={o} />}
      </main>
      {toast && <div className={'pf-toast' + (toast.bad ? ' bad' : '')} role="status">{toast.m}</div>}
    </div>);
}
