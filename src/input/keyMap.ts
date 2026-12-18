import type { KeyboardMatrix } from '../core/input/KeyboardMatrix';

export const ShiftOverride = {
  Preserve: 'preserve',
  ForceReleased: 'force-released',
  ForcePressed: 'force-pressed',
} as const;

export type ShiftOverride = (typeof ShiftOverride)[keyof typeof ShiftOverride];

export interface ResolvedHostKey {
  virtualKeyCode: number;
  shiftOverride: ShiftOverride;
}

export interface HostKeyLike {
  code: string;
  key: string;
  metaKey?: boolean;
  altKey?: boolean;
}

const SpecialPhysicalKeys: Record<string, number> = {
  NonConvert: 0x21, // GRAPH
  PageUp: 0x21,
  Convert: 0x22, // カナ
  KanaMode: 0x22,
  PageDown: 0x22,
  Tab: 0x09, // 英数
  Pause: 0x08, // BREAK / BS
  Backspace: 0x08,
  Insert: 0x2d, // INST / CLR
  Delete: 0x2e, // DEL / HOME
  F9: 0x78, // =
  IntlRo: 0xe2, // ? / →
};

const SpecialNamedKeys: Record<string, number> = {
  NonConvert: 0x21,
  PageUp: 0x21,
  Convert: 0x22,
  KanaMode: 0x22,
  HiraganaKatakana: 0x22,
  PageDown: 0x22,
  Tab: 0x09,
  Pause: 0x08,
  Backspace: 0x08,
  Insert: 0x2d,
  Delete: 0x2e,
  F9: 0x78,
};

const StandardCodeKeys: Record<string, number> = {
  Enter: 0x0d,
  NumpadEnter: 0x0d,
  Space: 0x20,
  ArrowLeft: 0x25,
  ArrowUp: 0x26,
  ArrowRight: 0x27,
  ArrowDown: 0x28,
  F1: 0x70,
  F2: 0x71,
  F3: 0x72,
  F4: 0x73,
  F5: 0x74,
};

const StandardNamedKeys: Record<string, number> = {
  Enter: 0x0d,
  ' ': 0x20,
  ArrowLeft: 0x25,
  ArrowUp: 0x26,
  ArrowRight: 0x27,
  ArrowDown: 0x28,
  F1: 0x70,
  F2: 0x71,
  F3: 0x72,
  F4: 0x73,
  F5: 0x74,
};

const SymbolicMap: Record<string, ResolvedHostKey> = {
  ' ': { virtualKeyCode: 0x20, shiftOverride: ShiftOverride.Preserve },
  '!': { virtualKeyCode: 0x31, shiftOverride: ShiftOverride.ForcePressed },
  '"': { virtualKeyCode: 0x32, shiftOverride: ShiftOverride.ForcePressed },
  '#': { virtualKeyCode: 0x33, shiftOverride: ShiftOverride.ForcePressed },
  '$': { virtualKeyCode: 0x34, shiftOverride: ShiftOverride.ForcePressed },
  '%': { virtualKeyCode: 0x35, shiftOverride: ShiftOverride.ForcePressed },
  '&': { virtualKeyCode: 0x36, shiftOverride: ShiftOverride.ForcePressed },
  "'": { virtualKeyCode: 0x37, shiftOverride: ShiftOverride.ForcePressed },
  '(': { virtualKeyCode: 0x38, shiftOverride: ShiftOverride.ForcePressed },
  ')': { virtualKeyCode: 0x39, shiftOverride: ShiftOverride.ForcePressed },
  '=': { virtualKeyCode: 0x78, shiftOverride: ShiftOverride.ForceReleased },
  '+': { virtualKeyCode: 0xde, shiftOverride: ShiftOverride.ForceReleased },
  '*': { virtualKeyCode: 0xdc, shiftOverride: ShiftOverride.ForceReleased },
  '-': { virtualKeyCode: 0xbd, shiftOverride: ShiftOverride.ForceReleased },
  '¥': { virtualKeyCode: 0xbd, shiftOverride: ShiftOverride.ForcePressed },
  '\\': { virtualKeyCode: 0xdc, shiftOverride: ShiftOverride.ForcePressed },
  '|': { virtualKeyCode: 0xdc, shiftOverride: ShiftOverride.ForcePressed },
  '?': { virtualKeyCode: 0xe2, shiftOverride: ShiftOverride.ForceReleased },
  _: { virtualKeyCode: 0xe2, shiftOverride: ShiftOverride.ForcePressed },
  '/': { virtualKeyCode: 0xbf, shiftOverride: ShiftOverride.ForceReleased },
  ':': { virtualKeyCode: 0xba, shiftOverride: ShiftOverride.ForceReleased },
  ';': { virtualKeyCode: 0xbb, shiftOverride: ShiftOverride.ForceReleased },
  '@': { virtualKeyCode: 0xc0, shiftOverride: ShiftOverride.ForceReleased },
  '`': { virtualKeyCode: 0xc0, shiftOverride: ShiftOverride.ForcePressed },
  ',': { virtualKeyCode: 0xbc, shiftOverride: ShiftOverride.ForceReleased },
  '<': { virtualKeyCode: 0xbc, shiftOverride: ShiftOverride.ForcePressed },
  '.': { virtualKeyCode: 0xbe, shiftOverride: ShiftOverride.ForceReleased },
  '>': { virtualKeyCode: 0xbe, shiftOverride: ShiftOverride.ForcePressed },
  '[': { virtualKeyCode: 0xdb, shiftOverride: ShiftOverride.ForceReleased },
  '{': { virtualKeyCode: 0xdb, shiftOverride: ShiftOverride.ForcePressed },
  ']': { virtualKeyCode: 0xdd, shiftOverride: ShiftOverride.ForceReleased },
  '}': { virtualKeyCode: 0xdd, shiftOverride: ShiftOverride.ForcePressed },
  '^': { virtualKeyCode: 0xde, shiftOverride: ShiftOverride.ForceReleased },
  '~': { virtualKeyCode: 0xde, shiftOverride: ShiftOverride.ForcePressed },
};

