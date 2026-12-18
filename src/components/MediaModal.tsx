import { CassetteTape, Disc, HardDrive, X } from 'lucide-react';
import { useState } from 'react';
import { FloppyMediaType } from '../core/storage/FloppyMediaType';
import type { MediaStatusSnapshot } from '../emulator/mediaUtils';
import { CassetteTapePanel } from './media/CassetteTapePanel';
import { FloppyDiskPanel } from './media/FloppyDiskPanel';
import { QuickDiskPanel } from './media/QuickDiskPanel';

export type MediaTab = 'qd' | 'fd' | 'cmt';

interface MediaModalProps {
  open: boolean;
  initialTab?: MediaTab;
  status: MediaStatusSnapshot;
  tapeTurbo: boolean;
  tapeVolume: number;
  feedback: { kind: 'info' | 'error'; text: string } | null;
  onClose: () => void;
  onInsertQuickDiskFile: (file: File) => void;
  onCreateBlankQuickDisk: () => void;
  onEjectQuickDisk: () => void;
  onToggleQuickDiskProtect: (protect: boolean) => void;
  onDownloadQuickDiskQdf: () => void;
  onDownloadQuickDiskMzt: () => void;
  onBootQuickDisk: () => void;
  onToggleFloppyEnabled: (enabled: boolean) => void;
  onInsertFloppyFile: (drive: 0 | 1, file: File) => void;
  onSelectFloppyBank: (drive: 0 | 1, bankIndex: number) => void;
  onCreateBlankFloppy: (drive: 0 | 1, mediaType: FloppyMediaType) => void;
  onEjectFloppy: (drive: 0 | 1) => void;
  onToggleFloppyProtect: (drive: 0 | 1, protect: boolean) => void;
  onDownloadFloppyD88: (drive: 0 | 1) => void;
  onConvertToBootableD88: (drive: 0 | 1, file: File) => void;
  onBootFloppy: () => void;
  onInsertTapeFile: (file: File) => void;
  onEjectTape: () => void;
  onRewindTape: () => void;
  onToggleTapeTurbo: (enabled: boolean) => void;
  onChangeTapeVolume: (volume: number) => void;
  onDownloadRecordedMzt: () => void;
  onClearRecordedMzt: () => void;
  onTypeBootCommand: (command: 'C' | 'L_CR' | 'Q' | 'F') => void;
}

export function MediaModal({
  open,
  initialTab = 'qd',
  status,
  tapeTurbo,
  tapeVolume,
  feedback,
  onClose,
  onInsertQuickDiskFile,
  onCreateBlankQuickDisk,
  onEjectQuickDisk,
  onToggleQuickDiskProtect,
  onDownloadQuickDiskQdf,
  onDownloadQuickDiskMzt,
  onBootQuickDisk,
  onToggleFloppyEnabled,
  onInsertFloppyFile,
  onSelectFloppyBank,
  onCreateBlankFloppy,
  onEjectFloppy,
  onToggleFloppyProtect,
  onDownloadFloppyD88,
  onConvertToBootableD88,
  onBootFloppy,
  onInsertTapeFile,
  onEjectTape,
  onRewindTape,
  onToggleTapeTurbo,
  onChangeTapeVolume,
  onDownloadRecordedMzt,
  onClearRecordedMzt,
  onTypeBootCommand,
}: MediaModalProps) {
  const [activeTab, setActiveTab] = useState<MediaTab>(initialTab);

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2.5 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <div className="flex items-center gap-2">
            <Disc className="h-4 w-4 text-sky-400" />
            <h2 className="text-sm font-semibold sm:text-base">
              メディア管理 (QD / FD / カセット)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            aria-label="閉じる"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1 border-b border-slate-800 bg-slate-950/50 p-1.5 text-xs">
          {(
            [
              {
                id: 'qd',
                label: 'Quick Disk',
                icon: Disc,
                inserted: status.qd.inserted,
              },
              {
                id: 'fd',
                label: 'Floppy Disk',
                icon: HardDrive,
                inserted: status.fd[0].inserted || status.fd[1].inserted,
              },
              {
                id: 'cmt',
                label: 'カセット (CMT)',
                icon: CassetteTape,
                inserted: status.cmt.inserted,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg px-2 py-2 font-medium transition sm:min-h-[38px] ${
                  activeTab === tab.id
                    ? 'bg-sky-600/25 text-sky-200 ring-1 ring-sky-500/50'
                    : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
                {tab.inserted && <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />}
              </button>
            );
          })}
        </div>

        <div className="space-y-3 overflow-y-auto p-3.5 text-xs sm:p-4">
          {feedback && (
            <div
              className={`rounded-xl border px-3 py-2 text-[11px] ${
                feedback.kind === 'error'
                  ? 'border-rose-500/40 bg-rose-950/50 text-rose-200'
                  : 'border-emerald-500/40 bg-emerald-950/40 text-emerald-200'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {activeTab === 'qd' && (
            <QuickDiskPanel
              qd={status.qd}
              onInsertQuickDiskFile={onInsertQuickDiskFile}
              onCreateBlankQuickDisk={onCreateBlankQuickDisk}
              onEjectQuickDisk={onEjectQuickDisk}
              onToggleQuickDiskProtect={onToggleQuickDiskProtect}
              onDownloadQuickDiskQdf={onDownloadQuickDiskQdf}
              onDownloadQuickDiskMzt={onDownloadQuickDiskMzt}
              onBootQuickDisk={onBootQuickDisk}
              onTypeQuickBootKey={() => onTypeBootCommand('Q')}
            />
          )}

          {activeTab === 'fd' && (
            <FloppyDiskPanel
              fdEnabled={status.fdEnabled}
              drives={status.fd}
              onToggleFloppyEnabled={onToggleFloppyEnabled}
              onInsertFloppyFile={onInsertFloppyFile}
              onSelectFloppyBank={onSelectFloppyBank}
              onCreateBlankFloppy={onCreateBlankFloppy}
              onEjectFloppy={onEjectFloppy}
              onToggleFloppyProtect={onToggleFloppyProtect}
              onDownloadFloppyD88={onDownloadFloppyD88}
              onConvertToBootableD88={onConvertToBootableD88}
              onBootFloppy={onBootFloppy}
            />
          )}

          {activeTab === 'cmt' && (
            <CassetteTapePanel
              cmt={status.cmt}
              tapeTurbo={tapeTurbo}
              tapeVolume={tapeVolume}
              onInsertTapeFile={onInsertTapeFile}
              onEjectTape={onEjectTape}
              onRewindTape={onRewindTape}
              onToggleTapeTurbo={onToggleTapeTurbo}
              onChangeTapeVolume={onChangeTapeVolume}
              onDownloadRecordedMzt={onDownloadRecordedMzt}
              onClearRecordedMzt={onClearRecordedMzt}
              onTypeBootCommand={onTypeBootCommand}
            />
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-800 bg-slate-900/95 px-4 py-2.5 text-[11px] text-slate-400">
          <span>画面へのファイルドラッグ＆ドロップ (.mzt / .qdf / .d88) にも対応</span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 sm:min-h-[36px]"
          >
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
}
