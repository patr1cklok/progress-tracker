import { useMemo, useState } from 'react';
import {
  Bell,
  BellRing,
  CalendarPlus,
  CheckCircle2,
  Flame,
  TrendingUp,
} from 'lucide-react';
import type { NextReminderInfo } from '../hooks/useReminders';
import type { DashboardStats, HeatmapDayCell } from '../utils/scheduleUtils';
import { isWithinBackfillWindow } from '../utils/dateUtils';

interface BentoDashboardProps {
  stats: DashboardStats;
  selectedTag: string | null;
  todayKey: string;
  selectedDateKey: string;
  onSelectDateKey: (dateKey: string) => void;
  nextReminder: NextReminderInfo | null;
  pendingCount: number;
  notificationsEnabled: boolean;
  permissionState: NotificationPermission | 'unsupported';
  onEnableNotifications: () => void;
  onExportAllIcs: () => void;
  hasAnyReminders: boolean;
}

const HEATMAP_LEVEL_CLASSES: Record<HeatmapDayCell['level'], string> = {
  0: 'bg-slate-200/80 dark:bg-slate-800/90',
  1: 'bg-emerald-200 dark:bg-emerald-950/90',
  2: 'bg-emerald-400 dark:bg-emerald-700',
  3: 'bg-emerald-500 dark:bg-emerald-500',
  4: 'bg-emerald-600 dark:bg-emerald-400',
};

function formatCountdown(minutes: number): string {
  if (minutes <= 0) return '即將提醒';
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs > 0) return `${hrs} 小時 ${mins} 分後`;
  return `${mins} 分鐘後`;
}

