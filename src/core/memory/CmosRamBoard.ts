import type { IoPortDevice } from '../io/IoDevices';

/**
 * MZ-1R12 32KB バッテリーバックアップ CMOS RAM 拡張ボード:
 * - Port F8h 読込: 15bit アドレスカウンタを 0 にリセットし 00h を返す
 * - Port F8h 書込: アドレスカウンタ上位 7bit (A14..A8) を設定
 * - Port F9h 読込: 現在アドレスから 1 バイト読込しカウンタをインクリメント (mod 32KB)
 * - Port F9h 書込: アドレスカウンタ下位 8bit (A7..A0) を設定
 * - Port FAh 書込: 現在アドレスへ 1 バイト書込しカウンタをインクリメント (mod 32KB)
 */
export class CmosRamBoard implements IoPortDevice {
  static readonly Capacity = 0x8000;
  static readonly EmptyFill = 0xff;
  private static readonly AddressMask = CmosRamBoard.Capacity - 1;

  readonly memory = new Uint8Array(CmosRamBoard.Capacity);
  addressCounter = 0;
  enabled = true;

  constructor() {
    // 未フォーマット時は 00h ではなく FFh で初期化する (純正 EXT.ROM のチェックサム誤判定防止)
    this.memory.fill(CmosRamBoard.EmptyFill);
  }

  resetAddress(): void {
    this.addressCounter = 0;
  }

  clear(): void {
    this.memory.fill(CmosRamBoard.EmptyFill);
    this.addressCounter = 0;
  }

  loadBytes(data: Uint8Array): void {
    this.memory.fill(CmosRamBoard.EmptyFill);
    const count = Math.min(data.length, this.memory.length);
    if (count > 0) {
      this.memory.set(data.subarray(0, count), 0);
    }
    this.addressCounter = 0;
  }

  handlesPort(address: number): boolean {
    if (!this.enabled) {
      return false;
    }
    const p = address & 0xff;
    return p === 0xf8 || p === 0xf9 || p === 0xfa;
  }

  readPort(address: number): number {
    if (!this.enabled) {
      return 0xff;
    }
    switch (address & 0xff) {
      case 0xf8:
        this.addressCounter = 0;
        return 0x00;
      case 0xf9: {
        const value = this.memory[this.addressCounter];
        this.addressCounter = (this.addressCounter + 1) & CmosRamBoard.AddressMask;
        return value;
      }
      default:
        return 0xff;
    }
  }

  writePort(address: number, value: number): void {
    if (!this.enabled) {
      return;
    }
    const val = value & 0xff;
    switch (address & 0xff) {
      case 0xf8:
        this.addressCounter = (this.addressCounter & 0x00ff) | ((val & 0x7f) << 8);
        break;
      case 0xf9:
        this.addressCounter = (this.addressCounter & 0x7f00) | val;
        break;
      case 0xfa:
        this.memory[this.addressCounter] = val;
        this.addressCounter = (this.addressCounter + 1) & CmosRamBoard.AddressMask;
        break;
    }
  }
}
