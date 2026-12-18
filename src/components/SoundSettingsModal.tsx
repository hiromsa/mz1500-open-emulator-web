import { Volume2, X } from 'lucide-react';
import { Ym2151 } from '../core/sound/Ym2151';

interface SoundSettingsModalProps {
  open: boolean;
  muted: boolean;
  masterVolume: number;
  psgVolume: number;
  beepVolume: number;
  opmVolume: number;
  opmEnabled: boolean;
  opmClockHz: number;
  onClose: () => void;
  onToggleMute: () => void;
  onChangeMasterVolume: (v: number) => void;
  onChangePsgVolume: (v: number) => void;
  onChangeBeepVolume: (v: number) => void;
  onChangeOpmVolume: (v: number) => void;
  onToggleOpmEnabled: (enabled: boolean) => void;
  onChangeOpmClock: (clockHz: number) => void;
}

function VolumeRow({
  label,
  value,
  disabled = false,
  onChange,
}: {
  label: string;
  value: number;
  disabled?: boolean;
  onChange: (v: number) => void;
}) {
  const percent = Math.round(value * 100);
  return (
    <label className={`flex flex-col gap-1 ${disabled ? 'opacity-45' : ''}`}>
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-200">{label}</span>
        <span className="font-mono text-[11px] text-slate-400">{percent}%</span>
      </div>
      <input
        type="range"
        min={0}
        max={100}
        value={percent}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
        className="h-6 w-full cursor-pointer accent-sky-400"
      />
    </label>
  );
}

export function SoundSettingsModal({
  open,
  muted,
  masterVolume,
  psgVolume,
  beepVolume,
  opmVolume,
  opmEnabled,
  opmClockHz,
  onClose,
  onToggleMute,
  onChangeMasterVolume,
  onChangePsgVolume,
  onChangeBeepVolume,
  onChangeOpmVolume,
  onToggleOpmEnabled,
  onChangeOpmClock,
}: SoundSettingsModalProps) {
  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <div className="flex items-center gap-2">
            <Volume2 className="h-4 w-4 text-sky-400" />
            <h2 className="text-sm font-semibold sm:text-base">サウンド設定</h2>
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
          <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-800/45 px-3 py-2.5">
            <div>
              <p className="font-semibold text-slate-100">音声出力</p>
              <p className="text-[11px] text-slate-400">
                SN76489AN×2 (PSG) / 1bit BEEP / YM2151 (OPM)
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleMute}
              className={`min-h-[38px] rounded-lg px-3.5 py-2 font-semibold transition ${
                muted
                  ? 'bg-rose-500/20 text-rose-200 ring-1 ring-rose-500/50'
                  : 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-500/50'
              }`}
            >
              {muted ? 'ミュート中' : 'ON'}
            </button>
          </div>

          <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-800/35 p-3">
            <VolumeRow label="マスター音量" value={masterVolume} onChange={onChangeMasterVolume} />
            <VolumeRow label="PSG (SN76489AN×2)" value={psgVolume} onChange={onChangePsgVolume} />
            <VolumeRow label="BEEP (1bit スピーカ)" value={beepVolume} onChange={onChangeBeepVolume} />
          </div>

          <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-800/35 p-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-slate-100">YM2151 (OPM) ボード</p>
                <p className="text-[11px] text-slate-400">I/O 0708h / 0709h オプション FM 音源</p>
              </div>
              <button
                type="button"
                onClick={() => onToggleOpmEnabled(!opmEnabled)}
                className={`min-h-[36px] rounded-lg px-3 py-1.5 text-[11px] font-semibold transition ${
                  opmEnabled
                    ? 'bg-sky-500/25 text-sky-200 ring-1 ring-sky-500/50'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {opmEnabled ? '有効' : '無効'}
              </button>
            </div>

            <VolumeRow
              label="OPM 音量"
              value={opmVolume}
              disabled={!opmEnabled}
              onChange={onChangeOpmVolume}
            />

            <div className={`flex items-center justify-between ${!opmEnabled ? 'opacity-45' : ''}`}>
              <span className="font-medium text-slate-200">チップクロック</span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  disabled={!opmEnabled}
                  onClick={() => onChangeOpmClock(Ym2151.ReferenceClockHz)}
                  className={`min-h-[36px] rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition ${
                    opmClockHz === Ym2151.ReferenceClockHz
                      ? 'bg-sky-500/25 text-sky-200 ring-1 ring-sky-500/50'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  4.00 MHz
                </button>
                <button
                  type="button"
                  disabled={!opmEnabled}
                  onClick={() => onChangeOpmClock(Ym2151.StandardClockHz)}
                  className={`min-h-[36px] rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition ${
                    opmClockHz === Ym2151.StandardClockHz
                      ? 'bg-sky-500/25 text-sky-200 ring-1 ring-sky-500/50'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  3.58 MHz
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-800 bg-slate-900/95 px-4 py-2.5 text-xs">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-lg bg-sky-600 px-4 py-2 font-semibold text-white hover:bg-sky-500 sm:min-h-[36px]"
          >
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
}
