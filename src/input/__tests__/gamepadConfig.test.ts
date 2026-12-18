import { describe, expect, it } from 'vitest';
import {
  DefaultGamepadMapping,
  GamepadButtonOrder,
  GamepadPresets,
  cloneGamepadMapping,
  loadGamepadMapping,
} from '../gamepadConfig';

describe('gamepadConfig', () => {
  it('L1/L2/R1/R2 と補助ボタンを含む全 15 ボタンの既定割り当てを持つ', () => {
    expect(GamepadButtonOrder).toHaveLength(15);
    for (const id of GamepadButtonOrder) {
      expect(DefaultGamepadMapping[id].vk).toBeGreaterThan(0);
      expect(DefaultGamepadMapping[id].vk).toBeLessThan(256);
      expect(DefaultGamepadMapping[id].label.length).toBeGreaterThan(0);
    }
    expect(DefaultGamepadMapping.l1.label).toBe('1');
    expect(DefaultGamepadMapping.l2.label).toBe('2');
    expect(DefaultGamepadMapping.r1.label).toBe('F2');
    expect(DefaultGamepadMapping.r2.label).toBe('CTRL');
  });

  it('プリセットとクローンが元のマッピングを破壊しない', () => {
    expect(GamepadPresets.length).toBeGreaterThanOrEqual(3);
    const cloned = cloneGamepadMapping(DefaultGamepadMapping);
    cloned.a = { vk: 0x0d, label: 'CR' };
    expect(DefaultGamepadMapping.a.vk).toBe(0x20);
    expect(loadGamepadMapping().a.vk).toBe(0x20);
  });
});
