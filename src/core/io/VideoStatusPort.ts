import type { Am7jAdapter } from '../input/Am7jAdapter';
import type { MemoryMappedDevice } from './IoDevices';

/**
 * E008h ステータス/制御ポート。
 * Read: bit7 = !HBlank, bit1..6 = ジョイスティック (未接続時は 0x7E / AM7J 接続時は 4 相エンコード), bit0 = テンポ。
 * Write: bit0 = 8253 ch0 (BEEP) GATE 信号。
 */
export class VideoStatusPort implements MemoryMappedDevice {
  hBlank = false;
  tempo = false;
  onGate0Changed: ((on: boolean) => void) | null = null;

  private joystickAdapter: Am7jAdapter | null = null;
  private clockProvider: (() => number) | null = null;

  setJoystickAdapter(adapter: Am7jAdapter | null, clockProvider: (() => number) | null): void {
    this.joystickAdapter = adapter;
    this.clockProvider = clockProvider;
  }

  handlesAddress(address: number): boolean {
    return (address & 0xffff) === 0xe008;
  }

  read(_address: number): number {
    const joyBits =
      this.joystickAdapter && this.clockProvider
        ? this.joystickAdapter.readPortBits(this.clockProvider())
        : 0x7e;
    return (this.hBlank ? 0 : 0x80) | (this.tempo ? 1 : 0) | (joyBits & 0x7e);
  }

  write(_address: number, value: number): void {
    this.onGate0Changed?.((value & 0x01) !== 0);
  }
}
