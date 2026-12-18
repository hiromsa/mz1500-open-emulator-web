import { describe, expect, it } from 'vitest';
import { Am7jButtons } from '../../core/input/Am7jAdapter';
import { KeyboardMatrix } from '../../core/input/KeyboardMatrix';
import {
  DefaultGamepadMapping,
  cloneGamepadMapping,
} from '../gamepadConfig';
import {
  createDefaultPhysicalGamepadSettings,
  createPhysicalPresetSlot,
} from '../physicalGamepadConfig';
import {
  PhysicalGamepadPoller,
  readPhysicalControlStates,
  type GamepadLike,
} from '../webGamepad';

function createMockPad(
  index: number,
  pressedButtons: number[],
  axes: number[] = [0, 0, 0, 0],
): GamepadLike {
  const buttons = Array.from({ length: 17 }, (_, i) => ({
    pressed: pressedButtons.includes(i),
    value: pressedButtons.includes(i) ? 1 : 0,
  }));
  return {
    index,
    id: `Mock Pad ${index}`,
    mapping: 'standard',
    connected: true,
    buttons,
    axes,
  };
}

describe('PhysicalGamepadPoller (Web Gamepad API)', () => {
  it('D-Pad と左スティックを KeyboardMatrix のゲームパッドレイヤへ反映し、離すと解除する', () => {
    const matrix = new KeyboardMatrix();
    const poller = new PhysicalGamepadPoller();

    const pad1 = createMockPad(0, [0], [0, -0.8]);
    poller.poll({
      enabled: true,
      target: 'keyboard',
      am7jEnabled: false,
      deadzone: 0.3,
      mapping: DefaultGamepadMapping,
      matrix,
      padsSource: [pad1],
    });

    matrix.setColumn(6);
    expect((matrix.getPortBData() & (1 << 4)) === 0).toBe(true);
    matrix.setColumn(7);
    expect((matrix.getPortBData() & (1 << 5)) === 0).toBe(true);

    poller.poll({
      enabled: true,
      target: 'keyboard',
      am7jEnabled: false,
      deadzone: 0.3,
      mapping: DefaultGamepadMapping,
      matrix,
      padsSource: [createMockPad(0, [])],
    });
    matrix.setColumn(6);
    expect(matrix.getPortBData()).toBe(0xff);
    matrix.setColumn(7);
    expect(matrix.getPortBData()).toBe(0xff);
  });

  it('キー割り当てと AM7J 割り当ての混在・および 1P/2P AM7J 出力が正しく機能する', () => {
    const matrix = new KeyboardMatrix();
    const poller = new PhysicalGamepadPoller();

    // 1P/2P 標準 AM7J 出力確認
    const pad1 = createMockPad(0, [12, 0, 9]); // Up + TriggerA + Run(Start)
    const pad2 = createMockPad(1, [15, 1, 8]); // Right + TriggerB + Select(Back)
    const result = poller.poll({
      enabled: true,
      target: 'am7j',
      am7jEnabled: true,
      deadzone: 0.3,
      mapping: DefaultGamepadMapping,
      matrix,
      padsSource: [pad1, pad2],
    });
    expect(result.connectedCount).toBe(2);
    expect(result.am7jPort1).toBe(Am7jButtons.Up | Am7jButtons.TriggerA | Am7jButtons.Run);
    expect(result.am7jPort2).toBe(Am7jButtons.Right | Am7jButtons.TriggerB | Am7jButtons.Select);

    // 混在マッピング (L1 -> AM7J RUN, A -> SPACE)
    const mixed = cloneGamepadMapping(DefaultGamepadMapping);
    mixed.l1 = { kind: 'am7j', signal: 'run', label: 'RUN' };
    const mixedRes = poller.poll({
      enabled: true,
      target: 'keyboard',
      am7jEnabled: true,
      deadzone: 0.3,
      mapping: mixed,
      matrix,
      padsSource: [createMockPad(0, [4, 0])], // L1 + A
    });
    expect(mixedRes.am7jPort1).toBe(Am7jButtons.Run);
    matrix.setColumn(6);
    expect((matrix.getPortBData() & (1 << 4)) === 0).toBe(true); // SPACE
  });
});

