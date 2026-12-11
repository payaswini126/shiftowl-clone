import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, fmt, money, money2, monthName, type Setup, type Summary, type Txn } from '../api';
import { CountUp, Reveal, withViewTransition } from '../motion';
import { Jar } from '../components/Jar';
import { QuickAdd } from '../components/QuickAdd';

export function Home() {
  const [month, setMonth] = useState<string | null>(null);
  const [s, setS] = useState<Summary | null>(null); const [setup, setSetup] = useState<Setup | null>(null); const [recent, setRecent] = useState<Txn[]>([]);
  const [toast, setToast] = useState(''); const [err, setErr] = useState('');
  useEffect(() => { document.title = 'My budget · Budgie'; }, []);
  const load = useCallback(async () => {
    try {
      const q = month ? `?month=${month}` : '';
      const [sum, st] = await Promise.all([api<Summary>(`/api/summary${q}`), api<Setup>('/api/setup')]);
      const tx = await api<{ transactions: Txn[] }>(`/api/transactions?month=${sum.month}`);
      withViewTransition(() => { setS(sum); setSetup(st); setRecent(tx.transactions.slice(0, 8)); });
    } catch (e) { setErr((e as Error).message); }
  }, [month]);
  useEffect(() => { load(); }, [load]);
  if (err) return <main id="main" className="app"><p className="err" role="alert">{err}</p></main>;
  if (!s || !setup) return <main id="main" className="app"><p className="hud">COUNTING COINS…</p></main>;
  const cat = new Map(setup.categories.map((c) => [c.id, c]));
  const sortedDays = s.daily.map((d) => d.spent).filter((v) => v > 0).sort((a, b) => a - b);
  const maxDay = Math.max(1, (sortedDays[Math.floor(sortedDays.length * 0.9)] ?? 1) * 1.3); // big one-offs like rent are capped so everyday spending stays readable
  const maxCat = Math.max(1, ...s.categories.map((c) => c.spent));
  const isNow = s.month === s.thisMonth;
  return (
    <main id="main" className="app">
      <div className="app__head">
        <div><p className="hud">{s.method === 'preset' ? '50/30/20 PLAN' : 'CUSTOM SPLIT'} · {s.buckets.length} JARS</p><h1 className="h2">{monthName(s.month).split(' ')[0]} <span className="serif">budget</span></h1></div>
        <div className="monthnav" role="group" aria-label="Choose month">
          <button className="btn btn--ghost btn--sm" onClick={() => setMonth(s.prevMonth)} aria-label="Previous month">←</button>
          <span className="monthnav__l">{monthName(s.month)}</span>
          <button className="btn btn--ghost btn--sm" onClick={() => setMonth(s.nextMonth)} aria-label="Next month">→</button>
          {!isNow && <button className="btn btn--ghost btn--sm" onClick={() => setMonth(s.thisMonth)}>This month</button>}
        </div>
      </div>
      <div className="kpis">
        <div className="kpi tile--sky"><span className="kpi__n">$<CountUp to={Math.round(s.income / 100)} /></span><span className="kpi__l">{s.earned >= s.plannedIncome ? 'income this month' : `planned income · ${money(s.earned)} in so far`}</span></div>
        <div className="kpi tile--pink"><span className="kpi__n">$<CountUp to={Math.round(s.spent / 100)} /></span><span className="kpi__l">spent and saved</span></div>
        <div className="kpi tile--mint"><span className="kpi__n">{isNow ? <>$<CountUp to={Math.round(s.safeToSpend.perDay / 100)} /></> : '—'}</span><span className="kpi__l">{isNow ? `safe to spend per day · ${s.safeToSpend.daysLeft} days left` : 'safe to spend (current month only)'}</span></div>
        <div className="kpi tile--yellow"><span className="kpi__n"><CountUp to={s.savedPct} decimals={1} />%</span><span className="kpi__l">of income saved · 🔥 {s.streak}-day streak</span></div>
      </div>
      <QuickAdd onSaved={(m) => { setToast(m); load(); }} />
      {toast && <p className="toast" role="status" onAnimationEnd={() => setToast('')}>{toast}</p>}
      <section className="card jars" aria-labelledby="jars-h">
        <h2 id="jars-h" className="h3">Your jars</h2>
        <div className="jars__row">{s.buckets.map((b, i) => <Jar key={b.id} b={b} savings={i === s.buckets.length - 1} />)}</div>
      </section>
      <div className="split">
        <Reveal className="card">
          <h2 className="h3">Day by day</h2>
          <div className="days" role="img" aria-label={`Daily spending in ${monthName(s.month)}, highest ${money(Math.max(0, ...s.daily.map((d) => d.spent)))}`}>
            {s.daily.map((d) => <span key={d.date} className={`days__bar ${d.date === s.today ? 'is-today' : ''} ${d.date > s.today ? 'is-future' : ''} ${d.spent > maxDay ? 'is-cap' : ''}`} style={{ height: `${Math.max(4, Math.min(1, d.spent / maxDay) * 100)}%` }} title={`${fmt(d.date)}: ${money2(d.spent)}`}>{d.spent > maxDay && <i>{money(d.spent)}</i>}</span>)}
          </div>
          <p className="hud days__axis"><span>1</span><span>{s.daily.length}</span></p>
        </Reveal>
        <Reveal className="card" delay={80}>
          <h2 className="h3">Top categories</h2>
          <ul className="bars">{s.categories.slice(0, 7).map((c) => (
            <li key={c.id}><span className="bars__l">{c.emoji} {c.name}</span><span className="bars__track"><span className="bars__fill" style={{ width: `${(c.spent / maxCat) * 100}%`, background: s.buckets.find((b) => b.id === c.bucket_id)?.color }} /></span><span className="bars__v">{money(c.spent)}</span></li>
          ))}</ul>
        </Reveal>
      </div>
      <div className="split">
        <Reveal className="card">
          <div className="card__head"><h2 className="h3">Recent</h2><Link to="/app/transactions" className="link">All spending →</Link></div>
          <ul className="txl">{recent.map((t) => { const c = t.category_id ? cat.get(t.category_id) : undefined; return (
            <li key={t.id}><span className="txl__e" aria-hidden="true">{t.kind === 'income' ? '💰' : c?.emoji}</span><span className="txl__n">{t.note}<small>{fmt(t.date)} · {t.kind === 'income' ? 'Income' : c?.name}</small></span><b className={t.kind === 'income' ? 'pos' : ''}>{t.kind === 'income' ? '+' : '−'}{money2(t.amount)}</b></li>
          ); })}</ul>
        </Reveal>
        <Reveal className="card" delay={80}>
          <h2 className="h3">Badges</h2>
          <ul className="badges">{s.badges.map((b) => <li key={b.key} className={`badge ${b.earned ? 'is-on' : ''}`}><span aria-hidden="true">{b.emoji}</span> {b.label} <span className="sr-only">{b.earned ? '(earned)' : '(not yet)'}</span></li>)}</ul>
        </Reveal>
      </div>
    </main>
  );
}
