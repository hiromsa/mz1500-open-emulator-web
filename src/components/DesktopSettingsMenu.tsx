import { Cpu, Gamepad2, HardDrive, Maximize2, Minimize2, SlidersHorizontal, Sparkles } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { ColorProfileMode } from '../core/video/ScreenColorPalette';
import type { AspectMode } from '../hooks/useCanvasViewport';

interface DesktopSettingsMenuProps {
  open: boolean;
  romLabel: string;
  isCustomRom: boolean;
  machineReady: boolean;
  aspectMode: AspectMode;
  integerSnap: boolean;
  colorProfile: ColorProfileMode;
  isFullscreen?: boolean;
  fullscreenSupported?: boolean;
  onClose: () => void;
  onOpenRomSettings: () => void;
  onOpenSoundSettings: () => void;
  onOpenHardwareSettings: () => void;
  onOpenPhysicalGamepadSettings: () => void;
  onToggleAspectMode: () => void;
  onToggleIntegerSnap: () => void;
  onToggleColorProfile: () => void;
  onToggleFullscreen?: () => void;
}

export function DesktopSettingsMenu({
  open,
  romLabel,
  isCustomRom,
  machineReady,
  aspectMode,
  integerSnap,
  colorProfile,
  isFullscreen = false,
  fullscreenSupported = false,
  onClose,
  onOpenRomSettings,
  onOpenSoundSettings,
  onOpenHardwareSettings,
  onOpenPhysicalGamepadSettings,
  onToggleAspectMode,
  onToggleIntegerSnap,
  onToggleColorProfile,
  onToggleFullscreen,
}: DesktopSettingsMenuProps) {
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    const handlePointerDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      ref={menuRef}
      className="absolute right-0 top-full z-50 mt-2 w-72 rounded-2xl bg-[#131823]/95 p-2 text-xs text-slate-100 shadow-[0_14px_34px_rgba(0,0,0,0.72),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-md"
    >
      <div className="space-y-1">
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenRomSettings();
          }}
          className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition hover:bg-[#1e2636]"
        >
          <span className="flex items-center gap-2 font-medium text-slate-200">
            <Cpu className="h-4 w-4 text-sky-400" />
            <span>ROM / FONT 設定</span>
          </span>
          <span
            className={`max-w-[110px] truncate rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              isCustomRom
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'bg-sky-500/20 text-sky-300'
            }`}
          >
            {romLabel}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenSoundSettings();
          }}
          className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-slate-200 transition hover:bg-[#1e2636]"
        >
          <SlidersHorizontal className="h-4 w-4 text-sky-400" />
          <span>サウンド詳細設定 (音量 / YM2151)</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenPhysicalGamepadSettings();
          }}
          className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-slate-200 transition hover:bg-[#1e2636]"
        >
          <Gamepad2 className="h-4 w-4 text-sky-400" />
          <span>物理コントローラー設定</span>
        </button>

        <button
          type="button"
          disabled={!machineReady}
          onClick={() => {
            onClose();
            onOpenHardwareSettings();
          }}
          className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-slate-200 transition hover:bg-[#1e2636] disabled:opacity-45"
        >
          <HardDrive className="h-4 w-4 text-emerald-400" />
          <span>拡張ハード設定 (AM7J / RAM)</span>
        </button>
      </div>

      <div className="my-1.5 h-px bg-slate-800/90" />

      <div className="space-y-1 px-1 pb-0.5">
        <div className="px-2 py-1 text-[10px] font-semibold tracking-wider text-slate-400">
          画面表示
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleAspectMode}
            className="flex-1 rounded-xl bg-[#0c1018] px-2.5 py-2 text-center font-medium text-slate-200 shadow-[inset_0_1px_2px_rgba(0,0,0,0.65)] transition hover:bg-[#1c2333]"
          >
            画面比: <span className="font-semibold text-sky-300">{aspectMode === 'crt-4-3' ? '4:3' : '1:1'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleColorProfile}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0c1018] px-2.5 py-2 font-medium text-slate-200 shadow-[inset_0_1px_2px_rgba(0,0,0,0.65)] transition hover:bg-[#1c2333]"
          >
            <Sparkles className="h-3.5 w-3.5 text-violet-400" />
            <span>{colorProfile === ColorProfileMode.CrtPhosphor ? 'CRT色' : 'Digital'}</span>
          </button>
        </div>

        {aspectMode === 'pixel-1-1' && (
          <button
            type="button"
            onClick={onToggleIntegerSnap}
            className={`flex w-full items-center justify-between rounded-xl px-3 py-1.5 text-xs font-medium transition ${
              integerSnap
                ? 'bg-[#265f9e]/35 text-sky-200'
                : 'bg-[#0c1018] text-slate-300 hover:bg-[#1c2333]'
            }`}
          >
            <span>整数倍スケーリング</span>
            <span className="font-semibold">{integerSnap ? 'ON' : 'OFF'}</span>
          </button>
        )}

        {fullscreenSupported && onToggleFullscreen && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onToggleFullscreen();
            }}
            className="flex w-full items-center justify-between rounded-xl bg-[#0c1018] px-3 py-2 text-xs font-medium text-slate-200 shadow-[inset_0_1px_2px_rgba(0,0,0,0.65)] transition hover:bg-[#1c2333]"
          >
            <span className="flex items-center gap-1.5">
              {isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5 text-sky-400" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5 text-sky-400" />
              )}
              <span>{isFullscreen ? 'フルスクリーン終了' : 'フルスクリーン'}</span>
            </span>
            <span className="font-mono text-[10px] text-slate-400">Ctrl+Enter</span>
          </button>
        )}
      </div>
    </div>
  );
}
