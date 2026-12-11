import { Head, SECTIONS, Terms } from './shared';

const show = (k, v) => (k === 'dob' && v ? v.split('-').reverse().join('-') : v);

// Naam aur email ko poori line milti hai, taaki lamba email toot kar neeche na aaye
const WIDE = ['fullName', 'email'];
const order = list => [...list].sort((a, b) => WIDE.includes(b[0]) - WIDE.includes(a[0]));

// A4 print: page 1 form, page 2 terms
export default function Sheet({ c, v, back, open }) {
  return (
    <div className="adm-print">
      <div className="adm-bar"><button className="adm-btn" onClick={back}>Back</button><button className="adm-btn" onClick={() => window.print()}>Print / Save PDF</button></div>
      {(v.docs || []).length > 0 && <div className="adm-docs-view"><b>Uploaded documents</b>{v.docs.map(x => <span key={x.id}>{x.label}<button type="button" className="adm-btn" onClick={() => open(x)}>View</button></span>)}</div>}
      <div className="adm-a4">
        <Head c={c} />
        <h1>Registration Form</h1>
        <p className="adm-date">Date of registration: <b>{v.date}</b></p>
        {SECTIONS.map(([t, list]) => <section key={t} style={{ flexGrow: t === 'Address' ? list.length : Math.ceil(list.length / 2) }}><h2>{t}</h2><dl className={t === 'Address' ? 'wide' : ''}>{order(list).map(([k, l]) => <div key={k} className={WIDE.includes(k) ? 'full' : ''}><dt>{l}</dt><dd>{show(k, v[k])}</dd></div>)}</dl></section>)}
        <div className="adm-signs"><span>Signature of student</span></div>
      </div>
      <div className="adm-a4 adm-tc">
        <h1>Terms and Conditions</h1>
        <Terms />
        <p>Accepted online by <b>{v.fullName}</b> on {v.date}.</p>
        <div className="adm-signs"><span>Signature of student</span></div>
      </div>
    </div>);
}
