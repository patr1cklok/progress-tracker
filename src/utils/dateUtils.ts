export const WEEKDAY_SHORT_LABELS = ['日', '一', '二', '三', '四', '五', '六'] as const;

export const TIME_SLOTS_15M: readonly string[] = Array.from({ length: 96 }, (_, idx) => {
  const hour = String(Math.floor(idx / 4)).padStart(2, '0');
  const minute = String((idx % 4) * 15).padStart(2, '0');
  return `${hour}:${minute}`;
});

export function parseTimeToMinutes(timeStr?: string): number | null {
  if (!timeStr) return null;
  const parts = timeStr.split(':');
  if (parts.length !== 2) return null;
  const hour = Number(parts[0]);
  const minute = Number(parts[1]);
  if (
    !Number.isInteger(hour) ||
    !Number.isInteger(minute) ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return null;
  }
  return hour * 60 + minute;
}

/**
 * Formats a Date in local calendar time as YYYY-MM-DD.
 */
export function formatDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Parses a YYYY-MM-DD key into a local Date at noon to avoid DST boundary issues.
 */
export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function getTodayKey(now: Date = new Date()): string {
  return formatDateKey(now);
}

export function addDays(dateKey: string, deltaDays: number): string {
  const date = parseDateKey(dateKey);
  date.setDate(date.getDate() + deltaDays);
  return formatDateKey(date);
}

/**
 * Returns an ascending array of YYYY-MM-DD keys ending at `endDateKey` (inclusive).
 */
export function getPastNDays(n: number, endDateKey: string): string[] {
  const result: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    result.push(addDays(endDateKey, -i));
  }
  return result;
}

/**
 * Returns the Monday..Sunday YYYY-MM-DD keys for the week containing `dateKey`.
 */
export function getWeekDateKeys(dateKey: string): string[] {
  const date = parseDateKey(dateKey);
  const jsDay = date.getDay(); // 0=Sun..6=Sat
  const offsetFromMonday = jsDay === 0 ? -6 : 1 - jsDay;
  const mondayKey = addDays(dateKey, offsetFromMonday);
  return Array.from({ length: 7 }, (_, idx) => addDays(mondayKey, idx));
}

export function getDayOfWeek(dateKey: string): number {
  return parseDateKey(dateKey).getDay();
}

export function diffDays(fromKey: string, toKey: string): number {
  const a = parseDateKey(fromKey).getTime();
  const b = parseDateKey(toKey).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

/**
 * Allows editing today and up to the past 6 days (7-day window total).
 */
export function isWithinBackfillWindow(dateKey: string, todayKey: string, windowDays = 7): boolean {
  const diff = diffDays(dateKey, todayKey);
  return diff >= 0 && diff < windowDays;
}

export function formatDisplayDate(dateKey: string, todayKey: string): string {
  const diff = diffDays(dateKey, todayKey);
  const d = parseDateKey(dateKey);
  const weekday = WEEKDAY_SHORT_LABELS[d.getDay()];
  const md = `${d.getMonth() + 1}/${d.getDate()}`;
  if (diff === 0) return `今天 (${md} 週${weekday})`;
  if (diff === 1) return `昨天 (${md} 週${weekday})`;
  return `${md} (週${weekday})`;
}

export function getMinutesUntilTime(timeStr: string, now: Date = new Date()): number | null {
  const totalMinutes = parseTimeToMinutes(timeStr);
  if (totalMinutes === null) return null;
  const hour = Math.floor(totalMinutes / 60);
  const minute = totalMinutes % 60;
  const target = new Date(now);
  target.setHours(hour, minute, 0, 0);
  const diffMs = target.getTime() - now.getTime();
  return Math.ceil(diffMs / 60000);
}
