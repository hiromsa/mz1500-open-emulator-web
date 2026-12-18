import { describe, expect, it, beforeEach } from 'vitest';
import {
  clampDeadzone,
  clampRapidFireHz,
  clonePhysicalGamepadSettings,
  createDefaultPhysicalGamepadSettings,
  createPhysicalPresetSlot,
  findMzKeyLabel,
  formatPhysicalTargetLabel,
  loadPhysicalGamepadSettings,
  savePhysicalGamepadSettings,
} from '../physicalGamepadConfig';

describe('physicalGamepadConfig', () => {
  beforeEach(() => {
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
  });

  it('プリセット (任天堂配列・キーボード・AM7J) を正しく構築できる', () => {
    const nintendo = createPhysicalPresetSlot('nintendoSwap');
    expect(nintendo.a.target).toEqual({ kind: 'virtualPad', button: 'b' });
    expect(nintendo.b.target).toEqual({ kind: 'virtualPad', button: 'a' });
    expect(nintendo.x.target).toEqual({ kind: 'virtualPad', button: 'y' });
    expect(nintendo.y.target).toEqual({ kind: 'virtualPad', button: 'x' });

    const cursor = createPhysicalPresetSlot('keyboardCursor');
    expect(cursor.a.target).toEqual({ kind: 'key', vk: 0x20, label: 'SPACE' });
    expect(cursor.start.target).toEqual({ kind: 'host', action: 'togglePause' });

    const am7j2p = createPhysicalPresetSlot('am7j2p');
    expect(am7j2p.a.target).toEqual({ kind: 'am7j', port: 2, signal: 'triggerA' });
    expect(am7j2p.x.rapidFire).toBe(true);
  });

  it('値クランプ・MZキー検索・フォーマットが仕様通りに動作する', () => {
    expect(clampDeadzone(0.01)).toBe(0.1);
    expect(clampDeadzone(0.95)).toBe(0.7);
    expect(clampRapidFireHz(1)).toBe(5);
    expect(clampRapidFireHz(60)).toBe(30);
    expect(findMzKeyLabel(0x20)).toBe('SPACE');
    expect(findMzKeyLabel(0xff)).toBeNull();
    expect(formatPhysicalTargetLabel({ kind: 'key', vk: 0x20, label: 'SPACE' })).toBe('Key: SPACE');
    expect(formatPhysicalTargetLabel({ kind: 'none' })).toBe('未割当');
  });

  it('clonePhysicalGamepadSettings で独立コピーされ、save/load が往復する', () => {
    const settings = createDefaultPhysicalGamepadSettings();
    settings.deadzone = 0.4;
    settings.rapidFireHz = 20;
    settings.linkLeftStick = false;
    settings.slot1.a = { target: { kind: 'key', vk: 0x5a, label: 'Z' }, rapidFire: true };

    const copy = clonePhysicalGamepadSettings(settings);
    copy.slot1.a.target = { kind: 'none' };
    expect(settings.slot1.a.target).toEqual({ kind: 'key', vk: 0x5a, label: 'Z' });

    if (typeof localStorage !== 'undefined') {
      savePhysicalGamepadSettings(settings);
      const loaded = loadPhysicalGamepadSettings();
      expect(loaded.deadzone).toBe(0.4);
      expect(loaded.rapidFireHz).toBe(20);
      expect(loaded.linkLeftStick).toBe(false);
      expect(loaded.slot1.a).toEqual({
        target: { kind: 'key', vk: 0x5a, label: 'Z' },
        rapidFire: true,
      });
    }
  });
});
