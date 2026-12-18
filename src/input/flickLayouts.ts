import type { AutoKeyStroke } from '../core/input/KeyboardAutoTyper';
import { ShiftOverride, tryMapSymbolicCharacter } from './keyMap';

export type FlickDirection = 'center' | 'left' | 'up' | 'right' | 'down';
export type FlickPageMode = 'alpha' | 'num' | 'kana' | 'hiragana' | 'graphic';
export type MzInputMode = 'normal' | 'kana' | 'hiragana' | 'graph';

export interface FlickOption {
  label: string;
  stroke: AutoKeyStroke;
  graphicCode?: number;
  requiredMode?: MzInputMode;
}

export interface FlickPadSpec {
  id: string;
  hint?: string;
  center: FlickOption;
  left?: FlickOption;
  up?: FlickOption;
  right?: FlickOption;
  down?: FlickOption;
}

const KanaCharMap: Record<string, AutoKeyStroke> = {
  ア: { vk: 0x31 },
  イ: { vk: 0x32 },
  ウ: { vk: 0x33 },
  エ: { vk: 0x34 },
  オ: { vk: 0x35 },
  カ: { vk: 0x51 },
  キ: { vk: 0x57 },
  ク: { vk: 0x45 },
  ケ: { vk: 0x52 },
  コ: { vk: 0x54 },
  サ: { vk: 0x41 },
  シ: { vk: 0x53 },
  ス: { vk: 0x44 },
  セ: { vk: 0x46 },
  ソ: { vk: 0x47 },
  タ: { vk: 0x5a },
  チ: { vk: 0x58 },
  ツ: { vk: 0x43 },
  テ: { vk: 0x56 },
  ト: { vk: 0x42 },
  ナ: { vk: 0x36 },
  ニ: { vk: 0x37 },
  ヌ: { vk: 0x38 },
  ネ: { vk: 0x39 },
  ノ: { vk: 0x30 },
  ハ: { vk: 0x59 },
  ヒ: { vk: 0x55 },
  フ: { vk: 0x49 },
  ヘ: { vk: 0x4f },
  ホ: { vk: 0x50 },
  マ: { vk: 0x48 },
  ミ: { vk: 0x4a },
  ム: { vk: 0x4b },
  メ: { vk: 0x4c },
  モ: { vk: 0xbb },
  ヤ: { vk: 0xbd },
  ユ: { vk: 0xde },
  ヨ: { vk: 0xdc },
  ラ: { vk: 0x4e },
  リ: { vk: 0x4d },
  ル: { vk: 0xbc },
  レ: { vk: 0xbe },
  ロ: { vk: 0xbf },
  ワ: { vk: 0xc0 },
  ヲ: { vk: 0xdb },
  ン: { vk: 0x78 },
  ゛: { vk: 0xba },
  ゜: { vk: 0xdd },
  ー: { vk: 0xe2 },
};

export function toHiraganaText(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    out += code >= 0x30a1 && code <= 0x30f3 ? String.fromCharCode(code - 0x60) : text[i];
  }
  return out;
}

function toKatakanaChar(ch: string): string {
  if (ch.length !== 1) {
    return ch;
  }
  const code = ch.charCodeAt(0);
  return code >= 0x3041 && code <= 0x3093 ? String.fromCharCode(code + 0x60) : ch;
}

export function resolveMzCharacterStroke(ch: string): AutoKeyStroke {
  const kana = KanaCharMap[toKatakanaChar(ch)];
  if (kana) {
    return kana;
  }
  const resolved = tryMapSymbolicCharacter(ch);
  if (resolved) {
    return {
      vk: resolved.virtualKeyCode,
      shift: resolved.shiftOverride === ShiftOverride.ForcePressed,
    };
  }
  return { vk: 0x20 };
}

function opt(ch: string, displayLabel = ch, requiredMode?: MzInputMode): FlickOption {
  return {
    label: displayLabel,
    stroke: resolveMzCharacterStroke(ch),
    ...(requiredMode ? { requiredMode } : {}),
  };
}

function kopt(ch: string): FlickOption {
  return opt(ch, ch, 'kana');
}

