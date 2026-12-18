/**
 * AM7J ATARI ジョイスティックアダプタ 1 ポート分のボタンフラグ (Active High)。
 */
export const Am7jButtons = {
  None: 0,
  Up: 1 << 0,
  Down: 1 << 1,
  Left: 1 << 2,
  Right: 1 << 3,
  TriggerA: 1 << 4,
  TriggerB: 1 << 5,
  Run: 1 << 6,
  Select: 1 << 7,
} as const;

export type Am7jButtonFlags = number;

const UnconnectedBits = 0x7e;

/**
 * AM7J ATARI ジョイスティックアダプタ (MZ-700 / MZ-1500 用同人ハードウェア)。
 * CPU T-state に同期した 128 T-state 4 相シリアルプロトコルで
 * E008h ポート bit1-2 (1P) / bit3-4 (2P) へエンコードする。
 */
export class Am7jAdapter {
  enabled = false;
  port1: Am7jButtonFlags = Am7jButtons.None;
  port2: Am7jButtonFlags = Am7jButtons.None;

  reset(): void {
    this.port1 = Am7jButtons.None;
    this.port2 = Am7jButtons.None;
  }

  readPortBits(tStatesElapsed: number): number {
    if (!this.enabled) {
      return UnconnectedBits;
    }

    const clk = tStatesElapsed & 0x7f;
    const p1Raw = encodePortRaw(this.port1, clk);
    const p2Raw = encodePortRaw(this.port2, clk);

    // P1: bit1-2 (p1Raw >> 2), P2: bit3-4 (p2Raw), bit5-6 は High 固定 (0x60)
    return 0x60 | p2Raw | (p1Raw >> 2);
  }
}

function encodePortRaw(buttons: number, clk: number): number {
  let js = buttons & 0xff;
  let y1 = false;
  let y0 = false;

  switch (js & 0xc0) {
    case 0x40: // RUN: y1=1, y0=1, LEFT+RIGHT
      y1 = true;
      y0 = true;
      js |= 0x0c;
      break;
    case 0x80: // SELECT: y1=0, y0=1, LEFT+RIGHT
      y0 = true;
      js |= 0x0c;
      break;
    case 0xc0: // RUN+SELECT: y1=0, y0=0, LEFT+RIGHT
      js |= 0x0c;
      break;
    default:
      switch (js & 0x03) {
        case 0x01: // UP
          break;
        case 0x02: // DOWN
          y0 = true;
          break;
        default: // Center
          y1 = true;
          y0 = true;
          break;
      }
      break;
  }

  // bit4 = 0x10 (JA2/JB2), bit3 = 0x08 (JA1/JB1), Active Low
  let val = 0x18;
  if (clk < 38) {
    // JA2 = 0 (同期パルス), JA1 = TRG-A
    val &= ~0x10;
    if ((js & Am7jButtons.TriggerA) !== 0) {
      val &= ~0x08;
    }
  } else if (clk < 68) {
    // JA2 = y1, JA1 = TRG-B
    if (!y1) {
      val &= ~0x10;
    }
    if ((js & Am7jButtons.TriggerB) !== 0) {
      val &= ~0x08;
    }
  } else if (clk < 98) {
    // JA2 = y0, JA1 = RIGHT
    if (!y0) {
      val &= ~0x10;
    }
    if ((js & Am7jButtons.Right) !== 0) {
      val &= ~0x08;
    }
  } else {
    // JA2 = 1, JA1 = LEFT
    if ((js & Am7jButtons.Left) !== 0) {
      val &= ~0x08;
    }
  }

  return val;
}
