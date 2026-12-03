# R3: 生成した音を Phaser 4 で鳴らす

> 調査日: 2026-12-03。対象: Phaser 4.2.1(`node_modules/phaser/src/sound/webaudio/`)。段階7の前提メモ(ARCHITECTURE 11 の R3)。

## 結論
- 効果音も BGM も、起動時にコードで `Float32Array` を作り、`AudioBuffer` にして `game.cache.audio.add(key, buffer)` に入れる。あとは普通の音と同じ `sound.add(key)` / `sound.play(key, config)` で鳴らせる。
- 根拠: `WebAudioSound` のコンストラクタは `manager.game.cache.audio.get(key)` の値をそのまま `audioBuffer` として使い、`createBufferSource()` で `source.buffer = this.audioBuffer` にする(WebAudioSound.js:54, 418-423)。ファイルから読み込む必要は無い。
- `context` は `game.sound.context`(WebAudioSoundManager)。`AudioContext.createBuffer(1, length, sampleRate)` で `AudioBuffer` を作り、`copyToChannel` で波形を入れる。
- スマホの自動再生制限は Phaser が処理する。`context.state === 'suspended'` のとき `touchstart / touchend / mousedown / mouseup / keydown` の最初の1回で `context.resume()` する(WebAudioSoundManager.js:89-130, 348-)。**こちらで「最初のタップ」の処理は要らない**。タイトルの「画面をタップしてスタート」が、そのまま解除の操作になる。
- `config.detune`(セント)で音の高さをずらせる。光線の音を ±5% ずらす用途に使う(`±86 cent`)。`config.rate` でも可。
- フォールバック: `game.sound` が WebAudio でない(`NoAudioSoundManager` / HTML5 Audio)ときは、音を鳴らさずに進める(`instanceof Phaser.Sound.WebAudioSoundManager` で判定)。

## 設計
- `core/audio/`(Phaser 非依存・単体テストできる): `synth.ts`(波形・包絡線・音程の変化)、`sfx.ts`(効果音の式)、`bgm.ts`(音符の文字列 → ループする波形)。
- `game/AudioPlayer.ts`: 生成した `AudioBuffer` をキャッシュに登録し、再生・停止・BGM/効果音の ON/OFF を受け持つ。レジストリのキー `audio` に1つだけ置く。
- ループ曲: 全体を1つの `Float32Array` に書き、音の余韻は先頭へ巻き戻して(`index % length`)足す。つなぎ目でプチ音が出ない。`loop: true` で鳴らす。
- サンプルレート 22050 Hz・モノラル(音がチープでよく、メモリと生成時間を抑える)。BGM は初めて鳴らすときに生成して覚えておく(起動を遅くしない)。効果音は小さいので起動時に全部作る。
- 設定: `settings.bgm` / `settings.sfx`。OFF の効果音は鳴らさない。BGM は OFF の間は止め、ON に戻したとき、いま鳴らしたい曲を始める。
- 光線(秒4発)は音量を小さくし、同じ効果音は最短間隔を置く(重なって割れるのを防ぐ)。

## 未確認(実機で確認する)
- iOS Safari で、最初のタップのあとに確実に鳴るか(Phaser の解除処理に任せている)。
- 22050 Hz の音がスマホのスピーカーで耳に痛くないか。
