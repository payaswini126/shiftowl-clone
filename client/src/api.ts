const KEY = 'budgie-workspace';

export function workspaceId(): string {
  let id = '';
  try { id = localStorage.getItem(KEY) ?? ''; } catch { /* private mode */ }
  if (!/^[a-z0-9-]{6,48}$/.test(id)) { id = `ws-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`; try { localStorage.setItem(KEY, id); } catch { /* ignore */ } }
  return id;
}

export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, headers, ...rest } = init;
  const res = await fetch(path, {
    ...rest, method: init.method ?? (json !== undefined ? 'POST' : 'GET'),
    headers: { 'x-workspace': workspaceId(), ...(json !== undefined ? { 'content-type': 'application/json' } : {}), ...headers },
    body: json !== undefined ? JSON.stringify(json) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `Request failed (${res.status})`);
  return data as T;
}

export interface Bucket { id: number; name: string; pct: number; color: string; sort: number }
export interface BucketRow extends Bucket { budget: number; spent: number; left: number; usedPct: number }
export interface Category { id: number; bucket_id: number; name: string; emoji: string; keywords: string }
export interface Txn { id: number; date: string; amount: number; kind: 'expense' | 'income'; category_id: number | null; goal_id: number | null; note: string }
export interface Badge { key: string; emoji: string; label: string; earned: boolean }
export interface Summary {
  month: string; today: string; method: 'preset' | 'custom'; plannedIncome: number; earned: number; income: number; spent: number; left: number;
  buckets: BucketRow[]; categories: (Category & { spent: number })[]; daily: { date: string; spent: number }[]; savedPct: number;
  safeToSpend: { perDay: number; daysLeft: number; total: number }; streak: number; badges: Badge[]; prevMonth: string; nextMonth: string; thisMonth: string;
}
export interface Setup { settings: { income: number; method: 'preset' | 'custom' }; buckets: Bucket[]; categories: Category[] }
export interface Goal { id: number; name: string; emoji: string; target: number; deadline: string; saved: number; left: number; pct: number; perMonth: number; monthsLeft: number; done: boolean; overdue: boolean }

export const money = (cents: number, digits = 0) => (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: digits, maximumFractionDigits: digits });
export const money2 = (cents: number) => money(cents, 2);
export const monthName = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
export const fmt = (s: string, o: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) => new Date(`${s}T00:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', ...o });
export const PALETTE = ['#BDEFD5', '#F7A8D8', '#F9D65C', '#6FA8F5', '#A99BF0', '#F26B5B'];
/** Bucket fills are pastel; pick readable ink. */
export const INK = '#1E1B3A';
