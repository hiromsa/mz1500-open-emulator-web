import { Am7jButtons, type Am7jButtonFlags } from '../core/input/Am7jAdapter';
import type { KeyboardMatrix } from '../core/input/KeyboardMatrix';
import type { PhysicalGamepadTarget } from '../emulator/machineStorage';
import {
  am7jSignalToMask,
  hasAnyAm7jBinding,
  type GamepadButtonId,
  type GamepadMapping,
} from './gamepadConfig';
import {
  PHYSICAL_CONTROL_CATALOG,
  type HostControlAction,
  type PhysicalControlId,
  type PhysicalGamepadSettings,
  type PhysicalGamepadSlotConfig,
} from './physicalGamepadConfig';

export interface GamepadButtonState {
  pressed: boolean;
  value?: number;
}

export interface GamepadLike {
  index: number;
  id: string;
  mapping?: string;
  connected: boolean;
  buttons: readonly GamepadButtonState[];
  axes: readonly number[];
}

export interface PhysicalGamepadDescriptor {
  index: number;
  id: string;
  mapping: string;
}

const STANDARD_BUTTON_TO_CONTROL: ReadonlyArray<[number, PhysicalControlId]> = [
  [0, 'a'],
  [1, 'b'],
  [2, 'x'],
  [3, 'y'],
  [4, 'l1'],
  [5, 'r1'],
  [6, 'l2'],
  [7, 'r2'],
  [8, 'select'],
  [9, 'start'],
  [10, 'l3'],
  [11, 'r3'],
  [12, 'up'],
  [13, 'down'],
  [14, 'left'],
  [15, 'right'],
  [16, 'home'],
];

const CONTROL_TO_GAMEPAD_BUTTON: Partial<Record<PhysicalControlId, GamepadButtonId>> = {
  up: 'up',
  down: 'down',
  left: 'left',
  right: 'right',
  a: 'a',
  b: 'b',
  x: 'x',
  y: 'y',
  l1: 'l1',
  r1: 'r1',
  l2: 'l2',
  r2: 'r2',
  l3: 'l3',
  r3: 'r3',
  select: 'u1',
  start: 'u2',
  home: 'u3',
};

function isButtonPressed(pad: GamepadLike, index: number): boolean {
  const btn = pad.buttons[index];
  if (!btn) return false;
  return Boolean(btn.pressed) || (typeof btn.value === 'number' && btn.value > 0.5);
}

/**
 * 接続中の物理ゲームパッド一覧を取得する。
 */
export function getConnectedGamepadList(
  padsSource?: ReadonlyArray<GamepadLike | null>
): GamepadLike[] {
  const rawList: ReadonlyArray<GamepadLike | null> =
    padsSource ??
    (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function'
      ? (Array.from(navigator.getGamepads()) as Array<GamepadLike | null>)
      : []);

  const result: GamepadLike[] = [];
  for (const pad of rawList) {
    if (pad && pad.connected) {
      result.push(pad);
    }
  }
  result.sort((a, b) => a.index - b.index);
  return result;
}

/**
 * UI 表示用の接続ゲームパッド概要リストを返す。
 */
export function describeConnectedGamepads(
  padsSource?: ReadonlyArray<GamepadLike | null>
): PhysicalGamepadDescriptor[] {
  return getConnectedGamepadList(padsSource).map((pad) => ({
    index: pad.index,
    id: pad.id,
    mapping: pad.mapping ?? 'unknown',
  }));
}

/**
 * 1 台の物理ゲームパッドから、現在押下中の PhysicalControlId 集合を読み取る。
 */
export function readPhysicalControlStates(
  pad: GamepadLike,
  deadzone: number,
  linkLeftStick = true
): Set<PhysicalControlId> {
  const pressed = new Set<PhysicalControlId>();
  const dz = Math.min(0.95, Math.max(0.05, deadzone));

  for (const [btnIndex, controlId] of STANDARD_BUTTON_TO_CONTROL) {
    if (isButtonPressed(pad, btnIndex)) {
      pressed.add(controlId);
    }
  }

  if (linkLeftStick) {
    const lx = pad.axes[0] ?? 0;
    const ly = pad.axes[1] ?? 0;
    if (ly < -dz) pressed.add('up');
    if (ly > dz) pressed.add('down');
    if (lx < -dz) pressed.add('left');
    if (lx > dz) pressed.add('right');
  }

  const rx = pad.axes[2] ?? 0;
  const ry = pad.axes[3] ?? 0;
  if (ry < -dz) pressed.add('rstick_up');
  if (ry > dz) pressed.add('rstick_down');
  if (rx < -dz) pressed.add('rstick_left');
  if (rx > dz) pressed.add('rstick_right');

  return pressed;
}

