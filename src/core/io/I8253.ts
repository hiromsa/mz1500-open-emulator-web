import type { MemoryMappedDevice } from './IoDevices';

const ModeTable = [0, 1, 2, 3, 4, 5, 2, 3] as const;

export interface PitCounterState {
  controlRegister: number;
  mode: number;
  countRegister: number;
  count: number;
  delayClocks: number;
  latch: number;
  countLatched: boolean;
  lowReadPending: boolean;
  highReadPending: boolean;
  lowWritePending: boolean;
  highWritePending: boolean;
  started: boolean;
  gate: boolean;
  prevClockLine: boolean;
  out: boolean;
}

export interface I8253State {
  lastTState: number;
  clockAccumulator: number;
  knownT: number;
  counters: [PitCounterState, PitCounterState, PitCounterState];
}

class PitCounter {
  controlRegister = 0x34;
  mode = 3;
  countRegister = 0;
  count = 0x10000;
  delayClocks = 0;
  latch = 0;
  countLatched = false;
  lowReadPending = false;
  highReadPending = false;
  lowWritePending = false;
  highWritePending = false;
  started = false;
  gate = true;
  prevClockLine = false;
  out = true;

  reset(): void {
    this.controlRegister = 0x34;
    this.mode = 3;
    this.countRegister = 0;
    this.count = 0x10000;
    this.delayClocks = 0;
    this.latch = 0;
    this.countLatched = false;
    this.lowReadPending = false;
    this.highReadPending = false;
    this.lowWritePending = false;
    this.highWritePending = false;
    this.started = false;
    this.gate = true;
    this.prevClockLine = false;
    this.out = true;
  }
}

/**
 * Intel 8253 PIT (E004h-E007h)。
 * ch0: BEEP 音源 (894.9 kHz 定クロック)、ch1: BLANK 立ち下がり駆動、ch2: OUT1 分周→INT。
 */
export class I8253 implements MemoryMappedDevice {
  private readonly counters: [PitCounter, PitCounter, PitCounter] = [
    new PitCounter(),
    new PitCounter(),
    new PitCounter(),
  ];
  private readonly pulsesPerTState: number;

  private lastTState = 0;
  private clockAccumulator = 0;
  private knownT = 0;

  onOutputChanged: ((channel: number, level: boolean, tState: number) => void) | null = null;

  constructor(channel0ClockHz: number, cpuClockHz: number) {
    this.pulsesPerTState = channel0ClockHz / cpuClockHz;
  }

  exportState(): I8253State {
    return {
      lastTState: this.lastTState,
      clockAccumulator: this.clockAccumulator,
      knownT: this.knownT,
      counters: [
        { ...this.counters[0] },
        { ...this.counters[1] },
        { ...this.counters[2] },
      ],
    };
  }

  importState(s: I8253State): void {
    this.lastTState = s.lastTState;
    this.clockAccumulator = s.clockAccumulator;
    this.knownT = s.knownT;
    for (let i = 0; i < 3; i++) {
      Object.assign(this.counters[i], s.counters[i]);
    }
  }

  handlesAddress(address: number): boolean {
    const addr = address & 0xffff;
    return addr >= 0xe004 && addr <= 0xe007;
  }

  reset(): void {
    for (const c of this.counters) {
      c.reset();
    }
    this.lastTState = 0;
    this.clockAccumulator = 0;
    this.knownT = 0;
  }

  getOutput(channel: number): boolean {
    return this.counters[channel].out;
  }

  setGate(channel: number, on: boolean): void {
    const counter = this.counters[channel];
    const previous = counter.gate;
    counter.gate = on;
    if (previous && !on) {
      if (counter.mode !== 1 && counter.mode !== 5) {
        counter.started = false;
      }
      if (counter.mode === 2 || counter.mode === 3) {
        this.setOutput(channel, true, this.knownT);
      }
    } else if (!previous && on) {
      if (counter.mode !== 0 && counter.mode !== 4) {
        counter.delayClocks = 1;
      }
      counter.started = true;
      if (counter.mode === 1) {
        this.setOutput(channel, false, this.knownT);
      }
    }
  }

  advanceTo(tState: number): void {
    if (tState <= this.lastTState) {
      return;
    }

    const startAccumulator = this.clockAccumulator;
    this.clockAccumulator += (tState - this.lastTState) * this.pulsesPerTState;
    const pulses = Math.trunc(this.clockAccumulator);
    this.clockAccumulator -= pulses;
    const startT = this.lastTState;
    this.lastTState = tState;
    this.knownT = tState;

    const counter = this.counters[0];
    if (!counter.started || !counter.gate) {
      return;
    }

    for (let i = 0; i < pulses; i++) {
      const pulseT = startT + (i + 1 - startAccumulator) / this.pulsesPerTState;
      this.inputPulse(0, counter, pulseT);
    }
  }