const PositionalFallbackCodes: Record<string, number> = {
  Comma: 0xbc,
  Period: 0xbe,
  Minus: 0xbd,
  Equal: 0x78,
  Slash: 0xbf,
  Semicolon: 0xbb,
  Quote: 0xba,
  BracketLeft: 0xdb,
  BracketRight: 0xdd,
  Backslash: 0xdc,
  Backquote: 0xc0,
  IntlYen: 0xbd,
};

export function tryMapSymbolicCharacter(ch: string): ResolvedHostKey | null {
  if (ch.length !== 1) {
    return null;
  }
  const code = ch.charCodeAt(0);
  if (code >= 0x61 && code <= 0x7a) {
    return { virtualKeyCode: code - 0x20, shiftOverride: ShiftOverride.Preserve };
  }
  if (code >= 0x41 && code <= 0x5a) {
    return { virtualKeyCode: code, shiftOverride: ShiftOverride.Preserve };
  }
  if (code >= 0x30 && code <= 0x39) {
    return { virtualKeyCode: code, shiftOverride: ShiftOverride.ForceReleased };
  }
  return SymbolicMap[ch] ?? null;
}

export function resolveHostKey(event: HostKeyLike): ResolvedHostKey | null {
  if (event.code === 'ShiftLeft' || event.code === 'ShiftRight' || event.key === 'Shift') {
    return { virtualKeyCode: 0x10, shiftOverride: ShiftOverride.Preserve };
  }
  if (event.code === 'ControlLeft' || event.code === 'ControlRight' || event.key === 'Control') {
    return { virtualKeyCode: 0x11, shiftOverride: ShiftOverride.Preserve };
  }

  const specialPhys = SpecialPhysicalKeys[event.code];
  if (specialPhys !== undefined) {
    return { virtualKeyCode: specialPhys, shiftOverride: ShiftOverride.Preserve };
  }

  const specialNamed = SpecialNamedKeys[event.key];
  if (specialNamed !== undefined) {
    return { virtualKeyCode: specialNamed, shiftOverride: ShiftOverride.Preserve };
  }

  const stdCode = StandardCodeKeys[event.code];
  if (stdCode !== undefined) {
    return { virtualKeyCode: stdCode, shiftOverride: ShiftOverride.Preserve };
  }

  const stdNamed = StandardNamedKeys[event.key];
  if (stdNamed !== undefined) {
    return { virtualKeyCode: stdNamed, shiftOverride: ShiftOverride.Preserve };
  }

  const symbolic = tryMapSymbolicCharacter(event.key);
  if (symbolic !== null) {
    return symbolic;
  }

  if (event.code.startsWith('Key') && event.code.length === 4) {
    const ch = event.code.charCodeAt(3);
    if (ch >= 0x41 && ch <= 0x5a) {
      return { virtualKeyCode: ch, shiftOverride: ShiftOverride.Preserve };
    }
  }

  if (event.code.startsWith('Digit') && event.code.length === 6) {
    const ch = event.code.charCodeAt(5);
    if (ch >= 0x30 && ch <= 0x39) {
      return { virtualKeyCode: ch, shiftOverride: ShiftOverride.Preserve };
    }
  }

  if (event.code.startsWith('Numpad') && event.code.length === 7) {
    const ch = event.code.charCodeAt(6);
    if (ch >= 0x30 && ch <= 0x39) {
      return { virtualKeyCode: ch, shiftOverride: ShiftOverride.Preserve };
    }
  }

  const positional = PositionalFallbackCodes[event.code];
  if (positional !== undefined) {
    return { virtualKeyCode: positional, shiftOverride: ShiftOverride.Preserve };
  }

  return null;
}

