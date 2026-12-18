import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Gamepad2, Keyboard, RotateCcw, X, Zap } from 'lucide-react';
import { resolveHostKey } from '../input/keyMap';
import type { Am7jSignalId, GamepadButtonId } from '../input/gamepadConfig';
import {
  AM7J_SIGNAL_LIST,
  HOST_ACTION_LIST,
  MZ_KEY_CATALOG,
  PHYSICAL_CONTROL_CATALOG,
  PRIMARY_PHYSICAL_CONTROLS,
  RIGHT_STICK_PHYSICAL_CONTROLS,
  VIRTUAL_PAD_BUTTON_LIST,
  clampDeadzone,
  clampRapidFireHz,
  clonePhysicalGamepadSettings,
  createPhysicalPresetSlot,
  findMzKeyLabel,
  type HostControlAction,
  type PhysicalControlBinding,
  type PhysicalControlId,
  type PhysicalControlMeta,
  type PhysicalGamepadPresetId,
  type PhysicalGamepadSettings,
  type PhysicalTarget,
} from '../input/physicalGamepadConfig';
import {
  describeConnectedGamepads,
  getPressedPhysicalControlsForSlot,
  type PhysicalGamepadDescriptor,
} from '../input/webGamepad';

interface PhysicalGamepadModalProps {
  open: boolean;
  settings: PhysicalGamepadSettings;
  onChange: (next: PhysicalGamepadSettings) => void;
  onClose: () => void;
}

type TargetCategory = 'none' | 'virtualPad' | 'key' | 'am7j1' | 'am7j2' | 'host';

function getTargetCategory(target: PhysicalTarget): TargetCategory {
  if (target.kind === 'am7j') {
    return target.port === 1 ? 'am7j1' : 'am7j2';
  }
  return target.kind;
}

function createDefaultTargetForCategory(cat: TargetCategory): PhysicalTarget {
  switch (cat) {
    case 'none':
      return { kind: 'none' };
    case 'virtualPad':
      return { kind: 'virtualPad', button: 'a' };
    case 'key':
      return { kind: 'key', vk: 0x20, label: 'SPACE' };
    case 'am7j1':
      return { kind: 'am7j', port: 1, signal: 'triggerA' };
    case 'am7j2':
      return { kind: 'am7j', port: 2, signal: 'triggerA' };
    case 'host':
      return { kind: 'host', action: 'togglePause' };
  }
}

interface BindingRowProps {
  meta: PhysicalControlMeta;
  binding: PhysicalControlBinding;
  isPressed: boolean;
  isCapturing: boolean;
  onStartCapture: (id: PhysicalControlId) => void;
  onChangeBinding: (id: PhysicalControlId, next: PhysicalControlBinding) => void;
}

