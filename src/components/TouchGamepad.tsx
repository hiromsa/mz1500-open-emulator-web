import { Settings } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Am7jButtons, type Am7jButtonFlags } from '../core/input/Am7jAdapter';
import type { KeyboardMatrix } from '../core/input/KeyboardMatrix';
import {
  DefaultGamepadMapping,
  am7jSignalToMask,
  am7jSignalToShortLabel,
  type GamepadBinding,
  type GamepadButtonId,
  type GamepadMapping,
} from '../input/gamepadConfig';
import type { LayoutMode } from '../input/keyboardLayouts';
import { InputModeSwitcher } from './InputModeSwitcher';

interface TouchGamepadProps {
  matrix: KeyboardMatrix;
  mapping?: GamepadMapping;
  overlayMode?: boolean;
  am7jTouchEnabled?: boolean;
  onAm7jPort1Change?: (flags: Am7jButtonFlags) => void;
  onOpenSettings?: () => void;
  onSelectKeyboardLayout?: (mode: LayoutMode) => void;
}

type DirectionMask = {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
};

interface ActionButtonSpec {
  id: 'a' | 'b' | 'x' | 'y';
  subLabel: string;
  colorClass: string;
}

const ActionButtons: readonly ActionButtonSpec[] = [
  {
    id: 'a',
    subLabel: 'A',
    colorClass: 'from-[#5a424a] to-[#3c2b31] text-rose-100/90',
  },
  {
    id: 'b',
    subLabel: 'B',
    colorClass: 'from-[#5a4e39] to-[#3c3425] text-amber-100/90',
  },
  {
    id: 'x',
    subLabel: 'X',
    colorClass: 'from-[#3a4d5f] to-[#263442] text-sky-100/90',
  },
  {
    id: 'y',
    subLabel: 'Y',
    colorClass: 'from-[#385249] to-[#253731] text-emerald-100/90',
  },
];

const LeftShoulderButtons: ReadonlyArray<{ id: 'l1' | 'l2' | 'l3'; name: string }> = [
  { id: 'l1', name: 'L1' },
  { id: 'l2', name: 'L2' },
  { id: 'l3', name: 'L3' },
];

const RightShoulderButtons: ReadonlyArray<{ id: 'r3' | 'r2' | 'r1'; name: string }> = [
  { id: 'r3', name: 'R3' },
  { id: 'r2', name: 'R2' },
  { id: 'r1', name: 'R1' },
];

const UtilityButtonIds: ReadonlyArray<'u1' | 'u2' | 'u3'> = ['u1', 'u2', 'u3'];

function DirectionGlyph({
  dir,
  label,
  defaultArrow,
  active,
}: {
  dir: 'up' | 'down' | 'left' | 'right';
  label: string;
  defaultArrow: string;
  active: boolean;
}) {
  if (label !== defaultArrow) {
    return (
      <span
        className={`font-mono text-[11px] font-bold leading-none ${
          active ? 'text-sky-200' : 'text-slate-300'
        }`}
      >
        {label}
      </span>
    );
  }

  const rotation =
    dir === 'up' ? 'rotate-0' : dir === 'right' ? 'rotate-90' : dir === 'down' ? 'rotate-180' : '-rotate-90';
  return (
    <svg
      viewBox="0 0 12 12"
      className={`h-3 w-3 transition-colors ${rotation} ${
        active ? 'text-sky-300' : 'text-slate-400'
      }`}
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M6 2.2 10.2 8.8H1.8z" />
    </svg>
  );
}

