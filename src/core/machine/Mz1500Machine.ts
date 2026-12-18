import { Am7jAdapter } from '../input/Am7jAdapter';
import { KeyboardAutoTyper } from '../input/KeyboardAutoTyper';
import { KeyboardMatrix } from '../input/KeyboardMatrix';
import { I8253 } from '../io/I8253';
import { I8255 } from '../io/I8255';
import { PioInterruptSource, TimerInterruptSource } from '../io/InterruptSources';
import { IoPortBus } from '../io/IoPortBus';
import { VideoStatusPort } from '../io/VideoStatusPort';
import { Z80Pio } from '../io/Z80Pio';
import { SioInterruptSource, Z80Sio } from '../io/Z80Sio';
import { CmosRamBoard } from '../memory/CmosRamBoard';
import { Mz1500Memory } from '../memory/Mz1500Memory';
import { RamFileBoard } from '../memory/RamFileBoard';
import { MemoryBankPorts, Mz1500MemoryBus } from '../memory/Z80MemoryBus';
import { PsgPorts, Sn76489An } from '../sound/DcsgChip';
import { Pcm1Bit } from '../sound/Pcm1Bit';
import { SoundMixer } from '../sound/SoundMixer';
import { SoundSystem } from '../sound/SoundSystem';
import { Ym2151, Ym2151Ports } from '../sound/Ym2151';
import { DataRecorder } from '../storage/DataRecorder';
import { FloppyDiskInterface, FloppyInterruptSource } from '../storage/FloppyDiskInterface';
import { FloppyMediaType } from '../storage/FloppyMediaType';
import { Mb8876Fdc } from '../storage/Mb8876Fdc';
import { QuickDisk } from '../storage/QuickDisk';
import { ColorProfileMode, getAbgrColors } from '../video/ScreenColorPalette';
import { TextScreen } from '../video/TextScreen';
import { TextScreenRenderer } from '../video/TextScreenRenderer';
import { VideoWaitController } from '../video/VideoWaitController';
import { Z80Processor } from '../z80/Z80Processor';
import { HardwareConstants } from './HardwareConstants';

export interface RomSet {
  ipl: Uint8Array;
  ext: Uint8Array;
  font: Uint8Array;
}

/**
 * MZ-1500 仮想マシン本体。
 * スキャンライン粒度 (262 lines × 228 T-states = 59736 T-states/frame) で
 * Z80 / メモリ / 8255 / 8253 / Z80 PIO / ビデオ描画 / サウンドを駆動する。
 */
export class Mz1500Machine {
  readonly memory = new Mz1500Memory();
  readonly ppi = new I8255();
  readonly pit = new I8253(HardwareConstants.PitChannel0ClockHz, HardwareConstants.CpuClockHz);
  readonly pio = new Z80Pio();
  readonly keyboard = new KeyboardMatrix();
  readonly am7j = new Am7jAdapter();
  readonly autoKey = new KeyboardAutoTyper(this.keyboard);
  readonly screen = new TextScreen();
  readonly renderer: TextScreenRenderer;
  readonly videoWait: VideoWaitController;
  readonly cpu = new Z80Processor();
  readonly cmosRam = new CmosRamBoard();
  readonly ramFile: RamFileBoard;
  readonly frameBuffer = new Uint8Array(
    HardwareConstants.ScreenWidth * HardwareConstants.ScreenHeight,
  );

  readonly qdSio = new Z80Sio(HardwareConstants.CpuClockHz, 0xf4);
  readonly quickDisk: QuickDisk;
  readonly floppyController = new Mb8876Fdc(HardwareConstants.CpuClockHz);
  readonly floppyInterface: FloppyDiskInterface;
  readonly dataRecorder = new DataRecorder(HardwareConstants.CpuClockHz);

  readonly psgLeft = new Sn76489An(HardwareConstants.CpuClockHz, 8000, 1.0, 0.0);
  readonly psgRight = new Sn76489An(HardwareConstants.CpuClockHz, 8000, 0.0, 1.0);
  readonly beep = new Pcm1Bit(
    HardwareConstants.CpuClockHz,
    8000,
    2 * HardwareConstants.TStatesPerFrame,
  );
  readonly tapeAudio = new Pcm1Bit(
    HardwareConstants.CpuClockHz,
    4000,
    2 * HardwareConstants.TStatesPerFrame,
    0.4,
    0.4,
  );
  readonly opm = new Ym2151(HardwareConstants.CpuClockHz);
  readonly mixer = new SoundMixer();
  sound: SoundSystem;

