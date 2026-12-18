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
    { id: '1', label: '1', vk: 0x31, shiftLabel: '!', kanaLabel: 'ア' },
    { id: '2', label: '2', vk: 0x32, shiftLabel: '"', kanaLabel: 'イ' },
    { id: '3', label: '3', vk: 0x33, shiftLabel: '#', kanaLabel: 'ウ' },
    { id: '4', label: '4', vk: 0x34, shiftLabel: '$', kanaLabel: 'エ' },
    { id: '5', label: '5', vk: 0x35, shiftLabel: '%', kanaLabel: 'オ' },
    { id: '6', label: '6', vk: 0x36, shiftLabel: '&', kanaLabel: 'ナ' },
    { id: '7', label: '7', vk: 0x37, shiftLabel: "'", kanaLabel: 'ニ' },
    { id: '8', label: '8', vk: 0x38, shiftLabel: '(', kanaLabel: 'ヌ' },
    { id: '9', label: '9', vk: 0x39, shiftLabel: ')', kanaLabel: 'ネ' },
    { id: '0', label: '0', vk: 0x30, shiftLabel: 'π', kanaLabel: 'ノ' },
    { id: 'minus', label: '-', vk: 0xbd, shiftLabel: '¥', kanaLabel: 'ヤ' },
    { id: 'plus', label: '+', vk: 0xde, shiftLabel: '£', kanaLabel: 'ユ' },
    { id: 'ast', label: '*', vk: 0xdc, shiftLabel: '\\', kanaLabel: 'ヨ' },
    { id: 'break', label: 'BREAK', vk: 0x08, units: 1.75, tone: 'danger' },
  ],
  [
    { id: 'eisu', label: '英数', vk: 0x09, units: 1.5, tone: 'modifier' },
    { id: 'q', label: 'Q', vk: 0x51, kanaLabel: 'カ' },
    { id: 'w', label: 'W', vk: 0x57, kanaLabel: 'キ' },
    { id: 'e', label: 'E', vk: 0x45, kanaLabel: 'ク' },
    { id: 'r', label: 'R', vk: 0x52, kanaLabel: 'ケ' },
    { id: 't', label: 'T', vk: 0x54, kanaLabel: 'コ' },
    { id: 'y', label: 'Y', vk: 0x59, kanaLabel: 'ハ' },
    { id: 'u', label: 'U', vk: 0x55, kanaLabel: 'ヒ' },
    { id: 'i', label: 'I', vk: 0x49, kanaLabel: 'フ' },
    { id: 'o', label: 'O', vk: 0x4f, kanaLabel: 'ヘ' },
    { id: 'p', label: 'P', vk: 0x50, kanaLabel: 'ホ' },
    { id: 'at', label: '@', vk: 0xc0, kanaLabel: 'ワ' },
    { id: 'lparen', label: '(', vk: 0xdb, shiftLabel: '↑', kanaLabel: 'ヲ' },
    { id: 'eq', label: '=', vk: 0x78, kanaLabel: 'ン' },
    { id: 'kana', label: 'カナ', vk: 0x22, units: 1.5, tone: 'modifier' },
  ],
  [
    { id: 'ctrl', label: 'CTRL', vk: 0x11, units: 1.75, tone: 'modifier', sticky: true },
    { id: 'a', label: 'A', vk: 0x41, kanaLabel: 'サ' },
    { id: 's', label: 'S', vk: 0x53, kanaLabel: 'シ' },
    { id: 'd', label: 'D', vk: 0x44, kanaLabel: 'ス' },
    { id: 'f', label: 'F', vk: 0x46, kanaLabel: 'セ' },
    { id: 'g', label: 'G', vk: 0x47, kanaLabel: 'ソ' },
    { id: 'h', label: 'H', vk: 0x48, kanaLabel: 'マ' },
    { id: 'j', label: 'J', vk: 0x4a, kanaLabel: 'ミ' },
    { id: 'k', label: 'K', vk: 0x4b, kanaLabel: 'ム' },
    { id: 'l', label: 'L', vk: 0x4c, kanaLabel: 'メ' },
    { id: 'semi', label: ';', vk: 0xbb, kanaLabel: 'モ' },
    { id: 'colon', label: ':', vk: 0xba, kanaLabel: '゛' },
    { id: 'rparen', label: ')', vk: 0xdd, shiftLabel: '↓', kanaLabel: '゜' },
    { id: 'cr', label: 'CR', vk: 0x0d, units: 2.25, tone: 'action' },
  ],
  [
    { id: 'lshift', label: 'SHIFT', vk: 0x10, units: 2.0, tone: 'modifier', sticky: true },
    { id: 'z', label: 'Z', vk: 0x5a, kanaLabel: 'タ' },
    { id: 'x', label: 'X', vk: 0x58, kanaLabel: 'チ' },
    { id: 'c', label: 'C', vk: 0x43, kanaLabel: 'ツ' },
    { id: 'v', label: 'V', vk: 0x56, kanaLabel: 'テ' },
    { id: 'b', label: 'B', vk: 0x42, kanaLabel: 'ト' },
    { id: 'n', label: 'N', vk: 0x4e, kanaLabel: 'ラ' },
    { id: 'm', label: 'M', vk: 0x4d, kanaLabel: 'リ' },
    { id: 'comma', label: ',', vk: 0xbc, shiftLabel: '<', kanaLabel: 'ル' },
    { id: 'dot', label: '.', vk: 0xbe, shiftLabel: '>', kanaLabel: 'レ' },
    { id: 'slash', label: '/', vk: 0xbf, shiftLabel: '←', kanaLabel: 'ロ' },
    { id: 'qmark', label: '?', vk: 0xe2, shiftLabel: '→', kanaLabel: 'ー' },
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
    { id: 'm-1', label: '1', vk: 0x31, shiftLabel: '!' },
    { id: 'm-2', label: '2', vk: 0x32, shiftLabel: '"' },
    { id: 'm-3', label: '3', vk: 0x33, shiftLabel: '#' },
    { id: 'm-4', label: '4', vk: 0x34, shiftLabel: '$' },
    { id: 'm-5', label: '5', vk: 0x35, shiftLabel: '%' },
    { id: 'm-6', label: '6', vk: 0x36, shiftLabel: '&' },
    { id: 'm-7', label: '7', vk: 0x37, shiftLabel: "'" },
    { id: 'm-8', label: '8', vk: 0x38, shiftLabel: '(' },
    { id: 'm-9', label: '9', vk: 0x39, shiftLabel: ')' },
    { id: 'm-0', label: '0', vk: 0x30, shiftLabel: 'π' },
  ],
  [
    { id: 'm-q', label: 'Q', vk: 0x51 },
    { id: 'm-w', label: 'W', vk: 0x57 },
    { id: 'm-e', label: 'E', vk: 0x45 },
    { id: 'm-r', label: 'R', vk: 0x52 },
    { id: 'm-t', label: 'T', vk: 0x54 },
    { id: 'm-y', label: 'Y', vk: 0x59 },
    { id: 'm-u', label: 'U', vk: 0x55 },
    { id: 'm-i', label: 'I', vk: 0x49 },
    { id: 'm-o', label: 'O', vk: 0x4f },
    { id: 'm-p', label: 'P', vk: 0x50 },
  ],
  [
    { id: 'm-a', label: 'A', vk: 0x41 },
    { id: 'm-s', label: 'S', vk: 0x53 },
    { id: 'm-d', label: 'D', vk: 0x44 },
    { id: 'm-f', label: 'F', vk: 0x46 },
    { id: 'm-g', label: 'G', vk: 0x47 },
    { id: 'm-h', label: 'H', vk: 0x48 },
    { id: 'm-j', label: 'J', vk: 0x4a },
    { id: 'm-k', label: 'K', vk: 0x4b },
    { id: 'm-l', label: 'L', vk: 0x4c },
    { id: 'm-eq', label: '=', vk: 0x78 },
  ],
  [
    { id: 'm-sh', label: 'SHIFT', vk: 0x10, units: 1.4, tone: 'modifier', sticky: true },
    { id: 'm-z', label: 'Z', vk: 0x5a },
    { id: 'm-x', label: 'X', vk: 0x58 },
    { id: 'm-c', label: 'C', vk: 0x43 },
    { id: 'm-v', label: 'V', vk: 0x56 },
    { id: 'm-b', label: 'B', vk: 0x42 },
    { id: 'm-n', label: 'N', vk: 0x4e },
    { id: 'm-m', label: 'M', vk: 0x4d },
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
    { id: 's-minus', label: '-', vk: 0xbd, shiftLabel: '¥' },
    { id: 's-plus', label: '+', vk: 0xde, shiftLabel: '£' },
    { id: 's-ast', label: '*', vk: 0xdc, shiftLabel: '\\' },
    { id: 's-slash', label: '/', vk: 0xbf, shiftLabel: '←' },
    { id: 's-eq', label: '=', vk: 0x78 },
    { id: 's-at', label: '@', vk: 0xc0 },
    { id: 's-lp', label: '(', vk: 0xdb, shiftLabel: '↑' },
    { id: 's-rp', label: ')', vk: 0xdd, shiftLabel: '↓' },
  ],
  [
    { id: 's-semi', label: ';', vk: 0xbb },
    { id: 's-col', label: ':', vk: 0xba },
    { id: 's-com', label: ',', vk: 0xbc, shiftLabel: '<' },
    { id: 's-dot', label: '.', vk: 0xbe, shiftLabel: '>' },
    { id: 's-qm', label: '?', vk: 0xe2, shiftLabel: '→' },
    { id: 's-dq', label: '" (2)', vk: 0x32, shiftLabel: '要SHIFT' },
    { id: 's-dl', label: '$ (4)', vk: 0x34, shiftLabel: '要SHIFT' },
  ],
  [
    { id: 's-sh', label: 'SHIFT', vk: 0x10, units: 1.4, tone: 'modifier', sticky: true },
    { id: 's-ctrl', label: 'CTRL', vk: 0x11, units: 1.4, tone: 'modifier', sticky: true },
    { id: 's-sp', label: 'SPACE', vk: 0x20, units: 3.0 },
    { id: 's-cr', label: 'CR', vk: 0x0d, units: 1.8, tone: 'action' },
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
  { id: 'fl-graph', label: 'GRAPH', vk: 0x21, tone: 'modifier' },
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
  { id: 'fl-left', label: '←', vk: 0x25, units: 1 },
  { id: 'fl-up', label: '↑', vk: 0x26, units: 1 },
  { id: 'fl-down', label: '↓', vk: 0x28, units: 1 },
  { id: 'fl-right', label: '→', vk: 0x27, units: 1 },
  { id: 'fl-space', label: 'SPACE', vk: 0x20, units: 2.6 },
];
