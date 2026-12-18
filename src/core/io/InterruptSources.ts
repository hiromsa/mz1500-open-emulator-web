import type { Z80InterruptSource } from '../z80/Z80Bus';
import type { Z80Pio } from './Z80Pio';

/**
 * Z80 PIO 割り込みソース (IM2 デイジーチェーン最上位)。
 */
export class PioInterruptSource implements Z80InterruptSource {
  private readonly pio: Z80Pio;

  constructor(pio: Z80Pio) {
    this.pio = pio;
  }

  get intLineIsActive(): boolean {
    return this.pio.interruptRequested;
  }

  acknowledgeInterrupt(): number | null {
    return this.pio.acknowledgeInterrupt();
  }
}

/**
 * 8253 OUT2 AND 8255 PC2 直結割り込み線 (ベクタなし / IM1 用)。
 */
export class TimerInterruptSource implements Z80InterruptSource {
  private readonly isLineActiveFn: () => boolean;

  constructor(isLineActiveFn: () => boolean) {
    this.isLineActiveFn = isLineActiveFn;
  }

  get intLineIsActive(): boolean {
    return this.isLineActiveFn();
  }

  acknowledgeInterrupt(): number | null {
    return null;
  }
}
