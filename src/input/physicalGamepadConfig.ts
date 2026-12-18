import type { Am7jSignalId, GamepadButtonId } from './gamepadConfig';

/**
 * 物理ゲームパッド上の操作入力 ID。
 * 標準 17 入力 + 右スティック 4 方向の計 21 項目を扱う。
 */
export type PhysicalControlId =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'a'
  | 'b'
  | 'x'
  | 'y'
  | 'l1'
  | 'r1'
  | 'l2'
  | 'r2'
  | 'select'
  | 'start'
  | 'l3'
  | 'r3'
  | 'home'
  | 'rstick_up'
  | 'rstick_down'
  | 'rstick_left'
  | 'rstick_right';

export type HostControlAction = 'togglePause' | 'rewind' | 'reset';

export type PhysicalTarget =
  | { kind: 'none' }
  | { kind: 'virtualPad'; button: GamepadButtonId }
  | { kind: 'key'; vk: number; label: string }
  | { kind: 'am7j'; port: 1 | 2; signal: Am7jSignalId }
  | { kind: 'host'; action: HostControlAction };

export interface PhysicalControlBinding {
  target: PhysicalTarget;
  rapidFire: boolean;
}

export type PhysicalGamepadSlotConfig = Record<PhysicalControlId, PhysicalControlBinding>;

export type PhysicalGamepadPresetId =
  | 'virtualPad'
  | 'nintendoSwap'
  | 'keyboardCursor'
  | 'am7j1p'
  | 'am7j2p'
  | 'empty';

export interface PhysicalGamepadSettings {
  enabled: boolean;
  port1DeviceIndex: number | 'auto';
  port2DeviceIndex: number | 'auto';
  deadzone: number;
  rapidFireHz: number;
  linkLeftStick: boolean;
  slot1: PhysicalGamepadSlotConfig;
  slot2: PhysicalGamepadSlotConfig;
}

export interface PhysicalControlMeta {
  id: PhysicalControlId;
  label: string;
  shortLabel: string;
  isRightStick?: boolean;
}

export const PHYSICAL_CONTROL_CATALOG: readonly PhysicalControlMeta[] = [
  { id: 'up', label: '十字キー ↑ (D-Pad Up)', shortLabel: '↑' },
  { id: 'down', label: '十字キー ↓ (D-Pad Down)', shortLabel: '↓' },
  { id: 'left', label: '十字キー ← (D-Pad Left)', shortLabel: '←' },
  { id: 'right', label: '十字キー → (D-Pad Right)', shortLabel: '→' },
  { id: 'a', label: 'A ボタン (下 / ×)', shortLabel: 'A' },
  { id: 'b', label: 'B ボタン (右 / ○)', shortLabel: 'B' },
  { id: 'x', label: 'X ボタン (左 / □)', shortLabel: 'X' },
  { id: 'y', label: 'Y ボタン (上 / △)', shortLabel: 'Y' },
  { id: 'l1', label: 'L1 / LB', shortLabel: 'L1' },
  { id: 'r1', label: 'R1 / RB', shortLabel: 'R1' },
  { id: 'l2', label: 'L2 / LT', shortLabel: 'L2' },
  { id: 'r2', label: 'R2 / RT', shortLabel: 'R2' },
  { id: 'select', label: 'SELECT / BACK', shortLabel: 'SEL' },
  { id: 'start', label: 'START / MENU', shortLabel: 'STA' },
  { id: 'l3', label: 'L3 (左スティック押込)', shortLabel: 'L3' },
  { id: 'r3', label: 'R3 (右スティック押込)', shortLabel: 'R3' },
  { id: 'home', label: 'HOME / GUIDE', shortLabel: 'HOME' },
  { id: 'rstick_up', label: '右スティック ↑', shortLabel: 'R↑', isRightStick: true },
  { id: 'rstick_down', label: '右スティック ↓', shortLabel: 'R↓', isRightStick: true },
  { id: 'rstick_left', label: '右スティック ←', shortLabel: 'R←', isRightStick: true },
  { id: 'rstick_right', label: '右スティック →', shortLabel: 'R→', isRightStick: true },
];

export const PRIMARY_PHYSICAL_CONTROLS = PHYSICAL_CONTROL_CATALOG.filter((c) => !c.isRightStick);
export const RIGHT_STICK_PHYSICAL_CONTROLS = PHYSICAL_CONTROL_CATALOG.filter((c) => c.isRightStick);

export interface MzKeyEntry {
  vk: number;
  label: string;
}

/**
 * MZ-1500 キーボードマトリクスで有効な全仮想キーの一覧。
 */
