import {
  ITEM_TYPE_LABEL,
  type ProgressLogs,
  type TrackerItem,
} from '../types/tracker';
import {
  addDays,
  diffDays,
  getDayOfWeek,
  getPastNDays,
  getWeekDateKeys,
  parseTimeToMinutes,
} from './dateUtils';

export function getAllTagsForItem(item: TrackerItem): string[] {
  const primary = ITEM_TYPE_LABEL[item.itemType];
  const merged = [primary, ...item.tags.filter((t) => t.trim() !== '' && t !== primary)];
  return Array.from(new Set(merged));
}

export function itemMatchesTag(item: TrackerItem, selectedTag: string | null): boolean {
  if (!selectedTag) return true;
  return getAllTagsForItem(item).includes(selectedTag);
}

export function getItemDayValue(
  itemId: string,
  logs: ProgressLogs,
  dateKey: string
): number {
  return logs[itemId]?.[dateKey] ?? 0;
}

export function getItemTotalValue(itemId: string, logs: ProgressLogs): number {
  const itemLogs = logs[itemId];
  if (!itemLogs) return 0;
  return Object.values(itemLogs).reduce((sum, v) => sum + (v > 0 ? v : 0), 0);
}

export function isItemScheduledOnDate(
  item: TrackerItem,
  logs: ProgressLogs,
  dateKey: string
): boolean {
  if (item.archived) return false;

  if (item.itemType === 'habit') {
    if (item.recurrence.type === 'weekdays') {
      const days = item.recurrence.weekdays ?? [];
      return days.includes(getDayOfWeek(dateKey));
    }
    return true;
  }

  // Single tasks & long-term goals: active if they have activity on that day,
  // or are not yet completed, or have a deadline >= dateKey.
  const dayVal = getItemDayValue(item.id, logs, dateKey);
  if (dayVal > 0) return true;

  const totalVal = getItemTotalValue(item.id, logs);
  const target = item.trackingMode === 'boolean' ? 1 : Math.max(1, item.targetValue);
  if (totalVal >= target) {
    // Completed on some other day; still allow showing if it wasn't completed before dateKey
    return false;
  }
  return true;
}

export function isItemCompletedOnDate(
  item: TrackerItem,
  logs: ProgressLogs,
  dateKey: string
): boolean {
  const target = item.trackingMode === 'boolean' ? 1 : Math.max(1, item.targetValue);

  if (item.itemType === 'habit') {
    return getItemDayValue(item.id, logs, dateKey) >= target;
  }

  if (item.itemType === 'task') {
    return getItemTotalValue(item.id, logs) >= target;
  }

  // For cumulative long-term goals, any positive log counts as daily progress activity,
  // while total completion is total >= target.
  return getItemTotalValue(item.id, logs) >= target;
}

export function getItemCompletionRatio(
  item: TrackerItem,
  logs: ProgressLogs,
  dateKey: string
): number {
  const target = item.trackingMode === 'boolean' ? 1 : Math.max(1, item.targetValue);
  const value =
    item.itemType === 'habit'
      ? getItemDayValue(item.id, logs, dateKey)
      : getItemTotalValue(item.id, logs);
  return Math.min(1, Math.max(0, value / target));
}

export function getWeeklyProgress(
  item: TrackerItem,
  logs: ProgressLogs,
  dateKey: string
): { completedDays: number; targetDays: number } {
  const weekKeys = getWeekDateKeys(dateKey);
  const target = item.trackingMode === 'boolean' ? 1 : Math.max(1, item.targetValue);
  const completedDays = weekKeys.filter(
    (k) => getItemDayValue(item.id, logs, k) >= target
  ).length;
  return {
    completedDays,
    targetDays: Math.max(1, item.recurrence.weeklyTarget ?? 3),
  };
}

/**
 * Calculates current streak for an item as of `todayKey`.
 * - Daily/weekday habits: consecutive scheduled days completed (allowing today to still be pending if yesterday was completed).
 * - Weekly target habits: consecutive weeks meeting target (in weeks).
 * - Tasks/goals: consecutive days with logged progress.
 */
