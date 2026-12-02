# DETAILED_DESIGN — 詳細設計

> 版: 0.1(2026-12-02)
> 位置づけ: [ARCHITECTURE.md](ARCHITECTURE.md) の各部分の、型・状態遷移・計算方法・データの形。実装はこれに沿って行い、変えたらここも直す。
> 数値はここに書かず、[GAME_FEEL.md](GAME_FEEL.md) と `src/data/balance.ts` を見る。
> コードの例は形を示すためのもので、名前は実装で変わってよい。

---

## 1. 共通の型(`src/core/types.ts`)

```ts
export type Vec2 = { x: number; y: number };
export type CharacterId = 'dragon' | 'tiger';           // male / female
export type StageId = 1 | 2 | 3 | 4 | 5;
export type Rank = 'S' | 'A' | 'B';
export type Dir8 = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;       // 0 = up, clockwise
export type WeaponTier = 1 | 2 | 3;
```

- 座標は**ワールドの px**(360×640 を基準)。上が y の小さい方
- 時間は**秒**。`update(dt)` の `dt` も秒

---

## 2. 入力

### 2.1 PlayerIntent

```ts
export type PlayerIntent = {
  move: Dir8 | null;        // null = not moving
  jumpPressed: boolean;     // true only on the frame it was triggered
  specialPressed: boolean;  // true only on the frame it was triggered
};
```

各入力元が毎フレーム `Partial<PlayerIntent>` を返し、合成する。
- `move`: キーボード > スティック・ドラッグ の順で、先に値があるものを使う
- `jumpPressed` / `specialPressed`: どれか1つが true なら true

### 2.2 スティック(`core/input/stick.ts`)

```
入力: 中心の位置, 今の指の位置, 遊び(px)
出力: Dir8 | null
```
1. 中心からの距離が遊び以下なら `null`
2. 角度を 45° ごとの8方向に丸める(真上が 0)

スティックの表示(つまみ)は最大の傾きで止めるが、方向の計算は距離に関係しない。

### 2.3 フリック判定(`core/input/flick.ts`)

指(マウス)を押してから離すまでの点を記録し、離したときに判定する。

```
入力: 点の列 [{ x, y, t }](画面の CSS px と ミリ秒)
出力: 'jump' | 'none'
```
次の4つを全部満たせば `jump`(数値は GAME_FEEL 2.4節):
1. 最初の点から最後の点までの時間 ≤ 0.2秒
2. 上への移動量(最初の y − 最後の y) ≥ 30 px
3. 速さ(移動量 ÷ 時間) ≥ 0.5 px/ms
4. 移動の向きが真上から ±45° 以内

PC のマウス: 押している間はドラッグ移動として動かす。離したときに `jump` と判定されたら、その押下での移動は無かったことにはせず(すでに動いた分はそのまま)、ジャンプを出す。
**実装前に R2 の技術メモを書く**(ARCHITECTURE 9章)。

### 2.4 スマホの画面の割り当て

| 場所 | 役割 |
|---|---|
| 左半分 | 触れた位置を中心にスティック |
| 右半分 | 上スワイプでジャンプ(2.3節と同じ判定) |
| 右下の顔アイコン(半径 28 px) | タップで必殺技。ここで始まった指はスワイプとして扱わない |
| 上端の HUD の帯(高さ 40 px) | ポーズボタンだけが反応する。スティックは始まらない |

指ごとに役割を覚え、離した指の役割だけを終わらせる。

---

## 3. プレイの状態(`core/run-state.ts`)

```ts
export type RunState = {
  character: CharacterId;
  stage: StageId;
  hearts: number;             // in half-hearts: 10 = 5 hearts
  maxHearts: number;          // 10, or 12 after armor
  armorBought: boolean;
  coins: number;
  weaponTier: WeaponTier;
  specialGauge: number;       // 0..100
  crystals: number;           // 0..3
  transformLeft: number;      // seconds, 0 = human form
  invincibleLeft: number;
  stats: {
    kills: number; enemiesTotal: number;
    coinsPicked: number; coinsTotal: number;
  };
};
```