  private readonly videoStatus = new VideoStatusPort();
  private readonly memoryBus: Mz1500MemoryBus;
  private readonly ioBus: IoPortBus;

  private currentScanline = 0;
  private scanlinePhase = 0;
  private frameStartTStates = 0;
  private nextTempoToggle: number = HardwareConstants.TempoToggleTStates;
  private nextBlinkToggle: number = HardwareConstants.BlinkToggleTStates;
  private blink = false;
  private soundGateEnabled = false;
  private pitOut2 = false;
  private pc2Gate = false;

  frameCount = 0;

  constructor(sampleRateHz = SoundSystem.DefaultSampleRate) {
    this.renderer = new TextScreenRenderer(this.memory, this.screen);
    this.videoWait = new VideoWaitController(this.memory);
    this.ramFile = new RamFileBoard(() => this.cpu.registers.b);

    this.mixer.add(this.psgLeft);
    this.mixer.add(this.psgRight);
    this.mixer.add(this.beep);
    this.mixer.add(this.tapeAudio);
    this.mixer.add(this.opm);
    this.sound = new SoundSystem(this.mixer, HardwareConstants.CpuClockHz, sampleRateHz);

    this.qdSio.setTxClock(0, HardwareConstants.QuickDiskSioClockHz);
    this.qdSio.setRxClock(0, HardwareConstants.QuickDiskSioClockHz);
    this.qdSio.setTxClock(1, HardwareConstants.QuickDiskSioClockHz);
    this.qdSio.setRxClock(1, HardwareConstants.QuickDiskSioClockHz);
    this.quickDisk = new QuickDisk(this.qdSio, HardwareConstants.CpuClockHz);

    for (let d = 0; d < Mb8876Fdc.MaxDrive; d++) {
      this.floppyController.setDriveType(d, FloppyMediaType.Media2DD);
    }
    this.floppyController.setClockProvider(() => this.cpu.tStatesElapsedSinceReset);
    this.floppyInterface = new FloppyDiskInterface(
      this.floppyController,
      HardwareConstants.CpuClockHz,
    );
    this.floppyInterface.setClockProvider(() => this.cpu.tStatesElapsedSinceReset);

    this.dataRecorder.onRemoteChanged = (on) => this.ppi.setMotorRemote(on);
    this.dataRecorder.onEarChanged = (ear) => {
      this.ppi.setEar(ear);
      if (!this.sound.suppressSynthesis) {
        this.tapeAudio.setSignal(ear, this.cpu.tStatesElapsedSinceReset);
      }
    };

    this.videoStatus.setJoystickAdapter(this.am7j, () => this.cpu.tStatesElapsedSinceReset);
    this.memoryBus = new Mz1500MemoryBus(this.memory, this.ppi, this.pit, this.videoStatus);
    this.ioBus = new IoPortBus();
    this.ioBus.register(this.floppyInterface); // D8h-DFh
    this.ioBus.register(new MemoryBankPorts(this.memory)); // E0h-E6h
    this.ioBus.register(this.ramFile); // EAh-EBh (MZ-1R18)
    this.ioBus.register(this.screen); // F0h-F1h
    this.ioBus.register(
      new PsgPorts(
        () => this.psgLeft,
        () => this.psgRight,
      ),
    ); // E9h / F2h / F3h
    this.ioBus.register(new Ym2151Ports(this.opm)); // 0708h / 0709h
    this.ioBus.register(this.qdSio); // F4h-F7h
    this.ioBus.register(this.cmosRam); // F8h-FAh (MZ-1R12)
    this.ioBus.register(this.pio); // FCh-FFh

    this.cpu.memory = this.memoryBus;
    this.cpu.portsSpace = this.ioBus;
    this.cpu.useExtendedPortsSpace = false;

    this.memoryBus.memoryAccessHook = this.videoWait.onMemoryAccess;
    this.videoWait.attachCpu(this.cpu);
    this.opm.setClockProvider(() => this.cpu.tStatesElapsedSinceReset);

    // デイジーチェーン割り込みソース登録 (PIO → QD SIO → FDC → 直結タイマ)
    this.cpu.registerInterruptSource(new PioInterruptSource(this.pio));
    this.cpu.registerInterruptSource(new SioInterruptSource(this.qdSio));
    this.cpu.registerInterruptSource(new FloppyInterruptSource(this.floppyInterface));
    this.cpu.registerInterruptSource(new TimerInterruptSource(() => this.pitOut2 && this.pc2Gate));

    // キーボードマトリクス & Port C 配線 (CMT + BEEP + 割り込みゲート)
    this.ppi.onPortAWritten = (data) => this.keyboard.setColumn(data);
    this.ppi.portBDataSource = () => this.keyboard.getPortBData();
    this.ppi.portCReading = () =>
      this.dataRecorder.advanceTo(this.cpu.tStatesElapsedSinceReset);
    this.ppi.onPortCWritten = (value) => {
      const now = this.cpu.tStatesElapsedSinceReset;
      this.dataRecorder.advanceTo(now);
      this.dataRecorder.writePortC(value);
      this.soundGateEnabled = (value & 0x01) !== 0;
      this.updateBeepSignal(this.pit.getOutput(0), now);
      this.pc2Gate = (value & 0x04) !== 0;
    };

    // 8253 OUT0/1/2 配線
    this.pit.onOutputChanged = (channel, level, tState) => {
      switch (channel) {
        case 0:
          this.updateBeepSignal(level, tState);
          this.pio.setPortAInput(0x10, level ? 0x10 : 0x00);
          break;
        case 1:
          this.pit.writeClockLine(2, level, tState);
          break;
        case 2:
          this.pitOut2 = level;
          this.pio.setPortAInput(0x20, level ? 0x20 : 0x00);
          break;
      }
    };

    this.videoStatus.onGate0Changed = (on) => this.pit.setGate(0, on);

    this.reset();
  }

