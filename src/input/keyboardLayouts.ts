export type KeyTone = 'alpha' | 'modifier' | 'fn' | 'danger' | 'action';
export type LayoutMode = 'flick' | 'mobile' | 'full';

export interface KeySpec {
  id: string;
  label: string;
  vk: number;
  units?: number;
  tone?: KeyTone;
  shiftLabel?: string;
  kanaLabel?: string;
  subLabel?: string;
  graphicCode?: number;
  graphicIsKanji?: boolean;
  sticky?: boolean;
  spacer?: boolean;
}

export const FullFunctionKeys: readonly KeySpec[] = [
  { id: 'f1', label: 'F1', vk: 0x70, units: 1.4, tone: 'fn' },
  { id: 'f2', label: 'F2', vk: 0x71, units: 1.4, tone: 'fn' },
  { id: 'f3', label: 'F3', vk: 0x72, units: 1.4, tone: 'fn' },
  { id: 'f4', label: 'F4', vk: 0x73, units: 1.4, tone: 'fn' },
  { id: 'f5', label: 'F5', vk: 0x74, units: 1.4, tone: 'fn' },
];

export const FullEditKeys: readonly KeySpec[] = [
  { id: 'inst', label: 'INST', vk: 0x2d, units: 1.4, tone: 'modifier', subLabel: 'CLR' },
  { id: 'del', label: 'DEL', vk: 0x2e, units: 1.4, tone: 'modifier', subLabel: 'HOME' },
];

