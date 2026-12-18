import { describe, expect, it } from 'vitest';
import { KeyboardMatrix } from '../../core/input/KeyboardMatrix';
import { HostKeyboardSession, resolveHostKey, ShiftOverride } from '../keyMap';

function isMatrixKeyPressed(matrix: KeyboardMatrix, col: number, row: number): boolean {
  matrix.setColumn(col);
  return (matrix.getPortBData() & (1 << row)) === 0;
}

describe('keyMap / HostKeyboardSession', () => {
  it('英字・数字・ファンクションキー・特殊キーを正しく解決する', () => {
    expect(resolveHostKey({ code: 'KeyF', key: 'f' })?.virtualKeyCode).toBe(0x46);
    expect(resolveHostKey({ code: 'KeyG', key: 'g' })?.virtualKeyCode).toBe(0x47);
    expect(resolveHostKey({ code: 'Digit1', key: '1' })?.virtualKeyCode).toBe(0x31);
    expect(resolveHostKey({ code: 'Numpad5', key: '5' })?.virtualKeyCode).toBe(0x35);
    expect(resolveHostKey({ code: 'Tab', key: 'Tab' })?.virtualKeyCode).toBe(0x09);
    expect(resolveHostKey({ code: 'Backspace', key: 'Backspace' })?.virtualKeyCode).toBe(0x08);
    expect(resolveHostKey({ code: 'NonConvert', key: 'NonConvert' })?.virtualKeyCode).toBe(0x21);
    expect(resolveHostKey({ code: 'Convert', key: 'Convert' })?.virtualKeyCode).toBe(0x22);
    expect(resolveHostKey({ code: 'F1', key: 'F1' })?.virtualKeyCode).toBe(0x70);
  });

  it('JIS/US の記号入力に対して適切な ShiftOverride を返す', () => {
    // Shift+- の '=' は MZ-1500 の独立 '=' キーを SHIFT 無しで押す
    expect(resolveHostKey({ code: 'Minus', key: '=' })).toEqual({
      virtualKeyCode: 0x78,
      shiftOverride: ShiftOverride.ForceReleased,
    });
    // '"' (JIS Shift+2 等) は '2' + SHIFT 強制押下
    expect(resolveHostKey({ code: 'Digit2', key: '"' })).toEqual({
      virtualKeyCode: 0x32,
      shiftOverride: ShiftOverride.ForcePressed,
    });
    // US キーボード等の '_' (Shift+-) は 0xE2 + SHIFT 強制押下
    expect(resolveHostKey({ code: 'Minus', key: '_' })).toEqual({
      virtualKeyCode: 0xe2,
      shiftOverride: ShiftOverride.ForcePressed,
    });
    // JIS キーボードの IntlRo ('\' / 'ろ') は特殊キー '? / →' (0xE2) としてそのまま扱う
    expect(resolveHostKey({ code: 'IntlRo', key: '\\' })).toEqual({
      virtualKeyCode: 0xe2,
      shiftOverride: ShiftOverride.Preserve,
    });
  });

  it('HostKeyboardSession が Shift 補正とキー解放を正確に管理する', () => {
    const matrix = new KeyboardMatrix();
    const session = new HostKeyboardSession();

    // 物理 Shift を押しながら '=' (JIS では Shift+-) を入力した場合、マトリクス上の SHIFT は解放される
    session.handleKeyDown(matrix, { code: 'ShiftLeft', key: 'Shift' });
    expect(isMatrixKeyPressed(matrix, 8, 0)).toBe(true); // SHIFT (col 8, row 0)

    session.handleKeyDown(matrix, { code: 'Minus', key: '=' });
    expect(isMatrixKeyPressed(matrix, 0, 5)).toBe(true); // '=' (0x78, col 0, row 5)
    expect(isMatrixKeyPressed(matrix, 8, 0)).toBe(false); // ForceReleased により SHIFT OFF

    // '=' 解放時に物理 Shift がまだ押されていれば SHIFT が復帰する
    session.handleKeyUp(matrix, { code: 'Minus', key: '=' });
    expect(isMatrixKeyPressed(matrix, 0, 5)).toBe(false);
    expect(isMatrixKeyPressed(matrix, 8, 0)).toBe(true);

    // clearAll ですべて解放
    session.clearAll(matrix);
    expect(isMatrixKeyPressed(matrix, 8, 0)).toBe(false);
  });

  it('metaKey / altKey 付きショートカットはエミュレータへ渡さない', () => {
    const matrix = new KeyboardMatrix();
    const session = new HostKeyboardSession();

    expect(session.handleKeyDown(matrix, { code: 'KeyR', key: 'r', metaKey: true })).toBe(false);
    expect(session.handleKeyDown(matrix, { code: 'Tab', key: 'Tab', altKey: true })).toBe(false);
  });
});
