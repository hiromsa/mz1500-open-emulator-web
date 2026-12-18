import type { IoPortDevice } from '../io/IoDevices';

/**
 * MZ-1R18 64KB RAM ファイル拡張ボード:
 * - Port EAh 読込/書込: 自動インクリメント付きデータアクセス
 * - Port EBh 書込: B レジスタ上位バイト + 出力データ下位バイトで 16bit アドレス設定
 */
export class RamFileBoard implements IoPortDevice {
  static readonly Capacity = 0x10000;
  private static readonly AddressMask = RamFileBoard.Capacity - 1;

  readonly memory = new Uint8Array(RamFileBoard.Capacity);
  addressCounter = 0;
  enabled = true;

  private readonly getHighAddressByte: () => number;

  constructor(getHighAddressByte: () => number) {
    this.getHighAddressByte = getHighAddressByte;
  }

  resetAddress(): void {
    this.addressCounter = 0;
  }

  clear(): void {
    this.memory.fill(0);
    this.addressCounter = 0;
  }

  handlesPort(address: number): boolean {
    if (!this.enabled) {
      return false;
    }
    const p = address & 0xff;
    return p === 0xea || p === 0xeb;
  }

  readPort(address: number): number {
    if (!this.enabled || (address & 0xff) !== 0xea) {
      return 0xff;
    }
    const value = this.memory[this.addressCounter];
    this.addressCounter = (this.addressCounter + 1) & RamFileBoard.AddressMask;
    return value;
  }

  writePort(address: number, value: number): void {
    if (!this.enabled) {
      return;
    }
    const val = value & 0xff;
    switch (address & 0xff) {
      case 0xeb:
        this.addressCounter = ((this.getHighAddressByte() & 0xff) << 8) | val;
        break;
      case 0xea:
        this.memory[this.addressCounter] = val;
        this.addressCounter = (this.addressCounter + 1) & RamFileBoard.AddressMask;
        break;
    }
  }
}
