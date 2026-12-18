import { Gamepad2, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import {
  DefaultGamepadMapping,
  GamepadButtonDisplayName,
  GamepadPresets,
  cloneGamepadMapping,
  type GamepadButtonId,
  type GamepadMapping,
} from '../input/gamepadConfig';

interface GamepadSettingsPanelProps {
  mapping: GamepadMapping;
  selectedButton: GamepadButtonId;
  am7jEnabled: boolean;
  onToggleAm7jEnabled: () => void;
  onOpenPhysicalGamepadSettings?: () => void;
  onSelectButton: (id: GamepadButtonId) => void;
  onChangeMapping: (next: GamepadMapping) => void;
  onClose: () => void;
}

const CompactPresetNames: Record<string, string> = {
  standard: '標準',
  numpad: '8246',
  wasd: 'WASD',
  am7j: 'AM7J',
};

export function GamepadSettingsPanel({
  mapping,
  selectedButton,
  am7jEnabled,
  onToggleAm7jEnabled,
  onOpenPhysicalGamepadSettings,
  onSelectButton,
  onChangeMapping,
  onClose,
}: GamepadSettingsPanelProps) {
  const currentBinding = mapping[selectedButton];

  const renderPreviewButton = (
    id: GamepadButtonId,
    shortName: string,
    extraClass = '',
    shapeClass = 'rounded-lg',
  ) => {
    const selected = selectedButton === id;
    const binding = mapping[id];
    const isAm7j = binding.kind === 'am7j';

    return (
      <button
        key={id}
        type="button"
        onClick={() => onSelectButton(id)}
        className={`flex flex-col items-center justify-center transition ${shapeClass} ${
          selected
            ? 'bg-[#265f9e] text-white ring-2 ring-sky-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
            : 'bg-[#1c222e] text-slate-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_2px_4px_rgba(0,0,0,0.45)] hover:bg-[#242b3a]'
        } ${extraClass}`}
      >
        <span className="text-[9px] font-semibold leading-none opacity-65">{shortName}</span>
        <span
          className={`mt-0.5 max-w-full truncate px-0.5 font-mono text-[10px] font-bold leading-none ${
            isAm7j && !selected ? 'text-emerald-300' : ''
          }`}
        >
          {binding.label}
        </span>
      </button>
    );
  };

  return (
    <div className="flex h-full w-full flex-col overflow-y-auto bg-[#0b0f17] p-1.5 text-xs sm:p-3">
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-start gap-1.5 sm:justify-center sm:gap-2">
        {/* ヘッダバー */}
        <div className="flex items-center justify-between gap-1.5 rounded-xl bg-[#131720] px-2.5 py-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_2px_6px_rgba(0,0,0,0.4)] sm:px-3 sm:py-1.5">
          <div className="flex min-w-0 items-center gap-1.5">
            <Gamepad2 className="h-4 w-4 shrink-0 text-sky-400" />
            <span className="truncate font-semibold text-slate-100">パッド設定</span>
            <span className="hidden text-[11px] text-slate-400 sm:inline">
              · 下のキー / AM7J をタップして即反映
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={onToggleAm7jEnabled}
              className={`min-h-[28px] shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold transition ${
                am7jEnabled
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-[#1d2330] text-slate-400'
              }`}
              title="AM7J ジョイスティックアダプタの有効/無効"
            >
              AM7J:{am7jEnabled ? 'ON' : 'OFF'}
            </button>
            {onOpenPhysicalGamepadSettings && (
              <button
                type="button"
                onClick={onOpenPhysicalGamepadSettings}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1d2330] text-slate-300 hover:bg-[#262e3f] hover:text-white"
                title="物理コントローラー設定を開く"
                aria-label="物理コントローラー設定"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onChangeMapping(cloneGamepadMapping(DefaultGamepadMapping))}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-[#1d2330] px-2 py-1 text-[11px] font-medium text-slate-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] hover:bg-[#262e3f]"
              title="標準の割り当てに戻す"
            >
              <RotateCcw className="h-3.5 w-3.5 text-sky-400" />
              <span className="hidden sm:inline">初期化</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-[#1d2330] hover:text-slate-100"
              title="設定を閉じる"
              aria-label="パッド設定を閉じる"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* コントローラー本体 */}
        <div className="rounded-2xl bg-[#131720] p-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_4px_12px_rgba(0,0,0,0.45)] sm:p-3">
          <div className="mb-1.5 flex items-center justify-between gap-1.5 sm:mb-2">
            <div className="flex min-w-0 items-center gap-1 text-xs">
              <span className="truncate rounded-md bg-[#265f9e]/45 px-2 py-0.5 font-semibold text-sky-200">
                {GamepadButtonDisplayName[selectedButton]}
              </span>
              <span className="text-slate-500">→</span>
              <span
                className={`rounded-md bg-[#0b0e14] px-2 py-0.5 font-mono font-bold shadow-[inset_0_1px_2px_rgba(0,0,0,0.7)] ${
                  currentBinding.kind === 'am7j' ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                {currentBinding.kind === 'am7j' ? `AM7J:${currentBinding.label}` : currentBinding.label}
              </span>
            </div>

            <div className="flex shrink-0 gap-1 rounded-full bg-[#0b0e14] p-0.5 shadow-[inset_0_1px_3px_rgba(0,0,0,0.75)]">
              {GamepadPresets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onChangeMapping(cloneGamepadMapping(preset.mapping))}
                  className="min-h-[26px] rounded-full px-2 py-0.5 text-[10px] font-medium text-slate-300 transition hover:bg-[#1e2533] hover:text-white"
                  title={preset.name}
                >
                  <span className="sm:hidden">{CompactPresetNames[preset.id] ?? preset.name}</span>
                  <span className="hidden sm:inline">{preset.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* L1 L2 L3 / R3 R2 R1 */}
          <div className="mx-auto mb-1.5 flex max-w-md items-center justify-between gap-2.5 sm:mb-2">
            <div className="grid flex-1 grid-cols-3 gap-1">
              {renderPreviewButton('l1', 'L1', 'h-8 w-full sm:h-9', 'rounded-xl')}
              {renderPreviewButton('l2', 'L2', 'h-8 w-full sm:h-9', 'rounded-xl')}
              {renderPreviewButton('l3', 'L3', 'h-8 w-full sm:h-9', 'rounded-xl')}
            </div>
            <div className="grid flex-1 grid-cols-3 gap-1">
              {renderPreviewButton('r3', 'R3', 'h-8 w-full sm:h-9', 'rounded-xl')}
              {renderPreviewButton('r2', 'R2', 'h-8 w-full sm:h-9', 'rounded-xl')}
              {renderPreviewButton('r1', 'R1', 'h-8 w-full sm:h-9', 'rounded-xl')}
            </div>
          </div>

          {/* 十字キー / 補助 / A・B・X・Y */}
          <div className="mx-auto flex max-w-md items-center justify-between gap-2">
            <div className="grid h-[88px] w-[88px] shrink-0 grid-cols-3 grid-rows-3 gap-1 rounded-full bg-[#0b0e14] p-1.5 shadow-[inset_0_2px_6px_rgba(0,0,0,0.8)] sm:h-28 sm:w-28">
              <div />
              {renderPreviewButton('up', '↑', 'h-full w-full')}
              <div />
              {renderPreviewButton('left', '←', 'h-full w-full')}
              <div className="flex items-center justify-center">
                <div className="h-2.5 w-2.5 rounded-full bg-[#1a202c]" />
              </div>
              {renderPreviewButton('right', '→', 'h-full w-full')}
              <div />
              {renderPreviewButton('down', '↓', 'h-full w-full')}
              <div />
            </div>

            <div className="flex flex-col gap-1">
              {renderPreviewButton('u1', '補助1', 'h-7 min-w-[58px] px-2 sm:h-8', 'rounded-full')}
              {renderPreviewButton('u2', '補助2', 'h-7 min-w-[58px] px-2 sm:h-8', 'rounded-full')}
              {renderPreviewButton('u3', '補助3', 'h-7 min-w-[58px] px-2 sm:h-8', 'rounded-full')}
            </div>

            <div className="grid h-[88px] w-[88px] shrink-0 grid-cols-2 grid-rows-2 gap-1.5 rounded-[22px] bg-[#0b0e14] p-1.5 shadow-[inset_0_2px_6px_rgba(0,0,0,0.8)] sm:h-28 sm:w-28">
              {renderPreviewButton(
                'a',
                'A',
                `h-full w-full ${selectedButton === 'a' ? '' : '!bg-[#5a424a] text-rose-100'}`,
                'rounded-full',
              )}
              {renderPreviewButton(
                'b',
                'B',
                `h-full w-full ${selectedButton === 'b' ? '' : '!bg-[#5a4e39] text-amber-100'}`,
                'rounded-full',
              )}
              {renderPreviewButton(
                'x',
                'X',
                `h-full w-full ${selectedButton === 'x' ? '' : '!bg-[#3a4d5f] text-sky-100'}`,
                'rounded-full',
              )}
              {renderPreviewButton(
                'y',
                'Y',
                `h-full w-full ${selectedButton === 'y' ? '' : '!bg-[#385249] text-emerald-100'}`,
                'rounded-full',
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
