# R6 ドット絵に合う日本語フォント

> 作成: 2026-12-02
> 関連: ART_BIBLE.md 5章、ARCHITECTURE.md 9章、[R1-scaling.md](R1-scaling.md)

## 1. 知りたかったこと

- ドット絵に合い、スマホの画面で読める日本語フォント
- GitHub Pages と itch.io で公開してよいライセンス(フォントのファイルを配る形になる)
- 第一・第二水準の漢字があるか(画面の文字・ヒントに漢字を使う)
- R1 の方式(360×640 の座標で書き、文字は `setResolution(k)` で k 倍の解像度で描く)で、くっきり描けるか

## 2. 調べたもの

- DotGothic16: [Fontsource のページ](https://fontsource.org/fonts/dotgothic16/about)(OFL-1.1)、[GitHub](https://github.com/enomws/DotGothic16)、[Gigazine の記事](https://gigazine.net/gsc_news/en/20210120-google-fonts-fontworks)(フォントワークスが Google Fonts に提供)、`npm view @fontsource/dotgothic16`(5.3.1、OFL-1.1)
- PixelMplus: [窓の杜のレビュー](https://forest.watch.impress.co.jp/docs/review/20130829_613180.html)(M+ FONTS のライセンスを引き継ぐ、10px と 12px、第二水準まで)、[M+ のライセンス(SPDX)](https://spdx.org/licenses/mplus)
- 美咲フォント・k8x12: 美咲フォントは 8px で小さすぎる。k8x12 はライセンスを一次情報で確認できなかったので外した
- [OFL の使い方](https://openfontlicense.org/how-to-use-ofl-fonts/): ゲームに入れて配ってよい。著作権とライセンスの表記を残す。フォント単体で売ってはいけない

## 3. 分かったこと

| | DotGothic16 | PixelMplus12 |
|---|---|---|
| ライセンス | OFL-1.1(はっきりしている) | M+ のライセンスを継承(自由に使える。ただし現行版の同梱ライセンスは未確認) |
| 設計の大きさ | 16 px の格子 | 12 px の格子 |
| 入れ方 | `npm install @fontsource/dotgothic16`。文字の範囲ごとにファイルが分かれていて、使う文字の分だけ読み込む | 配布元から TTF を取ってきて `public/` に置く。必要なら使う文字だけに減らす |
| 漢字 | Adobe-Japan1-3(第一・第二水準を含む) | 第二水準まで |
| 見た目 | 太めでくっきり。レトロゲームらしい | 細め。小さい文字でも読みやすい |

ドット絵のフォントがくっきり描けるのは、**設計の大きさの整数倍**で描いたときだけ。R1 の方式では、360×640 の座標での文字の大きさ × k で描かれるので、文字の大きさを設計の大きさの倍数にすればよい。

## 4. WonderDuo でどうするか(提案)

**DotGothic16 を勧める。** ライセンスがはっきりしていて、npm で入れられ、使う文字だけを読み込める。

- 文字の大きさは **16 px(本文・ボタン)と 32 px(見出し)** だけにする。ART_BIBLE の「本文 12 px 以上」は「16 px」に変える
  - 360 px の幅に 16 px の文字は約 22文字。ヒントの文章は2行に分ける
- 起動時(Boot)に、`document.fonts.load()` に**画面に出す全部の文字列**(i18n の表の全部)を渡して読み込み、終わってから Title へ進む
  - Phaser の Text はキャンバスに描くので、読み込む前に描くと別のフォントで描かれ、後から直らない
- クレジット(設定画面の下)に「DotGothic16 © Fontworks / SIL Open Font License 1.1」を出す
- フォント名は `src/game/` の定数1か所に置き、後で変えやすくする

PixelMplus12 にする場合は、文字の大きさを 12 px / 24 px にし、TTF を `public/assets/fonts/` に置く。同梱のライセンスファイルを確認してから使う。

## 5. 確かめ方

- playtest の画面写真(PC 相当・iPhone 相当)で、日本語と英語の文字がくっきり描かれていること
- ネットワークの記録で、フォントのファイルが読み込まれ、404 が無いこと
- 言語を切り替えても、別のフォントで描かれる文字が無いこと
