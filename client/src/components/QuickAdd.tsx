import { useEffect, useRef, useState } from 'react';
import { api, money2 } from '../api';

interface Parsed { amount: number; kind: 'expense' | 'income'; date: string; category: string | null; note: string }

/** One-line quick add with a live parse preview (debounced). */
export function QuickAdd({ onSaved }: { onSaved: (msg: string) => void }) {
  const [text, setText] = useState(''); const [p, setP] = useState<Parsed | null>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const t = useRef(0);
  useEffect(() => {
    window.clearTimeout(t.current); setErr('');
    if (!text.trim()) { setP(null); return; }
    t.current = window.setTimeout(() => { api<{ parsed: Parsed }>('/api/quick', { json: { text } }).then((r) => setP(r.parsed)).catch((e) => { setP(null); setErr((e as Error).message); }); }, 250);
    return () => window.clearTimeout(t.current);
  }, [text]);
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); if (!text.trim()) return; setBusy(true);
    try { const r = await api<{ parsed: Parsed }>('/api/quick', { json: { text, save: true } }); setText(''); setP(null); onSaved(`${r.parsed.kind === 'income' ? 'Added income' : `Logged in ${r.parsed.category}`}: ${money2(r.parsed.amount)}`); }
    catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  return (
    <form className="quick card" onSubmit={save} aria-label="Quick add a transaction">
      <label htmlFor="quick" className="h3">Log it in one line</label>
      <div className="quick__row">
        <input id="quick" value={text} onChange={(e) => setText(e.target.value)} placeholder='Try "12.50 coffee" or "+2100 paycheck"' autoComplete="off" maxLength={120} />
        <button className="btn btn--ink" disabled={busy || !p}>Add</button>
      </div>
      <p className="quick__preview" aria-live="polite">
        {p ? <><span className={`chip chip--${p.kind}`}>{p.kind === 'income' ? '💰 Income' : p.category ? `🏷️ ${p.category}` : '❓ No category yet'}</span> <b>{money2(p.amount)}</b> · {p.note} · {p.date}</> : err ? <span className="err">{err}</span> : <span className="muted">Amount first or last, words for the category, "yesterday" works too.</span>}
      </p>
    </form>
  );
}