function BindingRow({
  meta,
  binding,
  isPressed,
  isCapturing,
  onStartCapture,
  onChangeBinding,
}: BindingRowProps) {
  const category = getTargetCategory(binding.target);
  const canRapidFire = category !== 'none' && category !== 'host';

  const handleCategoryChange = (nextCat: TargetCategory) => {
    onChangeBinding(meta.id, {
      target: createDefaultTargetForCategory(nextCat),
      rapidFire: nextCat === 'none' || nextCat === 'host' ? false : binding.rapidFire,
    });
  };

  const handleValueChange = (rawValue: string) => {
    switch (category) {
      case 'virtualPad':
        onChangeBinding(meta.id, {
          ...binding,
          target: { kind: 'virtualPad', button: rawValue as GamepadButtonId },
        });
        break;
      case 'key': {
        const vk = Number(rawValue) & 0xff;
        const label = findMzKeyLabel(vk);
        if (label) {
          onChangeBinding(meta.id, {
            ...binding,
            target: { kind: 'key', vk, label },
          });
        }
        break;
      }
      case 'am7j1':
      case 'am7j2':
        onChangeBinding(meta.id, {
          ...binding,
          target: {
            kind: 'am7j',
            port: category === 'am7j1' ? 1 : 2,
            signal: rawValue as Am7jSignalId,
          },
        });
        break;
      case 'host':
        onChangeBinding(meta.id, {
          target: { kind: 'host', action: rawValue as HostControlAction },
          rapidFire: false,
        });
        break;
      case 'none':
        break;
    }
  };

  let currentValue = '';
  if (binding.target.kind === 'virtualPad') currentValue = binding.target.button;
  else if (binding.target.kind === 'key') currentValue = String(binding.target.vk);
  else if (binding.target.kind === 'am7j') currentValue = binding.target.signal;
  else if (binding.target.kind === 'host') currentValue = binding.target.action;

  return (
    <div
      className={`flex flex-wrap items-center gap-2 rounded-lg border px-2.5 py-2 transition-colors sm:flex-nowrap ${
        isPressed
          ? 'border-sky-400/70 bg-sky-500/15'
          : 'border-slate-800 bg-slate-950/60'
      }`}
    >
      <div className="flex min-w-[155px] flex-1 items-center gap-2 sm:flex-none sm:w-44">
        <span
          className={`inline-block h-2 w-2 shrink-0 rounded-full ${
            isPressed ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-slate-700'
          }`}
        />
        <span className="truncate text-xs font-medium text-slate-200">{meta.label}</span>
      </div>

      <div className="flex min-w-0 flex-1 items-center gap-1.5">
        <select
          value={category}
          onChange={(e) => handleCategoryChange(e.target.value as TargetCategory)}
          className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-200 focus:border-sky-500 focus:outline-none"
          aria-label={`${meta.label} 割当先種別`}
        >
          <option value="none">未割当</option>
          <option value="virtualPad">仮想パッド</option>
          <option value="key">MZ キー</option>
          <option value="am7j1">AM7J 1P</option>
          <option value="am7j2">AM7J 2P</option>
          <option value="host">本体操作</option>
        </select>

        {category !== 'none' && (
          <select
            value={currentValue}
            onChange={(e) => handleValueChange(e.target.value)}
            className="min-w-0 flex-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-100 focus:border-sky-500 focus:outline-none"
            aria-label={`${meta.label} 割当先項目`}
          >
            {category === 'virtualPad' &&
              VIRTUAL_PAD_BUTTON_LIST.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label}
                </option>
              ))}
            {category === 'key' &&
              MZ_KEY_CATALOG.map((k) => (
                <option key={k.vk} value={String(k.vk)}>
                  {k.label}
                </option>
              ))}
            {(category === 'am7j1' || category === 'am7j2') &&
              AM7J_SIGNAL_LIST.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            {category === 'host' &&
              HOST_ACTION_LIST.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.label}
                </option>
              ))}
          </select>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={() => onStartCapture(meta.id)}
          className={`flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors ${
            isCapturing
              ? 'border-amber-400 bg-amber-500/20 text-amber-200 animate-pulse'
              : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white'
          }`}
          title="PCキーボードを押して MZ キーを割り当て"
        >
          <Keyboard className="h-3 w-3" />
          <span>{isCapturing ? 'キー押下...' : 'キー取得'}</span>
        </button>

        <button
          type="button"
          disabled={!canRapidFire}
          onClick={() =>
            onChangeBinding(meta.id, { ...binding, rapidFire: !binding.rapidFire })
          }
          className={`flex h-7 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors ${
            !canRapidFire
              ? 'cursor-not-allowed border-slate-800 bg-slate-900/40 text-slate-600'
              : binding.rapidFire
                ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-300'
                : 'border-slate-700 bg-slate-800/80 text-slate-400 hover:text-slate-200'
          }`}
          title="連射 ON/OFF"
        >
          <Zap className="h-3 w-3" />
          <span>連射</span>
        </button>
      </div>
    </div>
  );
}

