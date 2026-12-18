import {
  Bookmark,
  Cpu,
  Disc,
  Gamepad2,
  HardDrive,
  Keyboard,
  Pause,
  Play,
  Rewind,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { AudioOutputState } from '../audio/WebAudioOutput';
import { ColorProfileMode } from '../core/video/ScreenColorPalette';
import type { AspectMode } from '../hooks/useCanvasViewport';

interface MobileToolbarMenuProps {
  open: boolean;
  appVersion: string;
  fps: number;
  canvasWidth: number;
  canvasHeight: number;
  romLabel: string;
  isCustomRom: boolean;
  machineReady: boolean;
  hasAnyMediaInserted: boolean;
  mediaAccessActive: boolean;
  inputPanel: 'none' | 'keyboard' | 'gamepad';
  paused: boolean;
  audioState: AudioOutputState;
  muted: boolean;
  opmEnabled: boolean;
  aspectMode: AspectMode;
  integerSnap: boolean;
  colorProfile: ColorProfileMode;
  onClose: () => void;
  onOpenMedia: () => void;
  onToggleInputPanel: (target: 'keyboard' | 'gamepad') => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onOpenRomSettings: () => void;
  onOpenSoundSettings: () => void;
  onOpenHardwareSettings: () => void;
  onOpenStateModal: () => void;
  onQuickRewind: () => void;
  onReset: () => void;
  onToggleAspectMode: () => void;
  onToggleIntegerSnap: () => void;
  onToggleColorProfile: () => void;
}

export function MobileToolbarMenu({
  open,
  appVersion,
  fps,
  canvasWidth,
  canvasHeight,
  romLabel,
  isCustomRom,
  machineReady,
  hasAnyMediaInserted,
  mediaAccessActive,
  inputPanel,
  paused,
  audioState,
  muted,
  opmEnabled,
  aspectMode,
  integerSnap,
  colorProfile,
  onClose,
  onOpenMedia,
  onToggleInputPanel,
  onTogglePause,
  onToggleMute,
  onOpenRomSettings,
  onOpenSoundSettings,
  onOpenHardwareSettings,
  onOpenStateModal,
  onQuickRewind,
  onReset,
  onToggleAspectMode,
  onToggleIntegerSnap,
  onToggleColorProfile,
}: MobileToolbarMenuProps) {
  if (!open) {
    return null;
  }

  const isAudioSilent = muted || audioState === 'muted' || audioState === 'locked';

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
          <div>
            <h2 className="text-sm font-semibold text-slate-100">メニュー</h2>
            <p className="text-[11px] text-slate-400">
              v{appVersion} · {paused ? 'PAUSED' : `${fps} FPS`} · {canvasWidth}×{canvasHeight}
            </p>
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

        <div className="grid grid-cols-1 gap-2 text-sm">
          {/* 最頻利用のトグル操作 */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                onToggleInputPanel('keyboard');
                onClose();
              }}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                inputPanel === 'keyboard'
                  ? 'border-sky-500/60 bg-sky-500/20 text-sky-200'
                  : 'border-slate-700 bg-slate-800/80 text-slate-200'
              }`}
            >
              <Keyboard className="h-4 w-4" />
              <span>Key</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onToggleInputPanel('gamepad');
                onClose();
              }}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                inputPanel === 'gamepad'
                  ? 'border-sky-500/60 bg-sky-500/20 text-sky-200'
                  : 'border-slate-700 bg-slate-800/80 text-slate-200'
              }`}
            >
              <Gamepad2 className="h-4 w-4" />
              <span>Pad</span>
            </button>

            <button
              type="button"
              onClick={onTogglePause}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-2 py-2 text-xs font-semibold text-slate-100 active:bg-slate-700"
            >
              {paused ? (
                <Play className="h-4 w-4 text-emerald-400" />
              ) : (
                <Pause className="h-4 w-4 text-amber-400" />
              )}
              <span>{paused ? '再開' : 'Pause'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!machineReady}
              onClick={() => {
                onClose();
                onOpenMedia();
              }}
              className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition disabled:opacity-45 ${
                mediaAccessActive
                  ? 'border-amber-500/60 bg-amber-500/20 text-amber-200'
                  : hasAnyMediaInserted
                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                    : 'border-slate-700 bg-slate-800/80 text-slate-100'
              }`}
            >
              <Disc className="h-4 w-4 text-sky-400" />
              <span>Media (QD/FD/CMT)</span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                audioState === 'locked'
                  ? 'border-amber-500/60 bg-amber-500/20 text-amber-200'
                  : muted
                    ? 'border-rose-500/40 bg-rose-950/50 text-rose-200'
                    : 'border-slate-700 bg-slate-800/80 text-emerald-200'
              }`}
            >
              {isAudioSilent ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4 text-emerald-400" />
              )}
              <span>
                {audioState === 'locked' ? '音声ON' : muted ? 'ミュート中' : `音ON (${opmEnabled ? 'OPM' : 'PSG'})`}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenRomSettings();
            }}
            className="flex min-h-[44px] items-center justify-between rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 py-2.5 text-xs font-medium text-slate-100 active:bg-slate-700"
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
              disabled={!machineReady}
              onClick={() => {
                onClose();
                onOpenStateModal();
              }}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-semibold text-slate-100 active:bg-slate-700 disabled:opacity-45"
            >
              <Bookmark className="h-4 w-4 text-sky-400" />
              <span>ステート / 巻戻</span>
            </button>

            <button
              type="button"
              disabled={!machineReady}
              onClick={() => {
                onQuickRewind();
                onClose();
              }}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-semibold text-slate-100 active:bg-slate-700 disabled:opacity-45"
            >
              <Rewind className="h-4 w-4 text-amber-400" />
              <span>1秒巻き戻す</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenHardwareSettings();
            }}
            className="flex min-h-[44px] items-center justify-between rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 py-2.5 text-xs font-medium text-slate-100 active:bg-slate-700"
          >
            <span className="flex items-center gap-2.5">
              <HardDrive className="h-4 w-4 text-emerald-400" />
              <span>拡張ハード / 物理ゲームパッド (AM7J / RAM)</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSoundSettings();
            }}
            className="flex min-h-[44px] items-center justify-between rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 py-2.5 text-xs font-medium text-slate-100 active:bg-slate-700"
          >
            <span className="flex items-center gap-2.5">
              <SlidersHorizontal className="h-4 w-4 text-sky-400" />
              <span>サウンド詳細設定 (音量 / YM2151)</span>
            </span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onToggleAspectMode}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-medium text-slate-100 active:bg-slate-700"
            >
              <span>画面比: {aspectMode === 'crt-4-3' ? '4:3' : '1:1'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleColorProfile}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-medium text-slate-100 active:bg-slate-700"
            >
              <Sparkles className="h-4 w-4 text-violet-400" />
              <span>{colorProfile === ColorProfileMode.CrtPhosphor ? 'CRT色' : 'Digital'}</span>
            </button>
          </div>

          {aspectMode === 'pixel-1-1' && (
            <button
              type="button"
              onClick={onToggleIntegerSnap}
              className={`flex min-h-[44px] items-center justify-between rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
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
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-rose-500/40 bg-rose-950/40 px-3.5 py-2.5 text-xs font-semibold text-rose-200 active:bg-rose-900/50"
          >
            <RotateCcw className="h-4 w-4" />
            <span>マシンをリセット (F12)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
