import { CassetteTape, Disc, HardDrive, Play, Sparkles, X } from 'lucide-react';
import {
  convertMztOrQdfToBootableD88,
  parseMztEntries,
} from '../core/storage/BootableD88Converter';

export interface PendingMztDrop {
  fileName: string;
  bytes: Uint8Array;
}

export type MztDropTarget = 'qd' | 'cmt' | 'fd-boot';

interface MztDropDialogProps {
  pending: PendingMztDrop | null;
  fdEnabled: boolean;
  onClose: () => void;
  onSelect: (target: MztDropTarget, autoBoot: boolean) => void;
}

function formatHex4(value: number): string {
  return `${(value & 0xffff).toString(16).toUpperCase().padStart(4, '0')}h`;
}

export function MztDropDialog({
  pending,
  fdEnabled,
  onClose,
  onSelect,
}: MztDropDialogProps) {
  if (!pending) {
    return null;
  }

  const entries = parseMztEntries(pending.bytes);
  const firstEntry = entries[0];
  const d88Preview = convertMztOrQdfToBootableD88(pending.bytes, '.mzt', pending.fileName);
  const canConvertFd = fdEnabled && d88Preview.success && Boolean(d88Preview.d88Bytes);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ヘッダ */}
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold sm:text-base">
              .mzt メディア挿入先の選択
            </h2>
            <p className="truncate text-[11px] text-slate-400">{pending.fileName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            aria-label="閉じる"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 内容 */}
        <div className="space-y-3 overflow-y-auto p-4 text-xs">
          {/* ファイル情報プレビュー */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 text-[11px] text-slate-300">
            {firstEntry ? (
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="font-mono font-semibold text-sky-300">
                  {firstEntry.name || '(NO NAME)'}
                </span>
                <span className="font-mono text-slate-400">
                  {entries.length > 1
                    ? `${entries.length} ファイル格納`
                    : `Attr 0x${firstEntry.attribute.toString(16).padStart(2, '0')} · ${firstEntry.size}B · Load ${formatHex4(firstEntry.loadAddress)} / Exec ${formatHex4(firstEntry.execAddress)}`}
                </span>
              </div>
            ) : (
              <span className="text-amber-300">
                MZ ヘッダが検出できませんでした ({pending.bytes.length} bytes)
              </span>
            )}
          </div>

          {/* 1. Quick Disk として挿入 */}
          <div className="rounded-xl border border-slate-800 bg-slate-800/40 p-3">
            <div className="flex items-start gap-2.5">
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-500/15 text-sky-400 ring-1 ring-sky-500/30">
                <Disc className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-slate-100">Quick Disk (QD) として使う</p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  .qdf 同等の QD イメージとして認識させます。高速読み込みに対応します。
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSelect('qd', true)}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-lg bg-sky-600 px-3 py-2 font-medium text-white hover:bg-sky-500"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>QD へ挿入して起動</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelect('qd', false)}
                    className="min-h-[40px] rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 font-medium text-slate-200 hover:bg-slate-700"
                  >
                    挿入のみ
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* 2. カセットテープ (CMT) としてセット */}
          <div className="rounded-xl border border-slate-800 bg-slate-800/40 p-3">
            <div className="flex items-start gap-2.5">
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
                <CassetteTape className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-slate-100">カセットテープ (CMT) として使う</p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  データレコーダにセットします。Open ROM の C キー読込や BASIC LOAD 向けです。
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSelect('cmt', true)}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 font-medium text-white hover:bg-emerald-500"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>CMT へセットして読込 (C)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelect('cmt', false)}
                    className="min-h-[40px] rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 font-medium text-slate-200 hover:bg-slate-700"
                  >
                    セットのみ
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* 3. ブート用 Floppy Disk (.d88) 変換 */}
          <div
            className={`rounded-xl border border-slate-800 bg-slate-800/40 p-3 ${
              !canConvertFd ? 'opacity-65' : ''
            }`}
          >
            <div className="flex items-start gap-2.5">
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-500/15 text-violet-400 ring-1 ring-violet-500/30">
                <HardDrive className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1 font-semibold text-slate-100">
                  <span>ブート用 Floppy (.d88) へ変換</span>
                  <Sparkles className="h-3 w-3 text-violet-400" />
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  {!fdEnabled
                    ? 'フロッピーディスク I/F が無効になっているため利用できません。'
                    : canConvertFd
                      ? '2D ブートディスクに変換して FD1 へ挿入します。'
                      : d88Preview.message}
                </p>
                {canConvertFd && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSelect('fd-boot', true)}
                      className="inline-flex min-h-[40px] items-center gap-1 rounded-lg bg-violet-600 px-3 py-2 font-medium text-white hover:bg-violet-500"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>FD1 へ挿入して起動</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelect('fd-boot', false)}
                      className="min-h-[40px] rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 font-medium text-slate-200 hover:bg-slate-700"
                    >
                      挿入のみ
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-800 bg-slate-900/95 px-4 py-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 sm:min-h-[36px]"
          >
            キャンセル
          </button>
        </div>
      </div>
    </div>
  );
}
