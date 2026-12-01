# 参考プロジェクト解析: wild-adventure(Phaser 4 + TypeScript)

> 対象: `reference/wild-adventure/`(以下のパスはこのフォルダからの相対パス)
> 概要: Phaser 4.0.0-rc.6 + Vite + TypeScript で作られたゼルダ風トップダウンARPGのプロトタイプ。手続き生成のオーバーワールドで、ゴブリンなどの敵10体を全滅させるとクリア。コード約8.9k行、テスト16ファイル・約157ケース。
> 方法: コードを読んで解析した(node_modules が無いため実行していない)。数値は `src/constants.ts` などから引用している。
> **注意**: README・AGENTS.md・skills/ は古い内容のまま残っている(マップ50×50、敵5体など)。**コードの方が正しい**。

**要点**: WonderDuo と同じ技術スタック(Phaser 4 + TS + Vite + Vitest)なので、**設計パターンはそのまま参考になる**(入力の抽象化、EventBus、敵AIのStrategy、データ駆動のアイテム、Phaserのモック)。一方、**横長固定・タッチ操作が未完成・Tilemapを使わない**など、縦長スマホ向けにはそのまま使えない部分も多い。

---

## 1. 構成とツール

| 項目 | 内容 |
|---|---|
| Phaser | `^4.0.0-rc.6`(RC版。`package-lock.json:1831`) |
| ビルド | Vite 6。`base: "/wild-adventure/"`(GitHub Pages 用, `vite.config.ts:4`)。コード分割なし |
| 型 | `strict`, `moduleResolution: bundler`。相対 import に `.js` 拡張子を付ける規約 |
| テスト | Vitest 4 + jsdom。設定は `vite.config.ts:23-39` に同居。カバレッジ約69% |
| CI | `.github/workflows/deploy.yml` は `npm ci && npm run build` だけ。**テストと型チェックは CI で回っていない** |
| アセット | `public/` は空。全画像を実行時にコードで生成(後述) |
| 音声 | **無し** |

```
src/
  main.ts            Phaser.Game の設定
  constants.ts       全数値
  types.ts           共有型 (PlayerIntent, InputSource, GameEnemy, GameSystem...)
  map.ts             マップのシングルトン
  worldFactory.ts    ワールド生成 (833行, 純粋関数 + 描画)
  gameSceneUtils.ts  純粋ヘルパー + 小さなエフェクト
  scenes/            StartScene, GameScene
  systems/           PlayerController, CombatSystem, EnemySystem, UISystem,
                     CollectibleSystem, inputSources, eventBus, enemyBehaviors/
  fallbacks/         テクスチャ生成
```

`PHASER4_MIGRATION.md` の要点: Phaser 3.80 から 4.0.0-rc.6 への移行では、Arcade Physics・Graphics・Scale・Tween・Camera・Anims は**変更なしで動いた**。直したのはテストの型1か所だけ。バンドルは約1.5MB。

## 2. アーキテクチャ

### Scene 構成

Scene は **StartScene と GameScene の2つだけ**(`src/main.ts:35`)。Boot/Preload/UI/GameOver の Scene は無い。

```
StartScene ──(任意のキー / タップ)──▶ GameScene ──(R キー)──▶ GameScene.restart()
  タイトル・遊び方・敵図鑑              ワールド + 全システム
                                        HUD / ゲームオーバー / クリアは
                                        GameScene 内に setScrollFactor(0) で表示
```

- 両方の Scene の `preload` で同じ約30枚の PNG を読もうとするが、ファイルが無いので全部 404 になる。`loaderror` で握りつぶしてから `generateFallbacks()` でテクスチャを作る(`src/scenes/StartScene.ts:20-63`, `src/scenes/GameScene.ts:72-125`)

### システム分割

GameScene のロジックは `systems/` のクラスに分けてある。どのクラスも `(scene, eventBus)` を受け取り、`GameSystem` インターフェース(`src/types.ts:130-142`)を実装する。

