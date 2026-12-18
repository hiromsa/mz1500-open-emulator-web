import { describe, expect, it } from 'vitest';
import { KeyboardAutoTyper } from '../../core/input/KeyboardAutoTyper';
import { KeyboardMatrix } from '../../core/input/KeyboardMatrix';
import {
  AlphaFlickPads,
  GraphicFlickPads,
  HiraganaFlickPads,
  KanaFlickPads,
  getFlickOption,
  resolveFlickDirection,
  resolveMzCharacterStroke,
  toHiraganaText,
} from '../flickLayouts';
import { FullMainRows, MobileAlphaRows, MobileSymbolRows } from '../keyboardLayouts';
import { buildGraphicGlyphSvgPath } from '../mz1500GraphicGlyphs';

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

  it('MZ-1500 グラフィック記号/漢字の全 49 文字をフリック絵文字ページと SVG パスで網羅する', () => {
    expect(GraphicFlickPads).toHaveLength(12);

    const expectedGraphicCodes = new Set<number>();
    for (const row of FullMainRows) {
      for (const key of row) {
        if (key.graphicCode !== undefined) {
          expectedGraphicCodes.add(key.graphicCode);
        }
      }
    }
    expect(expectedGraphicCodes.size).toBe(49);

    const flickGraphicCodes = new Set<number>();
    for (const pad of GraphicFlickPads) {
      for (const dir of ['center', 'left', 'up', 'right', 'down'] as const) {
        const opt = pad[dir];
        if (opt?.graphicCode !== undefined) {
          flickGraphicCodes.add(opt.graphicCode);
          expect(opt.requiredMode).toBe('graph');
          expect(buildGraphicGlyphSvgPath(null, opt.graphicCode)).toBeTruthy();
        }
      }
    }

    for (const code of expectedGraphicCodes) {
      expect(flickGraphicCodes.has(code)).toBe(true);
    }

    const customFont = new Uint8Array(4096);
    customFont[0x53 * 8] = 0x81; // 2ピクセルのみの上書きテスト
    expect(buildGraphicGlyphSvgPath(customFont, 0x53)).toBe('M0,0h1v1h-1zM7,0h1v1h-1z');
  });

  it('ひらがなフリック配列・文字変換および CTRL+カナ 送出が正しく動作する', () => {
    expect(HiraganaFlickPads).toHaveLength(12);
    expect(HiraganaFlickPads[0].center.label).toBe('あ');
    expect(HiraganaFlickPads[0].center.requiredMode).toBe('hiragana');
    expect(HiraganaFlickPads[0].left?.label).toBe('い');
    expect(toHiraganaText('イウエオ')).toBe('いうえお');
    expect(resolveMzCharacterStroke('あ')).toEqual({ vk: 0x31 });

    const matrix = new KeyboardMatrix();
    const typer = new KeyboardAutoTyper(matrix);
    typer.enqueueKeys([{ vk: 0x22, ctrl: true }], 2);

    typer.advanceFrame();
    matrix.setColumn(8); // CTRL = col 8 bit 6
    expect(matrix.getPortBData() & 0x40).toBe(0x00);
    matrix.setColumn(0); // カナ = col 0 bit 7
    expect(matrix.getPortBData() & 0x80).toBe(0x00);

    typer.advanceFrame();
    typer.advanceFrame();
    matrix.setColumn(8);
    expect(matrix.getPortBData() & 0x40).toBe(0x40);
    matrix.setColumn(0);
    expect(matrix.getPortBData() & 0x80).toBe(0x80);
  });

  it('コンパクト配列の英数ページと記号ページの行数が一致し高さが変化しない', () => {
    expect(MobileSymbolRows).toHaveLength(MobileAlphaRows.length);
  });
});
