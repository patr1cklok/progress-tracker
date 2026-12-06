import { useState } from 'react';
import {
  Bell,
  CalendarPlus,
  Check,
  Clock,
  Flame,
  Minus,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  ACCENT_COLORS,
  type ProgressLogs,
  type TrackerItem,
} from '../types/tracker';
import { WEEKDAY_SHORT_LABELS } from '../utils/dateUtils';
import {
  calculateStreak,
  getAllTagsForItem,
  getDeadlineStatus,
  getItemDayValue,
  getItemTotalValue,
  getWeeklyProgress,
  isItemCompletedOnDate,
} from '../utils/scheduleUtils';

interface TrackerItemCardProps {
  item: TrackerItem;
  logs: ProgressLogs;
  selectedDateKey: string;
  todayKey: string;
  onUpdateDayValue: (item: TrackerItem, dateKey: string, nextValue: number) => void;
  onEdit: (item: TrackerItem) => void;
  onDelete: (item: TrackerItem) => void;
  onExportIcs: (item: TrackerItem) => void;
  onSelectTag: (tag: string) => void;
}

function getRecurrenceSummary(item: TrackerItem): string {
  if (item.itemType === 'task') return '單次完成';
  if (item.itemType === 'goal') return '累積目標';
  if (item.recurrence.type === 'daily') return '每日';
  if (item.recurrence.type === 'weekly_target') {
    return `每週 ${item.recurrence.weeklyTarget ?? 3} 次`;
  }
  if (item.recurrence.type === 'weekdays') {
    const days = [...(item.recurrence.weekdays ?? [])].sort((a, b) => a - b);
    return `週${days.map((d) => WEEKDAY_SHORT_LABELS[d]).join('、')}`;
  }
  return '每日';
}

