import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api';
import { norm, readFileRows, parseDelimited, toDate, toNumber, toTime } from '../importer';
import { csvDownload, today } from '../utils';
import Icon from './Icon';
import { useUI } from './UI';

// Import: CSV / Excel (.xlsx) file ya Excel / Google Sheets se copy kiya data -> list me ek saath bahut saari rows.
// Har row usi route se save hoti hai jisse "Add" button save karta hai, isliye saare rules (required, numbering, signature ...) same lagte hain.
// cfg.import (optional): { fields: [...], required: [...], transform: body => body, noDup: true }  -> kisi page ko alag import columns chahiye to
// cfg.noImport = true -> us page par Import button nahi dikhega
const SKIP = ['image', 'file', 'signature'];
const ALIAS = {
  business: ['businessname', 'company', 'companyname', 'organisation', 'organization', 'firm', 'name', 'clientname', 'customername'],
  contact: ['contactperson', 'person', 'contactname', 'ownername'],
  phone: ['mobile', 'mobileno', 'mobilenumber', 'phoneno', 'phonenumber', 'contactno', 'contactnumber', 'whatsapp', 'cell'],
  client_phone: ['phone', 'mobile', 'mobileno', 'phoneno', 'contactno'],
  email: ['emailid', 'emailaddress', 'mail'],
  city: ['town', 'location', 'place'],
  notes: ['note', 'remark', 'remarks', 'comment', 'comments', 'description'],
  followup_date: ['followup', 'followupdate', 'nextfollowup'],
  value: ['leadvalue', 'amount', 'dealvalue'],
  name: ['fullname', 'employeename', 'productname', 'candidate', 'candidatename'],
  role: ['designation', 'position', 'jobtitle'],
  joined: ['joiningdate', 'dateofjoining', 'doj'],
  total: ['amount', 'totalamount'],
};
const CONCURRENCY = 4;

