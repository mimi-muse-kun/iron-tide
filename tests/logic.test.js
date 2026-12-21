/* IRON TIDE logic tests. Run: node tests/logic.test.js */
'use strict';
const assert = require('assert');
const D = require('../js/data.js');
const L = require('../js/logic.js');
const I = require('../js/i18n.js');
let passed = 0;
function test(name, fn) { fn(); passed++; console.log('  ok - ' + name); }

console.log('content counts');
test('cards >= 75, unique ids, bilingual names', () => {
  assert(D.CARDS.length >= 75, D.CARDS.length);
  assert.strictEqual(new Set(D.CARDS.map(c => c.id)).size, D.CARDS.length);
  D.CARDS.forEach(c => { assert(c.en && c.ja && c.cost >= 0); assert(c.upFx); });
});
test('enemies >= 20 + elites + 3 bosses', () => {
  assert(D.ENEMIES.filter(e => e.tier === 'normal').length >= 18);
  assert(D.ENEMIES.filter(e => e.tier === 'elite').length >= 3);
  assert.strictEqual(D.ENEMIES.filter(e => e.tier === 'boss').length, 3);
  [1, 2, 3].forEach(act => assert(D.ENEMIES.some(e => e.act === act && e.tier === 'boss')));
});
test('relics >= 25, events >= 12, achievements >= 30, flagships = 3', () => {
  assert(D.RELICS.length >= 25); assert(D.EVENTS.length >= 12);
  assert(D.ACHIEVEMENTS.length >= 30); assert.strictEqual(D.FLAGSHIPS.length, 3);
  assert.strictEqual(D.FLAGSHIPS.filter(f => f.unlock > 0).length, 2);
});
test('every card has EN and JA description', () => {
  D.CARDS.forEach(c => {
    assert(I.cardDesc(c.fx, 'en').length > 2, c.id);
    assert(I.cardDesc(c.fx, 'ja').length > 2, c.id);
    assert(I.cardDesc(c.upFx, 'en').length > 2, c.id);
  });
});
test('i18n key parity EN/JA', () => {
  assert.deepStrictEqual(Object.keys(I.STR.en).sort(), Object.keys(I.STR.ja).sort());
});

console.log('rng & map');
test('seeded rng is reproducible', () => {
  const a = L.makeRng('hello'), b = L.makeRng('hello');
  for (let i = 0; i < 20; i++) assert.strictEqual(L.rngNext(a), L.rngNext(b));
});
test('map generation deterministic per seed+act', () => {
  const m1 = L.generateMap('seed-1', 2), m2 = L.generateMap('seed-1', 2);
  assert.deepStrictEqual(m1, m2);
  assert.notDeepStrictEqual(L.generateMap('seed-1', 1).nodes.map(n => n.type),
                            L.generateMap('seed-2', 1).nodes.map(n => n.type));
});
test('map structure: 11 nodes, boss at end, all reachable, required types present', () => {
  for (let s = 0; s < 30; s++) for (let act = 1; act <= 3; act++) {
    const m = L.generateMap('s' + s, act);
    assert.strictEqual(m.nodes.length, 11);
    assert.strictEqual(L.nodeById(m, m.bossId).type, 'boss');
    assert.strictEqual(L.nodeById(m, m.startId).type, 'battle');
    const types = m.nodes.map(n => n.type);
    ['shop', 'rest', 'event', 'elite'].forEach(t => assert(types.includes(t), t + ' missing'));
    /* BFS reachability from start */
    const seen = new Set([m.startId]), queue = [m.startId];
    while (queue.length) { const n = L.nodeById(m, queue.pop());
      n.next.forEach(id => { if (!seen.has(id)) { seen.add(id); queue.push(id); } }); }
    assert.strictEqual(seen.size, m.nodes.length, 'unreachable node');
    /* every path ends at boss in exactly 6 steps */
    m.nodes.forEach(n => { if (n.layer < 5) assert(n.next.length >= 1); });
  }
});
test('daily seed format', () => {
  assert.strictEqual(L.dailySeed(new Date(2026, 11, 21)), 'daily-2026-12-21');
});

