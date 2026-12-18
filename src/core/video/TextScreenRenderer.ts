import { HardwareConstants } from '../machine/HardwareConstants';
import type { Mz1500Memory } from '../memory/Mz1500Memory';
import type { TextScreen } from './TextScreen';

/**
 * MZ-1500 のテキスト/PCG 画面を 1 スキャンラインずつ 320x200 の色番号 (0-7) バッファへ描画する。
 * ポート F1h パレットの適用は表示時に行う。
 */
export class TextScreenRenderer {
  private readonly memory: Mz1500Memory;
  private readonly screen: TextScreen;

  constructor(memory: Mz1500Memory, screen: TextScreen) {
    this.memory = memory;
    this.screen = screen;
  }

  renderScanline(scanline: number, frameBuffer: Uint8Array): void {
    const vram = this.memory.vram;
    const font = this.memory.fontRom;
    const pcg = this.memory.pcgRam;

    const row = scanline >> 3;
    const fontLine = scanline & 7;
    let cell = HardwareConstants.TextColumns * row;
    const destOffset = HardwareConstants.ScreenWidth * scanline;
    const pcgVisible = this.screen.pcgVisible;
    const pcgInFront = this.screen.pcgInFront;

    for (let column = 0; column < HardwareConstants.TextColumns; column++, cell++) {
      const attribute = vram[0x800 + cell];
      const pcgAttribute = vram[0xc00 + cell];

      const textCode = (vram[cell] << 3) | ((attribute & 0x80) << 4);
      const textColor = font[textCode | fontLine];

      const backgroundColor = attribute & 7;
      const foregroundColor = (attribute >> 4) & 7;

      const dest = destOffset + column * 8;
      if (pcgVisible && (pcgAttribute & 8) !== 0) {
        const pcgCode = (vram[0x400 + cell] << 3) | ((pcgAttribute & 0xc0) << 5);
        const patternB = pcg[pcgCode | fontLine];
        const patternR = pcg[(pcgCode | fontLine) | 0x2000];
        const patternG = pcg[(pcgCode | fontLine) | 0x4000];

        for (let bit = 0; bit < 8; bit++) {
          const mask = 0x80 >> bit;
          const pcgDot =
            ((patternB & mask) !== 0 ? 1 : 0) |
            ((patternR & mask) !== 0 ? 2 : 0) |
            ((patternG & mask) !== 0 ? 4 : 0);

          let color: number;
          if (pcgInFront) {
            color =
              pcgDot !== 0
                ? pcgDot
                : (textColor & mask) !== 0
                  ? foregroundColor
                  : backgroundColor;
          } else {
            color =
              (textColor & mask) !== 0
                ? foregroundColor
                : pcgDot !== 0
                  ? pcgDot
                  : backgroundColor;
          }
          frameBuffer[dest + bit] = color;
        }
      } else {
        for (let bit = 0; bit < 8; bit++) {
          frameBuffer[dest + bit] =
            (textColor & (0x80 >> bit)) !== 0 ? foregroundColor : backgroundColor;
        }
      }
    }
  }

  renderFrame(frameBuffer: Uint8Array): void {
    for (let line = 0; line < HardwareConstants.DisplayScanlines; line++) {
      this.renderScanline(line, frameBuffer);
    }
  }
}
