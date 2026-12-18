import { Cpu, Download, Gamepad2, HardDrive, Trash2, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { HardwarePreferences, PhysicalGamepadTarget } from '../emulator/machineStorage';
import { describeConnectedGamepads, type PhysicalGamepadDescriptor } from '../input/webGamepad';

interface HardwareSettingsModalProps {
  open: boolean;
  prefs: HardwarePreferences;
  onClose: () => void;
  onOpenPadAm7jSettings?: () => void;
  onUpdatePrefs: (patch: Partial<HardwarePreferences>) => void;
  onClearCmosRam: () => void;
  onDownloadCmosRam: () => void;
  onUploadCmosRam: (file: File) => void;
  onClearRamFile: () => void;
}

export function HardwareSettingsModal({
  open,
  prefs,
  onClose,
  onOpenPadAm7jSettings,
  onUpdatePrefs,
  onClearCmosRam,
  onDownloadCmosRam,
  onUploadCmosRam,
  onClearRamFile,
}: HardwareSettingsModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [connectedPads, setConnectedPads] = useState<PhysicalGamepadDescriptor[]>([]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const refresh = () => {
      setConnectedPads(describeConnectedGamepads());
    };
    refresh();
    const timer = window.setInterval(refresh, 500);
    window.addEventListener('gamepadconnected', refresh);
    window.addEventListener('gamepaddisconnected', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('gamepadconnected', refresh);
      window.removeEventListener('gamepaddisconnected', refresh);
    };
  }, [open]);

  if (!open) {
    return null;
  }

  const deadzonePercent = Math.round(prefs.physicalGamepadDeadzone * 100);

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
            <h2 className="text-sm font-semibold sm:text-base">拡張ハードウェア / 物理パッド</h2>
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

        <div className="space-y-4 overflow-y-auto p-4 text-xs">
          {/* MZ-1R12 */}
          <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-800/40 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <HardDrive className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <p className="font-semibold text-slate-100">MZ-1R12 (32KB CMOS RAM)</p>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Ports F8h–FAh · 内容はブラウザ (IndexedDB) に自動保存されます
                </p>
              </div>
              <button
                type="button"
                onClick={() => onUpdatePrefs({ cmosRamEnabled: !prefs.cmosRamEnabled })}
                className={`min-h-[36px] shrink-0 rounded-lg px-3 py-1.5 text-[11px] font-semibold transition ${
                  prefs.cmosRamEnabled
                    ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-500/50'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {prefs.cmosRamEnabled ? '有効' : '無効'}
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              <button
                type="button"
                onClick={onDownloadCmosRam}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-700"
              >
                <Download className="h-3.5 w-3.5 text-sky-400" />
                <span>保存 (.bin)</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-700"
              >
                <Upload className="h-3.5 w-3.5 text-sky-400" />
                <span>読込 (.bin)</span>
              </button>
              <button
                type="button"
                onClick={onClearCmosRam}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-950/35 px-2.5 py-1 text-[11px] font-medium text-rose-200 hover:bg-rose-900/45"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>初期化 (0xFF)</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".bin,.ram,.rom"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) {
                    onUploadCmosRam(file);
                  }
                }}
              />
            </div>
          </div>

          {/* MZ-1R18 */}
          <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-800/40 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold text-slate-100">MZ-1R18 (64KB RAM ファイルボード)</p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Ports EAh–EBh · リセット後も RAM 内容を保持します
                </p>
              </div>
              <button
                type="button"
                onClick={() => onUpdatePrefs({ ramFileEnabled: !prefs.ramFileEnabled })}
                className={`min-h-[36px] shrink-0 rounded-lg px-3 py-1.5 text-[11px] font-semibold transition ${
                  prefs.ramFileEnabled
                    ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-500/50'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {prefs.ramFileEnabled ? '有効' : '無効'}
              </button>
            </div>
            <div>
              <button
                type="button"
                onClick={onClearRamFile}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:bg-slate-700"
              >
                <Trash2 className="h-3.5 w-3.5 text-rose-400" />
                <span>RAM クリア (0x00)</span>
              </button>
            </div>
          </div>

          {/* AM7J + Physical Gamepad API */}
          <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-800/40 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <Gamepad2 className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                  <p className="font-semibold text-slate-100">AM7J ジョイスティックアダプタ</p>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  E008h 4 相シリアル (1P/2P) · AM7J 対応/パッチ適用ソフト向け
                </p>
              </div>
              <button
                type="button"
                onClick={() => onUpdatePrefs({ am7jEnabled: !prefs.am7jEnabled })}
                className={`min-h-[36px] shrink-0 rounded-lg px-3 py-1.5 text-[11px] font-semibold transition ${
                  prefs.am7jEnabled
                    ? 'bg-sky-500/25 text-sky-200 ring-1 ring-sky-500/50'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {prefs.am7jEnabled ? '有効' : '無効'}
              </button>
            </div>

            {prefs.am7jEnabled && (
              <div className="space-y-1.5 rounded-lg bg-slate-900/60 px-2.5 py-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-slate-300">
                    画面上のタッチパッドも AM7J 1P へ同時送信
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdatePrefs({ am7jTouchPad: !prefs.am7jTouchPad })}
                    className={`min-h-[30px] rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                      prefs.am7jTouchPad
                        ? 'bg-sky-500/25 text-sky-200 ring-1 ring-sky-500/50'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {prefs.am7jTouchPad ? 'ON' : 'OFF'}
                  </button>
                </div>
                {onOpenPadAm7jSettings && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenPadAm7jSettings();
                    }}
                    className="inline-flex min-h-[30px] items-center rounded-md bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25"
                  >
                    パッド設定で AM7J ボタン割り当てを編集 →
                  </button>
                )}
              </div>
            )}

            <div className="border-t border-slate-800 pt-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-slate-100">物理ゲームパッド (USB / Bluetooth)</p>
                  <p className="text-[11px] text-slate-400">
                    Web Gamepad API · パッド設定と連動して操作できます
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdatePrefs({ physicalGamepadEnabled: !prefs.physicalGamepadEnabled })
                  }
                  className={`min-h-[36px] shrink-0 rounded-lg px-3 py-1.5 text-[11px] font-semibold transition ${
                    prefs.physicalGamepadEnabled
                      ? 'bg-sky-500/25 text-sky-200 ring-1 ring-sky-500/50'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {prefs.physicalGamepadEnabled ? '有効' : '無効'}
                </button>
              </div>

              <div className="mt-2 rounded-lg bg-slate-900/70 px-2.5 py-2 text-[11px]">
                {connectedPads.length === 0 ? (
                  <p className="text-slate-400">
                    接続中のコントローラーはありません (いずれかのボタンを押すと認識されます)
                  </p>
                ) : (
                  <ul className="space-y-1 text-emerald-300">
                    {connectedPads.map((p, idx) => (
                      <li key={p.index} className="truncate font-mono">
                        {idx + 1}P: {p.id}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="mt-2.5 flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-slate-300">入力送信先</span>
                <div className="flex gap-1">
                  {(
                    [
                      ['keyboard', 'キーボード'],
                      ['am7j', 'AM7J'],
                      ['both', '両方'],
                    ] as ReadonlyArray<[PhysicalGamepadTarget, string]>
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      disabled={value !== 'keyboard' && !prefs.am7jEnabled}
                      onClick={() => onUpdatePrefs({ physicalGamepadTarget: value })}
                      className={`min-h-[30px] rounded-lg px-2.5 py-1 text-[11px] font-medium transition disabled:opacity-40 ${
                        prefs.physicalGamepadTarget === value
                          ? 'bg-sky-500/25 text-sky-200 ring-1 ring-sky-500/50'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="mt-2 flex flex-col gap-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium text-slate-300">スティック デッドゾーン</span>
                  <span className="font-mono text-slate-400">{deadzonePercent}%</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={70}
                  value={deadzonePercent}
                  onChange={(e) =>
                    onUpdatePrefs({ physicalGamepadDeadzone: Number(e.target.value) / 100 })
                  }
                  className="h-6 w-full cursor-pointer accent-sky-400"
                />
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
