import { describe, expect, it } from 'vitest';
import { Am7jButtons } from '../../core/input/Am7jAdapter';
import { KeyboardMatrix } from '../../core/input/KeyboardMatrix';
import { DefaultGamepadMapping, cloneGamepadMapping } from '../gamepadConfig';
import { PhysicalGamepadPoller, type GamepadLike } from '../webGamepad';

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