export function resolvePadForSlot(
  connected: readonly GamepadLike[],
  deviceIndex: number | 'auto',
  fallbackOrder: number
): GamepadLike | null {
  if (deviceIndex !== 'auto') {
    return connected.find((p) => p.index === deviceIndex) ?? null;
  }
  return connected[fallbackOrder] ?? null;
}

export function getPressedPhysicalControlsForSlot(
  settings: PhysicalGamepadSettings,
  slot: 1 | 2,
  padsSource?: ReadonlyArray<GamepadLike | null>
): Set<PhysicalControlId> {
  if (!settings.enabled) return new Set();
  const connected = getConnectedGamepadList(padsSource);
  const pad = resolvePadForSlot(
    connected,
    slot === 1 ? settings.port1DeviceIndex : settings.port2DeviceIndex,
    slot - 1
  );
  if (!pad) return new Set();
  return readPhysicalControlStates(pad, settings.deadzone, settings.linkLeftStick);
}

/**
 * 標準配列パッド 1 台から AM7J ボタンビット集合を生成する。
 */
export function padToStandardAm7jButtons(pad: GamepadLike, deadzone: number): Am7jButtonFlags {
  const pressed = readPhysicalControlStates(pad, deadzone, true);
  let mask: Am7jButtonFlags = Am7jButtons.None;
  if (pressed.has('up')) mask |= Am7jButtons.Up;
  if (pressed.has('down')) mask |= Am7jButtons.Down;
  if (pressed.has('left')) mask |= Am7jButtons.Left;
  if (pressed.has('right')) mask |= Am7jButtons.Right;
  if (pressed.has('a')) mask |= Am7jButtons.TriggerA;
  if (pressed.has('b')) mask |= Am7jButtons.TriggerB;
  if (pressed.has('start')) mask |= Am7jButtons.Run;
  if (pressed.has('select')) mask |= Am7jButtons.Select;
  return mask;
}

export interface PhysicalGamepadPollResult {
  am7jPort1: Am7jButtonFlags;
  am7jPort2: Am7jButtonFlags;
  connectedCount: number;
  hostActions: HostControlAction[];
}

/**
 * 物理ゲームパッドの状態をフレーム毎にポーリングし、KeyboardMatrix・AM7J・本体アクションへ反映する。
 */
export class PhysicalGamepadPoller {
  private readonly activeVks = new Set<number>();
  private readonly prevHostEdges = new Set<string>();

  clear(matrix: KeyboardMatrix): void {
    for (const vk of this.activeVks) {
      matrix.setGamepadKey(vk, false);
    }
    this.activeVks.clear();
    this.prevHostEdges.clear();
  }

