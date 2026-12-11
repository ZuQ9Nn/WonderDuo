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

## 追記: 光線・必殺技エフェクト(`build_effects.py`)
- `effects_pixel.jpeg` → `crescents`(三日月6種、90度回して「上向き」にそろえた)、`beams`(通常の光線 = 小さい三日月)、`fx_spear/bolt/wave/sword/flame/claw`、`fx_focus`(集中線3段階。引っ張りの溜め用、まだ未使用)。
- ゲームの当たり判定・大きさの数値は変えていない(見た目だけ)。三日月の絵は元より深く、丸くなっている。
- タイトル・遠景・雲・地形は取り込み済み。残り: HUD、ショップのアイコン、サムネイル、ステージ2〜5。

## 付録: 振る・引っ張りポーズ (R17-pose)
- ロジックは `src/core/pose.ts`(Phaser 非依存、`tests/core/pose.test.ts`)。引っ張り中は 15+level、放つ瞬間は 19→15、立ち止まって自動連射したときは 13→14→15 の振り。移動で振りは中断。
- 表示は `PlayerView.setPose`(人型のみ。獣形態はコマが無いので通常アート)と `FocusView`(`fx_focus` の集中線、加算合成、Lv で拡大・回転)。
- 確認: `playtest/pose.mjs`(スクリーンショット)。
- 獣形態も同じ並び(`hero_*_beast` の12〜35)。依頼文は `docs/prompt/04b_*`。
- 撃つ向きを向く対応: コマは向きごとに8枚(ready/windup/swing/recover/溜めLv1-3/release)。side=12〜、down=20〜、up=28〜(`LOOK_BASE`)。該当コマが無いシートでは、上下に撃つときは歩きの上向き・下向きアートのまま(横を向かない)。新しい攻撃シート(3行×8列)を `HERO_*` の追加コマ12〜35として出力すれば自動で使われる。

## 付録: 主人公 v2(2026-12-11)
- 原画: `art/source/player_man_2.jpeg` / `player_woman_2.jpeg`(歩き・攻撃3向き×8・獣形態・顔は4表情)、`character_select.jpeg`(選択画面の立ち絵)、`title_package.jpeg`(タイトル)。人型・獣形態はピクセル、顔(カットイン・アイコン)・立ち絵・タイトルはイラスト調。
- 作成: `scripts/art-import/build_hero2.py`(`build_pixel.py` の主人公処理は不要になった。`build_pixel.py` を再実行すると v1 の主人公に戻るので注意)。列の中心を直線でフィットした固定幅の窓で切り出し、効果が片寄ったコマでもキャラが動かない。窓の端は8pxで薄くして、切れたビームが硬い縁にならないようにした。
- 並び: 歩き12(下・上・横)+ 攻撃 横12〜19 / 下20〜27 / 上28〜35。白虎の溜めは、原画の9列のうち 4・6・7 列目を使用。白虎の下向きの放つ瞬間は原画が横向きなので溜めLv3のコマで代用。
- バックアップ: `Assets/imags/temp/art/built_pixel_v1/`(差し替え前の hero_* / cutin_* / face_* / portrait_* / title_bg.jpg)。
- 竜人の原画を `player_man_2_1.jpeg`(横歩きの行を追加)に更新。横歩きの1コマ目だけ左向きだったため、反転して右向きに揃えた。
