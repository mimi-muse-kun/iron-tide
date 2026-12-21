/* IRON TIDE balance simulation: greedy auto-play bot.
   Usage: node tests/simulate.js [runsPerShip] */
'use strict';
const D = require('../js/data.js');
const L = require('../js/logic.js');

function cardValue(inst, battle, run) {
  const card = D.CARD_BY_ID[inst.id], fx = L.cardFx(inst);
  const living = battle ? battle.enemies.filter(e => e.hp > 0) : [];
  let v = 0;
  if (fx.dmg) {
    const targets = fx.all ? Math.max(1, living.length) : 1;
    let dmg = fx.dmg + (battle ? battle.player.status.str : 0);
    if (battle && battle.player.status.weak > 0) dmg = Math.floor(dmg * 0.75);
    v += dmg * (fx.hits || 1) * (fx.all ? targets * 0.8 : 1);
    /* lethal bonus */
    if (battle && !fx.all && living.some(e => e.hp <= dmg * (fx.hits || 1))) v += 14;
  }
  if (fx.shieldDmg) v += battle ? Math.max(1, battle.player.shield) : 6;
  if (fx.shield) {
    let incoming = 0;
    if (battle) battle.enemies.forEach(e => {
      if (e.hp <= 0) return;
      if (e.intent.kind === 'atk') incoming += e.intent.value + e.status.str;
      if (e.intent.kind === 'multi') incoming += (e.intent.value + e.status.str) * e.intent.hits;
    });
    const need = battle ? Math.max(0, incoming - battle.player.shield) : 8;
    v += Math.min(fx.shield, need) * 0.95 + Math.max(0, fx.shield - need) * 0.25;
  }
  if (fx.doubleShield) v += battle ? battle.player.shield * 0.9 : 4;
  if (fx.burn) v += fx.burn * 1.7 * (fx.all ? Math.max(1, living.length) : 1);
  if (fx.weak) v += fx.weak * 4;
  if (fx.vuln) v += fx.vuln * 4.5;
  if (fx.str) v += fx.str * 9;
  if (fx.regen) v += fx.regen * 4;
  if (fx.haste) v += fx.haste * 5;
  if (fx.thorns) v += fx.thorns * 2.2;
  if (fx.heal) v += Math.min(fx.heal, run ? run.maxHp - run.hp : fx.heal) * 0.8;
  if (fx.draw) v += fx.draw * 3.4;
  if (fx.energy) v += fx.energy * 5;
  if (fx.gold) v += fx.gold * 0.12;
  if (fx.loseHp) v -= fx.loseHp * 0.7;
  return v;
}
function rewardScore(id, run) {
  const card = D.CARD_BY_ID[id];
  const rarityBonus = { common: 0, uncommon: 3, rare: 7 }[card.rarity] || 0;
  return cardValue({ id, up: 0 }, null, run) / (1 + card.cost * 0.55) + rarityBonus;
}
function playBattleBot(run, enemyIds, metaUpgrades) {
  const battle = L.createBattle(run, enemyIds, metaUpgrades);
  let guard = 0;
  while (!battle.over && guard++ < 300) {
    let best = null;
    battle.hand.forEach((inst, idx) => {
      const card = D.CARD_BY_ID[inst.id];
      if (card.cost > battle.energy) return;
      let v = cardValue(inst, battle, run) - card.cost * 1.2;
      if (fx0(inst)) v += 6; /* play draw/energy cantrips first */
      if (!best || v > best.v) best = { idx, v };
    });
    if (!best || best.v <= 0.5) { L.endTurn(battle); continue; }
    const living = battle.enemies.map((e, i) => e.hp > 0 ? i : -1).filter(i => i >= 0);
    /* target: lowest hp enemy that we can hurt, prefer applying vuln/burn to tankiest */
    const inst = battle.hand[best.idx], fx = L.cardFx(inst);
    let target = living[0];
    if (fx.dmg) target = living.slice().sort((a, b) => battle.enemies[a].hp - battle.enemies[b].hp)[0];
    else target = living.slice().sort((a, b) => battle.enemies[b].hp - battle.enemies[a].hp)[0];
    const res = L.playCard(battle, best.idx, target);
    if (!res.ok) L.endTurn(battle);
  }
  return battle;
}
function fx0(inst) { const fx = L.cardFx(inst); return (fx.draw || fx.energy) && D.CARD_BY_ID[inst.id].cost === 0; }

