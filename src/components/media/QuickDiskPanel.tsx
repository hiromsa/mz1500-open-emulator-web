import {
  Download,
  FilePlus2,
  FolderOpen,
  Lock,
  LockOpen,
  Play,
  Trash2,
} from 'lucide-react';
import { useRef } from 'react';
import type { MediaStatusSnapshot } from '../../emulator/mediaUtils';

interface QuickDiskPanelProps {
  qd: MediaStatusSnapshot['qd'];
  onInsertQuickDiskFile: (file: File) => void;
  onCreateBlankQuickDisk: () => void;
  onEjectQuickDisk: () => void;
  onToggleQuickDiskProtect: (protect: boolean) => void;
  onDownloadQuickDiskQdf: () => void;
  onDownloadQuickDiskMzt: () => void;
  onBootQuickDisk: () => void;
  onTypeQuickBootKey: () => void;
}

export function QuickDiskPanel({
  qd,
  onInsertQuickDiskFile,
  onCreateBlankQuickDisk,
  onEjectQuickDisk,
  onToggleQuickDiskProtect,
  onDownloadQuickDiskQdf,
  onDownloadQuickDiskMzt,
  onBootQuickDisk,
  onTypeQuickBootKey,
}: QuickDiskPanelProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-slate-800 bg-slate-800/35 p-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] text-slate-400">ドライブ状態 (.qdf / .q20 / .mzt)</p>
            <p className="mt-0.5 truncate font-semibold text-slate-100">
              {qd.inserted ? qd.fileName || 'QD イメージ挿入中' : 'ディスク未挿入'}
            </p>
            {qd.inserted && (
              <p className="mt-0.5 text-[11px] text-slate-400">
                ブロック数: {qd.blockCount}
                {qd.modified ? ' · 未保存の変更あり' : ''}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-lg bg-sky-600 px-3 py-2 font-medium text-white hover:bg-sky-500 sm:min-h-[36px]"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              <span>挿入</span>
            </button>
            <button
              type="button"
              onClick={onBootQuickDisk}
              disabled={!qd.inserted}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-emerald-500/50 bg-emerald-500/20 px-3 py-2 font-medium text-emerald-200 hover:bg-emerald-500/30 disabled:opacity-40 sm:min-h-[36px]"
            >
              <Play className="h-3.5 w-3.5" />
              <span>リセット起動</span>
            </button>
            {qd.inserted && (
              <button
                type="button"
                onClick={onEjectQuickDisk}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 font-medium text-rose-200 hover:bg-rose-500/25 sm:min-h-[36px]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>取り出し</span>
              </button>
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
              onInsertQuickDiskFile(file);
            }
            e.target.value = '';
          }}
        />

        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-800/80 pt-2.5">
          <button
            type="button"
            disabled={!qd.inserted}
            onClick={() => onToggleQuickDiskProtect(!qd.writeProtected)}
            className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition disabled:opacity-40 ${
              qd.writeProtected
                ? 'border-amber-500/50 bg-amber-500/20 text-amber-200'
                : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            {qd.writeProtected ? <Lock className="h-3 w-3" /> : <LockOpen className="h-3 w-3" />}
            <span>{qd.writeProtected ? '書込禁止 ON' : '書込可能'}</span>
          </button>

          <button
            type="button"
            onClick={onCreateBlankQuickDisk}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-slate-700"
          >
            <FilePlus2 className="h-3 w-3 text-sky-400" />
            <span>空の QD を作成</span>
          </button>

          {qd.inserted && (
            <>
              <button
                type="button"
                onClick={onDownloadQuickDiskQdf}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-slate-700"
              >
                <Download className="h-3 w-3 text-emerald-400" />
                <span>.qdf 保存</span>
              </button>
              <button
                type="button"
                onClick={onDownloadQuickDiskMzt}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-slate-700"
              >
                <Download className="h-3 w-3 text-sky-400" />
                <span>.mzt 保存</span>
              </button>
            </>
          )}
        </div>
      </div>

      <p className="text-[11px] leading-relaxed text-slate-400">
        IPL 画面で{' '}
        <button
          type="button"
          onClick={onTypeQuickBootKey}
          className="inline-flex min-h-[32px] items-center rounded border border-slate-700 bg-slate-800 px-2 py-1 font-mono text-[11px] text-sky-300 hover:bg-slate-700"
        >
          Q キー入力
        </button>{' '}
        を押すか「リセット起動」で Quick Disk から起動します。Open ROM は QD 挿入時に自動起動します。
      </p>
    </div>
  );
}
