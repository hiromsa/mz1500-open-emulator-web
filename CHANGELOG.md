# Changelog

本プロジェクトは [Semantic Versioning](https://semver.org/) に準拠してバージョン管理します。

## [Unreleased]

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
