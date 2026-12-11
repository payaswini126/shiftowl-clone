import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { getDb } from './db.js';
import {
  AppError, addCategory, addGoal, addTxn, buckets, categories, ensureWorkspace, exportRows, goalsView, moveCategory, parseQuick, removeGoal, removeTxn,
  resetWorkspace, saveBudget, settings, summary, toCsv, txns,
} from './core.js';
import { addMonths, isDate, isMonth, todayIso } from './time.js';
import { xlsx, type Cell } from './xlsx.js';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '50kb' }));

/** Each browser gets its own seeded workspace (x-workspace header, or ?ws= for file downloads). */
const ws = (req: Request) => { const h = String(req.header('x-workspace') ?? req.query.ws ?? ''); return /^[a-z0-9-]{6,48}$/i.test(h) ? h.toLowerCase() : 'public'; };
const wrap = (fn: (req: Request, res: Response) => unknown) => (req: Request, res: Response, next: NextFunction) => { try { getDb(); ensureWorkspace(ws(req)); fn(req, res); } catch (e) { next(e); } };
const bad = (res: Response, err: z.ZodError) => res.status(400).json({ error: err.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`).join('; ') });
const monthQ = (req: Request) => (typeof req.query.month === 'string' && isMonth(req.query.month) ? req.query.month : todayIso().slice(0, 7));
const day = z.string().refine(isDate, 'must be a YYYY-MM-DD date');
const cents = z.number().int().positive().max(100_000_000);

app.get('/api/health', wrap((_req, res) => res.json({ ok: true, service: 'budgie-api', storage: 'sqlite', today: todayIso(), time: new Date().toISOString() })));

app.get('/api/summary', wrap((req, res) => { const m = monthQ(req); res.json({ ...summary(ws(req), m), prevMonth: addMonths(m, -1), nextMonth: addMonths(m, 1), thisMonth: todayIso().slice(0, 7) }); }));
app.get('/api/setup', wrap((req, res) => res.json({ settings: settings(ws(req)), buckets: buckets(ws(req)), categories: categories(ws(req)) })));

app.get('/api/transactions', wrap((req, res) => {
  const w = ws(req); const m = typeof req.query.month === 'string' && isMonth(req.query.month) ? req.query.month : null;
  const list = m ? txns(w, `${m}-01`, `${m}-31`) : txns(w);
  const q = String(req.query.q ?? '').toLowerCase().trim(); const bucket = Number(req.query.bucket) || 0;
  const cats = new Map(categories(w).map((c) => [c.id, c]));
  res.json({ month: m, transactions: list.filter((t) => (!q || t.note.toLowerCase().includes(q) || (t.category_id && cats.get(t.category_id)?.name.toLowerCase().includes(q))) && (!bucket || (t.category_id !== null && cats.get(t.category_id)?.bucket_id === bucket))) });
}));
const TxnIn = z.object({ date: day, amount: cents, kind: z.enum(['expense', 'income']), category_id: z.number().int().positive().nullable().optional(), goal_id: z.number().int().positive().nullable().optional(), note: z.string().trim().max(80).default('') });
app.post('/api/transactions', wrap((req, res) => {
  const p = TxnIn.safeParse(req.body); if (!p.success) return bad(res, p.error);
  res.status(201).json(addTxn(ws(req), { ...p.data, note: p.data.note || (p.data.kind === 'income' ? 'Income' : 'Expense') }));
}));
app.delete('/api/transactions/:id', wrap((req, res) => { if (!removeTxn(ws(req), Number(req.params.id))) return res.status(404).json({ error: 'Transaction not found' }); res.json({ ok: true }); }));

/** Natural quick add: parse only, or parse and save with { save: true }. */
app.post('/api/quick', wrap((req, res) => {
  const p = z.object({ text: z.string().min(1).max(120), save: z.boolean().default(false) }).safeParse(req.body); if (!p.success) return bad(res, p.error);
  const parsed = parseQuick(ws(req), p.data.text);
  if (!p.data.save) return res.json({ parsed });
  if (parsed.kind === 'expense' && parsed.category_id === null) throw new AppError(`Couldn't tell the category of "${parsed.note}". Pick one in the full form.`);
  res.status(201).json({ parsed, transaction: addTxn(ws(req), parsed) });
}));

