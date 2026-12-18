import { Gamepad2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardAutoTyper, AutoKeyStroke } from '../core/input/KeyboardAutoTyper';
import type { KeyboardMatrix } from '../core/input/KeyboardMatrix';
import {
  AlphaFlickPads,
  GraphicFlickPads,
  HiraganaFlickPads,
  KanaFlickPads,
  NumFlickPads,
  getFlickOption,
  resolveFlickDirection,
  toHiraganaText,
  type FlickDirection,
  type FlickOption,
  type FlickPadSpec,
  type FlickPageMode,
  type MzInputMode,
} from '../input/flickLayouts';
import { GraphicGlyphIcon } from './GraphicGlyphIcon';
import {
  FlickBreakKey,
  FlickCrKey,
  FlickCtrlKey,
  FlickCursorKeys,
  FlickDelKey,
  FlickInstKey,
  FlickShiftKey,
  FlickTopUtilityKeys,
  FullEditKeys,
  FullFunctionKeys,
  FullMainRows,
  MobileAlphaRows,
  MobileSymbolRows,
  type KeySpec,
  type KeyTone,
  type LayoutMode,
} from '../input/keyboardLayouts';

function LayoutModeIcon({ mode }: { mode: LayoutMode }) {
  if (mode === 'flick') {
    return (
      <svg viewBox="0 0 18 18" className="h-4 w-4 shrink-0" fill="currentColor" aria-hidden="true">
        <rect x="2" y="2" width="3.5" height="3.5" rx="0.8" opacity="0.7" />
        <rect x="7.25" y="2" width="3.5" height="3.5" rx="0.8" opacity="0.9" />
        <rect x="12.5" y="2" width="3.5" height="3.5" rx="0.8" opacity="0.7" />
        <rect x="2" y="7.25" width="3.5" height="3.5" rx="0.8" opacity="0.9" />
        <rect x="7.25" y="7.25" width="3.5" height="3.5" rx="0.8" />
        <rect x="12.5" y="7.25" width="3.5" height="3.5" rx="0.8" opacity="0.9" />
        <rect x="2" y="12.5" width="3.5" height="3.5" rx="0.8" opacity="0.7" />
        <rect x="7.25" y="12.5" width="3.5" height="3.5" rx="0.8" opacity="0.9" />
        <rect x="12.5" y="12.5" width="3.5" height="3.5" rx="0.8" opacity="0.7" />
      </svg>
    );
  }
  if (mode === 'mobile') {
    return (
      <svg
        viewBox="0 0 18 18"
        className="h-4 w-4 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        aria-hidden="true"
      >
        <rect x="2" y="3" width="14" height="12" rx="2" />
        <path d="M4.5 6.5h2M8 6.5h2M11.5 6.5h2M4.5 9.25h2M8 9.25h2M11.5 9.25h2M5.5 12h7" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 18 18"
      className="h-4 w-4 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      aria-hidden="true"
    >
      <rect x="1.5" y="3.5" width="15" height="11" rx="1.5" />
      <path d="M3.5 5.8h4.5M10 5.8h2" strokeLinecap="round" />
      <path d="M3.5 8.5h7M3.5 10.7h7M4.5 12.6h5" strokeLinecap="round" />
      <path d="M13 8.8v3M11.6 10.3h2.8" strokeLinecap="round" />
    </svg>
  );
}

interface SoftwareKeyboardProps {
  matrix?: KeyboardMatrix | null;
  autoKey?: KeyboardAutoTyper;
  fontRom?: Uint8Array | null;
  fontRevision?: string;
  compactByDefault?: boolean;
  highlightedVk?: number;
  onPickKey?: (picked: { vk: number; label: string }) => void;
  onSwitchToGamepad?: () => void;
}

/**
 * MZ-1500 実機キーボード風のキートーン配色。
 */
function getToneClasses(tone: KeyTone | undefined, active: boolean, locked: boolean): string {
  if (tone === 'fn') {
    return active
      ? 'bg-[#1d548e] border-[#96ccf8] text-white translate-y-[1px] shadow-none'
      : 'bg-gradient-to-b from-[#3382cc] to-[#205c9e] border-[#6eb2f0]/75 text-white shadow-[0_2px_0_#10345e] hover:from-[#3d8fd9]';
  }
  if (tone === 'action') {
    return active
      ? 'bg-[#2a303b] border-amber-300 text-amber-200 translate-y-[1px] shadow-none'
      : 'bg-gradient-to-b from-[#49515f] to-[#303642] border-amber-400/55 text-amber-200 shadow-[0_2px_0_#171b22] hover:from-[#535c6b]';
  }
  if (tone === 'danger') {
    return active
      ? 'bg-[#2b262a] border-rose-400 text-rose-200 translate-y-[1px] shadow-none'
      : 'bg-gradient-to-b from-[#4a464e] to-[#333039] border-rose-400/45 text-rose-200 shadow-[0_2px_0_#18151b] hover:from-[#56515b]';
  }
  if (tone === 'modifier') {
    if (locked || active) {
      return 'bg-[#2c3340] border-amber-400/85 text-white translate-y-[1px] shadow-none';
    }
    return 'bg-gradient-to-b from-[#4b5362] to-[#343a47] border-[#677285]/70 text-[#f3f5f8] shadow-[0_2px_0_#191d24] hover:from-[#565f70]';
  }
  return active
    ? 'bg-[#ded2b6] border-amber-400 text-[#11151b] translate-y-[1px] shadow-none'
    : 'bg-gradient-to-b from-[#f4ede0] via-[#eae0c9] to-[#d6cbb0] border-[#fcf8ee]/90 text-[#1a1f28] shadow-[0_2px_0_#7b715c] hover:from-[#faf5eb]';
}

interface ActiveFlickSession {
  pointerId: number;
  pad: FlickPadSpec;
  startX: number;
  startY: number;
  direction: FlickDirection;
}

interface TypedFeedback {
  label: string;
  graphicCode?: number;
}

export function SoftwareKeyboard({
  matrix,
  autoKey,
  fontRom,
  fontRevision = '',
  compactByDefault = false,
  highlightedVk,
  onPickKey,
  onSwitchToGamepad,
}: SoftwareKeyboardProps) {
  const [layoutMode, setLayoutMode] = useState<LayoutMode>(
    compactByDefault ? 'flick' : 'full',
  );
  const [flickPage, setFlickPage] = useState<FlickPageMode>('alpha');
  const [mobilePage, setMobilePage] = useState<'alpha' | 'symbol'>('alpha');
  const [pressedIds, setPressedIds] = useState<ReadonlySet<string>>(() => new Set());
  const [lockedVks, setLockedVks] = useState<ReadonlySet<number>>(() => new Set());
  const [visualMode, setVisualMode] = useState<MzInputMode>('normal');
  const [activeFlick, setActiveFlick] = useState<ActiveFlickSession | null>(null);
  const [lastTypedFeedback, setLastTypedFeedback] = useState<TypedFeedback | null>(null);

  const activePointersRef = useRef<Map<number, { id: string; vk: number }>>(new Map());
  const lockedVksRef = useRef<Set<number>>(new Set());
  const visualModeRef = useRef<MzInputMode>('normal');
  const autoEnteredModeRef = useRef(false);
  const activeFlickRef = useRef<ActiveFlickSession | null>(null);
  const fallbackTimersRef = useRef<number[]>([]);
  const feedbackTimerRef = useRef<number | null>(null);

  const syncPressedState = useCallback(() => {
    const next = new Set<string>();
    for (const entry of activePointersRef.current.values()) {
      next.add(entry.id);
    }
    setPressedIds(next);
  }, []);

  const syncMatrixForVk = useCallback(
    (vk: number) => {
      if (!matrix) {
        return;
      }
      let heldByPointer = false;
      for (const entry of activePointersRef.current.values()) {
        if (entry.vk === vk) {
          heldByPointer = true;
          break;
        }
      }
      const locked = lockedVksRef.current.has(vk);
      matrix.setSoftwareKey(vk, heldByPointer || locked);
    },
    [matrix],
  );

  useEffect(() => {
    return () => {
      activePointersRef.current.clear();
      lockedVksRef.current.clear();
      for (const timerId of fallbackTimersRef.current) {
        window.clearTimeout(timerId);
      }
      fallbackTimersRef.current = [];
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
        feedbackTimerRef.current = null;
      }
      matrix?.clearSoftwareKeys();
    };
  }, [matrix]);

  const showTypedFeedback = useCallback((label: string, graphicCode?: number) => {
    setLastTypedFeedback({ label, graphicCode });
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      feedbackTimerRef.current = null;
      setLastTypedFeedback(null);
    }, 1000);
  }, []);

  const updateVisualMode = useCallback((mode: MzInputMode, autoEntered: boolean) => {
    visualModeRef.current = mode;
    autoEnteredModeRef.current = mode !== 'normal' ? autoEntered : false;
    setVisualMode(mode);
  }, []);

  const enqueueFallbackSequence = useCallback(
    (strokes: readonly AutoKeyStroke[]) => {
      if (!matrix) {
        return;
      }
      strokes.forEach((stroke, index) => {
        const delayMs = index * 70;
        const pressTimer = window.setTimeout(() => {
          if (stroke.shift) {
            matrix.setSoftwareKey(0x10, true);
          }
          if (stroke.ctrl) {
            matrix.setSoftwareKey(0x11, true);
          }
          matrix.setSoftwareKey(stroke.vk, true);
          const releaseTimer = window.setTimeout(() => {
            matrix.setSoftwareKey(stroke.vk, lockedVksRef.current.has(stroke.vk));
            if (stroke.shift) {
              matrix.setSoftwareKey(0x10, lockedVksRef.current.has(0x10));
            }
            if (stroke.ctrl) {
              matrix.setSoftwareKey(0x11, lockedVksRef.current.has(0x11));
            }
          }, 55);
          fallbackTimersRef.current.push(releaseTimer);
        }, delayMs);
        fallbackTimersRef.current.push(pressTimer);
      });
    },
    [matrix],
  );

  const dispatchStrokes = useCallback(
    (strokes: readonly AutoKeyStroke[]) => {
      if (autoKey) {
        autoKey.enqueueKeys(strokes, 2);
      } else {
        enqueueFallbackSequence(strokes);
      }
    },
    [autoKey, enqueueFallbackSequence],
  );

  const selectFlickPage = useCallback((nextPage: FlickPageMode) => {
    setFlickPage(nextPage);
  }, []);

  const emitFlickStroke = useCallback(
    (pad: FlickPadSpec, direction: FlickDirection) => {
      const option = getFlickOption(pad, direction);
      if (onPickKey) {
        if (option.stroke.vk > 0) {
          const pickedLabel = option.stroke.vk === 0x20 ? 'SPACE' : option.label;
          onPickKey({ vk: option.stroke.vk, label: pickedLabel });
        }
        return;
      }

      showTypedFeedback(option.label, option.graphicCode);

      const strokes: AutoKeyStroke[] = [];
      if (option.requiredMode) {
        if (visualModeRef.current !== option.requiredMode) {
          if (option.requiredMode === 'graph') {
            strokes.push({ vk: 0x21 });
          } else if (option.requiredMode === 'hiragana') {
            strokes.push({ vk: 0x22, ctrl: true });
          } else if (option.requiredMode === 'kana') {
            strokes.push({ vk: 0x22 });
          }
          updateVisualMode(option.requiredMode, true);
        }
        strokes.push(option.stroke);
      } else {
        if (option.stroke.vk === 0x21) {
          updateVisualMode('graph', false);
        } else if (option.stroke.vk === 0x09) {
          updateVisualMode('normal', false);
        } else if (option.stroke.vk === 0x22) {
          updateVisualMode('kana', false);
        } else if (autoEnteredModeRef.current && option.stroke.vk !== 0x20) {
          strokes.push({ vk: 0x09 });
          updateVisualMode('normal', false);
        }
        strokes.push(option.stroke);
      }

      dispatchStrokes(strokes);
    },
    [dispatchStrokes, onPickKey, showTypedFeedback, updateVisualMode],
  );

  const isModifierHeldOrLocked = (vk: number): boolean => {
    if (lockedVksRef.current.has(vk)) {
      return true;
    }
    for (const entry of activePointersRef.current.values()) {
      if (entry.vk === vk) {
        return true;
      }
    }
    return false;
  };

  const handleKeyPointerDown = (
    spec: KeySpec,
    e: React.PointerEvent<HTMLButtonElement>,
  ): void => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);

    if (onPickKey) {
      if (spec.vk > 0) {
        const pickedLabel = spec.vk === 0x20 ? 'SPACE' : spec.label;
        onPickKey({ vk: spec.vk, label: pickedLabel });
      }
      return;
    }

    if (spec.sticky) {
      let nowLocked = false;
      if (lockedVksRef.current.has(spec.vk)) {
        lockedVksRef.current.delete(spec.vk);
      } else {
        lockedVksRef.current.add(spec.vk);
        nowLocked = true;
      }
      setLockedVks(new Set(lockedVksRef.current));
      syncMatrixForVk(spec.vk);
      showTypedFeedback(`${spec.label} ${nowLocked ? 'ON' : 'OFF'}`);
      return;
    }

    if (spec.vk === 0x21) {
      updateVisualMode('graph', false);
      showTypedFeedback('GRAPH ON');
    } else if (spec.vk === 0x09) {
      updateVisualMode('normal', false);
      showTypedFeedback(spec.label);
    } else if (spec.vk === 0x22) {
      const nextKanaMode: MzInputMode = isModifierHeldOrLocked(0x11) ? 'hiragana' : 'kana';
      updateVisualMode(nextKanaMode, false);
      showTypedFeedback(nextKanaMode === 'hiragana' ? 'ひらがな' : 'カタカナ');
    } else {
      const shiftActive = isModifierHeldOrLocked(0x10);
      const feedbackGlyph =
        visualModeRef.current === 'graph' && spec.graphicCode !== undefined
          ? spec.graphicCode
          : undefined;
      const baseLabel =
        visualModeRef.current === 'hiragana' && spec.kanaLabel
          ? toHiraganaText(spec.kanaLabel)
          : visualModeRef.current === 'kana' && spec.kanaLabel
            ? spec.kanaLabel
            : shiftActive && spec.shiftLabel
              ? spec.shiftLabel
              : spec.label;
      showTypedFeedback(baseLabel, feedbackGlyph);
    }

    activePointersRef.current.set(e.pointerId, { id: spec.id, vk: spec.vk });
    syncPressedState();
    syncMatrixForVk(spec.vk);
  };

  const handleKeyPointerUp = (e: React.PointerEvent<HTMLButtonElement>): void => {
    const active = activePointersRef.current.get(e.pointerId);
    if (!active) {
      return;
    }
    activePointersRef.current.delete(e.pointerId);
    syncPressedState();
    syncMatrixForVk(active.vk);
  };

  const handleFlickPointerDown = (
    pad: FlickPadSpec,
    e: React.PointerEvent<HTMLButtonElement>,
  ): void => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const session: ActiveFlickSession = {
      pointerId: e.pointerId,
      pad,
      startX: e.clientX,
      startY: e.clientY,
      direction: 'center',
    };
    activeFlickRef.current = session;
    setActiveFlick(session);
  };

  const handleFlickPointerMove = (e: React.PointerEvent<HTMLButtonElement>): void => {
    const session = activeFlickRef.current;
    if (!session || session.pointerId !== e.pointerId) {
      return;
    }
    const nextDir = resolveFlickDirection(
      session.pad,
      e.clientX - session.startX,
      e.clientY - session.startY,
    );
    if (nextDir !== session.direction) {
      const updated: ActiveFlickSession = { ...session, direction: nextDir };
      activeFlickRef.current = updated;
      setActiveFlick(updated);
    }
  };

  const handleFlickPointerUp = (e: React.PointerEvent<HTMLButtonElement>): void => {
    const session = activeFlickRef.current;
    if (!session || session.pointerId !== e.pointerId) {
      return;
    }
    const finalDir = resolveFlickDirection(
      session.pad,
      e.clientX - session.startX,
      e.clientY - session.startY,
    );
    activeFlickRef.current = null;
    setActiveFlick(null);
    emitFlickStroke(session.pad, finalDir);
  };

  const handleFlickPointerCancel = (e: React.PointerEvent<HTMLButtonElement>): void => {
    const session = activeFlickRef.current;
    if (session && session.pointerId === e.pointerId) {
      activeFlickRef.current = null;
      setActiveFlick(null);
    }
  };

  const cycleFlickPage = () => {
    const order: readonly FlickPageMode[] = ['alpha', 'num', 'kana', 'hiragana', 'graphic'];
    const next = order[(order.indexOf(flickPage) + 1) % order.length];
    selectFlickPage(next);
  };

  const graphVisualActive = visualMode === 'graph';
  const kanaVisualActive = visualMode === 'kana';
  const hiraganaVisualActive = visualMode === 'hiragana';

  const renderKeyButton = (spec: KeySpec, extraClass = '') => {
    if (spec.spacer) {
      return (
        <div
          key={spec.id}
          style={{ flexGrow: spec.units ?? 1 }}
          className="pointer-events-none"
        />
      );
    }

    const active = pressedIds.has(spec.id);
    const locked = Boolean(spec.sticky && lockedVks.has(spec.vk));
    const isGraphModeKey = !onPickKey && spec.vk === 0x21 && graphVisualActive;
    const isKanaModeKey = !onPickKey && spec.vk === 0x22 && (kanaVisualActive || hiraganaVisualActive);
    const isHighlightedPick = highlightedVk !== undefined && spec.vk === highlightedVk;
    const displayKanaLabel = spec.kanaLabel
      ? hiraganaVisualActive
        ? toHiraganaText(spec.kanaLabel)
        : spec.kanaLabel
      : '';

    return (
      <button
        key={spec.id}
        type="button"
        onPointerDown={(e) => handleKeyPointerDown(spec, e)}
        onPointerUp={handleKeyPointerUp}
        onPointerCancel={handleKeyPointerUp}
        style={{ flexGrow: spec.units ?? 1, flexBasis: 0, touchAction: 'none' }}
        className={`relative flex h-10 min-w-[28px] select-none flex-col justify-between rounded-md border px-1 py-0.5 text-left transition-transform sm:h-10 sm:px-1.5 ${getToneClasses(
          spec.tone,
          active || isGraphModeKey || isKanaModeKey,
          locked,
        )} ${
          isHighlightedPick
            ? 'ring-2 ring-sky-400 border-sky-300'
            : isGraphModeKey
              ? 'ring-1 ring-sky-400/80'
              : hiraganaVisualActive && spec.vk === 0x22
                ? 'ring-1 ring-pink-400/80'
                : kanaVisualActive && spec.vk === 0x22
                  ? 'ring-1 ring-emerald-400/80'
                  : ''
        } ${extraClass}`}
      >
        <div className="flex w-full items-start justify-between gap-0.5 leading-none">
          <span className="text-[9px] font-semibold opacity-75">
            {spec.shiftLabel ?? ''}
          </span>
          {spec.sticky || spec.vk === 0x21 || spec.vk === 0x22 ? (
            <span
              className={`h-1.5 w-1.5 rounded-full ${locked
                ? spec.vk === 0x10
                  ? 'bg-amber-400 shadow-[0_0_6px_#fbbf24]'
                  : 'bg-sky-400 shadow-[0_0_6px_#38bdf8]'
                : isGraphModeKey
                  ? 'bg-sky-400 shadow-[0_0_6px_#38bdf8]'
                  : hiraganaVisualActive && spec.vk === 0x22
                    ? 'bg-pink-400 shadow-[0_0_6px_#f472b6]'
                    : kanaVisualActive && spec.vk === 0x22
                      ? 'bg-emerald-400 shadow-[0_0_6px_#34d399]'
                      : 'bg-slate-900/35'
                }`}
            />
          ) : (
            <span
              className={`text-[8px] leading-none ${hiraganaVisualActive && displayKanaLabel
                ? 'font-bold text-pink-700'
                : kanaVisualActive && displayKanaLabel
                  ? 'font-bold text-emerald-700'
                  : 'font-semibold opacity-65'
                }`}
            >
              {displayKanaLabel}
            </span>
          )}
        </div>
        <div className="flex w-full items-end justify-between gap-0.5 leading-none">
          <span className="truncate text-[11px] font-bold sm:text-xs">{spec.label}</span>
          {spec.graphicCode !== undefined ? (
            <span
              className={`inline-flex shrink-0 items-center justify-center rounded-[2px] border transition-transform ${spec.graphicIsKanji
                ? graphVisualActive
                  ? 'border-sky-400 bg-[#1d4e80] p-[1px] text-white scale-110'
                  : 'border-transparent p-[1px] text-[#353d47]'
                : graphVisualActive
                  ? 'border-sky-400 bg-[#1d4e80] p-[1.5px] text-white scale-110'
                  : 'border-[#88816f]/80 bg-[#e0d8c3] p-[1.5px] text-[#2f353d]'
                }`}
            >
              <GraphicGlyphIcon
                charCode={spec.graphicCode}
                fontRom={fontRom}
                fontRevision={fontRevision}
                className="h-2.5 w-2.5"
              />
            </span>
          ) : (
            spec.subLabel && (
              <span className="text-[8px] font-semibold opacity-75">{spec.subLabel}</span>
            )
          )}
        </div>
      </button>
    );
  };

  const renderFlickOptionContent = (option: FlickOption, iconClass: string) =>
    option.graphicCode !== undefined ? (
      <GraphicGlyphIcon
        charCode={option.graphicCode}
        fontRom={fontRom}
        fontRevision={fontRevision}
        className={iconClass}
      />
    ) : (
      option.label
    );

  const renderFlickPad = (pad: FlickPadSpec) => {
    const isThisActive = activeFlick?.pad.id === pad.id;
    const activeDir = isThisActive ? activeFlick.direction : null;
    const isHighlightedCenter =
      highlightedVk !== undefined &&
      pad.center.stroke.vk === highlightedVk &&
      !pad.center.stroke.shift &&
      !pad.center.requiredMode;

    const petalClass = (dir: FlickDirection) =>
      `pointer-events-none absolute z-40 flex h-8 w-8 items-center justify-center rounded-md border text-xs font-bold shadow-lg transition-transform ${activeDir === dir
        ? 'scale-110 border-[#9bd1ff] bg-[#246bb3] text-white'
        : 'border-[#8a7f69] bg-[#f4ede0] text-[#1a1f28]'
      }`;

    return (
      <div key={pad.id} className="relative overflow-visible">
        <button
          type="button"
          onPointerDown={(e) => handleFlickPointerDown(pad, e)}
          onPointerMove={handleFlickPointerMove}
          onPointerUp={handleFlickPointerUp}
          onPointerCancel={handleFlickPointerCancel}
          style={{ touchAction: 'none' }}
          className={`flex h-11 w-full select-none flex-col items-center justify-center rounded-md border px-1 transition-transform sm:h-12 ${getToneClasses(
            'alpha',
            isThisActive,
            false,
          )} ${isHighlightedCenter ? 'ring-2 ring-sky-400 border-sky-300' : ''}`}
        >
          <span className="flex items-center justify-center text-sm font-bold leading-none sm:text-base">
            {renderFlickOptionContent(pad.center, 'h-5 w-5 sm:h-5 sm:w-5')}
          </span>
          {pad.hint && (
            <span className="mt-0.5 max-w-full truncate text-[9px] font-medium tracking-tight text-[#5b6270] leading-none">
              {pad.hint}
            </span>
          )}
        </button>

        {isThisActive && (
          <>
            <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-md border text-sm font-bold shadow-lg ${activeDir === 'center'
                  ? 'scale-105 border-[#9bd1ff] bg-[#246bb3] text-white'
                  : 'border-[#8a7f69] bg-[#f4ede0] text-[#1a1f28]'
                  }`}
              >
                {renderFlickOptionContent(pad.center, 'h-5 w-5')}
              </div>
            </div>
            {pad.up && (
              <div className={`${petalClass('up')} -top-8 left-1/2 -translate-x-1/2`}>
                {renderFlickOptionContent(pad.up, 'h-5 w-5')}
              </div>
            )}
            {pad.down && (
              <div className={`${petalClass('down')} -bottom-8 left-1/2 -translate-x-1/2`}>
                {renderFlickOptionContent(pad.down, 'h-5 w-5')}
              </div>
            )}
            {pad.left && (
              <div className={`${petalClass('left')} -left-8 top-1/2 -translate-y-1/2`}>
                {renderFlickOptionContent(pad.left, 'h-5 w-5')}
              </div>
            )}
            {pad.right && (
              <div className={`${petalClass('right')} -right-8 top-1/2 -translate-y-1/2`}>
                {renderFlickOptionContent(pad.right, 'h-5 w-5')}
              </div>
            )}
          </>
        )}
      </div>
    );
  };

  const activeFlickPads =
    flickPage === 'alpha'
      ? AlphaFlickPads
      : flickPage === 'num'
        ? NumFlickPads
        : flickPage === 'kana'
          ? KanaFlickPads
          : flickPage === 'hiragana'
            ? HiraganaFlickPads
            : GraphicFlickPads;

  const flickModeLabel =
    flickPage === 'alpha'
      ? 'Aa'
      : flickPage === 'num'
        ? '123'
        : flickPage === 'kana'
          ? 'カナ'
          : flickPage === 'hiragana'
            ? 'かな'
            : '絵文字';

  return (
    <div className="relative w-full border-t-2 border-[#2a3140] bg-[#141821] px-2 py-1.5 shadow-[0_-6px_20px_rgba(0,0,0,0.45)] sm:px-3 sm:py-2">
      {lastTypedFeedback && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute -top-9 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-amber-400/50 bg-slate-900/95 px-3 py-1 text-xs shadow-lg backdrop-blur-sm"
        >
          <span className="text-[11px] text-slate-400">入力:</span>
          {lastTypedFeedback.graphicCode !== undefined && (
            <GraphicGlyphIcon
              charCode={lastTypedFeedback.graphicCode}
              fontRom={fontRom}
              fontRevision={fontRevision}
              className="h-4 w-4 text-amber-300"
            />
          )}
          <span className="font-mono font-bold text-amber-300">{lastTypedFeedback.label}</span>
        </div>
      )}
      <div className="mx-auto mb-1.5 flex max-w-4xl flex-wrap items-center justify-between gap-1 text-[11px]">
        <div
          role="tablist"
          aria-label="キーボードレイアウト切替"
          className="inline-flex items-center gap-0.5 rounded-full border border-slate-700/80 bg-[#0d1118] p-0.5"
        >
          {(
            [
              { id: 'flick', label: 'フリック' },
              { id: 'mobile', label: 'コンパクト' },
              { id: 'full', label: '実機配列' },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              role="tab"
              aria-selected={layoutMode === mode.id}
              onClick={() => setLayoutMode(mode.id)}
              title={mode.label}
              aria-label={mode.label}
              className={`inline-flex min-h-[34px] min-w-[32px] items-center justify-center gap-1.5 rounded-full px-1.5 py-1 text-xs font-medium transition sm:min-h-[28px] sm:px-2 md:px-2.5 md:text-[11px] ${layoutMode === mode.id
                ? 'bg-[#256bb3]/55 text-[#cfe8ff] ring-1 ring-[#63aef5]/70'
                : 'text-slate-400 hover:text-slate-200'
                }`}
            >
              <LayoutModeIcon mode={mode.id} />
              <span className="hidden md:inline">{mode.label}</span>
            </button>
          ))}
          {onSwitchToGamepad && (
            <>
              <span className="mx-0.5 h-4 w-px bg-slate-700/80" aria-hidden="true" />
              <button
                type="button"
                onClick={onSwitchToGamepad}
                title="ゲームパッドに切替"
                aria-label="ゲームパッドに切替"
                className="inline-flex min-h-[34px] min-w-[32px] items-center justify-center gap-1.5 rounded-full px-1.5 py-1 text-xs font-medium text-slate-400 transition hover:bg-slate-800/80 hover:text-sky-300 sm:min-h-[28px] sm:px-2 md:px-2.5 md:text-[11px]"
              >
                <Gamepad2 className="h-4 w-4 shrink-0" />
                <span className="hidden md:inline">パッド</span>
              </button>
            </>
          )}
        </div>

        {layoutMode === 'flick' && (
          <div
            role="tablist"
            aria-label="フリック入力種別"
            className="inline-flex items-center gap-0.5 rounded-full border border-slate-700/80 bg-[#0d1118] p-0.5"
          >
            {(
              [
                { id: 'alpha', label: 'Aa', title: '英字 (ABC)' },
                { id: 'num', label: '123', title: '数字・記号 (123)' },
                { id: 'kana', label: 'ア', title: 'カタカナ' },
                { id: 'hiragana', label: 'あ', title: 'ひらがな' },
                { id: 'graphic', label: '絵', title: '絵文字・記号 (GRAPH)' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={flickPage === tab.id}
                aria-label={tab.title}
                title={tab.title}
                onClick={() => selectFlickPage(tab.id)}
                className={`inline-flex min-h-[34px] min-w-[30px] items-center justify-center rounded-full px-1.5 py-1 text-xs font-semibold transition sm:min-h-[28px] sm:min-w-[32px] sm:px-2.5 sm:text-[11px] ${flickPage === tab.id
                  ? tab.id === 'hiragana'
                    ? 'bg-pink-500/35 text-pink-100 ring-1 ring-pink-400/75'
                    : 'bg-[#256bb3]/55 text-[#cfe8ff] ring-1 ring-[#63aef5]/70'
                  : 'text-slate-400 hover:text-slate-200'
                  }`}
              >
                {tab.id === 'graphic' ? (
                  <GraphicGlyphIcon
                    charCode={0x53}
                    fontRom={fontRom}
                    fontRevision={fontRevision}
                    className="h-3.5 w-3.5"
                  />
                ) : (
                  tab.label
                )}
              </button>
            ))}
          </div>
        )}

        {layoutMode === 'mobile' && (
          <div
            role="tablist"
            aria-label="コンパクト配列ページ"
            className="inline-flex items-center gap-0.5 rounded-full border border-slate-700/80 bg-[#0d1118] p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mobilePage === 'alpha'}
              onClick={() => setMobilePage('alpha')}
              className={`inline-flex min-h-[34px] items-center rounded-full px-3 py-1 text-xs font-medium transition sm:min-h-[28px] sm:text-[11px] ${mobilePage === 'alpha'
                ? 'bg-[#256bb3]/55 text-[#cfe8ff] ring-1 ring-[#63aef5]/70'
                : 'text-slate-400 hover:text-slate-200'
                }`}
            >
              英数・基本
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobilePage === 'symbol'}
              onClick={() => setMobilePage('symbol')}
              className={`inline-flex min-h-[34px] items-center rounded-full px-3 py-1 text-xs font-medium transition sm:min-h-[28px] sm:text-[11px] ${mobilePage === 'symbol'
                ? 'bg-[#256bb3]/55 text-[#cfe8ff] ring-1 ring-[#63aef5]/70'
                : 'text-slate-400 hover:text-slate-200'
                }`}
            >
              記号・特殊
            </button>
          </div>
        )}

        <div className="hidden items-center gap-2 text-[10px] text-slate-400 sm:flex">
          <span className={lockedVks.has(0x10) ? 'font-semibold text-amber-300' : ''}>
            SHIFT {lockedVks.has(0x10) ? 'ON' : 'OFF'}
          </span>
          <span className={lockedVks.has(0x11) ? 'font-semibold text-sky-300' : ''}>
            CTRL {lockedVks.has(0x11) ? 'ON' : 'OFF'}
          </span>
        </div>
      </div>

      {layoutMode === 'flick' ? (
        <div className="mx-auto flex max-w-md flex-col gap-1.5">
          <div className="flex w-full gap-1">
            {FlickTopUtilityKeys.map((spec) => renderKeyButton(spec, '!h-9 sm:!h-9'))}
          </div>

          <div className="grid grid-cols-5 grid-rows-4 gap-1.5 overflow-visible">
            <button
              type="button"
              onClick={cycleFlickPage}
              className="flex h-11 flex-col items-center justify-center rounded-md border border-[#677285]/70 bg-gradient-to-b from-[#4b5362] to-[#343a47] px-1 text-[#f3f5f8] shadow-[0_2px_0_#191d24] active:translate-y-[1px] active:shadow-none sm:h-12"
              title="文字種切替 (Aa → 123 → カナ → かな → 絵文字)"
            >
              <span className="text-[9px] text-slate-300 leading-none">切替</span>
              <span className="mt-0.5 text-xs font-bold text-amber-200 leading-none">
                {flickModeLabel}
              </span>
            </button>
            {renderFlickPad(activeFlickPads[0])}
            {renderFlickPad(activeFlickPads[1])}
            {renderFlickPad(activeFlickPads[2])}
            {renderKeyButton(FlickInstKey, '!h-11 sm:!h-12')}

            {renderKeyButton(FlickShiftKey, '!h-11 sm:!h-12')}
            {renderFlickPad(activeFlickPads[3])}
            {renderFlickPad(activeFlickPads[4])}
            {renderFlickPad(activeFlickPads[5])}
            {renderKeyButton(FlickDelKey, '!h-11 sm:!h-12')}

            {renderKeyButton(FlickCtrlKey, '!h-11 sm:!h-12')}
            {renderFlickPad(activeFlickPads[6])}
            {renderFlickPad(activeFlickPads[7])}
            {renderFlickPad(activeFlickPads[8])}
            <div className="row-span-2 flex">
              {renderKeyButton(FlickCrKey, '!h-full w-full')}
            </div>

            {renderKeyButton(FlickBreakKey, '!h-11 sm:!h-12')}
            {renderFlickPad(activeFlickPads[9])}
            {renderFlickPad(activeFlickPads[10])}
            {renderFlickPad(activeFlickPads[11])}
          </div>

          <div className="flex w-full gap-1.5">
            {FlickCursorKeys.map((spec) => renderKeyButton(spec, '!h-10'))}
          </div>
        </div>
      ) : layoutMode === 'mobile' ? (
        <div className="mx-auto flex max-w-xl flex-col gap-1">
          {(mobilePage === 'alpha' ? MobileAlphaRows : MobileSymbolRows).map((row, idx) => (
            <div key={idx} className="flex w-full gap-1">
              {row.map((spec) => renderKeyButton(spec, '!h-11 sm:!h-10'))}
            </div>
          ))}
        </div>
      ) : (
        <div className="mx-auto max-w-4xl overflow-x-auto pb-0.5">
          <div className="flex min-w-[660px] flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex w-[44%] gap-1">
                {FullFunctionKeys.map((spec) => renderKeyButton(spec, '!h-7 sm:!h-8'))}
              </div>
              <div className="flex w-[20%] gap-1">
                {FullEditKeys.map((spec) => renderKeyButton(spec, '!h-7 sm:!h-8'))}
              </div>
            </div>

            <div className="flex items-stretch gap-2">
              <div className="flex flex-1 flex-col gap-1">
                {FullMainRows.map((row, idx) => (
                  <div key={idx} className="flex w-full gap-1">
                    {row.map((spec) => renderKeyButton(spec))}
                  </div>
                ))}
              </div>
              <div className="grid w-28 shrink-0 grid-cols-3 grid-rows-3 gap-1 self-end">
                <div />
                {renderKeyButton({ id: 'cur-up', label: '↑', vk: 0x26 })}
                <div />
                {renderKeyButton({ id: 'cur-left', label: '←', vk: 0x25 })}
                <div />
                {renderKeyButton({ id: 'cur-right', label: '→', vk: 0x27 })}
                <div />
                {renderKeyButton({ id: 'cur-down', label: '↓', vk: 0x28 })}
                <div />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
