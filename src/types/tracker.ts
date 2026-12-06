export type ItemType = 'habit' | 'task' | 'goal';

export type TrackingMode = 'boolean' | 'numeric';

export type RecurrenceType = 'daily' | 'weekdays' | 'weekly_target' | 'once';

export type AccentColor = 'emerald' | 'indigo' | 'amber' | 'rose' | 'sky' | 'violet';

export type ThemeMode = 'light' | 'dark';

export interface RecurrenceRule {
  type: RecurrenceType;
  /** 0 = Sunday ... 6 = Saturday */
  weekdays?: number[];
  /** Target completions per week for weekly_target */
  weeklyTarget?: number;
}

export interface ReminderConfig {
  enabled: boolean;
  /** 24h HH:mm format, e.g. "09:00" */
  time: string;
  sound: boolean;
}

export interface TrackerItem {
  id: string;
  title: string;
  description: string;
  itemType: ItemType;
  tags: string[];
  trackingMode: TrackingMode;
  targetValue: number;
  stepValue: number;
  unit: string;
  recurrence: RecurrenceRule;
  /** Optional 24h HH:mm scheduled time in 15-minute increments, e.g. "09:00" */
  scheduledTime?: string;
  /** YYYY-MM-DD optional deadline */
  deadline?: string;
  reminder: ReminderConfig;
  color: AccentColor;
  archived: boolean;
  createdAt: string;
}

/**
 * Progress log map:
 * logs[itemId][YYYY-MM-DD] = numeric value recorded on that calendar day.
 */
export type ProgressLogs = Record<string, Record<string, number>>;

export interface AppSettings {
  theme: ThemeMode;
  notificationsEnabled: boolean;
  soundEnabled: boolean;
}

export interface TrackerStoreData {
  version: 1;
  items: TrackerItem[];
  logs: ProgressLogs;
  settings: AppSettings;
}

export const ITEM_TYPE_LABEL: Record<ItemType, string> = {
  habit: '每日重複',
  task: '單次任務',
  goal: '長期目標',
};

export const ACCENT_COLORS: Record<
  AccentColor,
  {
    label: string;
    bgSoft: string;
    text: string;
    border: string;
    fill: string;
    ring: string;
    dot: string;
  }
> = {
  emerald: {
    label: '翡翠綠',
    bgSoft: 'bg-emerald-500/12 dark:bg-emerald-500/15',
    text: 'text-emerald-700 dark:text-emerald-300',
    border: 'border-emerald-500/30',
    fill: 'bg-emerald-500',
    ring: 'stroke-emerald-500',
    dot: 'bg-emerald-500',
  },
  indigo: {
    label: '靛藍',
    bgSoft: 'bg-indigo-500/12 dark:bg-indigo-500/15',
    text: 'text-indigo-700 dark:text-indigo-300',
    border: 'border-indigo-500/30',
    fill: 'bg-indigo-500',
    ring: 'stroke-indigo-500',
    dot: 'bg-indigo-500',
  },
  amber: {
    label: '琥珀橘',
    bgSoft: 'bg-amber-500/12 dark:bg-amber-500/15',
    text: 'text-amber-700 dark:text-amber-300',
    border: 'border-amber-500/30',
    fill: 'bg-amber-500',
    ring: 'stroke-amber-500',
    dot: 'bg-amber-500',
  },
  rose: {
    label: '玫瑰紅',
    bgSoft: 'bg-rose-500/12 dark:bg-rose-500/15',
    text: 'text-rose-700 dark:text-rose-300',
    border: 'border-rose-500/30',
    fill: 'bg-rose-500',
    ring: 'stroke-rose-500',
    dot: 'bg-rose-500',
  },
  sky: {
    label: '晴空藍',
    bgSoft: 'bg-sky-500/12 dark:bg-sky-500/15',
    text: 'text-sky-700 dark:text-sky-300',
    border: 'border-sky-500/30',
    fill: 'bg-sky-500',
    ring: 'stroke-sky-500',
    dot: 'bg-sky-500',
  },
  violet: {
    label: '紫羅蘭',
    bgSoft: 'bg-violet-500/12 dark:bg-violet-500/15',
    text: 'text-violet-700 dark:text-violet-300',
    border: 'border-violet-500/30',
    fill: 'bg-violet-500',
    ring: 'stroke-violet-500',
    dot: 'bg-violet-500',
  },
};