  get opmEnabled(): boolean {
    return this.opm.enabled;
  }

  setOpmEnabled(enabled: boolean): void {
    if (this.opm.enabled === enabled) {
      return;
    }
    this.opm.enabled = enabled;
    if (enabled) {
      this.opm.initialize(this.sound.sampleRate);
      this.mixer.add(this.opm);
    } else {
      this.mixer.remove(this.opm);
      this.opm.reset();
    }
  }

  setSampleRate(sampleRateHz: number): void {
    if (sampleRateHz <= 0 || this.sound.sampleRate === sampleRateHz) {
      return;
    }
    const masterVolume = this.sound.masterVolume;
    const suppressSynthesis = this.sound.suppressSynthesis;
    this.sound = new SoundSystem(this.mixer, HardwareConstants.CpuClockHz, sampleRateHz);
    this.sound.masterVolume = masterVolume;
    this.sound.suppressSynthesis = suppressSynthesis;
    this.sound.syncTimelineToTState(this.cpu.tStatesElapsedSinceReset);
  }

  setMasterVolume(volume: number): void {
    this.sound.masterVolume = Math.min(1, Math.max(0, volume));
  }

  setPsgVolume(volume: number): void {
    const v = Math.min(1, Math.max(0, volume));
    this.psgLeft.leftGain = v;
    this.psgRight.rightGain = v;
  }

  setBeepVolume(volume: number): void {
    const v = Math.min(1, Math.max(0, volume));
    this.beep.leftGain = v;
    this.beep.rightGain = v;
  }

  setOpmVolume(volume: number): void {
    this.opm.setOutputVolume(volume);
  }

  setTapeVolume(volume: number): void {
    const v = Math.min(1, Math.max(0, volume));
    this.tapeAudio.leftGain = v * 0.4;
    this.tapeAudio.rightGain = v * 0.4;
  }

  get floppyEnabled(): boolean {
    return this.floppyInterface.enabled;
  }

  setFloppyEnabled(enabled: boolean): void {
    this.floppyInterface.enabled = enabled;
  }

  get cmosRamEnabled(): boolean {
    return this.cmosRam.enabled;
  }

  setCmosRamEnabled(enabled: boolean): void {
    this.cmosRam.enabled = enabled;
  }

  get ramFileEnabled(): boolean {
    return this.ramFile.enabled;
  }

  setRamFileEnabled(enabled: boolean): void {
    this.ramFile.enabled = enabled;
  }