- ハートは**半分を1**として整数で持つ(小数の誤差を避ける)
- `enemiesTotal` と `coinsTotal` は評価の分母。ステージのデータから最初に数える(落とすコインは敵の表で決まっているので数えられる。宝箱のコインも足す)
- 状態を変えるのは core の関数だけ。変えたらイベントを出す

---

## 4. プレイヤーの状態遷移

```
          ┌──────────── ジャンプ入力 ───────────┐
          ▼                                      │
 ┌─────────┐  着地  ┌──────────┐                 │
 │ 空中     │──────▶│ 地上      │─────────────────┘
 └─────────┘        └──────────┘
                     │ 谷の上で猶予を過ぎる
                     ▼
                ┌──────────┐ 0.5秒 ┌───────────┐
                │ 落下中    │──────▶│ 足場に戻る │──▶ 地上(無敵)
                └──────────┘       └───────────┘

 どの状態でも並行して:
  ・押し戻し中(0.18秒) … 移動入力を無視
  ・無敵(残り時間)
  ・変身(残り時間)
  ・技を出している(約1秒) … 無敵。必殺技ゲージは増えない
```

### 4.1 ジャンプ(`core/jump.ts`)

- 高さ: `z = 4 × H × p × (1 − p)`(H = 見た目の高さ、p = 経過 ÷ 滞空)。放物線
- 水平の速度は、跳んだ瞬間の移動方向 × 移動の速さで固定する
- 先行入力: 地上に着く前 0.1秒以内のジャンプ入力を覚えておき、着地の瞬間に使う
- 足場の端の猶予: 谷の上に出てから 0.08秒以内なら、地上として扱う(跳べる・落ちない)
- 空中では谷の判定をしない。**敵・敵の弾には当たる**

### 4.2 落下

- 最後に「足場の上で、谷の端から1マス以上離れて立っていた位置」を、戻る場所として覚える(谷の縁に戻されてすぐ落ちるのを防ぐ)
- 落下が終わったら、ハートを1(半分)減らして戻る場所へ移し、無敵にする

### 4.3 被弾

```
damage(state, amount):
  if 無敵 or 技を出している: 何もしない
  hearts -= amount
  hearts <= 0 → 'game-over'
  そうでなければ 無敵 + 押し戻し
```

---

## 5. 攻撃

### 5.1 光線の発射

- 発射のタイマーは自動で回り続ける(0.25秒ごと)。**ジャンプ中も撃つ**
- 向き: 移動中はその方向、止まっていれば最後の向き
- 段階ごとの撃ち方は `weapon.ts` の表(1本 / ±15° の3本 / 太い貫通弾)

### 5.2 自動照準

```
発射の瞬間:
  候補 = 射程内 かつ 向きから ±22.5° 以内 の敵
  目標 = 候補のうち一番近いもの(無ければ null)
毎フレーム:
  目標が生きていれば、弾の向きを目標へ 最大 (曲がる速さ × dt) だけ回す
```

### 5.3 必殺技

```ts
type SpecialDef = {
  id: string;
  owner: CharacterId;
  tier: WeaponTier | 'super';
  duration: number;           // seconds, player is invincible
  // effect is implemented in game/ as a function keyed by id
};
```
- 顔アイコンが押されたら: 必殺技ゲージが 100 なら、変身中は超必殺技、そうでなければ今の段階の必殺技を出し、ゲージを 0 にする
- 技の効果(当たり判定の形・回数)は `specials.ts` の表に、描画は `game/` に置く

---

## 6. 敵

### 6.1 敵の数値の表(`data/enemies.ts`)

```ts
type EnemyDef = {
  id: 'slime' | 'goblin' | 'kobold' | 'bee' | 'wolf' | 'spiderling' | 'spider' | 'witch';
  hp: number;
  speed: number;
  contactDamage: number;     // in half-hearts
  coin: number;
  flying: boolean;           // ignores pits
  knockback: boolean;        // bosses: false
  ai: AiId;
};
```

### 6.2 振る舞い(`core/ai/`)

すべての敵は**次の形の関数**で振る舞いを決める。Phaser の物体は触らない。

```ts
type AiInput = { self: Vec2; target: Vec2; dt: number; rng: () => number; hpRatio: number };
type AiOutput = {
  velocity: Vec2;                       // desired velocity this frame
  fire?: BulletSpawn[];                 // bullets to spawn
  summon?: { id: EnemyDef['id']; count: number };
  telegraph?: boolean;                  // show red blink
  invulnerable?: boolean;               // boss entrance
};
type Ai = { update(input: AiInput): AiOutput };
```

