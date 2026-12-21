# IRON TIDE — Fleet Deckbuilder / 艦隊デッキバトル

**Build your fleet. Ride the iron tide. Sink the Sovereign.**
**艦隊を築け。鉄の潮に乗れ。潮の君主を沈めよ。**

A roguelike deckbuilding card battler that runs entirely in your browser.
No downloads, no accounts — open `index.html` and set sail.
ブラウザだけで遊べるローグライク・デッキ構築カードバトル。
ダウンロードもアカウントも不要。`index.html` を開いて出航しよう。

- Play: https://mimi-muse-kun.github.io/iron-tide/
- itch.io: https://mimi261220.itch.io/iron-tide
- More games: https://mimi-muse-kun.github.io/links/

## How to play / 遊び方

**EN**

1. Choose a flagship and sail through **3 acts** of branching sector maps
   (battles, elites, events, shops, repair docks, and a boss at the end of each act).
2. In battle you gain Energy and draw cards each turn. Click a card to play it;
   attack cards then need a target enemy. Enemy **intent icons** show exactly
   what they will do next — plan your Shield around them.
3. Status effects: **Burn** (damage each turn), **Weak** (−25% damage dealt),
   **Vulnerable** (+50% damage taken), **Strength**, **Regen**, **Haste**
   (Energy next turn) and **Thorns** (reflect attacks).
4. Win battles to draft new cards, buy/remove cards in shops, heal or upgrade
   at repair docks, and collect **modules** (relics) with permanent effects.
5. Every run earns **Salvage**. Spend it in the Shipyard to unlock two extra
   flagships and permanent upgrades. The **Daily Run** uses one shared seed per day;
   custom seeds are reproducible.

**JA**

1. 旗艦を選び、分岐するセクターマップを**3幕**進む
   （戦闘・エリート・イベント・ショップ・修理ドック、各幕の最後にボス）。
2. 戦闘では毎ターンエネルギーとカードを得る。カードをクリックして使用し、
   攻撃カードは対象の敵を選ぶ。敵の**インテント表示**で次の行動が分かるので、
   シールドの配分を考えよう。
3. 状態異常：**炎上**（毎ターンダメージ）、**弱体**（与ダメージ−25%）、
   **脆弱**（被ダメージ+50%）、**筋力**、**再生**、**加速**（次ターンにエネルギー）、
   **棘**（攻撃を反射）。
4. 戦闘に勝ってカードを加え、ショップで購入・削除、修理ドックで回復・強化、
   恒久効果の**モジュール**を集めよう。
5. ランごとに**サルベージ**を獲得。造船所で追加旗艦2種と永続強化を解放できる。
   **デイリーラン**は1日1つの共通シード。カスタムシードは再現可能。

## Features / 特徴

- **84 cards** (4 rarities, every card has an upgraded version), **27 enemy types**
  including 6 elites and 3 bosses, **27 modules**, **14 events**, **32 achievements**
- **3 flagships** with different starting decks and passive abilities
  (2 unlockable through meta progression)
- Seeded runs + daily seed, branching maps, shops with card removal,
  repair/upgrade docks, meta progression, lifetime statistics
- Full **English / Japanese** UI and card text, switchable at any time
- Mid-run autosave (localStorage), save export/import, reset with confirmation
- Keyboard play (1–9 select card/target, Enter ends turn, Esc cancels, L switches language),
  optional WebAudio sound effects, mobile-friendly layout,
  `prefers-reduced-motion` support, shareable result text with seed

- **カード84種**（4レアリティ、全カードに強化版）、**敵27種**（エリート6・ボス3含む）、
  **モジュール27種**、**イベント14種**、**実績32個**
- 初期デッキと固有能力の異なる**旗艦3種**（うち2種はメタ進行で解放）
- シード付きラン＋デイリーシード、分岐マップ、カード削除のあるショップ、
  修理/強化ドック、メタ進行、累計統計
- **英日完全対応**（UI・カード文言すべて）、いつでも切替可能
- ラン途中オートセーブ（localStorage）、セーブの書き出し/読み込み、確認付きリセット
- キーボード操作（1–9選択、Enterでターン終了、Escキャンセル、Lで言語切替）、
  WebAudio効果音（任意）、モバイル対応、`prefers-reduced-motion` 配慮、
  シード入り結果シェアテキスト

## Tech / 技術構成

Pure static site — no build step, no external CDN, images or fonts.
All art is inline SVG/CSS; all sound is generated with WebAudio.
ビルド不要の静的サイト。外部CDN・画像・フォントなし。
絵はすべてインラインSVG/CSS、音はWebAudio生成。

```
index.html      page shell
css/style.css   layout, cards, map, battle scene, animations
js/data.js      cards / enemies / modules / events / achievements tables
js/logic.js     pure game engine (seeded RNG, map gen, battle, rewards, saves)
js/i18n.js      EN/JA strings + generated card descriptions
js/app.js       screens, rendering, input, sound
tests/          Node tests + auto-play balance simulation
```

The engine in `js/logic.js` has no DOM dependencies and runs under Node:

```sh
node tests/logic.test.js   # 31 tests: battle, deck ops, map seeds, saves, achievements
node tests/simulate.js 400 # greedy-bot balance simulation, win rates per flagship
```

Note: if you reload mid-battle, you return to the sector map with your fleet
as it was before that battle (the node is not consumed).
注：戦闘中に再読み込みすると、その戦闘前の状態でセクターマップに戻る（ノードは消費されない）。
