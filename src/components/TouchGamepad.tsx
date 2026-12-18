import { Keyboard, Settings } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardMatrix } from '../core/input/KeyboardMatrix';
import {
  DefaultGamepadMapping,
  type GamepadButtonId,
  type GamepadMapping,
} from '../input/gamepadConfig';

interface TouchGamepadProps {
  matrix: KeyboardMatrix;
  mapping?: GamepadMapping;
  overlayMode?: boolean;
  onOpenSettings?: () => void;
  onSwitchToKeyboard?: () => void;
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
    colorClass: 'from-[#5c434a]/95 to-[#3f2e34]/95 border-rose-300/25 text-rose-100/95',
  },
  {
    id: 'b',
    subLabel: 'B',
    colorClass: 'from-[#5c513c]/95 to-[#403828]/95 border-amber-300/25 text-amber-100/95',
  },
  {
    id: 'x',
    subLabel: 'X',
    colorClass: 'from-[#3c4f61]/95 to-[#293746]/95 border-sky-300/25 text-sky-100/95',
  },
  {
    id: 'y',
    subLabel: 'Y',
    colorClass: 'from-[#3a554c]/95 to-[#273b34]/95 border-emerald-300/25 text-emerald-100/95',
  },
];

const LeftShoulderButtons: ReadonlyArray<{ id: 'l1' | 'l2'; name: string }> = [
  { id: 'l1', name: 'L1' },
  { id: 'l2', name: 'L2' },
];

const RightShoulderButtons: ReadonlyArray<{ id: 'r1' | 'r2'; name: string }> = [
  { id: 'r1', name: 'R1' },
  { id: 'r2', name: 'R2' },
];

const UtilityButtonIds: ReadonlyArray<'u1' | 'u2' | 'u3'> = ['u1', 'u2', 'u3'];

