/**
 * Budget rules
 * ------------
 * - Every day of the month adds the user's daily amount (₹250 unless they change it).
 * - Whatever is not spent carries forward to the next day.
 * - Overspending also carries forward: tomorrow starts with the daily amount minus the overspend.
 * - On the 1st of every month everything resets: the carry-over goes back to 0.
 *
 * Balances are never stored. They are always derived from the per-day spend
 * entries, so editing any past day automatically fixes every later day.
 *
 * The budget starts on the day the app is first used (`startKey`): days before it get nothing,
 * so installing mid-month doesn't hand out money for days that already passed.
 *
 * Changing the daily amount applies from the day it is changed onwards:
 * earlier days keep the amount they had, so past balances never shift.
 */

/** Default daily amount, used until the user picks their own. */
export const DAILY_ALLOWANCE = 250;

/** Spend per calendar day, keyed by 'YYYY-MM-DD'. Days with no entry count as ₹0 spent. */
export type Entries = Record<string, number>;

/** Daily amount history: each entry applies from `from` (YYYY-MM-DD) until the next one. */
export type AllowancePlan = { from: string; amount: number }[];

export type DayRow = {
  key: string; // YYYY-MM-DD
  day: number; // 1..31
  allowance: number; // daily amount for this day
  carryIn: number; // balance brought from the previous day (0 on the 1st)
  available: number; // carryIn + allowance
  spent: number;
  logged: boolean; // the user entered a value for this day
  closing: number; // available - spent  → becomes tomorrow's carryIn
};

export type MonthSummary = {
  monthLabel: string;
  daysInMonth: number;
  today: DayRow;
  rows: DayRow[]; // day 1 .. today
  tomorrowAllowance: number; // daily amount on the next day
  tomorrowAvailable: number; // what tomorrow will start with
  tomorrowIsNewMonth: boolean;
  totalSpent: number;
  totalAllowance: number; // allowance earned so far this month
};

const pad = (n: number) => String(n).padStart(2, '0');

export function dateKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function daysInMonth(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
}

/** The daily amount in effect on a given day. */
export function allowanceOn(plan: AllowancePlan, key: string): number {
  if (plan.length === 0) return DAILY_ALLOWANCE;
  let amount = plan[0].amount; // days before the first setting use the first amount
  for (const p of plan) {
    if (p.from <= key) amount = p.amount;
    else break;
  }
  return amount;
}

/** Set the daily amount from `from` onwards (replaces any later changes). */
export function setAllowanceFrom(plan: AllowancePlan, from: string, amount: number): AllowancePlan {
  return [...plan.filter((p) => p.from < from), { from, amount }];
}

export function summarize(
  entries: Entries,
  now: Date = new Date(),
  plan: AllowancePlan = [],
  startKey?: string,
): MonthSummary {
  const y = now.getFullYear();
  const m = now.getMonth();
  const todayNum = now.getDate();
  const dim = daysInMonth(now);

  const rows: DayRow[] = [];
  let carry = 0; // monthly reset: day 1 always starts with 0 carry
  let totalSpent = 0;
  let totalAllowance = 0;

  for (let day = 1; day <= todayNum; day++) {
    const key = dateKey(new Date(y, m, day));
    const allowance = startKey && key < startKey ? 0 : allowanceOn(plan, key);
    const logged = entries[key] !== undefined;
    const spent = entries[key] ?? 0;
    const available = carry + allowance;
    const closing = available - spent;
    rows.push({ key, day, allowance, carryIn: carry, available, spent, logged, closing });
    totalSpent += spent;
    totalAllowance += allowance;
    carry = closing;
  }

  const today = rows[rows.length - 1];
  const tomorrowIsNewMonth = todayNum === dim;
  const tomorrowAllowance = allowanceOn(plan, dateKey(new Date(y, m, todayNum + 1)));

  return {
    monthLabel: now.toLocaleString('en-IN', { month: 'long', year: 'numeric' }),
    daysInMonth: dim,
    today,
    rows,
    tomorrowAllowance,
    tomorrowAvailable: tomorrowIsNewMonth ? tomorrowAllowance : today.closing + tomorrowAllowance,
    tomorrowIsNewMonth,
    totalSpent,
    totalAllowance,
  };
}

export function formatINR(n: number): string {
  const sign = n < 0 ? '-' : '';
  return `${sign}₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`;
}
