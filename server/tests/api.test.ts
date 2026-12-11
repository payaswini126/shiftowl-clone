import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../src/app.js';
import { crc32, serial, zip } from '../src/xlsx.js';

const W = (id: string) => ({ 'x-workspace': `test-ws-${id}` });

describe('50/30/20 summary', () => {
  it('splits income into needs, wants and savings', async () => {
    const r = await request(app).get('/api/summary?month=2026-11').set(W('sum'));
    expect(r.status).toBe(200);
    expect(r.body.income).toBe(420000);
    expect(r.body.buckets.map((b: { name: string; budget: number }) => [b.name, b.budget])).toEqual([['Needs', 210000], ['Wants', 126000], ['Savings', 84000]]);
    const needs = r.body.buckets[0];
    expect(needs.spent).toBeGreaterThanOrEqual(145000); // rent at least
    expect(r.body.left).toBe(r.body.income - r.body.spent);
    expect(r.body.daily).toHaveLength(30);
  });
  it('computes safe-to-spend for the current month only', async () => {
    const cur = await request(app).get('/api/summary').set(W('sum'));
    expect(cur.body.month).toBe('2026-12');
    expect(cur.body.safeToSpend.daysLeft).toBe(22);
    expect(cur.body.safeToSpend.perDay).toBe(Math.floor(cur.body.safeToSpend.total / 22));
    const past = await request(app).get('/api/summary?month=2026-10').set(W('sum'));
    expect(past.body.safeToSpend.daysLeft).toBe(0);
    expect(cur.body.streak).toBeGreaterThan(0);
  });
});

describe('quick add', () => {
  it('parses amounts, categories, income and dates', async () => {
    const a = await request(app).post('/api/quick').set(W('quick')).send({ text: '12.50 coffee at blue bottle' });
    expect(a.body.parsed).toMatchObject({ amount: 1250, kind: 'expense', category: 'Eating out', date: '2026-12-10' });
    const b = await request(app).post('/api/quick').set(W('quick')).send({ text: '+2100 paycheck' });
    expect(b.body.parsed).toMatchObject({ amount: 210000, kind: 'income', category: null });
    const c = await request(app).post('/api/quick').set(W('quick')).send({ text: 'uber 18 yesterday' });
    expect(c.body.parsed).toMatchObject({ amount: 1800, category: 'Transport', date: '2026-12-09' });
    const d = await request(app).post('/api/quick').set(W('quick')).send({ text: 'whole foods 64.20', save: true });
    expect(d.status).toBe(201);
    const s = await request(app).get('/api/transactions?month=2026-12&q=whole').set(W('quick'));
    expect(s.body.transactions[0].amount).toBe(6420);
    const e = await request(app).post('/api/quick').set(W('quick')).send({ text: '40 mystery', save: true });
    expect(e.status).toBe(422);
  });
});

describe('budget plan', () => {
  it('saves a custom split that adds to 100 and rejects one that does not', async () => {
    const setup = await request(app).get('/api/setup').set(W('plan'));
    const [n, w, s] = setup.body.buckets;
    const bad = await request(app).put('/api/budget').set(W('plan')).send({ income: 500000, method: 'custom', buckets: [{ ...n, pct: 60 }, { ...w, pct: 30 }, { ...s, pct: 20 }] });
    expect(bad.status).toBe(422);
    const ok = await request(app).put('/api/budget').set(W('plan')).send({ income: 500000, method: 'custom', buckets: [{ ...n, pct: 55 }, { ...w, pct: 20 }, { ...s, pct: 15 }, { name: 'Giving', pct: 10, color: '#6FA8F5' }] });
    expect(ok.status).toBe(200);
    expect(ok.body.buckets).toHaveLength(4);
    const sum = await request(app).get('/api/summary').set(W('plan'));
    expect(sum.body.buckets[3]).toMatchObject({ name: 'Giving', budget: 50000 });
    const back = await request(app).put('/api/budget').set(W('plan')).send({ income: 500000, method: 'preset', buckets: [] });
    expect(back.body.buckets.map((b: { pct: number }) => b.pct)).toEqual([50, 30, 20]);
  });
});

describe('goals', () => {
  it('tracks contributions and the monthly amount needed', async () => {
    const g = await request(app).post('/api/goals').set(W('goal')).send({ name: 'Bike', target: 60000, deadline: '2027-06-28' });
    expect(g.status).toBe(201);
    expect(g.body.perMonth).toBe(10000);
    const c = await request(app).post(`/api/goals/${g.body.id}/contribute`).set(W('goal')).send({ amount: 15000 });
    expect(c.body).toMatchObject({ saved: 15000, pct: 25, perMonth: 7500 });
    const past = await request(app).post('/api/goals').set(W('goal')).send({ name: 'Old', target: 100, deadline: '2026-01-01' });
    expect(past.status).toBe(422);
  });
});

describe('export', () => {
  it('writes CSV with formula-injection protection', async () => {
    await request(app).post('/api/transactions').set(W('csv')).send({ date: '2026-12-10', amount: 500, kind: 'income', note: '=HYPERLINK("x")' });
    const r = await request(app).get('/api/export.csv?month=2026-12').set(W('csv'));
    expect(r.headers['content-type']).toContain('text/csv');
    expect(r.text.split('\r\n')[0]).toBe('Date,Type,Amount (USD),Category,Bucket,Goal,Note');
    expect(r.text).toContain(`"'=HYPERLINK(""x"")"`);
  });
  it('writes a valid xlsx zip', async () => {
    const r = await request(app).get('/api/export.xlsx?month=2026-12').set(W('xlsx')).buffer(true).parse((res, cb) => { const b: Buffer[] = []; res.on('data', (c: Buffer) => b.push(c)); res.on('end', () => cb(null, Buffer.concat(b))); });
    const buf = r.body as Buffer;
    expect(buf.readUInt32LE(0)).toBe(0x04034b50);
    expect(buf.readUInt32LE(buf.length - 22)).toBe(0x06054b50);
    expect(buf.toString('utf8')).toContain('xl/worksheets/sheet2.xml');
    expect(serial('2026-12-10')).toBe(46366);
    expect(crc32(Buffer.from('hello'))).toBe(0x3610a686);
    expect(zip([{ name: 'a.txt', data: Buffer.from('a') }]).length).toBe(30 + 5 + 1 + 46 + 5 + 22);
  });
});

describe('api', () => {
  it('health and 404 are JSON', async () => {
    expect((await request(app).get('/api/health')).body.ok).toBe(true);
    expect((await request(app).get('/api/nope')).status).toBe(404);
  });
});
