import { CheckSquare, Flag, Plus, Repeat } from 'lucide-react';

interface EmptyOnboardingCardProps {
  onCreateFirst: () => void;
}

export function EmptyOnboardingCard({ onCreateFirst }: EmptyOnboardingCardProps) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center shadow-xs dark:border-slate-700 dark:bg-slate-900/70">
      <div className="mx-auto max-w-lg space-y-5">
        <div className="space-y-2">
          <span className="inline-flex items-center rounded-full bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
            歡迎使用 PulseTrack
          </span>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            從建立你的第一個目標或習慣開始
          </h2>
          <p className="text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            所有的追蹤項目都集中於同一份清單，並支援標籤分類、數值進度、過去 7 天補打卡與專屬時間提醒。
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 text-left sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <Repeat className="mb-2 h-4 w-4 text-emerald-500" />
            <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-100">
              每日重複
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              如每天喝水 8 杯、週一三五運動 30 分鐘
            </p>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <CheckSquare className="mb-2 h-4 w-4 text-sky-500" />
            <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-100">
              單次任務
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              設定截止日與提醒的待辦項目
            </p>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <Flag className="mb-2 h-4 w-4 text-indigo-500" />
            <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-100">
              長期目標
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              累積進度，例如閱讀 300 頁或存下目標金額
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onCreateFirst}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500"
        >
          <Plus className="h-4 w-4" />
          建立第一個追蹤項目
        </button>
      </div>
    </div>
  );
}
