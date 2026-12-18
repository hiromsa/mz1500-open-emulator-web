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

function readDirections(pad: GamepadLike, deadzone: number): {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
} {
  const axisX = pad.axes[0] ?? 0;
  const axisY = pad.axes[1] ?? 0;
  return {
    up: isPressed(pad, 12) || axisY < -deadzone,
    down: isPressed(pad, 13) || axisY > deadzone,
    left: isPressed(pad, 14) || axisX < -deadzone,
    right: isPressed(pad, 15) || axisX > deadzone,
  };
}

export function padToAm7jButtons(
  pad: GamepadLike | null,
  deadzone: number,
  mapping: GamepadMapping = DefaultGamepadMapping,
): Am7jButtonFlags {
  if (!pad || !pad.connected) {
    return Am7jButtons.None;
  }
  const dirs = readDirections(pad, deadzone);
  const pressed: Record<GamepadButtonId, boolean> = {
    up: dirs.up,
    down: dirs.down,
    left: dirs.left,
    right: dirs.right,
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

  let flags = Am7jButtons.None;
  for (const id of GamepadButtonOrder) {
    if (pressed[id]) {
      flags |= am7jSignalToMask(mapping[id].am7j);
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
 * 接続中の物理ゲームパッド状態を KeyboardMatrix (gamepadKeyState レイヤ) と
 * AM7J ポートへ反映するセッション。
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

    const useKeyboard =
      options.enabled &&
      pad1 !== null &&
      (options.target === 'keyboard' || options.target === 'both' || !options.am7jEnabled);

    const nextVks = new Set<number>();
    if (useKeyboard && pad1) {
      const dirs = readDirections(pad1, options.deadzone);
      const pressedMap: Record<GamepadButtonId, boolean> = {
        up: dirs.up,
        down: dirs.down,
        left: dirs.left,
        right: dirs.right,
        a: isPressed(pad1, ButtonIndexMap.a),
        b: isPressed(pad1, ButtonIndexMap.b),
        x: isPressed(pad1, ButtonIndexMap.x),
        y: isPressed(pad1, ButtonIndexMap.y),
        l1: isPressed(pad1, ButtonIndexMap.l1),
        l2: isPressed(pad1, ButtonIndexMap.l2),
        l3: isPressed(pad1, ButtonIndexMap.l3),
        r3: isPressed(pad1, ButtonIndexMap.r3),
        r2: isPressed(pad1, ButtonIndexMap.r2),
        r1: isPressed(pad1, ButtonIndexMap.r1),
        u1: isPressed(pad1, ButtonIndexMap.u1),
        u2: isPressed(pad1, ButtonIndexMap.u2),
        u3: isPressed(pad1, ButtonIndexMap.u3),
      };

      for (const id of GamepadButtonOrder) {
        if (pressedMap[id]) {
          nextVks.add(options.mapping[id].vk);
        }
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

    const useAm7j =
      options.enabled &&
      options.am7jEnabled &&
      (options.target === 'am7j' || options.target === 'both');

    return {
      am7jPort1: useAm7j ? padToAm7jButtons(pad1, options.deadzone, options.mapping) : Am7jButtons.None,
      am7jPort2: useAm7j ? padToAm7jButtons(pad2, options.deadzone, options.mapping) : Am7jButtons.None,
      connectedCount: connected.length,
    };
  }
}
