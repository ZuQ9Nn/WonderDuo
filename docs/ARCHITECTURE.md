# ARCHITECTURE — コードの構成

> 版: 0.1(2026-12-02)
> 要件の出典: [GDD.md](GDD.md)(仕様)、[GAME_FEEL.md](GAME_FEEL.md)(数値)
> 参考にした構成: [analysis/README.md](analysis/README.md) 2.1節(wild-adventure の入力の抽象化・イベントバス、The Warden's Dungeon の Health・状態遷移・時間の管理)
> まだコードは無い。この文書は**作る前の設計**で、実装しながら直す。

---

## 1. 方針

| # | 方針 | 理由 |
|---|---|---|
| 1 | **`src/core/` は Phaser を import しない**。HP・ゲージ・敵の判断・経済・評価・入力の判定はここに置き、`npm test`(Vitest)で確かめる | CLAUDE.md の「ロジックと描画の分離」。Phaser 無しでテストできる |
| 2 | Phaser 側(`scenes/`・`game/`)は、**描画・入力の受け取り・移動と当たり判定(Arcade Physics)**だけを受け持つ | 移動と衝突は Arcade に任せるのが一番少ないコードで済む |
| 3 | 数値は `src/data/balance.ts` の1か所に置き、名前を GAME_FEEL.md と揃える | 試遊での調整をこのファイルだけで済ませる |
| 4 | 敵は「数値の表 + 振る舞い(状態遷移)」に分ける | 敵を足すとき、表に1行と振る舞い1ファイルで済む |
| 5 | ゲーム中の出来事は**型付きのイベントバス**で知らせる。HUD・効果音・演出は購読するだけ | ゲームのロジックが HUD や音を知らなくて済む |
| 6 | 時間を止める・遅くする処理は**時間コントローラ1つ**で行う | GAME_FEEL 1章の方針3 |
| 7 | タイマーは経過時間(delta)で進める | GAME_FEEL 1章の方針4 |
| 8 | ファイルは**必要になったときに作る**。下の構成は行き先の地図で、最初から全部は作らない | 空のファイルや使わない抽象を作らない |

---

## 2. 技術の選択

| 項目 | 選択 | 理由 |
|---|---|---|
| エンジン | **Phaser 4.2.1**(2026-12-02 時点の最新の安定版) | CLAUDE.md |
| 言語 | TypeScript(`strict: true`)。`any` は使わない | CLAUDE.md |
| ビルド | Vite。`base: './'`(GitHub Pages のサブパスと itch.io の両方で動く) | phaser4-gamedev の標準 |
| テスト | Vitest(`src/core/` が対象)+ phaser4-gamedev の playtest(ブラウザでの確認) | CLAUDE.md のコマンド |
| 物理 | **Arcade Physics**(重力 0)。ジャンプの高さは物理ではなく、`core` の計算で見た目だけずらす | 見下ろし型なので Arcade で足りる。Matter は不要 |
| ステージのデータ | **文字で描いたマップ**(1文字 = 1マス)を `core` で解析し、Phaser の Tilemap(配列から作る)で描く | ツール無しで編集・差分の確認ができる。Tiled が必要になったら移る |
| 画像 | ステージ1までは**実行時に生成する仮画像**。同じキーの本物の画像を置けば差し替わる | 参考: wild-adventure |
| 音 | **コードで合成**(`Float32Array` → Web Audio の `AudioBuffer`) | 参考: The Warden's Dungeon。GDD 10章 |
| 保存 | localStorage | GDD 9.1節 |

---

## 3. 画面(Scene)の構成

```
Boot ─▶ Title ─▶ StageSelect ─▶ CharacterSelect ─▶ Game ━━┓
          │          ▲                                    ┣━ Hud(並行して常に動く)
          └ Settings │                                    ┃
           (重ねる)  │                                    ┣━ Pause    ┐
                     │                                    ┣━ Shop     │ 重ねて出す。出ている間は
                     │                                    ┣━ GameOver │ Game を止める
                     └──────── Result ◀━━━━━━━━━━━━━━━━━━━┛━ Result   ┘
```

| Scene | 役割 |
|---|---|
| `Boot` | セーブと設定を読み込み、言語を決める。仮画像と効果音・BGM を生成する。終わったら Title へ。画像ファイルを読み込むようになったら、Preloader を足す |
| `Title` | タイトル。どこかをタップで StageSelect へ。設定ボタンで Settings を重ねる |
| `Settings` | 設定のモーダル(BGM・効果音・言語)。変えたらすぐに保存する |
| `StageSelect` | 5ステージの一覧。ロック中はグレーアウト。前の画面から「ロック解除の演出をするステージ番号」を受け取ったら演出する |
| `CharacterSelect` | 男女を選び、Game を開始する |
| `Game` | ステージ1回分のプレイ。マップ・プレイヤー・敵・弾・アイテム・カメラ。Hud を並行して起動する |
| `Hud` | ハート・ゲージ・コイン・ポーズボタン・顔アイコン・スマホのスティック表示。**Game より上**に描く |
| `Pause` / `Shop` / `GameOver` / `Result` | Game の上に重ねるモーダル。出ている間は Game を `pause` する。Result は「次へ」で StageSelect へ |

- Scene のキーは `src/types/scene-keys.ts` の定数だけを使う(文字列を直接書かない)
- 重ねる Scene は、Game から `launch` で起動し、閉じるときは自分で `stop` して Game を `resume` する
- アプリの切り替え(`document` の `visibilitychange`)は Game が受け取り、自動で Pause を出す(GDD 2章)

---

## 4. ゲームの設定(GameConfig)

実装は `src/main.ts`。拡大の方法は [tech/R1-scaling.md](tech/R1-scaling.md) で決めた。

- 起動時に倍率 `k`(1〜3)を、画面の大きさと端末のピクセル比から決める(`src/core/render-scale.ts`)
- キャンバスは `360k × 640k`、`scale.mode: FIT`、`render.smoothPixelArt: true`(`pixelArt` は使わない)
- **どの Scene も `create()` の最初に `setupWorldCamera(this)` を呼ぶ**(`src/game/render-scale.ts`)。メインカメラを `setOrigin(0, 0)` + `setZoom(k)` にするので、ゲームのコードは 360×640 の座標で書ける
- 文字は `addText()` で作る(`setResolution(k)` でぼやけない)
- 画面の座標は `pointer.worldX / worldY` を使う(`pointer.x / y` は 360k×640k の座標)
- 入力は `activePointers: 3`(マウス + 指2本)
- 開発中だけ `window.__PHASER_GAME__` にゲームを入れる(playtest が使う。`Window` の型を拡張していて `any` は使わない)
- `FIT` なので、世界の大きさは常に 360×640。UI の配置に定数を使ってよい

---

## 5. ディレクトリ構成

```
src/
├── main.ts                 GameConfig と起動
├── types/
│   ├── scene-keys.ts       Scene のキー
│   ├── registry-keys.ts    Registry のキー(6.1節)
│   └── asset-keys.ts       テクスチャ・音のキー
├── data/                   数値と内容(Phaser 非依存)
│   ├── balance.ts          GAME_FEEL.md の数値
│   ├── characters.ts       男女の性能・必殺技の割り当て
│   ├── enemies.ts          敵の数値の表
│   ├── stages/stage1.ts    文字で描いたマップ + 敵の配置
│   └── i18n.ts             日本語・英語の文字列
├── core/                   ゲームのルール(Phaser を import しない。テストの対象)
│   ├── events.ts           型付きイベントバス
│   ├── run-state.ts        1回のプレイの状態(7章)
│   ├── health.ts           ハート・無敵時間・押し戻し
│   ├── gauges.ts           必殺技ゲージ・変身(結晶)
│   ├── jump.ts             ジャンプの高さ・先行入力・足場の端の猶予・落下
│   ├── weapon.ts           強化の段階・光線の撃ち方・自動照準の目標選び
│   ├── specials.ts         必殺技・超必殺技の定義
│   ├── ai/                 敵の振る舞い(予兆 → 攻撃 → 硬直 の状態遷移)
│   ├── drops.ts            落とし物の抽選(乱数は引数で渡す)
│   ├── shop.ts             買えるかの判定と購入
│   ├── rating.ts           S/A/B の判定とヒント
│   ├── stage-parser.ts     文字のマップ → マス目・敵・宝箱・中ボス位置
│   ├── camera-limit.ts     下へ戻れる範囲
│   ├── time-scale.ts       ヒットストップ・スロー・停止の重なりの計算
│   ├── input/              ひっぱり・ダブルタップの判定・スティックの計算・PlayerIntent
│   ├── audio/              波形の合成・効果音の式・BGM のシーケンス
│   └── save.ts             保存データの検証と移行
├── game/                   Phaser との橋渡し(描画・入力・物理)
│   ├── input/              キーボード・ドラッグ・タッチ・ひっぱり → PlayerIntent
│   ├── PlayerView.ts       Arcade のスプライト + 影 + ジャンプの見た目
│   ├── EnemyView.ts
│   ├── ProjectilePool.ts   光線と敵の弾(使い回す)
│   ├── StageView.ts        Tilemap と崖の見た目
│   ├── TimeController.ts   core/time-scale の結果を Phaser の各時計へ反映
│   ├── Fx.ts               画面揺れ・点滅・破片
│   ├── AudioPlayer.ts      生成した音の登録と再生・ON/OFF
│   ├── placeholder-art.ts  仮画像の生成
│   └── storage.ts          localStorage の読み書き
├── scenes/                 3章の Scene(1ファイル1 Scene)
└── ui/                     ボタン・モーダルの枠など、画面の部品
tests/                      core のテスト(core と同じ構成)
```

依存の向き: `scenes` → `game` → `core` → `data`。**逆向きの import はしない**(`core` から `game` や Phaser を見ない)。

---

## 6. 状態の置き場所

| 状態 | 置き場所 | 寿命 |
|---|---|---|
| セーブ(ロック解除・最高評価)と設定 | **Registry** + localStorage | ゲーム全体 |
| 選んだステージとキャラ | Scene の起動データ(`scene.start(key, data)`) | 画面の切り替え1回 |
| 1回のプレイの状態(ハート・コイン・ゲージなど) | **`core/run-state.ts` のオブジェクト**。Game が持つ | ステージ1回 |
| 敵・弾・アイテムの一覧 | Game Scene の中 | ステージ1回 |
| 毎フレーム変わる値(位置など) | 各 View の中。イベントにしない | — |

### 6.1 Registry

ゲーム全体で共有するのはセーブと設定だけ。キーは `registry-keys.ts` に定義し、型付きの読み書き関数を通す。

| キー | 型 |
|---|---|
| `save` | `{ version: 1; unlockedStage: number; bestRank: Record<StageId, Rank \| null> }` |
| `settings` | `{ bgm: boolean; sfx: boolean; lang: 'ja' \| 'en' }` |

### 6.2 イベントバス

- `core/events.ts` に、イベント名と引数の型をまとめた表を1つ置く(Phaser 非依存の小さな型付きイベントの仕組み)
- Game がプレイ1回ごとにバスを作り、Hud や重ねる Scene には**起動データで渡す**。他の Scene のプロパティを直接読まない
- 購読は各 Scene の `create` の1か所にまとめ、`shutdown` で全部解除する

最初に用意するイベント:

| イベント | 引数 | 主な購読先 |
|---|---|---|
| `hearts-changed` | 現在値・最大値 | Hud |
| `coins-changed` | 枚数 | Hud |
| `special-gauge-changed` | 0〜100 | Hud |
| `crystals-changed` | 0〜3 | Hud |
| `transform-started` / `transform-ended` | — | Hud・音・PlayerView |
| `player-damaged` | 原因(敵・弾・落下) | 音・Fx |
| `enemy-killed` | 敵の種類・位置 | 音・Fx・落とし物 |
| `special-used` | 技の ID | 音・Fx |
| `boss-phase-changed` | ボスの ID・段階 | 音・Fx |
| `stage-cleared` / `game-over` | 結果 | Game(重ねる Scene を出す) |

---

## 7. ゲームの1フレームの流れ(Game Scene)

```
入力 ─▶ PlayerIntent { move: 8方向, jumpPressed, specialPressed }
         │
         ▼
core の更新(dt)          … 状態遷移・タイマー・ゲージ・AI の判断(「この速度で動きたい」「弾を撃つ」)
         │
         ▼
Phaser Arcade の移動と衝突 … 壁との衝突。重なり(光線×敵、敵×プレイヤー、プレイヤー×アイテム)を検出
         │
         ▼
重なりを core に渡す      … ダメージ・撃破・取得の処理。イベントを出す
         │
         ▼
View の更新               … 位置・向き・ジャンプの高さ・点滅を表示に反映
```

- **ジャンプ**: `core/jump.ts` が高さ `z` を計算する。PlayerView はスプライトを `z` だけ上へずらし、影は地面に残す。空中では谷の判定をしない
- **谷(落下)**: 足元のマスが谷かどうかを StageView が調べて core に渡す。core は「足場の端の猶予」を過ぎたら落下を始め、最後に立っていた足場を覚えておく
- **自動照準**: 撃つ瞬間に core が目標を選び、弾は毎フレーム目標へ少しだけ曲がる
- 敵の AI は**目標と自分の位置・経過時間を受け取って、行動を返す関数**にする。Phaser の物体を直接触らない(テストできるようにするため)

---

## 8. 入力

```
KeyboardSource ┐
DragStickSource ┤   (PC の左ドラッグ・スマホの左下スティック。同じ計算を使う)
PullSource     ┼─▶ 合成 ─▶ PlayerIntent   (キャラからのひっぱり = 斬撃)
DoubleTapSource┤   (ジャンプ)
IconTapSource  ┘   (顔アイコン)
```

- どの入力も `PlayerIntent` に変える。Game は入力の種類を知らない(参考: wild-adventure)
- **ひっぱり判定**と**スティックの計算**は `core/input/` の純粋な関数にし、テストする
- 指2本を同時に使う(スティック + ひっぱり・ダブルタップ)。`activePointers` を3にする
- スマホで指を離したら、その指が動かしていた入力だけを止める(wild-adventure では、指を離すと全部の入力が止まってしまった)

---

## 9. 実装の前に調べること

CLAUDE.md の規則どおり、自信が無い部分は調べてから、`docs/tech/` に技術メモを書いてから実装する。

| # | 調べること | 必要になる段階 |
|---|---|---|
| R1 | 高解像度のスマホで 360×640 をきれいに拡大する方法 → **済み**: [tech/R1-scaling.md](tech/R1-scaling.md) | 段階0 |
| R2 | フリック・スワイプの判定の実装例と、しきい値の決め方 | 段階3(済み。[tech/R2-flick-detection.md](tech/R2-flick-detection.md)) |
| R7 | 敵がいるときだけ撃つ光線 / スワイプの斬撃 / フリックジャンプの廃止 | 済み([tech/R7-swipe-slash.md](tech/R7-swipe-slash.md))。斬撃は R8 で置き換え |
| R8 | ひっぱりアクションの斬撃・溜め中スローの設定 | 済み([tech/R8-pull-slash.md](tech/R8-pull-slash.md)) |
| R3 | 生成した `AudioBuffer` を Phaser 4 のサウンドに登録する方法と、スマホで音を鳴らせるようにする操作(最初のタップ) | 段階7(済: [tech/R3-audio.md](tech/R3-audio.md)) |
| R4 | Phaser 4 での複数の指の扱い → **済み**: [tech/R4-R5-pointers-and-cliffs.md](tech/R4-R5-pointers-and-cliffs.md) | 段階2 |
| R5 | 崖の見た目 → **済み**: Tilemap は使わず、起動時に1枚のテクスチャへ描く([同メモ](tech/R4-R5-pointers-and-cliffs.md)) | 段階2 |
| R6 | ピクセルアートに合う日本語フォント → **済み**: DotGothic16。[tech/R6-japanese-font.md](tech/R6-japanese-font.md) | 段階1 |

---

## 10. 実装の段階

各段階の終わりに `npm run typecheck`・`npm test`・`npm run playtest` を通す。**次の段階は、前の段階が動いてから始める**。「終わりの条件」は playtest のシナリオにそのまま使う。

| 段階 | 内容 | 終わりの条件(画面で確かめられること) |
|---|---|---|
| 0 | プロジェクトの準備(Vite・TS・Phaser 4.2.1・Vitest、コマンド5つ)。R1 の調査 | 画面に Title が出る。`typecheck` と `test` が通る |
| 1 | 画面の流れ(全 Scene を仮の見た目で)・設定・保存・言語 | Title → StageSelect → CharacterSelect → Game → (デバッグ用のクリア)→ Result → StageSelect と進め、再読み込みしてもステージ2のロック解除が残っている |
| 2 | プレイヤーの移動・入力(キーボード・ドラッグ・スティック)・カメラ・ステージ1のマップと壁 | 上キーを0.6秒押すと `player.y` が減る。下へ画面1枚分より戻れない |
| 3 | ジャンプ・谷・落下・フリック/スワイプ(先に R2 の技術メモ) | 谷を跳び越えられる。谷に入るとハートが半分減り、足場に戻る |
| 4 | 光線の自動連射・自動照準・ステージ1のザコ5種・コイン・Hud | 敵を倒すとコインが落ち、拾うと Hud の数が増える |
| 5 | 必殺技ゲージ・必殺技・変身・宝箱・武器の強化 | 結晶3個で変身し、20秒で戻る。必殺技ゲージ満タンで顔アイコンが光る |
| 6 | 中ボス・SHOP・ボス・評価・ゲームオーバー | ステージ1を最初から最後まで遊べて、評価が出る |
| 7 | 効果音・BGM(先に R3 の技術メモ)・演出(ヒットストップ・画面揺れ・破片) | 設定で BGM と効果音をそれぞれ消せる |
| 8 | 受け入れ条件の手動の確認(X1〜X4 と、スマホの実機が要る I3・I5・I10・A3 を除く)と、見つかった問題の修正 | acceptance-criteria の手動の項目(上の除外以外)を PC で遊んで確かめ、すべて満たす |
| 9 | 画像の作り直し・ゲームとしての磨き込み(GDD 10章、ART_BIBLE 7章)。音のフリー素材への差し替え | 内容は段階8の後に決める |
| 10 | スマホの実機での確認(I3・I5・I10・A3・X1・X2)・60fps・本番ビルド・公開の確認 | スマホの実機で1ステージを60fps 近くで遊べる。`npm run build` の成果物が GitHub Pages のサブパスで動く |

**ステージ1の完成** = 段階8の終わり。ここで画像を作り直す段階(段階9)に入る。実機と公開(段階10)は磨き込みの後に回す(2026-12-03 にユーザーが決定)。

---

## 11. 性能の目安(スマホで 60fps)

- 光線・敵の弾・破片は**使い回す**(Arcade の Group に `maxSize` を付ける)。毎フレーム新しいオブジェクトを作らない
- 画面の外に遠く離れた敵は動かさない(出現は画面の上端に近づいたとき)
- 同時に出す数の目安: 敵 20体 / 光線 40発 / 敵の弾 60発。超えるなら試遊のときに見直す
- 文字(Text)は値が変わったときだけ書き換える
- 大量のスプライトが必要になったら、Phaser 4 の `SpriteGPULayer` を検討する(今は不要)

---

## 12. Phaser 4 の注意点

Phaser 3 の情報をそのまま使わない。

- `Phaser.Geom.Point` は無い → `Phaser.Math.Vector2`
- `Math.PI2` は無い → `Math.TAU`
- `Phaser.Structs.Map` / `Set` は無い → JavaScript 標準の `Map` / `Set`
- `DynamicTexture` / `RenderTexture` は `render()` を呼ばないと描かれない(仮画像の生成で使うときに注意)
- Canvas の描画は非推奨。WebGL を前提にする
- API の形は推測せず、`node_modules/phaser/types/phaser.d.ts` で確認する
