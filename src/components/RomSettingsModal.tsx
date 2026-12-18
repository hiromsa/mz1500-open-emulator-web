import { Cpu, FolderOpen, RotateCcw, Trash2, Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';
import {
  detectRomSlotFromFile,
  type RomCatalogSnapshot,
  type RomSlot,
} from '../emulator/romStorage';

interface RomSettingsModalProps {
  open: boolean;
  catalog: RomCatalogSnapshot;
  onClose: () => void;
  onUploadFiles: (files: Array<{ slot?: RomSlot; file: File }>) => Promise<void>;
  onToggleSlotCustom: (slot: RomSlot, useCustom: boolean) => Promise<void>;
  onDeleteCustomSlot: (slot: RomSlot) => Promise<void>;
  onResetAllToOpen: () => Promise<void>;
}

const SlotMeta: Array<{
  slot: RomSlot;
  title: string;
  expectedName: string;
  sizeHint: string;
}> = [
  {
    slot: 'ipl',
    title: '第1モニタ (IPL)',
    expectedName: 'IPL.ROM',
    sizeHint: '4,096B (実機 10,240B 形式も可)',
  },
  {
    slot: 'ext',
    title: '第2モニタ (EXT)',
    expectedName: 'EXT.ROM',
    sizeHint: '6,144B または 8,192B',
  },
  {
    slot: 'font',
    title: 'CG フォント (FONT)',
    expectedName: 'FONT.ROM',
    sizeHint: '4,096B',
  },
];

export function RomSettingsModal({
  open,
  catalog,
  onClose,
  onUploadFiles,
  onToggleSlotCustom,
  onDeleteCustomSlot,
  onResetAllToOpen,
}: RomSettingsModalProps) {
  const multiInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) {
    return null;
  }

  const handleBatchFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) {
      return;
    }
    const items: Array<{ slot?: RomSlot; file: File }> = [];
    const unrecognized: string[] = [];

    for (const file of Array.from(fileList)) {
      const detected = detectRomSlotFromFile(file.name, file.size);
      if (detected) {
        items.push({ slot: detected, file });
      } else {
        unrecognized.push(file.name);
      }
    }

    if (items.length === 0) {
      setStatusMessage(
        `ファイル名から ROM 種別を判定できませんでした (${unrecognized.join(', ')})。各スロットの「選択」ボタンから指定してください。`,
      );
      return;
    }

    setBusy(true);
    try {
      await onUploadFiles(items);
      const loadedText = items.map((i) => `${i.slot?.toUpperCase()}: ${i.file.name}`).join(' / ');
      setStatusMessage(
        unrecognized.length > 0
          ? `読み込み完了 (${loadedText})。未判定: ${unrecognized.join(', ')}`
          : `読み込み完了: ${loadedText}`,
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSingleFile = async (slot: RomSlot, file: File | undefined) => {
    if (!file) {
      return;
    }
    setBusy(true);
    try {
      await onUploadFiles([{ slot, file }]);
      setStatusMessage(`${slot.toUpperCase()} に ${file.name} (${file.size.toLocaleString()}B) を適用しました。`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-sky-400" />
            <h2 className="text-sm font-semibold sm:text-base">ROM / FONT 設定</h2>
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

        <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
          <p className="leading-relaxed text-slate-300">
            既定では MIT ライセンスの <strong>Open ROM / Open Font</strong> を使用します。
            お持ちの正式 ROM（<code>IPL.ROM</code> / <code>EXT.ROM</code> / <code>FONT.ROM</code>）を読み込むとブラウザ内（IndexedDB）のみに保存され、いつでも Open ROM へ戻せます。
          </p>

          {/* 一括選択・D&D エリア */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              void handleBatchFiles(e.dataTransfer.files);
            }}
            className={`flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-4 text-center transition ${
              dragging
                ? 'border-sky-400 bg-sky-500/15'
                : 'border-slate-700 bg-slate-800/50 hover:border-slate-600'
            }`}
          >
            <Upload className="h-5 w-5 text-sky-400" />
            <p className="text-slate-200">
              <code>IPL.ROM</code> / <code>EXT.ROM</code> / <code>FONT.ROM</code> をまとめて選択またはドロップ
            </p>
            <input
              ref={multiInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                void handleBatchFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => multiInputRef.current?.click()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 font-medium text-white transition hover:bg-sky-500 disabled:opacity-50"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              <span>ファイルを選択 (複数可)</span>
            </button>
          </div>

          {statusMessage && (
            <div className="rounded-lg border border-sky-500/40 bg-sky-950/50 px-3 py-2 text-sky-200">
              {statusMessage}
            </div>
          )}

          {/* スロットごとの設定 */}
          <div className="space-y-2">
            {SlotMeta.map(({ slot, title, expectedName, sizeHint }) => {
              const custom = catalog.customRoms[slot];
              const usingCustom = Boolean(catalog.useCustom[slot] && custom);
              const openSize = catalog.openRoms[slot].length;

              return (
                <div
                  key={slot}
                  className="rounded-xl border border-slate-800 bg-slate-800/45 p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-100">{title}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            usingCustom
                              ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                              : 'bg-sky-500/15 text-sky-300 ring-1 ring-sky-500/30'
                          }`}
                        >
                          {usingCustom ? 'ローカル ROM' : 'Open (既定)'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {expectedName} · {sizeHint}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <label className="inline-flex min-h-[38px] cursor-pointer items-center rounded-lg border border-slate-600 bg-slate-700/80 px-3 py-1.5 font-medium text-slate-100 hover:bg-slate-600">
                        <span>選択...</span>
                        <input
                          type="file"
                          className="hidden"
                          onChange={(e) => {
                            void handleSingleFile(slot, e.target.files?.[0]);
                            e.target.value = '';
                          }}
                        />
                      </label>
                      {custom && (
                        <button
                          type="button"
                          onClick={() => void onDeleteCustomSlot(slot)}
                          className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-rose-500/40 bg-rose-950/40 p-2 text-rose-300 hover:bg-rose-900/50"
                          title="保存したローカル ROM を削除"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-slate-800/80 pt-2">
                    <button
                      type="button"
                      onClick={() => void onToggleSlotCustom(slot, false)}
                      className={`min-h-[36px] rounded-md px-2.5 py-1.5 text-[11px] font-medium transition ${
                        !usingCustom
                          ? 'bg-sky-500/25 text-sky-200 ring-1 ring-sky-500/50'
                          : 'bg-slate-900/60 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Open ({openSize.toLocaleString()}B)
                    </button>

                    {custom ? (
                      <button
                        type="button"
                        onClick={() => void onToggleSlotCustom(slot, true)}
                        className={`min-h-[36px] truncate rounded-md px-2.5 py-1.5 text-[11px] font-medium transition ${
                          usingCustom
                            ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-500/50'
                            : 'bg-slate-900/60 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {custom.fileName} ({custom.size.toLocaleString()}B)
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-500">
                        ローカル ROM 未登録
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-slate-800 bg-slate-900/95 px-4 py-2.5 text-xs">
          <button
            type="button"
            onClick={() => {
              void onResetAllToOpen();
              setStatusMessage('すべて Open ROM / Open Font に切り替えました。');
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 font-medium text-slate-200 hover:bg-slate-700 sm:min-h-[36px]"
          >
            <RotateCcw className="h-3.5 w-3.5 text-sky-400" />
            <span>すべて Open に戻す</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-lg bg-sky-600 px-4 py-2 font-semibold text-white hover:bg-sky-500 sm:min-h-[36px]"
          >
            完了
          </button>
        </div>
      </div>
    </div>
  );
}
