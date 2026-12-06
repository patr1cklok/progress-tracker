import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AppSettings, ProgressLogs, TrackerItem } from '../types/tracker';
import { getMinutesUntilTime, getTodayKey } from '../utils/dateUtils';
import { isItemCompletedOnDate, isItemScheduledOnDate } from '../utils/scheduleUtils';
import { playChime } from '../utils/sound';

export interface ActiveToast {
  id: string;
  itemId: string;
  title: string;
  time: string;
  message: string;
}

export interface NextReminderInfo {
  item: TrackerItem;
  minutesUntil: number;
  time: string;
}

const FIRED_STORAGE_KEY = 'pulsetrack_fired_reminders_v1';

function loadFiredMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(FIRED_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function saveFiredMap(map: Record<string, string>): void {
  try {
    localStorage.setItem(FIRED_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function useReminders(
  items: TrackerItem[],
  logs: ProgressLogs,
  settings: AppSettings
) {
  const [now, setNow] = useState<Date>(() => new Date());
  const [toasts, setToasts] = useState<ActiveToast[]>([]);
  const [permissionState, setPermissionState] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 15000);
    return () => window.clearInterval(timer);
  }, []);

  const todayKey = getTodayKey(now);

  const pendingTodayItems = useMemo(() => {
    return items.filter(
      (item) =>
        !item.archived &&
        isItemScheduledOnDate(item, logs, todayKey) &&
        !isItemCompletedOnDate(item, logs, todayKey)
    );
  }, [items, logs, todayKey]);

  const nextReminder = useMemo<NextReminderInfo | null>(() => {
    let best: NextReminderInfo | null = null;
    for (const item of pendingTodayItems) {
      if (!item.reminder.enabled || !item.reminder.time) continue;
      const mins = getMinutesUntilTime(item.reminder.time, now);
      if (mins === null || mins < 0) continue;
      if (!best || mins < best.minutesUntil) {
        best = { item, minutesUntil: mins, time: item.reminder.time };
      }
    }
    return best;
  }, [pendingTodayItems, now]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const requestNotificationPermission = useCallback(async (): Promise<boolean> => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPermissionState('unsupported');
      return false;
    }
    const result = await Notification.requestPermission();
    setPermissionState(result);
    return result === 'granted';
  }, []);

  const triggerTestReminder = useCallback(() => {
    if (settings.soundEnabled) {
      playChime('reminder');
    }
    setToasts((prev) => [
      ...prev,
      {
        id: `test-${Date.now()}`,
        itemId: '',
        title: '提醒測試成功',
        time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
        message: '當你設定的目標時間到達時，系統會以相同方式提醒你。',
      },
    ]);

    if (
      settings.notificationsEnabled &&
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      new Notification('PulseTrack 提醒測試', {
        body: '瀏覽器桌面通知運作正常！',
      });
    }
  }, [now, settings.notificationsEnabled, settings.soundEnabled]);

  useEffect(() => {
    const currentHH = String(now.getHours()).padStart(2, '0');
    const currentMM = String(now.getMinutes()).padStart(2, '0');
    const currentTime = `${currentHH}:${currentMM}`;

    const firedMap = loadFiredMap();
    let changed = false;

    for (const item of pendingTodayItems) {
      if (!item.reminder.enabled || !item.reminder.time) continue;
      if (item.reminder.time !== currentTime) continue;

      const fireSignature = `${todayKey}@${item.reminder.time}`;
      if (firedMap[item.id] === fireSignature) continue;

      firedMap[item.id] = fireSignature;
      changed = true;

      setToasts((prev) => [
        ...prev,
        {
          id: `${item.id}-${Date.now()}`,
          itemId: item.id,
          title: item.title,
          time: item.reminder.time,
          message: '設定的提醒時間已到，別忘了更新進度！',
        },
      ]);

      if (settings.soundEnabled && item.reminder.sound) {
        playChime('reminder');
      }

      if (
        settings.notificationsEnabled &&
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        new Notification(`PulseTrack 提醒：${item.title}`, {
          body: item.description || '設定的提醒時間已到，點擊回到頁面打卡！',
        });
      }
    }

    if (changed) {
      saveFiredMap(firedMap);
    }
  }, [now, pendingTodayItems, settings.notificationsEnabled, settings.soundEnabled, todayKey]);

  return {
    now,
    todayKey,
    pendingTodayItems,
    nextReminder,
    toasts,
    dismissToast,
    permissionState,
    requestNotificationPermission,
    triggerTestReminder,
  };
}
