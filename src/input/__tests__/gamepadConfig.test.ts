import { describe, expect, it } from 'vitest';
import { Am7jButtons } from '../../core/input/Am7jAdapter';
import {
  DefaultGamepadMapping,
  GamepadButtonOrder,
  GamepadPresets,
  am7jSignalToMask,
  cloneGamepadMapping,
  loadGamepadMapping,
} from '../gamepadConfig';

describe('gamepadConfig', () => {
  it('L1..L3 / R3..R1 と補助ボタンを含む全 17 ボタンの既定割り当てと AM7J 割り当てを持つ', () => {
    expect(GamepadButtonOrder).toHaveLength(17);
    for (const id of GamepadButtonOrder) {
      expect(DefaultGamepadMapping[id].vk).toBeGreaterThan(0);
      expect(DefaultGamepadMapping[id].vk).toBeLessThan(256);
      expect(DefaultGamepadMapping[id].label.length).toBeGreaterThan(0);
    }
    expect(DefaultGamepadMapping.l1.label).toBe('1');
    expect(DefaultGamepadMapping.l2.label).toBe('2');
    expect(DefaultGamepadMapping.l3.label).toBe('3');
    expect(DefaultGamepadMapping.r3.label).toBe('F3');
    expect(DefaultGamepadMapping.r2.label).toBe('CTRL');
    expect(DefaultGamepadMapping.r1.label).toBe('F2');
    expect(am7jSignalToMask(DefaultGamepadMapping.a.am7j)).toBe(Am7jButtons.TriggerA);
    expect(am7jSignalToMask(DefaultGamepadMapping.b.am7j)).toBe(Am7jButtons.TriggerB);
    expect(am7jSignalToMask(DefaultGamepadMapping.u1.am7j)).toBe(Am7jButtons.Select);
    expect(am7jSignalToMask(DefaultGamepadMapping.u2.am7j)).toBe(Am7jButtons.Run);
  });

  it('プリセットとクローンが元のマッピングを破壊しない', () => {
    expect(GamepadPresets.length).toBeGreaterThanOrEqual(3);
    const cloned = cloneGamepadMapping(DefaultGamepadMapping);
    cloned.a = { vk: 0x0d, label: 'CR' };
    expect(DefaultGamepadMapping.a.vk).toBe(0x20);
    expect(loadGamepadMapping().a.vk).toBe(0x20);
  });
});