export function calculateStreak(
  item: TrackerItem,
  logs: ProgressLogs,
  todayKey: string
): { count: number; unit: '天' | '週' } {
  if (item.itemType === 'habit' && item.recurrence.type === 'weekly_target') {
    const targetDays = Math.max(1, item.recurrence.weeklyTarget ?? 3);
    const currentWeekKeys = getWeekDateKeys(todayKey);
    const currentWeekMonday = currentWeekKeys[0];
    const currentWeekDone = getWeeklyProgress(item, logs, todayKey).completedDays >= targetDays;

    let streakWeeks = currentWeekDone ? 1 : 0;
    let checkMonday = addDays(currentWeekMonday, -7);

    for (let i = 0; i < 104; i++) {
      const done = getWeeklyProgress(item, logs, checkMonday).completedDays >= targetDays;
      if (done) {
        streakWeeks++;
        checkMonday = addDays(checkMonday, -7);
      } else {
        break;
      }
    }
    return { count: streakWeeks, unit: '週' };
  }

  const isDoneOn = (d: string) => {
    if (item.itemType === 'habit') {
      const target = item.trackingMode === 'boolean' ? 1 : Math.max(1, item.targetValue);
      return getItemDayValue(item.id, logs, d) >= target;
    }
    return getItemDayValue(item.id, logs, d) > 0;
  };

  const isScheduledOn = (d: string) => {
    if (item.itemType === 'habit' && item.recurrence.type === 'weekdays') {
      return (item.recurrence.weekdays ?? []).includes(getDayOfWeek(d));
    }
    return true;
  };

  let streak = 0;
  let cursor = todayKey;

  // Allow today to still be in progress without breaking yesterday's streak
  if (!isDoneOn(cursor)) {
    cursor = addDays(cursor, -1);
  }

  for (let i = 0; i < 365; i++) {
    if (!isScheduledOn(cursor)) {
      cursor = addDays(cursor, -1);
      continue;
    }
    if (isDoneOn(cursor)) {
      streak++;
      cursor = addDays(cursor, -1);
    } else {
      break;
    }
  }

  return { count: streak, unit: '天' };
}

