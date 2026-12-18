/**
 * ステレオサンプルストリームへ合成を行う音源チップ共通インターフェース。
 * mix() は buffer (L/R インターリーブ Int32Array) に sampleCount サンプルペア分を加算する。
 */
export interface ISoundChip {
  readonly name: string;
  reset(): void;
  initialize(sampleRateHz: number): void;
  mix(buffer: Int32Array, sampleCount: number): void;
}