app.put('/api/budget', wrap((req, res) => {
  const p = z.object({
    income: cents, method: z.enum(['preset', 'custom']),
    buckets: z.array(z.object({ id: z.number().int().positive().optional(), name: z.string().trim().min(1).max(24), pct: z.number().min(0).max(100), color: z.string().regex(/^#[0-9a-f]{6}$/i) })).max(6),
  }).safeParse(req.body);
  if (!p.success) return bad(res, p.error);
  res.json(saveBudget(ws(req), p.data));
}));
app.post('/api/categories', wrap((req, res) => {
  const p = z.object({ bucket_id: z.number().int().positive(), name: z.string().trim().min(1).max(24), emoji: z.string().min(1).max(8).default('🏷️'), keywords: z.string().max(200).default('') }).safeParse(req.body);
  if (!p.success) return bad(res, p.error);
  res.status(201).json(addCategory(ws(req), p.data));
}));
app.patch('/api/categories/:id', wrap((req, res) => {
  const p = z.object({ bucket_id: z.number().int().positive() }).safeParse(req.body); if (!p.success) return bad(res, p.error);
  res.json(moveCategory(ws(req), Number(req.params.id), p.data.bucket_id));
}));

app.get('/api/goals', wrap((req, res) => res.json({ goals: goalsView(ws(req)) })));
app.post('/api/goals', wrap((req, res) => {
  const p = z.object({ name: z.string().trim().min(1).max(40), emoji: z.string().min(1).max(8).default('🎯'), target: cents, deadline: day }).safeParse(req.body); if (!p.success) return bad(res, p.error);
  if (p.data.deadline <= todayIso()) throw new AppError('Pick a target date in the future');
  res.status(201).json(addGoal(ws(req), p.data));
}));
app.post('/api/goals/:id/contribute', wrap((req, res) => {
  const p = z.object({ amount: cents, date: day.optional() }).safeParse(req.body); if (!p.success) return bad(res, p.error);
  const g = goalsView(ws(req)).find((x) => x.id === Number(req.params.id)); if (!g) throw new AppError('Goal not found', 404);
  addTxn(ws(req), { date: p.data.date ?? todayIso(), amount: p.data.amount, kind: 'expense', goal_id: g.id, note: `${g.name} deposit` });
  res.status(201).json(goalsView(ws(req)).find((x) => x.id === g.id));
}));
app.delete('/api/goals/:id', wrap((req, res) => { if (!removeGoal(ws(req), Number(req.params.id))) return res.status(404).json({ error: 'Goal not found' }); res.json({ ok: true }); }));

const exportMonth = (req: Request) => (typeof req.query.month === 'string' && isMonth(req.query.month) ? req.query.month : undefined);
app.get('/api/export.csv', wrap((req, res) => {
  const m = exportMonth(req);
  res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="budgie-${m ?? 'all'}.csv"` }).send(toCsv(exportRows(ws(req), m)));
}));
app.get('/api/export.xlsx', wrap((req, res) => {
  const w = ws(req); const m = exportMonth(req) ?? todayIso().slice(0, 7);
  const rows = exportRows(w, exportMonth(req));
  const s = summary(w, m);
  const sheet1: Cell[][] = [['Date', 'Type', 'Amount', 'Category', 'Bucket', 'Goal', 'Note'], ...rows.map((r): Cell[] => [{ date: r.date }, r.kind, { money: r.kind === 'expense' ? -r.amount : r.amount }, r.category, r.bucket, r.goal, r.note])];
  const sheet2: Cell[][] = [['Bucket', 'Split %', 'Budget', 'Spent', 'Left'], ...s.buckets.map((b): Cell[] => [b.name, b.pct, { money: b.budget / 100 }, { money: b.spent / 100 }, { money: b.left / 100 }]), ['Income', null, { money: s.income / 100 }, { money: s.spent / 100 }, { money: s.left / 100 }]];
  const buf = xlsx([{ name: 'Transactions', rows: sheet1, widths: [12, 10, 12, 16, 12, 16, 32] }, { name: `Budget ${m}`, rows: sheet2, widths: [16, 10, 12, 12, 12] }]);
  res.set({ 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="budgie-${exportMonth(req) ?? 'all'}.xlsx"` }).send(buf);
}));

app.post('/api/reset', wrap((req, res) => { resetWorkspace(ws(req)); res.json({ ok: true }); }));

app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));
// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: Error & { status?: number; type?: string }, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof AppError) return res.status(err.status).json({ error: err.message });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
  console.error(err); res.status(500).json({ error: 'Something went wrong' });
});

export default app;
