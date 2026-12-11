import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, fmt, money2, monthName, workspaceId, type Setup, type Txn } from '../api';
import { PillToggle } from '../components/PillToggle';
import { withViewTransition } from '../motion';

const today = () => new Date().toISOString().slice(0, 10);

export function Transactions() {
  const [setup, setSetup] = useState<Setup | null>(null); const [list, setList] = useState<Txn[]>([]);
  const [month, setMonth] = useState(today().slice(0, 7)); const [bucket, setBucket] = useState(0); const [q, setQ] = useState('');
  const [form, setForm] = useState({ date: today(), amount: '', kind: 'expense' as 'expense' | 'income', category_id: 0, note: '' });
  const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  useEffect(() => { document.title = 'Spending · Budgie'; api<Setup>('/api/setup').then((s) => { setSetup(s); setForm((f) => ({ ...f, category_id: s.categories[0]?.id ?? 0 })); }).catch((e) => setErr((e as Error).message)); }, []);
  const load = useCallback(async () => {
    const p = new URLSearchParams({ month }); if (bucket) p.set('bucket', String(bucket)); if (q.trim()) p.set('q', q.trim());
    const r = await api<{ transactions: Txn[] }>(`/api/transactions?${p}`); withViewTransition(() => setList(r.transactions));
  }, [month, bucket, q]);
  useEffect(() => { const t = setTimeout(() => load().catch((e) => setErr((e as Error).message)), 200); return () => clearTimeout(t); }, [load]);
  const groups = useMemo(() => { const m = new Map<string, Txn[]>(); for (const t of list) { const a = m.get(t.date) ?? []; a.push(t); m.set(t.date, a); } return [...m.entries()]; }, [list]);
  if (!setup) return <main id="main" className="app"><p className="hud">LOADING…</p>{err && <p className="err" role="alert">{err}</p>}</main>;
  const cat = new Map(setup.categories.map((c) => [c.id, c]));
  const add = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('');
    try {
      await api('/api/transactions', { json: { date: form.date, amount: Math.round(Number(form.amount) * 100), kind: form.kind, category_id: form.kind === 'expense' ? form.category_id : null, note: form.note } });
      setMsg(`Saved ${form.note || form.kind}: ${money2(Math.round(Number(form.amount) * 100))}`); setForm((f) => ({ ...f, amount: '', note: '' })); if (form.date.slice(0, 7) !== month) setMonth(form.date.slice(0, 7)); else load();
    } catch (x) { setErr((x as Error).message); }
  };
  const del = async (t: Txn) => { await api(`/api/transactions/${t.id}`, { method: 'DELETE' }); setMsg(`Deleted ${t.note}`); load(); };
  const shift = (n: number) => { const d = new Date(`${month}-01T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + n); setMonth(d.toISOString().slice(0, 7)); };
  const ex = (kind: 'csv' | 'xlsx') => `/api/export.${kind}?month=${month}&ws=${workspaceId()}`;
  const net = list.reduce((a, t) => a + (t.kind === 'income' ? t.amount : -t.amount), 0);
  return (
    <main id="main" className="app">
      <div className="app__head">
        <div><p className="hud">HISTORY · {list.length} TRANSACTIONS · NET {net >= 0 ? '+' : '−'}{money2(Math.abs(net))}</p><h1 className="h2">Every <span className="serif">dollar</span>, by date</h1></div>
        <div className="row"><a className="btn btn--sky btn--sm" href={ex('xlsx')} download>⬇ Excel (.xlsx)</a><a className="btn btn--ghost btn--sm" href={ex('csv')} download>⬇ CSV</a></div>
      </div>
      <div className="filters">
        <div className="monthnav" role="group" aria-label="Choose month"><button className="btn btn--ghost btn--sm" onClick={() => shift(-1)} aria-label="Previous month">←</button><span className="monthnav__l">{monthName(month)}</span><button className="btn btn--ghost btn--sm" onClick={() => shift(1)} aria-label="Next month">→</button></div>
        <div className="scrollx"><PillToggle id="bucket" label="Filter by jar" value={bucket} onChange={setBucket} options={[{ value: 0, label: 'All' }, ...setup.buckets.map((b) => ({ value: b.id, label: b.name }))]} /></div>
        <label className="field field--search"><span className="sr-only">Search notes and categories</span><input type="search" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      </div>
      <form className="card addtx" onSubmit={add} aria-labelledby="addtx-h">
        <h2 id="addtx-h" className="h3">Add a transaction</h2>
        <div className="grid2">
          <div className="field"><span id="kind-l">Type</span><PillToggle id="kind" label="Type" value={form.kind} onChange={(v) => setForm({ ...form, kind: v })} options={[{ value: 'expense', label: 'Expense' }, { value: 'income', label: 'Income' }]} /></div>
          <label className="field">Amount (USD)<input required inputMode="decimal" type="number" min="0.01" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></label>
          <label className="field">Date<input required type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
          {form.kind === 'expense' && <label className="field">Category<select value={form.category_id} onChange={(e) => setForm({ ...form, category_id: +e.target.value })}>{setup.buckets.map((b) => <optgroup key={b.id} label={b.name}>{setup.categories.filter((c) => c.bucket_id === b.id && c.name !== 'Goals').map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}</optgroup>)}</select></label>}
          <label className="field field--grow">Note<input maxLength={80} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="What was it?" /></label>
        </div>
        <div className="row"><button className="btn btn--ink">Save</button>{msg && <span className="muted" role="status">{msg}</span>}{err && <span className="err" role="alert">{err}</span>}</div>
      </form>
      {groups.length === 0 ? <p className="card">Nothing here yet for {monthName(month)}.</p> : groups.map(([date, items]) => (
        <section key={date} className="card day" aria-label={fmt(date, { weekday: 'long', day: 'numeric', month: 'long' })}>
          <h2 className="day__h"><span>{fmt(date, { weekday: 'long', day: 'numeric', month: 'short' })}</span><span className="hud">−{money2(items.filter((t) => t.kind === 'expense').reduce((a, t) => a + t.amount, 0))}</span></h2>
          <ul className="txl">{items.map((t) => { const c = t.category_id ? cat.get(t.category_id) : undefined; const b = c ? setup.buckets.find((x) => x.id === c.bucket_id) : undefined; return (
            <li key={t.id}>
              <span className="txl__e" aria-hidden="true" style={{ background: b?.color ?? '#6FA8F5' }}>{t.kind === 'income' ? '💰' : c?.emoji}</span>
              <span className="txl__n">{t.note}<small>{t.kind === 'income' ? 'Income' : `${c?.name} · ${b?.name}`}</small></span>
              <b className={t.kind === 'income' ? 'pos' : ''}>{t.kind === 'income' ? '+' : '−'}{money2(t.amount)}</b>
              <button className="txl__del" onClick={() => del(t)} aria-label={`Delete ${t.note} on ${t.date}`}>✕</button>
            </li>
          ); })}</ul>
        </section>
      ))}
    </main>
  );
}
