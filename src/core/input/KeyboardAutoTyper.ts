import type { KeyboardMatrix } from './KeyboardMatrix';

export interface AutoKeyStroke {
  vk: number;
  shift?: boolean;
  ctrl?: boolean;
}

/**
 * メディア挿入直後やフリック入力時に仮想キー列をフレーム単位で自動入力する。
 */
export class KeyboardAutoTyper {
  static readonly PressFrames = 3;
  static readonly ReleaseFrames = 2;

  private readonly keyboard: KeyboardMatrix;
  private readonly pendingKeys: AutoKeyStroke[] = [];
  private pressedKey = 0;
  private pressedShift = false;
  private pressedCtrl = false;
  private activePressFrames = KeyboardAutoTyper.PressFrames;
  private framesUntilRelease = 0;
  private framesUntilNextPress = 0;
  private onSequenceStart: (() => void) | null = null;

  constructor(keyboard: KeyboardMatrix) {
    this.keyboard = keyboard;
  }

  get pendingKeyCount(): number {
    return this.pendingKeys.length + (this.pressedKey !== 0 ? 1 : 0);
  }

  get isTyping(): boolean {
    return this.pendingKeyCount > 0;
  }

  typeKeys(
    virtualKeys: readonly (number | AutoKeyStroke)[],
    delayFrames = 0,
    pressFrames = KeyboardAutoTyper.PressFrames,
    onSequenceStart: (() => void) | null = null,
  ): void {
    this.cancel();
    this.framesUntilNextPress = Math.max(0, delayFrames);
    this.activePressFrames = Math.max(1, pressFrames);
    this.onSequenceStart = onSequenceStart;
    this.pushNormalized(virtualKeys);
  }

  /**
   * 進行中のキューを消さずに末尾へキー入力を追加する (連続フリック入力向け)。
   */
  enqueueKeys(
    virtualKeys: readonly (number | AutoKeyStroke)[],
    pressFrames = 2,
  ): void {
    if (this.pendingKeyCount === 0) {
      this.activePressFrames = Math.max(1, pressFrames);
    }
    this.pushNormalized(virtualKeys);
  }

  cancel(): void {
    this.pendingKeys.length = 0;
    this.onSequenceStart = null;
    this.framesUntilNextPress = 0;
    this.framesUntilRelease = 0;
    this.releaseCurrent();
  }

  advanceFrame(): void {
    if (this.pressedKey !== 0) {
      if (--this.framesUntilRelease <= 0) {
        this.releaseCurrent();
        this.framesUntilNextPress = KeyboardAutoTyper.ReleaseFrames;
      }
      return;
    }

    if (this.framesUntilNextPress > 0) {
      this.framesUntilNextPress--;
      return;
    }

    if (this.pendingKeys.length > 0) {
      const cb = this.onSequenceStart;
      this.onSequenceStart = null;
      cb?.();
      const next = this.pendingKeys.shift();
      if (next && next.vk !== 0) {
        this.pressedKey = next.vk & 0xff;
        this.pressedShift = Boolean(next.shift);
        this.pressedCtrl = Boolean(next.ctrl);
        if (this.pressedShift) {
          this.keyboard.setKey(0x10, true);
        }
        if (this.pressedCtrl) {
          this.keyboard.setKey(0x11, true);
        }
        this.keyboard.setKey(this.pressedKey, true);
        this.framesUntilRelease = this.activePressFrames;
      }
    }
  }

  private pushNormalized(virtualKeys: readonly (number | AutoKeyStroke)[]): void {
    for (const item of virtualKeys) {
      if (typeof item === 'number') {
        if (item > 0 && item < 256) {
          this.pendingKeys.push({ vk: item });
        }
      } else if (item.vk > 0 && item.vk < 256) {
        this.pendingKeys.push({ vk: item.vk, shift: item.shift, ctrl: item.ctrl });
      }
    }
  }

  private releaseCurrent(): void {
    if (this.pressedKey !== 0) {
      this.keyboard.setKey(this.pressedKey, false);
      this.pressedKey = 0;
    }
    if (this.pressedShift) {
      this.keyboard.setKey(0x10, false);
      this.pressedShift = false;
    }
    if (this.pressedCtrl) {
      this.keyboard.setKey(0x11, false);
      this.pressedCtrl = false;
    }
  }
}