export const FullMainRows: readonly (readonly KeySpec[])[] = [
  [
    { id: 'graph', label: 'GRAPH', vk: 0x21, units: 1.25, tone: 'modifier' },
    { id: '1', label: '1', vk: 0x31, shiftLabel: '!', kanaLabel: 'ア', graphicCode: 0xd0, graphicIsKanji: true },
    { id: '2', label: '2', vk: 0x32, shiftLabel: '"', kanaLabel: 'イ', graphicCode: 0xd1, graphicIsKanji: true },
    { id: '3', label: '3', vk: 0x33, shiftLabel: '#', kanaLabel: 'ウ', graphicCode: 0xd2, graphicIsKanji: true },
    { id: '4', label: '4', vk: 0x34, shiftLabel: '$', kanaLabel: 'エ', graphicCode: 0xd3, graphicIsKanji: true },
    { id: '5', label: '5', vk: 0x35, shiftLabel: '%', kanaLabel: 'オ', graphicCode: 0xd4, graphicIsKanji: true },
    { id: '6', label: '6', vk: 0x36, shiftLabel: '&', kanaLabel: 'ナ', graphicCode: 0xd5, graphicIsKanji: true },
    { id: '7', label: '7', vk: 0x37, shiftLabel: "'", kanaLabel: 'ニ', graphicCode: 0xd6, graphicIsKanji: true },
    { id: '8', label: '8', vk: 0x38, shiftLabel: '(', kanaLabel: 'ヌ', graphicCode: 0xd7, graphicIsKanji: true },
    { id: '9', label: '9', vk: 0x39, shiftLabel: ')', kanaLabel: 'ネ', graphicCode: 0xd8, graphicIsKanji: true },
    { id: '0', label: '0', vk: 0x30, shiftLabel: 'π', kanaLabel: 'ノ', graphicCode: 0xd9, graphicIsKanji: true },
    { id: 'minus', label: '-', vk: 0xbd, shiftLabel: '¥', kanaLabel: 'ヤ', graphicCode: 0xda, graphicIsKanji: true },
    { id: 'plus', label: '+', vk: 0xde, shiftLabel: '£', kanaLabel: 'ユ', graphicCode: 0xdb, graphicIsKanji: true },
    { id: 'ast', label: '*', vk: 0xdc, shiftLabel: '\\', kanaLabel: 'ヨ', graphicCode: 0xdc, graphicIsKanji: true },
    { id: 'break', label: 'BREAK', vk: 0x08, units: 1.75, tone: 'danger' },
  ],
  [
    { id: 'eisu', label: '英数', vk: 0x09, units: 1.5, tone: 'modifier' },
    { id: 'q', label: 'Q', vk: 0x51, kanaLabel: 'カ', graphicCode: 0x72 },
    { id: 'w', label: 'W', vk: 0x57, kanaLabel: 'キ', graphicCode: 0x73 },
    { id: 'e', label: 'E', vk: 0x45, kanaLabel: 'ク', graphicCode: 0x32 },
    { id: 'r', label: 'R', vk: 0x52, kanaLabel: 'ケ', graphicCode: 0x33 },
    { id: 't', label: 'T', vk: 0x54, kanaLabel: 'コ', graphicCode: 0x71 },
    { id: 'y', label: 'Y', vk: 0x59, kanaLabel: 'ハ', graphicCode: 0x3d },
    { id: 'u', label: 'U', vk: 0x55, kanaLabel: 'ヒ', graphicCode: 0x70 },
    { id: 'i', label: 'I', vk: 0x49, kanaLabel: 'フ', graphicCode: 0x3c },
    { id: 'o', label: 'O', vk: 0x4f, kanaLabel: 'ヘ', graphicCode: 0x77 },
    { id: 'p', label: 'P', vk: 0x50, kanaLabel: 'ホ', graphicCode: 0x76 },
    { id: 'at', label: '@', vk: 0xc0, kanaLabel: 'ワ', graphicCode: 0x6d },
    { id: 'lparen', label: '(', vk: 0xdb, shiftLabel: '↑', kanaLabel: 'ヲ', graphicCode: 0x36 },
    { id: 'eq', label: '=', vk: 0x78, kanaLabel: 'ン', graphicCode: 0x7b },
    { id: 'kana', label: 'カナ', vk: 0x22, units: 1.5, tone: 'modifier' },
  ],
  [
    { id: 'ctrl', label: 'CTRL', vk: 0x11, units: 1.75, tone: 'modifier', sticky: true },
    { id: 'a', label: 'A', vk: 0x41, kanaLabel: 'サ', graphicCode: 0x5c },
    { id: 's', label: 'S', vk: 0x53, kanaLabel: 'シ', graphicCode: 0x5d },
    { id: 'd', label: 'D', vk: 0x44, kanaLabel: 'ス', graphicCode: 0x1c },
    { id: 'f', label: 'F', vk: 0x46, kanaLabel: 'セ', graphicCode: 0x1d },
    { id: 'g', label: 'G', vk: 0x47, kanaLabel: 'ソ', graphicCode: 0x1f },
    { id: 'h', label: 'H', vk: 0x48, kanaLabel: 'マ', graphicCode: 0x5f },
    { id: 'j', label: 'J', vk: 0x4a, kanaLabel: 'ミ', graphicCode: 0x1e },
    { id: 'k', label: 'K', vk: 0x4b, kanaLabel: 'ム', graphicCode: 0x5e },
    { id: 'l', label: 'L', vk: 0x4c, kanaLabel: 'メ', graphicCode: 0x78 },
    { id: 'semi', label: ';', vk: 0xbb, kanaLabel: 'モ', graphicCode: 0x79 },
    { id: 'colon', label: ':', vk: 0xba, kanaLabel: '゛', graphicCode: 0x7a },
    { id: 'rparen', label: ')', vk: 0xdd, shiftLabel: '↓', kanaLabel: '゜', graphicCode: 0x4a },
    { id: 'cr', label: 'CR', vk: 0x0d, units: 2.25, tone: 'action' },
  ],
  [
    { id: 'lshift', label: 'SHIFT', vk: 0x10, units: 2.0, tone: 'modifier', sticky: true },
    { id: 'z', label: 'Z', vk: 0x5a, kanaLabel: 'タ', graphicCode: 0x5a },
    { id: 'x', label: 'X', vk: 0x58, kanaLabel: 'チ', graphicCode: 0x53 },
    { id: 'c', label: 'C', vk: 0x43, kanaLabel: 'ツ', graphicCode: 0x44 },
    { id: 'v', label: 'V', vk: 0x56, kanaLabel: 'テ', graphicCode: 0x46 },
    { id: 'b', label: 'B', vk: 0x42, kanaLabel: 'ト', graphicCode: 0x41 },
    { id: 'n', label: 'N', vk: 0x4e, kanaLabel: 'ラ', graphicCode: 0x43 },
    { id: 'm', label: 'M', vk: 0x4d, kanaLabel: 'リ', graphicCode: 0x56 },
    { id: 'comma', label: ',', vk: 0xbc, shiftLabel: '<', kanaLabel: 'ル', graphicCode: 0x42 },
    { id: 'dot', label: '.', vk: 0xbe, shiftLabel: '>', kanaLabel: 'レ', graphicCode: 0x4d },
    { id: 'slash', label: '/', vk: 0xbf, shiftLabel: '←', kanaLabel: 'ロ', graphicCode: 0x4e },
    { id: 'qmark', label: '?', vk: 0xe2, shiftLabel: '→', kanaLabel: 'ー', graphicCode: 0x47 },
    { id: 'rshift', label: 'SHIFT', vk: 0x10, units: 3.0, tone: 'modifier', sticky: true },
  ],
  [
    { id: 'sp-l', label: '', vk: 0, units: 3.25, spacer: true },
    { id: 'space', label: 'SPACE', vk: 0x20, units: 8.75 },
    { id: 'sp-r', label: '', vk: 0, units: 4.0, spacer: true },
  ],
];

