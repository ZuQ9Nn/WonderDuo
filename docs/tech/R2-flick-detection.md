# R2 フリック・スワイプでジャンプする判定

> 作成: 2026-12-03 / 関連: GDD 3章、GAME_FEEL 2.4節、DETAILED_DESIGN 2.3節、[R4-R5](R4-R5-pointers-and-cliffs.md)

## 1. 知りたかったこと
マウスの左ドラッグ(= 移動)と、上へのフリック(= ジャンプ)を、同じ操作の中でどう区別するか。スマホの右半分のスワイプも同じ判定にしたい。

## 2. 調べたもの
- [animato-physics の gesture.rs](https://docs.rs/animato-physics/0.5.0/src/animato_physics/gesture.rs.html): スワイプの最小距離 40、タップは 8 以内・0.25秒以内。**速さ = 距離 ÷ 時間**で測り、タップ・長押しを先に判定してからスワイプを見る
- [TinyGesture](https://npmjs.com/package/tinygesture): 離したときの速さの最小値で判定し、距離が十分なら速さの条件を免除する
- [Microchip のタッチ資料](https://developerhelp.microchip.com/xwiki/bin/view/applications/touch/libraries/ptc/parameter-reference/gesture): スワイプには時間の上限と、軸ごとの距離のしきい値がある
- Phaser の `Pointer`(型定義 86060行 `downTime` ほか)は時刻を持つが、**自分で点を記録した方が、判定を Phaser 無しでテストできる**

## 3. 分かったこと
定石は「最小距離」「最大時間」「速さ」の3つ。値は端末と操作で変わり、決め打ちの出典は無いので、**GAME_FEEL の値を初期値にして試遊で調整する**。

## 4. WonderDuo でどうするか
- `core/input/flick.ts` の純粋な関数 `judgeFlick(points)`。押してから離すまでの点 `{x, y, t(ms)}` を渡す
- 条件(全部満たしたら `jump`): ①時間 ≤ 0.2秒(0より大きい)②上への移動 ≥ 30 px ③速さ ≥ 0.5 px/ms ④真上から ±45° 以内(`|dx| ≤ dy`)
- 座標は画面の座標(360×640)。端末の CSS px とは数%違うが、しきい値の調整で吸収する
- マウスは**押している間はスティックとして動かし、離したときに判定**する。ジャンプの方向は、**押した瞬間の移動方向**(フリックで上へ動いた分は含めない)。止まっていればその場で跳ぶ
- スマホは**右半分**から始めた指だけを判定する(左半分はスティック)。HUD の帯と右下の顔アイコンの範囲から始めた入力は対象外
- 時間は `performance.now()` で測る

## 5. 確かめ方
- 単体: 境界の値(30 px・0.2秒・0.5 px/ms・±45°)の内側と外側
- 試遊: マウスのイベントを間隔を空けて送り、速く上へ動かして離すとジャンプ、ゆっくりだと移動だけになる
