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

export interface GamepadBinding {
  vk: number;
  label: string;
}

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
  up: { vk: 0x26, label: '↑' },
  down: { vk: 0x28, label: '↓' },
  left: { vk: 0x25, label: '←' },
  right: { vk: 0x27, label: '→' },
  a: { vk: 0x20, label: 'SPACE' },
  b: { vk: 0x5a, label: 'Z' },
  x: { vk: 0x58, label: 'X' },
  y: { vk: 0x0d, label: 'CR' },
  l1: { vk: 0x31, label: '1' },
  l2: { vk: 0x32, label: '2' },
  l3: { vk: 0x33, label: '3' },
  r3: { vk: 0x72, label: 'F3' },
  r2: { vk: 0x11, label: 'CTRL' },
  r1: { vk: 0x71, label: 'F2' },
  u1: { vk: 0x70, label: 'F1' },
  u2: { vk: 0x10, label: 'SHIFT' },
  u3: { vk: 0x08, label: 'BREAK' },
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
      up: { vk: 0x38, label: '8' },
      down: { vk: 0x32, label: '2' },
      left: { vk: 0x34, label: '4' },
      right: { vk: 0x36, label: '6' },
      l1: { vk: 0x31, label: '1' },
      l2: { vk: 0x33, label: '3' },
      l3: { vk: 0x35, label: '5' },
    },
  },
  {
    id: 'wasd',
    name: 'WASD + SPACE',
    mapping: {
      ...DefaultGamepadMapping,
      up: { vk: 0x57, label: 'W' },
      down: { vk: 0x53, label: 'S' },
      left: { vk: 0x41, label: 'A' },
      right: { vk: 0x44, label: 'D' },
      a: { vk: 0x20, label: 'SPACE' },
      b: { vk: 0x0d, label: 'CR' },
      x: { vk: 0x4a, label: 'J' },
      y: { vk: 0x4b, label: 'K' },
    },
  },
];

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
    const parsed = JSON.parse(raw) as Partial<Record<GamepadButtonId, Partial<GamepadBinding>>>;
    for (const id of GamepadButtonOrder) {
      const entry = parsed?.[id];
      if (
        entry &&
        typeof entry.vk === 'number' &&
        Number.isInteger(entry.vk) &&
        entry.vk > 0 &&
        entry.vk < 256 &&
        typeof entry.label === 'string' &&
        entry.label.trim().length > 0
      ) {
        fallback[id] = { vk: entry.vk, label: entry.label };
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