予兆のある攻撃は、すべて次の状態遷移で作る(参考: The Warden's Dungeon)。

```
 移動 ──(条件)──▶ 予兆(赤く点滅)──(時間)──▶ 攻撃 ──(時間)──▶ 硬直 ──(時間)──▶ 移動
                       └ 予兆の終わりに、攻撃の向き・着地点を決める
```

### 6.3 ボスの段階

```
 登場(2秒・無敵) ─▶ 第1段階 ─(HP ≤ 50%)─▶ 強化の演出 ─▶ 第2段階 ─(HP 0)─▶ 撃破の演出
```
- 攻撃の選び方: 決まった順番で繰り返す(乱数は使わない)。覚えて上達できるようにする
  - 巨大蜘蛛: 糸吐き → 跳びかかり → 糸吐き → 子蜘蛛 → …
  - 森の魔女: 瞬間移動 → 魔法弾の輪 → 瞬間移動 → 狙い撃ち → 瞬間移動 → 茨 → …
- 呼び出すザコは、一度に画面にいる数の上限を決める(子蜘蛛 6体)

---

## 7. ステージのデータ(`data/stages/stage1.ts`)

### 7.1 マップの文字

1行 = 横30マス。上の行がステージの奥(ゴール側)。

| 文字 | 意味 |
|---|---|
| `.` | 床 |
| `~` | 谷(空白だと見えないので `~` を使う) |
| `#` | 壁(木・岩。通れない) |
| `T` | 木(壁と同じ。見た目だけ違う) |
| `P` | スタート位置 |
| `C` | 宝箱(コインか回復) |
| `W` | 宝箱(武器の強化) |
| `M` | 中ボスの戦闘区画の中心 |
| `S` | SHOP の足場 |
| `B` | ボスの戦闘区画の中心 |
| `a`〜`z` | 敵の出現位置(文字と敵の対応は、マップと同じファイルの表で決める) |

```ts
export const stage1 = {
  legend: { s: 'slime', g: 'goblin', k: 'kobold', b: 'bee', w: 'wolf' },
  chestContents: { C: ['coin30', 'heart2'] },   // in order of appearance
  map: [
    '##############################',
    '#.............B..............#',
    // ...
    '#..............P.............#',
  ],
};
```

### 7.2 解析(`core/stage-parser.ts`)

文字の配列を読み、次を返す。テストで「行の長さが揃っていない」「P が1つでない」などを検出する。

```ts
type ParsedStage = {
  width: number; height: number;              // in tiles
  cells: Uint8Array;                          // floor / pit / wall
  playerStart: Vec2;
  spawns: { id: EnemyDef['id']; at: Vec2 }[];
  chests: { at: Vec2; content: ChestContent }[];
  midBossArena: Rect; shop: Vec2; bossArena: Rect;
};
```

### 7.3 敵の出現

- 敵は、出現位置が**画面の上端から 64 px 上**に入ったときに出す
- 画面の下へ 1画面以上離れた敵は消す(倒した数には入れない。評価の分母からは引かない)

### 7.4 中ボス・ボスの区画

- プレイヤーが区画の下の端を越えたら: カメラを区画に固定 → 区画の上下を壁で閉じる → 登場
- 倒したら: 区画の上側の壁を消し、カメラの追従を戻す

---

## 8. カメラ(`core/camera-limit.ts`)

```
目標の y = プレイヤーの y − 画面の高さ × 0.6
一番上まで進んだ位置 top = min(top, 目標の y)
カメラの y = clamp(目標の y, 上の端, top + 画面の高さ)     // 下へ戻れるのは1画面分
```
- 横は、マップの幅(480 px)の中でプレイヤーを中央に追う
- 戦闘区画の中では、区画に固定する

---

## 9. アイテムと経済

### 9.1 落とし物(`core/drops.ts`)

```
敵を倒したとき:
  コイン: 必ず(敵の表の枚数)
  ハート半分: 5%
  獣魂の結晶: 3%
```
乱数は引数で受け取る(テストで結果を固定するため)。

### 9.2 宝箱

- 触れたら開く。中身は `ChestContent`: `'weapon' | 'coin30' | 'heart2' | …`。どの宝箱にも獣魂の結晶が1個入る
- 開いた宝箱は、空の宝箱の絵のまま残る

### 9.3 SHOP(`core/shop.ts`)

```ts
type ShopItem = 'weapon' | 'armor' | 'heal';
canBuy(state, item): { ok: true } | { ok: false; reason: 'coins' | 'max-tier' | 'already' | 'full-hp' }
buy(state, item): RunState
```
- 買えない商品はグレーアウトし、理由を出す(コイン不足・最大段階・購入済み・ハート満タン)

---

## 10. 変身(`core/gauges.ts`)

```
結晶を拾う:
  crystals = min(3, crystals + 1)
  人の姿 かつ crystals == 3 → 変身を始める(crystals = 0、時間を 0.6秒止める、transformLeft = 20)
  変身中 → 数えるだけ(次の変身に使う)
変身の時間が切れる:
  crystals が 3 → crystals = 0、transformLeft += 20(人の姿に戻らない。時間は止めない)
  それ以外 → 人の姿に戻る
```

---

## 11. 時間(`core/time-scale.ts`)

時間を遅くする要求を重ねて持ち、**一番遅いもの**を使う。

```ts
type TimeRequest = { id: string; scale: number; left: number }; // scale 0 = freeze
```
- ヒットストップ(0.05秒、scale 0)、ボス撃破のスロー(0.6秒、scale 0.3)、変身の演出(0.6秒、scale 0)
- 要求の残り時間は**実時間**で減らす(止まっている間も減る)
- ポーズ・SHOP・モーダルは、これとは別に Scene を `pause` して止める
- `game/TimeController.ts` が結果を、Game Scene の時計・Tween・Arcade・アニメーションの速さに反映する(Arcade の `timeScale` は**大きいほど遅い**ので逆数を入れる)

---

## 12. 評価(`core/rating.ts`)

```
条件1: hearts >= 6(ハート3個)
条件2: kills / enemiesTotal >= 0.7
条件3: coinsPicked / coinsTotal >= 0.7
達成数 3 → S, 2 → A, それ以外 → B
ヒント: 達成していない条件ごとに、i18n のヒントの文字列を返す
```
最高評価は、今回の評価が良いときだけ上書きする(S > A > B)。

---

## 13. 保存(`core/save.ts`)

```ts
type SaveData = {
  version: 1;
  unlockedStage: StageId;                         // highest selectable stage
  bestRank: Partial<Record<StageId, Rank>>;
  settings: { bgm: boolean; sfx: boolean; lang: 'ja' | 'en' };
};
```
- localStorage のキー: `wonderduo.save`
- 読み込んだ値は検証する。壊れていたり形が違ったりしたら、初期値を使う(ゲームが起動しなくなるのを防ぐ)
- `version` が変わったら、古い形を新しい形に変換する関数を足す
- 言語の初期値: ブラウザの言語が `ja` で始まれば日本語、それ以外は英語

---

## 14. 画面の配置(360×640)

| 部品 | 位置・大きさ |
|---|---|
| HUD の帯 | 上端、高さ 40 |
| ハート | 左上 (8, 8) から、1個 14 px 間隔 |
| 必殺技ゲージ | (8, 26) 幅 100 × 高さ 6 |
| 変身ゲージ(結晶3個) | (116, 22) 結晶 1個 12 px |
| コイン | 右上、ポーズボタンの左 |
| ポーズボタン | 右上 (320, 4) 36×36 |
| 顔アイコン | 右下、中心 (316, 588) 半径 28 |
| スティック | 左半分で触れた位置に出す(最大 40 px) |

---

## 15. 言語(`data/i18n.ts`)

```ts
export const TEXT = {
  ja: { title_tap: '画面をタップしてスタート', /* ... */ },
  en: { title_tap: 'Tap to start', /* ... */ },
} as const satisfies Record<'ja' | 'en', Record<string, string>>;
```
- 画面に出す文字は、すべてこの表から取る(コードに直接書かない)
- 日本語と英語でキーが揃っていることをテストで確かめる
