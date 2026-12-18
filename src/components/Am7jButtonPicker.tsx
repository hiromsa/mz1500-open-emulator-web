import type { Am7jSignalId } from '../input/gamepadConfig';

interface Am7jButtonPickerProps {
  highlightedSignal?: Am7jSignalId;
  onPick: (picked: { signal: Am7jSignalId; label: string }) => void;
}

export function Am7jButtonPicker({ highlightedSignal, onPick }: Am7jButtonPickerProps) {
  const dirBtnClass = (signal: Am7jSignalId) =>
    `flex h-11 w-11 items-center justify-center rounded-lg text-xs font-bold transition active:translate-y-[1px] sm:h-12 sm:w-12 ${
      highlightedSignal === signal
        ? 'bg-[#265f9e] text-white ring-2 ring-sky-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
        : 'bg-gradient-to-b from-[#2b3242] to-[#1d222e] text-slate-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_2px_4px_rgba(0,0,0,0.5)] hover:from-[#343c4f]'
    }`;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-2 py-1">
      <div className="flex items-center justify-between px-1 text-[11px] text-slate-400">
        <span className="font-medium text-emerald-300">
          AM7J (ATARI 規格 9pin ジョイスティック信号)
        </span>
        <span>タップして選択中のパッドボタンへ割り当て</span>
      </div>

      <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#0d1119] p-3 shadow-[inset_0_2px_8px_rgba(0,0,0,0.75)] sm:gap-4 sm:p-4">
        {/* 左: ATARI 8方向スティック・ゲート風コントロール */}
        <div className="relative grid grid-cols-3 grid-rows-3 gap-1 rounded-2xl bg-[#161c28] p-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_4px_10px_rgba(0,0,0,0.5)]">
          <div />
          <button
            type="button"
            onClick={() => onPick({ signal: 'up', label: '↑' })}
            className={dirBtnClass('up')}
            title="AM7J 上 (↑)"
          >
            <span>↑</span>
          </button>
          <div />

          <button
            type="button"
            onClick={() => onPick({ signal: 'left', label: '←' })}
            className={dirBtnClass('left')}
            title="AM7J 左 (←)"
          >
            <span>←</span>
          </button>
          {/* レバー軸イメージ (選択不可の視覚パーツ) */}
          <div className="flex items-center justify-center">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-b from-[#3b4254] to-[#1e232e] shadow-[0_3px_6px_rgba(0,0,0,0.75),inset_0_1px_1px_rgba(255,255,255,0.2)]">
              <div className="h-3.5 w-3.5 rounded-full bg-rose-500/80 shadow-[inset_0_1px_2px_rgba(255,255,255,0.35)]" />
            </div>
          </div>
          <button
            type="button"
            onClick={() => onPick({ signal: 'right', label: '→' })}
            className={dirBtnClass('right')}
            title="AM7J 右 (→)"
          >
            <span>→</span>
          </button>

          <div />
          <button
            type="button"
            onClick={() => onPick({ signal: 'down', label: '↓' })}
            className={dirBtnClass('down')}
            title="AM7J 下 (↓)"
          >
            <span>↓</span>
          </button>
          <div />
        </div>

        {/* 中央: コマンド入力スイッチ (SELECT / RUN) */}
        <div className="flex flex-col items-center gap-2.5">
          <button
            type="button"
            onClick={() => onPick({ signal: 'select', label: 'SEL' })}
            className={`min-h-[42px] min-w-[82px] rounded-md px-3 py-1.5 text-center transition active:translate-y-[1px] sm:min-w-[96px] ${
              highlightedSignal === 'select'
                ? 'bg-[#265f9e] text-white ring-2 ring-sky-400'
                : 'bg-gradient-to-b from-[#3a414f] to-[#262b36] text-slate-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_3px_0_#13171f] hover:from-[#454d5e]'
            }`}
          >
            <div className="font-mono text-xs font-bold leading-tight">SELECT</div>
            <div className="text-[9px] text-slate-400">特殊入力 (L+R+↓)</div>
          </button>

          <button
            type="button"
            onClick={() => onPick({ signal: 'run', label: 'RUN' })}
            className={`min-h-[42px] min-w-[82px] rounded-md px-3 py-1.5 text-center transition active:translate-y-[1px] sm:min-w-[96px] ${
              highlightedSignal === 'run'
                ? 'bg-[#265f9e] text-white ring-2 ring-sky-400'
                : 'bg-gradient-to-b from-[#3a414f] to-[#262b36] text-amber-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_3px_0_#13171f] hover:from-[#454d5e]'
            }`}
          >
            <div className="font-mono text-xs font-bold leading-tight">RUN</div>
            <div className="text-[9px] text-slate-400">特殊入力 (L+R)</div>
          </button>
        </div>

        {/* 右: ATARI トリガー大ボタン (TRG-A / TRG-B) */}
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={() => onPick({ signal: 'triggerA', label: 'TRG-A' })}
            className={`flex h-16 w-20 flex-col items-center justify-center rounded-xl transition active:translate-y-[1px] sm:h-20 sm:w-22 ${
              highlightedSignal === 'triggerA'
                ? 'bg-[#8c3648] text-white ring-2 ring-sky-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
                : 'bg-gradient-to-b from-[#6e343e] to-[#4a2229] text-rose-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_4px_0_#2b1217] hover:from-[#7d3b46]'
            }`}
          >
            <span className="h-5 w-5 rounded-full bg-rose-400/90 shadow-[inset_0_1px_2px_rgba(255,255,255,0.5),0_2px_4px_rgba(0,0,0,0.5)]" />
            <span className="mt-1.5 font-mono text-xs font-bold leading-none">TRG-A</span>
          </button>

          <button
            type="button"
            onClick={() => onPick({ signal: 'triggerB', label: 'TRG-B' })}
            className={`flex h-16 w-20 flex-col items-center justify-center rounded-xl transition active:translate-y-[1px] sm:h-20 sm:w-22 ${
              highlightedSignal === 'triggerB'
                ? 'bg-[#8b662e] text-white ring-2 ring-sky-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
                : 'bg-gradient-to-b from-[#6e5630] to-[#4b3a1f] text-amber-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_4px_0_#2a2010] hover:from-[#7e6338]'
            }`}
          >
            <span className="h-5 w-5 rounded-full bg-amber-400/90 shadow-[inset_0_1px_2px_rgba(255,255,255,0.5),0_2px_4px_rgba(0,0,0,0.5)]" />
            <span className="mt-1.5 font-mono text-xs font-bold leading-none">TRG-B</span>
          </button>
        </div>
      </div>
    </div>
  );
}
