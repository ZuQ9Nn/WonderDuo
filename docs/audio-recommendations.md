# BGM・効果音のおすすめ(2026-12-09 調査)

**迷ったら:BGM は[魔王魂](https://maou.audio/)、効果音は[効果音ラボ](https://soundeffect-lab.info/)の「第一候補」をそのまま使う。**

- BGM を1サイト(1人の作曲者)にそろえると、曲ごとの音質や作風のばらつきが小さい。
- 効果音も魔王魂だけでそろえたかったが、ジャンプ・着地・コインなどにぴったりの音が見つからなかった。効果音ラボならほぼ全部そろう。
- 候補は**曲名・タグ・説明文から選んだもので、試聴はしていない**。必ず聴いて決めること。
- 差し替え方は [AUDIO.md](AUDIO.md)。入れていない ID は今の生成音がそのまま鳴るので、気に入ったものから1つずつでよい。

## 利用条件(各サイトの規約ページを確認)

| | [魔王魂](https://maou.audio/rule/) | [効果音ラボ](https://soundeffect-lab.info/agreement/) |
|---|---|---|
| 商用利用 | 無料で可 | 無料で可 |
| クレジット | 不要(書くなら「音楽:魔王魂」) | 不要 |
| 加工 | 可(AI によるアレンジは不可) | 可(加工品の再配布は不可) |
| 再配布 | 素材としての再配布・販売は不可 | 不可 |
| その他 | ダウンロードは1日5件(ログインで10件)。効果音も数える | ファイルへの直リンク不可 |

**公開リポジトリに注意**:どちらの規約にも GitHub の記載はないが、音源ファイルを公開リポジトリにコミットすると「再配布」とみなされる可能性がある。
ゲームに組み込んで公開するのは問題ない。リポジトリが公開なら `public/audio/` の素材は Git に入れず、手元からビルドして公開するのが安全。
規約は変わることがあるので、ダウンロード時にもう一度確認する。

## BGM(魔王魂)

| ID | 場面 | 第一候補 | 長さ | サイトのタグ | 別案 |
|---|---|---|---|---|---|
| title | タイトル | [新世界へ](https://maou.audio/bgm_fantasy06/) | 1:40 | オープニング/壮大 | [駆け抜ける戦場の嵐](https://maou.audio/bgm_fantasy15/) |
| stageSelect | ステージ選択 | [やすらぎの丘](https://maou.audio/bgm_fantasy14/) | 1:44 | 村/街 | [Peaceful Place](https://maou.audio/bgm_fantasy05/) |
| characterSelect | キャラ選択 | [ひとときの休息](https://maou.audio/bgm_fantasy10/) | 1:18 | 村/街 | [戦術的構想](https://maou.audio/bgm_fantasy12/)(勇ましめ) |
| settings | 設定 | 空欄(タイトル曲が継続) | - | - | - |
| stage1 | 森の奥 | [Vast world](https://maou.audio/bgm_fantasy01/) | 2:15 | フィールド/冒険/壮大 | [幻想花](https://maou.audio/bgm_cyber31/)(森/神秘的) |
| stage2 | 荒廃した村・遺跡 | [Start of Twilight](https://maou.audio/bgm_cyber42/) | 2:17 | ダンジョン/探索/遺跡 | [深層で見た太陽](https://maou.audio/bgm_fantasy07/) |
| stage3 | 中世の廃墟の町 | [闇に眠る場所](https://maou.audio/bgm_fantasy09/) | 1:52 | ホラー/不気味 | [ミステリアス・ドール](https://maou.audio/bgm_acoustic24/)(ゴシック) |
| stage4 | 現代の廃都市 | [Hot road](https://maou.audio/bgm_neorock56/) | 1:58 | 現代/立ち向かう | [厳戒態勢](https://maou.audio/bgm_neorock83/)(メタル) |
| stage5 | サイバー都市 | [Crossing](https://maou.audio/bgm_cyber43/) | 1:47 | 未来/ギター | [Consciousness is high type](https://maou.audio/bgm_cyber36/) |
| boss | 中ボス・ボス | [魔法大戦](https://maou.audio/bgm_orchestra12/) | 2:49 | フルオーケストラ/戦闘曲 | [bravery heart](https://maou.audio/bgm_fantasy11/) |
| result | リザルト | [チュートリアル](https://maou.audio/bgm_cyber44/) | 0:53 | リザルト | [オレンジ・ドリーム](https://maou.audio/bgm_cyber13/) |
| (枠なし) | エンディング | [時の道を越えて](https://maou.audio/bgm_piano39/) | 2:36 | 神秘的 | [安らぎの思い](https://maou.audio/bgm_piano40/)(切ない) |

- エンディングは今タイトル曲を流しているだけで、専用の枠がない。専用曲を使うなら枠の追加(小さな改修)が必要。
- 1日5件の制限があるので、第一候補だけでも2〜3日(ログインすれば2日)かかる。

## 効果音

| ID | 場面 | 第一候補(効果音ラボ) | 別案(魔王魂) |
|---|---|---|---|
| click | ボタン | [決定ボタンを押す1](https://soundeffect-lab.info/sound/button/) `decision1` | [システム49](https://maou.audio/se_system49/) |
| buy | 買い物 | [金額表示](https://soundeffect-lab.info/sound/anime/) `amount-display1` | [ワンポイント15](https://maou.audio/se_onepoint15/) |
| beamTiger | 女主人公の攻撃 | [剣で斬る2](https://soundeffect-lab.info/sound/battle/) `sword-slash2` | [戦闘17](https://maou.audio/se_battle17/) |
| beamDragon | 男主人公の攻撃 | [刀で斬る4](https://soundeffect-lab.info/sound/battle/) `katana-slash4` | [戦闘14](https://maou.audio/se_battle14/) |
| hit | 敵に命中 | [打撃2](https://soundeffect-lab.info/sound/battle/) `blow2` | [戦闘09](https://maou.audio/se_battle09/) |
| kill | 敵を撃破 | [K.O.](https://soundeffect-lab.info/sound/battle/) `ko1` | [レトロ12](https://maou.audio/se_8bit12/) |
| hurt | 被弾 | [打撃3](https://soundeffect-lab.info/sound/battle/) `blow3` | [レトロ22](https://maou.audio/se_8bit22/) |
| jump | ジャンプ | [ジャンプ(身軽なキャラ)](https://soundeffect-lab.info/sound/anime/) `jump-anime1` | [レトロ16](https://maou.audio/se_8bit16/) |
| land | 着地 | [ジャンプの着地](https://soundeffect-lab.info/sound/battle/) `landing1` | - |
| fall | 穴に落ちる | **良い候補なし**(今の生成音を推奨) | [落ちる01](https://maou.audio/se_sound_fall01/) |
| coin | コイン | [アイテムを入手1](https://soundeffect-lab.info/sound/anime/) `item-get1` | [レトロ25](https://maou.audio/se_8bit25/) |
| crystal | クリスタル | [キラッ2](https://soundeffect-lab.info/sound/anime/) `kira2` | [マジカル25](https://maou.audio/se_magical25/) |
| heart | ハート回復 | [回復魔法1](https://soundeffect-lab.info/sound/battle/) `magic-cure1` | [ワンポイント20](https://maou.audio/se_onepoint20/) |
| chest | 宝箱 | [宝箱を開ける](https://soundeffect-lab.info/sound/anime/) `treasure-chest1` | [物音06](https://maou.audio/se_sound06/) |
| gaugeFull | ゲージ満タン | [ゲージ回復2](https://soundeffect-lab.info/sound/button/) `gauge-recovery2` | [ジングル06](https://maou.audio/se_jingle06/) |
| special | 必殺技 | [超必殺技発動](https://soundeffect-lab.info/sound/battle/) `super-arts-motion1` | [マジカル10](https://maou.audio/se_magical10/) |
| superSpecial | 超必殺技 | [必殺技ヒット](https://soundeffect-lab.info/sound/battle/) `super-arts-hit1` | [雷01](https://maou.audio/se_magic_thunder01/) |
| transform | 変身 | [人がモンスターに変化](https://soundeffect-lab.info/sound/battle/) `transform-monster1` | [マジカル16](https://maou.audio/se_magical16/) |
| bossIntro | ボス登場・変身の咆哮 | [ドラゴンの鳴き声1](https://soundeffect-lab.info/sound/battle/) `dragon-cry1` | [モンスター01](https://maou.audio/se_voice_monster01/) |
| bossEnrage | ボス激怒 | [ゴブリンの鳴き声2](https://soundeffect-lab.info/sound/battle/) `goblin-cry2` | [虎01](https://maou.audio/se_voice_tiger01/) |
| bossWarn | 攻撃予告・ゾンビ復活 | [警告音1](https://soundeffect-lab.info/sound/button/) `warning1` | [レトロ10](https://maou.audio/se_8bit10/) |
| explosion | 爆発 | [爆発1](https://soundeffect-lab.info/sound/anime/) `bomb1` | [爆発05](https://maou.audio/se_battle_explosion05/) |
| heartbeat | 瀕死の鼓動 | [心臓の鼓動2](https://soundeffect-lab.info/sound/anime/) `heart2` | [鼓動01](https://maou.audio/se_sound_heartbeat01/) |
| clear | ステージクリア | [ラッパのファンファーレ](https://soundeffect-lab.info/sound/anime/) `trumpet1` | [ジングル01](https://maou.audio/se_jingle01/) |
| gameOver | ゲームオーバー | [呪いの旋律](https://soundeffect-lab.info/sound/anime/) `curse-melody1` | [ジングル12](https://maou.audio/se_jingle12/) |

- 効果音ラボは1ページに多数の音が並ぶ。リンク先で名前(または `ファイル名.mp3`)を探す。
- 攻撃音(beamTiger / beamDragon)と hit は連続で鳴るので、短くて耳に残りすぎないものを選ぶ。長ければ頭だけ切り出す。
- キャラのボイス(掛け声)も効果音ラボの「声素材」にあるが、今のゲームに声の仕様はないので候補に入れていない。

## 入れるときの注意

- 起動時に全部読み込むので、合計 10MB 以内が目安。BGM 11曲をそのまま入れると超える見込みなので、ffmpeg で再圧縮する(例:モノラル 64〜96kbps)。
- mp3 はループの継ぎ目に短い無音が入ることがある(魔王魂の説明にもある)。気になる曲は m4a にするか、無音を切る。ogg は古い iPhone で鳴らない。

ダウンロードして `~/Downloads` などに置いてもらえれば、切り出し・再圧縮・`audio.json` への登録はこちらで行える。
