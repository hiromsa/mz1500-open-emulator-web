import {
  Download,
  FolderOpen,
  RotateCcw,
  Trash2,
  Zap,
} from 'lucide-react';
import { useRef } from 'react';
import type { MediaStatusSnapshot } from '../../emulator/mediaUtils';

interface CassetteTapePanelProps {
  cmt: MediaStatusSnapshot['cmt'];
  tapeTurbo: boolean;
  tapeVolume: number;
  onInsertTapeFile: (file: File) => void;
  onEjectTape: () => void;
  onRewindTape: () => void;
  onToggleTapeTurbo: (enabled: boolean) => void;
  onChangeTapeVolume: (volume: number) => void;
  onDownloadRecordedMzt: () => void;
  onClearRecordedMzt: () => void;
  onTypeBootCommand: (command: 'C' | 'L_CR') => void;
}

export function CassetteTapePanel({
  cmt,
  tapeTurbo,
  tapeVolume,
  onInsertTapeFile,
  onEjectTape,
  onRewindTape,
  onToggleTapeTurbo,
  onChangeTapeVolume,
  onDownloadRecordedMzt,
  onClearRecordedMzt,
  onTypeBootCommand,
}: CassetteTapePanelProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const cmtPercent =
    cmt.length > 0 ? Math.min(100, Math.round((cmt.position / cmt.length) * 100)) : 0;

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-slate-800 bg-slate-800/35 p-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] text-slate-400">再生カセット (.mzt / .mzf / .m12)</p>
            <p className="mt-0.5 truncate font-semibold text-slate-100">
              {cmt.inserted ? cmt.fileName || 'MZT テープセット済み' : 'テープ未セット'}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              モーター: {cmt.isRemote ? '回転中 (REMOTE ON)' : '停止'} · 状態:{' '}
              {cmt.isPlaying ? '再生中' : '待機 / 終端'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-lg bg-sky-600 px-3 py-2 font-medium text-white hover:bg-sky-500 sm:min-h-[36px]"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              <span>セット</span>
            </button>
            {cmt.inserted && (
              <>
                <button
                  type="button"
                  onClick={onRewindTape}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 font-medium text-slate-200 hover:bg-slate-700 sm:min-h-[36px]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>巻戻し</span>
                </button>
                <button
                  type="button"
                  onClick={onEjectTape}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 font-medium text-rose-200 hover:bg-rose-500/25 sm:min-h-[36px]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>取り出し</span>
                </button>
              </>
            )}
          </div>
        </div>

        <input
          ref={inputRef}
          type="file"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              onInsertTapeFile(file);
            }
            e.target.value = '';
          }}
        />

        {cmt.inserted && (
          <div className="mt-3 space-y-1">
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>再生進捗</span>
              <span className="font-mono">{cmtPercent}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-950">
              <div
                className="h-full bg-sky-500 transition-all duration-150"
                style={{ width: `${cmtPercent}%` }}
              />
            </div>
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onTypeBootCommand('C')}
              className="min-h-[36px] rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] font-medium text-sky-300 hover:bg-slate-700"
            >
              C キー送信 (CMT読込)
            </button>
            <button
              type="button"
              onClick={() => onTypeBootCommand('L_CR')}
              className="min-h-[36px] rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-slate-700"
            >
              L + CR 送信
            </button>
          </div>

          <button
            type="button"
            onClick={() => onToggleTapeTurbo(!tapeTurbo)}
            className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition ${
              tapeTurbo
                ? 'border-amber-500/50 bg-amber-500/20 text-amber-200'
                : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <Zap className="h-3 w-3" />
            <span>高速ロード {tapeTurbo ? 'ON' : 'OFF'}</span>
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-800/35 p-3">
        <label className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="font-medium text-slate-200">テープ音声モニター音量</span>
            <span className="font-mono text-[11px] text-slate-400">
              {Math.round(tapeVolume * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(tapeVolume * 100)}
            onChange={(e) => onChangeTapeVolume(Number(e.target.value) / 100)}
            className="h-6 w-full cursor-pointer accent-sky-400"
          />
        </label>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-800/35 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-semibold text-slate-100">テープ録音 (.mzt SAVE キャプチャ)</p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              {cmt.recordedBytes > 0
                ? `録音済み: ${cmt.recordedFiles} ファイル (${cmt.recordedBytes} bytes)`
                : 'SAVE 命令等で書き出されたプログラムを自動で .mzt として保持します'}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={cmt.recordedBytes === 0}
              onClick={onDownloadRecordedMzt}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] text-slate-200 hover:bg-slate-700 disabled:opacity-40"
            >
              <Download className="h-3 w-3 text-emerald-400" />
              <span>.mzt 保存</span>
            </button>
            <button
              type="button"
              disabled={cmt.recordedBytes === 0}
              onClick={onClearRecordedMzt}
              className="min-h-[36px] rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] text-slate-300 hover:bg-slate-700 disabled:opacity-40"
            >
              消去
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
