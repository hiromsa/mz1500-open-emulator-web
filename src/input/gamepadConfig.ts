import { Am7jButtons, type Am7jButtonFlags } from '../core/input/Am7jAdapter';

export type GamepadButtonId =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'a'
  | 'b'
  | 'x'
  | 'y'
  | 'l1'
  | 'l2'
  | 'l3'
  | 'r3'
  | 'r2'
  | 'r1'
  | 'u1'
  | 'u2'
  | 'u3';

export type Am7jSignalId =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'triggerA'
  | 'triggerB'
  | 'run'
  | 'select';

export const Am7jSignalOptions: ReadonlyArray<{
  id: Am7jSignalId;
  shortLabel: string;
  label: string;
  mask: Am7jButtonFlags;
}> = [
  { id: 'up', shortLabel: '↑', label: '↑ 上', mask: Am7jButtons.Up },
  { id: 'down', shortLabel: '↓', label: '↓ 下', mask: Am7jButtons.Down },
  { id: 'left', shortLabel: '←', label: '← 左', mask: Am7jButtons.Left },
  { id: 'right', shortLabel: '→', label: '→ 右', mask: Am7jButtons.Right },
  { id: 'triggerA', shortLabel: 'TRG-A', label: 'トリガー A', mask: Am7jButtons.TriggerA },
  { id: 'triggerB', shortLabel: 'TRG-B', label: 'トリガー B', mask: Am7jButtons.TriggerB },
  { id: 'run', shortLabel: 'RUN', label: 'RUN', mask: Am7jButtons.Run },
  { id: 'select', shortLabel: 'SEL', label: 'SELECT', mask: Am7jButtons.Select },
];

export function isValidAm7jSignalId(value: unknown): value is Am7jSignalId {
  return (
    value === 'up' ||
    value === 'down' ||
    value === 'left' ||
    value === 'right' ||
    value === 'triggerA' ||
    value === 'triggerB' ||
    value === 'run' ||
    value === 'select'
  );
}

export function am7jSignalToMask(signal: Am7jSignalId): Am7jButtonFlags {
  switch (signal) {
    case 'up':
      return Am7jButtons.Up;
    case 'down':
      return Am7jButtons.Down;
    case 'left':
      return Am7jButtons.Left;
    case 'right':
      return Am7jButtons.Right;
    case 'triggerA':
      return Am7jButtons.TriggerA;
    case 'triggerB':
      return Am7jButtons.TriggerB;
    case 'run':
      return Am7jButtons.Run;
    case 'select':
      return Am7jButtons.Select;
  }
}

export type GamepadBinding =
  | { kind: 'key'; vk: number; label: string }
  | { kind: 'am7j'; signal: Am7jSignalId; label: string };

export type GamepadMapping = Record<GamepadButtonId, GamepadBinding>;

export const GamepadButtonOrder: readonly GamepadButtonId[] = [
  'up',
  'down',
  'left',
  'right',
  'a',
  'b',
  'x',
  'y',
  'l1',
  'l2',
  'l3',
  'r3',
  'r2',
  'r1',
  'u1',
  'u2',
  'u3',
];

export const GamepadButtonDisplayName: Record<GamepadButtonId, string> = {
  up: '十字 ↑',
  down: '十字 ↓',
  left: '十字 ←',
  right: '十字 →',
  a: 'A ボタン',
  b: 'B ボタン',
  x: 'X ボタン',
  y: 'Y ボタン',
  l1: 'L1',
  l2: 'L2',
  l3: 'L3',
  r3: 'R3',
  r2: 'R2',
  r1: 'R1',
  u1: '補助 1',
  u2: '補助 2',
  u3: '補助 3',
};

export const DefaultGamepadMapping: GamepadMapping = {
  up: { kind: 'key', vk: 0x26, label: '↑' },
  down: { kind: 'key', vk: 0x28, label: '↓' },
  left: { kind: 'key', vk: 0x25, label: '←' },
  right: { kind: 'key', vk: 0x27, label: '→' },
  a: { kind: 'key', vk: 0x20, label: 'SPACE' },
  b: { kind: 'key', vk: 0x5a, label: 'Z' },
  x: { kind: 'key', vk: 0x58, label: 'X' },
  y: { kind: 'key', vk: 0x0d, label: 'CR' },
  l1: { kind: 'key', vk: 0x31, label: '1' },
  l2: { kind: 'key', vk: 0x32, label: '2' },
  l3: { kind: 'key', vk: 0x33, label: '3' },
  r3: { kind: 'key', vk: 0x72, label: 'F3' },
  r2: { kind: 'key', vk: 0x11, label: 'CTRL' },
  r1: { kind: 'key', vk: 0x71, label: 'F2' },
  u1: { kind: 'key', vk: 0x70, label: 'F1' },
  u2: { kind: 'key', vk: 0x10, label: 'SHIFT' },
  u3: { kind: 'key', vk: 0x08, label: 'BREAK' },
};