| システム | 役割 |
|---|---|
| `PlayerController` | 移動・向き・アニメ・HP |
| `CombatSystem` | 剣の当たり判定とクールダウン |
| `EnemySystem` | 出現・弾・撃破・分裂・ハートのドロップ |
| `enemyBehaviors/` | 敵の種類ごとの AI(Strategy パターン)+ `createBehavior` ファクトリ(`index.ts:20-30`) |
| `UISystem` | HUD とオーバーレイ |
| `CollectibleSystem` | アイテム定義の表(`definitions`)で拾ったときの処理を決める(`collectiblesSystem.ts:37-95`) |
| `inputSources.ts` | 入力デバイスを `PlayerIntent` に変換 |
| `eventBus.ts` | 型付きの pub/sub。`GameEvents` 型でイベント名と引数を定義(`:8-34`)。同期実行。`on` は購読解除関数を返す |

- イベントの購読は `GameScene._setupEventSubscriptions`(`src/scenes/GameScene.ts:227-271`)の**1か所にまとめてある**
- 毎フレームの更新順: 入力 → `getIntent` → バイオーム → プレイヤー → 戦闘 → 敵 → アイテム → UI(`:276-312`)

### ロジックと描画の分離

- **分けてある部分**: `gameSceneUtils.ts` の純粋関数(向きの丸め、速度の正規化、攻撃位置、クールダウン判定、無敵中の点滅、ノックバック計算、`:115-213`)。ワールドの**データ生成**は乱数を外から渡せる純粋関数(`worldFactory.ts:58-82`)で、**描画**(`buildWorld`, `:136-225`)とは別
- **分けていない部分**: 敵やアイテムは Phaser のスプライトに型の交差でフィールドを足したもの(`GameEnemy`, `types.ts:42-55`)。モデル層は無く、各システムが Phaser オブジェクトを直接持つ
- 循環 import を避けるため、狭いインターフェース(`EnemySystemLike`, `SceneWithPlayer`, `types.ts:60-102`)を使っている

## 3. キャラクターデータ

### プレイヤー(`src/constants.ts`)

| 項目 | 値 | 場所 |
|---|---|---|
| HP | 96(ハート4個 × 24) | `:29-30` |
| トライフォース3つ揃うと | 最大HP 192(ハート8個) | `:129` |
| 移動速度 | 最大 160 px/s。加速 2000, 減速(drag) 2500 | `:20`, `playerController.ts:38-62` |
| 雪 / 沼 | 雪: 加速600・drag150・最大208(×1.3) / 沼: 最大96(×0.6) | `playerController.ts:40-43, 70-88` |
| 当たり判定 | 20×22(32×32 フレーム内) | `playerController.ts:57-58` |
| 剣 | クールダウン 1000ms / 判定 200ms / 前方 48px に 40×24 の矩形 | `:25-27`, `gameSceneUtils.ts:150-172` |
| 剣のダメージ | 1。**1振りで1体だけ**(最初に当たった敵で判定を消す) | `combatSystem.ts:52` |
| 攻撃中 | 移動できない | `GameScene.ts:234-238` |
| 被ダメージ | 24(敵の種類によらず同じ) | `:31` |
| 無敵時間 | 800ms。透明度 0.4↔1 で点滅 | `gameSceneUtils.ts:192` |
| ノックバック | 300 px/s + カメラ揺れ 100ms(強さ0.01)+ 赤 150ms | `playerController.ts:189-194` |

> 問題: 最大速度 160 の制限で、ノックバックの 300 px/s が切り詰められている可能性が高い。

### 敵(`ENEMY_CONFIGS`, `src/constants.ts:50-94`、基準速度 50 px/s)