  pollSettings(options: {
    settings: PhysicalGamepadSettings;
    virtualPadMapping: GamepadMapping;
    am7jEnabled: boolean;
    matrix: KeyboardMatrix;
    nowMs?: number;
    padsSource?: ReadonlyArray<GamepadLike | null>;
  }): PhysicalGamepadPollResult {
    const { settings, virtualPadMapping, am7jEnabled, matrix } = options;
    const connected = settings.enabled ? getConnectedGamepadList(options.padsSource) : [];
    const desiredVks = new Set<number>();
    const nextHostEdges = new Set<string>();
    const hostActions: HostControlAction[] = [];
    let am7jPort1: Am7jButtonFlags = Am7jButtons.None;
    let am7jPort2: Am7jButtonFlags = Am7jButtons.None;

    const nowMs =
      options.nowMs ??
      (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const rapidPhaseOn =
      Math.floor((nowMs * Math.max(1, settings.rapidFireHz) * 2) / 1000) % 2 === 0;

    const processSlot = (slotNum: 1 | 2, pad: GamepadLike | null, slotConfig: PhysicalGamepadSlotConfig) => {
      if (!pad) return;
      const pressed = readPhysicalControlStates(pad, settings.deadzone, settings.linkLeftStick);
      for (const meta of PHYSICAL_CONTROL_CATALOG) {
        if (!pressed.has(meta.id)) continue;
        const binding = slotConfig[meta.id];
        if (!binding) continue;

        if (binding.target.kind === 'host') {
          const edgeKey = `${slotNum}:${meta.id}`;
          nextHostEdges.add(edgeKey);
          if (!this.prevHostEdges.has(edgeKey)) {
            hostActions.push(binding.target.action);
          }
          continue;
        }

        if (binding.rapidFire && !rapidPhaseOn) {
          continue;
        }

        switch (binding.target.kind) {
          case 'none':
            break;
          case 'key':
            desiredVks.add(binding.target.vk & 0xff);
            break;
          case 'am7j':
            if (am7jEnabled) {
              const mask = am7jSignalToMask(binding.target.signal);
              if (binding.target.port === 1) am7jPort1 |= mask;
              else am7jPort2 |= mask;
            }
            break;
          case 'virtualPad': {
            const vpadBinding = virtualPadMapping[binding.target.button];
            if (!vpadBinding) break;
            if (vpadBinding.kind === 'key') {
              desiredVks.add(vpadBinding.vk & 0xff);
            } else if (vpadBinding.kind === 'am7j' && am7jEnabled) {
              const mask = am7jSignalToMask(vpadBinding.signal);
              if (slotNum === 1) am7jPort1 |= mask;
              else am7jPort2 |= mask;
            }
            break;
          }
        }
      }
    };

    const pad1 = resolvePadForSlot(connected, settings.port1DeviceIndex, 0);
    const pad2 = resolvePadForSlot(connected, settings.port2DeviceIndex, 1);
    processSlot(1, pad1, settings.slot1);
    processSlot(2, pad2, settings.slot2);

    this.applyMatrixDiff(matrix, desiredVks);
    this.prevHostEdges.clear();
    for (const edge of nextHostEdges) {
      this.prevHostEdges.add(edge);
    }

    return {
      am7jPort1,
      am7jPort2,
      connectedCount: connected.length,
      hostActions,
    };
  }

  /**
   * 従来互換用の簡易ポーリング API。
   */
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

    const desiredVks = new Set<number>();
    let am7jPort1: Am7jButtonFlags = Am7jButtons.None;
    let am7jPort2: Am7jButtonFlags = Am7jButtons.None;

    if (pad1) {
      if (options.target === 'am7j' && options.am7jEnabled) {
        am7jPort1 = padToStandardAm7jButtons(pad1, options.deadzone);
      } else {
        const pressed = readPhysicalControlStates(pad1, options.deadzone, true);
        for (const controlId of pressed) {
          const btnId = CONTROL_TO_GAMEPAD_BUTTON[controlId];
          if (!btnId) continue;
          const binding = options.mapping[btnId];
          if (binding.kind === 'key') {
            desiredVks.add(binding.vk & 0xff);
          } else if (binding.kind === 'am7j' && options.am7jEnabled) {
            am7jPort1 |= am7jSignalToMask(binding.signal);
          }
        }
        if (options.am7jEnabled && hasAnyAm7jBinding(options.mapping) && am7jPort1 === Am7jButtons.None) {
          // 仮想マッピングが部分的な場合は何もしない
        }
      }
    }

    if (pad2 && options.am7jEnabled) {
      am7jPort2 = padToStandardAm7jButtons(pad2, options.deadzone);
    }

    this.applyMatrixDiff(options.matrix, desiredVks);
    return {
      am7jPort1,
      am7jPort2,
      connectedCount: connected.length,
    };
  }

  private applyMatrixDiff(matrix: KeyboardMatrix, desiredVks: Set<number>): void {
    for (const prevVk of this.activeVks) {
      if (!desiredVks.has(prevVk)) {
        matrix.setGamepadKey(prevVk, false);
      }
    }
    for (const vk of desiredVks) {
      matrix.setGamepadKey(vk, true);
    }
    this.activeVks.clear();
    for (const vk of desiredVks) {
      this.activeVks.add(vk);
    }
  }
}