function simulateRun(seed, flagship, metaUpgrades) {
  const run = L.newRun({ flagship, seed, metaUpgrades });
  const rng = L.runRng(run);
  let battles = 0;
  while (true) {
    const avail = !run.currentNode ? [run.map.startId]
      : L.nodeById(run.map, run.currentNode).next;
    /* choose node */
    const hpFrac = run.hp / run.maxHp;
    let node = null, bestScore = -1e9;
    avail.forEach(id => {
      const n = L.nodeById(run.map, id);
      let s = { battle: 10, elite: hpFrac > 0.72 ? 16 : 2, boss: 10,
                event: 13, shop: run.gold >= 80 ? 15 : 7,
                rest: hpFrac < 0.6 ? 22 : 9 }[n.type] + L.rngNext(rng.raw) * 3;
      if (s > bestScore) { bestScore = s; node = n; }
    });
    run.visited.push(node.id); run.currentNode = node.id;
    const bon = L.computeBonuses(run.relics, run.flagship, metaUpgrades);
    if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
      const enemyIds = L.rollEncounter(rng.raw, run.act, node.type);
      run.rngState = rng.raw.s;
      const battle = playBattleBot(run, enemyIds, metaUpgrades);
      battles++;
      run.hp = battle.player.hp;
      if (battle.reviveUsed) run.reviveUsed = true;
      if (!battle.won) return { won: false, act: run.act, battles, hp: 0, deck: run.deck.length, relics: run.relics.length };
      run.stats.battlesWon++;
      if (node.type === 'elite') run.stats.elitesWon++;
      if (node.type === 'boss') run.stats.bossesWon++;
      if (battle.stats.goldEarned) run.gold += battle.stats.goldEarned;
      run.gold += L.goldReward(rng.raw, run.act, node.type, bon);
      if (bon.healAfter) run.hp = Math.min(run.maxHp, run.hp + bon.healAfter);
      /* card reward */
      const choices = L.rollCardRewards(rng.raw, 3 + (bon.extraChoice || 0), bon.rareChance || 0);
      const bestCard = choices.slice().sort((a, b) => rewardScore(b, run) - rewardScore(a, run))[0];
      if (bestCard && (run.deck.length < 26 || rewardScore(bestCard, run) > 9))
        run.deck.push(L.cardInst(bestCard, 0));
      if (node.type === 'elite' || node.type === 'boss') {
        const rid = L.rollRelic(rng.raw, run.relics);
        if (rid) { run.relics.push(rid); const rel = D.RELIC_BY_ID[rid];
          if (rel.key === 'maxHp') { run.maxHp += rel.value; run.hp += rel.value; } }
      }
      if (node.type === 'boss') {
        if (run.act >= 3) return { won: true, act: 3, battles, hp: run.hp, deck: run.deck.length, relics: run.relics.length };
        run.act++; run.map = L.generateMap(run.seed, run.act);
        run.currentNode = null; run.visited = [];
        run.hp = Math.min(run.maxHp, run.hp + Math.round(run.maxHp * 0.25));
      }
    } else if (node.type === 'rest') {
      if (hpFrac < 0.68) {
        const heal = Math.round(run.maxHp * 0.3 * (1 + (bon.restHeal || 0) / 100));
        run.hp = Math.min(run.maxHp, run.hp + heal);
      } else {
        const cands = run.deck.filter(c => !c.up);
        if (cands.length) cands.sort((a, b) => rewardScore(b.id, run) - rewardScore(a.id, run))[0].up = 1;
      }
    } else if (node.type === 'shop') {
      const stock = L.rollCardRewards(rng.raw, 5, bon.rareChance || 0)
        .map(id => ({ id, price: L.cardPrice(D.CARD_BY_ID[id], bon.shopDiscount || 0) }))
        .sort((a, b) => rewardScore(b.id, run) - rewardScore(a.id, run));
      for (const item of stock) {
        if (run.gold >= item.price && rewardScore(item.id, run) > 7.5) {
          run.gold -= item.price; run.deck.push(L.cardInst(item.id, 0)); break;
        }
      }
      const rid = L.rollRelic(rng.raw, run.relics);
      const relicPrice = Math.round(160 * (1 - (bon.shopDiscount || 0) / 100));
      if (rid && run.gold >= relicPrice) {
        run.gold -= relicPrice; run.relics.push(rid);
        const rel = D.RELIC_BY_ID[rid];
        if (rel.key === 'maxHp') { run.maxHp += rel.value; run.hp += rel.value; }
      }
      const removePrice = 75 + 25 * (run.removeCount || 0);
      const starterIdx = run.deck.findIndex(c => c.id === 'strike' || c.id === 'guard');
      if (run.gold >= removePrice + 40 && starterIdx >= 0 && run.deck.length > 10) {
        run.gold -= removePrice; run.removeCount = (run.removeCount || 0) + 1;
        run.deck.splice(starterIdx, 1);
      }
    } else if (node.type === 'event') {
      const ev = L.rngPick(rng.raw, D.EVENTS);
      let bestChoice = null, bestVal = -1e9;
      ev.choices.forEach(c => {
        if (c.fx.costGold && run.gold < c.fx.costGold) return;
        let v = (c.fx.gold || 0) * 0.4 + (c.fx.heal || 0) * (hpFrac < 0.6 ? 1.2 : 0.4)
          + (c.fx.maxHp || 0) * 1.6 + (c.fx.card ? 14 : 0) + (c.fx.relic ? 26 : 0)
          + (c.fx.upgrade ? 13 : 0) + (c.fx.remove ? 10 : 0)
          - (c.fx.hpLoss || 0) * (hpFrac < 0.4 ? 2.4 : 1.0) - (c.fx.costGold || 0) * 0.35;
        if (v > bestVal) { bestVal = v; bestChoice = c; }
      });
      const fx = bestChoice.fx;
      if (fx.costGold) run.gold -= fx.costGold;
      if (fx.gold) run.gold += fx.gold;
      if (fx.hpLoss) run.hp = Math.max(1, run.hp - fx.hpLoss);
      if (fx.heal) run.hp = Math.min(run.maxHp, run.hp + fx.heal);
      if (fx.maxHp) { run.maxHp += fx.maxHp; run.hp += fx.maxHp; }
      if (fx.card) run.deck.push(L.cardInst(L.rollCardRewards(rng.raw, 1, 0)[0], 0));
      if (fx.relic) { const rid = L.rollRelic(rng.raw, run.relics);
        if (rid) { run.relics.push(rid); const rel = D.RELIC_BY_ID[rid];
          if (rel.key === 'maxHp') { run.maxHp += rel.value; run.hp += rel.value; } } }
      if (fx.remove && run.deck.length > 5) {
        const idx = run.deck.findIndex(c => c.id === 'strike' || c.id === 'guard');
        run.deck.splice(idx >= 0 ? idx : 0, 1);
      }
      if (fx.upgrade) { const cands = run.deck.filter(c => !c.up);
        if (cands.length) cands.sort((a, b) => rewardScore(b.id, run) - rewardScore(a.id, run))[0].up = 1; }
    }
    run.rngState = rng.raw.s;
  }
}