export const MZ_KEY_CATALOG: readonly MzKeyEntry[] = [
  { vk: 0x26, label: '↑' },
  { vk: 0x28, label: '↓' },
  { vk: 0x25, label: '←' },
  { vk: 0x27, label: '→' },
  { vk: 0x20, label: 'SPACE' },
  { vk: 0x0d, label: 'CR' },
  { vk: 0x10, label: 'SHIFT' },
  { vk: 0x11, label: 'CTRL' },
  { vk: 0x08, label: 'BREAK' },
  { vk: 0x09, label: '英数' },
  { vk: 0x21, label: 'GRAPH' },
  { vk: 0x22, label: 'カナ' },
  { vk: 0x2d, label: 'INST' },
  { vk: 0x2e, label: 'DEL' },
  { vk: 0x70, label: 'F1' },
  { vk: 0x71, label: 'F2' },
  { vk: 0x72, label: 'F3' },
  { vk: 0x73, label: 'F4' },
  { vk: 0x74, label: 'F5' },
  ...Array.from({ length: 10 }, (_, i) => ({ vk: 0x30 + i, label: String(i) })),
  ...Array.from({ length: 26 }, (_, i) => ({
    vk: 0x41 + i,
    label: String.fromCharCode(0x41 + i),
  })),
  { vk: 0xbd, label: '-' },
  { vk: 0xde, label: '^' },
  { vk: 0xdc, label: '¥' },
  { vk: 0xc0, label: '@' },
  { vk: 0xdb, label: '[' },
  { vk: 0xbb, label: ';' },
  { vk: 0xba, label: ':' },
  { vk: 0xdd, label: ']' },
  { vk: 0xbc, label: ',' },
  { vk: 0xbe, label: '.' },
  { vk: 0xbf, label: '/' },
  { vk: 0xe2, label: '_' },
  { vk: 0x78, label: '=' },
];

const MZ_KEY_LABEL_MAP = new Map<number, string>(MZ_KEY_CATALOG.map((k) => [k.vk, k.label]));

export const AM7J_SIGNAL_LIST: ReadonlyArray<{ id: Am7jSignalId; label: string }> = [
  { id: 'up', label: '↑ (Up)' },
  { id: 'down', label: '↓ (Down)' },
  { id: 'left', label: '← (Left)' },
  { id: 'right', label: '→ (Right)' },
  { id: 'triggerA', label: 'Trigger A' },
  { id: 'triggerB', label: 'Trigger B' },
  { id: 'run', label: 'RUN' },
  { id: 'select', label: 'SELECT' },
];

export const HOST_ACTION_LIST: ReadonlyArray<{ id: HostControlAction; label: string }> = [
  { id: 'togglePause', label: '一時停止 / 再開' },
  { id: 'rewind', label: '1秒巻き戻し' },
  { id: 'reset', label: 'マシンリセット' },
];

export const VIRTUAL_PAD_BUTTON_LIST: ReadonlyArray<{ id: GamepadButtonId; label: string }> = [
  { id: 'up', label: '十字 ↑' },
  { id: 'down', label: '十字 ↓' },
  { id: 'left', label: '十字 ←' },
  { id: 'right', label: '十字 →' },
  { id: 'a', label: 'A ボタン' },
  { id: 'b', label: 'B ボタン' },
  { id: 'x', label: 'X ボタン' },
  { id: 'y', label: 'Y ボタン' },
  { id: 'l1', label: 'L1' },
  { id: 'l2', label: 'L2' },
  { id: 'l3', label: 'L3' },
  { id: 'r1', label: 'R1' },
  { id: 'r2', label: 'R2' },
  { id: 'r3', label: 'R3' },
  { id: 'u1', label: '補助1' },
  { id: 'u2', label: '補助2' },
  { id: 'u3', label: '補助3' },
];

export function findMzKeyLabel(vk: number): string | null {
  return MZ_KEY_LABEL_MAP.get(vk & 0xff) ?? null;
}

export function createEmptySlotConfig(): PhysicalGamepadSlotConfig {
  const slot = {} as PhysicalGamepadSlotConfig;
  for (const meta of PHYSICAL_CONTROL_CATALOG) {
    slot[meta.id] = { target: { kind: 'none' }, rapidFire: false };
  }
  return slot;
}

function vpad(button: GamepadButtonId, rapidFire = false): PhysicalControlBinding {
  return { target: { kind: 'virtualPad', button }, rapidFire };
}

function keyBind(vk: number, rapidFire = false): PhysicalControlBinding {
  return {
    target: { kind: 'key', vk: vk & 0xff, label: findMzKeyLabel(vk) ?? `0x${vk.toString(16)}` },
    rapidFire,
  };
}

function am7jBind(port: 1 | 2, signal: Am7jSignalId, rapidFire = false): PhysicalControlBinding {
  return { target: { kind: 'am7j', port, signal }, rapidFire };
}

