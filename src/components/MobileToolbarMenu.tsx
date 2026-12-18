import { Cpu, RotateCcw, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { ColorProfileMode } from '../core/video/ScreenColorPalette';
import type { AspectMode } from '../hooks/useCanvasViewport';

interface MobileToolbarMenuProps {
  open: boolean;
  romLabel: string;
  isCustomRom: boolean;
  aspectMode: AspectMode;
  integerSnap: boolean;
  colorProfile: ColorProfileMode;
  onClose: () => void;
  onOpenRomSettings: () => void;
  onOpenSoundSettings: () => void;
  onReset: () => void;
  onToggleAspectMode: () => void;
  onToggleIntegerSnap: () => void;
  onToggleColorProfile: () => void;
}

export function MobileToolbarMenu({
  open,
  romLabel,
  isCustomRom,
  aspectMode,
  integerSnap,
  colorProfile,
  onClose,
  onOpenRomSettings,
  onOpenSoundSettings,
  onReset,
  onToggleAspectMode,
  onToggleIntegerSnap,
  onToggleColorProfile,
}: MobileToolbarMenuProps) {
  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/65 backdrop-blur-xs sm:hidden"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-2xl border-t border-slate-700 bg-slate-900 p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2.5">
          <h2 className="text-sm font-semibold text-slate-100">操作・表示設定メニュー</h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            aria-label="閉じる"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2 text-sm">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSoundSettings();
            }}
            className="flex min-h-[44px] items-center justify-between rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 py-2.5 font-medium text-slate-100 active:bg-slate-700"
          >
            <span className="flex items-center gap-2.5">
              <SlidersHorizontal className="h-4 w-4 text-sky-400" />
              <span>サウンド詳細設定 (音量 / YM2151)</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenRomSettings();
            }}
            className="flex min-h-[44px] items-center justify-between rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 py-2.5 font-medium text-slate-100 active:bg-slate-700"
          >
            <span className="flex items-center gap-2.5">
              <Cpu className="h-4 w-4 text-sky-400" />
              <span>ROM / FONT 設定</span>
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                isCustomRom
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-sky-500/20 text-sky-300'
              }`}
            >
              {romLabel}
            </span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onToggleAspectMode}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 font-medium text-slate-100 active:bg-slate-700"
            >
              <span>画面比: {aspectMode === 'crt-4-3' ? '4:3' : '1:1'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleColorProfile}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 font-medium text-slate-100 active:bg-slate-700"
            >
              <Sparkles className="h-4 w-4 text-violet-400" />
              <span>{colorProfile === ColorProfileMode.CrtPhosphor ? 'CRT色' : 'Digital'}</span>
            </button>
          </div>

          {aspectMode === 'pixel-1-1' && (
            <button
              type="button"
              onClick={onToggleIntegerSnap}
              className={`flex min-h-[44px] items-center justify-between rounded-xl border px-3.5 py-2 font-medium transition ${
                integerSnap
                  ? 'border-sky-500/60 bg-sky-500/20 text-sky-200'
                  : 'border-slate-700 bg-slate-800/80 text-slate-200'
              }`}
            >
              <span>整数倍スケーリング</span>
              <span className="text-xs font-semibold">{integerSnap ? 'ON' : 'OFF'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onClose();
              onReset();
            }}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-rose-500/40 bg-rose-950/40 px-3.5 py-2.5 font-semibold text-rose-200 active:bg-rose-900/50"
          >
            <RotateCcw className="h-4 w-4" />
            <span>マシンをリセット (F12)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
