/**
 * MZ-1500 の 10 列 × 8 行キーボードマトリクス (8255 PPI Port A/B 経由)。
 * キーコードは Windows 仮想キーコード (0x00-0xFF) に準拠。
 */
const KeyMap: readonly (readonly number[])[] = [
  [0x0d, 0xba, 0xbb, 0x00, 0x09, 0x78, 0x21, 0x22],
  [0x00, 0x00, 0x00, 0xdd, 0xdb, 0xc0, 0x5a, 0x59],
  [0x58, 0x57, 0x56, 0x55, 0x54, 0x53, 0x52, 0x51],
  [0x50, 0x4f, 0x4e, 0x4d, 0x4c, 0x4b, 0x4a, 0x49],
  [0x48, 0x47, 0x46, 0x45, 0x44, 0x43, 0x42, 0x41],
  [0x38, 0x37, 0x36, 0x35, 0x34, 0x33, 0x32, 0x31],
  [0xbe, 0xbc, 0x39, 0x30, 0x20, 0xbd, 0xde, 0xdc],
  [0xbf, 0xe2, 0x25, 0x27, 0x28, 0x26, 0x2e, 0x2d],
  [0x10, 0x00, 0x00, 0x00, 0x00, 0x00, 0x11, 0x08],
  [0x00, 0x00, 0x00, 0x74, 0x73, 0x72, 0x71, 0x70],
];

export class KeyboardMatrix {
  private readonly keyState = new Uint8Array(256);
  private readonly softwareKeyState = new Uint8Array(256);
  private readonly gamepadKeyState = new Uint8Array(256);
  private column = 0;

  setColumn(column: number): void {
    this.column = column & 0x0f;
  }

  setKey(virtualKeyCode: number, pressed: boolean): void {
    this.keyState[virtualKeyCode & 0xff] = pressed ? 1 : 0;
  }

  setSoftwareKey(virtualKeyCode: number, pressed: boolean): void {
    this.softwareKeyState[virtualKeyCode & 0xff] = pressed ? 1 : 0;
  }

  setGamepadKey(virtualKeyCode: number, pressed: boolean): void {
    this.gamepadKeyState[virtualKeyCode & 0xff] = pressed ? 1 : 0;
  }

  clearSoftwareKeys(): void {
    this.softwareKeyState.fill(0);
  }

  clearGamepadKeys(): void {
    this.gamepadKeyState.fill(0);
  }

  reset(): void {
    this.keyState.fill(0);
    this.softwareKeyState.fill(0);
    this.gamepadKeyState.fill(0);
    this.column = 0;
  }

  /**
   * 選択中の列に対する 8255 Port B 読み取り値を返す (押下キーが Low = 0)。
   */
  getPortBData(): number {
    let data = 0xff;
    if (this.column < KeyMap.length) {
      const col = KeyMap[this.column];
      for (let row = 0; row < 8; row++) {
        const vk = col[row] & 0xff;
        if (
          this.keyState[vk] !== 0 ||
          this.softwareKeyState[vk] !== 0 ||
          this.gamepadKeyState[vk] !== 0
        ) {
          data &= ~(1 << row);
        }
      }
    }
    return data & 0xff;
  }
}