export const GamepadPresets: ReadonlyArray<{
  id: string;
  name: string;
  mapping: GamepadMapping;
}> = [
  {
    id: 'standard',
    name: '標準 (矢印 + SPACE/Z/X)',
    mapping: DefaultGamepadMapping,
  },
  {
    id: 'numpad',
    name: 'テンキー風 (8/2/4/6)',
    mapping: {
      ...DefaultGamepadMapping,
      up: { kind: 'key', vk: 0x38, label: '8' },
      down: { kind: 'key', vk: 0x32, label: '2' },
      left: { kind: 'key', vk: 0x34, label: '4' },
      right: { kind: 'key', vk: 0x36, label: '6' },
      l1: { kind: 'key', vk: 0x31, label: '1' },
      l2: { kind: 'key', vk: 0x33, label: '3' },
      l3: { kind: 'key', vk: 0x35, label: '5' },
    },
  },
  {
    id: 'wasd',
    name: 'WASD + SPACE',
    mapping: {
      ...DefaultGamepadMapping,
      up: { kind: 'key', vk: 0x57, label: 'W' },
      down: { kind: 'key', vk: 0x53, label: 'S' },
      left: { kind: 'key', vk: 0x41, label: 'A' },
      right: { kind: 'key', vk: 0x44, label: 'D' },
      a: { kind: 'key', vk: 0x20, label: 'SPACE' },
      b: { kind: 'key', vk: 0x0d, label: 'CR' },
      x: { kind: 'key', vk: 0x4a, label: 'J' },
      y: { kind: 'key', vk: 0x4b, label: 'K' },
    },
  },
  {
    id: 'am7j',
    name: 'AM7J (1P)',
    mapping: {
      ...DefaultGamepadMapping,
      up: { kind: 'am7j', signal: 'up', label: '↑' },
      down: { kind: 'am7j', signal: 'down', label: '↓' },
      left: { kind: 'am7j', signal: 'left', label: '←' },
      right: { kind: 'am7j', signal: 'right', label: '→' },
      a: { kind: 'am7j', signal: 'triggerA', label: 'TRG-A' },
      b: { kind: 'am7j', signal: 'triggerB', label: 'TRG-B' },
      x: { kind: 'am7j', signal: 'triggerA', label: 'TRG-A' },
      y: { kind: 'am7j', signal: 'triggerB', label: 'TRG-B' },
      u1: { kind: 'am7j', signal: 'select', label: 'SEL' },
      u2: { kind: 'am7j', signal: 'run', label: 'RUN' },
    },
  },
];

export function hasAnyAm7jBinding(mapping: GamepadMapping): boolean {
  for (const id of GamepadButtonOrder) {
    if (mapping[id].kind === 'am7j') {
      return true;
    }
  }
  return false;
}

const StorageKey = 'mz1500.gamepad.mapping.v1';

export function cloneGamepadMapping(source: GamepadMapping): GamepadMapping {
  const copy = {} as GamepadMapping;
  for (const id of GamepadButtonOrder) {
    copy[id] = { ...source[id] };
  }
  return copy;
}

export function loadGamepadMapping(): GamepadMapping {
  const fallback = cloneGamepadMapping(DefaultGamepadMapping);
  if (typeof window === 'undefined' || !window.localStorage) {
    return fallback;
  }
  try {
    const raw = window.localStorage.getItem(StorageKey);
    if (!raw) {
      return fallback;
    }
    const parsed = JSON.parse(raw) as Partial<
      Record<GamepadButtonId, Partial<{ kind: string; vk: number; signal: unknown; label: string }>>
    >;
    for (const id of GamepadButtonOrder) {
      const entry = parsed?.[id];
      if (!entry || typeof entry.label !== 'string' || entry.label.trim().length === 0) {
        continue;
      }
      if (entry.kind === 'am7j' && isValidAm7jSignalId(entry.signal)) {
        fallback[id] = { kind: 'am7j', signal: entry.signal, label: entry.label };
      } else if (
        typeof entry.vk === 'number' &&
        Number.isInteger(entry.vk) &&
        entry.vk > 0 &&
        entry.vk < 256
      ) {
        fallback[id] = { kind: 'key', vk: entry.vk, label: entry.label };
      }
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function saveGamepadMapping(mapping: GamepadMapping): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(StorageKey, JSON.stringify(mapping));
  } catch {
    // プライベートモード等で localStorage が書けない場合は無視
  }
}