export const MobileAlphaRows: readonly (readonly KeySpec[])[] = [
  [
    { id: 'm-f1', label: 'F1', vk: 0x70, tone: 'fn' },
    { id: 'm-f2', label: 'F2', vk: 0x71, tone: 'fn' },
    { id: 'm-f3', label: 'F3', vk: 0x72, tone: 'fn' },
    { id: 'm-f4', label: 'F4', vk: 0x73, tone: 'fn' },
    { id: 'm-f5', label: 'F5', vk: 0x74, tone: 'fn' },
    { id: 'm-inst', label: 'INST', vk: 0x2d, tone: 'modifier', subLabel: 'CLR' },
    { id: 'm-del', label: 'DEL', vk: 0x2e, tone: 'modifier', subLabel: 'HOME' },
    { id: 'm-brk', label: 'BRK', vk: 0x08, tone: 'danger' },
  ],
  [
    { id: 'm-1', label: '1', vk: 0x31, shiftLabel: '!', graphicCode: 0xd0, graphicIsKanji: true },
    { id: 'm-2', label: '2', vk: 0x32, shiftLabel: '"', graphicCode: 0xd1, graphicIsKanji: true },
    { id: 'm-3', label: '3', vk: 0x33, shiftLabel: '#', graphicCode: 0xd2, graphicIsKanji: true },
    { id: 'm-4', label: '4', vk: 0x34, shiftLabel: '$', graphicCode: 0xd3, graphicIsKanji: true },
    { id: 'm-5', label: '5', vk: 0x35, shiftLabel: '%', graphicCode: 0xd4, graphicIsKanji: true },
    { id: 'm-6', label: '6', vk: 0x36, shiftLabel: '&', graphicCode: 0xd5, graphicIsKanji: true },
    { id: 'm-7', label: '7', vk: 0x37, shiftLabel: "'", graphicCode: 0xd6, graphicIsKanji: true },
    { id: 'm-8', label: '8', vk: 0x38, shiftLabel: '(', graphicCode: 0xd7, graphicIsKanji: true },
    { id: 'm-9', label: '9', vk: 0x39, shiftLabel: ')', graphicCode: 0xd8, graphicIsKanji: true },
    { id: 'm-0', label: '0', vk: 0x30, shiftLabel: 'π', graphicCode: 0xd9, graphicIsKanji: true },
  ],
  [
    { id: 'm-q', label: 'Q', vk: 0x51, graphicCode: 0x72 },
    { id: 'm-w', label: 'W', vk: 0x57, graphicCode: 0x73 },
    { id: 'm-e', label: 'E', vk: 0x45, graphicCode: 0x32 },
    { id: 'm-r', label: 'R', vk: 0x52, graphicCode: 0x33 },
    { id: 'm-t', label: 'T', vk: 0x54, graphicCode: 0x71 },
    { id: 'm-y', label: 'Y', vk: 0x59, graphicCode: 0x3d },
    { id: 'm-u', label: 'U', vk: 0x55, graphicCode: 0x70 },
    { id: 'm-i', label: 'I', vk: 0x49, graphicCode: 0x3c },
    { id: 'm-o', label: 'O', vk: 0x4f, graphicCode: 0x77 },
    { id: 'm-p', label: 'P', vk: 0x50, graphicCode: 0x76 },
  ],
  [
    { id: 'm-a', label: 'A', vk: 0x41, graphicCode: 0x5c },
    { id: 'm-s', label: 'S', vk: 0x53, graphicCode: 0x5d },
    { id: 'm-d', label: 'D', vk: 0x44, graphicCode: 0x1c },
    { id: 'm-f', label: 'F', vk: 0x46, graphicCode: 0x1d },
    { id: 'm-g', label: 'G', vk: 0x47, graphicCode: 0x1f },
    { id: 'm-h', label: 'H', vk: 0x48, graphicCode: 0x5f },
    { id: 'm-j', label: 'J', vk: 0x4a, graphicCode: 0x1e },
    { id: 'm-k', label: 'K', vk: 0x4b, graphicCode: 0x5e },
    { id: 'm-l', label: 'L', vk: 0x4c, graphicCode: 0x78 },
    { id: 'm-eq', label: '=', vk: 0x78, graphicCode: 0x7b },
  ],
  [
    { id: 'm-sh', label: 'SHIFT', vk: 0x10, units: 1.4, tone: 'modifier', sticky: true },
    { id: 'm-z', label: 'Z', vk: 0x5a, graphicCode: 0x5a },
    { id: 'm-x', label: 'X', vk: 0x58, graphicCode: 0x53 },
    { id: 'm-c', label: 'C', vk: 0x43, graphicCode: 0x44 },
    { id: 'm-v', label: 'V', vk: 0x56, graphicCode: 0x46 },
    { id: 'm-b', label: 'B', vk: 0x42, graphicCode: 0x41 },
    { id: 'm-n', label: 'N', vk: 0x4e, graphicCode: 0x43 },
    { id: 'm-m', label: 'M', vk: 0x4d, graphicCode: 0x56 },
    { id: 'm-cr', label: 'CR', vk: 0x0d, units: 1.6, tone: 'action' },
  ],
  [
    { id: 'm-ctrl', label: 'CTRL', vk: 0x11, units: 1.3, tone: 'modifier', sticky: true },
    { id: 'm-sp', label: 'SPACE', vk: 0x20, units: 3.4 },
    { id: 'm-left', label: '←', vk: 0x25 },
    { id: 'm-up', label: '↑', vk: 0x26 },
    { id: 'm-down', label: '↓', vk: 0x28 },
    { id: 'm-right', label: '→', vk: 0x27 },
  ],
];