export const AlphaFlickPads: readonly FlickPadSpec[] = [
  {
    id: 'fa-1',
    hint: '! , . "',
    center: opt('1'),
    left: opt('!'),
    up: opt('"'),
    right: opt(','),
    down: opt('.'),
  },
  {
    id: 'fa-2',
    hint: 'B C 2',
    center: opt('A'),
    left: opt('B'),
    up: opt('C'),
    right: opt('2'),
    down: opt('@'),
  },
  {
    id: 'fa-3',
    hint: 'E F 3',
    center: opt('D'),
    left: opt('E'),
    up: opt('F'),
    right: opt('3'),
    down: opt('#'),
  },
  {
    id: 'fa-4',
    hint: 'H I 4',
    center: opt('G'),
    left: opt('H'),
    up: opt('I'),
    right: opt('4'),
    down: opt('$'),
  },
  {
    id: 'fa-5',
    hint: 'K L 5',
    center: opt('J'),
    left: opt('K'),
    up: opt('L'),
    right: opt('5'),
    down: opt('%'),
  },
  {
    id: 'fa-6',
    hint: 'N O 6',
    center: opt('M'),
    left: opt('N'),
    up: opt('O'),
    right: opt('6'),
    down: opt('&'),
  },
  {
    id: 'fa-7',
    hint: 'Q R S 7',
    center: opt('P'),
    left: opt('Q'),
    up: opt('R'),
    right: opt('S'),
    down: opt('7'),
  },
  {
    id: 'fa-8',
    hint: 'U V 8',
    center: opt('T'),
    left: opt('U'),
    up: opt('V'),
    right: opt('8'),
    down: opt("'"),
  },
  {
    id: 'fa-9',
    hint: 'X Y Z 9',
    center: opt('W'),
    left: opt('X'),
    up: opt('Y'),
    right: opt('Z'),
    down: opt('9'),
  },
  {
    id: 'fa-op',
    hint: '+ - / =',
    center: opt('*'),
    left: opt('+'),
    up: opt('-'),
    right: opt('/'),
    down: opt('='),
  },
  {
    id: 'fa-0',
    hint: '( ) : ;',
    center: opt('0'),
    left: opt('('),
    up: opt(')'),
    right: opt(':'),
    down: opt(';'),
  },
  {
    id: 'fa-sym',
    hint: '< > [ ]',
    center: opt('?'),
    left: opt('<'),
    up: opt('>'),
    right: opt('['),
    down: opt(']'),
  },
];

export const NumFlickPads: readonly FlickPadSpec[] = [
  { id: 'fn-1', hint: '! "', center: opt('1'), left: opt('!'), up: opt('"'), right: opt('#'), down: opt('$') },
  { id: 'fn-2', hint: '% & \'', center: opt('2'), left: opt('%'), up: opt('&'), right: opt("'"), down: opt('~') },
  { id: 'fn-3', hint: '( ) ^', center: opt('3'), left: opt('('), up: opt(')'), right: opt('^'), down: opt('@') },
  { id: 'fn-4', hint: '+ -', center: opt('4'), left: opt('+'), up: opt('-'), right: opt('*'), down: opt('/') },
  { id: 'fn-5', hint: '= < >', center: opt('5'), left: opt('='), up: opt('<'), right: opt('>'), down: opt('_') },
  { id: 'fn-6', hint: ': ; `', center: opt('6'), left: opt(':'), up: opt(';'), right: opt('`'), down: opt('?') },
  { id: 'fn-7', hint: '[ ] {', center: opt('7'), left: opt('['), up: opt(']'), right: opt('{'), down: opt('}') },
  { id: 'fn-8', hint: '¥ \\ |', center: opt('8'), left: opt('¥'), up: opt('\\'), right: opt('|'), down: opt('#') },
  { id: 'fn-9', hint: ', .', center: opt('9'), left: opt(','), up: opt('.'), right: opt('/'), down: opt(':') },
  { id: 'fn-mul', hint: '+ - /', center: opt('*'), left: opt('+'), up: opt('-'), right: opt('/'), down: opt('=') },
  { id: 'fn-0', hint: '. , :', center: opt('0'), left: opt('.'), up: opt(','), right: opt(':'), down: opt(';') },
  { id: 'fn-eq', hint: '$ " (', center: opt('='), left: opt('$'), up: opt('"'), right: opt('('), down: opt(')') },
];

