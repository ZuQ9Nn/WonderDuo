# R1 高解像度のスマホで 360×640 をきれいに拡大する

> 作成: 2026-12-02 / 対象: Phaser 4.2.1
> 関連: ARCHITECTURE.md 4章・9章、ART_BIBLE.md 2章

## 1. 知りたかったこと

GDD は「360×640 で描いて整数倍に拡大」。しかし:
- スマホの画面は 9:16 ちょうどではなく、ピクセル比(DPR)も 2〜3 と端末ごとに違う
- Phaser の標準(`scale.mode: FIT` + `pixelArt: true`)では、**360×640 のキャンバスをブラウザが CSS で引き伸ばす**。拡大率が整数でないと、ドットの幅が 3px と 4px に不揃いになる
- 日本語の文字を 360×640 のまま描くと、拡大したときにぼやける

## 2. 調べたもの

- Phaser 4 Pixel Art Guide(npm パッケージに同梱: `node_modules/phaser/docs/Phaser 4 Pixel Art Guide/`。[jsDelivr 版](https://cdn.jsdelivr.net/npm/phaser@4.2.0/docs/Phaser%204%20Pixel%20Art%20Guide/Phaser%204%20Pixel%20Art%20Guide.md))
- `node_modules/phaser/types/phaser.d.ts`
  - `ScaleConfig`(96290行付近): 描画の解像度を上げる設定は**無い**(`zoom` は CSS の拡大だけ)
  - `render.smoothPixelArt?: boolean`(95858行)
  - `BaseCamera.setZoom` / `setOrigin`(3075行からの BaseCamera)
  - `Text.setResolution`(72639行): 「カメラをズームするときに1より大きくする意味がある」
- `node_modules/phaser/src/core/CreateRenderer.js:94`: `pixelArt` のときだけキャンバスに CSS の `image-rendering: pixelated` を付ける
- フォーラム: [Settings for crisp rendering](https://phaser.discourse.group/t/settings-for-crisp-rendering/10000)、[Help! Resizing a game with dpr](https://phaser.discourse.group/t/help-resizing-a-game-with-dpr-device-pixel-ratio/3242)(キャンバスを DPR 倍の大きさで作り、CSS で縮める方法)、[MDN: Crisp pixel art look](https://developer.mozilla.org/en-US/docs/Games/Techniques/Crisp_pixel_art_look)

## 3. 分かったこと

公式ガイドの選び方:
- 1:1 で表示し、拡大・回転・ズームをしない → `pixelArt: true`(四捨五入で格子に合わせる)
- **大きなドットとして表示したい** → `smoothPixelArt: true`。拡大したドットの中は元の色のまま、ドットの境目だけを滑らかにする。拡大率が整数でなくても、ドットの幅が不揃いになってちらつくことが無い
- 2つを混ぜない

WonderDuo は「360×640 の小さな絵を、端末の画面いっぱいに大きく見せる」ので、後者に当たる。

## 4. WonderDuo でどうするか

**キャンバスを端末の実ピクセルに近い大きさで作り、カメラのズームで 360×640 の世界を拡大して描く。**

1. 起動時に倍率 `k` を決める
   ```
   k = clamp(ceil(min(画面の幅 × DPR ÷ 360, 画面の高さ × DPR ÷ 640)), 1, 3)
   ```
   - 切り上げにして、ブラウザが少しだけ**縮める**側にする(拡大より縮小の方がきれい)
   - 上限 3(1080×1920)。描くピクセル数が増えすぎて重くなるのを防ぐ
2. ゲームの大きさを `360k × 640k`、`scale.mode: FIT`、`render.smoothPixelArt: true`
3. **全部の Scene のメインカメラ**を `setOrigin(0, 0)` + `setZoom(k)` にする。ゲームのコードは今までどおり 360×640 の座標で書ける
4. 文字(Text)は `setResolution(k)` にする(ズームで拡大してもぼやけない)
5. 座標: 世界の中を指すときは `pointer.worldX / worldY`。**画面に固定した入力(スティック・ボタン)は `pointer.x / y ÷ RENDER_SCALE`**(カメラがスクロールしても変わらない。[R4-R5](R4-R5-pointers-and-cliffs.md) 参照)

→ Scene の基底クラス(または共通の関数)で 3 と 4 をまとめて行う。

### 決めた理由

- 端末の実ピクセルにほぼ 1:1 で描くので、CSS の拡大率が整数でなくてもぼやけない
- 日本語の文字を高い解像度で描ける
- 360×640 の座標系を保てる(GAME_FEEL・DETAILED_DESIGN の数値をそのまま使える)

### 気をつけること

- **画面の大きさが変わっても `k` は変えない**(起動時に1回だけ決める)。向きを変えたときなどは FIT が拡大・縮小するので表示は崩れないが、きれいさは少し落ちる。気になったら再起動で直る
- 描くピクセル数が最大 9倍になる。段階8で、スマホの実機で 60fps 出るかを確かめる。足りなければ上限を 2 にする
- `pixelArt` は使わないので、キャンバスに `image-rendering: pixelated` は付かない(縮小は滑らかでよい)

## 5. 確かめ方

- `npm run playtest -- --device iphone` の画面写真で、Title の文字とドットがぼやけていないこと
- PC(1280×720)でも同じく確かめる
- 開発中は、画面の隅に `k` を表示して確かめられるようにする(段階0のみ)

## 6. 結果(2026-12-02、段階0)

- PC 相当(1280×720、DPR 1): `k = 2`、キャンバス 720×1280。60fps
- iPhone 相当(playtest の `--device iphone`): `k = 3`、キャンバス 1080×1920。59fps(ヘッドレスのソフトウェア描画での値)
- どちらも画面写真で、日本語の文字と 8×8 のドットがぼやけていないことを確かめた
- スマホの実機での速さは段階8で確かめる
