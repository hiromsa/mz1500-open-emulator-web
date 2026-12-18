export const ColorProfileMode = {
  RawDigital: 'raw-digital',
  CrtPhosphor: 'crt-phosphor',
} as const;

export type ColorProfileMode = (typeof ColorProfileMode)[keyof typeof ColorProfileMode];

/**
 * MZ-1500 の 8 色カラーテーブル (0xAABBGGRR 形式: リトルエンディアン ImageData Uint32Array 用)。
 * 0=黒, 1=青, 2=赤, 3=マゼンタ, 4=緑, 5=シアン, 6=黄, 7=白。
 */
const RawDigitalAbgr = new Uint32Array([
  0xff000000, // #000000
  0xffff0000, // #0000FF
  0xff0000ff, // #FF0000
  0xffff00ff, // #FF00FF
  0xff00ff00, // #00FF00
  0xffffff00, // #00FFFF
  0xff00ffff, // #FFFF00
  0xffffffff, // #FFFFFF
]);

const CrtPhosphorAbgr = new Uint32Array([
  0xff161212, // #121216
  0xffeb552d, // #2D55EB
  0xff2d37e6, // #E6372D
  0xffd741dc, // #DC41D7
  0xff4be137, // #37E14B
  0xffe6dc41, // #41DCE6
  0xff46e6f0, // #F0E646
  0xffe8f0f2, // #F2F0E8
]);

export function getAbgrColors(mode: ColorProfileMode): Uint32Array {
  return mode === ColorProfileMode.CrtPhosphor ? CrtPhosphorAbgr : RawDigitalAbgr;
}