export const MobileSymbolRows: readonly (readonly KeySpec[])[] = [
  [
    { id: 's-graph', label: 'GRAPH', vk: 0x21, tone: 'modifier' },
    { id: 's-eisu', label: '英数', vk: 0x09, tone: 'modifier' },
    { id: 's-kana', label: 'カナ', vk: 0x22, tone: 'modifier' },
    { id: 's-inst', label: 'INST', vk: 0x2d, tone: 'modifier', subLabel: 'CLR' },
    { id: 's-del', label: 'DEL', vk: 0x2e, tone: 'modifier', subLabel: 'HOME' },
    { id: 's-brk', label: 'BREAK', vk: 0x08, tone: 'danger' },
  ],
  [
    { id: 's-minus', label: '-', vk: 0xbd, shiftLabel: '¥', graphicCode: 0xda, graphicIsKanji: true },
    { id: 's-plus', label: '+', vk: 0xde, shiftLabel: '£', graphicCode: 0xdb, graphicIsKanji: true },
    { id: 's-ast', label: '*', vk: 0xdc, shiftLabel: '\\', graphicCode: 0xdc, graphicIsKanji: true },
    { id: 's-slash', label: '/', vk: 0xbf, shiftLabel: '←', graphicCode: 0x4e },
    { id: 's-eq', label: '=', vk: 0x78, graphicCode: 0x7b },
    { id: 's-at', label: '@', vk: 0xc0, graphicCode: 0x6d },
    { id: 's-lp', label: '(', vk: 0xdb, shiftLabel: '↑', graphicCode: 0x36 },
    { id: 's-rp', label: ')', vk: 0xdd, shiftLabel: '↓', graphicCode: 0x4a },
  ],
  [
    { id: 's-semi', label: ';', vk: 0xbb, graphicCode: 0x79 },
    { id: 's-col', label: ':', vk: 0xba, graphicCode: 0x7a },
    { id: 's-com', label: ',', vk: 0xbc, shiftLabel: '<', graphicCode: 0x42 },
    { id: 's-dot', label: '.', vk: 0xbe, shiftLabel: '>', graphicCode: 0x4d },
    { id: 's-qm', label: '?', vk: 0xe2, shiftLabel: '→', graphicCode: 0x47 },
    { id: 's-1', label: '!', vk: 0x31, shiftLabel: '要SHIFT', subLabel: '1' },
    { id: 's-dq', label: '"', vk: 0x32, shiftLabel: '要SHIFT', subLabel: '2' },
    { id: 's-3', label: '#', vk: 0x33, shiftLabel: '要SHIFT', subLabel: '3' },
  ],
  [
    { id: 's-dl', label: '$', vk: 0x34, shiftLabel: '要SHIFT', subLabel: '4' },
    { id: 's-5', label: '%', vk: 0x35, shiftLabel: '要SHIFT', subLabel: '5' },
    { id: 's-6', label: '&', vk: 0x36, shiftLabel: '要SHIFT', subLabel: '6' },
    { id: 's-7', label: "'", vk: 0x37, shiftLabel: '要SHIFT', subLabel: '7' },
    { id: 's-8', label: '(', vk: 0x38, shiftLabel: '要SHIFT', subLabel: '8' },
    { id: 's-9', label: ')', vk: 0x39, shiftLabel: '要SHIFT', subLabel: '9' },
    { id: 's-0', label: 'π', vk: 0x30, shiftLabel: '要SHIFT', subLabel: '0' },
  ],
  [
    { id: 's-sh', label: 'SHIFT', vk: 0x10, units: 1.4, tone: 'modifier', sticky: true },
    { id: 's-f1', label: 'F1', vk: 0x70, tone: 'fn' },
    { id: 's-f2', label: 'F2', vk: 0x71, tone: 'fn' },
    { id: 's-f3', label: 'F3', vk: 0x72, tone: 'fn' },
    { id: 's-f4', label: 'F4', vk: 0x73, tone: 'fn' },
    { id: 's-f5', label: 'F5', vk: 0x74, tone: 'fn' },
    { id: 's-cr', label: 'CR', vk: 0x0d, units: 1.6, tone: 'action' },
  ],
  [
    { id: 's-ctrl', label: 'CTRL', vk: 0x11, units: 1.3, tone: 'modifier', sticky: true },
    { id: 's-sp', label: 'SPACE', vk: 0x20, units: 3.4 },
    { id: 's-left', label: '←', vk: 0x25 },
    { id: 's-up', label: '↑', vk: 0x26 },
    { id: 's-down', label: '↓', vk: 0x28 },
    { id: 's-right', label: '→', vk: 0x27 },
  ],
];