  writeClockLine(channel: number, level: boolean, tState: number): void {
    const counter = this.counters[channel];
    const previous = counter.prevClockLine;
    counter.prevClockLine = level;
    if (previous && !level) {
      this.inputPulse(channel, counter, tState);
    }
  }

  read(address: number): number {
    const channel = address & 3;
    if (channel > 2) {
      return 0xff;
    }

    const counter = this.counters[channel];
    if (!counter.countLatched && !counter.lowReadPending && !counter.highReadPending) {
      counter.latch = counter.count & 0xffff;
      counter.countLatched = true;
      this.setReadOrder(counter);
    }

    if (counter.lowReadPending) {
      counter.lowReadPending = false;
      if (!counter.highReadPending) {
        counter.countLatched = false;
      }
      return counter.latch & 0xff;
    }

    if (counter.highReadPending) {
      counter.highReadPending = false;
      counter.countLatched = false;
      return (counter.latch >> 8) & 0xff;
    }

    return 0xff;
  }

  write(address: number, value: number): void {
    const channel = address & 3;
    const val = value & 0xff;
    if (channel > 2) {
      this.writeControl(val);
      return;
    }

    const counter = this.counters[channel];
    if (!counter.lowWritePending && !counter.highWritePending) {
      counter.lowWritePending = (counter.controlRegister & 0x10) !== 0;
      counter.highWritePending = (counter.controlRegister & 0x20) !== 0;
    }

    if (counter.lowWritePending) {
      counter.countRegister = val;
      counter.lowWritePending = false;
    } else if (counter.highWritePending) {
      if ((counter.controlRegister & 0x30) === 0x20) {
        counter.countRegister = (val << 8) & 0xffff;
      } else {
        counter.countRegister = (counter.countRegister | (val << 8)) & 0xffff;
      }
      counter.highWritePending = false;
    }

    if (!counter.lowWritePending && !counter.highWritePending) {
      this.countWritten(channel, counter);
    }
  }

  private countWritten(channel: number, counter: PitCounter): void {
    this.setOutput(channel, counter.mode !== 0, this.knownT);
    if (counter.mode === 0 || counter.mode === 4) {
      counter.delayClocks = counter.prevClockLine ? 2 : 1;
      counter.started = counter.gate;
    } else if ((counter.mode === 2 || counter.mode === 3) && !counter.started) {
      counter.delayClocks = counter.prevClockLine ? 2 : 1;
      counter.started = counter.gate;
    }
  }

  private writeControl(value: number): void {
    const channel = (value >> 6) & 3;
    if (channel > 2) {
      return;
    }

    const counter = this.counters[channel];
    if ((value & 0x30) !== 0) {
      counter.controlRegister = value;
      counter.mode = ModeTable[(value >> 1) & 7];
      counter.countLatched = false;
      counter.lowReadPending = false;
      counter.highReadPending = false;
      counter.lowWritePending = false;
      counter.highWritePending = false;
      counter.countRegister = 0;
      counter.started = false;
      this.setOutput(channel, counter.mode !== 0, this.knownT);
    } else if (!counter.countLatched) {
      counter.latch = counter.count & 0xffff;
      counter.countLatched = true;
      this.setReadOrder(counter);
    }
  }

  private inputPulse(channel: number, counter: PitCounter, tState: number): void {
    if (!counter.started) {
      return;
    }

    if (counter.delayClocks > 0) {
      counter.delayClocks--;
      if (counter.delayClocks === 0) {
        counter.count = this.countValue(counter);
      }
      return;
    }

    counter.count--;
    const reload = this.countValue(counter);
    if (counter.mode === 3) {
      this.setOutput(channel, counter.count > reload >> 1, tState);
      if (counter.count <= 0) {
        counter.count += reload;
        this.setOutput(channel, counter.count > reload >> 1, tState);
      }
    } else {
      if (counter.count <= 1 && (counter.mode === 2 || counter.mode === 4 || counter.mode === 5)) {
        this.setOutput(channel, false, tState);
      }

      if (counter.count <= 0) {
        if (counter.mode === 2 || counter.mode === 3) {
          counter.count += reload;
        } else {
          counter.started = false;
          counter.count = 0x10000;
        }
        this.setOutput(channel, true, tState);
      }
    }
  }

  private setOutput(channel: number, level: boolean, tState: number): void {
    const counter = this.counters[channel];
    if (counter.out === level) {
      return;
    }
    counter.out = level;
    this.onOutputChanged?.(channel, level, tState);
  }

  private setReadOrder(counter: PitCounter): void {
    counter.lowReadPending = (counter.controlRegister & 0x10) !== 0;
    counter.highReadPending = (counter.controlRegister & 0x20) !== 0;
  }

  private countValue(counter: PitCounter): number {
    if (counter.countRegister === 0) {
      return 0x10000;
    }
    if (counter.countRegister === 1 && counter.mode === 3) {
      return 0x10001;
    }
    return counter.countRegister;
  }
}
