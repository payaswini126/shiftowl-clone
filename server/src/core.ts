import { getDb } from './db.js';
import { addDays, addMonths, daysInMonth, monthsBetween, todayIso } from './time.js';

export class AppError extends Error { constructor(message: string, public status = 422) { super(message); } }
type Row = Record<string, unknown>;

export interface Bucket { id: number; name: string; pct: number; color: string; sort: number }
export interface Category { id: number; bucket_id: number; name: string; emoji: string; keywords: string }
export interface Txn { id: number; date: string; amount: number; kind: 'expense' | 'income'; category_id: number | null; goal_id: number | null; note: string }
export interface Goal { id: number; name: string; emoji: string; target: number; deadline: string; created_at: string }

export const PRESET = [{ name: 'Needs', pct: 50, color: '#BDEFD5' }, { name: 'Wants', pct: 30, color: '#F7A8D8' }, { name: 'Savings', pct: 20, color: '#F9D65C' }];

const db = () => getDb();
export const settings = (ws: string) => db().prepare('SELECT income, method FROM workspaces WHERE ws = ?').get(ws) as { income: number; method: 'preset' | 'custom' };
export const buckets = (ws: string) => db().prepare('SELECT id, name, pct, color, sort FROM buckets WHERE ws = ? ORDER BY sort, id').all(ws) as unknown as Bucket[];
export const categories = (ws: string) => db().prepare('SELECT id, bucket_id, name, emoji, keywords FROM categories WHERE ws = ? ORDER BY bucket_id, id').all(ws) as unknown as Category[];
export const goals = (ws: string) => db().prepare('SELECT id, name, emoji, target, deadline, created_at FROM goals WHERE ws = ? ORDER BY deadline, id').all(ws) as unknown as Goal[];
export function txns(ws: string, from = '0000-01-01', to = '9999-12-31'): Txn[] {
  return db().prepare('SELECT id, date, amount, kind, category_id, goal_id, note FROM txns WHERE ws = ? AND date >= ? AND date <= ? ORDER BY date DESC, id DESC').all(ws, from, to) as unknown as Txn[];
}
const monthRange = (m: string) => [`${m}-01`, `${m}-${String(daysInMonth(m)).padStart(2, '0')}`] as const;

/** Monthly picture: income, every bucket's budget vs spend, categories, daily spend, safe-to-spend, streak and badges. */
export function summary(ws: string, month: string) {
  const today = todayIso(); const [from, to] = monthRange(month);
  const s = settings(ws); const bs = buckets(ws); const cats = categories(ws); const list = txns(ws, from, to);
  const catBucket = new Map(cats.map((c) => [c.id, c.bucket_id]));
  const earned = list.filter((t) => t.kind === 'income').reduce((a, t) => a + t.amount, 0);
  const income = Math.max(earned, s.income); // plan on the expected income until more than that comes in
  const spentBy = (bid: number) => list.filter((t) => t.kind === 'expense' && t.category_id !== null && catBucket.get(t.category_id) === bid).reduce((a, t) => a + t.amount, 0);
  const bucketRows = bs.map((b) => { const budget = Math.round((income * b.pct) / 100); const spent = spentBy(b.id); return { ...b, budget, spent, left: budget - spent, usedPct: budget ? Math.round((spent / budget) * 100) : 0 }; });
  const catRows = cats.map((c) => ({ ...c, spent: list.filter((t) => t.kind === 'expense' && t.category_id === c.id).reduce((a, t) => a + t.amount, 0) })).filter((c) => c.spent > 0).sort((a, b) => b.spent - a.spent);
  const days = daysInMonth(month);
  const daily = Array.from({ length: days }, (_, i) => { const d = `${month}-${String(i + 1).padStart(2, '0')}`; return { date: d, spent: list.filter((t) => t.kind === 'expense' && t.date === d && t.goal_id === null).reduce((a, t) => a + t.amount, 0) }; });
  const spent = bucketRows.reduce((a, b) => a + b.spent, 0);
  // Safe to spend per day: what is left in every bucket except the last (savings), spread over the days left this month.
  const spendable = bucketRows.slice(0, Math.max(1, bucketRows.length - 1)).reduce((a, b) => a + Math.max(0, b.left), 0);
  const isCurrent = today.slice(0, 7) === month; const daysLeft = isCurrent ? days - Number(today.slice(8, 10)) + 1 : month > today.slice(0, 7) ? days : 0;
  const savingsRow = bucketRows[bucketRows.length - 1];
  return {
    month, today, method: s.method, plannedIncome: s.income, earned, income, spent, left: income - spent,
    buckets: bucketRows, categories: catRows, daily, savedPct: income ? Math.round(((savingsRow?.spent ?? 0) / income) * 1000) / 10 : 0,
    safeToSpend: { perDay: daysLeft ? Math.floor(spendable / daysLeft) : 0, daysLeft, total: spendable },
    streak: streak(ws), badges: badges(ws, month),
  };
}