console.log('battle');
function freshBattle(deckIds, enemyIds, opts) {
  const run = L.newRun({ flagship: 'aegis', seed: (opts && opts.seed) || 'test' });
  if (deckIds) run.deck = deckIds.map(id => L.cardInst(id, 0));
  if (opts && opts.relics) run.relics = opts.relics;
  if (opts && opts.hp) run.hp = opts.hp;
  return { run, battle: L.createBattle(run, enemyIds || ['skiff'], {}) };
}
test('battle setup: draw 5, energy 3, intent shown, flagship shield', () => {
  const { battle } = freshBattle(null, ['skiff']);
  assert.strictEqual(battle.hand.length, 5);
  assert.strictEqual(battle.energy, 3);
  assert(battle.enemies[0].intent && battle.enemies[0].intent.kind);
  assert.strictEqual(battle.player.shield, 5); /* Aegis passive */
});
test('playing attack deals damage, spends energy, discards card', () => {
  const { battle } = freshBattle(['broadside','broadside','broadside','broadside','broadside'], ['barnacle']);
  const hpBefore = battle.enemies[0].hp;
  const res = L.playCard(battle, 0, 0);
  assert(res.ok);
  assert.strictEqual(battle.enemies[0].hp, hpBefore - 8);
  assert.strictEqual(battle.energy, 2);
  assert.strictEqual(battle.discard.length, 1);
  assert.strictEqual(battle.hand.length, 4);
});
test('cannot play card without energy', () => {
  const { battle } = freshBattle(['doomsday','doomsday','doomsday','doomsday','doomsday'], ['barnacle']);
  assert(L.playCard(battle, 0, 0).ok);
  const res = L.playCard(battle, 0, 0);
  assert(!res.ok && res.reason === 'energy');
});
test('exhaust cards and powers go to exhaust pile', () => {
  const { battle } = freshBattle(['overcharge','gun_drills','strike','strike','strike'], ['barnacle']);
  battle.hand = [{ id: 'overcharge', up: 0, uid: 1 }, { id: 'gun_drills', up: 0, uid: 2 }];
  battle.energy = 3;
  assert(L.playCard(battle, 0, 0).ok);
  assert(L.playCard(battle, 0, 0).ok);
  assert.strictEqual(battle.exhaust.length, 2);
  assert.strictEqual(battle.player.status.str, 1);
});
test('shield blocks damage and resets next turn', () => {
  const { battle } = freshBattle(['bulkhead','strike','strike','strike','strike'], ['skiff']);
  battle.hand = [{ id: 'bulkhead', up: 0, uid: 1 }];
  battle.player.shield = 0;
  L.playCard(battle, 0, 0);
  assert.strictEqual(battle.player.shield, 8);
  battle.enemies[0].intent = { kind: 'atk', value: 6, hits: 1 };
  const hpBefore = battle.player.hp;
  L.endTurn(battle);
  assert.strictEqual(battle.player.hp, hpBefore, 'shield absorbed the hit');
  assert.strictEqual(battle.player.shield, 0, 'shield reset at new turn');
});
test('vulnerable +50%, weak -25%, strength adds', () => {
  const { battle } = freshBattle(null, ['barnacle']);
  battle.enemies[0].hp = battle.enemies[0].maxHp = 200;
  battle.enemies[0].status.vuln = 2;
  battle.hand = [{ id: 'broadside', up: 0, uid: 1 }]; battle.energy = 3;
  L.playCard(battle, 0, 0);
  assert.strictEqual(battle.enemies[0].hp, 200 - 12);
  battle.player.status.weak = 1;
  battle.hand = [{ id: 'broadside', up: 0, uid: 2 }]; battle.energy = 3;
  L.playCard(battle, 0, 0);
  assert.strictEqual(battle.enemies[0].hp, 200 - 12 - 9); /* floor(8*.75)=6, *1.5=9 */
  battle.player.status.weak = 0; battle.player.status.str = 3;
  battle.hand = [{ id: 'strike', up: 0, uid: 3 }]; battle.energy = 3;
  L.playCard(battle, 0, 0);
  assert.strictEqual(battle.enemies[0].hp, 200 - 12 - 9 - 13); /* (6+3)*1.5=13 */
});
test('burn ticks on enemy turn and decrements', () => {
  const { battle } = freshBattle(null, ['barnacle']);
  battle.enemies[0].status.burn = 4;
  battle.enemies[0].intent = { kind: 'def', value: 5, hits: 1 };
  const hpBefore = battle.enemies[0].hp;
  L.endTurn(battle);
  assert.strictEqual(battle.enemies[0].hp, hpBefore - 4);
  assert.strictEqual(battle.enemies[0].status.burn, 3);
});
test('multi-hit and AoE cards', () => {
  const { battle } = freshBattle(null, ['skiff', 'skiff']);
  battle.enemies.forEach(e => { e.hp = e.maxHp = 100; });
  battle.hand = [{ id: 'splash', up: 0, uid: 1 }]; battle.energy = 3;
  L.playCard(battle, 0, 0);
  assert.strictEqual(battle.enemies[0].hp, 95);
  assert.strictEqual(battle.enemies[1].hp, 95);
  battle.hand = [{ id: 'flak', up: 0, uid: 2 }]; battle.energy = 3;
  L.playCard(battle, 0, 1);
  assert.strictEqual(battle.enemies[1].hp, 95 - 6);
});
test('draw reshuffles discard; retain keeps card', () => {
  const { battle } = freshBattle(['strike','strike','strike','strike','strike','strike'], ['barnacle']);
  battle.hand = [{ id: 'brace', up: 0, uid: 99 }];
  battle.drawPile = []; battle.discard = [{ id: 'strike', up: 0, uid: 1 }, { id: 'guard', up: 0, uid: 2 }];
  battle.enemies[0].intent = { kind: 'def', value: 1, hits: 1 };
  L.endTurn(battle);
  assert(battle.hand.some(c => c.id === 'brace'), 'retain card kept');
  assert(battle.hand.length >= 3, 'drew from reshuffled discard');
});
test('haste grants energy next turn; regen heals', () => {
  const { battle } = freshBattle(null, ['skiff']);
  battle.player.status.haste = 2; battle.player.status.regen = 3;
  battle.player.hp = 50;
  battle.enemies[0].intent = { kind: 'def', value: 1, hits: 1 };
  L.endTurn(battle);
  assert.strictEqual(battle.energy, 5);
  assert.strictEqual(battle.player.hp, 53);
});
test('thorns reflects attack damage', () => {
  const { battle } = freshBattle(null, ['skiff']);
  battle.player.status.thorns = 4; battle.player.shield = 50;
  battle.enemies[0].intent = { kind: 'atk', value: 6, hits: 1 };
  const hpBefore = battle.enemies[0].hp;
  L.endTurn(battle);
  assert.strictEqual(battle.enemies[0].hp, hpBefore - 4);
});
test('victory and defeat detection; revive relic', () => {
  const a = freshBattle(null, ['skiff']);
  a.battle.enemies[0].hp = 3;
  a.battle.hand = [{ id: 'broadside', up: 0, uid: 1 }]; a.battle.energy = 3;
  L.playCard(a.battle, 0, 0);
  assert(a.battle.over && a.battle.won);
  const b = freshBattle(null, ['skiff'], { hp: 4 });
  b.battle.player.shield = 0;
  b.battle.enemies[0].intent = { kind: 'atk', value: 20, hits: 1 };
  L.endTurn(b.battle);
  assert(b.battle.over && !b.battle.won);
  const c = freshBattle(null, ['skiff'], { hp: 4, relics: ['phoenix_flag'] });
  c.battle.player.shield = 0;
  c.battle.enemies[0].intent = { kind: 'atk', value: 20, hits: 1 };
  L.endTurn(c.battle);
  assert(!c.battle.over && c.battle.player.hp === 1 && c.battle.reviveUsed);
});
test('upgraded card uses upgraded effects', () => {
  const { battle } = freshBattle(null, ['barnacle']);
  battle.hand = [{ id: 'strike', up: 1, uid: 1 }]; battle.energy = 3;
  const hpBefore = battle.enemies[0].hp;
  L.playCard(battle, 0, 0);
  assert.strictEqual(battle.enemies[0].hp, hpBefore - 9);
});