export function TouchGamepad({
  matrix,
  mapping = DefaultGamepadMapping,
  overlayMode = false,
  am7jTouchEnabled = false,
  onAm7jPort1Change,
  onOpenSettings,
  onSelectKeyboardLayout,
}: TouchGamepadProps) {
  const [dirState, setDirState] = useState<DirectionMask>({
    up: false,
    down: false,
    left: false,
    right: false,
  });
  const [pressedBtns, setPressedBtns] = useState<ReadonlySet<GamepadButtonId>>(() => new Set());

  const dpadPointerIdRef = useRef<number | null>(null);
  const dpadRef = useRef<HTMLDivElement | null>(null);
  const dirStateRef = useRef<DirectionMask>({ up: false, down: false, left: false, right: false });
  const activePointersRef = useRef<Map<number, GamepadButtonId>>(new Map());
  const activeVksRef = useRef<Set<number>>(new Set());
  const mappingRef = useRef(mapping);
  mappingRef.current = mapping;
  const am7jTouchEnabledRef = useRef(am7jTouchEnabled);
  am7jTouchEnabledRef.current = am7jTouchEnabled;
  const onAm7jPort1ChangeRef = useRef(onAm7jPort1Change);
  onAm7jPort1ChangeRef.current = onAm7jPort1Change;

  const syncSoftwareKeys = useCallback(() => {
    const nextVks = new Set<number>();
    const map = mappingRef.current;
    const dirs = dirStateRef.current;

    if (dirs.up) nextVks.add(map.up.vk);
    if (dirs.down) nextVks.add(map.down.vk);
    if (dirs.left) nextVks.add(map.left.vk);
    if (dirs.right) nextVks.add(map.right.vk);

    let am7jFlags = Am7jButtons.None;
    if (am7jTouchEnabledRef.current) {
      if (dirs.up) am7jFlags |= am7jSignalToMask(map.up.am7j);
      if (dirs.down) am7jFlags |= am7jSignalToMask(map.down.am7j);
      if (dirs.left) am7jFlags |= am7jSignalToMask(map.left.am7j);
      if (dirs.right) am7jFlags |= am7jSignalToMask(map.right.am7j);
    }

    for (const btnId of activePointersRef.current.values()) {
      nextVks.add(map[btnId].vk);
      if (am7jTouchEnabledRef.current) {
        am7jFlags |= am7jSignalToMask(map[btnId].am7j);
      }
    }

    onAm7jPort1ChangeRef.current?.(am7jFlags);

    for (const prevVk of activeVksRef.current) {
      if (!nextVks.has(prevVk)) {
        matrix.setSoftwareKey(prevVk, false);
      }
    }
    for (const nextVk of nextVks) {
      matrix.setSoftwareKey(nextVk, true);
    }
    activeVksRef.current = nextVks;
  }, [matrix]);

  useEffect(() => {
    syncSoftwareKeys();
  }, [mapping, am7jTouchEnabled, syncSoftwareKeys]);

  useEffect(() => {
    return () => {
      dpadPointerIdRef.current = null;
      activePointersRef.current.clear();
      activeVksRef.current.clear();
      matrix.clearSoftwareKeys();
      onAm7jPort1ChangeRef.current?.(Am7jButtons.None);
    };
  }, [matrix]);

  const applyDirections = useCallback(
    (dirs: DirectionMask) => {
      dirStateRef.current = dirs;
      setDirState(dirs);
      syncSoftwareKeys();
    },
    [syncSoftwareKeys],
  );

  const computeDirectionsFromPoint = (clientX: number, clientY: number): DirectionMask => {
    const el = dpadRef.current;
    if (!el) {
      return { up: false, down: false, left: false, right: false };
    }
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const deadZone = Math.min(rect.width, rect.height) * 0.14;
    const dist = Math.hypot(dx, dy);
    if (dist < deadZone) {
      return { up: false, down: false, left: false, right: false };
    }

    const angle = Math.atan2(dy, dx);
    const deg = (angle * 180) / Math.PI;
    return {
      right: deg > -67.5 && deg < 67.5,
      down: deg > 22.5 && deg < 157.5,
      left: deg > 112.5 || deg < -112.5,
      up: deg < -22.5 && deg > -157.5,
    };
  };

  const handleDpadDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dpadPointerIdRef.current = e.pointerId;
    applyDirections(computeDirectionsFromPoint(e.clientX, e.clientY));
  };

  const handleDpadMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dpadPointerIdRef.current !== e.pointerId) {
      return;
    }
    e.preventDefault();
    applyDirections(computeDirectionsFromPoint(e.clientX, e.clientY));
  };

  const handleDpadUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dpadPointerIdRef.current !== e.pointerId) {
      return;
    }
    dpadPointerIdRef.current = null;
    applyDirections({ up: false, down: false, left: false, right: false });
  };

  const syncButtonSet = useCallback(() => {
    setPressedBtns(new Set(activePointersRef.current.values()));
    syncSoftwareKeys();
  }, [syncSoftwareKeys]);

  const handleBtnDown = (id: GamepadButtonId, e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointersRef.current.set(e.pointerId, id);
    syncButtonSet();
  };

  const handleBtnUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!activePointersRef.current.has(e.pointerId)) {
      return;
    }
    activePointersRef.current.delete(e.pointerId);
    syncButtonSet();
  };

  const getDisplayLabel = (binding: GamepadBinding) =>
    am7jTouchEnabled && binding.am7j && binding.am7j !== 'none'
      ? am7jSignalToShortLabel(binding.am7j)
      : binding.label;

  const renderShoulderButton = (id: 'l1' | 'l2' | 'l3' | 'r3' | 'r2' | 'r1', name: string) => {
    const active = pressedBtns.has(id);
    const binding = mapping[id];
    return (
      <button
        key={id}
        type="button"
        onPointerDown={(e) => handleBtnDown(id, e)}
        onPointerUp={handleBtnUp}
        onPointerCancel={handleBtnUp}
        style={{ touchAction: 'none' }}
        className={`pointer-events-auto flex min-h-[34px] min-w-0 flex-1 items-center justify-center gap-1 rounded-xl px-1.5 py-1 text-xs font-semibold transition ${
          active
            ? 'translate-y-[1px] bg-[#265f9e] text-white shadow-[inset_0_2px_4px_rgba(0,0,0,0.45)]'
            : overlayMode
              ? 'bg-slate-900/75 text-slate-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_2px_6px_rgba(0,0,0,0.45)] backdrop-blur'
              : 'bg-gradient-to-b from-[#232936] to-[#1a1f29] text-slate-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.07),0_2px_4px_rgba(0,0,0,0.45)]'
        }`}
      >
        <span className="text-[9px] font-medium text-slate-400">{name}</span>
        <span className="truncate font-mono text-[11px] font-bold">{getDisplayLabel(binding)}</span>
      </button>
    );
  };

  return (
    <div
      className={
        overlayMode
          ? 'pointer-events-none flex w-full flex-col gap-1.5 px-2.5 pb-2 sm:px-3'
          : 'w-full bg-[#131720] px-2.5 py-2 shadow-[0_-8px_24px_rgba(0,0,0,0.45)] sm:px-3 sm:py-2.5'
      }
    >
      {/* 上段: 左 入力切替カプセル / 右 設定ボタン */}
      {(onSelectKeyboardLayout || onOpenSettings) && (
        <div
          className={`mx-auto flex w-full max-w-4xl items-center justify-between gap-2 ${
            overlayMode ? 'pointer-events-none' : 'mb-2'
          }`}
        >
          <div>
            {onSelectKeyboardLayout && (
              <InputModeSwitcher
                activeMode="gamepad"
                onSelectKeyboardLayout={onSelectKeyboardLayout}
                onSelectGamepad={() => {}}
                transparentBackdrop={overlayMode}
              />
            )}
          </div>

          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className={`pointer-events-auto inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition active:scale-95 sm:min-h-[28px] sm:text-[11px] ${
                overlayMode
                  ? 'bg-slate-950/70 text-slate-200 shadow-[inset_0_1px_3px_rgba(0,0,0,0.65)] backdrop-blur hover:bg-slate-900'
                  : 'bg-[#0b0e14] text-slate-300 shadow-[inset_0_1px_3px_rgba(0,0,0,0.75)] hover:text-white'
              }`}
              title="パッドのキー・AM7J 割り当て設定"
              aria-label="パッド設定"
            >
              <Settings className="h-3.5 w-3.5 text-sky-400" />
              <span>設定</span>
              {am7jTouchEnabled && (
                <span className="rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold leading-none text-emerald-300">
                  AM7J
                </span>
              )}
            </button>
          )}
        </div>
      )}

      {/* ショルダーバー: L1 L2 L3 / R3 R2 R1 */}
      <div
        className={`mx-auto flex w-full max-w-2xl items-center justify-between gap-3 ${
          overlayMode ? 'pointer-events-none' : 'mb-2'
        }`}
      >
        <div className="grid flex-1 grid-cols-3 gap-1.5">
          {LeftShoulderButtons.map((b) => renderShoulderButton(b.id, b.name))}
        </div>
        <div className="grid flex-1 grid-cols-3 gap-1.5">
          {RightShoulderButtons.map((b) => renderShoulderButton(b.id, b.name))}
        </div>
      </div>

      {/* メイン操作部: 左 D-Pad / 中央 補助 / 右 4アクション */}
      <div
        className={`mx-auto flex w-full max-w-2xl items-center justify-between gap-2 ${
          overlayMode ? 'pointer-events-none' : ''
        }`}
      >
        {/* 左: 一体成型クロス D-Pad (凹型円形クレードル) */}
        <div
          ref={dpadRef}
          onPointerDown={handleDpadDown}
          onPointerMove={handleDpadMove}
          onPointerUp={handleDpadUp}
          onPointerCancel={handleDpadUp}
          style={{ touchAction: 'none' }}
          className={`pointer-events-auto relative flex h-32 w-32 shrink-0 select-none items-center justify-center rounded-full p-3 sm:h-36 sm:w-36 ${
            overlayMode
              ? 'bg-slate-950/70 shadow-[inset_0_2px_8px_rgba(0,0,0,0.75)] backdrop-blur'
              : 'bg-[#0b0e14] shadow-[inset_0_3px_10px_rgba(0,0,0,0.85)]'
          }`}
        >
          {/* 縦棒・横棒のシームレス十字ベース */}
          <div className="relative h-full w-full">
            <div className="absolute inset-x-[32%] inset-y-0 rounded-xl bg-gradient-to-b from-[#2b3242] to-[#1e2430] shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_3px_8px_rgba(0,0,0,0.6)]" />
            <div className="absolute inset-x-0 inset-y-[32%] rounded-xl bg-gradient-to-b from-[#2b3242] to-[#1e2430] shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_3px_8px_rgba(0,0,0,0.6)]" />
            {/* 十字交差部分のつなぎ */}
            <div className="absolute inset-[31%] rounded-md bg-gradient-to-b from-[#29303f] to-[#202633]" />

            {/* 上 */}
            <div
              className={`absolute inset-x-[32%] top-0 flex h-[34%] items-center justify-center rounded-t-xl transition ${
                dirState.up ? 'bg-sky-500/30 shadow-[inset_0_2px_6px_rgba(56,189,248,0.35)]' : ''
              }`}
            >
              <DirectionGlyph dir="up" label={mapping.up.label} defaultArrow="↑" active={dirState.up} />
            </div>
            {/* 下 */}
            <div
              className={`absolute inset-x-[32%] bottom-0 flex h-[34%] items-center justify-center rounded-b-xl transition ${
                dirState.down ? 'bg-sky-500/30 shadow-[inset_0_-2px_6px_rgba(56,189,248,0.35)]' : ''
              }`}
            >
              <DirectionGlyph dir="down" label={mapping.down.label} defaultArrow="↓" active={dirState.down} />
            </div>
            {/* 左 */}
            <div
              className={`absolute inset-y-[32%] left-0 flex w-[34%] items-center justify-center rounded-l-xl transition ${
                dirState.left ? 'bg-sky-500/30 shadow-[inset_2px_0_6px_rgba(56,189,248,0.35)]' : ''
              }`}
            >
              <DirectionGlyph dir="left" label={mapping.left.label} defaultArrow="←" active={dirState.left} />
            </div>
            {/* 右 */}
            <div
              className={`absolute inset-y-[32%] right-0 flex w-[34%] items-center justify-center rounded-r-xl transition ${
                dirState.right ? 'bg-sky-500/30 shadow-[inset_-2px_0_6px_rgba(56,189,248,0.35)]' : ''
              }`}
            >
              <DirectionGlyph dir="right" label={mapping.right.label} defaultArrow="→" active={dirState.right} />
            </div>

            {/* 中央ピボット凹み */}
            <div className="pointer-events-none absolute inset-[38%] rounded-full bg-gradient-to-b from-[#161b24] to-[#232a38] shadow-[inset_0_2px_4px_rgba(0,0,0,0.75)]" />
          </div>
        </div>

        {/* 中央: ラバー調 Start/Select 系ピル補助ボタン */}
        <div className="pointer-events-auto flex flex-col items-center gap-2">
          {UtilityButtonIds.map((id) => {
            const active = pressedBtns.has(id);
            const binding = mapping[id];
            return (
              <button
                key={id}
                type="button"
                onPointerDown={(e) => handleBtnDown(id, e)}
                onPointerUp={handleBtnUp}
                onPointerCancel={handleBtnUp}
                style={{ touchAction: 'none' }}
                className={`min-h-[34px] min-w-[68px] max-w-[92px] truncate select-none rounded-full px-3 py-1 text-[11px] font-semibold tracking-wide transition sm:min-h-[36px] sm:min-w-[76px] ${
                  active
                    ? 'translate-y-[1px] bg-[#265f9e] text-white shadow-[inset_0_2px_4px_rgba(0,0,0,0.5)]'
                    : overlayMode
                      ? 'bg-slate-900/75 text-slate-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_2px_5px_rgba(0,0,0,0.45)] backdrop-blur'
                      : 'bg-gradient-to-b from-[#232936] to-[#1a1f29] text-slate-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.07),0_2px_4px_rgba(0,0,0,0.5)]'
                }`}
              >
                {getDisplayLabel(binding)}
              </button>
            );
          })}
        </div>

        {/* 右: 4 アクションボタン (凹型ベイ＋枠なし立体キャップ) */}
        <div
          className={`pointer-events-auto grid h-32 w-32 shrink-0 grid-cols-2 grid-rows-2 gap-2.5 rounded-[28px] p-2 sm:h-36 sm:w-36 ${
            overlayMode
              ? 'bg-slate-950/65 shadow-[inset_0_2px_8px_rgba(0,0,0,0.7)] backdrop-blur'
              : 'bg-[#0b0e14] shadow-[inset_0_3px_10px_rgba(0,0,0,0.85)]'
          }`}
        >
          {ActionButtons.map((btn) => {
            const active = pressedBtns.has(btn.id);
            const binding = mapping[btn.id];
            return (
              <button
                key={btn.id}
                type="button"
                onPointerDown={(e) => handleBtnDown(btn.id, e)}
                onPointerUp={handleBtnUp}
                onPointerCancel={handleBtnUp}
                style={{ touchAction: 'none' }}
                className={`flex select-none flex-col items-center justify-center rounded-full bg-gradient-to-b transition ${
                  btn.colorClass
                } ${
                  active
                    ? 'scale-95 translate-y-[1px] brightness-125 shadow-[inset_0_3px_6px_rgba(0,0,0,0.65)]'
                    : 'shadow-[inset_0_1px_1px_rgba(255,255,255,0.16),0_3px_6px_rgba(0,0,0,0.6)]'
                }`}
              >
                <span className="text-[9px] font-semibold tracking-wider opacity-65">
                  {btn.subLabel}
                </span>
                <span className="max-w-[48px] truncate text-[11px] font-bold leading-none">
                  {getDisplayLabel(binding)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
