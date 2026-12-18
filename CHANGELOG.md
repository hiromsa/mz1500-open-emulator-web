# Changelog

本プロジェクトは [Semantic Versioning](https://semver.org/) に準拠してバージョン管理します。

## [Unreleased]

### Added
- **Z80 一般網羅テスト導入と互換修正**: FUSE Z80 全命令テストスイート (1,356 ケース) と ZEXDOC (`zexdoc.com`) を追加し、`ED` 系 `RETN/RETI` の `IFF1` 復帰、`INI/IND/OUTI/OUTD` のフラグ・先行 `B` デクリメント、`BIT` の `F3/F5` フラグと `MEMPTR` を修正
- **モバイル入力・ゲームパッド UI 強化**: ひらがな・絵文字 (MZ-1500 グラフィック文字) フリック配列、入力ツールチップ表示、コンパクトヘッダー＆ドロワーメニュー、インラインパッド設定パネル、`L1〜L3 / R3〜R1` ボタン追加と立体陰影デザイン刷新
- **拡張メモリボード (`MZ-1R12` / `MZ-1R18`)**: 32KB CMOS RAM (IndexedDB 自動保存・初期化・`.bin` 入出力) および 64KB RAM ファイルボードに対応
- **AM7J & 物理 Gamepad API**: E008h 4 相シリアル `AM7J` アダプタ (1P/2P) と Web Gamepad API による USB/Bluetooth コントローラー入力に対応
- **ステートセーブ & 巻き戻し**: IndexedDB 4 スロット保存 (サムネイル付き)、`.mzstate` ファイル書出/読込、対称スパース XOR 差分による約 60 秒間の巻き戻し・早送りに対応
- **PWA オフライン対応**: `manifest.webmanifest`、PWA アイコン、オフラインキャッシュ用 Service Worker を追加

## [0.1.0-beta.1] - 2026-12-18

### Added
- **Z80 + MZ-1500 基本ハードウェア**: スキャンライン粒度（262 ライン × 228 T-states）駆動の Z80 コア、64KB RAM / ROM / バンク切替、i8255、i8253、Z80 PIO、テキスト (40×25) + PCG 描画、CRT Phosphor / Raw Digital カラープロファイル、アスペクト比・整数倍表示切替
- **デフォルト Open ROM / Open Font + ローカル ROM 切替**: `mz1500-open-monitor` (`0.4.4-beta`) と `mz1500-open-font` を標準同梱し、ブラウザ（IndexedDB）へローカル正式 ROM/FONT を保存して切替可能
- **PC / Android / iPhone 対応入力**: 物理キーボード（JIS/US 補正）、タッチゲームパッド、MZ-1500 実機風配色のソフトウェアキーボード（ABC / 123 / カナ対応フリック入力・コンパクト配列・実機配列）
- **Web Audio サウンド**: `AudioWorklet` + `ScriptProcessor` フォールバックにより SN76489AN × 2 (PSG)、1bit BEEP、YM2151 (OPM, `ymfm` 移植, 4.00MHz/3.58MHz)、テープ音声モニターを再生
- **ストレージ対応**:
  - **Quick Disk**: `.qdf` / `.q20` / `.mzt` の挿入・書込保護・空 QDF 作成・`.qdf`/`.mzt` 保存ダウンロード・アクセスランプ
  - **Floppy Disk (MZ-1E05 + MB8876)**: 2 ドライブ、`.d88`（マルチバンク対応）/ `.d77` / `.2d` 読み書き・空 2D/2DD 作成・単一ファイル `.mzt`/`.qdf` → ブート用 `.d88` 変換
  - **カセットテープ (CMT)**: `.mzt` 再生・高速ロード（Turbo）・SAVE 録音キャプチャ・`.mzt` ドロップ時の挿入先選択ダイアログ（QD / CMT / Bootable D88）
- **CI / リリース自動化**: GitHub Pages デプロイワークフローとタグ連動リリースワークフロー