| 種類 | HP | 速度 | 遠距離攻撃 | 動き |
|---|---|---|---|---|
| goblin | 1 | 50 | — | 追跡 / 徘徊 |
| wizrobe | 1 | 35 | 弾 80px/s, 2.5秒ごと, 射程192 | 追跡しながら撃つ |
| lynel | 3 | 20(1.2倍の大きさ) | — | 追跡 / 徘徊 |
| gel | 1 | 40 | — | 倒すと小さい gel 2体に分裂 |
| gel_small | 1 | 25 | — | 追跡 / 徘徊 |
| octorok | 1 | 0(動かない) | 弾 120px/s, 2秒ごと | 水中に出現。153.6px 以内に近づくまで見えない |

- 共通AI(`src/systems/enemyBehaviors/base.ts:17-62`): 128px 以内なら**まっすぐ追跡**(経路探索なし、赤くなる)。それ以外は2〜4秒ごとに ±80px の範囲で目的地を選び、半分の速さで歩く
- 弾の寿命 4000ms。障害物に当たると消える
- 出現: 10体を固定の順番(ゴブリン2・ウィズローブ2・ゲル2・ライネル1・オクトロック3)で、プレイヤーから 200px 以上離して置く
- 撃破: 300ms のフェード+縮小と粒子10個。必ずハート(24回復)を落とす

### アイテム

- 宝箱5つ(勇気・知恵・力のトライフォース、コンパス、シュノーケル)。**40px 以内に近づくだけで開く**(ボタン不要)
- コンパス: 一番近い敵の方向を HUD の矢印で示す / シュノーケル: 水との衝突を無効にする

## 4. ゲームフロー

1. StartScene → キーかタップ → GameScene
2. **クリア**: 敵が全滅(`remaining <= 0` を毎フレーム確認, `GameScene.ts:351-354`)
3. **ゲームオーバー**: HP 0 → 灰色にしてオーバーレイ表示
4. **リスタート**: **R キーだけ**(`:277-281`)。タッチでは再開できない
5. マップはモジュールのシングルトン(`src/map.ts:5-15`)なので、リスタートしても同じマップになる

## 5. マップ

- 32px タイル × 90×90 = 2880×2880 px
- 生成手順(`worldFactory.ts`): 外周に木 → sin 波で作った「気温」「湿度」からバイオームを決める(雪・沼・森・草原)→ バイオームごとに障害物を置く → 中央に十字の道 → 川3本 → 橋 → 3本ずつの縦横の道 → **BFS で到達できない場所を見つけて道を掘る**
- 描画: Phaser の Tilemap は使わず、**タイル1枚ごとに Image か静的ボディを作る**(数千個のオブジェクト)
- カメラ: `startFollow(player, true, 0.15, 0.15)` で滑らかに追従。`pixelArt: true`, `roundPixels: true`

## 6. 入力と画面

### 入力の抽象化(参考になる)

```
KeyboardInputSource ─┐
TouchInputSource ────┼─▶ CompositeInputSource ─▶ PlayerIntent {moveX, moveY, attack}
(将来: Gamepad) ─────┘    (足し合わせて長さ1に制限,      ─▶ PlayerController
                           attack は OR)
```

- `PlayerIntent` と `InputSource {getIntent, update, destroy}`(`src/types.ts:20-39`)で、ゲーム側は入力デバイスを知らない
- キーボード: 矢印 / WASD + SPACE

### タッチ(問題が多い)

`TouchInputSource`(`src/systems/inputSources.ts:83-151`):
- 画面の**左70%がフローティングスティック**(指を置いた位置が中心、10px の遊び)、**右30%が攻撃**
- **画面にスティックもボタンも表示しない**
- `input.addPointer` を呼んでいないので、**移動しながら攻撃する2本指操作が効かない**可能性が高い
- どちらかの指を離すと、移動も攻撃も両方止まる
- ポインター ID を区別していない

### 画面サイズ

- **1024×768 の横長固定**、`Scale.FIT`(`src/main.ts:17-34`)
- 向きの切り替え・フルスクリーン・リサイズに対応していない。UI の座標は 1024×768 に直書き(`uiSystem.ts:135, 233, 276-277`)

