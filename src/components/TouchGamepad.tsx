import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardMatrix } from '../core/input/KeyboardMatrix';

interface TouchGamepadProps {
  matrix: KeyboardMatrix;
  overlayMode?: boolean;
}

type DirectionMask = {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
};

const VkLeft = 0x25;
const VkUp = 0x26;
const VkRight = 0x27;
const VkDown = 0x28;

interface ActionButtonSpec {
  id: string;
  label: string;
  subLabel?: string;
  vk: number;
  colorClass: string;
}

const ActionButtons: ActionButtonSpec[] = [
  {
    id: 'btn-a',
    label: 'SPACE',
    subLabel: 'A',
    vk: 0x20,
    colorClass: 'from-rose-500/90 to-rose-700/90 border-rose-300/60 text-white',
  },
  {
    id: 'btn-b',
    label: 'Z',
    subLabel: 'B',
    vk: 0x5a,
    colorClass: 'from-amber-500/90 to-amber-700/90 border-amber-300/60 text-white',
  },
  {
    id: 'btn-x',
    label: 'X',
    subLabel: 'X',
    vk: 0x58,
    colorClass: 'from-sky-500/90 to-sky-700/90 border-sky-300/60 text-white',
  },
  {
    id: 'btn-y',
    label: 'CR',
    subLabel: 'Y',
    vk: 0x0d,
    colorClass: 'from-emerald-500/90 to-emerald-700/90 border-emerald-300/60 text-white',
  },
];

const UtilityButtons: Array<{ id: string; label: string; vk: number }> = [
  { id: 'util-f1', label: 'F1', vk: 0x70 },
  { id: 'util-shift', label: 'SHIFT', vk: 0x10 },
  { id: 'util-brk', label: 'BREAK', vk: 0x08 },
];

export function TouchGamepad({ matrix, overlayMode = false }: TouchGamepadProps) {
  const [dirState, setDirState] = useState<DirectionMask>({
    up: false,
    down: false,
    left: false,
    right: false,
  });
  const [pressedBtns, setPressedBtns] = useState<ReadonlySet<string>>(() => new Set());

  const dpadPointerIdRef = useRef<number | null>(null);
  const dpadRef = useRef<HTMLDivElement | null>(null);
  const activeButtonsRef = useRef<Map<number, { id: string; vk: number }>>(new Map());

  const applyDirections = useCallback(
    (dirs: DirectionMask) => {
      matrix.setSoftwareKey(VkUp, dirs.up);
      matrix.setSoftwareKey(VkDown, dirs.down);
      matrix.setSoftwareKey(VkLeft, dirs.left);
      matrix.setSoftwareKey(VkRight, dirs.right);
      setDirState(dirs);
    },
    [matrix],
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

    const angle = Math.atan2(dy, dx); // -PI..PI
    const deg = (angle * 180) / Math.PI;
    return {
      right: deg > -67.5 && deg < 67.5,
      down: deg > 22.5 && deg < 157.5,
      left: deg > 112.5 || deg < -112.5,
      up: deg < -22.5 && deg > -157.5,
    };
  };

  useEffect(() => {
    return () => {
      dpadPointerIdRef.current = null;
      activeButtonsRef.current.clear();
      matrix.clearSoftwareKeys();
    };
  }, [matrix]);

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
    const ids = new Set<string>();
    const vks = new Set<number>();
    for (const entry of activeButtonsRef.current.values()) {
      ids.add(entry.id);
      vks.add(entry.vk);
    }
    setPressedBtns(ids);
    for (const spec of [...ActionButtons, ...UtilityButtons]) {
      matrix.setSoftwareKey(spec.vk, vks.has(spec.vk));
    }
  }, [matrix]);

  const handleBtnDown = (id: string, vk: number, e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    activeButtonsRef.current.set(e.pointerId, { id, vk });
    syncButtonSet();
  };

  const handleBtnUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!activeButtonsRef.current.has(e.pointerId)) {
      return;
    }
    activeButtonsRef.current.delete(e.pointerId);
    syncButtonSet();
  };

  return (
    <div
      className={
        overlayMode
          ? 'pointer-events-none flex w-full items-end justify-between px-3 pb-2'
          : 'w-full border-t border-slate-800 bg-slate-900/95 px-3 py-3 backdrop-blur'
      }
    >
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
            ↑
          </div>
          <div />
          <div
            className={`flex items-center justify-center rounded-l-lg border text-xs font-bold transition ${
              dirState.left
                ? 'border-sky-300 bg-sky-500/70 text-white'
                : 'border-slate-600/70 bg-slate-700/80 text-slate-200'
            }`}
          >
            ←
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
            →
          </div>
          <div />
          <div
            className={`flex items-center justify-center rounded-b-lg border text-xs font-bold transition ${
              dirState.down
                ? 'border-sky-300 bg-sky-500/70 text-white'
                : 'border-slate-600/70 bg-slate-700/80 text-slate-200'
            }`}
          >
            ↓
          </div>
          <div />
        </div>

        {/* 中央: 補助ボタン */}
        <div className="pointer-events-auto flex flex-col items-center gap-1.5">
          {UtilityButtons.map((btn) => {
            const active = pressedBtns.has(btn.id);
            return (
              <button
                key={btn.id}
                type="button"
                onPointerDown={(e) => handleBtnDown(btn.id, btn.vk, e)}
                onPointerUp={handleBtnUp}
                onPointerCancel={handleBtnUp}
                style={{ touchAction: 'none' }}
                className={`min-h-[36px] min-w-[68px] select-none rounded-full border px-3 py-1.5 text-xs font-semibold transition sm:min-h-[38px] sm:min-w-[74px] ${
                  active
                    ? 'scale-95 border-sky-300 bg-sky-600 text-white'
                    : 'border-slate-600/80 bg-slate-800/85 text-slate-200'
                }`}
              >
                {btn.label}
              </button>
            );
          })}
        </div>

        {/* 右: 4 アクションボタン */}
        <div className="pointer-events-auto grid h-32 w-32 shrink-0 grid-cols-2 grid-rows-2 gap-2 sm:h-36 sm:w-36">
          {ActionButtons.map((btn) => {
            const active = pressedBtns.has(btn.id);
            return (
              <button
                key={btn.id}
                type="button"
                onPointerDown={(e) => handleBtnDown(btn.id, btn.vk, e)}
                onPointerUp={handleBtnUp}
                onPointerCancel={handleBtnUp}
                style={{ touchAction: 'none' }}
                className={`flex select-none flex-col items-center justify-center rounded-full border bg-gradient-to-b shadow-md transition ${
                  btn.colorClass
                } ${active ? 'scale-90 brightness-125' : ''}`}
              >
                <span className="text-[10px] font-semibold opacity-80">{btn.subLabel}</span>
                <span className="text-xs font-bold leading-none">{btn.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
