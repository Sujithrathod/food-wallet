/**
 * Budget rules
 * ------------
 * - Every day of the month adds ₹250 (DAILY_ALLOWANCE).
 * - Whatever is not spent carries forward to the next day.
 * - Overspending also carries forward: tomorrow starts with ₹250 minus the overspend.
 * - On the 1st of every month everything resets: the carry-over goes back to 0.
 *
 * Balances are never stored. They are always derived from the per-day spend
 * entries, so editing any past day automatically fixes every later day.
 */

export const DAILY_ALLOWANCE = 250;

/** Spend per calendar day, keyed by 'YYYY-MM-DD'. Days with no entry count as ₹0 spent. */
export type Entries = Record<string, number>;

export type DayRow = {
  key: string; // YYYY-MM-DD
  day: number; // 1..31
  carryIn: number; // balance brought from the previous day (0 on the 1st)
  available: number; // carryIn + DAILY_ALLOWANCE
  spent: number;
  logged: boolean; // the user entered a value for this day
  closing: number; // available - spent  → becomes tomorrow's carryIn
};

export type MonthSummary = {
  monthLabel: string;
  daysInMonth: number;
  today: DayRow;
  rows: DayRow[]; // day 1 .. today
  tomorrowAvailable: number; // what tomorrow will start with
  tomorrowIsNewMonth: boolean;
  totalSpent: number;
  totalAllowance: number; // allowance earned so far this month
  monthAllowance: number; // full month allowance
};

const pad = (n: number) => String(n).padStart(2, '0');

export function dateKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function daysInMonth(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
}

export function summarize(entries: Entries, now: Date = new Date()): MonthSummary {
  const y = now.getFullYear();
  const m = now.getMonth();
  const todayNum = now.getDate();
  const dim = daysInMonth(now);

  const rows: DayRow[] = [];
  let carry = 0; // monthly reset: day 1 always starts with 0 carry
  let totalSpent = 0;

  for (let day = 1; day <= todayNum; day++) {
    const key = dateKey(new Date(y, m, day));
    const logged = entries[key] !== undefined;
    const spent = entries[key] ?? 0;
    const available = carry + DAILY_ALLOWANCE;
    const closing = available - spent;
    rows.push({ key, day, carryIn: carry, available, spent, logged, closing });
    totalSpent += spent;
    carry = closing;
  }

  const today = rows[rows.length - 1];
  const tomorrowIsNewMonth = todayNum === dim;

  return {
    monthLabel: now.toLocaleString('en-IN', { month: 'long', year: 'numeric' }),
    daysInMonth: dim,
    today,
    rows,
    tomorrowAvailable: tomorrowIsNewMonth ? DAILY_ALLOWANCE : today.closing + DAILY_ALLOWANCE,
    tomorrowIsNewMonth,
    totalSpent,
    totalAllowance: DAILY_ALLOWANCE * todayNum,
    monthAllowance: DAILY_ALLOWANCE * dim,
  };
}

export function formatINR(n: number): string {
  const sign = n < 0 ? '-' : '';
  return `${sign}₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`;
}