function isShiftKey(event: HostKeyLike): boolean {
  return event.code === 'ShiftLeft' || event.code === 'ShiftRight' || event.key === 'Shift';
}

function buildToken(event: HostKeyLike): string {
  return event.code || `key:${event.key}`;
}

/**
 * 物理キーボードの押下・解放状態と JIS/US 記号入力時の SHIFT 補正を追跡するセッション。
 */
export class HostKeyboardSession {
  private readonly activeKeys = new Map<string, ResolvedHostKey>();
  private leftShiftDown = false;
  private rightShiftDown = false;

  handleKeyDown(matrix: KeyboardMatrix, event: HostKeyLike): boolean {
    if (event.metaKey || event.altKey) {
      return false;
    }

    if (isShiftKey(event)) {
      if (event.code === 'ShiftRight') {
        this.rightShiftDown = true;
      } else {
        this.leftShiftDown = true;
      }
      this.syncShiftKey(matrix);
      return true;
    }

    const resolved = resolveHostKey(event);
    if (resolved === null) {
      return false;
    }

    const token = buildToken(event);
    const previous = this.activeKeys.get(token);
    if (previous !== undefined && previous.virtualKeyCode !== resolved.virtualKeyCode) {
      if (!this.isVirtualKeyStillActive(previous.virtualKeyCode, token)) {
        matrix.setKey(previous.virtualKeyCode, false);
      }
    }

    this.activeKeys.set(token, resolved);
    matrix.setKey(resolved.virtualKeyCode, true);
    this.syncShiftKey(matrix);
    return true;
  }

  handleKeyUp(matrix: KeyboardMatrix, event: HostKeyLike): void {
    if (isShiftKey(event)) {
      if (event.code === 'ShiftRight') {
        this.rightShiftDown = false;
      } else {
        this.leftShiftDown = false;
      }
      this.syncShiftKey(matrix);
      return;
    }

    const token = buildToken(event);
    const released = this.activeKeys.get(token);
    if (released === undefined) {
      return;
    }
    this.activeKeys.delete(token);

    if (!this.isVirtualKeyStillActive(released.virtualKeyCode)) {
      matrix.setKey(released.virtualKeyCode, false);
    }
    this.syncShiftKey(matrix);
  }

  clearAll(matrix: KeyboardMatrix): void {
    for (const entry of this.activeKeys.values()) {
      matrix.setKey(entry.virtualKeyCode, false);
    }
    this.activeKeys.clear();
    this.leftShiftDown = false;
    this.rightShiftDown = false;
    matrix.setKey(0x10, false);
  }

  private isVirtualKeyStillActive(virtualKeyCode: number, excludeToken?: string): boolean {
    for (const [token, entry] of this.activeKeys.entries()) {
      if (token !== excludeToken && entry.virtualKeyCode === virtualKeyCode) {
        return true;
      }
    }
    return false;
  }

  private syncShiftKey(matrix: KeyboardMatrix): void {
    let forceOn = false;
    let forceOff = false;
    for (const entry of this.activeKeys.values()) {
      if (entry.shiftOverride === ShiftOverride.ForcePressed) {
        forceOn = true;
      } else if (entry.shiftOverride === ShiftOverride.ForceReleased) {
        forceOff = true;
      }
    }

    const effectiveShift = forceOn || (!forceOff && (this.leftShiftDown || this.rightShiftDown));
    matrix.setKey(0x10, effectiveShift);
  }
}
