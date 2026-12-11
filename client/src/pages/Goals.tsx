import { useEffect, useState } from 'react';
import { api, fmt, money, type Goal } from '../api';
import { Reveal, Tilt, withViewTransition } from '../motion';

function Ring({ pct, color }: { pct: number; color: string }) {
  const r = 42; const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 100 100" className="ring" aria-hidden="true">
      <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(30,27,58,.12)" strokeWidth="12" />
      <circle cx="50" cy="50" r={r} fill="none" stroke={color} strokeWidth="12" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} transform="rotate(-90 50 50)" className="ring__arc" />
      <text x="50" y="56" textAnchor="middle">{pct}%</text>
    </svg>
  );
}
const COLORS = ['#F9D65C', '#F7A8D8', '#6FA8F5', '#BDEFD5', '#A99BF0'];

export function Goals() {
  const [goals, setGoals] = useState<Goal[]>([]); const [amt, setAmt] = useState<Record<number, string>>({});
  const [form, setForm] = useState({ name: '', emoji: '🎯', target: '', deadline: '' }); const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  const load = async () => { const r = await api<{ goals: Goal[] }>('/api/goals'); withViewTransition(() => setGoals(r.goals)); };
  useEffect(() => { document.title = 'Savings goals · Budgie'; load().catch((e) => setErr((e as Error).message)); }, []);
  const give = async (g: Goal) => {
    const v = Math.round(Number(amt[g.id] ?? 0) * 100); if (!v) return;
    try { const r = await api<Goal>(`/api/goals/${g.id}/contribute`, { json: { amount: v } }); setMsg(r.done ? `${g.emoji} ${g.name} is fully funded! 🎉` : `Added ${money(v)} to ${g.name}`); setAmt({ ...amt, [g.id]: '' }); load(); }
    catch (e) { setErr((e as Error).message); }
  };
  const create = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('');
    try { await api('/api/goals', { json: { name: form.name, emoji: form.emoji || '🎯', target: Math.round(Number(form.target) * 100), deadline: form.deadline } }); setMsg(`New goal: ${form.name}`); setForm({ name: '', emoji: '🎯', target: '', deadline: '' }); load(); }
    catch (x) { setErr((x as Error).message); }
  };
  const del = async (g: Goal) => { await api(`/api/goals/${g.id}`, { method: 'DELETE' }); setMsg(`Removed ${g.name}. Its deposits stay in your savings jar.`); load(); };
  return (
    <main id="main" className="app">
      <div className="app__head"><div><p className="hud">{goals.length} GOALS · {money(goals.reduce((a, g) => a + g.saved, 0))} SAVED</p><h1 className="h2">Savings <span className="serif">goals</span></h1></div></div>
      {msg && <p className="toast toast--static" role="status">{msg}</p>}
      <div className="goals">
        {goals.map((g, i) => (
          <Reveal key={g.id} delay={i * 80} variant="pop">
            <Tilt className="goal" style={{ ['--c' as string]: COLORS[i % COLORS.length] }}>
              <div className="goal__top"><span className="goal__e" aria-hidden="true">{g.emoji}</span><Ring pct={g.pct} color={COLORS[i % COLORS.length]} /></div>
              <h2 className="h3">{g.name}</h2>
              <p className="goal__nums"><b>{money(g.saved)}</b> of {money(g.target)}</p>
              <p className="goal__plan">{g.done ? 'Fully funded 🎉' : g.overdue ? `Past ${fmt(g.deadline, { month: 'short', year: 'numeric' })}: ${money(g.left)} to go` : <>Put away <b>{money(g.perMonth)}/month</b> for {g.monthsLeft} month{g.monthsLeft === 1 ? '' : 's'} to reach it by {fmt(g.deadline, { month: 'short', year: 'numeric' })}</>}</p>
              <form className="goal__add" onSubmit={(e) => { e.preventDefault(); give(g); }}>
                <label className="sr-only" htmlFor={`g-${g.id}`}>Amount to add to {g.name}</label>
                <input id={`g-${g.id}`} type="number" min="1" step="1" placeholder={String(Math.round(g.perMonth / 100) || 50)} value={amt[g.id] ?? ''} onChange={(e) => setAmt({ ...amt, [g.id]: e.target.value })} />
                <button className="btn btn--ink btn--sm" disabled={g.done}>Add $</button>
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => del(g)} aria-label={`Delete goal ${g.name}`}>✕</button>
              </form>
            </Tilt>
          </Reveal>
        ))}
      </div>
      <form className="card grid2" onSubmit={create} aria-labelledby="ng-h">
        <h2 id="ng-h" className="h3 field--wide">New goal</h2>
        <label className="field">Name<input required maxLength={40} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Concert tickets" /></label>
        <label className="field">Emoji<input maxLength={8} value={form.emoji} onChange={(e) => setForm({ ...form, emoji: e.target.value })} /></label>
        <label className="field">Target (USD)<input required type="number" min="1" value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} /></label>
        <label className="field">Reach it by<input required type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} /></label>
        <div className="row field--wide"><button className="btn btn--ink">Create goal</button>{err && <span className="err" role="alert">{err}</span>}</div>
      </form>
    </main>
  );
}