export interface HeatmapDayCell {
  dateKey: string;
  score: number; // 0..1 average activity intensity
  completedCount: number;
  totalCount: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface TrendPoint {
  dateKey: string;
  label: string;
  rate: number; // 0..100
  completedCount: number;
  scheduledCount: number;
}

export interface DashboardStats {
  todayRate: number;
  todayCompleted: number;
  todayTotal: number;
  bestStreak: number;
  totalLoggedActions: number;
  heatmap: HeatmapDayCell[];
  trend: TrendPoint[];
}

export function calculateDashboardStats(
  items: TrackerItem[],
  logs: ProgressLogs,
  todayKey: string,
  selectedTag: string | null,
  heatmapDays = 182,
  trendDays = 14
): DashboardStats {
  const filteredItems = items.filter((it) => !it.archived && itemMatchesTag(it, selectedTag));

  // Today's summary
  const todayScheduled = filteredItems.filter((it) => isItemScheduledOnDate(it, logs, todayKey));
  const todayCompleted = todayScheduled.filter((it) => {
    if (it.itemType === 'habit') {
      return isItemCompletedOnDate(it, logs, todayKey);
    }
    if (it.itemType === 'task') {
      return isItemCompletedOnDate(it, logs, todayKey);
    }
    // For a long-term goal, count as completed today if total reached OR user logged progress today
    return (
      isItemCompletedOnDate(it, logs, todayKey) ||
      getItemDayValue(it.id, logs, todayKey) > 0
    );
  }).length;

  const todayTotal = todayScheduled.length;
  const todayRate = todayTotal === 0 ? 0 : Math.round((todayCompleted / todayTotal) * 100);

  // Best current streak across filtered items (in days, converting weeks to days*7 for comparison or keeping max day streak)
  let bestStreak = 0;
  for (const item of filteredItems) {
    const s = calculateStreak(item, logs, todayKey);
    const comparable = s.unit === '週' ? s.count * 7 : s.count;
    if (comparable > bestStreak) {
      bestStreak = comparable;
    }
  }

  // Total logged days/actions across filtered items
  let totalLoggedActions = 0;
  for (const item of filteredItems) {
    const itemLogs = logs[item.id] ?? {};
    for (const val of Object.values(itemLogs)) {
      if (val > 0) totalLoggedActions++;
    }
  }

  // Heatmap
  const heatmapKeys = getPastNDays(heatmapDays, todayKey);
  const heatmap: HeatmapDayCell[] = heatmapKeys.map((dateKey) => {
    let activeCompleted = 0;
    let activeScheduled = 0;

    for (const item of filteredItems) {
      const dayVal = getItemDayValue(item.id, logs, dateKey);
      if (item.itemType === 'habit') {
        if (isItemScheduledOnDate(item, logs, dateKey)) {
          activeScheduled++;
          const target = item.trackingMode === 'boolean' ? 1 : Math.max(1, item.targetValue);
          if (dayVal >= target) activeCompleted++;
        }
      } else if (dayVal > 0) {
        activeScheduled++;
        activeCompleted++;
      }
    }

    const score = activeScheduled === 0 ? 0 : activeCompleted / activeScheduled;
    let level: 0 | 1 | 2 | 3 | 4 = 0;
    if (activeCompleted > 0) {
      if (score >= 0.85) level = 4;
      else if (score >= 0.6) level = 3;
      else if (score >= 0.3) level = 2;
      else level = 1;
    }

    return {
      dateKey,
      score,
      completedCount: activeCompleted,
      totalCount: activeScheduled,
      level,
    };
  });

  // Trend chart (last N days)
  const trendKeys = getPastNDays(trendDays, todayKey);
  const trend: TrendPoint[] = trendKeys.map((dateKey) => {
    const scheduled = filteredItems.filter((it) => {
      if (it.itemType === 'habit') {
        return isItemScheduledOnDate(it, logs, dateKey);
      }
      return getItemDayValue(it.id, logs, dateKey) > 0;
    });
    const completed = scheduled.filter((it) => {
      if (it.itemType === 'habit') {
        const target = it.trackingMode === 'boolean' ? 1 : Math.max(1, it.targetValue);
        return getItemDayValue(it.id, logs, dateKey) >= target;
      }
      return getItemDayValue(it.id, logs, dateKey) > 0;
    });

    const parts = dateKey.split('-');
    const label = `${Number(parts[1])}/${Number(parts[2])}`;
    const rate = scheduled.length === 0 ? 0 : Math.round((completed.length / scheduled.length) * 100);
    return {
      dateKey,
      label,
      rate,
      completedCount: completed.length,
      scheduledCount: scheduled.length,
    };
  });

  return {
    todayRate,
    todayCompleted,
    todayTotal,
    bestStreak,
    totalLoggedActions,
    heatmap,
    trend,
  };
}

export function getDeadlineStatus(
  deadline: string | undefined,
  todayKey: string
): { label: string; isOverdue: boolean; isSoon: boolean } | null {
  if (!deadline) return null;
  const daysLeft = diffDays(todayKey, deadline);
  if (daysLeft < 0) {
    return { label: `已逾期 ${Math.abs(daysLeft)} 天`, isOverdue: true, isSoon: false };
  }
  if (daysLeft === 0) {
    return { label: '今天截止', isOverdue: false, isSoon: true };
  }
  if (daysLeft <= 3) {
    return { label: `剩 ${daysLeft} 天`, isOverdue: false, isSoon: true };
  }
  return { label: `截止 ${deadline}`, isOverdue: false, isSoon: false };
}

export function getItemScheduledMinutes(item: TrackerItem): number | null {
  return parseTimeToMinutes(item.scheduledTime);
}

/**
 * Sorts visible items for a given date:
 * 1. Incomplete items before completed items
 * 2. Items with a scheduledTime sorted chronologically (00:00 -> 23:45), before untimed items
 * 3. Newly created items first as tie-breaker
 */
export function sortTrackerItems(
  items: TrackerItem[],
  logs: ProgressLogs,
  dateKey: string
): TrackerItem[] {
  return [...items].sort((a, b) => {
    const aDone = isItemCompletedOnDate(a, logs, dateKey) ? 1 : 0;
    const bDone = isItemCompletedOnDate(b, logs, dateKey) ? 1 : 0;
    if (aDone !== bDone) return aDone - bDone;

    const aMins = getItemScheduledMinutes(a);
    const bMins = getItemScheduledMinutes(b);
    if (aMins !== null && bMins !== null && aMins !== bMins) {
      return aMins - bMins;
    }
    if (aMins !== null && bMins === null) return -1;
    if (aMins === null && bMins !== null) return 1;

    return b.createdAt.localeCompare(a.createdAt);
  });
}