export function BentoDashboard({
  stats,
  selectedTag,
  todayKey,
  selectedDateKey,
  onSelectDateKey,
  nextReminder,
  pendingCount,
  notificationsEnabled,
  permissionState,
  onEnableNotifications,
  onExportAllIcs,
  hasAnyReminders,
}: BentoDashboardProps) {
  const [hoveredHeatmapCell, setHoveredHeatmapCell] = useState<HeatmapDayCell | null>(null);
  const [hoveredTrendIndex, setHoveredTrendIndex] = useState<number | null>(null);

  // Completion ring geometry
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (stats.todayRate / 100) * circumference;

  // Group heatmap cells into weekly columns (Sun..Sat)
  const heatmapWeeks = useMemo(() => {
    const weeks: (HeatmapDayCell | null)[][] = [];
    if (stats.heatmap.length === 0) return weeks;

    const firstDate = new Date(stats.heatmap[0].dateKey + 'T12:00:00');
    const startPad = firstDate.getDay(); // 0..6
    const padded: (HeatmapDayCell | null)[] = [
      ...Array.from({ length: startPad }, () => null),
      ...stats.heatmap,
    ];

    for (let i = 0; i < padded.length; i += 7) {
      weeks.push(padded.slice(i, i + 7));
    }
    return weeks;
  }, [stats.heatmap]);

  // SVG trend chart geometry
  const chartWidth = 420;
  const chartHeight = 128;
  const padX = 14;
  const padY = 16;
  const plotW = chartWidth - padX * 2;
  const plotH = chartHeight - padY * 2;

  const trendPoints = useMemo(() => {
    const count = stats.trend.length;
    if (count === 0) return [];
    return stats.trend.map((pt, idx) => {
      const x = count === 1 ? padX + plotW / 2 : padX + (idx / (count - 1)) * plotW;
      const y = padY + plotH - (pt.rate / 100) * plotH;
      return { ...pt, x, y };
    });
  }, [stats.trend, plotW, plotH]);

  const polylinePath = trendPoints.map((p) => `${p.x},${p.y}`).join(' ');
  const areaPath =
    trendPoints.length > 0
      ? `M ${trendPoints[0].x},${padY + plotH} L ${trendPoints
          .map((p) => `${p.x},${p.y}`)
          .join(' L ')} L ${trendPoints[trendPoints.length - 1].x},${padY + plotH} Z`
      : '';

  return (
    <section aria-label="進度儀表板" className="grid grid-cols-1 gap-4 md:grid-cols-12">
      {/* Card 1: Today's Completion Ring */}
      <div className="md:col-span-4 flex items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
            <span className="whitespace-nowrap">今日完成進度</span>
            {selectedTag && (
              <span className="whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {selectedTag}
              </span>
            )}
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-white">
              {stats.todayRate}%
            </span>
            <span className="text-sm text-slate-500 dark:text-slate-400 tabular-nums">
              ({stats.todayCompleted}/{stats.todayTotal})
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {stats.todayTotal === 0
              ? '尚無今日排定項目'
              : pendingCount === 0
                ? '太棒了！今日項目已全數達成'
                : `今日還有 ${pendingCount} 項待完成`}
          </p>
        </div>

        <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
          <svg className="h-24 w-24 -rotate-90" viewBox="0 0 96 96">
            <circle
              cx="48"
              cy="48"
              r={radius}
              fill="none"
              strokeWidth="8"
              className="stroke-slate-100 dark:stroke-slate-800"
            />
            <circle
              cx="48"
              cy="48"
              r={radius}
              fill="none"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="stroke-emerald-500 transition-all duration-500 ease-out"
            />
          </svg>
          <span className="absolute text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-200">
            {stats.todayCompleted}/{stats.todayTotal}
          </span>
        </div>
      </div>

      {/* Card 2: Best Streak & Cumulative Check-ins */}
      <div className="md:col-span-4 flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2 whitespace-nowrap text-xs font-medium text-slate-500 dark:text-slate-400">
            <Flame className="h-4 w-4 shrink-0 text-amber-500" />
            連續打卡紀錄
          </span>
          <span className="shrink-0 whitespace-nowrap rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-600 dark:text-amber-400">
            最高活躍連勝
          </span>
        </div>

        <div className="my-2 flex items-baseline gap-2">
          <span className="text-3xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-white">
            {stats.bestStreak}
          </span>
          <span className="text-sm font-medium text-slate-500 dark:text-slate-400">天</span>
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <span>累積有效打卡次數</span>
          <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">
            {stats.totalLoggedActions} 次
          </span>
        </div>
      </div>

      {/* Card 3: Reminder Status & Countdown */}
      <div className="md:col-span-4 flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            {nextReminder ? (
              <BellRing className="h-4 w-4 text-indigo-500" />
            ) : (
              <Bell className="h-4 w-4 text-slate-400" />
            )}
            提醒與行事曆
          </span>
          {hasAnyReminders && (
            <button
              type="button"
              onClick={onExportAllIcs}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-indigo-600 transition hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/60"
              title="匯出所有提醒至系統行事曆 (.ics)"
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              匯出 .ics
            </button>
          )}
        </div>

        <div className="my-2">
          {nextReminder ? (
            <div className="space-y-0.5">
              <div className="flex items-baseline gap-2">
                <span className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {nextReminder.time}
                </span>
                <span className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                  {formatCountdown(nextReminder.minutesUntil)}
                </span>
              </div>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                下一項：{nextReminder.item.title}
              </p>
            </div>
          ) : (
            <div className="space-y-0.5">
              <p className="text-base font-semibold text-slate-800 dark:text-slate-100">
                目前無待觸發提醒
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                可在新增或編輯項目時開啟每日提醒時間
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
          <span className="text-slate-500 dark:text-slate-400">
            桌面通知：
            {permissionState === 'unsupported'
              ? '此瀏覽器不支援'
              : permissionState === 'granted' && notificationsEnabled
                ? '已開啟'
                : permissionState === 'denied'
                  ? '已被封鎖'
                  : '未開啟'}
          </span>
          {permissionState !== 'unsupported' &&
            permissionState !== 'denied' &&
            (!notificationsEnabled || permissionState !== 'granted') && (
              <button
                type="button"
                onClick={onEnableNotifications}
                className="font-medium text-indigo-600 hover:underline dark:text-indigo-400"
              >
                開啟桌面通知
              </button>
            )}
        </div>
      </div>

      {/* Card 4: GitHub-style Activity Heatmap */}
      <div className="md:col-span-7 flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              近半年活動熱力圖
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {hoveredHeatmapCell
                ? `${hoveredHeatmapCell.dateKey}：完成 ${hoveredHeatmapCell.completedCount} / ${hoveredHeatmapCell.totalCount} 項`
                : '點擊近 7 天內的格子可快速切換並補記進度'}
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <span>少</span>
            {([0, 1, 2, 3, 4] as const).map((lvl) => (
              <span
                key={lvl}
                className={`h-3 w-3 rounded-[3px] ${HEATMAP_LEVEL_CLASSES[lvl]}`}
              />
            ))}
            <span>多</span>
          </div>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="inline-flex gap-1">
            {heatmapWeeks.map((week, wIdx) => (
              <div key={wIdx} className="flex flex-col gap-1">
                {week.map((cell, dIdx) => {
                  if (!cell) {
                    return <div key={`empty-${wIdx}-${dIdx}`} className="h-3.5 w-3.5" />;
                  }
                  const canBackfill = isWithinBackfillWindow(cell.dateKey, todayKey, 7);
                  const isSelected = cell.dateKey === selectedDateKey;
                  return (
                    <button
                      key={cell.dateKey}
                      type="button"
                      onMouseEnter={() => setHoveredHeatmapCell(cell)}
                      onMouseLeave={() => setHoveredHeatmapCell(null)}
                      onClick={() => {
                        if (canBackfill) {
                          onSelectDateKey(cell.dateKey);
                        }
                      }}
                      title={`${cell.dateKey}｜完成 ${cell.completedCount}/${cell.totalCount}`}
                      className={`h-3.5 w-3.5 rounded-[3px] transition-transform ${
                        HEATMAP_LEVEL_CLASSES[cell.level]
                      } ${
                        canBackfill
                          ? 'cursor-pointer hover:scale-125'
                          : 'cursor-default'
                      } ${
                        isSelected
                          ? 'ring-2 ring-indigo-500 ring-offset-1 dark:ring-offset-slate-900'
                          : ''
                      }`}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Card 5: 14-day Completion Trend Chart */}
      <div className="md:col-span-5 flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-2 flex items-center justify-between">
          <div>
            <h2 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
              <TrendingUp className="h-4 w-4 text-indigo-500" />
              近 14 天完成率趨勢
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {hoveredTrendIndex !== null && trendPoints[hoveredTrendIndex]
                ? `${trendPoints[hoveredTrendIndex].dateKey}：${trendPoints[hoveredTrendIndex].rate}% (${trendPoints[hoveredTrendIndex].completedCount}/${trendPoints[hoveredTrendIndex].scheduledCount})`
                : selectedTag
                  ? `目前依「${selectedTag}」標籤篩選`
                  : '顯示所有啟用項目的每日達成率'}
            </p>
          </div>
        </div>

        <div className="w-full">
          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            className="h-32 w-full overflow-visible"
            role="img"
            aria-label="近 14 天完成率趨勢折線圖"
          >
            <defs>
              <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#6366f1" stopOpacity="0.30" />
                <stop offset="100%" stopColor="#6366f1" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {/* Horizontal reference lines */}
            {[0, 50, 100].map((pct) => {
              const y = padY + plotH - (pct / 100) * plotH;
              return (
                <line
                  key={pct}
                  x1={padX}
                  x2={padX + plotW}
                  y1={y}
                  y2={y}
                  strokeDasharray="3 3"
                  className="stroke-slate-200 dark:stroke-slate-800"
                />
              );
            })}

            {areaPath && <path d={areaPath} fill="url(#trendFill)" />}
            {polylinePath && (
              <polyline
                fill="none"
                stroke="#6366f1"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={polylinePath}
              />
            )}

            {trendPoints.map((pt, idx) => (
              <g key={pt.dateKey}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={hoveredTrendIndex === idx ? 5 : 3}
                  className="fill-indigo-500 stroke-white transition-all dark:stroke-slate-900"
                  strokeWidth="1.5"
                />
                <rect
                  x={pt.x - 12}
                  y={0}
                  width={24}
                  height={chartHeight}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredTrendIndex(idx)}
                  onMouseLeave={() => setHoveredTrendIndex(null)}
                />
              </g>
            ))}
          </svg>
          <div className="mt-1 flex justify-between px-2 text-[10px] text-slate-400 tabular-nums">
            <span>{trendPoints[0]?.label}</span>
            <span>{trendPoints[Math.floor(trendPoints.length / 2)]?.label}</span>
            <span>{trendPoints[trendPoints.length - 1]?.label}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
