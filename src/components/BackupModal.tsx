import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { BellRing, Download, ShieldCheck, Trash2, Upload, Volume2, X } from 'lucide-react';
import type { AppSettings, TrackerStoreData } from '../types/tracker';
import {
  exportStoreJson,
  parseImportedJson,
  requestPersistentStorage,
} from '../utils/storage';

interface BackupModalProps {
  store: TrackerStoreData;
  permissionState: NotificationPermission | 'unsupported';
  onRequestNotification: () => Promise<boolean>;
  onTestReminder: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onImportStore: (imported: TrackerStoreData) => void;
  onResetAll: () => void;
  onClose: () => void;
}

export function BackupModal({
  store,
  permissionState,
  onRequestNotification,
  onTestReminder,
  onUpdateSettings,
  onImportStore,
  onResetAll,
  onClose,
}: BackupModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [storageStatus, setStorageStatus] = useState<'persisted' | 'standard' | 'unsupported'>('standard');

  useEffect(() => {
    void requestPersistentStorage().then(setStorageStatus);
  }, []);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportedJson(text);
      onImportStore(parsed);
      setStatusMessage({
        type: 'ok',
        text: `成功匯入 ${parsed.items.length} 個項目與歷史紀錄！`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : '匯入失敗，請確認檔案格式正確',
      });
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="backup-modal-title"
    >
      <div className="animate-pop-in w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="backup-modal-title" className="text-lg font-bold text-slate-900 dark:text-white">
            設定與資料備份
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4">
          {statusMessage && (
            <div
              className={`rounded-xl px-3.5 py-2.5 text-xs font-medium ${
                statusMessage.type === 'ok'
                  ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-500/12 text-rose-600 dark:text-rose-400'
              }`}
            >
              {statusMessage.text}
            </div>
          )}

          {/* Notification & Sound Settings */}
          <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              通知與音效偏好
            </h3>

            <label className="flex items-center justify-between text-sm text-slate-700 dark:text-slate-200">
              <span className="flex items-center gap-2">
                <BellRing className="h-4 w-4 text-indigo-500" />
                允許瀏覽器桌面通知
              </span>
              <input
                type="checkbox"
                checked={store.settings.notificationsEnabled && permissionState === 'granted'}
                disabled={permissionState === 'unsupported' || permissionState === 'denied'}
                onChange={async (e) => {
                  if (e.target.checked) {
                    const ok = await onRequestNotification();
                    onUpdateSettings({ notificationsEnabled: ok });
                  } else {
                    onUpdateSettings({ notificationsEnabled: false });
                  }
                }}
                className="h-4 w-4 accent-indigo-600"
              />
            </label>

            <label className="flex items-center justify-between text-sm text-slate-700 dark:text-slate-200">
              <span className="flex items-center gap-2">
                <Volume2 className="h-4 w-4 text-emerald-500" />
                完成與提醒提示音
              </span>
              <input
                type="checkbox"
                checked={store.settings.soundEnabled}
                onChange={(e) => onUpdateSettings({ soundEnabled: e.target.checked })}
                className="h-4 w-4 accent-indigo-600"
              />
            </label>

            <button
              type="button"
              onClick={onTestReminder}
              className="w-full rounded-lg border border-indigo-200 bg-indigo-50/70 py-1.5 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-300"
            >
              立即測試提醒（頁面提示 + 音效 + 桌面通知）
            </button>
          </div>

          {/* JSON Export / Import */}
          <div className="space-y-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
            <h3 className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
              <span>本機資料備份（JSON）</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                <ShieldCheck className="h-3 w-3" />
                {storageStatus === 'persisted' ? '已啟用持久儲存' : '本機自動儲存'}
              </span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              所有資料皆儲存在此瀏覽器本機，建議定期匯出 JSON 檔案作為備份或跨裝置轉移使用。
            </p>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => exportStoreJson(store)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" />
                匯出備份
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Upload className="h-3.5 w-3.5" />
                匯入還原
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
          </div>

          {/* Danger Zone */}
          <div className="rounded-xl border border-rose-200/80 bg-rose-50/40 p-4 dark:border-rose-900/50 dark:bg-rose-950/20">
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:underline dark:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                清空所有追蹤資料
              </button>
            ) : (
              <div className="space-y-2">
                <p className="text-xs font-medium text-rose-700 dark:text-rose-300">
                  確定要刪除所有項目與打卡紀錄嗎？此動作無法復原。
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onResetAll();
                      setConfirmClear(false);
                      onClose();
                    }}
                    className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
                  >
                    確認清空
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-white dark:text-slate-300"
                  >
                    取消
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
