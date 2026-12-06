import { describe, expect, it } from 'vitest';
import type { ProgressLogs, TrackerItem } from '../types/tracker';
import { TIME_SLOTS_15M, isWithinBackfillWindow } from './dateUtils';
import { generateIcsContent } from './icsExport';
import {
  calculateDashboardStats,
  calculateStreak,
  getItemTotalValue,
  isItemCompletedOnDate,
  isItemScheduledOnDate,
  sortTrackerItems,
} from './scheduleUtils';

function makeHabit(overrides: Partial<TrackerItem> = {}): TrackerItem {
  return {
    id: 'h1',
    title: '喝水 8 杯',
    description: '',
    itemType: 'habit',
    tags: ['健康'],
    trackingMode: 'numeric',
    targetValue: 8,
    stepValue: 1,
    unit: '杯',
    recurrence: { type: 'daily' },
    reminder: { enabled: true, time: '09:00', sound: true },
    color: 'emerald',
    archived: false,
    createdAt: '2026-12-01T08:00:00.000Z',
    ...overrides,
  };
}

describe('dateUtils & backfill window', () => {
  it('allows today and past 6 days (7-day window total)', () => {
    const today = '2026-12-06';
    expect(isWithinBackfillWindow('2026-12-06', today, 7)).toBe(true);
    expect(isWithinBackfillWindow('2026-11-30', today, 7)).toBe(true);
    expect(isWithinBackfillWindow('2026-11-29', today, 7)).toBe(false);
    expect(isWithinBackfillWindow('2026-12-07', today, 7)).toBe(false);
  });

  it('generates 96 15-minute time slots from 00:00 to 23:45', () => {
    expect(TIME_SLOTS_15M).toHaveLength(96);
    expect(TIME_SLOTS_15M[0]).toBe('00:00');
    expect(TIME_SLOTS_15M[1]).toBe('00:15');
    expect(TIME_SLOTS_15M[36]).toBe('09:00');
    expect(TIME_SLOTS_15M[95]).toBe('23:45');
  });
});

describe('scheduleUtils & streaks', () => {
  it('calculates daily habit streak even if today is still pending', () => {
    const habit = makeHabit({ trackingMode: 'boolean', targetValue: 1 });
    const logs: ProgressLogs = {
      h1: {
        '2026-12-03': 1,
        '2026-12-04': 1,
        '2026-12-05': 1,
      },
    };
    expect(calculateStreak(habit, logs, '2026-12-06')).toEqual({ count: 3, unit: '天' });
    logs.h1['2026-12-06'] = 1;
    expect(calculateStreak(habit, logs, '2026-12-06')).toEqual({ count: 4, unit: '天' });
  });

  it('skips non-scheduled weekdays for weekday-specific habits', () => {
    // 2026-12-06 is Sunday; 2026-12-04 is Friday (5), 2026-12-02 is Wednesday (3)
    const habit = makeHabit({
      trackingMode: 'boolean',
      targetValue: 1,
      recurrence: { type: 'weekdays', weekdays: [3, 5] },
    });
    expect(isItemScheduledOnDate(habit, {}, '2026-12-06')).toBe(false);
    expect(isItemScheduledOnDate(habit, {}, '2026-12-04')).toBe(true);

    const logs: ProgressLogs = {
      h1: {
        '2026-12-02': 1,
        '2026-12-04': 1,
      },
    };
    expect(calculateStreak(habit, logs, '2026-12-06')).toEqual({ count: 2, unit: '天' });
  });

  it('tracks cumulative progress for long-term goals', () => {
    const goal = makeHabit({
      id: 'g1',
      title: '閱讀《原子習慣》',
      itemType: 'goal',
      trackingMode: 'numeric',
      targetValue: 300,
      stepValue: 20,
      unit: '頁',
      recurrence: { type: 'once' },
    });
    const logs: ProgressLogs = {
      g1: {
        '2026-12-04': 100,
        '2026-12-05': 120,
        '2026-12-06': 80,
      },
    };
    expect(getItemTotalValue('g1', logs)).toBe(300);
    expect(isItemCompletedOnDate(goal, logs, '2026-12-06')).toBe(true);
  });

  it('computes dashboard stats filtered by tag', () => {
    const h1 = makeHabit({ id: 'h1', tags: ['健康'], trackingMode: 'boolean', targetValue: 1 });
    const h2 = makeHabit({ id: 'h2', title: '寫程式', tags: ['工作'], trackingMode: 'boolean', targetValue: 1 });
    const logs: ProgressLogs = {
      h1: { '2026-12-06': 1 },
      h2: {},
    };

    const allStats = calculateDashboardStats([h1, h2], logs, '2026-12-06', null);
    expect(allStats.todayCompleted).toBe(1);
    expect(allStats.todayTotal).toBe(2);
    expect(allStats.todayRate).toBe(50);

    const healthStats = calculateDashboardStats([h1, h2], logs, '2026-12-06', '健康');
    expect(healthStats.todayCompleted).toBe(1);
    expect(healthStats.todayTotal).toBe(1);
    expect(healthStats.todayRate).toBe(100);
  });

  it('sorts daily items chronologically by scheduledTime, with untimed items after timed ones', () => {
    const hUntimed = makeHabit({ id: 'u1', title: '不指定時間' });
    const hTen = makeHabit({ id: 't10', title: '10點開會', scheduledTime: '10:00' });
    const hNineFifteen = makeHabit({ id: 't915', title: '9點15喝水', scheduledTime: '09:15' });
    const hNine = makeHabit({ id: 't9', title: '9點晨讀', scheduledTime: '09:00' });

    const logs: ProgressLogs = {
      t9: { '2026-12-06': 8 }, // completed
    };

    const sorted = sortTrackerItems([hUntimed, hTen, hNine, hNineFifteen], logs, '2026-12-06');
    // Incomplete items sorted by time (09:15 -> 10:00 -> untimed), completed items after (09:00)
    expect(sorted.map((it) => it.id)).toEqual(['t915', 't10', 'u1', 't9']);
  });
});

describe('icsExport', () => {
  it('generates valid VCALENDAR with RRULE and VALARM', () => {
    const habit = makeHabit({
      recurrence: { type: 'weekdays', weekdays: [1, 3, 5] },
      reminder: { enabled: true, time: '20:30', sound: true },
    });
    const ics = generateIcsContent([habit], '2026-12-06');
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('SUMMARY:喝水 8 杯');
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR');
    expect(ics).toContain('DTSTART:20261206T203000');
    expect(ics).toContain('BEGIN:VALARM');
  });
});
