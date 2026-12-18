/**
 * Sharp MZ-1500 ハードウェア定数。
 */
export const HardwareConstants = {
  /** Z80A CPU クロック周波数 (Hz): 3.579545 MHz */
  CpuClockHz: 3_579_545.0,

  /** 1 フレームあたりの総スキャンライン数 (NTSC) */
  ScanlinesPerFrame: 262,

  /** 表示領域のスキャンライン数 */
  DisplayScanlines: 200,

  /** 1 スキャンラインあたりの CPU クロック (T-state) 数 */
  ClocksPerScanline: 228,

  /** 1 フレームあたりの総 T-state 数 (228 * 262 = 59736) */
  TStatesPerFrame: 262 * 228,

  /** フレームレート (約 59.93 Hz) */
  FramesPerSecond: 3_579_545.0 / (262 * 228),

  /** 画面横解像度 (40 桁 * 8 px) */
  ScreenWidth: 320,

  /** 画面縦解像度 (25 行 * 8 px) */
  ScreenHeight: 200,

  /** テキスト桁数 */
  TextColumns: 40,

  /** テキスト行数 */
  TextRows: 25,

  /** テキスト文字数 (40 * 25) */
  TextCapacity: 40 * 25,

  /** スキャンライン内の H-BLANK 開始クロック (0-159 表示, 160-227 ブランキング) */
  HBlankStartClock: 160,

  /** スキャンライン内の BLANK 終了クロック (8253 ch1 立ち上がり) */
  BlankEndClock: 220,

  /** V-BLANK 開始スキャンライン */
  VBlankStartScanline: 199,

  /** V-BLANK 終了スキャンライン */
  VBlankEndScanline: 261,

  /** テンポ信号 (E008h bit 0) のトグル周期 (約 32 Hz) */
  TempoToggleTStates: Math.trunc(3_579_545.0 / 64),

  /** 556 タイマ出力 (8255 PC6) のトグル周期 (約 1.5 Hz) */
  BlinkToggleTStates: Math.trunc(3_579_545.0 / 3),

  /** 8253 PIT ch0 入力クロック (PHI/16 = CPU/4 = 894886.25 Hz) */
  PitChannel0ClockHz: 3_579_545.0 / 4.0,

  /** クイックディスク SIO クロック (Hz, 同期 x1) */
  QuickDiskSioClockHz: 101_562.5,
} as const;
