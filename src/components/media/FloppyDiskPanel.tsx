import {
  Download,
  FolderOpen,
  Lock,
  LockOpen,
  Play,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useRef } from 'react';
import { FloppyMediaType } from '../../core/storage/FloppyMediaType';
import { formatMediaTypeLabel, type MediaStatusSnapshot } from '../../emulator/mediaUtils';

interface FloppyDiskPanelProps {
  fdEnabled: boolean;
  drives: MediaStatusSnapshot['fd'];
  onToggleFloppyEnabled: (enabled: boolean) => void;
  onInsertFloppyFile: (drive: 0 | 1, file: File) => void;
  onSelectFloppyBank: (drive: 0 | 1, bankIndex: number) => void;
  onCreateBlankFloppy: (drive: 0 | 1, mediaType: FloppyMediaType) => void;
  onEjectFloppy: (drive: 0 | 1) => void;
  onToggleFloppyProtect: (drive: 0 | 1, protect: boolean) => void;
  onDownloadFloppyD88: (drive: 0 | 1) => void;
  onConvertToBootableD88: (drive: 0 | 1, file: File) => void;
  onBootFloppy: () => void;
}

export function FloppyDiskPanel({
  fdEnabled,
  drives,
  onToggleFloppyEnabled,
  onInsertFloppyFile,
  onSelectFloppyBank,
  onCreateBlankFloppy,
  onEjectFloppy,
  onToggleFloppyProtect,
  onDownloadFloppyD88,
  onConvertToBootableD88,
  onBootFloppy,
}: FloppyDiskPanelProps) {
  const fd0InputRef = useRef<HTMLInputElement | null>(null);
  const fd1InputRef = useRef<HTMLInputElement | null>(null);
  const convertInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-800/40 px-3 py-2">
        <div>
          <p className="font-semibold text-slate-100">MZ-1E05 フロッピーディスク I/F</p>
          <p className="text-[11px] text-slate-400">
            I/O D8h-DFh · 2D / 2DD / 2HD / マルチバンク D88 対応
          </p>
        </div>
        <button
          type="button"
          onClick={() => onToggleFloppyEnabled(!fdEnabled)}
          className={`min-h-[36px] rounded-lg px-3 py-1.5 text-[11px] font-semibold transition ${
            fdEnabled
              ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-500/50'
              : 'bg-slate-800 text-slate-400'
          }`}
        >
          {fdEnabled ? '有効' : '無効'}
        </button>
      </div>

      {([0, 1] as const).map((drive) => {
        const d = drives[drive];
        const inputRef = drive === 0 ? fd0InputRef : fd1InputRef;
        return (
          <div
            key={drive}
            className={`rounded-xl border border-slate-800 bg-slate-800/35 p-3 ${
              !fdEnabled ? 'opacity-50' : ''
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="rounded bg-slate-700/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-sky-300">
                    FD{drive + 1}
                  </span>
                  {d.inserted && (
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                      {formatMediaTypeLabel(d.mediaType)}
                    </span>
                  )}
                  {d.modified && <span className="text-[10px] text-amber-300">変更あり</span>}
                </div>
                <p className="mt-1 truncate font-semibold text-slate-100">
                  {d.inserted ? d.fileName || `FD${drive + 1} 挿入中` : '未挿入 (.d88 / .d77 / .2d)'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={!fdEnabled}
                  onClick={() => inputRef.current?.click()}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-lg bg-sky-600 px-3 py-2 font-medium text-white hover:bg-sky-500 disabled:opacity-40 sm:min-h-[36px]"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  <span>挿入</span>
                </button>
                {drive === 0 && (
                  <button
                    type="button"
                    disabled={!fdEnabled || !d.inserted}
                    onClick={onBootFloppy}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-emerald-500/50 bg-emerald-500/20 px-3 py-2 font-medium text-emerald-200 hover:bg-emerald-500/30 disabled:opacity-40 sm:min-h-[36px]"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>FD起動</span>
                  </button>
                )}
                {d.inserted && (
                  <button
                    type="button"
                    onClick={() => onEjectFloppy(drive)}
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
                  onInsertFloppyFile(drive, file);
                }
                e.target.value = '';
              }}
            />

            {d.banks.length > 1 && (
              <div className="mt-2.5 flex items-center gap-2">
                <span className="shrink-0 text-[11px] text-slate-400">バンク:</span>
                <select
                  value={d.currentBank}
                  onChange={(e) => onSelectFloppyBank(drive, Number(e.target.value))}
                  className="min-h-[38px] min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] text-slate-100"
                >
                  {d.banks.map((bank) => (
                    <option key={bank.index} value={bank.index}>
                      #{bank.index + 1}: {bank.name || '(無題)'} ({formatMediaTypeLabel(bank.mediaType)})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-slate-800/80 pt-2">
              <button
                type="button"
                disabled={!d.inserted}
                onClick={() => onToggleFloppyProtect(drive, !d.writeProtected)}
                className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition disabled:opacity-40 ${
                  d.writeProtected
                    ? 'border-amber-500/50 bg-amber-500/20 text-amber-200'
                    : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {d.writeProtected ? <Lock className="h-3 w-3" /> : <LockOpen className="h-3 w-3" />}
                <span>{d.writeProtected ? '保護 ON' : '書込可能'}</span>
              </button>

              <button
                type="button"
                disabled={!fdEnabled}
                onClick={() => onCreateBlankFloppy(drive, FloppyMediaType.Media2D)}
                className="min-h-[36px] rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] text-slate-200 hover:bg-slate-700 disabled:opacity-40"
              >
                空 2D 作成
              </button>
              <button
                type="button"
                disabled={!fdEnabled}
                onClick={() => onCreateBlankFloppy(drive, FloppyMediaType.Media2DD)}
                className="min-h-[36px] rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] text-slate-200 hover:bg-slate-700 disabled:opacity-40"
              >
                空 2DD 作成
              </button>

              {d.inserted && (
                <button
                  type="button"
                  onClick={() => onDownloadFloppyD88(drive)}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] text-slate-200 hover:bg-slate-700"
                >
                  <Download className="h-3 w-3 text-emerald-400" />
                  <span>.d88 保存</span>
                </button>
              )}
            </div>
          </div>
        );
      })}

      <div className="rounded-xl border border-slate-800 bg-slate-800/35 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="flex items-center gap-1 font-semibold text-slate-100">
              <Sparkles className="h-3.5 w-3.5 text-violet-400" />
              <span>単一ファイル .mzt / .qdf → ブート用 .d88 変換</span>
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              マシン語プログラム (0x01) を直接 FD ブートディスクに変換して FD1 へ挿入します。
            </p>
          </div>
          <button
            type="button"
            disabled={!fdEnabled}
            onClick={() => convertInputRef.current?.click()}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-violet-500/50 bg-violet-500/20 px-3 py-2 font-medium text-violet-200 hover:bg-violet-500/30 disabled:opacity-40 sm:min-h-[36px]"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>変換して FD1 挿入</span>
          </button>
          <input
            ref={convertInputRef}
            type="file"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onConvertToBootableD88(0, file);
              }
              e.target.value = '';
            }}
          />
        </div>
      </div>
    </div>
  );
}