export function TrackerItemCard({
  item,
  logs,
  selectedDateKey,
  todayKey,
  onUpdateDayValue,
  onEdit,
  onDelete,
  onExportIcs,
  onSelectTag,
}: TrackerItemCardProps) {
  const [animating, setAnimating] = useState(false);

  const colorStyle = ACCENT_COLORS[item.color] ?? ACCENT_COLORS.emerald;
  const dayValue = getItemDayValue(item.id, logs, selectedDateKey);
  const totalValue = getItemTotalValue(item.id, logs);
  const completed = isItemCompletedOnDate(item, logs, selectedDateKey);
  const tags = getAllTagsForItem(item);
  const streak = calculateStreak(item, logs, todayKey);
  const deadlineInfo = getDeadlineStatus(item.deadline, todayKey);
  const weeklyInfo =
    item.itemType === 'habit' && item.recurrence.type === 'weekly_target'
      ? getWeeklyProgress(item, logs, selectedDateKey)
      : null;

  const target = item.trackingMode === 'boolean' ? 1 : Math.max(1, item.targetValue);
  const displayProgressValue = item.itemType === 'habit' ? dayValue : totalValue;
  const progressPct = Math.min(100, Math.round((displayProgressValue / target) * 100));

  const triggerBounce = () => {
    setAnimating(true);
    window.setTimeout(() => setAnimating(false), 280);
  };

  const handleToggleBoolean = () => {
    triggerBounce();
    const next = dayValue > 0 ? 0 : 1;
    onUpdateDayValue(item, selectedDateKey, next);
  };

  const handleStep = (delta: number) => {
    triggerBounce();
    const next = Math.max(0, dayValue + delta);
    onUpdateDayValue(item, selectedDateKey, next);
  };

  return (
    <div
      className={`group relative rounded-2xl border bg-white p-4 transition-all duration-200 dark:bg-slate-900 ${
        completed
          ? 'border-emerald-200/80 bg-emerald-50/30 dark:border-emerald-900/60 dark:bg-emerald-950/15'
          : 'border-slate-200/90 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
      }`}
    >
      <div className="flex items-start gap-3.5">
        {/* Left Control: Checkbox or Stepper */}
        {item.trackingMode === 'boolean' ? (
          <button
            type="button"
            onClick={handleToggleBoolean}
            aria-label={completed ? `取消完成 ${item.title}` : `標記完成 ${item.title}`}
            className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border-2 transition-all ${
              animating ? 'animate-check-bounce' : ''
            } ${
              dayValue > 0 || completed
                ? `${colorStyle.fill} border-transparent text-white shadow-xs`
                : 'border-slate-300 bg-white text-transparent hover:border-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:hover:border-slate-500'
            }`}
          >
            <Check className="h-4 w-4 stroke-[2.75]" />
          </button>
        ) : (
          <div className="mt-0.5 flex shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-800 dark:bg-slate-950">
            <button
              type="button"
              onClick={() => handleStep(-item.stepValue)}
              disabled={dayValue <= 0}
              aria-label={`減少 ${item.title}`}
              className="flex h-6 w-6 items-center justify-center rounded-lg text-slate-600 transition hover:bg-white disabled:opacity-30 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span
              className={`min-w-[2.2rem] text-center text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-100 ${
                animating ? 'animate-check-bounce' : ''
              }`}
              title="所選日期的記錄數值"
            >
              {dayValue}
            </span>
            <button
              type="button"
              onClick={() => handleStep(item.stepValue)}
              aria-label={`增加 ${item.title}`}
              className={`flex h-6 w-6 items-center justify-center rounded-lg text-white transition hover:opacity-90 ${colorStyle.fill}`}
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Middle Info */}
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            {item.scheduledTime && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-500/12 px-2 py-0.5 text-xs font-semibold tabular-nums text-indigo-700 dark:text-indigo-300">
                <Clock className="h-3 w-3" />
                {item.scheduledTime}
              </span>
            )}
            <h3
              className={`text-base font-semibold tracking-tight ${
                completed
                  ? 'text-slate-500 line-through dark:text-slate-400'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {item.title}
            </h3>

            {streak.count > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/12 px-2 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                <Flame className="h-3 w-3" />
                {streak.count} {streak.unit}
              </span>
            )}

            {weeklyInfo && (
              <span className="inline-flex items-center rounded-full bg-indigo-500/10 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:text-indigo-300">
                本週 {weeklyInfo.completedDays}/{weeklyInfo.targetDays} 次
              </span>
            )}

            {deadlineInfo && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
                  deadlineInfo.isOverdue
                    ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                    : deadlineInfo.isSoon
                      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <Clock className="h-3 w-3" />
                {deadlineInfo.label}
              </span>
            )}
          </div>

          {item.description && (
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {item.description}
            </p>
          )}

          {/* Progress Bar for Numeric Items or Long-Term Goals */}
          {item.trackingMode === 'numeric' && (
            <div className="space-y-1 pt-0.5">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span className="tabular-nums">
                  {item.itemType === 'habit'
                    ? `當日進度：${dayValue} / ${target} ${item.unit}`
                    : `總累積進度：${totalValue} / ${target} ${item.unit}${
                        dayValue > 0 ? `（當日 +${dayValue}）` : ''
                      }`}
                </span>
                <span className="font-medium tabular-nums">{progressPct}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${colorStyle.fill}`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}

          {/* Metadata & Tags Row */}
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {tags.map((tag, idx) => (
              <button
                key={tag}
                type="button"
                onClick={() => onSelectTag(tag)}
                className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition hover:opacity-80 ${
                  idx === 0
                    ? `${colorStyle.bgSoft} ${colorStyle.text}`
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                #{tag}
              </button>
            ))}

            <span className="text-[11px] text-slate-400 dark:text-slate-500">
              • {getRecurrenceSummary(item)}
            </span>

            {item.reminder.enabled && (
              <span className="inline-flex items-center gap-1 text-[11px] text-indigo-600 dark:text-indigo-400">
                <Bell className="h-3 w-3" />
                {item.reminder.time}
              </span>
            )}
          </div>
        </div>

        {/* Right Actions */}
        <div className="flex shrink-0 items-center gap-1 opacity-100 transition-opacity sm:opacity-60 sm:group-hover:opacity-100">
          <button
            type="button"
            onClick={() => onExportIcs(item)}
            title="匯出此項目至行事曆 (.ics)"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800 dark:hover:text-indigo-400"
          >
            <CalendarPlus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onEdit(item)}
            title="編輯項目"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(item)}
            title="刪除項目"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
