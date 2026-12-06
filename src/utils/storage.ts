import type { TrackerStoreData } from '../types/tracker';

const STORAGE_KEY = 'pulsetrack_store_v1';

export function getDefaultStoreData(): TrackerStoreData {
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches;

  return {
    version: 1,
    items: [],
    logs: {},
    settings: {
      theme: prefersDark ? 'dark' : 'light',
      notificationsEnabled: false,
      soundEnabled: true,
    },
  };
}

export function loadStoreData(): TrackerStoreData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultStoreData();
    const parsed = JSON.parse(raw) as Partial<TrackerStoreData>;
    if (!parsed || typeof parsed !== 'object') return getDefaultStoreData();

    const defaults = getDefaultStoreData();
    return {
      version: 1,
      items: Array.isArray(parsed.items) ? parsed.items : [],
      logs: parsed.logs && typeof parsed.logs === 'object' ? parsed.logs : {},
      settings: {
        ...defaults.settings,
        ...(parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {}),
      },
    };
  } catch {
    return getDefaultStoreData();
  }
}

export function saveStoreData(data: TrackerStoreData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export function exportStoreJson(data: TrackerStoreData): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `pulsetrack-backup-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseImportedJson(jsonText: string): TrackerStoreData {
  const parsed = JSON.parse(jsonText) as Partial<TrackerStoreData>;
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.items)) {
    throw new Error('無效的備份檔案格式（缺少 items 陣列）');
  }

  const defaults = getDefaultStoreData();
  return {
    version: 1,
    items: parsed.items,
    logs: parsed.logs && typeof parsed.logs === 'object' ? parsed.logs : {},
    settings: {
      ...defaults.settings,
      ...(parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {}),
    },
  };
}

/**
 * Requests persistent browser storage so mobile OS (e.g. iOS Safari/PWA)
 * is less likely to evict localStorage/cache under storage pressure.
 */
export async function requestPersistentStorage(): Promise<'persisted' | 'standard' | 'unsupported'> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
      return 'unsupported';
    }
    const already = await navigator.storage.persisted?.();
    if (already) return 'persisted';
    const granted = await navigator.storage.persist();
    return granted ? 'persisted' : 'standard';
  } catch {
    return 'unsupported';
  }
}
