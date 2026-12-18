import type { ISoundChip } from './ISoundChip';
import { Pcm1Bit } from './Pcm1Bit';

/**
 * 全登録チップの出力を共通整数バッファへミキシングする。
 */
export class SoundMixer {
  private readonly chips: ISoundChip[] = [];

  get registeredChips(): readonly ISoundChip[] {
    return this.chips;
  }

  add(chip: ISoundChip): void {
    if (!this.chips.includes(chip)) {
      this.chips.push(chip);
    }
  }

  remove(chip: ISoundChip): boolean {
    const idx = this.chips.indexOf(chip);
    if (idx < 0) {
      return false;
    }
    this.chips.splice(idx, 1);
    return true;
  }

  initialize(sampleRateHz: number): void {
    for (const chip of this.chips) {
      chip.initialize(sampleRateHz);
    }
  }

  reset(): void {
    for (const chip of this.chips) {
      chip.reset();
    }
  }

  resyncToTime(tState: number): void {
    for (const chip of this.chips) {
      if (chip instanceof Pcm1Bit) {
        chip.skipTo(tState);
      }
    }
  }

  mix(buffer: Int32Array, sampleCount: number): void {
    buffer.fill(0, 0, sampleCount * 2);
    for (const chip of this.chips) {
      chip.mix(buffer, sampleCount);
    }
  }
}
