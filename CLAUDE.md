# CLAUDE.md

## Project

**WonderDuo**(仮題)

Phaser 4 + TypeScript で作る、スマートフォンと PC のブラウザ向け2Dゲーム(画面は縦長)。
公開先は GitHub Pages と itch.io

## Goal
1989年4月に稼働したナムコのアーケド用ゲーム
ワルキューレの伝説のような、トップダウン見下ろしアクションアドベンチャーゲーム

## operation
PCはマウス(キーボード)、スマフォはタッチ操作

## Development Rules

- Phaser 4 のAPIを使用
- TypeScriptを使用
- `any` は原則使用しない
- モバイルブラウザで60fpsが目標
- ゲームロジックと描画処理を分離する
- 1つの巨大なSceneにすべてを書かない
- phaser4-gamedev(https://github.com/Yakoub-ai/phaser4-gamedev)を基本的に利用するが頼りすぎない
- 実装前に既存コードを確認する
- 勝手にゲーム仕様を変更しない
- 仕様変更が必要な場合は確認する
- 実装に自信がない場合は技術ブログやGithubに類似のコード実装がないかを検索し解析する
- 実装を検索した場合、docsフォルダーに技術メモを残してから実装を行う、なお、新規のコードだけでなく、既存のコードで、より良い実装だと判断した場合にも、技術メモを残し、該当箇所実装後、リファクタリングを行うかを確認する

## Assets

- BMG,SE等の音声素材は生成
- 画像素材は、ステージ1完成まで仮で生成
- 仮の画像生成AIによる画像生成ではなく、HTML5 Canvas、JavaScript、SVGなどのプログラムを使用して、ピクセル単位で画像を構築してください。
- 仮の画像生成でプログラムで作成したファイルを Assets/imags/temp フォルダに .htmlで保存
- 仮の画像生成の .htmlから、画像を、キャラクター、背景、アイテム、UIに分けて切り出す、キャラクターやアイテムは背景を透過する
- 画像は現在のスマフォでも通用するドット絵、ピクセルアートを基本とするが、ピクセルアートにこだわりすぎず、手描き風2Dイラストが良いと判断したら提案をお願い
- ステージ1完成後、画像のブラッシュアップのステップを設け、他の画像生成AIで生成させる、その際のプロンプトをdocsフォルダーの下のpromptフォルダーにマークダウンで記述
- 他の画像生成AIで作成された画像は、そのまま使わず、piskel-skillやffmpegで修正加工を行う、その時、元の画像を上書きせず、バックアップを取っておく

## Temp Images

- ピクセルグリッドに沿った正確な描画
- 明確なシルエット
- 統一されたカラーパレット
- ピクセル単位で管理された輪郭と陰影
- ゲームアセットとして利用できる構成
- 背景透過PNGへの書き出し
- 後工程の画像生成AIに渡すための参考画像としての品質

## Important Documents

- Game specification: docs/GDD.md
- Game feel (numbers, timing, feedback): docs/GAME_FEEL.md
- Acceptance criteria: docs/acceptance-criteria.md
- Technical architecture: docs/ARCHITECTURE.md
- Art direction: docs/ART_BIBLE.md
- Detailed design: docs/DETAILED_DESIGN.md
- Work procedure: docs/WORK_PROCEDURE.md
- Publishing guide: docs/PUBLISH.md

## Workflow

1. GDDを確認する
2. 必要なら設計を確認する
3. 小さな単位で実装する
4. ビルドする
5. エラーを修正する
6. 動作確認する

## Commands

- `npm run dev` — 開発サーバ
- `npm run typecheck` — 型チェック（`any` は原則禁止）
- `npm test` — core/ の単体テスト（Phaser 非依存）
- `npm run playtest` — ヘッドレス実機検証（先に `npm run dev` を起動しておくこと）
- `npm run build` — 本番ビルド

## Reference Materials

- reference/ 以下は参考実装であり、直接改変・コピーする対象ではない。
- 各リポジトリを分析し、アーキテクチャ、Scene構成、Character Data、Game Flowを抽出してプロジェクトに適用せよ。

## Git Rules

- Files under `reference/` must NEVER be committed to Git.
- Do NOT use `git add reference/`.
- Do NOT remove or modify `.gitignore` rules that exclude `reference/` unless explicitly instructed by the user.
- Before committing, verify that no files under `reference/` are staged.
- コミットは自動では行わない、こちらが内容を確認後、手動でコミットを行う

