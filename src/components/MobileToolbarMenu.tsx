import {
  Bookmark,
  ChevronRight,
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
  onOpenPhysicalGamepadSettings: () => void;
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
  onOpenPhysicalGamepadSettings,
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
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 backdrop-blur-xs sm:hidden"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-3xl bg-[#131720] p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] text-slate-100 shadow-[0_-12px_36px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.08)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ヘッダ */}
        <div className="mb-3 flex items-center justify-between px-1">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">メニュー</h2>
            <p className="text-[11px] text-slate-400">
              v{appVersion} · {paused ? 'PAUSED' : `${fps} FPS`} · {canvasWidth}×{canvasHeight}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1b212e] text-slate-400 hover:bg-[#242c3d] hover:text-slate-100"
            aria-label="閉じる"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2.5 text-xs">
          {/* 1. メディア & ステート */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!machineReady}
              onClick={() => {
                onClose();
                onOpenMedia();
              }}
              className={`flex min-h-[44px] items-center justify-center gap-2 rounded-2xl px-3 py-2 font-semibold transition active:scale-[0.98] disabled:opacity-45 ${
                mediaAccessActive
                  ? 'bg-amber-500/20 text-amber-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]'
                  : hasAnyMediaInserted
                    ? 'bg-emerald-500/15 text-emerald-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                    : 'bg-[#1c2230] text-slate-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_2px_4px_rgba(0,0,0,0.4)]'
              }`}
            >
              <Disc className="h-4 w-4 text-sky-400" />
              <span>Media</span>
            </button>

            <button
              type="button"
              disabled={!machineReady}
              onClick={() => {
                onClose();
                onOpenStateModal();
              }}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-[#1c2230] px-3 py-2 font-semibold text-slate-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_2px_4px_rgba(0,0,0,0.4)] transition active:scale-[0.98] disabled:opacity-45"
            >
              <Bookmark className="h-4 w-4 text-sky-400" />
              <span>ステート / 巻戻</span>
            </button>
          </div>

          {/* 2. 再生・音・リセット カプセルバー */}
          <div className="grid grid-cols-4 gap-1 rounded-2xl bg-[#0b0e14] p-1 shadow-[inset_0_2px_5px_rgba(0,0,0,0.8)]">
            <button
              type="button"
              disabled={!machineReady}
              onClick={() => {
                onQuickRewind();
                onClose();
              }}
              className="flex min-h-[42px] flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-medium text-slate-200 transition active:bg-[#1e2636] disabled:opacity-40"
            >
              <Rewind className="h-4 w-4 text-amber-400" />
              <span>-1秒</span>
            </button>

            <button
              type="button"
              onClick={onTogglePause}
              className={`flex min-h-[42px] flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-medium transition ${
                paused ? 'bg-emerald-500/20 text-emerald-200' : 'text-slate-200 active:bg-[#1e2636]'
              }`}
            >
              {paused ? (
                <Play className="h-4 w-4 text-emerald-400" />
              ) : (
                <Pause className="h-4 w-4 text-amber-400" />
              )}
              <span>{paused ? '再開' : 'Pause'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              className={`flex min-h-[42px] flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-medium transition ${
                audioState === 'locked'
                  ? 'bg-amber-500/20 text-amber-200'
                  : muted
                    ? 'bg-rose-500/20 text-rose-200'
                    : 'text-emerald-200 active:bg-[#1e2636]'
              }`}
            >
              {isAudioSilent ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4 text-emerald-400" />
              )}
              <span>{audioState === 'locked' ? '音ON' : muted ? 'Mute' : opmEnabled ? 'OPM' : 'PSG'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onReset();
              }}
              className="flex min-h-[42px] flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-medium text-rose-200/90 transition active:bg-rose-950/60"
            >
              <RotateCcw className="h-4 w-4 text-rose-400" />
              <span>Reset</span>
            </button>
          </div>

          {/* 3. 入力パネル & 画面表示 */}
          <div className="flex items-center gap-2">
            <div className="grid flex-1 grid-cols-2 gap-1 rounded-2xl bg-[#0b0e14] p-1 shadow-[inset_0_2px_5px_rgba(0,0,0,0.8)]">
              <button
                type="button"
                onClick={() => {
                  onToggleInputPanel('keyboard');
                  onClose();
                }}
                className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl font-semibold transition ${
                  inputPanel === 'keyboard'
                    ? 'bg-[#265f9e] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]'
                    : 'text-slate-300'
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
                className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl font-semibold transition ${
                  inputPanel === 'gamepad'
                    ? 'bg-[#265f9e] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]'
                    : 'text-slate-300'
                }`}
              >
                <Gamepad2 className="h-4 w-4" />
                <span>Pad</span>
              </button>
            </div>

            <div className="flex shrink-0 items-center gap-1 rounded-2xl bg-[#0b0e14] p-1 shadow-[inset_0_2px_5px_rgba(0,0,0,0.8)]">
              <button
                type="button"
                onClick={onToggleAspectMode}
                className="flex min-h-[38px] items-center rounded-xl px-3 font-semibold text-slate-200 active:bg-[#1e2636]"
              >
                {aspectMode === 'crt-4-3' ? '4:3' : '1:1'}
              </button>
              {aspectMode === 'pixel-1-1' && (
                <button
                  type="button"
                  onClick={onToggleIntegerSnap}
                  className={`flex min-h-[38px] items-center rounded-xl px-2.5 text-[11px] font-semibold ${
                    integerSnap ? 'bg-[#265f9e] text-white' : 'text-slate-400'
                  }`}
                >
                  整数倍
                </button>
              )}
              <button
                type="button"
                onClick={onToggleColorProfile}
                className="flex min-h-[38px] items-center gap-1 rounded-xl px-2.5 font-semibold text-slate-200 active:bg-[#1e2636]"
              >
                <Sparkles className="h-3.5 w-3.5 text-violet-400" />
                <span>{colorProfile === ColorProfileMode.CrtPhosphor ? 'CRT' : 'Dig'}</span>
              </button>
            </div>
          </div>

          {/* 4. 詳細設定リストカード */}
          <div className="divide-y divide-slate-800/80 overflow-hidden rounded-2xl bg-[#1a202c] shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_2px_6px_rgba(0,0,0,0.35)]">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenRomSettings();
              }}
              className="flex min-h-[44px] w-full items-center justify-between px-3.5 py-2 text-left active:bg-[#242c3d]"
            >
              <span className="flex items-center gap-2.5 font-medium text-slate-100">
                <Cpu className="h-4 w-4 text-sky-400" />
                <span>ROM / FONT 設定</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    isCustomRom
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-sky-500/20 text-sky-300'
                  }`}
                >
                  {romLabel}
                </span>
                <ChevronRight className="h-4 w-4 text-slate-500" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSoundSettings();
              }}
              className="flex min-h-[44px] w-full items-center justify-between px-3.5 py-2 text-left active:bg-[#242c3d]"
            >
              <span className="flex items-center gap-2.5 font-medium text-slate-100">
                <SlidersHorizontal className="h-4 w-4 text-sky-400" />
                <span>サウンド詳細設定 (音量 / YM2151)</span>
              </span>
              <ChevronRight className="h-4 w-4 text-slate-500" />
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenPhysicalGamepadSettings();
              }}
              className="flex min-h-[44px] w-full items-center justify-between px-3.5 py-2 text-left active:bg-[#242c3d]"
            >
              <span className="flex items-center gap-2.5 font-medium text-slate-100">
                <Gamepad2 className="h-4 w-4 text-sky-400" />
                <span>物理コントローラー設定</span>
              </span>
              <ChevronRight className="h-4 w-4 text-slate-500" />
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenHardwareSettings();
              }}
              className="flex min-h-[44px] w-full items-center justify-between px-3.5 py-2 text-left active:bg-[#242c3d]"
            >
              <span className="flex items-center gap-2.5 font-medium text-slate-100">
                <HardDrive className="h-4 w-4 text-emerald-400" />
                <span>拡張ハード設定 (AM7J / RAM)</span>
              </span>
              <ChevronRight className="h-4 w-4 text-slate-500" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
