# R17 — イラスト調の画像の取り込み(ステージ1)

> 2026-12-10。方式の決定はユーザー確認済み(高解像度のまま使い、ゲーム上の大きさは変えない)。ART_BIBLE は未改訂(イラスト調は暫定)。

## 方式
- 原画: `Assets/imags/temp/art/source/`(生成AIの出力)。**触らない**。バックアップ: `source_backup/`。加工は backup を入力にする。
- `scripts/art-import/`(Python: pillow numpy scipy)がクロマキー(緑/マゼンタ)で透過にし、コマに切り出して `public/assets/art/<名前>.png` に出す。`ART_PYLIB=<pip --target の場所>` で実行。
  - 縁: 1px 縮める + 縁だけ色にじみを除く(JPEG のにじみ対策)。
- `src/game/art.ts`: `SHEET_SIZES` はゲーム上の大きさのまま。`HIRES[key]=k` のシートは `assets/art/` から、コマ = 大きさ×k で読み込み、表示時は `artScale(key)=1/k` を掛ける(PlayerView / EnemySystem / BossSystem / PickupSystem / ChestSystem / PropsView / 各 Scene)。
- 戻す: `HIRES` からキーを消す(`assets/temp/` の仮画像に戻る)。

## 取り込んだもの(ステージ1)
主人公2人(歩き12コマ + 振る4 + 引っ張り4)、変身後、カットインの顔、顔アイコン、ザコ6種、蜘蛛(4コマ)、魔女(6コマ)、コイン/結晶/ハート/宝箱/敵の弾/蜘蛛の糸、立つ物3種、低い飾り4種。
- 余分なコマ(振る・引っ張り・ボスの予兆/攻撃)は読み込まれているが、ゲームはまだ使っていない(次の作業)。

## 未了・注意
- 地形タイル・遠景・光線の三日月・必殺技エフェクト・HUD・ショップ・サムネイル・ロゴは未取り込み(仮画像のまま)。
- 女性の変身後の背面は未生成 → 人の背面で代用。
- 男性のカットイン顔は元が小さく(約90px)ぼやける。再生成のとき大きく頼む。
- 低い飾りは焼き込み時に 16px へ縮め、透明度 0.6 で沈める(`StageView.ts`)。
- 立つ物は 40×48(ゲーム上)。大きすぎれば `HIRES.props_forest` を 10 にし `SHEET_SIZES` を 32×38.4 へ。

## 追記(2026-12-10): ピクセル版・タイル・選択画面
- `scripts/art-import/build_pixel.py`(ピクセル版の原画 `art/source/` から)、`build_tiles.py`(ステージ1の地形タイル)、`build_hero.py`/`build_rest.py`(イラスト調)。
- 選択画面の絵は専用の `portrait_*`(正面の設計図ポーズ)。ピクセル原画は ×4 最近傍 → なめらかに縮小(ギザギザ防止)。
- 地形は 2 倍の解像度で焼き込み(`StageView` の `BAKE_SCALE`)、高さ 2048px ごとの帯に分けて貼る(古い端末の最大テクスチャ対策)。
- 草のタイルをそのまま並べると、うっすら格子が見える(元絵の縁の暗がり)。気になれば元絵を継ぎ目なしで再生成する。
- イラスト調に戻すときは `built_illustration/` をコピーした上で `portrait_*` と `tiles_forest` は含まれないので、`build_hero.py` を実行すること。
