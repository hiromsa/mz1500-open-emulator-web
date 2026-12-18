import { Gamepad2 } from 'lucide-react';
import type { LayoutMode } from '../input/keyboardLayouts';

export type UnifiedInputMode = LayoutMode | 'gamepad';

interface InputModeSwitcherProps {
  activeMode: UnifiedInputMode;
  onSelectKeyboardLayout: (mode: LayoutMode) => void;
  onSelectGamepad?: () => void;
  transparentBackdrop?: boolean;
}

function LayoutModeIcon({ mode }: { mode: LayoutMode }) {
  if (mode === 'flick') {
    return (
      <svg viewBox="0 0 18 18" className="h-4 w-4 shrink-0" fill="currentColor" aria-hidden="true">
        <rect x="2" y="2" width="3.5" height="3.5" rx="0.8" opacity="0.7" />
        <rect x="7.25" y="2" width="3.5" height="3.5" rx="0.8" opacity="0.9" />
        <rect x="12.5" y="2" width="3.5" height="3.5" rx="0.8" opacity="0.7" />
        <rect x="2" y="7.25" width="3.5" height="3.5" rx="0.8" opacity="0.9" />
        <rect x="7.25" y="7.25" width="3.5" height="3.5" rx="0.8" />
        <rect x="12.5" y="7.25" width="3.5" height="3.5" rx="0.8" opacity="0.9" />
        <rect x="2" y="12.5" width="3.5" height="3.5" rx="0.8" opacity="0.7" />
        <rect x="7.25" y="12.5" width="3.5" height="3.5" rx="0.8" opacity="0.9" />
        <rect x="12.5" y="12.5" width="3.5" height="3.5" rx="0.8" opacity="0.7" />
      </svg>
    );
  }
  if (mode === 'mobile') {
    return (
      <svg
        viewBox="0 0 18 18"
        className="h-4 w-4 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        aria-hidden="true"
      >
        <rect x="2" y="3" width="14" height="12" rx="2" />
        <path
          d="M4.5 6.5h2M8 6.5h2M11.5 6.5h2M4.5 9.25h2M8 9.25h2M11.5 9.25h2M5.5 12h7"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 18 18"
      className="h-4 w-4 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      aria-hidden="true"
    >
      <rect x="1.5" y="3.5" width="15" height="11" rx="1.5" />
      <path d="M3.5 5.8h4.5M10 5.8h2" strokeLinecap="round" />
      <path d="M3.5 8.5h7M3.5 10.7h7M4.5 12.6h5" strokeLinecap="round" />
      <path d="M13 8.8v3M11.6 10.3h2.8" strokeLinecap="round" />
    </svg>
  );
}

const KeyboardModes: ReadonlyArray<{ id: LayoutMode; label: string }> = [
  { id: 'flick', label: 'フリック' },
  { id: 'mobile', label: 'コンパクト' },
  { id: 'full', label: '実機配列' },
];

export function InputModeSwitcher({
  activeMode,
  onSelectKeyboardLayout,
  onSelectGamepad,
  transparentBackdrop = false,
}: InputModeSwitcherProps) {
  return (
    <div
      role="tablist"
      aria-label="入力方式切替"
      className={`pointer-events-auto inline-flex items-center gap-0.5 rounded-full p-0.5 ${
        transparentBackdrop
          ? 'bg-slate-950/70 shadow-[inset_0_1px_3px_rgba(0,0,0,0.65)] backdrop-blur'
          : 'bg-[#0b0e14] shadow-[inset_0_1px_3px_rgba(0,0,0,0.75)]'
      }`}
    >
      {KeyboardModes.map((mode) => {
        const selected = activeMode === mode.id;
        return (
          <button
            key={mode.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onSelectKeyboardLayout(mode.id)}
            title={mode.label}
            aria-label={mode.label}
            className={`inline-flex min-h-[34px] min-w-[32px] items-center justify-center gap-1.5 rounded-full px-1.5 py-1 text-xs font-medium transition sm:min-h-[28px] sm:px-2 md:px-2.5 md:text-[11px] ${
              selected
                ? 'bg-[#265f9e] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_1px_3px_rgba(0,0,0,0.45)]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <LayoutModeIcon mode={mode.id} />
            <span className="hidden md:inline">{mode.label}</span>
          </button>
        );
      })}

      {onSelectGamepad && (
        <>
          <span className="mx-0.5 h-3.5 w-px bg-white/10" aria-hidden="true" />
          <button
            type="button"
            role="tab"
            aria-selected={activeMode === 'gamepad'}
            onClick={onSelectGamepad}
            title="ゲームパッド"
            aria-label="ゲームパッド"
            className={`inline-flex min-h-[34px] min-w-[32px] items-center justify-center gap-1.5 rounded-full px-1.5 py-1 text-xs font-medium transition sm:min-h-[28px] sm:px-2 md:px-2.5 md:text-[11px] ${
              activeMode === 'gamepad'
                ? 'bg-[#265f9e] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_1px_3px_rgba(0,0,0,0.45)]'
                : 'text-slate-400 hover:text-sky-300'
            }`}
          >
            <Gamepad2 className="h-4 w-4 shrink-0" />
            <span className="hidden md:inline">パッド</span>
          </button>
        </>
      )}
    </div>
  );
}