export const FlickTopUtilityKeys: readonly KeySpec[] = [
  { id: 'fl-f1', label: 'F1', vk: 0x70, tone: 'fn' },
  { id: 'fl-f2', label: 'F2', vk: 0x71, tone: 'fn' },
  { id: 'fl-f3', label: 'F3', vk: 0x72, tone: 'fn' },
  { id: 'fl-f4', label: 'F4', vk: 0x73, tone: 'fn' },
  { id: 'fl-f5', label: 'F5', vk: 0x74, tone: 'fn' },
  { id: 'fl-eisu', label: '英数', vk: 0x09, tone: 'modifier' },
  { id: 'fl-kana', label: 'カナ', vk: 0x22, tone: 'modifier' },
  { id: 'fl-graph', label: 'GRP', vk: 0x21, tone: 'modifier' },
];

export const FlickShiftKey: KeySpec = {
  id: 'fl-shift',
  label: 'SHIFT',
  vk: 0x10,
  tone: 'modifier',
  sticky: true,
};
export const FlickCtrlKey: KeySpec = {
  id: 'fl-ctrl',
  label: 'CTRL',
  vk: 0x11,
  tone: 'modifier',
  sticky: true,
};
export const FlickBreakKey: KeySpec = {
  id: 'fl-break',
  label: 'BREAK',
  vk: 0x08,
  tone: 'danger',
};
export const FlickInstKey: KeySpec = {
  id: 'fl-inst',
  label: 'INST',
  vk: 0x2d,
  tone: 'modifier',
  subLabel: 'CLR',
};
export const FlickDelKey: KeySpec = {
  id: 'fl-del',
  label: 'DEL',
  vk: 0x2e,
  tone: 'modifier',
  subLabel: 'HOME',
};
export const FlickCrKey: KeySpec = {
  id: 'fl-cr',
  label: 'CR ⏎',
  vk: 0x0d,
  tone: 'action',
};
export const FlickCursorKeys: readonly KeySpec[] = [
  { id: 'fl-space', label: 'SPACE', vk: 0x20, units: 2.6 },
  { id: 'fl-left', label: '←', vk: 0x25, units: 1 },
  { id: 'fl-up', label: '↑', vk: 0x26, units: 1 },
  { id: 'fl-down', label: '↓', vk: 0x28, units: 1 },
  { id: 'fl-right', label: '→', vk: 0x27, units: 1 },
];