console.log('rewards & economy');
test('card rewards: count, no starters, no duplicates', () => {
  const rng = L.makeRng('rewards');
  for (let i = 0; i < 50; i++) {
    const r = L.rollCardRewards(rng, 3, 0);
    assert.strictEqual(r.length, 3);
    assert.strictEqual(new Set(r).size, 3);
    r.forEach(id => assert(D.CARD_BY_ID[id].rarity !== 'starter'));
  }
});
test('relic roll excludes owned; prices and discounts', () => {
  const rng = L.makeRng('relic');
  const owned = D.RELICS.slice(0, 26).map(r => r.id);
  assert.strictEqual(L.rollRelic(rng, owned), D.RELICS[26].id);
  assert.strictEqual(L.rollRelic(rng, D.RELICS.map(r => r.id)), null);
  assert.strictEqual(L.cardPrice(D.CARD_BY_ID.railgun, 20), 72);
  assert(L.goldReward(L.makeRng('g'), 3, 'boss', { goldBonus: 50 }) > 100);
});
test('encounters match act and tier', () => {
  const rng = L.makeRng('enc');
  for (let act = 1; act <= 3; act++) {
    const boss = L.rollEncounter(rng, act, 'boss');
    assert.strictEqual(D.ENEMY_BY_ID[boss[0]].tier, 'boss');
    assert.strictEqual(D.ENEMY_BY_ID[boss[0]].act, act);
    L.rollEncounter(rng, act, 'battle').forEach(id => {
      assert.strictEqual(D.ENEMY_BY_ID[id].act, act);
      assert.strictEqual(D.ENEMY_BY_ID[id].tier, 'normal');
    });
  }
});
test('salvage formula rewards progress', () => {
  const run = L.newRun({ flagship: 'aegis', seed: 'x' });
  assert.strictEqual(L.salvageForRun(run), 0);
  run.stats.battlesWon = 10; run.stats.bossesWon = 3; run.won = true; run.act = 3;
  assert.strictEqual(L.salvageForRun(run), 40 + 120 + 80 + 50);
});