function hostBind(action: HostControlAction): PhysicalControlBinding {
  return { target: { kind: 'host', action }, rapidFire: false };
}

export function createPhysicalPresetSlot(preset: PhysicalGamepadPresetId): PhysicalGamepadSlotConfig {
  const slot = createEmptySlotConfig();
  switch (preset) {
    case 'virtualPad':
    case 'nintendoSwap': {
      slot.up = vpad('up');
      slot.down = vpad('down');
      slot.left = vpad('left');
      slot.right = vpad('right');
      if (preset === 'nintendoSwap') {
        slot.a = vpad('b');
        slot.b = vpad('a');
        slot.x = vpad('y');
        slot.y = vpad('x');
      } else {
        slot.a = vpad('a');
        slot.b = vpad('b');
        slot.x = vpad('x');
        slot.y = vpad('y');
      }
      slot.l1 = vpad('l1');
      slot.l2 = vpad('l2');
      slot.l3 = vpad('l3');
      slot.r1 = vpad('r1');
      slot.r2 = vpad('r2');
      slot.r3 = vpad('r3');
      slot.select = vpad('u1');
      slot.start = vpad('u2');
      slot.home = vpad('u3');
      return slot;
    }
    case 'keyboardCursor': {
      slot.up = keyBind(0x26);
      slot.down = keyBind(0x28);
      slot.left = keyBind(0x25);
      slot.right = keyBind(0x27);
      slot.a = keyBind(0x20); // SPACE
      slot.b = keyBind(0x5a); // Z
      slot.x = keyBind(0x58); // X
      slot.y = keyBind(0x0d); // CR
      slot.l1 = keyBind(0x10); // SHIFT
      slot.r1 = keyBind(0x11); // CTRL
      slot.l2 = hostBind('rewind');
      slot.select = keyBind(0x70); // F1
      slot.start = hostBind('togglePause');
      return slot;
    }
    case 'am7j1p':
    case 'am7j2p': {
      const port: 1 | 2 = preset === 'am7j1p' ? 1 : 2;
      slot.up = am7jBind(port, 'up');
      slot.down = am7jBind(port, 'down');
      slot.left = am7jBind(port, 'left');
      slot.right = am7jBind(port, 'right');
      slot.a = am7jBind(port, 'triggerA');
      slot.b = am7jBind(port, 'triggerB');
      slot.x = am7jBind(port, 'triggerB', true);
      slot.y = am7jBind(port, 'triggerA', true);
      slot.select = am7jBind(port, 'select');
      slot.start = am7jBind(port, 'run');
      return slot;
    }
    case 'empty':
      return slot;
  }
}

export function createDefaultPhysicalGamepadSettings(): PhysicalGamepadSettings {
  return {
    enabled: true,
    port1DeviceIndex: 'auto',
    port2DeviceIndex: 'auto',
    deadzone: 0.25,
    rapidFireHz: 15,
    linkLeftStick: true,
    slot1: createPhysicalPresetSlot('virtualPad'),
    slot2: createPhysicalPresetSlot('am7j2p'),
  };
}

function cloneTarget(target: PhysicalTarget): PhysicalTarget {
  switch (target.kind) {
    case 'none':
      return { kind: 'none' };
    case 'virtualPad':
      return { kind: 'virtualPad', button: target.button };
    case 'key':
      return { kind: 'key', vk: target.vk, label: target.label };
    case 'am7j':
      return { kind: 'am7j', port: target.port, signal: target.signal };
    case 'host':
      return { kind: 'host', action: target.action };
  }
}

export function cloneSlotConfig(slot: PhysicalGamepadSlotConfig): PhysicalGamepadSlotConfig {
  const copy = createEmptySlotConfig();
  for (const meta of PHYSICAL_CONTROL_CATALOG) {
    const src = slot[meta.id];
    if (src) {
      copy[meta.id] = {
        target: cloneTarget(src.target),
        rapidFire: Boolean(src.rapidFire),
      };
    }
  }
  return copy;
}

export function clonePhysicalGamepadSettings(
  settings: PhysicalGamepadSettings
): PhysicalGamepadSettings {
  return {
    ...settings,
    slot1: cloneSlotConfig(settings.slot1),
    slot2: cloneSlotConfig(settings.slot2),
  };
}

const VALID_VPAD_BUTTONS = new Set<string>(VIRTUAL_PAD_BUTTON_LIST.map((b) => b.id));
const VALID_AM7J_SIGNALS = new Set<string>(AM7J_SIGNAL_LIST.map((s) => s.id));
const VALID_HOST_ACTIONS = new Set<string>(HOST_ACTION_LIST.map((h) => h.id));