  get am7jEnabled(): boolean {
    return this.am7j.enabled;
  }

  setAm7jEnabled(enabled: boolean): void {
    this.am7j.enabled = enabled;
  }

  loadRoms(roms: Partial<RomSet>): void {
    this.memory.loadIplRom(roms.ipl ?? new Uint8Array(0));
    this.memory.loadExtRom(roms.ext ?? new Uint8Array(0));
    this.memory.loadFontRom(roms.font ?? new Uint8Array(0));
  }

  reset(): void {
    this.autoKey.cancel();
    this.memory.reset();
    this.ppi.reset();
    this.pit.reset();
    this.pio.reset();
    this.qdSio.reset();
    this.quickDisk.reset();
    this.floppyInterface.reset();
    this.dataRecorder.reset();
    this.dataRecorder.resetClock();
    this.opm.reset();
    this.keyboard.reset();
    this.am7j.reset();
    this.screen.reset();
    this.cpu.reset();
    this.cmosRam.resetAddress();
    this.ramFile.resetAddress();
    this.frameBuffer.fill(0);

    // 外部クロック線の初期状態 (High)
    this.pit.writeClockLine(1, true, 0);
    this.pit.writeClockLine(2, true, 0);

    this.ppi.setVBlank(false);
    this.ppi.setBlink(false);
    this.videoStatus.hBlank = false;
    this.videoStatus.tempo = false;
    this.blink = false;
    this.soundGateEnabled = false;
    this.pitOut2 = false;
    this.pc2Gate = false;

    this.sound.reset();

    this.frameCount = 0;
    this.currentScanline = 0;
    this.scanlinePhase = 0;
    this.frameStartTStates = 0;
    this.nextTempoToggle = HardwareConstants.TempoToggleTStates;
    this.nextBlinkToggle = HardwareConstants.BlinkToggleTStates;
  }

  runFrame(): void {
    const startFrame = this.frameCount;
    while (this.frameCount === startFrame) {
      if (this.scanlinePhase === 0) {
        this.startCurrentScanline();
      }

      const lineStart =
        this.frameStartTStates + this.currentScanline * HardwareConstants.ClocksPerScanline;
      let target: number;
      if (this.scanlinePhase === 1) {
        target = lineStart + HardwareConstants.HBlankStartClock;
      } else if (this.scanlinePhase === 2) {
        target = lineStart + HardwareConstants.BlankEndClock;
      } else {
        target = lineStart + HardwareConstants.ClocksPerScanline;
      }

      this.cpu.runUntilTState(target);
      this.advanceScanlinePhaseTransitions();
    }
  }

  getFrameState(): {
    currentScanline: number;
    scanlinePhase: number;
    frameStartTStates: number;
    nextTempoToggle: number;
    nextBlinkToggle: number;
    blink: boolean;
    soundGateEnabled: boolean;
    pitOut2: boolean;
    pc2Gate: boolean;
    hBlank: boolean;
    tempo: boolean;
  } {
    return {
      currentScanline: this.currentScanline,
      scanlinePhase: this.scanlinePhase,
      frameStartTStates: this.frameStartTStates,
      nextTempoToggle: this.nextTempoToggle,
      nextBlinkToggle: this.nextBlinkToggle,
      blink: this.blink,
      soundGateEnabled: this.soundGateEnabled,
      pitOut2: this.pitOut2,
      pc2Gate: this.pc2Gate,
      hBlank: this.videoStatus.hBlank,
      tempo: this.videoStatus.tempo,
    };
  }

  setFrameState(s: {
    frameCount: number;
    currentScanline: number;
    scanlinePhase: number;
    frameStartTStates: number;
    nextTempoToggle: number;
    nextBlinkToggle: number;
    blink: boolean;
    soundGateEnabled: boolean;
    pitOut2: boolean;
    pc2Gate: boolean;
    hBlank: boolean;
    tempo: boolean;
  }): void {
    this.frameCount = s.frameCount;
    this.currentScanline = s.currentScanline;
    this.scanlinePhase = s.scanlinePhase;
    this.frameStartTStates = s.frameStartTStates;
    this.nextTempoToggle = s.nextTempoToggle;
    this.nextBlinkToggle = s.nextBlinkToggle;
    this.blink = s.blink;
    this.soundGateEnabled = s.soundGateEnabled;
    this.pitOut2 = s.pitOut2;
    this.pc2Gate = s.pc2Gate;
    this.videoStatus.hBlank = s.hBlank;
    this.videoStatus.tempo = s.tempo;
  }

