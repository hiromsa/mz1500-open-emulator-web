import type { MemoryMappedDevice } from './IoDevices';

/**
 * E008h ステータス/制御ポート。
 * Read: bit7 = !HBlank, bit1..6 = ジョイスティック (未接続時は 0x7E), bit0 = テンポ。
 * Write: bit0 = 8253 ch0 (BEEP) GATE 信号。
 */
export class VideoStatusPort implements MemoryMappedDevice {
  hBlank = false;
  tempo = false;
  onGate0Changed: ((on: boolean) => void) | null = null;

  handlesAddress(address: number): boolean {
    return (address & 0xffff) === 0xe008;
  }

  read(_address: number): number {
    const joyBits = 0x7e;
    return (this.hBlank ? 0 : 0x80) | (this.tempo ? 1 : 0) | joyBits;
  }

  write(_address: number, value: number): void {
    this.onGate0Changed?.((value & 0x01) !== 0);
  }
}