function parseBinding(raw: unknown, fallback: PhysicalControlBinding): PhysicalControlBinding {
  if (!raw || typeof raw !== 'object') return { target: cloneTarget(fallback.target), rapidFire: fallback.rapidFire };
  const obj = raw as { target?: Record<string, unknown>; rapidFire?: unknown };
  const rapidFire = Boolean(obj.rapidFire);
  const t = obj.target;
  if (!t || typeof t !== 'object') return { target: cloneTarget(fallback.target), rapidFire };
  switch (t.kind) {
    case 'none':
      return { target: { kind: 'none' }, rapidFire: false };
    case 'virtualPad':
      if (typeof t.button === 'string' && VALID_VPAD_BUTTONS.has(t.button)) {
        return { target: { kind: 'virtualPad', button: t.button as GamepadButtonId }, rapidFire };
      }
      break;
    case 'key':
      if (typeof t.vk === 'number') {
        const vk = t.vk & 0xff;
        const label = findMzKeyLabel(vk);
        if (label) {
          return { target: { kind: 'key', vk, label }, rapidFire };
        }
      }
      break;
    case 'am7j':
      if ((t.port === 1 || t.port === 2) && typeof t.signal === 'string' && VALID_AM7J_SIGNALS.has(t.signal)) {
        return {
          target: { kind: 'am7j', port: t.port, signal: t.signal as Am7jSignalId },
          rapidFire,
        };
      }
      break;
    case 'host':
      if (typeof t.action === 'string' && VALID_HOST_ACTIONS.has(t.action)) {
        return { target: { kind: 'host', action: t.action as HostControlAction }, rapidFire: false };
      }
      break;
  }
  return { target: cloneTarget(fallback.target), rapidFire: fallback.rapidFire };
}

function parseSlot(raw: unknown, fallback: PhysicalGamepadSlotConfig): PhysicalGamepadSlotConfig {
  const out = cloneSlotConfig(fallback);
  if (!raw || typeof raw !== 'object') return out;
  const record = raw as Record<string, unknown>;
  for (const meta of PHYSICAL_CONTROL_CATALOG) {
    if (record[meta.id] !== undefined) {
      out[meta.id] = parseBinding(record[meta.id], fallback[meta.id]);
    }
  }
  return out;
}

function parseDeviceIndex(val: unknown): number | 'auto' {
  if (val === 'auto') return 'auto';
  if (typeof val === 'number' && Number.isInteger(val) && val >= 0 && val <= 7) {
    return val;
  }
  return 'auto';
}

export function clampDeadzone(val: number): number {
  if (!Number.isFinite(val)) return 0.25;
  return Math.min(0.7, Math.max(0.1, Math.round(val * 100) / 100));
}

export function clampRapidFireHz(val: number): number {
  if (!Number.isFinite(val)) return 15;
  return Math.min(30, Math.max(5, Math.round(val)));
}

const STORAGE_KEY = 'mz1500.physicalGamepad.v1';

export function loadPhysicalGamepadSettings(): PhysicalGamepadSettings {
  const defaults = createDefaultPhysicalGamepadSettings();
  try {
    if (typeof localStorage === 'undefined') return defaults;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PhysicalGamepadSettings>;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : defaults.enabled,
      port1DeviceIndex: parseDeviceIndex(parsed.port1DeviceIndex),
      port2DeviceIndex: parseDeviceIndex(parsed.port2DeviceIndex),
      deadzone:
        typeof parsed.deadzone === 'number' ? clampDeadzone(parsed.deadzone) : defaults.deadzone,
      rapidFireHz:
        typeof parsed.rapidFireHz === 'number'
          ? clampRapidFireHz(parsed.rapidFireHz)
          : defaults.rapidFireHz,
      linkLeftStick:
        typeof parsed.linkLeftStick === 'boolean' ? parsed.linkLeftStick : defaults.linkLeftStick,
      slot1: parseSlot(parsed.slot1, defaults.slot1),
      slot2: parseSlot(parsed.slot2, defaults.slot2),
    };
  } catch {
    return defaults;
  }
}

export function savePhysicalGamepadSettings(settings: PhysicalGamepadSettings): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ストレージ容量超過やプライベートブラウズ時は無視
  }
}

export function formatPhysicalTargetLabel(target: PhysicalTarget): string {
  switch (target.kind) {
    case 'none':
      return '未割当';
    case 'virtualPad': {
      const entry = VIRTUAL_PAD_BUTTON_LIST.find((b) => b.id === target.button);
      return `仮想Pad: ${entry?.label ?? target.button}`;
    }
    case 'key':
      return `Key: ${target.label}`;
    case 'am7j':
      return `AM7J ${target.port}P: ${target.signal}`;
    case 'host': {
      const entry = HOST_ACTION_LIST.find((h) => h.id === target.action);
      return `本体: ${entry?.label ?? target.action}`;
    }
  }
}
