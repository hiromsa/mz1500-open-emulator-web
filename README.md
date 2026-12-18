# MZ-1500 Open Emulator Web (Beta)

Sharp MZ-1500 エミュレータ ([mz1500-open-emulator](https://github.com/hiromsa/mz1500-open-emulator)) の TypeScript / Web 版です。  
GitHub Pages などの静的サイトとして動作し、PC・Android・iPhone ブラウザでの利用に対応しています。

> **現在ベータ版です**: 段階的に機能を移植・検証中です。一部の拡張機器や細かい Z80 互換性は今後のアップデートで改善していきます。

## 主な特徴・実装済み機能

- **Open ROM / Open Font 標準同梱**: [mz1500-open-monitor](https://github.com/hiromsa/mz1500-open-monitor) (`IPL.ROM` / `EXT.ROM`、現在ベータ版) と [mz1500-open-font](https://github.com/hiromsa/mz1500-open-font) (`FONT.ROM`) を同梱しており、初回アクセスですぐに起動します。
- **ローカル正式 ROM への切替対応**: 上部 `ROM` ボタンからお持ちの MZ-1500 実機 ROM (`IPL.ROM` / `EXT.ROM` / `FONT.ROM`) を読み込んでブラウザ内 (IndexedDB) に保存し、スロット単位で Open ROM と切り替えられます。
- **CPU / ハードウェア**: Z80 (FUSE 全命令テスト・ZEXDOC 検証) + スキャンライン粒度 (262 ライン × 228 T-states) + ビデオバスウェイト、64KB RAM / バンク切替、8255 / 8253 / Z80 PIO、テキスト (40×25) + PCG + パレット描画、拡張ボード (`MZ-1R12` 32KB CMOS RAM 自動保存 / `MZ-1R18` 64KB RAM ファイル)
- **サウンド (`AudioWorklet`)**: SN76489AN × 2 (PSG)、1bit BEEP、YM2151 (OPM, 4.00 MHz / 3.58 MHz 切替可)、テープ音声モニター。モバイルブラウザの自動再生制限に配慮したワンタップ音声アンロックに対応。
- **ストレージ (`Media` / ドラッグ＆ドロップ対応)**:
  - **Quick Disk**: `.qdf` / `.q20` / `.mzt` の挿入、書込保護、空 QDF 作成、`.qdf` / `.mzt` ダウンロード
  - **Floppy Disk (MZ-1E05 + MB8876)**: 2 ドライブ、`.d88`（マルチバンク切替対応）/ `.d77` / `.2d` 等、空 2D/2DD 作成、単一ファイル `.mzt`/`.qdf` → ブート用 `.d88` 変換
  - **カセットテープ (CMT)**: `.mzt` 再生、高速ロード (Turbo)、SAVE 録音キャプチャ
  - **`.mzt` ドロップ選択 UI**: 画面へ `.mzt` をドロップすると Quick Disk / CMT / ブート用 `.d88` 変換から用途と起動方法を選べます。
- **PC・スマホ両対応 UI / 便利機能**:
  - PC 物理キーボード入力 (JIS / US 配列補正・`F12` リセット)
  - MZ-1500 実機風配色のソフトウェアキーボード（スマホ片手向けの **フリック入力 ABC / 123 / カナ / ひらがな / 絵文字**・コンパクト配列・実機配列）＆タッチゲームパッド（L1〜L3 / R3〜R1・キー割当設定）
  - **物理 Gamepad API & `AM7J` アダプタ**: USB / Bluetooth コントローラーをキーボード割当・`AM7J` 1P/2P 入力として利用可能
  - **ステートセーブ & 巻き戻し**: IndexedDB 4 スロット保存、`.mzstate` ファイル書出/読込、スパース XOR 差分による直近約 60 秒の巻き戻し・早送り
  - **PWA オフライン対応**: ホーム画面への追加・オフライン起動に対応
  - アスペクト比 (4:3 / 1:1)、整数倍スケーリング、カラープロファイル (`CRT色` / `Digital`)、縦横・セーフエリア対応

### 今後の予定
- 映像エフェクト（スキャンライン / CRT シェーダー / Scale2x）

## ディレクトリ構成

- `src/core/` — UI 非依存の MZ-1500 エミュレーションコア（Z80・メモリ・I/O・ビデオ・サウンド・ストレージ）
- `src/audio/` — `AudioWorklet` / `ScriptProcessor` 音声出力ドライバ
- `src/emulator/` — ROM ローダー / IndexedDB 永続化 / メディア補助ユーティリティ
- `src/hooks/` — 画面・ROM・メディア管理カスタムフック
- `src/components/` — モーダル・ソフトウェアキーボード（フリック含む）・タッチゲームパッド UI
- `src/input/` — 物理キーボードマッピング＆フリック／仮想キーボード配列定義
- `public/roms/` — デフォルト同梱 Open ROM / Open Font

## 開発コマンド

### 必要環境
- Node.js 22 以降（npm 同梱）

```powershell
npm install
npm run dev
npm run typecheck
npm test
npm run build
```

## ライセンス・免責事項

- 本体コードは **GNU General Public License Version 2 or later (GPL-2.0-or-later)** のもとで公開されています（[LICENSE](LICENSE) を参照）。
- 同梱の Open ROM / Open Font および参照・移植元・依存パッケージのライセンス表記は [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) を参照してください。
- Sharp 株式会社および MZ-1500 の権利者とは無関係の非公式エミュレータです。ユーザーご自身で用意された ROM イメージやソフトウェアの著作権は各権利者に帰属します。