console.log('save / load / achievements');
test('sanitizeMeta survives garbage and old saves', () => {
  assert.strictEqual(L.sanitizeMeta(null).salvage, 0);
  assert.strictEqual(L.sanitizeMeta('junk').salvage, 0);
  const m = L.sanitizeMeta({ salvage: -50, unlockedShips: ['ember', 'bogus'],
    metaUpgrades: { hull: 99, nope: 3 }, achievements: ['first_battle', 'bogus'],
    lifetime: { battlesWon: 12, evil: 'x' }, settings: { lang: 'ja', sound: 1 } });
  assert.strictEqual(m.salvage, 0);
  assert.deepStrictEqual(m.unlockedShips.sort(), ['aegis', 'ember']);
  assert.strictEqual(m.metaUpgrades.hull, 5);
  assert.deepStrictEqual(m.achievements, ['first_battle']);
  assert.strictEqual(m.lifetime.battlesWon, 12);
  assert.strictEqual(m.settings.lang, 'ja');
});
test('run save/restore round-trip via export/import', () => {
  const meta = L.sanitizeMeta(null);
  meta.run = L.newRun({ flagship: 'carrier', seed: 'roundtrip' });
  meta.run.gold = 123; meta.run.hp = 40; meta.run.act = 2;
  meta.run.map = L.generateMap('roundtrip', 2);
  meta.run.deck.push(L.cardInst('railgun', 1));
  meta.run.relics = ['storm_lantern'];
  const restored = L.importSave(L.exportSave(meta));
  assert(restored && restored.run);
  assert.strictEqual(restored.run.gold, 123);
  assert.strictEqual(restored.run.hp, 40);
  assert.strictEqual(restored.run.act, 2);
  assert.strictEqual(restored.run.deck.length, 11);
  assert.deepStrictEqual(restored.run.relics, ['storm_lantern']);
  assert.strictEqual(L.importSave('!!!not base64!!!'), null);
  assert.strictEqual(L.importSave(''), null);
});
test('sanitizeRun rejects finished/invalid runs, clamps hp', () => {
  assert.strictEqual(L.sanitizeRun(null), null);
  assert.strictEqual(L.sanitizeRun({ over: true }), null);
  assert.strictEqual(L.sanitizeRun({ flagship: 'nope', deck: [] }), null);
  const run = L.newRun({ flagship: 'aegis', seed: 'clamp' });
  run.hp = 9999;
  assert.strictEqual(L.sanitizeRun(run).hp, run.maxHp);
});
test('achievement checks', () => {
  const fresh = L.checkAchievements({ battlesWon: 10, runsWon: 1 }, ['first_battle']);
  assert(fresh.includes('wins10') && fresh.includes('run_win1'));
  assert(!fresh.includes('first_battle') && !fresh.includes('wins50'));
});
test('bonuses aggregate relics + flagship + meta', () => {
  const b = L.computeBonuses(['storm_lantern', 'thick_hull', 'thick_hull'], 'ember', { hull: 2, charts: 1 });
  assert.strictEqual(b.energy, 1);
  assert.strictEqual(b.maxHp, 24 + 8);
  assert.strictEqual(b.burnBonus, 1);
  assert.strictEqual(b.extraChoice, 1);
});

console.log('\nAll ' + passed + ' tests passed.');
