import { Gamepad2, RotateCcw, X } from 'lucide-react';
import { useState } from 'react';
import {
  DefaultGamepadMapping,
  GamepadButtonDisplayName,
  GamepadPresets,
  cloneGamepadMapping,
  type GamepadBinding,
  type GamepadButtonId,
  type GamepadMapping,
} from '../input/gamepadConfig';
import { SoftwareKeyboard } from './SoftwareKeyboard';

interface GamepadSettingsModalProps {
  open: boolean;
  mapping: GamepadMapping;
  fontRom?: Uint8Array | null;
  fontRevision?: string;
  compactByDefault?: boolean;
  onChangeMapping: (next: GamepadMapping) => void;
  onClose: () => void;
}

export function GamepadSettingsModal({
  open,
  mapping,
  fontRom,
  fontRevision = '',
  compactByDefault = false,
  onChangeMapping,
  onClose,
}: GamepadSettingsModalProps) {
  const [selectedButton, setSelectedButton] = useState<GamepadButtonId>('a');

  if (!open) {
    return null;
  }

  const currentBinding = mapping[selectedButton];

  const handlePickKey = (picked: { vk: number; label: string }) => {
    const next: GamepadMapping = {
      ...cloneGamepadMapping(mapping),
      [selectedButton]: { vk: picked.vk, label: picked.label } satisfies GamepadBinding,
    };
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
    return (
      <button
        key={id}
        type="button"
        onClick={() => setSelectedButton(id)}
        className={`flex flex-col items-center justify-center border transition ${shapeClass} ${
          selected
            ? 'border-sky-300 bg-sky-500/30 text-white ring-2 ring-sky-400/80'
            : 'border-slate-600/80 bg-slate-800/90 text-slate-200 hover:border-slate-500'
        } ${extraClass}`}
      >
        <span className="text-[9px] font-semibold opacity-75 leading-none">{shortName}</span>
        <span className="mt-0.5 max-w-full truncate px-0.5 font-mono text-[10px] font-bold leading-none">
          {binding.label}
        </span>
      </button>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2 backdrop-blur-xs sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[94dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ヘッダ */}
        <div className="flex shrink-0 items-center justify-between border-b border-slate-800 px-3.5 py-2.5 sm:px-4">
          <div className="flex items-center gap-2">
            <Gamepad2 className="h-4 w-4 text-sky-400" />
            <h2 className="text-sm font-semibold sm:text-base">
              パッド設定（キー割り当て）
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onChangeMapping(cloneGamepadMapping(DefaultGamepadMapping))}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-700"
              title="標準の割り当てに戻す"
            >
              <RotateCcw className="h-3.5 w-3.5 text-sky-400" />
              <span>初期化</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              aria-label="閉じる"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-2.5 text-xs sm:p-4">
          {/* 上部: コントローラー選択ビュー */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-slate-400">選択中:</span>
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
                    className="min-h-[30px] rounded-md border border-slate-700 bg-slate-800/80 px-2 py-1 text-[10px] font-medium text-slate-300 hover:bg-slate-700 hover:text-white"
                  >
                    {preset.name}
                  </button>
                ))}
              </div>
            </div>

            {/* L1 L2 / R1 R2 */}
            <div className="mx-auto mb-2 flex max-w-md items-center justify-between gap-3">
              <div className="flex gap-1.5">
                {renderPreviewButton('l1', 'L1', 'h-10 w-14')}
                {renderPreviewButton('l2', 'L2', 'h-10 w-14')}
              </div>
              <div className="flex gap-1.5">
                {renderPreviewButton('r1', 'R1', 'h-10 w-14')}
                {renderPreviewButton('r2', 'R2', 'h-10 w-14')}
              </div>
            </div>

            {/* 十字キー / 補助 / A・B・X・Y */}
            <div className="mx-auto flex max-w-md items-center justify-between gap-2">
              <div className="grid h-28 w-28 shrink-0 grid-cols-3 grid-rows-3 gap-1">
                <div />
                {renderPreviewButton('up', '↑', 'h-full w-full')}
                <div />
                {renderPreviewButton('left', '←', 'h-full w-full')}
                <div className="flex items-center justify-center rounded-md bg-slate-800/40">
                  <div className="h-2.5 w-2.5 rounded-full bg-slate-600" />
                </div>
                {renderPreviewButton('right', '→', 'h-full w-full')}
                <div />
                {renderPreviewButton('down', '↓', 'h-full w-full')}
                <div />
              </div>

              <div className="flex flex-col gap-1.5">
                {renderPreviewButton('u1', '補助1', 'h-9 min-w-[60px] px-2', 'rounded-full')}
                {renderPreviewButton('u2', '補助2', 'h-9 min-w-[60px] px-2', 'rounded-full')}
                {renderPreviewButton('u3', '補助3', 'h-9 min-w-[60px] px-2', 'rounded-full')}
              </div>

              <div className="grid h-28 w-28 shrink-0 grid-cols-2 grid-rows-2 gap-1.5">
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

          {/* 下部: 仮想キーボード (SoftwareKeyboard を割り当てピッカーとして再利用) */}
          <div className="overflow-hidden rounded-xl border border-slate-800">
            <div className="border-b border-slate-800 bg-[#141821] px-3 py-1.5 text-[11px] font-medium text-slate-300">
              下の仮想キーボードから{' '}
              <span className="font-semibold text-sky-300">
                {GamepadButtonDisplayName[selectedButton]}
              </span>{' '}
              に割り当てるキーを入力してください
            </div>
            <SoftwareKeyboard
              fontRom={fontRom}
              fontRevision={fontRevision}
              compactByDefault={compactByDefault}
              highlightedVk={currentBinding.vk}
              onPickKey={handlePickKey}
            />
          </div>
        </div>

        <div className="flex shrink-0 justify-end border-t border-slate-800 bg-slate-900/95 px-4 py-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-lg bg-sky-600 px-5 py-2 text-xs font-semibold text-white hover:bg-sky-500 sm:min-h-[36px]"
          >
            完了
          </button>
        </div>
      </div>
    </div>
  );
}