function main() {
  const runs = +(process.argv[2] || 300);
  const scenarios = [
    { label: 'Aegis (fresh, no meta)', ship: 'aegis', meta: {} },
    { label: 'Ember (fresh, no meta)', ship: 'ember', meta: {} },
    { label: 'Carrier (fresh, no meta)', ship: 'carrier', meta: {} },
    { label: 'Aegis (some meta upgrades)', ship: 'aegis', meta: { hull: 3, purse: 2, charts: 1, rations: 1 } }
  ];
  scenarios.forEach(sc => {
    let wins = 0, actSum = 0, battleSum = 0, deckSum = 0, relicSum = 0;
    const deathAct = { 1: 0, 2: 0, 3: 0 };
    for (let i = 0; i < runs; i++) {
      const r = simulateRun('sim-' + i, sc.ship, sc.meta);
      if (r.won) wins++; else deathAct[r.act]++;
      actSum += r.act; battleSum += r.battles; deckSum += r.deck; relicSum += r.relics;
    }
    console.log(sc.label + ': runs=' + runs +
      ' winRate=' + (wins / runs * 100).toFixed(1) + '%' +
      ' avgAct=' + (actSum / runs).toFixed(2) +
      ' avgBattles=' + (battleSum / runs).toFixed(1) +
      ' avgDeck=' + (deckSum / runs).toFixed(1) +
      ' avgRelics=' + (relicSum / runs).toFixed(1) +
      ' deathsByAct=' + JSON.stringify(deathAct));
  });
}
if (require.main === module) main();
module.exports = { simulateRun };