describe('PhysicalGamepadPoller.pollSettings (個別マッピング・連射・本体操作・左右スティック)', () => {
  it('virtualPad 割り当ては仮想パッド設定 (キー/AM7J混在) に追従する', () => {
    const matrix = new KeyboardMatrix();
    const poller = new PhysicalGamepadPoller();
    const settings = createDefaultPhysicalGamepadSettings();
    settings.slot1 = createPhysicalPresetSlot('nintendoSwap'); // 物理A -> 仮想B, 物理B -> 仮想A

    const vpad = cloneGamepadMapping(DefaultGamepadMapping); // 仮想A=SPACE, 仮想B=Z
    vpad.u2 = { kind: 'am7j', signal: 'run', label: 'RUN' }; // 物理START -> 仮想補助2 -> AM7J RUN

    const res = poller.pollSettings({
      settings,
      virtualPadMapping: vpad,
      am7jEnabled: true,
      matrix,
      nowMs: 0,
      padsSource: [createMockPad(0, [0, 9])], // 物理A + 物理START
    });

    // 物理A -> 仮想B (Z: col1 bit6)
    matrix.setColumn(1);
    expect((matrix.getPortBData() & (1 << 6)) === 0).toBe(true);
    // 物理A だけなので仮想A (SPACE: col6 bit4) は押されない
    matrix.setColumn(6);
    expect((matrix.getPortBData() & (1 << 4)) === 0).toBe(false);
    // 物理START -> 仮想補助2 (AM7J RUN)
    expect(res.am7jPort1).toBe(Am7jButtons.Run);
  });

  it('連射指定ボタンが rapidFireHz に応じて ON/OFF 振動する', () => {
    const matrix = new KeyboardMatrix();
    const poller = new PhysicalGamepadPoller();
    const settings = createDefaultPhysicalGamepadSettings();
    settings.rapidFireHz = 10; // 100ms 周期: 0-49ms ON, 50-99ms OFF
    settings.slot1.a = { target: { kind: 'key', vk: 0x20, label: 'SPACE' }, rapidFire: true };

    poller.pollSettings({
      settings,
      virtualPadMapping: DefaultGamepadMapping,
      am7jEnabled: false,
      matrix,
      nowMs: 10,
      padsSource: [createMockPad(0, [0])],
    });
    matrix.setColumn(6);
    expect((matrix.getPortBData() & (1 << 4)) === 0).toBe(true);

    poller.pollSettings({
      settings,
      virtualPadMapping: DefaultGamepadMapping,
      am7jEnabled: false,
      matrix,
      nowMs: 60,
      padsSource: [createMockPad(0, [0])],
    });
    matrix.setColumn(6);
    expect((matrix.getPortBData() & (1 << 4)) === 0).toBe(false);
  });

  it('linkLeftStick の有無および右スティック軸が正しく認識される', () => {
    const pad = createMockPad(0, [], [0, -0.8, 0.85, 0]);
    const linked = readPhysicalControlStates(pad, 0.25, true);
    expect(linked.has('up')).toBe(true);
    expect(linked.has('rstick_right')).toBe(true);

    const unlinked = readPhysicalControlStates(pad, 0.25, false);
    expect(unlinked.has('up')).toBe(false);
    expect(unlinked.has('rstick_right')).toBe(true);
  });

  it('本体アクション (host) は押下立ち上がりのみ 1 回発火する', () => {
    const matrix = new KeyboardMatrix();
    const poller = new PhysicalGamepadPoller();
    const settings = createDefaultPhysicalGamepadSettings();
    settings.slot1.start = { target: { kind: 'host', action: 'togglePause' }, rapidFire: false };

    const r1 = poller.pollSettings({
      settings,
      virtualPadMapping: DefaultGamepadMapping,
      am7jEnabled: false,
      matrix,
      padsSource: [createMockPad(0, [9])],
    });
    const r2 = poller.pollSettings({
      settings,
      virtualPadMapping: DefaultGamepadMapping,
      am7jEnabled: false,
      matrix,
      padsSource: [createMockPad(0, [9])],
    });
    const r3 = poller.pollSettings({
      settings,
      virtualPadMapping: DefaultGamepadMapping,
      am7jEnabled: false,
      matrix,
      padsSource: [createMockPad(0, [])],
    });
    const r4 = poller.pollSettings({
      settings,
      virtualPadMapping: DefaultGamepadMapping,
      am7jEnabled: false,
      matrix,
      padsSource: [createMockPad(0, [9])],
    });

    expect(r1.hostActions).toEqual(['togglePause']);
    expect(r2.hostActions).toEqual([]);
    expect(r3.hostActions).toEqual([]);
    expect(r4.hostActions).toEqual(['togglePause']);
  });
});
