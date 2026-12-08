# 音声(BGM / 効果音)の差し替え

## 手順
1. 音声ファイルを `public/audio/bgm/` か `public/audio/se/` に置く(mp3 / m4a / ogg / wav)
2. `public/audio/audio.json` の、鳴らしたい名前にファイル名を書く(`public/audio/` からの相対パス)
3. ブラウザを再読み込みする

```json
{
  "bgm": { "title": "bgm/title.mp3", "boss": { "file": "bgm/boss.mp3", "volume": 0.3 } },
  "sfx": { "coin": "se/coin.wav" }
}
```

- `""` のままの音は、コードで生成した今の音が鳴る
- 音量(0〜1)を省くと、BGM は 0.4、効果音は音ごとの今の値
- 複数の場面に同じファイルを書くと、場面が変わっても曲が頭に戻らない
- ファイルが無い・読めないときは生成した音になる。JSON の書き間違いは全部が生成した音になる。理由はブラウザの開発者コンソールに出る

## BGM(`bgm`)
| 名前 | 場面 | 空のとき |
|---|---|---|
| title | タイトル | 生成した曲 |
| stageSelect | ステージ選択 | 生成した選択曲 |
| characterSelect | キャラクター選択 | 生成した選択曲 |
| settings | 設定画面 | タイトルの曲がそのまま続く |
| stage1 | ステージ1 | 生成した曲 |
| stage2 | ステージ2 | 生成した曲 |
| stage3 | ステージ3 | 生成した曲 |
| stage4 | ステージ4 | 生成した曲 |
| stage5 | ステージ5 | 生成した曲 |
| boss | 中ボス・ボス戦 | 生成した曲 |
| result | リザルト | 生成した曲 |

BGM はすべてループ再生。エンディングはタイトルの曲を使う。

## 効果音(`sfx`)
| 名前 | 鳴るとき |
|---|---|
| click | ボタン(全画面で共通) |
| buy | SHOP で購入 |
| beamDragon / beamTiger | 男性 / 女性の攻撃 |
| hit / kill | 敵に命中 / 敵を倒す |
| hurt | ダメージ |
| jump / land / fall | ジャンプ / 着地 / 落下 |
| coin / crystal / heart | 取得 |
| chest | 宝箱 |
| gaugeFull | 必殺ゲージ満タン |
| special / superSpecial | 必殺技 / 超必殺技 |
| transform | 変身 |
| bossIntro / bossEnrage / explosion | ボス登場 / 怒り / 爆発 |
| bossWarn | ボスが攻撃の構えに入るとき |
| heartbeat | 残りハートわずか |
| clear | ステージクリア(result の曲と同時に鳴る) |
| gameOver | ゲームオーバー |

## ファイルを選ぶときの注意
- mp3 はループのつなぎ目に短い無音が入ることがある。気になるときは m4a か wav を試す。ogg は古い iPhone で鳴らない
- 全ファイルを起動時に読み込む。曲が大きいと起動が遅くなる(目安: 合計 10MB 以内)
- 利用規約を確認する([audio-sources.md](tech/audio-sources.md))。素材の再配布を禁じるサイトの曲は、公開リポジトリにコミットすると再配布になる可能性がある
