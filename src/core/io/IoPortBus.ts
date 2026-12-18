import type { Z80PortBus } from '../z80/Z80Bus';
import type { IoPortDevice } from './IoDevices';

/**
 * Z80 I/O ポートバス。登録順にデバイスへディスパッチし、未実装ポートは 0xFF を返す。
 */
export class IoPortBus implements Z80PortBus {
  private readonly devices: IoPortDevice[] = [];

  register(device: IoPortDevice): void {
    this.devices.push(device);
  }

  read(port: number): number {
    for (let i = 0; i < this.devices.length; i++) {
      const dev = this.devices[i];
      if (dev.handlesPort(port)) {
        return dev.readPort(port) & 0xff;
      }
    }
    return 0xff;
  }

  write(port: number, value: number): void {
    const val = value & 0xff;
    for (let i = 0; i < this.devices.length; i++) {
      const dev = this.devices[i];
      if (dev.handlesPort(port)) {
        dev.writePort(port, val);
        return;
      }
    }
  }
}
