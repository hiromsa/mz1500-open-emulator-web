import { Am7jButtons, type Am7jButtonFlags } from '../core/input/Am7jAdapter';
import type { KeyboardMatrix } from '../core/input/KeyboardMatrix';
import type { PhysicalGamepadTarget } from '../emulator/machineStorage';
import {
  DefaultGamepadMapping,
  GamepadButtonOrder,
  am7jSignalToMask,
  type GamepadButtonId,
  type GamepadMapping,
} from './gamepadConfig';

export interface PhysicalGamepadDescriptor {
  index: number;
  id: string;
  mapping: string;
}

export interface GamepadLike {
  index: number;
  id: string;
  mapping: string;
  connected: boolean;
  buttons: ReadonlyArray<{ pressed: boolean; value?: number }>;
  axes: ReadonlyArray<number>;
}

const ButtonIndexMap: Record<GamepadButtonId, number> = {
  a: 0,
  b: 1,
  x: 2,
  y: 3,
  l1: 4,
  r1: 5,
  l2: 6,
  r2: 7,
  u1: 8, // Select / Back
  u2: 9, // Start
  l3: 10,
  r3: 11,
  up: 12,
  down: 13,
  left: 14,
  right: 15,
  u3: 16, // Home / Guide
};

function isPressed(pad: GamepadLike, btnIndex: number): boolean {
  const btn = pad.buttons[btnIndex];
  return Boolean(btn && (btn.pressed || (btn.value ?? 0) > 0.5));
}

function readPadButtonMap(
  pad: GamepadLike,
  deadzone: number,
): Record<GamepadButtonId, boolean> {
  const axisX = pad.axes[0] ?? 0;
  const axisY = pad.axes[1] ?? 0;
  return {
    up: isPressed(pad, ButtonIndexMap.up) || axisY < -deadzone,
    down: isPressed(pad, ButtonIndexMap.down) || axisY > deadzone,
    left: isPressed(pad, ButtonIndexMap.left) || axisX < -deadzone,
    right: isPressed(pad, ButtonIndexMap.right) || axisX > deadzone,
    a: isPressed(pad, ButtonIndexMap.a),
    b: isPressed(pad, ButtonIndexMap.b),
    x: isPressed(pad, ButtonIndexMap.x),
    y: isPressed(pad, ButtonIndexMap.y),
    l1: isPressed(pad, ButtonIndexMap.l1),
    l2: isPressed(pad, ButtonIndexMap.l2),
    l3: isPressed(pad, ButtonIndexMap.l3),
    r3: isPressed(pad, ButtonIndexMap.r3),
    r2: isPressed(pad, ButtonIndexMap.r2),
    r1: isPressed(pad, ButtonIndexMap.r1),
    u1: isPressed(pad, ButtonIndexMap.u1),
    u2: isPressed(pad, ButtonIndexMap.u2),
    u3: isPressed(pad, ButtonIndexMap.u3),
  };
}

/** 標準コントローラー入力を AM7J の標準 8 ボタンへ直接変換 (主に 2P や AM7J 強制時用)。 */
export function padToStandardAm7jButtons(
  pad: GamepadLike | null,
  deadzone: number,
): Am7jButtonFlags {
  if (!pad || !pad.connected) {
    return Am7jButtons.None;
  }
  const p = readPadButtonMap(pad, deadzone);
  let flags = Am7jButtons.None;
  if (p.up) flags |= Am7jButtons.Up;
  if (p.down) flags |= Am7jButtons.Down;
  if (p.left) flags |= Am7jButtons.Left;
  if (p.right) flags |= Am7jButtons.Right;
  if (p.a || p.x) flags |= Am7jButtons.TriggerA;
  if (p.b || p.y) flags |= Am7jButtons.TriggerB;
  if (p.u2) flags |= Am7jButtons.Run;
  if (p.u1) flags |= Am7jButtons.Select;
  return flags;
}

