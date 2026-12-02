# PUBLISH — 公開の手順

> 版: 0.1(2026-12-02)
> 公開先: **GitHub Pages** と **itch.io**(CLAUDE.md)
> 公開はユーザーが行う。Claude はビルドと確認までを手伝い、公開の操作(push・アップロード)はユーザーの確認なしに行わない。
> まだコードが無いので、この文書は予定。最初に公開するときに、実際の手順で直す。

---

## 1. 共通の準備

### 1.1 ビルドの設定

- `vite.config.ts` に `base: './'` を入れる。画像や音を**相対パス**で読むので、GitHub Pages のサブパス(`https://<ユーザー名>.github.io/<リポジトリ名>/`)でも、itch.io の中でも動く
- 本番では `physics.arcade.debug` を false にする
- `window.__PHASER_GAME__` は開発中だけ(`import.meta.env.DEV`)

### 1.2 公開前の確認

```
npm run typecheck
npm test
npm run build
npm run preview      (ビルドした成果物を手元で開く)
npm run playtest     (preview の URL に対して)
```

- [acceptance-criteria.md](acceptance-criteria.md) の 1章(共通)と 10章(性能・公開)を満たしている
- スマホの実機で、ステージ1を最初から最後まで遊べる
- フォントなど、他の人が作った素材のライセンスの表記がある(クレジット画面か README)
- `reference/` のファイルが成果物にもリポジトリにも入っていない

---

## 2. GitHub Pages

GitHub Actions でビルドして公開する(`dist/` はリポジトリに入れない。`.gitignore` 済み)。

### 2.1 最初の1回

1. GitHub のリポジトリの Settings → Pages → Source を **GitHub Actions** にする
2. `.github/workflows/deploy.yml` を作る(下の例)
3. ユーザーがコミットして `main` に push する

```yaml
# .github/workflows/deploy.yml
# Check the latest major versions of each action when creating this file.
name: Deploy to GitHub Pages
on:
  push:
    branches: [main]
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: pages
  cancel-in-progress: true
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm run typecheck
      - run: npm test
      - run: npm run build
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist
  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

- 型チェックかテストが失敗したら、公開されない
- Node のバージョンは、手元(現在 22)と揃える

### 2.2 公開の確認

- `https://<ユーザー名>.github.io/<リポジトリ名>/` を PC とスマホで開き、起動・音・保存を確かめる

---

## 3. itch.io

### 3.1 アップロードするもの

```
npm run build
cd dist && zip -r ../wonderduo-web.zip . && cd ..
```
- zip の**一番上に `index.html`** があること(フォルダごと固めない)
- zip の名前に版を入れてもよい(例: `wonderduo-web-0.1.0.zip`)

### 3.2 itch.io のプロジェクトの設定

| 項目 | 設定 |
|---|---|
| Kind of project | **HTML** |
| アップロードした zip | 「This file will be played in the browser」に印を付ける |
| Viewport dimensions | **540 × 960**(9:16。360×640 の1.5倍) |
| Mobile friendly | 印を付ける。Orientation は **Portrait** |
| Fullscreen button | 印を付ける(PC で大きく遊べるように) |
| Automatically start on page load | 外す(音を鳴らすには最初のタップが必要なため) |
| Enable scrollbars | 外す |

- 最初は公開範囲を **Draft** か **Restricted** にして確かめてから、Public にする

### 3.3 公開の確認

- itch.io のページを PC とスマホで開き、起動・全画面・音・保存を確かめる
- itch.io の中では、保存先(localStorage)が GitHub Pages とは別になる。両方で進行が別々になるのは正常

---

## 4. 版の付け方

- `package.json` の `version` を上げる(例: ステージ1の完成で `0.1.0`)
- タイトル画面の隅に版を小さく出す(どの版で起きた不具合か分かるように)
- 公開した版と変えた内容を、`CHANGELOG.md` に書く(公開を始めるときに作る)
