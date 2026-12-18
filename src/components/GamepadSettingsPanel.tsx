import { Gamepad2, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import {
  Am7jSignalOptions,
  DefaultGamepadMapping,
  GamepadButtonDisplayName,
  GamepadPresets,
  am7jSignalToShortLabel,
  cloneGamepadMapping,
  type Am7jSignalId,
  type GamepadButtonId,
  type GamepadMapping,
} from '../input/gamepadConfig';

export type GamepadSettingsTab = 'keyboard' | 'am7j';

interface GamepadSettingsPanelProps {
  mapping: GamepadMapping;
  selectedButton: GamepadButtonId;
  activeTab: GamepadSettingsTab;
  am7jEnabled: boolean;
  am7jTouchPad: boolean;
  onChangeTab: (tab: GamepadSettingsTab) => void;
  onToggleAm7jEnabled: () => void;
  onToggleAm7jTouchPad: () => void;
  onOpenHardwareSettings?: () => void;
  onSelectButton: (id: GamepadButtonId) => void;
  onChangeMapping: (next: GamepadMapping) => void;
  onClose: () => void;
}

const CompactPresetNames: Record<string, string> = {
  standard: '標準',
  numpad: '8246',
  wasd: 'WASD',
};

export function GamepadSettingsPanel({
  mapping,
  selectedButton,
  activeTab,
  am7jEnabled,
  am7jTouchPad,
  onChangeTab,
  onToggleAm7jEnabled,
  onToggleAm7jTouchPad,
  onOpenHardwareSettings,
  onSelectButton,
  onChangeMapping,
  onClose,
}: GamepadSettingsPanelProps) {
  const currentBinding = mapping[selectedButton];
  const currentAm7j = currentBinding.am7j ?? 'none';

  const handleAssignAm7jSignal = (signal: Am7jSignalId) => {
    const next = cloneGamepadMapping(mapping);
    next[selectedButton] = { ...next[selectedButton], am7j: signal };
    onChangeMapping(next);
  };

  const renderPreviewButton = (
    id: GamepadButtonId,
    shortName: string,
    extraClass = '',
    shapeClass = 'rounded-lg',
  ) => {
    const selected = selectedButton === id;
    const binding = mapping[id];
    const displayValue =
      activeTab === 'am7j' ? am7jSignalToShortLabel(binding.am7j) : binding.label;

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
        <span className="mt-0.5 max-w-full truncate px-0.5 font-mono text-[10px] font-bold leading-none">
          {displayValue}
        </span>
      </button>
    );
  };

  return (
    <div className="flex h-full w-full flex-col overflow-y-auto bg-[#0b0f17] p-1.5 text-xs sm:p-3">
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-start gap-1.5 sm:justify-center sm:gap-2">
        {/* ヘッダバー */}
        <div className="flex items-center justify-between gap-1.5 rounded-xl bg-[#131720] px-2 py-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_2px_6px_rgba(0,0,0,0.4)] sm:px-3 sm:py-1.5">
          <div className="flex min-w-0 items-center gap-1.5">
            <Gamepad2 className="h-4 w-4 shrink-0 text-sky-400" />
            <div className="flex shrink-0 items-center rounded-full bg-[#0b0e14] p-0.5 shadow-[inset_0_1px_3px_rgba(0,0,0,0.75)]">
              <button
                type="button"
                onClick={() => onChangeTab('keyboard')}
                className={`min-h-[26px] rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                  activeTab === 'keyboard'
                    ? 'bg-[#265f9e] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                キー割当
              </button>
              <button
                type="button"
                onClick={() => onChangeTab('am7j')}
                className={`min-h-[26px] rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                  activeTab === 'am7j'
                    ? 'bg-emerald-600/80 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                AM7J
              </button>
            </div>
            <button
              type="button"
              onClick={onToggleAm7jEnabled}
              className={`min-h-[26px] shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold transition ${
                am7jEnabled
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-[#1d2330] text-slate-400'
              }`}
              title="AM7J ジョイスティックアダプタ ON/OFF"
            >
              AM7J:{am7jEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {onOpenHardwareSettings && (
              <button
                type="button"
                onClick={onOpenHardwareSettings}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1d2330] text-slate-300 hover:bg-[#262e3f] hover:text-white"
                title="物理ゲームパッド詳細・1P/2P 設定"
                aria-label="物理ゲームパッド詳細設定"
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
          {activeTab === 'keyboard' ? (
            <div className="mb-1.5 flex items-center justify-between gap-1.5 sm:mb-2">
              <div className="flex min-w-0 items-center gap-1 text-xs">
                <span className="truncate rounded-md bg-[#265f9e]/45 px-2 py-0.5 font-semibold text-sky-200">
                  {GamepadButtonDisplayName[selectedButton]}
                </span>
                <span className="text-slate-500">→</span>
                <span className="rounded-md bg-[#0b0e14] px-2 py-0.5 font-mono font-bold text-amber-300 shadow-[inset_0_1px_2px_rgba(0,0,0,0.7)]">
                  {currentBinding.label}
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
          ) : (
            <div className="mb-1.5 flex items-center justify-between gap-1 sm:mb-2">
              <div className="flex flex-1 items-center gap-1 overflow-x-auto rounded-full bg-[#0b0e14] p-0.5 shadow-[inset_0_1px_3px_rgba(0,0,0,0.75)]">
                {Am7jSignalOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleAssignAm7jSignal(opt.id)}
                    className={`min-h-[26px] shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold transition ${
                      currentAm7j === opt.id
                        ? 'bg-emerald-600/85 text-white'
                        : 'text-slate-300 hover:bg-[#1e2533] hover:text-white'
                    }`}
                    title={`${GamepadButtonDisplayName[selectedButton]} に ${opt.label} を割り当て`}
                  >
                    {opt.shortLabel}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={onToggleAm7jTouchPad}
                className={`min-h-[26px] shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold transition ${
                  am7jTouchPad
                    ? 'bg-sky-500/25 text-sky-200'
                    : 'bg-[#1d2330] text-slate-400'
                }`}
                title="仮想タッチパッド操作も AM7J 1P へ送信"
              >
                タッチ:{am7jTouchPad ? '送信' : 'OFF'}
              </button>
            </div>
          )}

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