/** パッド設定 (key / am7j 混在) に従って物理パッド入力から AM7J 信号を抽出する。 */
export function padToMappedAm7jButtons(
  pad: GamepadLike | null,
  deadzone: number,
  mapping: GamepadMapping = DefaultGamepadMapping,
): Am7jButtonFlags {
  if (!pad || !pad.connected) {
    return Am7jButtons.None;
  }
  const pressed = readPadButtonMap(pad, deadzone);
  let flags = Am7jButtons.None;
  for (const id of GamepadButtonOrder) {
    if (pressed[id]) {
      const binding = mapping[id];
      if (binding.kind === 'am7j') {
        flags |= am7jSignalToMask(binding.signal);
      }
    }
  }
  return flags;
}

export function getConnectedGamepadList(
  padsSource?: ReadonlyArray<GamepadLike | null>,
): GamepadLike[] {
  const list =
    padsSource ??
    (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function'
      ? Array.from(navigator.getGamepads())
      : []);
  const connected: GamepadLike[] = [];
  for (const pad of list) {
    if (pad && pad.connected) {
      connected.push(pad);
    }
  }
  return connected;
}

export function describeConnectedGamepads(
  padsSource?: ReadonlyArray<GamepadLike | null>,
): PhysicalGamepadDescriptor[] {
  return getConnectedGamepadList(padsSource).map((pad) => ({
    index: pad.index,
    id: pad.id,
    mapping: pad.mapping || 'non-standard',
  }));
}

/**
 * 接続中の物理ゲームパッド状態をパッド設定 (キー割当 / AM7J) に応じて反映するセッション。
 */
export class PhysicalGamepadPoller {
  private readonly activeVks = new Set<number>();

  clear(matrix: KeyboardMatrix): void {
    if (this.activeVks.size > 0) {
      matrix.clearGamepadKeys();
      this.activeVks.clear();
    }
  }

  poll(options: {
    enabled: boolean;
    target: PhysicalGamepadTarget;
    am7jEnabled: boolean;
    deadzone: number;
    mapping: GamepadMapping;
    matrix: KeyboardMatrix;
    padsSource?: ReadonlyArray<GamepadLike | null>;
  }): { am7jPort1: Am7jButtonFlags; am7jPort2: Am7jButtonFlags; connectedCount: number } {
    const connected = options.enabled ? getConnectedGamepadList(options.padsSource) : [];
    const pad1 = connected[0] ?? null;
    const pad2 = connected[1] ?? null;

    const nextVks = new Set<number>();
    let am7jPort1 = Am7jButtons.None;

    if (options.enabled && pad1) {
      const pressed = readPadButtonMap(pad1, options.deadzone);
      const allowKey = options.target === 'keyboard' || options.target === 'both' || !options.am7jEnabled;
      const allowMappedAm7j = options.am7jEnabled;

      for (const id of GamepadButtonOrder) {
        if (!pressed[id]) {
          continue;
        }
        const binding = options.mapping[id];
        if (binding.kind === 'key') {
          if (allowKey) {
            nextVks.add(binding.vk);
          }
        } else if (binding.kind === 'am7j' && allowMappedAm7j) {
          am7jPort1 |= am7jSignalToMask(binding.signal);
        }
      }

      if (options.am7jEnabled && (options.target === 'am7j' || options.target === 'both')) {
        am7jPort1 |= padToStandardAm7jButtons(pad1, options.deadzone);
      }
    }

    for (const prevVk of this.activeVks) {
      if (!nextVks.has(prevVk)) {
        options.matrix.setGamepadKey(prevVk, false);
      }
    }
    for (const vk of nextVks) {
      if (!this.activeVks.has(vk)) {
        options.matrix.setGamepadKey(vk, true);
      }
    }
    this.activeVks.clear();
    for (const vk of nextVks) {
      this.activeVks.add(vk);
    }

    const useAm7jP2 =
      options.enabled &&
      options.am7jEnabled &&
      (options.target === 'am7j' || options.target === 'both');

    return {
      am7jPort1,
      am7jPort2: useAm7jP2 ? padToStandardAm7jButtons(pad2, options.deadzone) : Am7jButtons.None,
      connectedCount: connected.length,
    };
  }
}