export function PhysicalGamepadModal({
  open,
  settings,
  onChange,
  onClose,
}: PhysicalGamepadModalProps) {
  const [activeSlot, setActiveSlot] = useState<1 | 2>(1);
  const [showRightStick, setShowRightStick] = useState(false);
  const [capturingId, setCapturingId] = useState<PhysicalControlId | null>(null);
  const [connectedPads, setConnectedPads] = useState<PhysicalGamepadDescriptor[]>([]);
  const [pressedControls, setPressedControls] = useState<Set<PhysicalControlId>>(() => new Set());

  // 接続デバイスとリアルタイム押下状態の監視
  useEffect(() => {
    if (!open) {
      setCapturingId(null);
      return;
    }

    let rafId = 0;
    let lastPadsSig = '';
    let lastPressedSig = '';

    const pollLive = () => {
      const pads = describeConnectedGamepads();
      const padsSig = pads.map((p) => `${p.index}:${p.id}`).join('|');
      if (padsSig !== lastPadsSig) {
        lastPadsSig = padsSig;
        setConnectedPads(pads);
      }

      const pressed = getPressedPhysicalControlsForSlot(settings, activeSlot);
      const pressedSig = Array.from(pressed).sort().join(',');
      if (pressedSig !== lastPressedSig) {
        lastPressedSig = pressedSig;
        setPressedControls(pressed);
      }

      rafId = requestAnimationFrame(pollLive);
    };

    pollLive();
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [open, settings, activeSlot]);

  // キー取得モード時のグローバル keydown 捕捉
  useEffect(() => {
    if (!open || !capturingId) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (e.code === 'Escape') {
        setCapturingId(null);
        return;
      }

      const resolved = resolveHostKey(e);
      if (!resolved) return;

      const label = findMzKeyLabel(resolved.virtualKeyCode);
      if (!label) return;

      const next = clonePhysicalGamepadSettings(settings);
      const slot = activeSlot === 1 ? next.slot1 : next.slot2;
      slot[capturingId] = {
        target: { kind: 'key', vk: resolved.virtualKeyCode, label },
        rapidFire: slot[capturingId]?.rapidFire ?? false,
      };
      onChange(next);
      setCapturingId(null);
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => {
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
    };
  }, [open, capturingId, activeSlot, settings, onChange]);

  const activeSlotConfig = activeSlot === 1 ? settings.slot1 : settings.slot2;
  const activeDeviceSetting =
    activeSlot === 1 ? settings.port1DeviceIndex : settings.port2DeviceIndex;

  const pressedLabelList = useMemo(() => {
    return PHYSICAL_CONTROL_CATALOG.filter((m) => pressedControls.has(m.id)).map(
      (m) => m.shortLabel
    );
  }, [pressedControls]);

  if (!open) return null;

  const updateSettings = (mutator: (draft: PhysicalGamepadSettings) => void) => {
    const next = clonePhysicalGamepadSettings(settings);
    mutator(next);
    onChange(next);
  };

  const handleChangeBinding = (id: PhysicalControlId, binding: PhysicalControlBinding) => {
    updateSettings((draft) => {
      const slot = activeSlot === 1 ? draft.slot1 : draft.slot2;
      slot[id] = binding;
    });
  };

  const handleApplyPreset = (preset: PhysicalGamepadPresetId) => {
    updateSettings((draft) => {
      const nextSlot = createPhysicalPresetSlot(preset);
      if (activeSlot === 1) draft.slot1 = nextSlot;
      else draft.slot2 = nextSlot;
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ヘッダー */}
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Gamepad2 className="h-5 w-5 text-sky-400" />
            <div>
              <h2 className="text-sm font-semibold sm:text-base">物理コントローラー設定</h2>
              <p className="text-[11px] text-slate-400">
                Web Gamepad API 入力を仮想パッド・MZキー・AM7J・本体操作へ個別割り当て
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => updateSettings((d) => { d.enabled = !d.enabled; })}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                settings.enabled
                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-700 bg-slate-800 text-slate-400'
              }`}
            >
              {settings.enabled ? '入力 ON' : '入力 OFF'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              aria-label="閉じる"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="space-y-4 overflow-y-auto p-4 text-xs">
          {/* ライブ接続モニター */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    connectedPads.length > 0
                      ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                      : 'bg-slate-600'
                  }`}
                />
                <span className="font-medium text-slate-200">
                  {connectedPads.length > 0
                    ? `接続中のコントローラー: ${connectedPads.length} 台`
                    : 'コントローラー未接続 (接続して任意のボタンを押すと認識します)'}
                </span>
              </div>

              {connectedPads.length > 0 && (
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-[11px] text-slate-400">テスト入力 ({activeSlot}P):</span>
                  {pressedLabelList.length > 0 ? (
                    pressedLabelList.map((lbl) => (
                      <span
                        key={lbl}
                        className="rounded bg-sky-500/25 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-sky-300"
                      >
                        {lbl}
                      </span>
                    ))
                  ) : (
                    <span className="text-[11px] text-slate-500">待機中</span>
                  )}
                </div>
              )}
            </div>

            {connectedPads.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {connectedPads.map((pad) => (
                  <span
                    key={pad.index}
                    className="rounded-md border border-slate-800 bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-slate-300"
                  >
                    #{pad.index}: {pad.id}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* ポートタブ & 使用デバイス選択 */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex rounded-lg border border-slate-800 bg-slate-950 p-0.5">
              {([1, 2] as const).map((slotNum) => (
                <button
                  key={slotNum}
                  type="button"
                  onClick={() => {
                    setCapturingId(null);
                    setActiveSlot(slotNum);
                  }}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    activeSlot === slotNum
                      ? 'bg-sky-500/20 text-sky-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  ポート {slotNum} ({slotNum}P)
                </button>
              ))}
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-300">
              <span>使用デバイス:</span>
              <select
                value={activeDeviceSetting === 'auto' ? 'auto' : String(activeDeviceSetting)}
                onChange={(e) => {
                  const val = e.target.value === 'auto' ? 'auto' : Number(e.target.value);
                  updateSettings((d) => {
                    if (activeSlot === 1) d.port1DeviceIndex = val;
                    else d.port2DeviceIndex = val;
                  });
                }}
                className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
              >
                <option value="auto">自動 ({activeSlot}台目)</option>
                {Array.from({ length: 4 }, (_, idx) => {
                  const pad = connectedPads.find((p) => p.index === idx);
                  return (
                    <option key={idx} value={String(idx)}>
                      #{idx} {pad ? `- ${pad.id.slice(0, 28)}` : '(未接続)'}
                    </option>
                  );
                })}
              </select>
            </label>
          </div>

          {/* 共通設定 (左スティック連動・デッドゾーン・連射速度) */}
          <div className="grid gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3 sm:grid-cols-3">
            <label className="flex cursor-pointer items-center gap-2 sm:col-span-3">
              <input
                type="checkbox"
                checked={settings.linkLeftStick}
                onChange={(e) =>
                  updateSettings((d) => {
                    d.linkLeftStick = e.target.checked;
                  })
                }
                className="h-4 w-4 rounded accent-sky-500"
              />
              <span className="font-medium text-slate-200">
                左アナログスティックを十字キー入力と連動させる
              </span>
            </label>

            <label className="flex flex-col gap-1 sm:col-span-3 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-slate-300">
                スティック感度 (デッドゾーン): {Math.round(settings.deadzone * 100)}%
              </span>
              <input
                type="range"
                min={10}
                max={70}
                step={5}
                value={Math.round(settings.deadzone * 100)}
                onChange={(e) =>
                  updateSettings((d) => {
                    d.deadzone = clampDeadzone(Number(e.target.value) / 100);
                  })
                }
                className="h-5 w-full cursor-pointer accent-sky-400 sm:w-56"
              />
            </label>

            <label className="flex flex-col gap-1 sm:col-span-3 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-slate-300">
                連射速度: {settings.rapidFireHz} Hz (約 {settings.rapidFireHz} 回/秒)
              </span>
              <input
                type="range"
                min={5}
                max={30}
                step={1}
                value={settings.rapidFireHz}
                onChange={(e) =>
                  updateSettings((d) => {
                    d.rapidFireHz = clampRapidFireHz(Number(e.target.value));
                  })
                }
                className="h-5 w-full cursor-pointer accent-emerald-400 sm:w-56"
              />
            </label>
          </div>

          {/* プリセットバー */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-medium text-slate-300">
                {activeSlot}P プリセット適用
              </span>
              {capturingId && (
                <span className="text-[11px] text-amber-300">
                  割り当てる PC キーを押してください (Esc でキャンセル)
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => handleApplyPreset('virtualPad')}
                className="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-slate-700"
              >
                標準 (仮想パッド連動)
              </button>
              <button
                type="button"
                onClick={() => handleApplyPreset('nintendoSwap')}
                className="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-slate-700"
              >
                任天堂配列 (A⇔B / X⇔Y)
              </button>
              <button
                type="button"
                onClick={() => handleApplyPreset('keyboardCursor')}
                className="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-slate-700"
              >
                カーソル + SPACE/Z/X
              </button>
              <button
                type="button"
                onClick={() => handleApplyPreset(activeSlot === 1 ? 'am7j1p' : 'am7j2p')}
                className="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-slate-700"
              >
                AM7J {activeSlot}P
              </button>
              <button
                type="button"
                onClick={() => handleApplyPreset('empty')}
                className="flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-medium text-rose-300 hover:bg-rose-500/20"
              >
                <RotateCcw className="h-3 w-3" />
                <span>すべて解除</span>
              </button>
            </div>
          </div>

          {/* ボタン個別マッピング一覧 */}
          <div className="space-y-1.5">
            {PRIMARY_PHYSICAL_CONTROLS.map((meta) => (
              <BindingRow
                key={meta.id}
                meta={meta}
                binding={activeSlotConfig[meta.id]}
                isPressed={pressedControls.has(meta.id)}
                isCapturing={capturingId === meta.id}
                onStartCapture={(id) =>
                  setCapturingId((prev) => (prev === id ? null : id))
                }
                onChangeBinding={handleChangeBinding}
              />
            ))}

            {/* 右スティック折りたたみセクション */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowRightStick((prev) => !prev)}
                className="flex w-full items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950/50 px-2.5 py-2 text-left text-xs font-medium text-slate-300 hover:bg-slate-800/60"
              >
                {showRightStick ? (
                  <ChevronDown className="h-4 w-4 text-slate-400" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                )}
                <span>右アナログスティック詳細 (R↑ / R↓ / R← / R→)</span>
              </button>

              {showRightStick && (
                <div className="mt-1.5 space-y-1.5">
                  {RIGHT_STICK_PHYSICAL_CONTROLS.map((meta) => (
                    <BindingRow
                      key={meta.id}
                      meta={meta}
                      binding={activeSlotConfig[meta.id]}
                      isPressed={pressedControls.has(meta.id)}
                      isCapturing={capturingId === meta.id}
                      onStartCapture={(id) =>
                        setCapturingId((prev) => (prev === id ? null : id))
                      }
                      onChangeBinding={handleChangeBinding}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-slate-800 px-4 py-2.5 text-[11px] text-slate-400">
          <span>「仮想パッド」を選ぶと現在のパッド設定 (キー/AM7J) に連動します</span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-sky-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-sky-500"
          >
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
}