export const KanaFlickPads: readonly FlickPadSpec[] = [
  { id: 'fk-a', hint: 'イウエオ', center: kopt('ア'), left: kopt('イ'), up: kopt('ウ'), right: kopt('エ'), down: kopt('オ') },
  { id: 'fk-ka', hint: 'キクケコ', center: kopt('カ'), left: kopt('キ'), up: kopt('ク'), right: kopt('ケ'), down: kopt('コ') },
  { id: 'fk-sa', hint: 'シスセソ', center: kopt('サ'), left: kopt('シ'), up: kopt('ス'), right: kopt('セ'), down: kopt('ソ') },
  { id: 'fk-ta', hint: 'チツテト', center: kopt('タ'), left: kopt('チ'), up: kopt('ツ'), right: kopt('テ'), down: kopt('ト') },
  { id: 'fk-na', hint: 'ニヌネノ', center: kopt('ナ'), left: kopt('ニ'), up: kopt('ヌ'), right: kopt('ネ'), down: kopt('ノ') },
  { id: 'fk-ha', hint: 'ヒフヘホ', center: kopt('ハ'), left: kopt('ヒ'), up: kopt('フ'), right: kopt('ヘ'), down: kopt('ホ') },
  { id: 'fk-ma', hint: 'ミムメモ', center: kopt('マ'), left: kopt('ミ'), up: kopt('ム'), right: kopt('メ'), down: kopt('モ') },
  { id: 'fk-ya', hint: 'ユ ヨ', center: kopt('ヤ'), left: kopt('゛'), up: kopt('ユ'), right: kopt('゜'), down: kopt('ヨ') },
  { id: 'fk-ra', hint: 'リルレロ', center: kopt('ラ'), left: kopt('リ'), up: kopt('ル'), right: kopt('レ'), down: kopt('ロ') },
  { id: 'fk-dak', hint: '゜ ー .', center: kopt('゛'), left: kopt('゜'), up: kopt('ー'), right: opt(','), down: opt('.') },
  { id: 'fk-wa', hint: 'ヲ ン ー', center: kopt('ワ'), left: kopt('ヲ'), up: kopt('ン'), right: kopt('ー'), down: opt('?') },
  { id: 'fk-pun', hint: '" : ; =', center: opt(','), left: opt('.'), up: opt('"'), right: opt(':'), down: opt('=') },
];

function convertKanaOptionToHiragana(option: FlickOption): FlickOption {
  const nextLabel = toHiraganaText(option.label);
  return {
    ...option,
    label: nextLabel,
    requiredMode: option.requiredMode === 'kana' ? 'hiragana' : option.requiredMode,
  };
}

export const HiraganaFlickPads: readonly FlickPadSpec[] = KanaFlickPads.map((pad) => ({
  id: pad.id.replace('fk-', 'fh-'),
  hint: pad.hint ? toHiraganaText(pad.hint) : undefined,
  center: convertKanaOptionToHiragana(pad.center),
  left: pad.left ? convertKanaOptionToHiragana(pad.left) : undefined,
  up: pad.up ? convertKanaOptionToHiragana(pad.up) : undefined,
  right: pad.right ? convertKanaOptionToHiragana(pad.right) : undefined,
  down: pad.down ? convertKanaOptionToHiragana(pad.down) : undefined,
}));

function gopt(label: string, vk: number, graphicCode: number): FlickOption {
  return {
    label,
    stroke: { vk },
    graphicCode,
    requiredMode: 'graph',
  };
}

