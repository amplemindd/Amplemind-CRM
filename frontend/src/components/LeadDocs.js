import { useEffect, useState } from 'react';
import { api } from '../api';
import { openDataUrl } from './FilePick';
import { useUI } from './UI';

const sizeText = n => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');

// Lead ke detail panel me: form se aaye hue jawab aur documents (sirf form-link wali leads me dikhta hai)
export default function LeadDocs({ row }) {
  const ui = useUI();
  const [docs, setDocs] = useState(null);
  const [busy, setBusy] = useState(0);

  useEffect(() => {
    setDocs(null);
    if (!row.form_link_id) return;
    api('GET', `lead_forms/docs/${row.id}`).then(setDocs).catch(() => setDocs([]));
  }, [row.id, row.form_link_id]);

  if (!row.form_link_id) return null;
  let answers = [];
  try { const a = JSON.parse(row.form_answers || '[]'); if (Array.isArray(a)) answers = a; } catch (e) { /* purana ya kharab data */ }
  const view = async d => {
    setBusy(d.id);
    try { const f = await api('GET', `lead_forms/doc/${d.id}`); openDataUrl(f.data, f.file_name || 'document'); }
    catch (e) { ui.toast(e.message, 'err'); }
    setBusy(0);
  };

  return (
    <div style={{ marginTop: 16 }}>
      {answers.length > 0 && (
        <>
          <h4 style={{ margin: '0 0 8px' }}>Answers from form</h4>
          {answers.map((x, i) => <div className="kv" key={i}><span>{x.q}</span><b style={{ whiteSpace: 'pre-line' }}>{x.a}</b></div>)}
          <div style={{ height: 16 }} />
        </>)}
      <h4 style={{ margin: '0 0 8px' }}>Documents from form</h4>
      {docs === null ? <p className="muted">Loading…</p> : docs.length === 0 ? <p className="muted">No documents uploaded.</p> : docs.map(d => (
        <div className="kv" key={d.id}>
          <span>{d.doc_type}</span>
          <div>
            <small className="muted">{d.file_name} · {sizeText(d.file_size || 0)}</small>{' '}
            <button type="button" className="btn sm" disabled={busy === d.id} onClick={() => view(d)}>{busy === d.id ? 'Opening…' : 'View'}</button>
          </div>
        </div>))}
    </div>
  );
}