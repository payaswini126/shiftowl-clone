import { useEffect, useState } from 'react';
import { api, money, PALETTE, type Bucket, type Setup } from '../api';
import { PillToggle } from '../components/PillToggle';
import { withViewTransition } from '../motion';

type Draft = { id?: number; name: string; pct: number; color: string };

export function Budget() {
  const [setup, setSetup] = useState<Setup | null>(null);
  const [income, setIncome] = useState(0); const [method, setMethod] = useState<'preset' | 'custom'>('preset'); const [drafts, setDrafts] = useState<Draft[]>([]);
  const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  const [nc, setNc] = useState({ name: '', emoji: '🏷️', bucket_id: 0, keywords: '' });
  const load = async () => { const s = await api<Setup>('/api/setup'); setSetup(s); setIncome(s.settings.income / 100); setMethod(s.settings.method); setDrafts(s.buckets.map((b: Bucket) => ({ id: b.id, name: b.name, pct: b.pct, color: b.color }))); setNc((c) => ({ ...c, bucket_id: c.bucket_id || s.buckets[0]?.id || 0 })); };
  useEffect(() => { document.title = 'Budget plan · Budgie'; load().catch((e) => setErr((e as Error).message)); }, []);
  if (!setup) return <main id="main" className="app"><p className="hud">LOADING…</p>{err && <p className="err" role="alert">{err}</p>}</main>;
  const total = Math.round(drafts.reduce((a, b) => a + b.pct, 0) * 10) / 10;
  const choose = (m: 'preset' | 'custom') => withViewTransition(() => { setMethod(m); if (m === 'preset') setDrafts([{ name: 'Needs', pct: 50, color: '#BDEFD5' }, { name: 'Wants', pct: 30, color: '#F7A8D8' }, { name: 'Savings', pct: 20, color: '#F9D65C' }].map((p, i) => ({ ...p, id: setup.buckets[i]?.id }))); });
  const save = async () => {
    setErr(''); setMsg('');
    try { await api('/api/budget', { method: 'PUT', json: { income: Math.round(income * 100), method, buckets: drafts } }); setMsg('Plan saved. Your jars are updated.'); await load(); }
    catch (e) { setErr((e as Error).message); }
  };
  const addCat = async (e: React.FormEvent) => { e.preventDefault(); try { await api('/api/categories', { json: { ...nc, keywords: nc.keywords } }); setMsg(`Added ${nc.name}`); setNc({ ...nc, name: '', keywords: '' }); load(); } catch (x) { setErr((x as Error).message); } };
  const move = async (id: number, bucket_id: number) => { await api(`/api/categories/${id}`, { method: 'PATCH', json: { bucket_id } }); load(); };
  return (
    <main id="main" className="app">
      <div className="app__head"><div><p className="hud">INCOME · SPLIT · CATEGORIES</p><h1 className="h2">Your <span className="serif">plan</span></h1></div></div>
      <section className="card plan" aria-labelledby="plan-h">
        <h2 id="plan-h" className="h3">How should your pay be split?</h2>
        <div className="plan__top">
          <label className="field">Monthly take-home pay (USD)<input type="number" min={1} step={50} value={income} onChange={(e) => setIncome(+e.target.value)} /></label>
          <div className="field"><span>Method</span><PillToggle id="method" label="Budget method" value={method} onChange={choose} options={[{ value: 'preset', label: '50/30/20' }, { value: 'custom', label: 'My own split' }]} /></div>
        </div>
        <div className="splitbar" aria-hidden="true">{drafts.map((d, i) => <span key={i} style={{ flexGrow: Math.max(0.5, d.pct), background: d.color }}>{d.pct >= 8 ? `${d.name} ${d.pct}%` : ''}</span>)}</div>
        <ul className="sliders">
          {drafts.map((d, i) => (
            <li key={i}>
              <label className="field">Jar name<input value={d.name} disabled={method === 'preset'} maxLength={24} onChange={(e) => setDrafts(drafts.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} /></label>
              <label className="field field--grow">Share <output>{d.pct}% · {money(income * d.pct)}</output>
                <input type="range" min={0} max={100} step={1} value={d.pct} disabled={method === 'preset'} onChange={(e) => setDrafts(drafts.map((x, j) => (j === i ? { ...x, pct: +e.target.value } : x)))} style={{ accentColor: d.color }} /></label>
              {method === 'custom' && drafts.length > 1 && <button className="btn btn--ghost btn--sm" onClick={() => setDrafts(drafts.filter((_, j) => j !== i))} aria-label={`Remove ${d.name}`}>Remove</button>}
            </li>
          ))}
        </ul>
        <div className="row">
          {method === 'custom' && drafts.length < 6 && <button className="btn btn--ghost btn--sm" onClick={() => setDrafts([...drafts, { name: `Jar ${drafts.length + 1}`, pct: 0, color: PALETTE[drafts.length % PALETTE.length] }])}>+ Add a jar</button>}
          <span className={`total ${total === 100 ? 'is-ok' : 'is-bad'}`} role="status">Total {total}% {total === 100 ? '✓' : `(${total > 100 ? 'over' : 'under'} by ${Math.abs(Math.round((100 - total) * 10) / 10)}%)`}</span>
          <button className="btn btn--ink" onClick={save} disabled={total !== 100}>Save plan</button>
        </div>
        {msg && <p className="toast toast--static" role="status">{msg}</p>}{err && <p className="err" role="alert">{err}</p>}
      </section>
      <section className="card" aria-labelledby="cats-h">
        <h2 id="cats-h" className="h3">Categories by jar</h2>
        <p className="muted">Keywords teach the one-line quick add: "trader joe" files under Groceries. Move a category to change which jar it fills.</p>
        <div className="catgrid">{setup.buckets.map((b) => (
          <div key={b.id} className="catcol" style={{ ['--c' as string]: b.color }}>
            <h3 className="catcol__h">{b.name}</h3>
            <ul>{setup.categories.filter((c) => c.bucket_id === b.id).map((c) => (
              <li key={c.id}><span>{c.emoji} {c.name}</span>
                <label className="sr-only" htmlFor={`mv-${c.id}`}>Move {c.name} to</label>
                <select id={`mv-${c.id}`} value={b.id} onChange={(e) => move(c.id, +e.target.value)}>{setup.buckets.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></li>
            ))}</ul>
          </div>
        ))}</div>
        <form className="grid2 newcat" onSubmit={addCat}>
          <label className="field">New category<input required maxLength={24} value={nc.name} onChange={(e) => setNc({ ...nc, name: e.target.value })} placeholder="Pets" /></label>
          <label className="field">Emoji<input maxLength={8} value={nc.emoji} onChange={(e) => setNc({ ...nc, emoji: e.target.value })} /></label>
          <label className="field">Jar<select value={nc.bucket_id} onChange={(e) => setNc({ ...nc, bucket_id: +e.target.value })}>{setup.buckets.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
          <label className="field field--wide">Keywords (comma separated)<input maxLength={200} value={nc.keywords} onChange={(e) => setNc({ ...nc, keywords: e.target.value })} placeholder="vet, chewy, dog food" /></label>
          <div><button className="btn btn--ink btn--sm">Add category</button></div>
        </form>
      </section>
      <section className="card card--pink">
        <h2 className="h3">Start over</h2>
        <p>Reset this browser's demo budget to the sample plan, three months of SYNTHETIC spending and three goals.</p>
        <button className="btn btn--ink" onClick={async () => { await api('/api/reset', { method: 'POST' }); setMsg('Demo data reset.'); load(); }}>Reset demo data</button>
      </section>
    </main>
  );
}
