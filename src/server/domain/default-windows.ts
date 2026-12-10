import { addDaysToKey, todayKeyIST } from "@/lib/format";

const WINDOWS: Array<[string, string]> = [
  ["09:00", "11:00"],
  ["11:00", "13:00"],
  ["16:00", "18:00"],
  ["18:00", "20:00"],
];

/** Four windows a day for the next `days` days (India dates), ready for createMany. */
export function defaultWindowRows(societyId: string, capacity: number, days = 14) {
  const rows: Array<{ societyId: string; date: Date; startTime: string; endTime: string; capacity: number }> = [];
  const start = todayKeyIST();
  for (let d = 0; d < days; d++) {
    const date = new Date(`${addDaysToKey(start, d)}T00:00:00Z`);
    for (const [startTime, endTime] of WINDOWS) rows.push({ societyId, date, startTime, endTime, capacity });
  }
  return rows;
}