export const GraphicFlickPads: readonly FlickPadSpec[] = [
  {
    id: 'fg-suit',
    hint: '♠ ♦ ♣ ●',
    center: gopt('♥', 0x58, 0x53),
    left: gopt('♠', 0x42, 0x41),
    up: gopt('♦', 0x43, 0x44),
    right: gopt('♣', 0x56, 0x46),
    down: gopt('●', 0xe2, 0x47),
  },
  {
    id: 'fg-fill',
    hint: '市松 ▀ ▌ □',
    center: gopt('█', 0x4e, 0x43),
    left: gopt('▓', 0x5a, 0x5a),
    up: gopt('▀', 0xba, 0x7a),
    right: gopt('▌', 0x78, 0x7b),
    down: gopt('□', 0xdd, 0x4a),
  },
  {
    id: 'fg-tri',
    hint: '◣ ◤ ◥ ╳',
    center: gopt('◢', 0xbf, 0x4e),
    left: gopt('◣', 0xbe, 0x4d),
    up: gopt('◤', 0x4d, 0x56),
    right: gopt('◥', 0xbc, 0x42),
    down: gopt('╳', 0xc0, 0x6d),
  },
  {
    id: 'fg-boxc',
    hint: '┐ └ ┘ ┴',
    center: gopt('┌', 0x41, 0x5c),
    left: gopt('┐', 0x53, 0x5d),
    up: gopt('└', 0x44, 0x1c),
    right: gopt('┘', 0x46, 0x1d),
    down: gopt('┴', 0x47, 0x1f),
  },
  {
    id: 'fg-boxl',
    hint: '│ ┬ ├ ┤',
    center: gopt('─', 0x4c, 0x78),
    left: gopt('│', 0xbb, 0x79),
    up: gopt('┬', 0x48, 0x5f),
    right: gopt('├', 0x4a, 0x1e),
    down: gopt('┤', 0x4b, 0x5e),
  },
  {
    id: 'fg-diag',
    hint: '／ ＼ ▔',
    center: gopt('／', 0x50, 0x76),
    left: gopt('＼', 0x4f, 0x77),
    up: gopt('▀上', 0xdb, 0x36),
    right: gopt('▔', 0x55, 0x70),
    down: gopt('▁', 0x49, 0x3c),
  },
  {
    id: 'fg-outc',
    hint: '外角・縦線',
    center: gopt('┌外', 0x51, 0x72),
    left: gopt('┐外', 0x57, 0x73),
    up: gopt('└外', 0x45, 0x32),
    right: gopt('┘外', 0x52, 0x33),
    down: gopt('▏', 0x54, 0x71),
  },
  {
    id: 'fg-edge',
    hint: '▕ 空白 "',
    center: gopt('▕', 0x59, 0x3d),
    left: opt(' ', '空白'),
    up: opt('"'),
    right: opt(','),
    down: opt('.'),
  },
  {
    id: 'fg-day1',
    hint: '月 火 水 木',
    center: gopt('日', 0x31, 0xd0),
    left: gopt('月', 0x32, 0xd1),
    up: gopt('火', 0x33, 0xd2),
    right: gopt('水', 0x34, 0xd3),
    down: gopt('木', 0x35, 0xd4),
  },
  {
    id: 'fg-day2',
    hint: '土 生 年',
    center: gopt('金', 0x36, 0xd5),
    left: gopt('土', 0x37, 0xd6),
    up: gopt('生', 0x38, 0xd7),
    right: gopt('年', 0x39, 0xd8),
  },
  {
    id: 'fg-time',
    hint: '分 秒 円',
    center: gopt('時', 0x30, 0xd9),
    left: gopt('分', 0xbd, 0xda),
    up: gopt('秒', 0xde, 0xdb),
    right: gopt('円', 0xdc, 0xdc),
  },
  {
    id: 'fg-mode',
    hint: '切替 / 空白',
    center: { label: 'SPACE', stroke: { vk: 0x20 } },
    left: { label: 'GRAPH', stroke: { vk: 0x21 } },
    up: { label: '英数', stroke: { vk: 0x09 } },
    right: opt(':'),
    down: opt(';'),
  },
];

export function resolveFlickDirection(
  pad: FlickPadSpec,
  dx: number,
  dy: number,
  thresholdPx = 18,
): FlickDirection {
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  if (absX < thresholdPx && absY < thresholdPx) {
    return 'center';
  }
  if (absX >= absY) {
    const dir: FlickDirection = dx < 0 ? 'left' : 'right';
    return pad[dir] ? dir : 'center';
  }
  const dir: FlickDirection = dy < 0 ? 'up' : 'down';
  return pad[dir] ? dir : 'center';
}

export function getFlickOption(pad: FlickPadSpec, dir: FlickDirection): FlickOption {
  return pad[dir] ?? pad.center;
}