## 7. アセット

- 実際の画像ファイルは無い。`generateFallbacks()`(`src/fallbacks/index.ts:29-44`)が、**まだ無いキーだけ**テクスチャを作る
  - Graphics + `generateTexture` でタイル(32px)、敵(32px)、UI アイコン(16px)
  - Canvas 2D で 512×512 のプレイヤー用スプライトシート(32px フレーム)を描き、`textures.addSpriteSheet` で登録(`playerFallback.ts:11-111`)
- この方式だと、**後から本物の画像を同じキーで置くだけで差し替えられる**
- アニメ: 待機・攻撃は1フレーム、歩きは2フレーム 8fps

## 8. テスト

- `vitest.setup.ts` で **`vi.mock('phaser')` によって Phaser 全体をモック**(`:25-162`)。`Math.Between` などの数学関数だけは本物を再実装し、`GetRandom` は常に先頭を返して決定的にしている
- システムごとに手書きの `mockScene` を作り、private メソッドを `as any` で直接呼んでいる
- 範囲: EventBus 9、入力 16、プレイヤー 14、敵AI 26、ワールド生成 16 など。**描画と物理、ブラウザでの実機確認は無い**

## 9. WonderDuo にとっての評価

### 取り入れる価値があるもの

| パターン | 理由 |
|---|---|
| `PlayerIntent` + `InputSource` + `CompositeInputSource` | キーボード・マウス・タッチを同じ形にまとめられる。ゲームのロジックが入力デバイスに依存しない |
| 型付き EventBus + 購読を1か所にまとめる | システム間を疎結合にでき、流れも追いやすい |
| 敵AIの Strategy + ファクトリ + データ表(`ENEMY_CONFIGS`) | 敵の種類を数値データと振る舞いに分けられる |
| アイテム定義の表(`onPickup` 付き) | アイテムの追加が表に1行足すだけで済む |
| 乱数を外から渡せる純粋なワールド生成 + BFS の到達チェック | テストできる。ただし O(n²) の部分は避ける |
| 実行時のテクスチャ生成 | 画像が無くても遊べる。本物は同じキーで差し替えられる。CLAUDE.md の「ステージ1までは仮画像」と合う |
| `vi.mock('phaser')` によるユニットテスト | ただし WonderDuo は「core/ を Phaser 非依存にする」方針なので、モック自体が少なくて済む設計の方が良い |
| 加速+減速の移動、無敵時間の点滅 | 動かしたときの手触りの調整がしやすい |

### 避けるべきもの

1. **横長固定**: 縦長の基準解像度にし、UI は `scale.width/height` から計算する。左右7:3の分割は縦長では使えない
2. **タッチ操作**: スティックとボタンを画面に表示する。`addPointer` で2本指に対応する。ポインター ID で指を追う。タッチでもリスタートできるようにする
3. **クリアできなくなるバグ**: 出現に失敗しても敵の総数が減らない(`enemySystem.ts:78-88`)。分裂で総数が増えても UI 側の総数が変わらない
4. **フレームレート依存**: `patrolTimer -= 16`(`base.ts:38`)は 60fps 前提。`delta` を使う
5. **Tilemap を使わない描画**: スマホでは重い。Phaser の Tilemap レイヤー+タイル衝突を使う
6. **Boot/Preload Scene とアセット一覧が無い**: 両方の Scene で同じ読み込みを繰り返し、毎回 404 になる
7. **型エラーとドキュメントの劣化**: `worldFactory.ts:766` は型エラーになる(Vite は型チェックしないのでビルドは通る)。CI で型チェックとテストを回していないので放置された。死んだ重複ファイル `systems/enemyBehaviors.ts` もある
8. **戦闘の手触り**: 1振り1体、判定が 48px 先にあるので密着した敵に当たりにくい、ヒットストップ無し、音無し
9. **RC 版への依存**: WonderDuo では安定版の Phaser 4.x を固定する