export default function ImportDrawer({ resource, cfg, rows: existing, onClose, onDone }) {
  // eslint-disable-next-line no-unused-vars
  const ui = useUI();
  const imp = cfg.import || {};
  const fields = useMemo(() => (imp.fields || cfg.fields.filter(f => !SKIP.includes(f.type) && !f.lazy)).map(f => ({ type: 'text', ...f })), [cfg, imp.fields]);
  const required = imp.required || cfg.required || [cfg.fields[0].name];
  const fileRef = useRef(null);
  const [step, setStep] = useState('pick'); // pick | map | run | done
  const [data, setData] = useState([]); // file ki saari rows (header ke saath)
  const [hasHeader, setHasHeader] = useState(true);
  const [map, setMap] = useState({}); // field name -> column number ('' = nahi)
  const [paste, setPaste] = useState('');
  const [err, setErr] = useState('');
  const [refs, setRefs] = useState({});
  const [skipDup, setSkipDup] = useState(true);
  const [prog, setProg] = useState({ done: 0, total: 0 });
  const [result, setResult] = useState(null);
  const busy = useRef(false);

  useEffect(() => {
    fields.filter(f => f.type === 'ref').forEach(f => api('GET', f.src).then(list =>
      setRefs(r => ({ ...r, [f.name]: list.filter(f.where || (() => true)).map(x => ({ v: String(x[f.valKey || 'name']), l: String(x.name || x.business || '') })) }))).catch(() => {}));
    const k = e => e.key === 'Escape' && !busy.current && onClose();
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
    // eslint-disable-next-line
  }, []);

  const headerRow = data[0] || [];
  const body = hasHeader ? data.slice(1) : data;
  const cols = Math.max(0, ...data.slice(0, 50).map(r => r.length));

  // Column ke naam se field pehchano (label, field ka naam ya common naam)
  const autoMap = (rows, header) => {
    const m = {}, used = new Set();
    const width = Math.max(0, ...rows.slice(0, 50).map(r => r.length));
    fields.forEach((f, i) => {
      const names = [f.label, f.name, ...(ALIAS[f.name] || [])].map(norm);
      const ci = header ? (rows[0] || []).findIndex((h, j) => !used.has(j) && names.includes(norm(h))) : (i < width ? i : -1); // header nahi hai to column ke order me
      if (ci >= 0) used.add(ci);
      m[f.name] = ci >= 0 ? ci : '';
    });
    return m;
  };
  const loadRows = rows => {
    if (!rows.length) return setErr('No data found. The file looks empty.');
    const names = fields.flatMap(f => [f.label, f.name, ...(ALIAS[f.name] || [])]).map(norm);
    const header = rows[0].some(h => names.includes(norm(h)));
    setData(rows); setHasHeader(header); setMap(autoMap(rows, header)); setErr(''); setStep('map');
  };
  const toggleHeader = v => { setHasHeader(v); setMap(autoMap(data, v)); };
  const pickFile = async e => {
    const file = e.target.files[0]; e.target.value = '';
    if (!file) return;
    try { loadRows(await readFileRows(file)); } catch (er) { setErr(er.message); }
  };

  const sample = () => {
    const ex = f => {
      if (f.type === 'date') return today();
      if (f.type === 'month') return today().slice(0, 7);
      if (f.type === 'money' || f.type === 'number') return 10000;
      if (f.type === 'select') return (f.opts || [])[0] || '';
      if (f.type === 'ref') return (refs[f.name] || [])[0]?.l || '';
      if (/phone|mobile/.test(f.name)) return '9876543210';
      if (/email/.test(f.name)) return 'name@example.com';
      return 'Sample ' + f.label;
    };
    csvDownload(`${cfg.noun}-import-sample`, fields.map(f => f.label), [fields.map(ex)]);
  };

  // Ek row -> {body} ya {error}
  const build = row => {
    const out = {};
    for (const f of fields) {
      const ci = map[f.name];
      const raw = ci === '' || ci === undefined ? '' : String(row[ci] == null ? '' : row[ci]).trim();
      let v = raw;
      if (raw === '') v = f.def ? f.def() : '';
      else if (f.type === 'date') { v = toDate(raw); if (v === null) return { error: `${f.label}: "${raw}" is not a valid date (use dd-mm-yyyy)` }; }
      else if (f.type === 'month') { const d = /^\d{4}-\d{2}$/.test(raw) ? raw + '-01' : toDate(raw); if (!d) return { error: `${f.label}: "${raw}" is not a valid month` }; v = d.slice(0, 7); }
      else if (f.type === 'time') { v = toTime(raw); if (v === null) return { error: `${f.label}: "${raw}" is not a valid time (use HH:MM)` }; }
      else if (f.type === 'money' || f.type === 'number') { v = toNumber(raw); if (v === null) return { error: `${f.label}: "${raw}" is not a number` }; }
      else if (f.type === 'select') {
        const hit = (f.opts || []).find(o => norm(o) === norm(raw));
        if (!hit) return { error: `${f.label}: "${raw}" is not one of ${(f.opts || []).join(', ')}` };
        v = hit;
      } else if (f.type === 'ref') {
        const hit = (refs[f.name] || []).find(o => norm(o.l) === norm(raw) || norm(o.v) === norm(raw));
        if (hit) v = hit.v;
        else if (f.valKey && f.valKey !== 'name') return { error: `${f.label}: "${raw}" was not found` };
      }
      out[f.name] = v;
    }
    for (const k of required) if (!String(out[k] == null ? '' : out[k]).trim()) return { error: `${(fields.find(f => f.name === k) || {}).label || k} is empty` };
    return { body: imp.transform ? imp.transform(out) : out };
  };

  const dupField = fields.some(f => f.name === cfg.primary) ? cfg.primary : null;
  const dupKey = o => norm(o[dupField]) + '|' + norm(o.phone || o.mobile || o.client_phone || o.email || '');
  const missing = required.filter(k => map[k] === '' || map[k] === undefined);
  const refsLoading = fields.some(f => f.type === 'ref' && !refs[f.name]);

  const run = async () => {
    busy.current = true; setStep('run');
    const seen = new Set(!imp.noDup && skipDup && dupField ? (existing || []).map(dupKey) : []);
    const jobs = [], failed = []; let dups = 0;
    body.forEach((row, i) => {
      const n = i + 1 + (hasHeader ? 1 : 0); // file me row number
      const r = build(row);
      if (r.error) return failed.push({ n, row, error: r.error });
      if (!imp.noDup && skipDup && dupField) { const k = dupKey(r.body); if (seen.has(k)) { dups++; return; } seen.add(k); }
      jobs.push({ n, row, body: r.body });
    });
    setProg({ done: 0, total: jobs.length });
    let ok = 0, idx = 0, finished = 0;
    const worker = async () => {
      for (;;) {
        const j = jobs[idx++]; if (!j) return;
        try { await api('POST', resource, j.body); ok++; } catch (e) { failed.push({ n: j.n, row: j.row, error: String(e.message || 'Could not save').replace(/^"|"$/g, '').slice(0, 200) }); }
        setProg({ done: ++finished, total: jobs.length });
      }
    };
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, jobs.length) }, worker));
    failed.sort((a, b) => a.n - b.n);
    busy.current = false; setResult({ ok, dups, failed }); setStep('done');
  };
  const close = () => { if (busy.current) return; if (result && result.ok) onDone(); else onClose(); };
  const downloadFailed = () => csvDownload(`${cfg.noun}-import-errors`, [...(hasHeader ? headerRow : headerRow.map((_, i) => 'Column ' + (i + 1))), 'Error'], result.failed.map(f => [...f.row, f.error]));

  const colName = i => (hasHeader && headerRow[i]) || `Column ${i + 1}`;
  const sampleOf = f => { const ci = map[f.name]; return ci === '' || ci === undefined ? '' : String((body[0] || [])[ci] || ''); };
  const pct = prog.total ? Math.round(prog.done / prog.total * 100) : 100;

  return (
    <div className="backdrop" onClick={close}>
      <aside className="drawer wide" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
        <header><h2>Import {cfg.title.toLowerCase()}</h2><button className="btn icon" aria-label="Close" onClick={close}><Icon name="x" /></button></header>
        <div className="body">
          {step === 'pick' && (
            <div style={{ display: 'grid', gap: 18 }}>
              <p className="muted" style={{ margin: 0 }}>Add many {cfg.title.toLowerCase()} in one go from a CSV or Excel file, or from cells copied out of Excel / Google Sheets. The first row should have the column names.</p>
              <div className="row-gap" style={{ flexWrap: 'wrap' }}>
                <button className="btn primary" onClick={() => fileRef.current.click()}><Icon name="upload" />Choose file (.csv / .xlsx)</button>
                <input ref={fileRef} type="file" accept=".csv,.tsv,.txt,.xlsx,.xlsm,.xls" onChange={pickFile} style={{ display: 'none' }} />
                <button className="btn" onClick={sample}><Icon name="download" />Download sample file</button>
              </div>
              <div>
                <label htmlFor="imp_paste" style={{ fontWeight: 700, display: 'block', marginBottom: 6 }}>Or paste copied cells</label>
                <textarea id="imp_paste" rows={7} style={{ width: '100%' }} placeholder="Copy the cells (with the column names on top) in Excel or Google Sheets, then paste here" value={paste} onChange={e => setPaste(e.target.value)} />
                <div style={{ marginTop: 8 }}><button className="btn" disabled={!paste.trim()} onClick={() => loadRows(parseDelimited(paste))}>Use pasted data</button></div>
              </div>
              {err && <div className="em">{err}</div>}
              <div className="hint">Columns we understand: {fields.map(f => f.label + (required.includes(f.name) ? '*' : '')).join(', ')}. Dates can be dd-mm-yyyy. * = required.</div>
            </div>)}

          {step === 'map' && (
            <div style={{ display: 'grid', gap: 16 }}>
              <div><b>{body.length}</b> row{body.length === 1 ? '' : 's'} found. Check which column goes into which field.</div>
              <label className="row-gap" style={{ cursor: 'pointer' }}><input type="checkbox" checked={hasHeader} onChange={e => toggleHeader(e.target.checked)} /> First row has column names</label>
              <div className="scroll"><table className="rt">
                <thead><tr><th>Field</th><th>Column in your file</th><th>Example</th></tr></thead>
                <tbody>{fields.map(f => (
                  <tr key={f.name}>
                    <td data-label="Field"><b>{f.label}</b>{required.includes(f.name) && <span style={{ color: 'var(--danger, #e0533d)' }}> *</span>}</td>
                    <td data-label="Column"><select className="sel" aria-label={f.label} value={map[f.name] === undefined ? '' : map[f.name]} onChange={e => setMap({ ...map, [f.name]: e.target.value === '' ? '' : Number(e.target.value) })}>
                      <option value="">— skip —</option>{Array.from({ length: cols }, (_, i) => <option key={i} value={i}>{colName(i)}</option>)}
                    </select></td>
                    <td data-label="Example" className="muted">{sampleOf(f) || '—'}</td>
                  </tr>))}</tbody>
              </table></div>
              {!imp.noDup && dupField && <label className="row-gap" style={{ cursor: 'pointer' }}><input type="checkbox" checked={skipDup} onChange={e => setSkipDup(e.target.checked)} /> Skip rows that already exist (same {fields.find(f => f.name === dupField).label.toLowerCase()} and phone)</label>}
              {missing.length > 0 && <div className="em">Please choose a column for: {missing.map(k => fields.find(f => f.name === k).label).join(', ')}</div>}
            </div>)}

          {step === 'run' && (
            <div style={{ display: 'grid', gap: 14, padding: '30px 0', textAlign: 'center' }}>
              <h3 style={{ margin: 0 }}>Importing… {prog.done} / {prog.total}</h3>
              <div style={{ height: 10, borderRadius: 8, background: 'var(--line, #e5e7eb)', overflow: 'hidden' }}><div style={{ height: '100%', width: pct + '%', background: 'var(--primary, #2f5bea)', transition: 'width .2s' }} /></div>
              <p className="muted" style={{ margin: 0 }}>Please keep this window open until it finishes.</p>
            </div>)}

          {step === 'done' && result && (
            <div style={{ display: 'grid', gap: 14 }}>
              <h3 style={{ margin: 0 }}>{result.ok > 0 ? 'Import finished' : 'Nothing was imported'}</h3>
              <div className="row-gap" style={{ flexWrap: 'wrap' }}>
                <span className="pill green">{result.ok} imported</span>
                {result.dups > 0 && <span className="pill amber">{result.dups} skipped (already exist)</span>}
                {result.failed.length > 0 && <span className="pill red">{result.failed.length} failed</span>}
              </div>
              {result.failed.length > 0 && (<>
                <div className="scroll"><table className="rt">
                  <thead><tr><th>Row</th><th>Problem</th></tr></thead>
                  <tbody>{result.failed.slice(0, 50).map(f => <tr key={f.n}><td data-label="Row">{f.n}</td><td data-label="Problem">{f.error}</td></tr>)}</tbody>
                </table></div>
                {result.failed.length > 50 && <div className="hint">Showing the first 50 problems. Download the file to see all.</div>}
                <div><button className="btn" onClick={downloadFailed}><Icon name="download" />Download failed rows</button></div>
              </>)}
            </div>)}
        </div>
        <footer>
          {step === 'pick' && <button className="btn" onClick={close}>Cancel</button>}
          {step === 'map' && (<><button className="btn" onClick={() => { setStep('pick'); setErr(''); }}>Back</button>
            <button className="btn primary" disabled={missing.length > 0 || body.length === 0 || refsLoading} onClick={run}><Icon name="upload" />Import {body.length} row{body.length === 1 ? '' : 's'}</button></>)}
          {step === 'done' && <button className="btn primary" onClick={close}>Done</button>}
        </footer>
      </aside>
    </div>
  );
}
