import { describe, expect, it } from 'vitest';
import { KeyboardAutoTyper } from '../../core/input/KeyboardAutoTyper';
import { KeyboardMatrix } from '../../core/input/KeyboardMatrix';
import {
  AlphaFlickPads,
  KanaFlickPads,
  getFlickOption,
  resolveFlickDirection,
  resolveMzCharacterStroke,
} from '../flickLayouts';

describe('flickLayouts', () => {
  it('スワイプ量に応じて 5 方向のフリック判定を行う', () => {
    const padA = AlphaFlickPads[1]; // A / B / C / 2 / @
    expect(resolveFlickDirection(padA, 0, 0)).toBe('center');
    expect(resolveFlickDirection(padA, 10, -12)).toBe('center');
    expect(resolveFlickDirection(padA, -30, 4)).toBe('left');
    expect(resolveFlickDirection(padA, 2, -28)).toBe('up');
    expect(resolveFlickDirection(padA, 32, -5)).toBe('right');
    expect(resolveFlickDirection(padA, -4, 30)).toBe('down');

    expect(getFlickOption(padA, 'center').label).toBe('A');
    expect(getFlickOption(padA, 'left').label).toBe('B');
    expect(getFlickOption(padA, 'up').label).toBe('C');
    expect(getFlickOption(padA, 'right').label).toBe('2');
    expect(getFlickOption(padA, 'down').label).toBe('@');
  });

  it('記号の SHIFT 有無とカタカナ配列のマッピングを解決する', () => {
    expect(resolveMzCharacterStroke('"')).toEqual({ vk: 0x32, shift: true });
    expect(resolveMzCharacterStroke('!')).toEqual({ vk: 0x31, shift: true });
    expect(resolveMzCharacterStroke('(')).toEqual({ vk: 0x38, shift: true });
    expect(resolveMzCharacterStroke('=')).toEqual({ vk: 0x78, shift: false });
    expect(resolveMzCharacterStroke('+')).toEqual({ vk: 0xde, shift: false });

    expect(resolveMzCharacterStroke('ア')).toEqual({ vk: 0x31 });
    expect(resolveMzCharacterStroke('カ')).toEqual({ vk: 0x51 });
    expect(resolveMzCharacterStroke('ン')).toEqual({ vk: 0x78 });
    expect(resolveMzCharacterStroke('゛')).toEqual({ vk: 0xba });
    expect(KanaFlickPads).toHaveLength(12);
  });

  it('KeyboardAutoTyper.enqueueKeys で連続フリックと SHIFT 付き文字を取りこぼさず送出する', () => {
    const matrix = new KeyboardMatrix();
    const typer = new KeyboardAutoTyper(matrix);

    typer.enqueueKeys([resolveMzCharacterStroke('"')], 2);
    typer.enqueueKeys([resolveMzCharacterStroke('R')], 2);

    // 1文字目 '"' (vk=0x32 + SHIFT=0x10) 押下
    typer.advanceFrame();
    matrix.setColumn(8); // SHIFT col 8 bit 0
    expect(matrix.getPortBData() & 0x01).toBe(0x00);
    matrix.setColumn(5); // '2' col 5 bit 6
    expect(matrix.getPortBData() & 0x40).toBe(0x00);

    // 2フレーム経過後に解放
    typer.advanceFrame();
    typer.advanceFrame();
    matrix.setColumn(8);
    expect(matrix.getPortBData() & 0x01).toBe(0x01);

    // ReleaseFrames=2 経過後に 'R' (vk=0x52) が押下される
    typer.advanceFrame();
    typer.advanceFrame();
    typer.advanceFrame();
    matrix.setColumn(2); // 'R' col 2 bit 6
    expect(matrix.getPortBData() & 0x40).toBe(0x00);
    matrix.setColumn(8); // SHIFT は押されない
    expect(matrix.getPortBData() & 0x01).toBe(0x01);
  });
});
