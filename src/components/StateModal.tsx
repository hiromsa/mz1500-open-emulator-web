import {
  Bookmark,
  Download,
  History,
  Rewind,
  FastForward,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useRef } from 'react';
import { SaveSlotIds, type SaveSlotId, type SaveSlotSummary } from '../emulator/stateStorage';

interface StateModalProps {
  open: boolean;
  slots: Partial<Record<SaveSlotId, SaveSlotSummary>>;
  rewindEnabled: boolean;
  rewindCount: number;
  rewindCursorIndex: number;
  rewindCanStepBackward: boolean;
  rewindCanStepForward: boolean;
  rewindCurrentFrame: number;
  rewindMemoryBytes: number;
  feedback: { kind: 'info' | 'error'; text: string } | null;
  onClose: () => void;
  onToggleRewindEnabled: (enabled: boolean) => void;
  onRewindStepBackward: (steps?: number) => void;
  onRewindStepForward: (steps?: number) => void;
  onSaveSlot: (slotId: SaveSlotId) => void;
  onLoadSlot: (slotId: SaveSlotId) => void;
  onDeleteSlot: (slotId: SaveSlotId) => void;
  onExportStateFile: () => void;
  onImportStateFile: (file: File) => void;
}

function formatDateTime(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function StateModal({
  open,
  slots,
  rewindEnabled,
  rewindCount,
  rewindCursorIndex,
  rewindCanStepBackward,
  rewindCanStepForward,
  rewindCurrentFrame,
  rewindMemoryBytes,
  feedback,
  onClose,
  onToggleRewindEnabled,
  onRewindStepBackward,
  onRewindStepForward,
  onSaveSlot,
  onLoadSlot,
  onDeleteSlot,
  onExportStateFile,
  onImportStateFile,
}: StateModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) {
    return null;
  }

  const rewindKb = Math.round(rewindMemoryBytes / 1024);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <div className="flex items-center gap-2">
            <Bookmark className="h-4 w-4 text-sky-400" />
            <h2 className="text-sm font-semibold sm:text-base">ステートセーブ / 巻き戻し</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            aria-label="閉じる"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-4 text-xs">
          {feedback && (
            <div
              className={`rounded-xl border px-3 py-2 text-xs ${
                feedback.kind === 'error'
                  ? 'border-rose-500/40 bg-rose-950/50 text-rose-200'
                  : 'border-emerald-500/40 bg-emerald-950/40 text-emerald-200'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* 巻き戻しセクション */}
          <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-800/40 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <History className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <p className="font-semibold text-slate-100">巻き戻し (Rewind)</p>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  直近約 60 秒をスパース差分で記録 ·{' '}
                  {rewindEnabled
                    ? `${rewindCount} 件 (現在 Frame ${rewindCurrentFrame} · ${rewindKb} KB)`
                    : 'OFF'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onToggleRewindEnabled(!rewindEnabled)}
                className={`min-h-[34px] shrink-0 rounded-lg px-3 py-1.5 text-[11px] font-semibold transition ${
                  rewindEnabled
                    ? 'bg-amber-500/25 text-amber-200 ring-1 ring-amber-500/50'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {rewindEnabled ? '記録 ON' : '記録 OFF'}
              </button>
            </div>

            {rewindEnabled && (
              <div className="space-y-2 pt-1">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!rewindCanStepBackward}
                    onClick={() => onRewindStepBackward(12)}
                    className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 font-medium text-slate-100 hover:bg-slate-700 disabled:opacity-40"
                    title="約 1 秒戻る"
                  >
                    <Rewind className="h-3.5 w-3.5 text-amber-400" />
                    <span>-1秒</span>
                  </button>
                  <button
                    type="button"
                    disabled={!rewindCanStepBackward}
                    onClick={() => onRewindStepBackward(1)}
                    className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 font-medium text-slate-100 hover:bg-slate-700 disabled:opacity-40"
                    title="1 ステップ戻る (5フレーム)"
                  >
                    <Rewind className="h-3.5 w-3.5 text-sky-400" />
                    <span>1つ戻る</span>
                  </button>
                  <button
                    type="button"
                    disabled={!rewindCanStepForward}
                    onClick={() => onRewindStepForward(1)}
                    className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 font-medium text-slate-100 hover:bg-slate-700 disabled:opacity-40"
                    title="1 ステップ進む"
                  >
                    <span>1つ進む</span>
                    <FastForward className="h-3.5 w-3.5 text-sky-400" />
                  </button>
                  <button
                    type="button"
                    disabled={!rewindCanStepForward}
                    onClick={() => onRewindStepForward(12)}
                    className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 font-medium text-slate-100 hover:bg-slate-700 disabled:opacity-40"
                    title="約 1 秒進む"
                  >
                    <span>+1秒</span>
                    <FastForward className="h-3.5 w-3.5 text-emerald-400" />
                  </button>
                </div>
                {rewindCount > 1 && (
                  <div className="flex items-center gap-2 text-[10px] text-slate-400">
                    <span>最古</span>
                    <input
                      type="range"
                      min={0}
                      max={rewindCount - 1}
                      value={Math.max(0, rewindCursorIndex)}
                      onChange={(e) => {
                        const target = Number(e.target.value);
                        const diff = target - rewindCursorIndex;
                        if (diff < 0) onRewindStepBackward(-diff);
                        else if (diff > 0) onRewindStepForward(diff);
                      }}
                      className="h-5 flex-1 cursor-pointer accent-amber-400"
                    />
                    <span>最新</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ファイル保存/読込 */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-800/35 px-3 py-2.5">
            <div>
              <p className="font-semibold text-slate-100">ステートファイル (.mzstate)</p>
              <p className="text-[11px] text-slate-400">
                現在の状態と挿入メディアを 1 ファイルで書き出し・復元
              </p>
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={onExportStateFile}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-700"
              >
                <Download className="h-3.5 w-3.5 text-sky-400" />
                <span>書出</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-700"
              >
                <Upload className="h-3.5 w-3.5 text-sky-400" />
                <span>読込</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".mzstate"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) {
                    onImportStateFile(file);
                  }
                }}
              />
            </div>
          </div>

          {/* ブラウザ保存スロット */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {SaveSlotIds.map((slotId, index) => {
              const info = slots[slotId];
              return (
                <div
                  key={slotId}
                  className="flex flex-col justify-between gap-2 rounded-xl border border-slate-800 bg-slate-800/40 p-2.5"
                >
                  <div className="flex items-start gap-2.5">
                    <div className="flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md bg-black ring-1 ring-slate-700">
                      {info?.thumbnailDataUrl ? (
                        <img
                          src={info.thumbnailDataUrl}
                          alt={`Slot ${index + 1}`}
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <span className="text-[10px] text-slate-600">EMPTY</span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-slate-100">スロット {index + 1}</p>
                      {info ? (
                        <>
                          <p className="truncate text-[11px] text-sky-300">
                            {formatDateTime(info.savedAt)}
                          </p>
                          <p className="truncate text-[10px] text-slate-400">
                            {info.mediaSummary} · {Math.round(info.byteLength / 1024)} KB
                          </p>
                        </>
                      ) : (
                        <p className="mt-0.5 text-[11px] text-slate-500">未保存</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSaveSlot(slotId)}
                      className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1 rounded-lg bg-sky-600/80 px-2 py-1 text-[11px] font-semibold text-white hover:bg-sky-500"
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>保存</span>
                    </button>
                    <button
                      type="button"
                      disabled={!info}
                      onClick={() => onLoadSlot(slotId)}
                      className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-100 hover:bg-slate-700 disabled:opacity-40"
                    >
                      <span>読込</span>
                    </button>
                    {info && (
                      <button
                        type="button"
                        onClick={() => onDeleteSlot(slotId)}
                        className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-lg border border-rose-500/35 bg-rose-950/35 text-rose-300 hover:bg-rose-900/45"
                        title="削除"
                        aria-label={`スロット ${index + 1} を削除`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
