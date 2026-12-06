import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bell,
  Calendar,
  Eye,
  EyeOff,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { BackupModal } from './components/BackupModal';
import { BentoDashboard } from './components/BentoDashboard';
import { EmptyOnboardingCard } from './components/EmptyOnboardingCard';
import { ItemFormModal } from './components/ItemFormModal';
import { TrackerItemCard } from './components/TrackerItemCard';
import { useReminders } from './hooks/useReminders';
import {
  ITEM_TYPE_LABEL,
  type AppSettings,
  type TrackerItem,
  type TrackerStoreData,
} from './types/tracker';
import {
  formatDisplayDate,
  getPastNDays,
  WEEKDAY_SHORT_LABELS,
  parseDateKey,
} from './utils/dateUtils';
import { downloadIcsForItems } from './utils/icsExport';
import {
  calculateDashboardStats,
  getAllTagsForItem,
  isItemCompletedOnDate,
  isItemScheduledOnDate,
  itemMatchesTag,
  sortTrackerItems,
} from './utils/scheduleUtils';
import { playChime } from './utils/sound';
import {
  getDefaultStoreData,
  loadStoreData,
  requestPersistentStorage,
  saveStoreData,
} from './utils/storage';

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `item-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function App() {
  const [store, setStore] = useState<TrackerStoreData>(() => loadStoreData());
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showCompleted, setShowCompleted] = useState(true);

  const {
    todayKey,
    pendingTodayItems,
    nextReminder,
    toasts,
    dismissToast,
    permissionState,
    requestNotificationPermission,
    triggerTestReminder,
  } = useReminders(store.items, store.logs, store.settings);

  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => todayKey);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<TrackerItem | null>(null);
  const [isBackupOpen, setIsBackupOpen] = useState(false);
  const [deletingItem, setDeletingItem] = useState<TrackerItem | null>(null);

  // Persist store changes to localStorage
  useEffect(() => {
    saveStoreData(store);
  }, [store]);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (store.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [store.settings.theme]);

  // Ask browser/iOS PWA for persistent storage on startup
  useEffect(() => {
    void requestPersistentStorage();
  }, []);

  // Past 7 days window (oldest -> today) for quick backfill switching
  const backfillDates = useMemo(() => getPastNDays(7, todayKey), [todayKey]);

  // Collect all unique tags present across items
  const availableTags = useMemo(() => {
    const set = new Set<string>(Object.values(ITEM_TYPE_LABEL));
    for (const item of store.items) {
      if (item.archived) continue;
      for (const tag of getAllTagsForItem(item)) {
        set.add(tag);
      }
    }
    return Array.from(set);
  }, [store.items]);

  const dashboardStats = useMemo(
    () => calculateDashboardStats(store.items, store.logs, todayKey, selectedTag),
    [store.items, store.logs, todayKey, selectedTag]
  );

  // Items visible for the selected date & active filters
  const visibleItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = store.items.filter((item) => {
      if (item.archived) return false;
      if (!isItemScheduledOnDate(item, store.logs, selectedDateKey)) return false;
      if (!itemMatchesTag(item, selectedTag)) return false;
      if (!showCompleted && isItemCompletedOnDate(item, store.logs, selectedDateKey)) {
        return false;
      }
      if (query) {
        const hay = `${item.title} ${item.description} ${getAllTagsForItem(item).join(' ')}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    // Sort incomplete items first, then chronologically by scheduledTime, then newest first
    return sortTrackerItems(list, store.logs, selectedDateKey);
  }, [store.items, store.logs, selectedDateKey, selectedTag, showCompleted, searchQuery]);

  const reminderItems = useMemo(
    () => store.items.filter((it) => !it.archived && (it.reminder.enabled || it.deadline)),
    [store.items]
  );

  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    setStore((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const handleToggleTheme = () => {
    handleUpdateSettings({
      theme: store.settings.theme === 'dark' ? 'light' : 'dark',
    });
  };

  const handleEnableNotifications = async () => {
    const granted = await requestNotificationPermission();
    handleUpdateSettings({ notificationsEnabled: granted });
  };

  const handleSaveItem = (
    draft: Omit<TrackerItem, 'id' | 'createdAt' | 'archived'>,
    existingId?: string
  ) => {
    if (existingId) {
      setStore((prev) => ({
        ...prev,
        items: prev.items.map((it) =>
          it.id === existingId ? { ...it, ...draft } : it
        ),
      }));
    } else {
      const newItem: TrackerItem = {
        ...draft,
        id: createId(),
        archived: false,
        createdAt: new Date().toISOString(),
      };
      setStore((prev) => ({
        ...prev,
        items: [newItem, ...prev.items],
      }));
    }
    setIsFormOpen(false);
    setEditingItem(null);
  };

  const handleUpdateDayValue = (item: TrackerItem, dateKey: string, nextValue: number) => {
    const sanitized = Math.max(0, nextValue);
    const target = item.trackingMode === 'boolean' ? 1 : Math.max(1, item.targetValue);
    const prevValue = store.logs[item.id]?.[dateKey] ?? 0;

    if (
      store.settings.soundEnabled &&
      sanitized >= target &&
      prevValue < target
    ) {
      playChime('complete');
    }

    setStore((prev) => {
      const prevItemLogs = { ...(prev.logs[item.id] ?? {}) };
      if (sanitized === 0) {
        delete prevItemLogs[dateKey];
      } else {
        prevItemLogs[dateKey] = sanitized;
      }
      return {
        ...prev,
        logs: {
          ...prev.logs,
          [item.id]: prevItemLogs,
        },
      };
    });
  };

  const handleConfirmDelete = () => {
    if (!deletingItem) return;
    const targetId = deletingItem.id;
    setStore((prev) => {
      const nextLogs = { ...prev.logs };
      delete nextLogs[targetId];
      return {
        ...prev,
        items: prev.items.filter((it) => it.id !== targetId),
        logs: nextLogs,
      };
    });
    setDeletingItem(null);
  };

  const handleResetAll = () => {
    const fresh = getDefaultStoreData();
    fresh.settings = store.settings;
    setStore(fresh);
    setSelectedTag(null);
    setSearchQuery('');
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-[env(safe-area-inset-bottom)] text-slate-900 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 pt-[env(safe-area-inset-top)] backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/85">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-white sm:text-lg">
                  PulseTrack
                </h1>
                {pendingTodayItems.length > 0 && (
                  <span className="inline-flex items-center rounded-full bg-rose-500/12 px-2 py-0.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                    今日待完成 {pendingTodayItems.length}
                  </span>
                )}
              </div>
              <p className="hidden text-xs text-slate-500 dark:text-slate-400 sm:block">
                本機優先的目標、習慣與進度追蹤看板
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setIsFormOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-500 sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              <span>新增項目</span>
            </button>

            <button
              type="button"
              onClick={handleToggleTheme}
              title={store.settings.theme === 'dark' ? '切換為淺色模式' : '切換為深色模式'}
              aria-label="切換深淺色主題"
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {store.settings.theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setIsBackupOpen(true)}
              title="設定、通知測試與資料備份"
              aria-label="開啟設定與備份"
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        <BentoDashboard
          stats={dashboardStats}
          selectedTag={selectedTag}
          todayKey={todayKey}
          selectedDateKey={selectedDateKey}
          onSelectDateKey={setSelectedDateKey}
          nextReminder={nextReminder}
          pendingCount={pendingTodayItems.length}
          notificationsEnabled={store.settings.notificationsEnabled}
          permissionState={permissionState}
          onEnableNotifications={handleEnableNotifications}
          onExportAllIcs={() => downloadIcsForItems(reminderItems)}
          hasAnyReminders={reminderItems.length > 0}
        />

        {/* Controls: 7-Day Backfill Strip + Tag Filter + Search */}
        <section className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-5">
          {/* Date Selector (7-day backfill window) */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-indigo-500" />
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                {formatDisplayDate(selectedDateKey, todayKey)}
              </span>
              {selectedDateKey !== todayKey && (
                <button
                  type="button"
                  onClick={() => setSelectedDateKey(todayKey)}
                  className="rounded-lg bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-600 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
                >
                  回到今天
                </button>
              )}
            </div>

            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              {backfillDates.map((dKey) => {
                const dateObj = parseDateKey(dKey);
                const isToday = dKey === todayKey;
                const isActive = dKey === selectedDateKey;
                const weekday = WEEKDAY_SHORT_LABELS[dateObj.getDay()];
                return (
                  <button
                    key={dKey}
                    type="button"
                    onClick={() => setSelectedDateKey(dKey)}
                    className={`flex min-w-[3rem] flex-col items-center rounded-xl px-2.5 py-1.5 text-xs transition ${
                      isActive
                        ? 'bg-indigo-600 font-semibold text-white shadow-xs'
                        : 'bg-slate-100/80 text-slate-600 hover:bg-slate-200/70 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="text-[10px] opacity-80">
                      {isToday ? '今天' : `週${weekday}`}
                    </span>
                    <span className="tabular-nums">{dateObj.getDate()}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tag Filters & Search */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedTag(null)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  selectedTag === null
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                全部項目
              </button>
              {availableTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setSelectedTag((prev) => (prev === tag ? null : tag))}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    selectedTag === tag
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  #{tag}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-48">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="搜尋項目..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-8 text-xs text-slate-800 outline-hidden focus:border-indigo-500 focus:bg-white dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-indigo-400 dark:focus:bg-slate-900"
                />
              </div>

              <button
                type="button"
                onClick={() => setShowCompleted((v) => !v)}
                className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {showCompleted ? (
                  <>
                    <Eye className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">顯示已完成</span>
                  </>
                ) : (
                  <>
                    <EyeOff className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">已隱藏完成</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Checklist / Items View */}
          {store.items.length === 0 ? (
            <EmptyOnboardingCard
              onCreateFirst={() => {
                setEditingItem(null);
                setIsFormOpen(true);
              }}
            />
          ) : visibleItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center dark:border-slate-800">
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                此篩選條件或這一天沒有待顯示的追蹤項目
              </p>
              <div className="mt-3 flex justify-center gap-2">
                {(selectedTag || searchQuery || !showCompleted) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTag(null);
                      setSearchQuery('');
                      setShowCompleted(true);
                    }}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                  >
                    清除篩選
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setEditingItem(null);
                    setIsFormOpen(true);
                  }}
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                >
                  新增項目
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {visibleItems.map((item) => (
                <TrackerItemCard
                  key={item.id}
                  item={item}
                  logs={store.logs}
                  selectedDateKey={selectedDateKey}
                  todayKey={todayKey}
                  onUpdateDayValue={handleUpdateDayValue}
                  onEdit={(target) => {
                    setEditingItem(target);
                    setIsFormOpen(true);
                  }}
                  onDelete={(target) => setDeletingItem(target)}
                  onExportIcs={(target) =>
                    downloadIcsForItems([target], `pulsetrack-${target.id}.ics`)
                  }
                  onSelectTag={(tag) =>
                    setSelectedTag((prev) => (prev === tag ? null : tag))
                  }
                />
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Modals */}
      {isFormOpen && (
        <ItemFormModal
          initialItem={editingItem}
          onClose={() => {
            setIsFormOpen(false);
            setEditingItem(null);
          }}
          onSave={handleSaveItem}
        />
      )}

      {isBackupOpen && (
        <BackupModal
          store={store}
          permissionState={permissionState}
          onRequestNotification={requestNotificationPermission}
          onTestReminder={triggerTestReminder}
          onUpdateSettings={handleUpdateSettings}
          onImportStore={(imported) => setStore(imported)}
          onResetAll={handleResetAll}
          onClose={() => setIsBackupOpen(false)}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deletingItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="animate-pop-in w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              刪除追蹤項目？
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              確定要刪除「<span className="font-semibold text-slate-700 dark:text-slate-200">{deletingItem.title}</span>」嗎？此項目的歷史打卡紀錄也會一併移除。
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingItem(null)}
                className="rounded-xl px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-500"
              >
                確認刪除
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Reminder Toasts */}
      {toasts.length > 0 && (
        <div className="fixed right-4 bottom-4 z-50 flex max-w-sm flex-col gap-2.5">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="animate-pop-in flex items-start gap-3 rounded-2xl border border-indigo-200 bg-white p-4 shadow-lg dark:border-indigo-900 dark:bg-slate-900"
            >
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-500/12 text-indigo-600 dark:text-indigo-400">
                <Bell className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                    {toast.title}
                  </p>
                  <span className="text-[11px] text-slate-400 tabular-nums">{toast.time}</span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {toast.message}
                </p>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
                aria-label="關閉提醒"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default App;
