# R4 複数の指の扱い / R5 崖の見た目

> 作成: 2026-12-02 / 対象: Phaser 4.2.1(`node_modules/phaser/types/phaser.d.ts` と `src/` で確認)
> 関連: ARCHITECTURE.md 8章、DETAILED_DESIGN.md 2章・7章、[R1-scaling.md](R1-scaling.md)

## R4 複数の指

- Phaser は標準で `mousePointer` と `pointer1` の2つを作る。`input.activePointers` か `addPointer(n)` で最大10まで増やせる(型定義 83425行)。WonderDuo は GameConfig の `activePointers: 3`(段階0で設定済み)
- 指は `pointer.id` で見分ける。入力元は「どの指がスティックを握っているか」を `id` で覚え、**離れた指の役割だけ**を終わらせる(wild-adventure のように全部止めない)
- `pointer.wasTouch` で、タッチかマウスかが分かる(86090行)
- **座標**: `pointer.x / y` はキャンバスのピクセル(360k × 640k)。**画面の座標(360×640)にするには `÷ RENDER_SCALE`**。`pointer.worldX / worldY` はカメラが動くとずれるので、**スティックなど画面に固定した入力には使わない**(R1 のメモの「worldX を使う」は、世界の中を指す場合だけが正しい)
- 画面の左右の割り当て(DETAILED_DESIGN 2.4): タッチは**左半分**から始まった指だけがスティック。マウスは**どこからでも**ドラッグでスティック。上端の HUD の帯(高さ 40)から始まった入力はスティックにしない
- Scene をまたぐ入力: Game と Hud は別の Scene で、`input.on('pointerdown')` は両方に届く。だから Game 側で HUD の帯を自分で除外する

## R5 崖の見た目

- Phaser 4 の Tilemap は使えるが、今回の地形は**固定の1枚絵**でよく、タイルの自動切り替えのために Tilemap の API を覚える利点が薄い
- 採用: `core/stage-parser` がマス目を返し、`game/StageView` が起動時に **Graphics に全マスを描いて `generateTexture`(型定義 29837行)で1枚のテクスチャにする**(毎フレームは1枚の画像を描くだけ。Graphics を残すと毎フレーム命令が再生されて重い)
- 崖のルール(ART_BIBLE 4章): **谷のマスのうち、上が谷でないものと、その1つ下のマス**を崖の面(茶色の岩)にし、それより下は谷の底の暗い色。谷の帯は4マス以上の高さにすると崖と底が両方見える
- 当たり判定: 壁(`#`・`T`)と、**段階2の間は谷(`~`)も**通れない物体にする。谷の落下は段階3で作る。同じ行で横に並ぶ壁をまとめて長方形にし(`core/stage-parser`)、Arcade の静的な物体(`add.zone` + `physics.add.existing(zone, true)`)にする
- テクスチャの大きさ: 30マス × 16 = 480 px 幅。高さが 4096 px を超えると端末によっては作れないので、**高さ 4096 px(256行)以内**を守る(ステージのデータのテストで確かめる)

## 確かめ方

- 単体: パーサが、行の長さの違い・スタート位置の数・知らない文字を検出する。壁の長方形が元のマス目と一致する
- 試遊: 壁に向かって歩き続けても壁の中へ入らない。カメラが画面1枚分より下へ戻らない