/** Days in a row (ending today or yesterday) with at least one logged transaction. */
export function streak(ws: string): number {
  const dates = new Set((db().prepare('SELECT DISTINCT date FROM txns WHERE ws = ?').all(ws) as Row[]).map((r) => String(r.date)));
  let d = todayIso(); if (!dates.has(d)) d = addDays(d, -1);
  let n = 0; while (dates.has(d)) { n++; d = addDays(d, -1); }
  return n;
}

export function badges(ws: string, month: string) {
  const prev = addMonths(month, -1); const [pf, pt] = monthRange(prev);
  const bs = buckets(ws); const cats = categories(ws); const s = settings(ws);
  const list = txns(ws, pf, pt); const income = Math.max(s.income, list.filter((t) => t.kind === 'income').reduce((a, t) => a + t.amount, 0));
  const catBucket = new Map(cats.map((c) => [c.id, c.bucket_id]));
  const within = bs.slice(0, -1).every((b) => list.filter((t) => t.kind === 'expense' && t.category_id !== null && catBucket.get(t.category_id) === b.id).reduce((a, t) => a + t.amount, 0) <= (income * b.pct) / 100);
  const saved = bs.length ? list.filter((t) => t.kind === 'expense' && t.category_id !== null && catBucket.get(t.category_id) === bs[bs.length - 1].id).reduce((a, t) => a + t.amount, 0) : 0;
  const gs = goals(ws).map((g) => ({ ...g, saved: goalSaved(ws, g.id) }));
  const st = streak(ws);
  return [
    { key: 'streak7', emoji: '🔥', label: '7-day logging streak', earned: st >= 7 },
    { key: 'under', emoji: '🧺', label: `Stayed in budget in ${new Date(`${prev}-01T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', timeZone: 'UTC' })}`, earned: list.length > 0 && within },
    { key: 'saver', emoji: '🪺', label: 'Saved 20%+ last month', earned: income > 0 && saved >= income * 0.2 },
    { key: 'goal', emoji: '🎯', label: 'Hit a savings goal', earned: gs.some((g) => g.saved >= g.target) },
    { key: 'halfway', emoji: '🪶', label: 'A goal is halfway there', earned: gs.some((g) => g.saved >= g.target / 2) },
  ];
}

export const goalSaved = (ws: string, id: number) => Number((db().prepare('SELECT COALESCE(SUM(amount), 0) AS s FROM txns WHERE ws = ? AND goal_id = ?').get(ws, id) as Row).s);

export function goalsView(ws: string) {
  const today = todayIso();
  return goals(ws).map((g) => {
    const saved = goalSaved(ws, g.id); const left = Math.max(0, g.target - saved);
    const months = Math.max(1, monthsBetween(today.slice(0, 7), g.deadline.slice(0, 7)));
    return { ...g, saved, left, pct: g.target ? Math.min(100, Math.round((saved / g.target) * 100)) : 0, perMonth: Math.ceil(left / months), monthsLeft: months, done: saved >= g.target, overdue: g.deadline < today && saved < g.target };
  });
}

/* ---------------- quick add: "12.50 coffee at blue bottle", "+2100 paycheck", "rent 1450 yesterday" ---------------- */
export function parseQuick(ws: string, text: string) {
  const t = text.trim();
  const m = /([+-]?)\$?\s?(\d{1,6}(?:[.,]\d{1,2})?)/.exec(t);
  if (!m) throw new AppError('Add an amount, like "12.50 coffee"', 400);
  const amount = Math.round(Number(m[2].replace(',', '.')) * 100);
  if (!amount) throw new AppError('Amount must be more than zero', 400);
  let rest = (t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim();
  let date = todayIso();
  if (/\byesterday\b/i.test(rest)) { date = addDays(date, -1); rest = rest.replace(/\byesterday\b/i, '').trim(); }
  else if (/\btoday\b/i.test(rest)) rest = rest.replace(/\btoday\b/i, '').trim();
  const incomeWords = /\b(paycheck|payday|salary|refund|freelance|income|bonus|paid me)\b/i;
  const kind: 'income' | 'expense' = m[1] === '+' || incomeWords.test(rest) ? 'income' : 'expense';
  const words = rest.toLowerCase();
  let category: Category | null = null;
  if (kind === 'expense') {
    let best = 0;
    for (const c of categories(ws)) {
      const keys = [c.name.toLowerCase(), ...c.keywords.split(',').map((k) => k.trim().toLowerCase()).filter(Boolean)];
      for (const k of keys) if (k && words.includes(k) && k.length > best) { best = k.length; category = c; }
    }
  }
  const note = rest.replace(/^(at|on|for)\s+/i, '').replace(/^\w/, (c) => c.toUpperCase()) || (kind === 'income' ? 'Income' : 'Expense');
  return { amount, kind, date, category_id: category?.id ?? null, category: category?.name ?? null, note: note.slice(0, 80) };
}

export interface NewTxn { date: string; amount: number; kind: 'expense' | 'income'; category_id?: number | null; goal_id?: number | null; note: string }
export function addTxn(ws: string, t: NewTxn): Txn {
  let category_id = t.kind === 'income' ? null : (t.category_id ?? null);
  if (t.goal_id != null) {
    if (t.kind !== 'expense' || !goals(ws).some((g) => g.id === t.goal_id)) throw new AppError('Unknown goal');
    category_id = goalCategory(ws);
  }
  if (t.kind === 'expense' && category_id === null) throw new AppError('Pick a category for this expense');
  if (category_id !== null && !categories(ws).some((c) => c.id === category_id)) throw new AppError('Unknown category');
  const r = db().prepare('INSERT INTO txns (ws, date, amount, kind, category_id, goal_id, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(ws, t.date, t.amount, t.kind, category_id, t.goal_id ?? null, t.note, new Date().toISOString());
  return db().prepare('SELECT id, date, amount, kind, category_id, goal_id, note FROM txns WHERE id = ?').get(Number(r.lastInsertRowid)) as unknown as Txn;
}
export const removeTxn = (ws: string, id: number) => db().prepare('DELETE FROM txns WHERE ws = ? AND id = ?').run(ws, id).changes > 0;

/** Contributions to goals live in the "Goals" category of the last (savings) bucket, creating it if needed. */
function goalCategory(ws: string): number {
  const bs = buckets(ws); const last = bs[bs.length - 1];
  const found = categories(ws).find((c) => c.name === 'Goals');
  if (found) return found.id;
  return Number(db().prepare('INSERT INTO categories (ws, bucket_id, name, emoji, keywords) VALUES (?, ?, ?, ?, ?)').run(ws, last.id, 'Goals', '🎯', 'goal').lastInsertRowid);
}

export function addGoal(ws: string, g: { name: string; emoji: string; target: number; deadline: string }) {
  const r = db().prepare('INSERT INTO goals (ws, name, emoji, target, deadline, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(ws, g.name, g.emoji, g.target, g.deadline, new Date().toISOString());
  return goalsView(ws).find((x) => x.id === Number(r.lastInsertRowid));
}
export function removeGoal(ws: string, id: number) {
  db().prepare('UPDATE txns SET goal_id = NULL WHERE ws = ? AND goal_id = ?').run(ws, id);
  return db().prepare('DELETE FROM goals WHERE ws = ? AND id = ?').run(ws, id).changes > 0;
}

/** Save the plan: income, method and buckets (percentages must add up to 100). Removed buckets hand their categories to the first bucket. */
export function saveBudget(ws: string, plan: { income: number; method: 'preset' | 'custom'; buckets: { id?: number; name: string; pct: number; color: string }[] }) {
  const list = plan.method === 'preset' ? PRESET.map((p, i) => ({ ...p, id: buckets(ws)[i]?.id })) : plan.buckets;
  if (!list.length) throw new AppError('Add at least one bucket');
  const total = Math.round(list.reduce((a, b) => a + b.pct, 0) * 100) / 100;
  if (total !== 100) throw new AppError(`Your split adds up to ${total}%. Make it exactly 100%.`);
  if (new Set(list.map((b) => b.name.toLowerCase())).size !== list.length) throw new AppError('Each bucket needs its own name');
  const d = db(); const existing = buckets(ws);
  d.exec('BEGIN');
  try {
    d.prepare('UPDATE workspaces SET income = ?, method = ? WHERE ws = ?').run(plan.income, plan.method, ws);
    const keep: number[] = [];
    list.forEach((b, i) => {
      if (b.id && existing.some((e) => e.id === b.id)) { d.prepare('UPDATE buckets SET name = ?, pct = ?, color = ?, sort = ? WHERE ws = ? AND id = ?').run(b.name, b.pct, b.color, i, ws, b.id); keep.push(b.id); }
      else keep.push(Number(d.prepare('INSERT INTO buckets (ws, name, pct, color, sort) VALUES (?, ?, ?, ?, ?)').run(ws, b.name, b.pct, b.color, i).lastInsertRowid));
    });
    const gone = existing.filter((e) => !keep.includes(e.id));
    for (const g of gone) { d.prepare('UPDATE categories SET bucket_id = ? WHERE ws = ? AND bucket_id = ?').run(keep[0], ws, g.id); d.prepare('DELETE FROM buckets WHERE ws = ? AND id = ?').run(ws, g.id); }
    d.exec('COMMIT');
  } catch (e) { d.exec('ROLLBACK'); throw e; }
  return { settings: settings(ws), buckets: buckets(ws) };
}

export function addCategory(ws: string, c: { bucket_id: number; name: string; emoji: string; keywords: string }) {
  if (!buckets(ws).some((b) => b.id === c.bucket_id)) throw new AppError('Unknown bucket');
  if (categories(ws).some((x) => x.name.toLowerCase() === c.name.toLowerCase())) throw new AppError('You already have that category');
  const r = db().prepare('INSERT INTO categories (ws, bucket_id, name, emoji, keywords) VALUES (?, ?, ?, ?, ?)').run(ws, c.bucket_id, c.name, c.emoji, c.keywords);
  return categories(ws).find((x) => x.id === Number(r.lastInsertRowid));
}
export function moveCategory(ws: string, id: number, bucket_id: number) {
  if (!buckets(ws).some((b) => b.id === bucket_id)) throw new AppError('Unknown bucket');
  if (db().prepare('UPDATE categories SET bucket_id = ? WHERE ws = ? AND id = ?').run(bucket_id, ws, id).changes === 0) throw new AppError('Unknown category', 404);
  return categories(ws).find((x) => x.id === id);
}

/* ---------------------------------- export ---------------------------------- */
export function exportRows(ws: string, month?: string) {
  const [from, to] = month ? monthRange(month) : ['0000-01-01', '9999-12-31'];
  const cats = new Map(categories(ws).map((c) => [c.id, c])); const bs = new Map(buckets(ws).map((b) => [b.id, b])); const gs = new Map(goals(ws).map((g) => [g.id, g]));
  return txns(ws, from, to).reverse().map((t) => {
    const c = t.category_id !== null ? cats.get(t.category_id) : undefined;
    return { date: t.date, kind: t.kind, amount: t.amount / 100, category: c?.name ?? (t.kind === 'income' ? 'Income' : ''), bucket: c ? bs.get(c.bucket_id)?.name ?? '' : '', goal: t.goal_id ? gs.get(t.goal_id)?.name ?? '' : '', note: t.note };
  });
}
const csvCell = (v: string | number) => { const s = String(v); return /[",\n]/.test(s) || /^[=+\-@]/.test(s) ? `"${(/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""')}"` : s; };
export function toCsv(rows: ReturnType<typeof exportRows>) {
  const head = ['Date', 'Type', 'Amount (USD)', 'Category', 'Bucket', 'Goal', 'Note'];
  return [head.join(','), ...rows.map((r) => [r.date, r.kind, (r.kind === 'expense' ? -r.amount : r.amount).toFixed(2), r.category, r.bucket, r.goal, r.note].map(csvCell).join(','))].join('\r\n') + '\r\n';
}

/* ---------------------------------- seed ---------------------------------- */
const CATS: [number, string, string, string][] = [
  [0, 'Rent', '🏠', 'rent,landlord'], [0, 'Groceries', '🥦', 'grocery,groceries,trader joe,safeway,whole foods,costco,aldi,market'], [0, 'Utilities', '💡', 'electric,internet,wifi,water bill,phone bill,utility,pg&e'],
  [0, 'Transport', '🚌', 'uber,lyft,gas,metro,bus,train,parking,bart,subway'], [0, 'Health', '🩺', 'pharmacy,doctor,dentist,insurance,cvs,walgreens'],
  [1, 'Eating out', '🍜', 'coffee,cafe,restaurant,pizza,burger,lunch,dinner,brunch,tacos,boba,starbucks,chipotle'], [1, 'Shopping', '🛍️', 'amazon,target,clothes,shoes,ikea,gift'],
  [1, 'Fun', '🎬', 'movie,concert,netflix,spotify,game,tickets,bowling,museum'], [1, 'Travel', '✈️', 'flight,hotel,airbnb,trip'],
  [2, 'Emergency fund', '🛟', 'emergency'], [2, 'Investing', '📈', 'invest,index fund,roth,ira,401k,brokerage'],
];
const GOALS: [string, string, number, number, number][] = [['Emergency fund', '🛟', 300000, 6, 115000], ['Japan trip', '🗼', 240000, 9, 62000], ['New laptop', '💻', 150000, 4, 30000]];
const SPEND: [number, number, number, string][] = [ // [catIndex, min cents, max cents, note] picked by a seeded PRNG
  [1, 2800, 9800, 'Trader Joe\'s'], [1, 3500, 12000, 'Safeway run'], [5, 450, 780, 'Coffee'], [5, 1400, 3800, 'Lunch with team'], [5, 3200, 7800, 'Dinner out'],
  [3, 900, 2600, 'Lyft'], [3, 3800, 5200, 'Gas'], [6, 1500, 6500, 'Amazon order'], [7, 1200, 4500, 'Movie night'], [4, 1200, 3500, 'Pharmacy'], [6, 2500, 8000, 'Target'], [5, 600, 1500, 'Boba'],
];

function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }; }

export function ensureWorkspace(ws: string) {
  const d = db();
  if (d.prepare('SELECT 1 FROM workspaces WHERE ws = ?').get(ws)) return;
  d.exec('BEGIN');
  try {
    d.prepare('INSERT INTO workspaces (ws, income, method, created_at) VALUES (?, ?, ?, ?)').run(ws, 420000, 'preset', new Date().toISOString());
    const bIds = PRESET.map((p, i) => Number(d.prepare('INSERT INTO buckets (ws, name, pct, color, sort) VALUES (?, ?, ?, ?, ?)').run(ws, p.name, p.pct, p.color, i).lastInsertRowid));
    const cIds = CATS.map(([b, name, emoji, kw]) => Number(d.prepare('INSERT INTO categories (ws, bucket_id, name, emoji, keywords) VALUES (?, ?, ?, ?, ?)').run(ws, bIds[b], name, emoji, kw).lastInsertRowid));
    const goalCat = Number(d.prepare('INSERT INTO categories (ws, bucket_id, name, emoji, keywords) VALUES (?, ?, ?, ?, ?)').run(ws, bIds[2], 'Goals', '🎯', 'goal').lastInsertRowid);
    const today = todayIso(); const now = new Date().toISOString();
    const ins = d.prepare('INSERT INTO txns (ws, date, amount, kind, category_id, goal_id, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    const gIds = GOALS.map(([name, emoji, target, months]) => Number(d.prepare('INSERT INTO goals (ws, name, emoji, target, deadline, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(ws, name, emoji, target, `${addMonths(today.slice(0, 7), months)}-28`, now).lastInsertRowid));
    const rand = rng(20261211);
    const start = `${addMonths(today.slice(0, 7), -2)}-01`;
    for (let day = start; day <= today; day = addDays(day, 1)) {
      const dom = Number(day.slice(8, 10)); const m = day.slice(0, 7); const first = monthsBetween(start.slice(0, 7), m) === 0;
      if (dom === 1) { ins.run(ws, day, 210000, 'income', null, null, 'Paycheck', now); ins.run(ws, day, 145000, 'expense', cIds[0], null, 'Rent', now); }
      if (dom === 15) ins.run(ws, day, 210000, 'income', null, null, 'Paycheck', now);
      if (dom === 5) { ins.run(ws, day, 6500, 'expense', cIds[2], null, 'Internet', now); ins.run(ws, day, 1599, 'expense', cIds[7], null, 'Spotify + Netflix', now); }
      if (dom === 12) ins.run(ws, day, 8400 + Math.round(rand() * 3000), 'expense', cIds[2], null, 'Electric bill', now);
      if (dom === 16) { ins.run(ws, day, 25000, 'expense', cIds[10], null, 'Roth IRA', now); ins.run(ws, day, 15000, 'expense', cIds[9], null, 'Emergency fund top-up', now); }
      if (dom === 2) GOALS.forEach((g, i) => { const each = Math.round(g[4] / 3 / 100) * 100; ins.run(ws, day, first ? g[4] - 2 * each : each, 'expense', goalCat, gIds[i], `${g[0]} deposit`, now); });
      if (dom === 20 && first) ins.run(ws, day, 32000, 'expense', cIds[8], null, 'Weekend flight to Portland', now);
      const n = rand() < 0.15 && day < addDays(today, -14) ? 0 : 1 + Math.floor(rand() * 2.2);
      for (let k = 0; k < n; k++) { const [ci, lo, hi, note] = SPEND[Math.floor(rand() * SPEND.length)]; ins.run(ws, day, lo + Math.round(rand() * (hi - lo)), 'expense', cIds[ci], null, note, now); }
    }
    d.exec('COMMIT');
  } catch (e) { d.exec('ROLLBACK'); throw e; }
}

export function resetWorkspace(ws: string) {
  for (const t of ['txns', 'goals', 'categories', 'buckets', 'workspaces']) db().prepare(`DELETE FROM ${t} WHERE ws = ?`).run(ws);
  ensureWorkspace(ws);
}
