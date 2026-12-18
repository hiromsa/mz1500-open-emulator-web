import { describe, expect, it } from 'vitest';
import { Am7jButtons } from '../../core/input/Am7jAdapter';
import {
  DefaultGamepadMapping,
  GamepadButtonOrder,
  GamepadPresets,
  am7jSignalToMask,
  cloneGamepadMapping,
  hasAnyAm7jBinding,
  loadGamepadMapping,
} from '../gamepadConfig';

describe('gamepadConfig', () => {
  it('L1..L3 / R3..R1 と補助ボタンを含む全 17 ボタンの既定割り当てを持つ', () => {
    expect(GamepadButtonOrder).toHaveLength(17);
    for (const id of GamepadButtonOrder) {
      const binding = DefaultGamepadMapping[id];
      expect(binding.kind).toBe('key');
      if (binding.kind === 'key') {
        expect(binding.vk).toBeGreaterThan(0);
        expect(binding.vk).toBeLessThan(256);
      }
      expect(binding.label.length).toBeGreaterThan(0);
    }
    expect(DefaultGamepadMapping.l1.label).toBe('1');
    expect(DefaultGamepadMapping.l2.label).toBe('2');
    expect(DefaultGamepadMapping.l3.label).toBe('3');
    expect(DefaultGamepadMapping.r3.label).toBe('F3');
    expect(DefaultGamepadMapping.r2.label).toBe('CTRL');
    expect(DefaultGamepadMapping.r1.label).toBe('F2');
  });

  it('AM7J プリセットはキー割り当てと AM7J ボタン割り当てを混在でき、クローンが元を破壊しない', () => {
    expect(GamepadPresets.length).toBeGreaterThanOrEqual(4);
    const am7jPreset = GamepadPresets.find((p) => p.id === 'am7j');
    expect(am7jPreset).toBeDefined();
    expect(hasAnyAm7jBinding(DefaultGamepadMapping)).toBe(false);
    expect(hasAnyAm7jBinding(am7jPreset!.mapping)).toBe(true);
    expect(am7jPreset!.mapping.a).toEqual({ kind: 'am7j', signal: 'triggerA', label: 'TRG-A' });
    expect(am7jPreset!.mapping.l1).toEqual({ kind: 'key', vk: 0x31, label: '1' });
    expect(am7jSignalToMask('triggerA')).toBe(Am7jButtons.TriggerA);

    const cloned = cloneGamepadMapping(DefaultGamepadMapping);
    cloned.a = { kind: 'key', vk: 0x0d, label: 'CR' };
    expect(DefaultGamepadMapping.a).toEqual({ kind: 'key', vk: 0x20, label: 'SPACE' });
    expect(loadGamepadMapping().a).toEqual({ kind: 'key', vk: 0x20, label: 'SPACE' });
  });
});
