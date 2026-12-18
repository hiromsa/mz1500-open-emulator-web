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

    // A(0 -> SPACE=0x20), LeftStick 上 (-0.8) -> ↑(0x26)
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

    // Col 6 row 4 = 0x20 (SPACE)
    matrix.setColumn(6);
    expect((matrix.getPortBData() & (1 << 4)) === 0).toBe(true);
    // Col 7 row 5 = 0x26 (UP)
    matrix.setColumn(7);
    expect((matrix.getPortBData() & (1 << 5)) === 0).toBe(true);

    // 離す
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

  it('AM7J 有効・対象が am7j のとき 1P/2P 両方のコントローラーを AM7J フラグへ変換する', () => {
    const matrix = new KeyboardMatrix();
    const poller = new PhysicalGamepadPoller();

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

    // target === 'am7j' 時は KeyboardMatrix へは書かない
    matrix.setColumn(6);
    expect(matrix.getPortBData()).toBe(0xff);

    // パッド設定のカスタム AM7J 割り当て (例: L1 -> RUN) が反映される
    const customMapping = cloneGamepadMapping(DefaultGamepadMapping);
    customMapping.l1 = { ...customMapping.l1, am7j: 'run' };
    const customRes = poller.poll({
      enabled: true,
      target: 'am7j',
      am7jEnabled: true,
      deadzone: 0.3,
      mapping: customMapping,
      matrix,
      padsSource: [createMockPad(0, [4])], // L1
    });
    expect(customRes.am7jPort1).toBe(Am7jButtons.Run);
  });
});
