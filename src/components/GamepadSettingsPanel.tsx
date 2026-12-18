import { Gamepad2, RotateCcw, X } from 'lucide-react';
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
  onSelectButton: (id: GamepadButtonId) => void;
  onChangeMapping: (next: GamepadMapping) => void;
  onClose: () => void;
}

export function GamepadSettingsPanel({
  mapping,
  selectedButton,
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
    return (
      <button
        key={id}
        type="button"
        onClick={() => onSelectButton(id)}
        className={`flex flex-col items-center justify-center border transition ${shapeClass} ${
          selected
            ? 'border-sky-300 bg-sky-500/30 text-white ring-2 ring-sky-400/80'
            : 'border-slate-600/80 bg-slate-800/90 text-slate-200 hover:border-slate-500'
        } ${extraClass}`}
      >
        <span className="text-[9px] font-semibold leading-none opacity-75">{shortName}</span>
        <span className="mt-0.5 max-w-full truncate px-0.5 font-mono text-[10px] font-bold leading-none">
          {binding.label}
        </span>
      </button>
    );
  };

  return (
    <div className="flex h-full w-full flex-col overflow-y-auto bg-[#0b0f17] p-2 text-xs sm:p-3">
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-2">
        {/* ヘッダバー */}
        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-1.5">
          <div className="flex min-w-0 items-center gap-1.5">
            <Gamepad2 className="h-4 w-4 shrink-0 text-sky-400" />
            <span className="truncate font-semibold text-slate-100">パッド設定</span>
            <span className="hidden text-[11px] text-slate-400 sm:inline">
              · ボタン選択 → 下のキーボードで即反映
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => onChangeMapping(cloneGamepadMapping(DefaultGamepadMapping))}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-700"
              title="標準の割り当てに戻す"
            >
              <RotateCcw className="h-3.5 w-3.5 text-sky-400" />
              <span>初期化</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              title="設定を閉じる"
              aria-label="パッド設定を閉じる"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* コントローラー本体 */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-2.5 sm:p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 text-xs">
              <span className="rounded bg-sky-500/20 px-2 py-0.5 font-semibold text-sky-200 ring-1 ring-sky-500/40">
                {GamepadButtonDisplayName[selectedButton]}
              </span>
              <span className="text-slate-400">→</span>
              <span className="rounded bg-slate-800 px-2 py-0.5 font-mono font-bold text-amber-300">
                {currentBinding.label}
              </span>
            </div>

            <div className="flex flex-wrap gap-1">
              {GamepadPresets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onChangeMapping(cloneGamepadMapping(preset.mapping))}
                  className="min-h-[28px] rounded-md border border-slate-700 bg-slate-800/80 px-2 py-0.5 text-[10px] font-medium text-slate-300 hover:bg-slate-700 hover:text-white"
                >
                  {preset.name}
                </button>
              ))}
            </div>
          </div>

          {/* L1 L2 / R1 R2 */}
          <div className="mx-auto mb-2 flex max-w-md items-center justify-between gap-3">
            <div className="flex gap-1.5">
              {renderPreviewButton('l1', 'L1', 'h-9 w-13 sm:h-10 sm:w-14')}
              {renderPreviewButton('l2', 'L2', 'h-9 w-13 sm:h-10 sm:w-14')}
            </div>
            <div className="flex gap-1.5">
              {renderPreviewButton('r1', 'R1', 'h-9 w-13 sm:h-10 sm:w-14')}
              {renderPreviewButton('r2', 'R2', 'h-9 w-13 sm:h-10 sm:w-14')}
            </div>
          </div>

          {/* 十字キー / 補助 / A・B・X・Y */}
          <div className="mx-auto flex max-w-md items-center justify-between gap-2">
            <div className="grid h-24 w-24 shrink-0 grid-cols-3 grid-rows-3 gap-1 sm:h-28 sm:w-28">
              <div />
              {renderPreviewButton('up', '↑', 'h-full w-full')}
              <div />
              {renderPreviewButton('left', '←', 'h-full w-full')}
              <div className="flex items-center justify-center rounded-md bg-slate-800/40">
                <div className="h-2 w-2 rounded-full bg-slate-600" />
              </div>
              {renderPreviewButton('right', '→', 'h-full w-full')}
              <div />
              {renderPreviewButton('down', '↓', 'h-full w-full')}
              <div />
            </div>

            <div className="flex flex-col gap-1">
              {renderPreviewButton('u1', '補助1', 'h-8 min-w-[58px] px-2', 'rounded-full')}
              {renderPreviewButton('u2', '補助2', 'h-8 min-w-[58px] px-2', 'rounded-full')}
              {renderPreviewButton('u3', '補助3', 'h-8 min-w-[58px] px-2', 'rounded-full')}
            </div>

            <div className="grid h-24 w-24 shrink-0 grid-cols-2 grid-rows-2 gap-1.5 sm:h-28 sm:w-28">
              {renderPreviewButton(
                'a',
                'A',
                `h-full w-full ${selectedButton === 'a' ? '' : 'bg-[#5c434a]/90 border-rose-300/30 text-rose-100'}`,
                'rounded-full',
              )}
              {renderPreviewButton(
                'b',
                'B',
                `h-full w-full ${selectedButton === 'b' ? '' : 'bg-[#5c513c]/90 border-amber-300/30 text-amber-100'}`,
                'rounded-full',
              )}
              {renderPreviewButton(
                'x',
                'X',
                `h-full w-full ${selectedButton === 'x' ? '' : 'bg-[#3c4f61]/90 border-sky-300/30 text-sky-100'}`,
                'rounded-full',
              )}
              {renderPreviewButton(
                'y',
                'Y',
                `h-full w-full ${selectedButton === 'y' ? '' : 'bg-[#3a554c]/90 border-emerald-300/30 text-emerald-100'}`,
                'rounded-full',
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
