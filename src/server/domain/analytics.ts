import { addDaysToKey, todayKeyIST } from "@/lib/format";

/** The n day keys (YYYY-MM-DD) ending at endKey, oldest first. */
export function dayKeysEnding(endKey: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => addDaysToKey(endKey, i - (n - 1)));
}

/** Count dates per India calendar day. Dates outside the given keys are ignored. */
export function bucketByDay(dates: Date[], keys: string[]): number[] {
  const index = new Map(keys.map((k, i) => [k, i]));
  const counts = keys.map(() => 0);
  for (const d of dates) {
    const i = index.get(todayKeyIST(d));
    if (i !== undefined) counts[i] = (counts[i] ?? 0) + 1;
  }
  return counts;
}

/** Percentage of delivery attempts that succeeded, one decimal, or null if there were none. */
export function successRate(delivered: number, failed: number): number | null {
  const total = delivered + failed;
  return total === 0 ? null : Math.round((delivered / total) * 1000) / 10;
}

export function average(values: number[]): number | null {
  return values.length === 0 ? null : values.reduce((a, b) => a + b, 0) / values.length;
}

export function percent(part: number, whole: number): number | null {
  return whole <= 0 ? null : Math.round((part / whole) * 100);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function shortDayLabel(key: string): string {
  const [, m = "1", d = "1"] = key.split("-");
  return `${Number(d)} ${MONTHS[Number(m) - 1] ?? ""}`;
}

/** Round a chart maximum up to 1, 2, 5 or 10 times a power of ten. */
export function niceMax(value: number): number {
  if (value <= 1) return 1;
  const pow = 10 ** Math.floor(Math.log10(value));
  const n = value / pow;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return step * pow;
}
