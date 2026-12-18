import type { IoPortDevice } from '../io/IoDevices';

/**
 * MZ-1500 テキスト/PCG 画面状態:
 * プライオリティレジスタ (F0h) と 8 色パレット (F1h)。
 */
export class TextScreen implements IoPortDevice {
  readonly palette = new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7]);
  priority = 0;

  get pcgVisible(): boolean {
    return (this.priority & 1) !== 0;
  }

  get pcgInFront(): boolean {
    return (this.priority & 2) !== 0;
  }

  handlesPort(address: number): boolean {
    const p = address & 0xff;
    return p === 0xf0 || p === 0xf1;
  }

  reset(): void {
    this.priority = 0;
    for (let i = 0; i < this.palette.length; i++) {
      this.palette[i] = i;
    }
  }

  readPort(_address: number): number {
    return 0xff;
  }

  writePort(address: number, value: number): void {
    const val = value & 0xff;
    switch (address & 0xff) {
      case 0xf0:
        this.priority = val;
        break;
      case 0xf1:
        this.palette[(val >> 4) & 7] = val & 7;
        break;
    }
  }
}