export function TouchGamepad({
  matrix,
  mapping = DefaultGamepadMapping,
  overlayMode = false,
  onOpenSettings,
  onSwitchToKeyboard,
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

  const syncSoftwareKeys = useCallback(() => {
    const nextVks = new Set<number>();
    const map = mappingRef.current;
    const dirs = dirStateRef.current;

    if (dirs.up) nextVks.add(map.up.vk);
    if (dirs.down) nextVks.add(map.down.vk);
    if (dirs.left) nextVks.add(map.left.vk);
    if (dirs.right) nextVks.add(map.right.vk);

    for (const btnId of activePointersRef.current.values()) {
      nextVks.add(map[btnId].vk);
    }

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
  }, [mapping, syncSoftwareKeys]);

  useEffect(() => {
    return () => {
      dpadPointerIdRef.current = null;
      activePointersRef.current.clear();
      activeVksRef.current.clear();
      matrix.clearSoftwareKeys();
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

  const renderShoulderButton = (id: 'l1' | 'l2' | 'r1' | 'r2', name: string) => {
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
        className={`pointer-events-auto flex min-h-[36px] min-w-[46px] items-center justify-center gap-1 rounded-lg border px-1.5 py-1 text-xs font-semibold shadow-sm transition sm:min-w-[64px] sm:px-2 ${
          active
            ? 'scale-95 border-sky-300 bg-sky-600/80 text-white'
            : overlayMode
              ? 'border-slate-500/70 bg-slate-800/75 text-slate-200 backdrop-blur'
              : 'border-slate-600/80 bg-slate-800/90 text-slate-200'
        }`}
      >
        <span className="text-[10px] text-slate-400">{name}</span>
        <span className="max-w-[44px] truncate font-mono text-[11px] font-bold">
          {binding.label}
        </span>
      </button>
    );
  };

  return (
    <div
      className={
        overlayMode
          ? 'pointer-events-none flex w-full flex-col gap-2 px-3 pb-2'
          : 'w-full border-t border-slate-800 bg-slate-900/95 px-3 py-2.5 backdrop-blur'
      }
    >
      {/* 上部バー: L1 L2 / 設定 / R1 R2 */}
      <div
        className={`mx-auto flex w-full max-w-2xl items-center justify-between gap-2 ${
          overlayMode ? 'pointer-events-none' : 'mb-2'
        }`}
      >
        <div className="flex items-center gap-1.5">
          {LeftShoulderButtons.map((b) => renderShoulderButton(b.id, b.name))}
        </div>

        {(onSwitchToKeyboard || onOpenSettings) && (
          <div className="pointer-events-auto flex items-center gap-1">
            {onSwitchToKeyboard && (
              <button
                type="button"
                onClick={onSwitchToKeyboard}
                className={`inline-flex min-h-[36px] items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition active:scale-95 ${
                  overlayMode
                    ? 'border-slate-500/70 bg-slate-800/75 text-slate-200 backdrop-blur hover:bg-slate-700/85'
                    : 'border-slate-700 bg-slate-800/90 text-slate-300 hover:bg-slate-700 hover:text-white'
                }`}
                title="ソフトウェアキーボードに切替"
                aria-label="キーボードに切替"
              >
                <Keyboard className="h-3.5 w-3.5 text-sky-400" />
                <span className="hidden sm:inline">キー</span>
              </button>
            )}
            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                className={`inline-flex min-h-[36px] items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition active:scale-95 ${
                  overlayMode
                    ? 'border-slate-500/70 bg-slate-800/75 text-slate-200 backdrop-blur hover:bg-slate-700/85'
                    : 'border-slate-700 bg-slate-800/90 text-slate-300 hover:bg-slate-700 hover:text-white'
                }`}
                title="パッドのキー割り当て設定"
                aria-label="パッド設定"
              >
                <Settings className="h-3.5 w-3.5 text-sky-400" />
                <span>設定</span>
              </button>
            )}
          </div>
        )}

        <div className="flex items-center gap-1.5">
          {RightShoulderButtons.map((b) => renderShoulderButton(b.id, b.name))}
        </div>
      </div>

      {/* メイン操作部: 左 D-Pad / 中央 補助 / 右 4アクション */}
      <div
        className={`mx-auto flex w-full max-w-2xl items-center justify-between gap-2 ${
          overlayMode ? 'pointer-events-none' : ''
        }`}
      >
        {/* 左: 8方向 D-Pad */}
        <div
          ref={dpadRef}
          onPointerDown={handleDpadDown}
          onPointerMove={handleDpadMove}
          onPointerUp={handleDpadUp}
          onPointerCancel={handleDpadUp}
          style={{ touchAction: 'none' }}
          className="pointer-events-auto relative grid h-32 w-32 shrink-0 select-none grid-cols-3 grid-rows-3 rounded-full bg-slate-800/75 p-2 ring-1 ring-slate-600/70 backdrop-blur sm:h-36 sm:w-36"
        >
          <div />
          <div
            className={`flex items-center justify-center rounded-t-lg border text-xs font-bold transition ${
              dirState.up
                ? 'border-sky-300 bg-sky-500/70 text-white'
                : 'border-slate-600/70 bg-slate-700/80 text-slate-200'
            }`}
          >
            {mapping.up.label}
          </div>
          <div />
          <div
            className={`flex items-center justify-center rounded-l-lg border text-xs font-bold transition ${
              dirState.left
                ? 'border-sky-300 bg-sky-500/70 text-white'
                : 'border-slate-600/70 bg-slate-700/80 text-slate-200'
            }`}
          >
            {mapping.left.label}
          </div>
          <div className="flex items-center justify-center bg-slate-700/60">
            <div className="h-3 w-3 rounded-full bg-slate-500/70" />
          </div>
          <div
            className={`flex items-center justify-center rounded-r-lg border text-xs font-bold transition ${
              dirState.right
                ? 'border-sky-300 bg-sky-500/70 text-white'
                : 'border-slate-600/70 bg-slate-700/80 text-slate-200'
            }`}
          >
            {mapping.right.label}
          </div>
          <div />
          <div
            className={`flex items-center justify-center rounded-b-lg border text-xs font-bold transition ${
              dirState.down
                ? 'border-sky-300 bg-sky-500/70 text-white'
                : 'border-slate-600/70 bg-slate-700/80 text-slate-200'
            }`}
          >
            {mapping.down.label}
          </div>
          <div />
        </div>

        {/* 中央: 補助ボタン */}
        <div className="pointer-events-auto flex flex-col items-center gap-1.5">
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
                className={`min-h-[36px] min-w-[68px] max-w-[92px] truncate select-none rounded-full border px-3 py-1.5 text-xs font-semibold transition sm:min-h-[38px] sm:min-w-[74px] ${
                  active
                    ? 'scale-95 border-sky-300 bg-sky-600 text-white'
                    : 'border-slate-600/80 bg-slate-800/85 text-slate-200'
                }`}
              >
                {binding.label}
              </button>
            );
          })}
        </div>

        {/* 右: 4 アクションボタン (落ち着いたグレー基調トーン) */}
        <div className="pointer-events-auto grid h-32 w-32 shrink-0 grid-cols-2 grid-rows-2 gap-2 sm:h-36 sm:w-36">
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
                className={`flex select-none flex-col items-center justify-center rounded-full border bg-gradient-to-b shadow-md transition ${
                  btn.colorClass
                } ${active ? 'scale-90 brightness-125 border-white/60' : ''}`}
              >
                <span className="text-[10px] font-semibold opacity-70">{btn.subLabel}</span>
                <span className="max-w-[52px] truncate text-xs font-bold leading-none">
                  {binding.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
