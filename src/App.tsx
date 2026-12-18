import {
  Bookmark,
  Disc,
  Gamepad2,
  Keyboard,
  Maximize2,
  Menu,
  Minimize2,
  Monitor,
  Pause,
  Play,
  Rewind,
  RotateCcw,
  Settings,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { WebAudioOutput, type AudioOutputState } from './audio/WebAudioOutput';
import { DesktopSettingsMenu } from './components/DesktopSettingsMenu';
import { GamepadSettingsPanel } from './components/GamepadSettingsPanel';
import { HardwareSettingsModal } from './components/HardwareSettingsModal';
import { MediaModal } from './components/MediaModal';
import { MobileToolbarMenu } from './components/MobileToolbarMenu';
import { MztDropDialog } from './components/MztDropDialog';
import { PhysicalGamepadModal } from './components/PhysicalGamepadModal';
import { RomSettingsModal } from './components/RomSettingsModal';
import { SoftwareKeyboard } from './components/SoftwareKeyboard';
import { SoundSettingsModal } from './components/SoundSettingsModal';
import { StateModal } from './components/StateModal';
import { TouchGamepad } from './components/TouchGamepad';
import { HardwareConstants } from './core/machine/HardwareConstants';
import { Mz1500Machine } from './core/machine/Mz1500Machine';
import { Ym2151 } from './core/sound/Ym2151';
import { ColorProfileMode } from './core/video/ScreenColorPalette';
import { loadDefaultOpenRoms } from './emulator/romLoader';
import {
  loadCustomRomsFromStorage,
  resolveEffectiveRomSet,
  type RomCatalogSnapshot,
} from './emulator/romStorage';
import { useCanvasViewport, type AspectMode } from './hooks/useCanvasViewport';
import { useHardwareAndState } from './hooks/useHardwareAndState';
import { useMediaController } from './hooks/useMediaController';
import { useRomCatalog } from './hooks/useRomCatalog';
import type { HostControlAction } from './input/physicalGamepadConfig';
import {
  cloneGamepadMapping,
  hasAnyAm7jBinding,
  loadGamepadMapping,
  saveGamepadMapping,
  type GamepadButtonId,
  type GamepadMapping,
} from './input/gamepadConfig';
import type { LayoutMode } from './input/keyboardLayouts';
import { HostKeyboardSession } from './input/keyMap';

type InputPanelMode = 'none' | 'keyboard' | 'gamepad';

const FrameIntervalMs = 1000 / HardwareConstants.FramesPerSecond;
const AppVersion = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '0.1.0-beta.1';

function detectCompactKeyboardDefault(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  return window.innerWidth < 768;
}

function detectInitialInputPanel(): InputPanelMode {
  if (typeof window === 'undefined') {
    return 'none';
  }
  const isTouch = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  return isTouch || window.innerWidth < 768 ? 'keyboard' : 'none';
}

export function App() {
  const machineRef = useRef<Mz1500Machine | null>(null);
  const audioRef = useRef<WebAudioOutput | null>(null);
  const keyboardSessionRef = useRef<HostKeyboardSession>(new HostKeyboardSession());
  const fullscreenShellRef = useRef<HTMLDivElement | null>(null);
  const fsHeaderHoverRef = useRef(false);
  const fsHideTimerRef = useRef<number | null>(null);

  const [machineReady, setMachineReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const [aspectMode, setAspectMode] = useState<AspectMode>('crt-4-3');
  const [integerSnap, setIntegerSnap] = useState(false);
  const [colorProfile, setColorProfile] = useState<ColorProfileMode>(ColorProfileMode.CrtPhosphor);
  const [inputPanel, setInputPanel] = useState<InputPanelMode>(detectInitialInputPanel);
  const [keyboardLayout, setKeyboardLayout] = useState<LayoutMode>(() =>
    detectCompactKeyboardDefault() ? 'flick' : 'full',
  );
  const [soundModalOpen, setSoundModalOpen] = useState(false);
  const [gamepadSettingsOpen, setGamepadSettingsOpen] = useState(false);
  const [selectedGamepadButton, setSelectedGamepadButton] = useState<GamepadButtonId>('a');
  const [gamepadMapping, setGamepadMapping] = useState<GamepadMapping>(loadGamepadMapping);
  const gamepadMappingRef = useRef(gamepadMapping);
  gamepadMappingRef.current = gamepadMapping;
  const [desktopMenuOpen, setDesktopMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fsHeaderVisible, setFsHeaderVisible] = useState(false);
  const [audioState, setAudioState] = useState<AudioOutputState>('locked');
  const [muted, setMuted] = useState(false);
  const [masterVolume, setMasterVolume] = useState(0.85);
  const [psgVolume, setPsgVolume] = useState(1.0);
  const [beepVolume, setBeepVolume] = useState(1.0);
  const [opmVolume, setOpmVolume] = useState(1.0);
  const [opmEnabled, setOpmEnabled] = useState(true);
  const [opmClockHz, setOpmClockHz] = useState<number>(Ym2151.ReferenceClockHz);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fps, setFps] = useState<number>(0);

  const { stageRef, canvasRef, canvasSize, shortLandscape, renderCanvas } = useCanvasViewport(
    machineRef,
    aspectMode,
    integerSnap,
    colorProfile,
    `${inputPanel}-${gamepadSettingsOpen}-${isFullscreen}`,
  );

  const {
    romCatalog,
    setRomCatalog,
    romModalOpen,
    setRomModalOpen,
    romSummary,
    handleUploadRomFiles,
    handleToggleSlotCustom,
    handleDeleteCustomSlot,
    handleResetAllToOpen,
  } = useRomCatalog(machineRef, audioRef, keyboardSessionRef, renderCanvas);

  const media = useMediaController(machineRef, audioRef, romCatalog, renderCanvas);

  const hwAndState = useHardwareAndState(
    machineRef,
    audioRef,
    canvasRef,
    renderCanvas,
    media.refreshMediaStatus,
  );

  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const modalOpenRef = useRef(false);
  modalOpenRef.current =
    romModalOpen ||
    soundModalOpen ||
    hwAndState.hardwareModalOpen ||
    hwAndState.physicalGamepadModalOpen ||
    hwAndState.stateModalOpen ||
    gamepadSettingsOpen ||
    mobileMenuOpen ||
    media.mediaModalOpen ||
    Boolean(media.pendingMztDrop);

  const hostActionHandlerRef = useRef<(action: HostControlAction) => void>(() => {});

  const audioRunningRef = useRef(false);
  audioRunningRef.current = audioState === 'running' && !muted;

  const syncAudioSuppression = useCallback((state: AudioOutputState, isMuted: boolean) => {
    const machine = machineRef.current;
    if (!machine) {
      return;
    }
    machine.sound.suppressSynthesis = state !== 'running' || isMuted;
  }, []);

  const fullscreenSupported =
    typeof document !== 'undefined' &&
    Boolean(
      document.fullscreenEnabled ||
        (document as unknown as { webkitFullscreenEnabled?: boolean }).webkitFullscreenEnabled,
    );

  const toggleFullscreen = useCallback(async () => {
    if (typeof document === 'undefined') {
      return;
    }
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const active = doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
    try {
      if (active) {
        if (doc.exitFullscreen) {
          await doc.exitFullscreen();
        } else {
          await doc.webkitExitFullscreen?.();
        }
      } else {
        const target = (fullscreenShellRef.current ?? document.documentElement) as HTMLElement & {
          webkitRequestFullscreen?: () => Promise<void> | void;
        };
        if (target.requestFullscreen) {
          await target.requestFullscreen();
        } else {
          await target.webkitRequestFullscreen?.();
        }
      }
    } catch {
      // ブラウザ制約や権限エラー時は静かに無視する
    }
  }, []);

  useEffect(() => {
    const handleFsChange = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      const active = Boolean(doc.fullscreenElement ?? doc.webkitFullscreenElement);
      setIsFullscreen(active);
      setFsHeaderVisible(false);
      fsHeaderHoverRef.current = false;
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
    };
  }, []);

  const clearFsHideTimer = useCallback(() => {
    if (fsHideTimerRef.current !== null) {
      window.clearTimeout(fsHideTimerRef.current);
      fsHideTimerRef.current = null;
    }
  }, []);

  const scheduleFsHeaderHide = useCallback(() => {
    clearFsHideTimer();
    fsHideTimerRef.current = window.setTimeout(() => {
      if (!fsHeaderHoverRef.current && !desktopMenuOpen && !modalOpenRef.current) {
        setFsHeaderVisible(false);
      }
    }, 450);
  }, [clearFsHideTimer, desktopMenuOpen]);

  useEffect(() => {
    if (!isFullscreen) {
      clearFsHideTimer();
      setFsHeaderVisible(false);
      return;
    }

    const handleMouseMove = (e: MouseEvent) => {
      if (e.clientY <= 18) {
        clearFsHideTimer();
        setFsHeaderVisible(true);
      } else if (!fsHeaderHoverRef.current && !desktopMenuOpen && !modalOpenRef.current && e.clientY > 72) {
        if (fsHideTimerRef.current === null) {
          scheduleFsHeaderHide();
        }
      }
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      clearFsHideTimer();
    };
  }, [clearFsHideTimer, desktopMenuOpen, isFullscreen, scheduleFsHeaderHide]);

  const unlockAudioNow = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) {
      return;
    }
    const running = await audio.unlock();
    const state = audio.state;
    setAudioState(state);
    syncAudioSuppression(state, audio.muted);
    if (running && !audio.muted) {
      machineRef.current?.sound.clearOutputBuffer();
    }
  }, [syncAudioSuppression]);

  // 初期化: Open ROM + IndexedDB カスタム ROM + Web Audio + 60Hz ループ
  useEffect(() => {
    let cancelled = false;
    let rafId = 0;

    const audio = new WebAudioOutput();
    audioRef.current = audio;
    const machine = new Mz1500Machine(audio.sampleRate);
    machine.setMasterVolume(masterVolume);
    machine.sound.suppressSynthesis = true;
    machineRef.current = machine;

    audio.onSampleRateReady = (rate) => {
      machine.setSampleRate(rate);
    };
    audio.onStateChange = (state) => {
      setAudioState(state);
      machine.sound.suppressSynthesis = state !== 'running' || audio.muted;
    };
    setAudioState(audio.state);
    setMachineReady(true);

    Promise.all([
      loadDefaultOpenRoms(),
      loadCustomRomsFromStorage(),
      hwAndState.initializeHardwareAndState(machine),
    ])
      .then(([openLoaded, stored]) => {
        if (cancelled) {
          return;
        }
        const initialCatalog: RomCatalogSnapshot = {
          openRoms: openLoaded.roms,
          customRoms: stored.customRoms,
          useCustom: stored.useCustom,
        };
        setRomCatalog(initialCatalog);
        machine.loadRoms(resolveEffectiveRomSet(initialCatalog));
        machine.reset();
        hwAndState.resetRewindHistory(machine);

        let lastTime = performance.now();
        let accumulator = 0;
        let fpsFrames = 0;
        let fpsTimer = lastTime;
        let mediaUiTimer = lastTime;
        let cmosSaveTimer = lastTime;

        const tick = (now: number) => {
          if (cancelled) {
            return;
          }

          const delta = Math.min(100, now - lastTime);
          lastTime = now;

          hwAndState.pollPhysicalGamepadFrame(
            machine,
            gamepadMappingRef.current,
            modalOpenRef.current,
            (action) => hostActionHandlerRef.current(action),
          );

          if (!pausedRef.current) {
            accumulator += delta;
            let steps = 0;
            while (accumulator >= FrameIntervalMs && steps < 3) {
              machine.runFrame();
              hwAndState.recordRewindFrame(machine);
              accumulator -= FrameIntervalMs;
              steps++;
              fpsFrames++;
            }

            // CMT 高速ロード: テープ再生中でモーター回転中のみ非同期フレーム追加実行
            if (
              steps > 0 &&
              media.tapeTurboRef.current &&
              machine.dataRecorder.isRemote &&
              machine.dataRecorder.isPlaying
            ) {
              const prevSuppress = machine.sound.suppressSynthesis;
              machine.sound.suppressSynthesis = true;
              const turboStart = performance.now();
              let turboSteps = 0;
              while (
                turboSteps < 24 &&
                machine.dataRecorder.isRemote &&
                machine.dataRecorder.isPlaying &&
                performance.now() - turboStart < 10
              ) {
                machine.runFrame();
                turboSteps++;
                fpsFrames++;
              }
              machine.sound.suppressSynthesis = prevSuppress;
            }

            if (steps > 0) {
              renderCanvas();
              if (audioRunningRef.current) {
                const samples = machine.sound.drainAll();
                if (samples) {
                  audio.pushSamples(samples);
                }
              } else {
                machine.sound.clearOutputBuffer();
              }
            }
          } else {
            accumulator = 0;
          }

          if (now - mediaUiTimer >= 250) {
            media.pollMediaActivity();
            mediaUiTimer = now;
          }

          if (now - cmosSaveTimer >= 2000) {
            hwAndState.maybePersistCmosRam(machine);
            cmosSaveTimer = now;
          }

          if (now - fpsTimer >= 500) {
            const elapsedSec = (now - fpsTimer) / 1000;
            setFps(pausedRef.current ? 0 : Math.round(fpsFrames / elapsedSec));
            fpsFrames = 0;
            fpsTimer = now;
          }

          rafId = requestAnimationFrame(tick);
        };

        renderCanvas();
        rafId = requestAnimationFrame(tick);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setErrorMessage(err instanceof Error ? err.message : String(err));
        }
      });

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      void audio.dispose();
    };
  }, [
    hwAndState.initializeHardwareAndState,
    hwAndState.maybePersistCmosRam,
    hwAndState.pollPhysicalGamepadFrame,
    hwAndState.recordRewindFrame,
    hwAndState.resetRewindHistory,
    media.pollMediaActivity,
    media.tapeTurboRef,
    renderCanvas,
    setRomCatalog,
  ]);

  // 初回ユーザー操作 (iOS/Android/PC) で Web Audio を自動アンロック
  useEffect(() => {
    const handleFirstGesture = () => {
      if (audioRef.current && audioRef.current.state === 'locked') {
        void unlockAudioNow();
      }
    };
    window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
    window.addEventListener('keydown', handleFirstGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
  }, [unlockAudioNow]);

  // 物理キーボード入力接続
  useEffect(() => {
    const isInputFocused = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) {
        return false;
      }
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const machine = machineRef.current;
      if (!machine || modalOpenRef.current || isInputFocused(e.target)) {
        return;
      }

      if (e.code === 'F12') {
        e.preventDefault();
        machine.reset();
        audioRef.current?.clear();
        keyboardSessionRef.current.clearAll(machine.keyboard);
        renderCanvas();
        return;
      }

      if (e.ctrlKey && !e.altKey && !e.metaKey && (e.code === 'Enter' || e.key === 'Enter')) {
        e.preventDefault();
        keyboardSessionRef.current.clearAll(machine.keyboard);
        void toggleFullscreen();
        return;
      }

      if (e.key === 'F5' || e.code === 'F5') {
        e.preventDefault();
      }

      if (keyboardSessionRef.current.handleKeyDown(machine.keyboard, e)) {
        e.preventDefault();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const machine = machineRef.current;
      if (!machine) {
        return;
      }
      keyboardSessionRef.current.handleKeyUp(machine.keyboard, e);
    };

    const releaseAll = () => {
      const machine = machineRef.current;
      if (!machine) {
        return;
      }
      keyboardSessionRef.current.clearAll(machine.keyboard);
      machine.keyboard.clearSoftwareKeys();
    };

    const handleVisibility = () => {
      if (document.hidden) {
        releaseAll();
        audioRef.current?.clear();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', releaseAll);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', releaseAll);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [renderCanvas, toggleFullscreen]);

  const handleTogglePause = () => {
    setPaused((p) => {
      const next = !p;
      if (next) {
        audioRef.current?.clear();
        machineRef.current?.sound.clearOutputBuffer();
      }
      return next;
    });
  };

  const handleReset = () => {
    const machine = machineRef.current;
    if (!machine) {
      return;
    }
    machine.reset();
    hwAndState.resetRewindHistory(machine);
    audioRef.current?.clear();
    keyboardSessionRef.current.clearAll(machine.keyboard);
    renderCanvas();
  };

  hostActionHandlerRef.current = (action) => {
    switch (action) {
      case 'togglePause':
        handleTogglePause();
        break;
      case 'rewind':
        hwAndState.stepRewind('backward', 12);
        break;
      case 'reset':
        handleReset();
        break;
    }
  };

  const handleToggleMute = async () => {
    const audio = audioRef.current;
    if (!audio) {
      return;
    }
    if (audio.state === 'locked') {
      audio.setMuted(false);
      setMuted(false);
      await unlockAudioNow();
      return;
    }
    const nextMuted = !muted;
    audio.setMuted(nextMuted);
    setMuted(nextMuted);
    syncAudioSuppression(audio.state, nextMuted);
    if (!nextMuted) {
      machineRef.current?.sound.clearOutputBuffer();
    }
  };

  const toggleInputPanel = (target: 'keyboard' | 'gamepad') => {
    setGamepadSettingsOpen(false);
    setInputPanel((curr) => (curr === target ? 'none' : target));
  };

  const switchToKeyboardLayout = (layout: LayoutMode) => {
    setKeyboardLayout(layout);
    setInputPanel('keyboard');
  };

  const gamepadOverlayActive = inputPanel === 'gamepad' && shortLandscape;
  const isAudioSilent = muted || audioState === 'muted' || audioState === 'locked';
  const fsBarOpen = isFullscreen && (fsHeaderVisible || desktopMenuOpen);

  return (
    <div
      ref={fullscreenShellRef}
      className={`safe-area-shell relative flex h-[100dvh] w-full flex-col text-slate-100 select-none ${
        isFullscreen ? 'bg-black' : 'bg-[#0b0f17]'
      }`}
    >
      {/* フルスクリーン時: 画面最上端のホバー／タップ検出ストリップ */}
      {isFullscreen && !fsBarOpen && (
        <div
          onMouseEnter={() => {
            clearFsHideTimer();
            setFsHeaderVisible(true);
          }}
          onPointerDown={() => {
            clearFsHideTimer();
            setFsHeaderVisible(true);
          }}
          className="absolute inset-x-0 top-0 z-30 h-4"
        />
      )}

      {/* トップバー */}
      <header
        onMouseEnter={() => {
          fsHeaderHoverRef.current = true;
          clearFsHideTimer();
        }}
        onMouseLeave={() => {
          fsHeaderHoverRef.current = false;
          if (isFullscreen) {
            scheduleFsHeaderHide();
          }
        }}
        className={`flex shrink-0 items-center justify-between gap-2 px-2.5 py-1 backdrop-blur-md transition-all duration-200 ease-out sm:px-4 sm:py-1.5 ${
          isFullscreen
            ? `absolute inset-x-0 top-0 z-40 bg-slate-900/90 shadow-[0_8px_24px_rgba(0,0,0,0.75)] ${
                fsBarOpen
                  ? 'translate-y-0 opacity-100'
                  : '-translate-y-full pointer-events-none opacity-0'
              }`
            : 'relative z-40 bg-slate-900/90 shadow-[0_2px_10px_rgba(0,0,0,0.45)]'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-500/15 text-sky-400 ring-1 ring-sky-500/30 sm:h-8 sm:w-8">
            <Monitor className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="truncate text-xs font-semibold tracking-wide text-slate-100 sm:text-base">
                MZ-1500 Open Emulator <span className="text-sky-400">Web</span>
              </h1>
              {paused && (
                <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300 sm:hidden">
                  PAUSED
                </span>
              )}
              {muted && (
                <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300 sm:hidden">
                  MUTE
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setRomModalOpen(true)}
              disabled={!romCatalog}
              className="hidden max-w-full items-center gap-1 truncate rounded px-1 py-0.5 -ml-1 text-[11px] text-slate-400 transition hover:text-sky-300 sm:flex"
            >
              <span
                className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${
                  romSummary.isCustomAny ? 'bg-emerald-400' : 'bg-sky-400'
                }`}
              />
              <span className="truncate">{romSummary.label}</span>
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="relative inline-flex h-10 min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#1a202c] px-3 text-xs font-medium text-slate-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_2px_4px_rgba(0,0,0,0.4)] transition hover:bg-[#232b3b] active:scale-95 sm:hidden"
          title="操作・設定メニュー"
          aria-label="メニューを開く"
        >
          <Menu className="h-5 w-5 text-slate-200" />
          {(media.mediaAccessActive || media.hasAnyMediaInserted) && (
            <span
              className={`h-2 w-2 rounded-full ${
                media.mediaAccessActive ? 'bg-amber-400' : 'bg-emerald-400'
              }`}
            />
          )}
        </button>

        <div className="hidden items-center gap-2 sm:flex">
          {/* Media */}
          <button
            type="button"
            onClick={() => media.openMediaModal()}
            disabled={!machineReady}
            className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition active:scale-95 ${
              media.mediaAccessActive
                ? 'bg-amber-500/25 text-amber-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
                : media.hasAnyMediaInserted
                  ? 'bg-emerald-500/20 text-emerald-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] hover:bg-emerald-500/30'
                  : 'bg-[#1a202c] text-slate-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.07),0_2px_4px_rgba(0,0,0,0.4)] hover:bg-[#232b3b]'
            }`}
            title="Quick Disk / Floppy Disk / カセットテープ管理"
          >
            <Disc className="h-3.5 w-3.5 shrink-0 text-sky-400" />
            <span>Media</span>
          </button>

          {/* 入力切替カプセル (Key / Pad) */}
          <div className="inline-flex items-center rounded-full bg-[#0b0e14] p-0.5 shadow-[inset_0_1px_3px_rgba(0,0,0,0.8)]">
            <button
              type="button"
              onClick={() => toggleInputPanel('keyboard')}
              className={`inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-xs font-medium transition ${
                inputPanel === 'keyboard'
                  ? 'bg-[#265f9e] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_1px_3px_rgba(0,0,0,0.45)]'
                  : 'text-slate-300 hover:text-white'
              }`}
              title="ソフトウェアキーボード表示切替"
            >
              <Keyboard className="h-3.5 w-3.5 shrink-0" />
              <span>Key</span>
            </button>
            <button
              type="button"
              onClick={() => toggleInputPanel('gamepad')}
              className={`inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-xs font-medium transition ${
                inputPanel === 'gamepad'
                  ? 'bg-[#265f9e] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_1px_3px_rgba(0,0,0,0.45)]'
                  : 'text-slate-300 hover:text-white'
              }`}
              title="タッチゲームパッド表示切替"
            >
              <Gamepad2 className="h-3.5 w-3.5 shrink-0" />
              <span>Pad</span>
            </button>
          </div>

          {/* 再生操作カプセル (巻き戻し / Pause / Reset) */}
          <div className="inline-flex items-center rounded-full bg-[#0b0e14] p-0.5 shadow-[inset_0_1px_3px_rgba(0,0,0,0.8)]">
            <button
              type="button"
              onClick={() => hwAndState.stepRewind('backward', 12)}
              disabled={!machineReady}
              className="inline-flex h-7 items-center justify-center rounded-full px-2.5 text-slate-200 transition hover:bg-[#1c2333] active:scale-95 disabled:opacity-40"
              title="1 秒巻き戻す"
              aria-label="1 秒巻き戻す"
            >
              <Rewind className="h-3.5 w-3.5 text-amber-400" />
            </button>
            <button
              type="button"
              onClick={handleTogglePause}
              className={`inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-xs font-medium transition active:scale-95 ${
                paused
                  ? 'bg-emerald-500/20 text-emerald-200'
                  : 'text-slate-200 hover:bg-[#1c2333]'
              }`}
              title={paused ? '再開' : '一時停止'}
            >
              {paused ? (
                <Play className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              ) : (
                <Pause className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              )}
              <span className="hidden md:inline">{paused ? 'Resume' : 'Pause'}</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-xs font-medium text-slate-200 transition hover:bg-[#1c2333] active:scale-95"
              title="リセット (F12)"
            >
              <RotateCcw className="h-3.5 w-3.5 text-sky-400" />
              <span className="hidden lg:inline">Reset</span>
            </button>
          </div>

          {/* State & Mute */}
          <div className="inline-flex items-center rounded-full bg-[#0b0e14] p-0.5 shadow-[inset_0_1px_3px_rgba(0,0,0,0.8)]">
            <button
              type="button"
              onClick={hwAndState.openStateModal}
              disabled={!machineReady}
              className="inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-xs font-medium text-slate-200 transition hover:bg-[#1c2333] active:scale-95 disabled:opacity-40"
              title="ステートセーブ / 巻き戻し"
            >
              <Bookmark className="h-3.5 w-3.5 shrink-0 text-sky-400" />
              <span className="hidden md:inline">State</span>
            </button>
            <button
              type="button"
              onClick={() => void handleToggleMute()}
              className={`inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-xs font-medium transition active:scale-95 ${
                audioState === 'locked'
                  ? 'bg-amber-500/25 text-amber-200'
                  : muted
                    ? 'bg-rose-500/25 text-rose-200'
                    : 'text-emerald-300 hover:bg-[#1c2333]'
              }`}
              title={
                audioState === 'locked'
                  ? 'タップして音声を有効化'
                  : muted
                    ? 'ミュート解除'
                    : 'ミュート'
              }
              aria-label="音声切り替え"
            >
              {isAudioSilent ? (
                <VolumeX className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 shrink-0" />
              )}
              {audioState === 'locked' && <span className="text-[11px] font-semibold">音ON</span>}
            </button>
            {fullscreenSupported && (
              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                className={`inline-flex h-7 items-center justify-center rounded-full px-2.5 text-slate-200 transition hover:bg-[#1c2333] active:scale-95 ${
                  isFullscreen ? 'bg-[#265f9e] text-white' : ''
                }`}
                title="フルスクリーン切替 (Ctrl + Enter)"
                aria-label="フルスクリーン切替"
              >
                {isFullscreen ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5 text-sky-400" />
                )}
              </button>
            )}
          </div>

          {/* ⚙ 設定ドロップダウン (ROM / Sound詳細 / 拡張 / 画面表示) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setDesktopMenuOpen((o) => !o)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition active:scale-95 ${
                desktopMenuOpen
                  ? 'bg-[#265f9e] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]'
                  : 'bg-[#1a202c] text-slate-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.07),0_2px_4px_rgba(0,0,0,0.4)] hover:bg-[#232b3b]'
              }`}
              title="ROM・サウンド・拡張ハード・画面設定"
              aria-expanded={desktopMenuOpen}
            >
              <Settings className="h-3.5 w-3.5 text-sky-400" />
              <span>設定</span>
            </button>
            <DesktopSettingsMenu
              open={desktopMenuOpen}
              romLabel={romSummary.label}
              isCustomRom={romSummary.isCustomAny}
              machineReady={machineReady}
              aspectMode={aspectMode}
              integerSnap={integerSnap}
              colorProfile={colorProfile}
              isFullscreen={isFullscreen}
              fullscreenSupported={fullscreenSupported}
              onClose={() => setDesktopMenuOpen(false)}
              onOpenRomSettings={() => setRomModalOpen(true)}
              onOpenSoundSettings={() => setSoundModalOpen(true)}
              onOpenHardwareSettings={() => hwAndState.setHardwareModalOpen(true)}
              onOpenPhysicalGamepadSettings={() => hwAndState.setPhysicalGamepadModalOpen(true)}
              onToggleAspectMode={() =>
                setAspectMode((m) => (m === 'crt-4-3' ? 'pixel-1-1' : 'crt-4-3'))
              }
              onToggleIntegerSnap={() => setIntegerSnap((s) => !s)}
              onToggleColorProfile={() =>
                setColorProfile((c) =>
                  c === ColorProfileMode.CrtPhosphor
                    ? ColorProfileMode.RawDigital
                    : ColorProfileMode.CrtPhosphor,
                )
              }
              onToggleFullscreen={() => void toggleFullscreen()}
            />
          </div>
        </div>
      </header>

      {/* メインディスプレイ領域 */}
      <main
        onDragOver={media.handleStageDragOver}
        onDragLeave={media.handleStageDragLeave}
        onDrop={(e) => void media.handleStageDrop(e)}
        className={`relative flex min-h-0 flex-1 flex-col items-center justify-center ${
          isFullscreen ? 'bg-black p-2' : 'p-0.5 sm:p-3'
        }`}
      >
        {media.isDraggingMedia && (
          <div className="pointer-events-none absolute inset-3 z-30 flex items-center justify-center rounded-2xl border-2 border-dashed border-sky-400 bg-slate-950/80 backdrop-blur-sm">
            <p className="rounded-xl bg-slate-900/95 px-4 py-2 text-sm font-semibold text-sky-200 ring-1 ring-sky-500/50">
              ドロップしてメディア挿入 (.qdf / .d88 / .mzt)
            </p>
          </div>
        )}
        {errorMessage ? (
          <div className="max-w-md rounded-xl border border-rose-500/40 bg-rose-950/50 p-4 text-sm text-rose-200">
            <p className="font-semibold text-rose-100">起動エラー</p>
            <p className="mt-1 break-all text-xs text-rose-300">{errorMessage}</p>
          </div>
        ) : (
          <div ref={stageRef} className="flex h-full w-full min-h-0 items-center justify-center">
            <div
              onDoubleClick={() => {
                if (fullscreenSupported && window.matchMedia?.('(pointer: fine)').matches) {
                  void toggleFullscreen();
                }
              }}
              className={`relative flex items-center justify-center bg-black ${
                isFullscreen
                  ? 'rounded-none p-0'
                  : 'rounded-xl p-0.5 shadow-[0_0_40px_rgba(0,0,0,0.75)] ring-1 ring-slate-700/70 sm:p-1.5'
              }`}
            >
              <canvas
                ref={canvasRef}
                width={HardwareConstants.ScreenWidth}
                height={HardwareConstants.ScreenHeight}
                style={{
                  width: `${canvasSize.width}px`,
                  height: `${canvasSize.height}px`,
                }}
                className="mz-pixel-canvas block rounded bg-black"
              />
            </div>
          </div>
        )}

        {/* 横画面モバイル向けオーバーレイゲームパッド */}
        {gamepadOverlayActive && !gamepadSettingsOpen && machineReady && machineRef.current && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20">
            <TouchGamepad
              matrix={machineRef.current.keyboard}
              mapping={gamepadMapping}
              overlayMode
              am7jEnabled={hwAndState.hwPrefs.am7jEnabled}
              onAm7jPort1Change={(flags) => {
                hwAndState.touchAm7jPort1Ref.current = flags;
              }}
              onOpenSettings={() => setGamepadSettingsOpen(true)}
              onSelectKeyboardLayout={switchToKeyboardLayout}
            />
          </div>
        )}

        {/* パッドキー割り当て設定 (画面上半分にインライン表示) */}
        {gamepadSettingsOpen && (
          <div className="absolute inset-0 z-20">
            <GamepadSettingsPanel
              mapping={gamepadMapping}
              selectedButton={selectedGamepadButton}
              am7jEnabled={hwAndState.hwPrefs.am7jEnabled}
              onToggleAm7jEnabled={() =>
                hwAndState.updateHwPrefs({ am7jEnabled: !hwAndState.hwPrefs.am7jEnabled })
              }
              onOpenPhysicalGamepadSettings={() => {
                hwAndState.setPhysicalGamepadModalOpen(true);
              }}
              onSelectButton={setSelectedGamepadButton}
              onChangeMapping={(next) => {
                setGamepadMapping(next);
                saveGamepadMapping(next);
                if (hasAnyAm7jBinding(next) && !hwAndState.hwPrefs.am7jEnabled) {
                  hwAndState.updateHwPrefs({ am7jEnabled: true });
                }
              }}
              onClose={() => setGamepadSettingsOpen(false)}
            />
          </div>
        )}
      </main>

      {/* 下部仮想入力ドック */}
      {machineReady &&
        machineRef.current &&
        (inputPanel === 'keyboard' || gamepadSettingsOpen) && (
          <SoftwareKeyboard
            matrix={gamepadSettingsOpen ? null : machineRef.current.keyboard}
            autoKey={gamepadSettingsOpen ? undefined : machineRef.current.autoKey}
            fontRom={machineRef.current.memory.fontRom}
            fontRevision={
              romCatalog
                ? `${romCatalog.useCustom.font}-${romCatalog.customRoms.font?.fileName ?? ''}-${romCatalog.customRoms.font?.size ?? 0}`
                : 'open'
            }
            layoutMode={keyboardLayout}
            onChangeLayoutMode={setKeyboardLayout}
            highlightedVk={
              gamepadSettingsOpen && gamepadMapping[selectedGamepadButton].kind === 'key'
                ? gamepadMapping[selectedGamepadButton].vk
                : undefined
            }
            highlightedAm7j={
              gamepadSettingsOpen && gamepadMapping[selectedGamepadButton].kind === 'am7j'
                ? gamepadMapping[selectedGamepadButton].signal
                : undefined
            }
            onPickKey={
              gamepadSettingsOpen
                ? ({ vk, label }) => {
                    const next: GamepadMapping = {
                      ...cloneGamepadMapping(gamepadMapping),
                      [selectedGamepadButton]: { kind: 'key', vk, label },
                    };
                    setGamepadMapping(next);
                    saveGamepadMapping(next);
                  }
                : undefined
            }
            onPickAm7j={
              gamepadSettingsOpen
                ? ({ signal, label }) => {
                    const next: GamepadMapping = {
                      ...cloneGamepadMapping(gamepadMapping),
                      [selectedGamepadButton]: { kind: 'am7j', signal, label },
                    };
                    setGamepadMapping(next);
                    saveGamepadMapping(next);
                    if (!hwAndState.hwPrefs.am7jEnabled) {
                      hwAndState.updateHwPrefs({ am7jEnabled: true });
                    }
                  }
                : undefined
            }
            onSwitchToGamepad={
              gamepadSettingsOpen ? undefined : () => setInputPanel('gamepad')
            }
          />
        )}
      {machineReady &&
        machineRef.current &&
        inputPanel === 'gamepad' &&
        !gamepadOverlayActive &&
        !gamepadSettingsOpen && (
          <TouchGamepad
            matrix={machineRef.current.keyboard}
            mapping={gamepadMapping}
            am7jEnabled={hwAndState.hwPrefs.am7jEnabled}
            onAm7jPort1Change={(flags) => {
              hwAndState.touchAm7jPort1Ref.current = flags;
            }}
            onOpenSettings={() => setGamepadSettingsOpen(true)}
            onSelectKeyboardLayout={switchToKeyboardLayout}
          />
        )}

      {/* ステータスフッタ (PC・幅広時のみ表示) */}
      <footer
        className={`shrink-0 items-center justify-between gap-2 border-t border-slate-800/80 bg-slate-900/75 px-3 py-1 text-[10px] text-slate-400 sm:px-4 sm:text-[11px] ${
          isFullscreen ? 'hidden' : 'hidden sm:flex'
        }`}
      >
        <span className="truncate">
          v{AppVersion} ·{' '}
          {audioState === 'locked'
            ? '画面タップで音声有効化'
            : muted
              ? 'ミュート中'
              : `OPM ${opmEnabled ? 'ON' : 'OFF'}`}
        </span>
        <span className="shrink-0 font-mono text-slate-300">
          {paused ? 'PAUSED' : `${fps} FPS`} · {canvasSize.width}×{canvasSize.height}
        </span>
      </footer>

      {romCatalog && (
        <RomSettingsModal
          open={romModalOpen}
          catalog={romCatalog}
          onClose={() => setRomModalOpen(false)}
          onUploadFiles={handleUploadRomFiles}
          onToggleSlotCustom={handleToggleSlotCustom}
          onDeleteCustomSlot={handleDeleteCustomSlot}
          onResetAllToOpen={handleResetAllToOpen}
        />
      )}

      {media.mediaModalOpen && (
        <MediaModal
          open={media.mediaModalOpen}
          initialTab={media.mediaModalTab}
          status={media.mediaStatus}
          tapeTurbo={media.tapeTurbo}
          tapeVolume={media.tapeVolume}
          feedback={media.mediaFeedback}
          onClose={() => media.setMediaModalOpen(false)}
          onInsertQuickDiskFile={(file) => void media.handleInsertQuickDiskFile(file)}
          onCreateBlankQuickDisk={media.handleCreateBlankQuickDisk}
          onEjectQuickDisk={media.handleEjectQuickDisk}
          onToggleQuickDiskProtect={media.handleToggleQuickDiskProtect}
          onDownloadQuickDiskQdf={media.handleDownloadQuickDiskQdf}
          onDownloadQuickDiskMzt={media.handleDownloadQuickDiskMzt}
          onBootQuickDisk={media.handleBootQuickDisk}
          onToggleFloppyEnabled={media.handleToggleFloppyEnabled}
          onInsertFloppyFile={(drive, file) => void media.handleInsertFloppyFile(drive, file)}
          onSelectFloppyBank={media.handleSelectFloppyBank}
          onCreateBlankFloppy={media.handleCreateBlankFloppy}
          onEjectFloppy={media.handleEjectFloppy}
          onToggleFloppyProtect={media.handleToggleFloppyProtect}
          onDownloadFloppyD88={media.handleDownloadFloppyD88}
          onConvertToBootableD88={(drive, file) => void media.handleConvertToBootableD88(drive, file)}
          onBootFloppy={media.handleBootFloppy}
          onInsertTapeFile={(file) => void media.handleInsertTapeFile(file)}
          onEjectTape={media.handleEjectTape}
          onRewindTape={media.handleRewindTape}
          onToggleTapeTurbo={media.setTapeTurbo}
          onChangeTapeVolume={(v) => {
            media.setTapeVolume(v);
            machineRef.current?.setTapeVolume(v);
          }}
          onDownloadRecordedMzt={media.handleDownloadRecordedMzt}
          onClearRecordedMzt={media.handleClearRecordedMzt}
          onTypeBootCommand={media.handleTypeBootCommand}
        />
      )}

      <MztDropDialog
        pending={media.pendingMztDrop}
        fdEnabled={media.mediaStatus.fdEnabled}
        onClose={() => media.setPendingMztDrop(null)}
        onSelect={media.handleConfirmMztDrop}
      />

      <SoundSettingsModal
        open={soundModalOpen}
        muted={muted}
        masterVolume={masterVolume}
        psgVolume={psgVolume}
        beepVolume={beepVolume}
        opmVolume={opmVolume}
        opmEnabled={opmEnabled}
        opmClockHz={opmClockHz}
        onClose={() => setSoundModalOpen(false)}
        onToggleMute={() => void handleToggleMute()}
        onChangeMasterVolume={(v) => {
          setMasterVolume(v);
          machineRef.current?.setMasterVolume(v);
        }}
        onChangePsgVolume={(v) => {
          setPsgVolume(v);
          machineRef.current?.setPsgVolume(v);
        }}
        onChangeBeepVolume={(v) => {
          setBeepVolume(v);
          machineRef.current?.setBeepVolume(v);
        }}
        onChangeOpmVolume={(v) => {
          setOpmVolume(v);
          machineRef.current?.setOpmVolume(v);
        }}
        onToggleOpmEnabled={(enabled) => {
          setOpmEnabled(enabled);
          machineRef.current?.setOpmEnabled(enabled);
        }}
        onChangeOpmClock={(hz) => {
          setOpmClockHz(hz);
          machineRef.current?.opm.setChipClock(hz);
        }}
      />
      <HardwareSettingsModal
        open={hwAndState.hardwareModalOpen}
        prefs={hwAndState.hwPrefs}
        physicalGamepadEnabled={hwAndState.physicalGamepadSettings.enabled}
        onClose={() => hwAndState.setHardwareModalOpen(false)}
        onOpenPadAm7jSettings={() => {
          setGamepadSettingsOpen(true);
        }}
        onOpenPhysicalGamepadSettings={() => {
          hwAndState.setPhysicalGamepadModalOpen(true);
        }}
        onUpdatePrefs={hwAndState.updateHwPrefs}
        onClearCmosRam={hwAndState.handleClearCmosRam}
        onDownloadCmosRam={hwAndState.handleDownloadCmosRam}
        onUploadCmosRam={(file) => void hwAndState.handleUploadCmosRam(file)}
        onClearRamFile={hwAndState.handleClearRamFile}
      />
      <PhysicalGamepadModal
        open={hwAndState.physicalGamepadModalOpen}
        settings={hwAndState.physicalGamepadSettings}
        onChange={hwAndState.updatePhysicalGamepadSettings}
        onClose={() => hwAndState.setPhysicalGamepadModalOpen(false)}
      />
      <StateModal
        open={hwAndState.stateModalOpen}
        slots={hwAndState.saveSlots}
        rewindEnabled={hwAndState.rewindUi.enabled}
        rewindCount={hwAndState.rewindUi.count}
        rewindCursorIndex={hwAndState.rewindUi.cursorIndex}
        rewindCanStepBackward={hwAndState.rewindUi.canStepBackward}
        rewindCanStepForward={hwAndState.rewindUi.canStepForward}
        rewindCurrentFrame={hwAndState.rewindUi.currentFrame}
        rewindMemoryBytes={hwAndState.rewindUi.memoryBytes}
        feedback={hwAndState.stateFeedback}
        onClose={() => hwAndState.setStateModalOpen(false)}
        onToggleRewindEnabled={hwAndState.toggleRewindEnabled}
        onRewindStepBackward={(steps) => hwAndState.stepRewind('backward', steps)}
        onRewindStepForward={(steps) => hwAndState.stepRewind('forward', steps)}
        onSaveSlot={(slotId) => void hwAndState.handleSaveSlot(slotId)}
        onLoadSlot={(slotId) => void hwAndState.handleLoadSlot(slotId)}
        onDeleteSlot={(slotId) => void hwAndState.handleDeleteSlot(slotId)}
        onExportStateFile={hwAndState.handleExportStateFile}
        onImportStateFile={(file) => void hwAndState.handleImportStateFile(file)}
      />
      <MobileToolbarMenu
        open={mobileMenuOpen}
        appVersion={AppVersion}
        fps={fps}
        canvasWidth={canvasSize.width}
        canvasHeight={canvasSize.height}
        romLabel={romSummary.label}
        isCustomRom={romSummary.isCustomAny}
        machineReady={machineReady}
        hasAnyMediaInserted={media.hasAnyMediaInserted}
        mediaAccessActive={media.mediaAccessActive}
        inputPanel={inputPanel}
        paused={paused}
        audioState={audioState}
        muted={muted}
        opmEnabled={opmEnabled}
        aspectMode={aspectMode}
        integerSnap={integerSnap}
        colorProfile={colorProfile}
        onClose={() => setMobileMenuOpen(false)}
        onOpenMedia={() => media.openMediaModal()}
        onToggleInputPanel={toggleInputPanel}
        onTogglePause={handleTogglePause}
        onToggleMute={() => void handleToggleMute()}
        onOpenRomSettings={() => setRomModalOpen(true)}
        onOpenSoundSettings={() => setSoundModalOpen(true)}
        onOpenHardwareSettings={() => hwAndState.setHardwareModalOpen(true)}
        onOpenPhysicalGamepadSettings={() => hwAndState.setPhysicalGamepadModalOpen(true)}
        onOpenStateModal={hwAndState.openStateModal}
        onQuickRewind={() => hwAndState.stepRewind('backward', 12)}
        onReset={handleReset}
        onToggleAspectMode={() =>
          setAspectMode((m) => (m === 'crt-4-3' ? 'pixel-1-1' : 'crt-4-3'))
        }
        onToggleIntegerSnap={() => setIntegerSnap((s) => !s)}
        onToggleColorProfile={() =>
          setColorProfile((c) =>
            c === ColorProfileMode.CrtPhosphor
              ? ColorProfileMode.RawDigital
              : ColorProfileMode.CrtPhosphor,
          )
        }
      />
    </div>
  );
}

export default App;
