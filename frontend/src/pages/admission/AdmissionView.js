import { useEffect, useState } from 'react';
import { api } from '../../api';
import { openDataUrl } from '../../components/FilePick';
import { SECTIONS } from './shared';

const show = (k, v) => (k === 'dob' && v ? v.split('-').reverse().join('-') : v);
const sizeText = n => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round((n || 0) / 1024)) + ' KB');
const kind = t => (/^image\//.test(t) ? 'Photo' : t === 'application/pdf' ? 'PDF' : 'Word file');

// View: student ki poori details + upload kiye hue documents (photo seedhe dikhti hai). Print alag hai.
export default function AdmissionView({ v, back, print, edit }) {
  const [docs, setDocs] = useState(null), [err, setErr] = useState('');
  useEffect(() => {
    let on = true;
    api('GET', `admissions/${v.id}/docs`).then(d => on && setDocs(d)).catch(e => on && (setErr(e.message), setDocs([])));
    return () => { on = false; };
  }, [v.id]);
  return (
    <div className="adm-print adm-view">
      <div className="adm-bar">
        <button className="adm-btn" onClick={back}>Back</button>
        <button className="adm-btn" onClick={print}>Print form</button>
        <button className="adm-btn" onClick={edit}>Edit</button>
      </div>
      <div className="adm-vcard">
        <div className="adm-vhead">
          <i aria-hidden="true">{String(v.fullName || '?').charAt(0).toUpperCase()}</i>
          <div><h1>{v.fullName}</h1><p>{v.course} · Registered on {v.date}</p></div>
        </div>
        {SECTIONS.map(([t, list]) => (
          <section key={t}><h2>{t}</h2>
            <dl className="adm-vdl">{list.map(([k, l]) => <div key={k}><dt>{l}</dt><dd>{show(k, v[k]) || '-'}</dd></div>)}</dl>
          </section>))}
        <section><h2>Documents</h2>
          {err && <p className="adm-err">{err}</p>}
          {docs === null ? <p className="adm-hint">Loading documents…</p> : !docs.length ? <p className="adm-hint">No documents uploaded.</p> : (
            <div className="adm-dgrid">
              {docs.map(d => (
                <figure key={d.id} className="adm-dcard">
                  {/^image\//.test(d.file_type)
                    ? <button type="button" className="adm-dimg" onClick={() => openDataUrl(d.data, d.label)} aria-label={'Open ' + d.label}><img src={d.data} alt={d.label} /></button>
                    : <button type="button" className="adm-dfile" onClick={() => openDataUrl(d.data, d.label)} aria-label={'Open ' + d.label}><b>{d.file_type === 'application/pdf' ? 'PDF' : 'DOC'}</b><span>Tap to open</span></button>}
                  <figcaption><b>{d.label}</b><small>{kind(d.file_type)} · {sizeText(d.file_size)}</small>
                    <button type="button" className="adm-btn sm" onClick={() => openDataUrl(d.data, d.label)}>Open full size</button></figcaption>
                </figure>))}
            </div>)}
        </section>
      </div>
    </div>);
}
