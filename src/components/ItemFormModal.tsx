import { useState, type FormEvent } from 'react';
import { Bell, Clock, Plus, X } from 'lucide-react';
import {
  ACCENT_COLORS,
  ITEM_TYPE_LABEL,
  type AccentColor,
  type ItemType,
  type RecurrenceType,
  type TrackerItem,
  type TrackingMode,
} from '../types/tracker';
import { TIME_SLOTS_15M, WEEKDAY_SHORT_LABELS } from '../utils/dateUtils';

interface ItemFormModalProps {
  initialItem?: TrackerItem | null;
  onClose: () => void;
  onSave: (draft: Omit<TrackerItem, 'id' | 'createdAt' | 'archived'>, existingId?: string) => void;
}

const SUGGESTED_TAGS = ['健康', '運動', '學習', '閱讀', '工作', '財務', '生活'];
const QUICK_TIME_PRESETS = ['08:00', '09:00', '10:00', '14:00', '20:00', '21:00'] as const;

export function ItemFormModal({ initialItem, onClose, onSave }: ItemFormModalProps) {
  const [title, setTitle] = useState(initialItem?.title ?? '');
  const [description, setDescription] = useState(initialItem?.description ?? '');
  const [itemType, setItemType] = useState<ItemType>(initialItem?.itemType ?? 'habit');
  const [trackingMode, setTrackingMode] = useState<TrackingMode>(
    initialItem?.trackingMode ?? 'boolean'
  );
  const [targetValue, setTargetValue] = useState<number>(initialItem?.targetValue ?? 8);
  const [stepValue, setStepValue] = useState<number>(initialItem?.stepValue ?? 1);
  const [unit, setUnit] = useState<string>(initialItem?.unit ?? '次');

  const [recurrenceType, setRecurrenceType] = useState<RecurrenceType>(
    initialItem?.recurrence.type ?? 'daily'
  );
  const [weekdays, setWeekdays] = useState<number[]>(
    initialItem?.recurrence.weekdays ?? [1, 2, 3, 4, 5]
  );
  const [weeklyTarget, setWeeklyTarget] = useState<number>(
    initialItem?.recurrence.weeklyTarget ?? 3
  );
  const [scheduledTime, setScheduledTime] = useState<string>(
    initialItem?.scheduledTime ?? ''
  );
  const [deadline, setDeadline] = useState<string>(initialItem?.deadline ?? '');

  const [tags, setTags] = useState<string[]>(initialItem?.tags ?? []);
  const [tagInput, setTagInput] = useState('');

  const [reminderEnabled, setReminderEnabled] = useState<boolean>(
    initialItem?.reminder.enabled ?? false
  );
  const [reminderTime, setReminderTime] = useState<string>(
    initialItem?.reminder.time ?? '21:00'
  );
  const [reminderCustomized, setReminderCustomized] = useState<boolean>(
    Boolean(initialItem?.reminder.enabled && initialItem?.reminder.time !== initialItem?.scheduledTime)
  );
  const [reminderSound, setReminderSound] = useState<boolean>(
    initialItem?.reminder.sound ?? true
  );
  const [color, setColor] = useState<AccentColor>(initialItem?.color ?? 'emerald');
  const [error, setError] = useState('');

  const handleAddTag = (rawTag: string) => {
    const cleaned = rawTag.trim().replace(/^#/, '');
    if (!cleaned) return;
    if (Object.values(ITEM_TYPE_LABEL).includes(cleaned)) return;
    if (!tags.includes(cleaned)) {
      setTags((prev) => [...prev, cleaned]);
    }
    setTagInput('');
  };

  const handleToggleWeekday = (dayIdx: number) => {
    setWeekdays((prev) =>
      prev.includes(dayIdx)
        ? prev.length > 1
          ? prev.filter((d) => d !== dayIdx)
          : prev
        : [...prev, dayIdx].sort((a, b) => a - b)
    );
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('請輸入項目名稱');
      return;
    }

    if (trackingMode === 'numeric' && (!Number.isFinite(targetValue) || targetValue <= 0)) {
      setError('目標數值必須大於 0');
      return;
    }

    onSave(
      {
        title: title.trim(),
        description: description.trim(),
        itemType,
        tags,
        trackingMode,
        targetValue: trackingMode === 'boolean' ? 1 : Math.max(1, targetValue),
        stepValue: trackingMode === 'boolean' ? 1 : Math.max(1, stepValue),
        unit: trackingMode === 'boolean' ? '' : unit.trim() || '次',
        recurrence:
          itemType === 'habit'
            ? {
                type: recurrenceType,
                weekdays: recurrenceType === 'weekdays' ? weekdays : undefined,
                weeklyTarget: recurrenceType === 'weekly_target' ? weeklyTarget : undefined,
              }
            : { type: 'once' },
        scheduledTime: scheduledTime || undefined,
        deadline: itemType !== 'habit' && deadline ? deadline : undefined,
        reminder: {
          enabled: reminderEnabled,
          time: reminderTime || '21:00',
          sound: reminderSound,
        },
        color,
      },
      initialItem?.id
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div className="animate-pop-in flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
          <h2 id="modal-title" className="text-lg font-bold text-slate-900 dark:text-white">
            {initialItem ? '編輯追蹤項目' : '新增追蹤項目'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {error && (
            <div className="rounded-xl bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-600 dark:text-rose-400">
              {error}
            </div>
          )}

          {/* Title & Description */}
          <div className="space-y-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                項目名稱 *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setError('');
                }}
                placeholder="例如：每天喝水 8 杯、閱讀《原子習慣》、完成報稅"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-hidden transition focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-indigo-400 dark:focus:bg-slate-900"
                autoFocus
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                備註說明（選填）
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="補充細節或執行條件..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 outline-hidden transition focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-indigo-400 dark:focus:bg-slate-900"
              />
            </div>
          </div>

          {/* Item Type */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              類型標籤
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['habit', 'task', 'goal'] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setItemType(type)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    itemType === type
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800/60'
                  }`}
                >
                  {ITEM_TYPE_LABEL[type]}
                </button>
              ))}
            </div>
          </div>

          {/* Tracking Mode */}
          <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              進度計量方式
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTrackingMode('boolean')}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  trackingMode === 'boolean'
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:border-emerald-400 dark:bg-emerald-950/50 dark:text-emerald-300'
                    : 'border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
                }`}
              >
                單純打勾（是／否）
              </button>
              <button
                type="button"
                onClick={() => setTrackingMode('numeric')}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  trackingMode === 'numeric'
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:border-emerald-400 dark:bg-emerald-950/50 dark:text-emerald-300'
                    : 'border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
                }`}
              >
                計數／數值進度
              </button>
            </div>

            {trackingMode === 'numeric' && (
              <div className="grid grid-cols-3 gap-2 pt-1">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">目標值</label>
                  <input
                    type="number"
                    min={1}
                    value={targetValue}
                    onChange={(e) => setTargetValue(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">每次增減</label>
                  <input
                    type="number"
                    min={1}
                    value={stepValue}
                    onChange={(e) => setStepValue(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">單位</label>
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="杯 / 頁 / 分鐘"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Recurrence or Deadline */}
          {itemType === 'habit' ? (
            <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                重複排程
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'daily', label: '每日' },
                  { id: 'weekdays', label: '指定星期' },
                  { id: 'weekly_target', label: '每週次數' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRecurrenceType(opt.id as RecurrenceType)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                      recurrenceType === opt.id
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                        : 'border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {recurrenceType === 'weekdays' && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {[1, 2, 3, 4, 5, 6, 0].map((dayIdx) => {
                    const active = weekdays.includes(dayIdx);
                    return (
                      <button
                        key={dayIdx}
                        type="button"
                        onClick={() => handleToggleWeekday(dayIdx)}
                        className={`h-8 w-8 rounded-lg text-xs font-semibold transition ${
                          active
                            ? 'bg-indigo-600 text-white'
                            : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
                        }`}
                      >
                        {WEEKDAY_SHORT_LABELS[dayIdx]}
                      </button>
                    );
                  })}
                </div>
              )}

              {recurrenceType === 'weekly_target' && (
                <div className="flex items-center gap-2 pt-1 text-xs text-slate-600 dark:text-slate-300">
                  <span>每週目標完成</span>
                  <input
                    type="number"
                    min={1}
                    max={7}
                    value={weeklyTarget}
                    onChange={(e) => setWeeklyTarget(Number(e.target.value))}
                    className="w-16 rounded-lg border border-slate-200 bg-white px-2 py-1 text-center text-sm dark:border-slate-700 dark:bg-slate-900"
                  />
                  <span>天</span>
                </div>
              )}
            </div>
          ) : (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                截止日期（選填）
              </label>
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 outline-hidden dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          )}

          {/* Scheduled Time Slot (15-min increments) */}
          <div className="space-y-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="scheduled-time-select"
                className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                <Clock className="h-4 w-4 text-indigo-500" />
                排程時間（每 15 分鐘為單位，選填）
              </label>
              <span className="text-[11px] text-slate-400">依時間由早到晚排序</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                id="scheduled-time-select"
                value={scheduledTime}
                onChange={(e) => {
                  const next = e.target.value;
                  setScheduledTime(next);
                  if (next && !reminderCustomized) {
                    setReminderTime(next);
                  }
                }}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 outline-hidden focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="">不指定時間</option>
                {TIME_SLOTS_15M.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>

              <div className="flex flex-wrap gap-1.5">
                {QUICK_TIME_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      const next = scheduledTime === preset ? '' : preset;
                      setScheduledTime(next);
                      if (next && !reminderCustomized) {
                        setReminderTime(next);
                      }
                    }}
                    className={`rounded-lg border px-2 py-1 text-xs font-medium tabular-nums transition ${
                      scheduledTime === preset
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Custom Tags */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              自訂標籤（選填）
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddTag(tagInput);
                  }
                }}
                placeholder="輸入標籤後按 Enter"
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-hidden focus:border-indigo-500 focus:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-indigo-400 dark:focus:bg-slate-900"
              />
              <button
                type="button"
                onClick={() => handleAddTag(tagInput)}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" />
                加入
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 rounded-md bg-indigo-500/12 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:text-indigo-300"
                >
                  #{tag}
                  <button
                    type="button"
                    onClick={() => setTags((prev) => prev.filter((t) => t !== tag))}
                    className="hover:text-rose-500"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
              {SUGGESTED_TAGS.filter((s) => !tags.includes(s)).map((sug) => (
                <button
                  key={sug}
                  type="button"
                  onClick={() => handleAddTag(sug)}
                  className="rounded-md border border-dashed border-slate-300 px-2 py-0.5 text-[11px] text-slate-500 hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:text-slate-400"
                >
                  + {sug}
                </button>
              ))}
            </div>
          </div>

          {/* Reminder */}
          <div className="space-y-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <Bell className="h-4 w-4 text-indigo-500" />
                設定提醒時間
              </span>
              <input
                type="checkbox"
                checked={reminderEnabled}
                onChange={(e) => setReminderEnabled(e.target.checked)}
                className="h-4 w-4 accent-indigo-600"
              />
            </div>

            {reminderEnabled && (
              <div className="flex flex-wrap items-center gap-4 pt-1">
                <select
                  aria-label="提醒時間"
                  value={reminderTime}
                  onChange={(e) => {
                    setReminderTime(e.target.value);
                    setReminderCustomized(true);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  {!TIME_SLOTS_15M.includes(reminderTime) && reminderTime && (
                    <option value={reminderTime}>{reminderTime}</option>
                  )}
                  {TIME_SLOTS_15M.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
                <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={reminderSound}
                    onChange={(e) => setReminderSound(e.target.checked)}
                    className="h-3.5 w-3.5 accent-indigo-600"
                  />
                  播放提示音
                </label>
              </div>
            )}
          </div>

          {/* Accent Color */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              卡片強調色
            </label>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(ACCENT_COLORS) as AccentColor[]).map((cKey) => {
                const info = ACCENT_COLORS[cKey];
                return (
                  <button
                    key={cKey}
                    type="button"
                    onClick={() => setColor(cKey)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                      color === cKey
                        ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900'
                        : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <span className={`h-2.5 w-2.5 rounded-full ${info.dot}`} />
                    {info.label}
                  </button>
                );
              })}
            </div>
          </div>

          </div>

          {/* Footer */}
          <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-slate-100 px-6 py-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              取消
            </button>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-500"
            >
              {initialItem ? '儲存變更' : '新增項目'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