  /**
   * 320x200 の色番号バッファへポート F1h パレットとカラープロファイルを適用し、
   * Uint32Array (0xAABBGGRR, ImageData 互換) に書き込む。
   */
  writeRgbaPixels(destUint32: Uint32Array, colorProfile: ColorProfileMode): void {
    const colors = getAbgrColors(colorProfile);
    const palette = this.screen.palette;
    const len = this.frameBuffer.length;
    for (let i = 0; i < len; i++) {
      destUint32[i] = colors[palette[this.frameBuffer[i] & 7] & 7];
    }
  }

  private updateBeepSignal(pitOutput: boolean, tState: number): void {
    this.beep.setSignal(pitOutput && this.soundGateEnabled, tState);
  }

  private startCurrentScanline(): void {
    const lineStart =
      this.frameStartTStates + this.currentScanline * HardwareConstants.ClocksPerScanline;
    this.videoWait.beginScanline(lineStart);
    this.videoStatus.hBlank = false;
    if (this.currentScanline < HardwareConstants.DisplayScanlines) {
      this.renderer.renderScanline(this.currentScanline, this.frameBuffer);
    }
    this.scanlinePhase = 1;
  }

  private advanceScanlinePhaseTransitions(): void {
    while (this.scanlinePhase > 0) {
      const lineStart =
        this.frameStartTStates + this.currentScanline * HardwareConstants.ClocksPerScanline;

      if (this.scanlinePhase === 1) {
        const hblankClock = lineStart + HardwareConstants.HBlankStartClock;
        if (this.cpu.tStatesElapsedSinceReset < hblankClock) {
          return;
        }

        this.videoStatus.hBlank = true;
        this.pit.writeClockLine(1, false, hblankClock);
        if (this.currentScanline === HardwareConstants.VBlankStartScanline) {
          this.ppi.setVBlank(true);
        } else if (this.currentScanline === HardwareConstants.VBlankEndScanline) {
          this.ppi.setVBlank(false);
        }
        this.scanlinePhase = 2;
      } else if (this.scanlinePhase === 2) {
        const blankEndClock = lineStart + HardwareConstants.BlankEndClock;
        if (this.cpu.tStatesElapsedSinceReset < blankEndClock) {
          return;
        }

        this.pit.writeClockLine(1, true, blankEndClock);
        this.scanlinePhase = 3;
      } else {
        const lineEndClock = lineStart + HardwareConstants.ClocksPerScanline;
        if (this.cpu.tStatesElapsedSinceReset < lineEndClock) {
          return;
        }

        const lineEndTStates = this.cpu.tStatesElapsedSinceReset;
        this.quickDisk.advanceTo(lineEndTStates);
        this.qdSio.advanceTo(lineEndTStates);
        this.floppyInterface.advanceTo(lineEndTStates);
        this.floppyController.advanceTo(lineEndTStates);
        this.dataRecorder.advanceTo(lineEndTStates);
        this.pit.advanceTo(lineEndTStates);
        this.sound.advanceTo(lineEndTStates);
        this.updateTimingSignals();

        this.currentScanline++;
        this.scanlinePhase = 0;
        if (this.currentScanline >= HardwareConstants.ScanlinesPerFrame) {
          this.currentScanline = 0;
          this.frameCount++;
          this.frameStartTStates += HardwareConstants.TStatesPerFrame;
          this.autoKey.advanceFrame();
          return;
        }
        return;
      }
    }
  }

  private updateTimingSignals(): void {
    const elapsed = this.cpu.tStatesElapsedSinceReset;
    while (elapsed >= this.nextTempoToggle) {
      this.videoStatus.tempo = !this.videoStatus.tempo;
      this.nextTempoToggle += HardwareConstants.TempoToggleTStates;
    }

    while (elapsed >= this.nextBlinkToggle) {
      this.blink = !this.blink;
      this.ppi.setBlink(this.blink);
      this.nextBlinkToggle += HardwareConstants.BlinkToggleTStates;
    }
  }
}
