import { useState } from 'react';
import { api } from '../../api';
import { useUI } from '../../components/UI';

const TIMES = ['Morning', 'Afternoon', 'Evening', 'Night'];
const same = (a, b) => a.name === b.Name && a.strength === (b.Strength || '');

export const fromMaster = (m) => {
  const times = TIMES.filter((t) =>
    String(m.Timing || '')
      .toLowerCase()
      .includes(t.toLowerCase()),
  );
  return {
    name: m.Name,
    strength: m.Strength || '',
    dose: m.Dosage || '1 Tablet',
    times: times.length ? times : ['Morning'],
    days: m.Days || '5',
    food: m.Food || 'After food',
    note: m.Instructions || '',
  };
};

const EMPTY = {
  Name: '',
  Strength: '',
  Type: 'Tablet',
  Category: '',
  Dosage: '1 Tablet',
  times: ['Morning'],
  Days: '5',
  Food: 'After food',
  Instructions: '',
};

export default function MedPicker({ master, meds, onChange, reload }) {
  const ui = useUI();
  const [cat, setCat] = useState('');
  const [q, setQ] = useState('');
  const [add, setAdd] = useState(null);
  const catOf = (m) => (m.Category || 'Other').trim();
  const cats = [...new Set(master.map(catOf))].sort();
  const view = master.filter((m) => (q ? m.Name.toLowerCase().includes(q.toLowerCase()) : !cat || catOf(m) === cat));
  const kept = meds.filter((x) => x.name.trim());
  const picked = (m) => kept.some((x) => same(x, m));
  const toggle = (m) => onChange(picked(m) ? kept.filter((x) => !same(x, m)) : [...kept, fromMaster(m)]);
  const save = async () => {
    if (!add.Name.trim() || !add.Category.trim()) return ui.toast('Medicine name and category are needed', 'err');
    const { times, ...rest } = add;
    try {
      await api('POST', 'hms/r/medmaster', { ...rest, Timing: times.join(', ') });
      ui.toast('Medicine saved');
      setCat(add.Category.trim());
      setAdd({ ...EMPTY, Category: add.Category });
      reload();
    } catch (e) {
      ui.toast(e.message, 'err');
    }
    return null;
  };
  const input = (k, label, list) => (
    <label>
      {label}
      <input
        placeholder={
          {
            Name: 'Ex. Medicine name',
            Category: 'Ex. Fever',
            Strength: 'Ex. 100 mg',
            Dosage: 'Ex. 1 tablet',
            Days: 'Ex. 5',
            Instructions: 'Ex. Take with water',
          }[k]
        }
        list={list}
        value={add[k]}
        onChange={(e) => setAdd({ ...add, [k]: e.target.value })}
      />
    </label>
  );

  return (
    <div className="mp" onKeyDown={(e) => e.key === 'Enter' && e.target.tagName === 'INPUT' && e.preventDefault()}>
      <div className="dx-head">
        <h3>Saved medicines · Select to add</h3>
        <input
          type="search"
          aria-label="Search medicine"
          placeholder="Search by medicine name"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      <div className="mp-cats">
        {['', ...cats].map((c) => (
          <button
            type="button"
            key={c}
            className={!q && cat === c ? 'on' : ''}
            onClick={() => {
              setCat(c);
              setQ('');
            }}
          >
            {c || 'All'} <small>{c ? master.filter((m) => catOf(m) === c).length : master.length}</small>
          </button>
        ))}
      </div>
      <div className="mp-grid">
        {view.map((m) => (
          <button
            type="button"
            key={m.id}
            aria-pressed={picked(m)}
            className={picked(m) ? 'on' : ''}
            onClick={() => toggle(m)}
          >
            <b>
              {picked(m) ? '✓ ' : ''}
              {m.Name} {m.Strength}
            </b>
            <small>
              {fromMaster(m).dose} · {fromMaster(m).times.join(', ')} · {fromMaster(m).days} days
            </small>
          </button>
        ))}
        <button type="button" className="mp-new" onClick={() => setAdd(add ? null : { ...EMPTY, Category: cat })}>
          + New medicine
        </button>
      </div>
      {add && (
        <div className="mp-form">
          <div className="hms-form">
            {input('Category', 'Category (e.g. Fever)', 'mp-catlist')}
            {input('Name', 'Medicine name')}
            {input('Strength', 'Strength')}
            {input('Dosage', 'Dosage')}
            {input('Days', 'Days')}
            {input('Instructions', 'Instructions')}
            <label>
              Food
              <select value={add.Food} onChange={(e) => setAdd({ ...add, Food: e.target.value })}>
                <option>After food</option>
                <option>Before food</option>
              </select>
            </label>
          </div>
          <datalist id="mp-catlist">
            {cats.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <div className="dx-orders">
            {TIMES.map((t) => (
              <label className="dx-check" key={t}>
                <input
                  type="checkbox"
                  checked={add.times.includes(t)}
                  onChange={(e) =>
                    setAdd({ ...add, times: TIMES.filter((x) => (x === t ? e.target.checked : add.times.includes(x))) })
                  }
                />
                {t}
              </label>
            ))}
          </div>
          <button type="button" className="btn primary sm" onClick={save}>
            Save medicine
          </button>
        </div>
      )}
    </div>
  );
}
