# 音素材の入手先候補(BGM / 効果音)

> 2026-12-09:曲と効果音の具体的なおすすめと、魔王魂・効果音ラボの規約確認結果は [../audio-recommendations.md](../audio-recommendations.md)。

> 候補の一覧のみ。**何も取り込んでいない**。使う場合は、規約を公式ページで再確認し、ユーザーの OK を得てから取り込む。
> 調べ方: WebSearch(2026-12-03)。一次情報(規約ページ本文)まで確認できたものは「確認」、記事だけのものは「未確認」と書く。

| 入手先 | 内容 | 商用 | クレジット | 確認 | 注意 |
|---|---|---|---|---|---|
| [魔王魂](https://maou.audio/) | BGM・SE。国産ゲーム向けの定番 | 可(私の記憶) | 不要だが推奨(私の記憶) | **未確認**(検索で規約本文に届かず) | 利用規約ページを必ず読む。参考mp3(reference/)は同梱しない |
| [DOVA-SYNDROME](https://dova-s.jp/EN/contents/license) | BGM(作曲者別) | 可 | 表記不要。作曲者が個別条件を付けることがある | 確認(ライセンスページ要約) | 音源の再配布・販売は禁止。AI学習は禁止。「音源を聴かせることが主機能の作品」は不可。曲ごとの条件を見ること。2026-09にサイト名変更予定との情報あり(未確認) |
| [Kenney](https://kenney.nl/assets/music-jingles) | 効果音・ジングル(Digital Audio、Music Jingles など) | 可(CC0) | 不要 | 確認(各パックのページに CC0 表記) | BGM向きの長い曲は少ない。SEの補強に向く |
| [Pixabay Music](https://pixabay.com/music/) | BGM・SE | 可(Pixabay Content License) | 不要 | **未確認**(規約本文は見ていない) | 独自ライセンス。素材単体での再配布は不可の可能性。公開前に規約確認 |
| [incompetech(Kevin MacLeod)](https://incompetech.com/) | BGM | 可 | CC BY なら**必須**。有料で免除 | **未確認** | 曲ごとのクレジット文言を確認する |
| [OpenGameArt](https://opengameart.org/) | BGM・SE | 作品ごと(CC0 / CC-BY / GPL など) | 作品ごと | 作品ごとに確認 | GPL は避ける。CC0 と CC-BY に絞って探す |
| [Freesound](https://freesound.org/) | SE | 作品ごと(CC0 / CC-BY / CC-BY-NC) | 作品ごと | 作品ごとに確認 | CC-BY-NC は商用不可。CC0 に絞る |
| 甘茶の音楽工房 / 他の国産サイト | BGM | 要確認 | 要確認 | **未調査** | 候補として名前だけ。必要になったら調べる |

## 使うときの手順(案)
1. 曲/音を選ぶ。2. 規約を公式ページで確認(上の「未確認」は特に)。3. ユーザーが OK。
4. `public/audio/` に置いて `audio.json` で指定し([AUDIO.md](../AUDIO.md))、ファイル名・入手元URL・ライセンス・クレジット要否を表に追記。
5. クレジットが要るなら、設定画面かタイトルにクレジット表示を追加(仕様追加になるので確認する)。

## 現状
今の BGM・SE は全てコードで生成(`src/core/audio/`)。ライセンス問題は無い。
