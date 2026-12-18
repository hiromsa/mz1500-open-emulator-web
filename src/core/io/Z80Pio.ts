import type { IoPortDevice } from './IoDevices';

const ModeOutput = 0x00;
const ModeInput = 0x40;
const ModeControl = 0xc0;

export interface PioPortState {
  mode: number;
  direction: number;
  mask: number;
  vector: number;
  interruptControl: number;
  setDirectionPending: boolean;
  setMaskPending: boolean;
  interruptEnabled: boolean;
  interruptEnabledTemp: boolean;
  interruptRequested: boolean;
  outputRegister: number;
  inputRegister: number;
}

export interface Z80PioState {
  ports: [PioPortState, PioPortState];
}

class PioPort {
  mode = ModeInput;
  direction = 0xff;
  mask = 0xff;
  vector = 0;
  interruptControl = 0;
  setDirectionPending = false;
  setMaskPending = false;
  interruptEnabled = false;
  interruptEnabledTemp = false;
  interruptRequested = false;
  outputRegister = 0;
  inputRegister = 0;

  reset(): void {
    this.mode = ModeInput;
    this.direction = 0xff;
    this.mask = 0xff;
    this.vector = 0;
    this.interruptControl = 0;
    this.setDirectionPending = false;
    this.setMaskPending = false;
    this.interruptEnabled = false;
    this.interruptEnabledTemp = false;
    this.interruptRequested = false;
    this.outputRegister = 0;
    this.inputRegister = 0;
  }
}

/**
 * Z80 PIO (I/O ポート FCh-FFh)。
 * FCh: Port A 制御, FDh: Port B 制御, FEh: Port A データ, FFh: Port B データ。
 */
export class Z80Pio implements IoPortDevice {
  private readonly ports: [PioPort, PioPort] = [new PioPort(), new PioPort()];

  exportState(): Z80PioState {
    return {
      ports: [{ ...this.ports[0] }, { ...this.ports[1] }],
    };
  }

  importState(s: Z80PioState): void {
    Object.assign(this.ports[0], s.ports[0]);
    Object.assign(this.ports[1], s.ports[1]);
  }

  handlesPort(address: number): boolean {
    const p = address & 0xff;
    return p >= 0xfc && p <= 0xff;
  }

  readPort(address: number): number {
    switch (address & 3) {
      case 2:
        return this.readData(this.ports[0]);
      case 3:
        return this.readData(this.ports[1]);
      default:
        return (this.ports[0].mode | (this.ports[1].mode >> 4)) & 0xff;
    }
  }

  writePort(address: number, value: number): void {
    const val = value & 0xff;
    switch (address & 3) {
      case 0:
        this.writeControl(this.ports[0], val);
        break;
      case 1:
        this.writeControl(this.ports[1], val);
        break;
      case 2:
        this.writeData(this.ports[0], val);
        break;
      default:
        this.writeData(this.ports[1], val);
        break;
    }
  }

  get interruptRequested(): boolean {
    return (
      (this.ports[0].interruptEnabled && this.ports[0].interruptRequested) ||
      (this.ports[1].interruptEnabled && this.ports[1].interruptRequested)
    );
  }

  acknowledgeInterrupt(): number | null {
    for (const port of this.ports) {
      if (port.interruptEnabled && port.interruptRequested) {
        port.interruptRequested = false;
        return port.vector;
      }
    }
    return null;
  }

  setPortAInput(mask: number, data: number): void {
    const port = this.ports[0];
    const newValue = ((port.inputRegister & ~mask) | (data & mask)) & 0xff;
    const changed = newValue !== port.inputRegister;
    port.inputRegister = newValue;
    if (changed && port.mode === ModeControl) {
      this.checkMode3Interrupt(port);
    }
  }

  reset(): void {
    this.ports[0].reset();
    this.ports[1].reset();
  }

  private writeControl(port: PioPort, value: number): void {
    if (port.setDirectionPending) {
      port.direction = value;
      port.setDirectionPending = false;
    } else if (port.setMaskPending) {
      port.mask = value;
      port.setMaskPending = false;
      port.interruptEnabled = port.interruptEnabledTemp;
    } else if ((value & 0x01) === 0) {
      port.vector = value;
    } else if ((value & 0x0f) === 0x03) {
      port.interruptEnabled = (value & 0x80) !== 0;
    } else if ((value & 0x0f) === 0x07) {
      port.interruptControl = value;
      port.interruptEnabled = (value & 0x80) !== 0;
      if ((value & 0x10) !== 0) {
        port.setMaskPending = true;
        port.interruptRequested = false;
        port.interruptEnabledTemp = port.interruptEnabled;
        port.interruptEnabled = false;
      }
    } else if ((value & 0x0f) === 0x0f) {
      const mode = value & 0xc0;
      if (mode === ModeOutput) {
        port.direction = 0x00;
      } else if (mode === ModeInput) {
        port.direction = 0xff;
      } else {
        port.setDirectionPending = true;
      }
      port.mode = mode;
    }
  }

  private writeData(port: PioPort, value: number): void {
    port.outputRegister = value;
    if (port.mode === ModeControl) {
      this.checkMode3Interrupt(port);
    }
  }

  private readData(port: PioPort): number {
    return ((port.inputRegister & port.direction) | (port.outputRegister & ~port.direction)) & 0xff;
  }

  private checkMode3Interrupt(port: PioPort): void {
    const monitored = ~port.mask & 0xff;
    const portValue = this.readData(port);
    const active = portValue & monitored;

    switch (port.interruptControl & 0x60) {
      case 0x00:
        port.interruptRequested = active !== monitored;
        break;
      case 0x20:
        port.interruptRequested = active !== 0;
        break;
      case 0x40:
        port.interruptRequested = active === 0;
        break;
      default:
        port.interruptRequested = active === monitored;
        break;
    }
  }
}
