/* IRON TIDE core logic: pure, serializable, Node-testable. No DOM. */
(function (root) {
'use strict';
var DATA = (typeof module!=='undefined'&&module.exports) ? require('./data.js') : root.IT_DATA;

/* ---------- seeded RNG (mulberry32) ---------- */
function hashSeed(str){var h=2166136261;str=String(str);for(var i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function makeRng(seed){return{s:(typeof seed==='number'?seed:hashSeed(seed))>>>0||1};}
function rngNext(rng){rng.s=(rng.s+0x6D2B79F5)>>>0;var t=rng.s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;}
function rngInt(rng,min,max){return min+Math.floor(rngNext(rng)*(max-min+1));}
function rngPick(rng,arr){return arr[Math.floor(rngNext(rng)*arr.length)];}
function shuffle(rng,arr){var a=arr.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(rngNext(rng)*(i+1));var t=a[i];a[i]=a[j];a[j]=t;}return a;}
function dailySeed(date){var d=date||new Date();return 'daily-'+d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}

/* ---------- bonuses from relics + flagship + meta ---------- */
function computeBonuses(relicIds, flagshipId, metaUpgrades){
  var b={};function add(k,v){b[k]=(b[k]||0)+v;}
  (relicIds||[]).forEach(function(id){var r=DATA.RELIC_BY_ID[id];if(r)add(r.key,r.value);});
  var ship=DATA.FLAGSHIPS.filter(function(f){return f.id===flagshipId;})[0];
  if(ship){var fx=DATA.parseFx(ship.passive);Object.keys(fx).forEach(function(k){add(k,fx[k]);});}
  var mu=metaUpgrades||{};
  if(mu.hull)add('maxHp',mu.hull*4);
  if(mu.purse)add('startGold',mu.purse*15);
  if(mu.charts)add('extraChoice',mu.charts);
  if(mu.rations)add('healAfter',mu.rations*2);
  if(mu.lookout)add('drawFirst',mu.lookout);
  return b;
}

/* ---------- map generation ---------- */
/* 6 layers per act, 11 nodes, path length 6. Layer 5 is the boss. */
var MAP_WIDTHS=[1,2,2,3,2,1];
function generateMap(seed, act){
  var rng=makeRng(hashSeed(String(seed)+':act'+act));
  var nodes=[],layers=[];
  MAP_WIDTHS.forEach(function(w,layer){
    var row=[];
    for(var i=0;i<w;i++){var n={id:'a'+act+'l'+layer+'n'+i,layer:layer,index:i,type:'battle',next:[]};nodes.push(n);row.push(n);}
    layers.push(row);
  });
  for(var l=0;l<layers.length-1;l++){
    layers[l].forEach(function(n){
      var targets=layers[l+1].filter(function(m){return Math.abs(m.index/(layers[l+1].length-1||1)-n.index/(layers[l].length-1||1))<=0.51;});
      if(!targets.length)targets=[layers[l+1][0]];
      n.next=targets.map(function(m){return m.id;});
    });
    /* ensure every node in next layer is reachable */
    layers[l+1].forEach(function(m){
      var reachable=layers[l].some(function(n){return n.next.indexOf(m.id)>=0;});
      if(!reachable){var src=layers[l][Math.min(layers[l].length-1,Math.round(m.index/(layers[l+1].length-1||1)*(layers[l].length-1)))];src.next.push(m.id);}
    });
  }
  nodes.forEach(function(n){n.next=Array.from(new Set(n.next));});
  /* assign types: guarantee shop, rest, event, elite somewhere in middle layers */
  var middle=shuffle(rng,nodes.filter(function(n){return n.layer>=1&&n.layer<=4;}));
  var guaranteed=['shop','rest','event','elite'];
  var fillers=shuffle(rng,['battle','battle','event','battle','shop','rest','battle']);
  middle.forEach(function(n,i){n.type=i<guaranteed.length?guaranteed[i]:fillers[i-guaranteed.length];});
  /* pre-boss layer: make sure at least one rest or shop (overwrite a battle if possible) */
  var pre=layers[4];
  if(!pre.some(function(n){return n.type==='rest'||n.type==='shop';})){
    var victim=pre.filter(function(n){return n.type==='battle';})[0]||pre[0];
    victim.type='rest';
    /* if that removed the only elite/event, restore it on a battle node elsewhere */
    guaranteed.forEach(function(t){
      if(!nodes.some(function(n){return n.type===t;})){
        var donor=nodes.filter(function(n){return n.layer>=1&&n.layer<=3&&n.type==='battle';})[0];
        if(donor)donor.type=t;
      }
    });
  }
  layers[0][0].type='battle';
  layers[5][0].type='boss';
  return {act:act,nodes:nodes,startId:layers[0][0].id,bossId:layers[5][0].id};
}
function nodeById(map,id){return map.nodes.filter(function(n){return n.id===id;})[0]||null;}

/* ---------- run creation ---------- */
var uidCounter=1;
function cardInst(id,up){return{id:id,up:up?1:0,uid:uidCounter++};}
function newRun(opts){
  opts=opts||{};
  var ship=DATA.FLAGSHIPS.filter(function(f){return f.id===opts.flagship;})[0]||DATA.FLAGSHIPS[0];
  var bonuses=computeBonuses([],ship.id,opts.metaUpgrades);
  var maxHp=ship.hp+(bonuses.maxHp||0);
  var seed=opts.seed||('seed-'+Math.floor(Math.random()*1e9));
  return {
    version:1,seed:String(seed),daily:!!opts.daily,flagship:ship.id,
    hp:maxHp,maxHp:maxHp,gold:60+(bonuses.startGold||0),
    deck:ship.deck.map(function(id){return cardInst(id,0);}),
    relics:[],act:1,map:generateMap(seed,1),currentNode:null,visited:[],
    reviveUsed:false,removeCount:0,over:false,won:false,
    rngState:hashSeed(String(seed)+':run'),
    stats:{battlesWon:0,elitesWon:0,bossesWon:0,cardsPlayed:0,damageDealt:0,goldEarned:0,
           burnApplied:0,shieldGained:0,healed:0,cardsUpgraded:0,relicsOwnedMax:0,deckSizeMax:ship.deck.length,actReached:1}
  };
}
function runRng(run){var r={s:run.rngState>>>0||1};return{next:function(){var v=rngNext(r);run.rngState=r.s;return v;},
  int:function(a,b){var v=rngInt(r,a,b);run.rngState=r.s;return v;},
  pick:function(a){var v=rngPick(r,a);run.rngState=r.s;return v;},
  shuffle:function(a){var v=shuffle(r,a);run.rngState=r.s;return v;},
  raw:r};}

/* ---------- battle ---------- */
function emptyStatus(){return{burn:0,weak:0,vuln:0,str:0,regen:0,haste:0,thorns:0};}
function chooseIntent(enemy,rng){
  var moves=enemy.def.moves;
  for(var tries=0;tries<6;tries++){
    var m=rngPick(rng,moves);
    if(m.kind==='buff'&&enemy.status.str>=4)continue;
    if(m.kind==='def'&&enemy.shield>18)continue;
    return{kind:m.kind,value:m.value,hits:m.hits};
  }
  return{kind:'atk',value:8,hits:1};
}
function createBattle(run, enemyIds, metaUpgrades){
  var rng=makeRng(run.rngState); 
  var bonuses=computeBonuses(run.relics,run.flagship,metaUpgrades);
  var enemies=enemyIds.map(function(id){
    var def=DATA.ENEMY_BY_ID[id];
    var hp=Math.round(def.hp*(0.92+rngNext(rng)*0.16));
    var e={id:id,def:def,hp:hp,maxHp:hp,shield:0,
      status:emptyStatus(),intent:null};
    e.status.weak+=(bonuses.weakStart||0);
    e.status.vuln+=(bonuses.vulnStart||0);
    e.intent=chooseIntent(e,rng);
    return e;
  });
  var drawPile=shuffle(rng,run.deck.map(function(c){return{id:c.id,up:c.up,uid:c.uid};}));
  var battle={
    turn:1,energy:0,maxEnergy:3+(bonuses.energy||0),
    hand:[],drawPile:drawPile,discard:[],exhaust:[],
    enemies:enemies,
    player:{hp:run.hp,maxHp:run.maxHp,shield:bonuses.shieldStart||0,status:emptyStatus()},
    bonuses:bonuses,over:false,won:false,rngState:rng.s,
    stats:{cardsPlayed:0,damageDealt:0,burnApplied:0,shieldGained:bonuses.shieldStart||0,healed:0,goldEarned:0},
    reviveAvailable:!!bonuses.revive&&!run.reviveUsed,reviveUsed:false
  };
  battle.player.status.str+=(bonuses.strengthStart||0);
  battle.player.status.thorns+=(bonuses.thornsStart||0);
  startPlayerTurn(battle,true);
  run.rngState=battle.rngState;
  return battle;
}
function battleRng(b){var r={s:b.rngState>>>0||1};return{raw:r,sync:function(){b.rngState=r.s;}};}
function drawCards(b,n,events){
  for(var i=0;i<n;i++){
    if(b.hand.length>=10)break;
    if(!b.drawPile.length){
      if(!b.discard.length)break;
      var br=battleRng(b);b.drawPile=shuffle(br.raw,b.discard);br.sync();b.discard=[];
      if(events)events.push({type:'reshuffle'});
    }
    b.hand.push(b.drawPile.pop());
  }
}
function startPlayerTurn(b,first){
  var p=b.player;
  if(!first){
    var keep=Math.floor(p.shield*((b.bonuses.retainShield||0)/100));
    p.shield=keep;
    if(p.status.regen>0){healPlayer(b,p.status.regen,null);}
    if(p.status.burn>0){damagePlayer(b,p.status.burn,null,true);p.status.burn=Math.max(0,p.status.burn-1);if(b.over)return;}
  }
  b.energy=b.maxEnergy+p.status.haste+(first?(b.bonuses.energyFirst||0):0);
  if(p.status.haste>0)p.status.haste=Math.max(0,p.status.haste-1);
  var drawN=5+(b.bonuses.draw||0)+(first?(b.bonuses.drawFirst||0):0);
  drawCards(b,drawN,null);
}
function healPlayer(b,amount,events){
  var before=b.player.hp;
  b.player.hp=Math.min(b.player.maxHp,b.player.hp+amount);
  var healed=b.player.hp-before;b.stats.healed+=healed;
  if(events&&healed>0)events.push({type:'heal',amount:healed});
  return healed;
}
function damagePlayer(b,amount,events,ignoreShield){
  var p=b.player;var dmg=amount;
  if(!ignoreShield&&p.shield>0){var absorbed=Math.min(p.shield,dmg);p.shield-=absorbed;dmg-=absorbed;}
  p.hp-=dmg;
  if(events)events.push({type:'playerDmg',amount:dmg,blocked:amount-dmg});
  if(p.hp<=0){
    if(b.reviveAvailable&&!b.reviveUsed){b.reviveUsed=true;p.hp=1;if(events)events.push({type:'revive'});}
    else{p.hp=0;b.over=true;b.won=false;}
  }
  return dmg;
}
function damageEnemy(b,enemy,base,events){
  var p=b.player;
  var dmg=base+(p.status.str||0);
  if(p.status.weak>0)dmg=Math.floor(dmg*0.75);
  if(enemy.status.vuln>0)dmg=Math.floor(dmg*1.5);
  dmg=Math.max(0,dmg);
  var blocked=0;
  if(enemy.shield>0){blocked=Math.min(enemy.shield,dmg);enemy.shield-=blocked;dmg-=blocked;}
  enemy.hp-=dmg;b.stats.damageDealt+=dmg;
  if(events)events.push({type:'enemyDmg',enemyId:enemy.id,amount:dmg,blocked:blocked});
  if(enemy.hp<=0){enemy.hp=0;if(events)events.push({type:'enemyDied',enemyId:enemy.id});}
  checkBattleEnd(b,events);
  return dmg;
}
function checkBattleEnd(b,events){
  if(b.over)return;
  if(b.enemies.every(function(e){return e.hp<=0;})){b.over=true;b.won=true;if(events)events.push({type:'victory'});}
}
function cardFx(inst){var c=DATA.CARD_BY_ID[inst.id];return inst.up?c.upFx:c.fx;}
function cardNeedsTarget(inst){var fx=cardFx(inst);return !fx.all&&(fx.dmg||fx.burn||fx.weak||fx.vuln||fx.shieldDmg);}
function playCard(b,handIndex,targetIndex){
  var events=[];
  if(b.over)return{ok:false,reason:'over',events:events};
  var inst=b.hand[handIndex];
  if(!inst)return{ok:false,reason:'noCard',events:events};
  var card=DATA.CARD_BY_ID[inst.id];
  if(card.cost>b.energy)return{ok:false,reason:'energy',events:events};
  var fx=cardFx(inst);
  var living=b.enemies.filter(function(e){return e.hp>0;});
  var target=null;
  if(cardNeedsTarget(inst)){
    target=b.enemies[targetIndex];
    if(!target||target.hp<=0)target=living[0];
    if(!target)return{ok:false,reason:'noTarget',events:events};
  }
  b.energy-=card.cost;
  b.hand.splice(handIndex,1);
  b.stats.cardsPlayed++;
  var targets=fx.all?living.slice():(target?[target]:[]);
  if(fx.shield){b.player.shield+=fx.shield;b.stats.shieldGained+=fx.shield;events.push({type:'shield',amount:fx.shield});}
  if(fx.doubleShield){var gain=b.player.shield;b.player.shield+=gain;b.stats.shieldGained+=gain;events.push({type:'shield',amount:gain});}
  if(fx.shieldDmg&&target){damageEnemy(b,target,Math.max(1,b.player.shield),events);}
  if(fx.dmg){var hits=fx.hits||1;for(var h=0;h<hits;h++){targets.forEach(function(e){if(e.hp>0)damageEnemy(b,e,fx.dmg,events);});}}
  targets.forEach(function(e){
    if(e.hp<=0)return;
    if(fx.burn){var burn=fx.burn+(b.bonuses.burnBonus||0);e.status.burn+=burn;b.stats.burnApplied+=burn;events.push({type:'status',enemyId:e.id,status:'burn',amount:burn});}
    if(fx.weak){e.status.weak+=fx.weak;events.push({type:'status',enemyId:e.id,status:'weak',amount:fx.weak});}
    if(fx.vuln){e.status.vuln+=fx.vuln;events.push({type:'status',enemyId:e.id,status:'vuln',amount:fx.vuln});}
  });
  /* self statuses from skills/powers (weak/vuln on self never happens in data) */
  if(fx.str){b.player.status.str+=fx.str;events.push({type:'status',status:'str',amount:fx.str});}
  if(fx.regen){b.player.status.regen+=fx.regen;events.push({type:'status',status:'regen',amount:fx.regen});}
  if(fx.haste){b.player.status.haste+=fx.haste;events.push({type:'status',status:'haste',amount:fx.haste});}
  if(fx.thorns){b.player.status.thorns+=fx.thorns;events.push({type:'status',status:'thorns',amount:fx.thorns});}
  if(fx.heal)healPlayer(b,fx.heal,events);
  if(fx.energy){b.energy+=fx.energy;events.push({type:'energy',amount:fx.energy});}
  if(fx.gold){b.stats.goldEarned+=fx.gold;events.push({type:'gold',amount:fx.gold});}
  if(fx.loseHp)damagePlayer(b,fx.loseHp,events,true);
  if(fx.draw)drawCards(b,fx.draw,events);
  if(card.type==='P'||fx.ex)b.exhaust.push(inst);else b.discard.push(inst);
  checkBattleEnd(b,events);
  return{ok:true,events:events,cardId:inst.id};
}
function enemyAct(b,enemy,events){
  var intent=enemy.intent;var p=b.player;
  function hit(base){
    var dmg=base+(enemy.status.str||0);
    if(enemy.status.weak>0)dmg=Math.floor(dmg*0.75);
    if(p.status.vuln>0)dmg=Math.floor(dmg*1.5);
    damagePlayer(b,Math.max(0,dmg),events,false);
    if(p.status.thorns>0&&enemy.hp>0){
      enemy.hp-=p.status.thorns;b.stats.damageDealt+=p.status.thorns;
      events.push({type:'thorns',enemyId:enemy.id,amount:p.status.thorns});
      if(enemy.hp<=0){enemy.hp=0;events.push({type:'enemyDied',enemyId:enemy.id});}
    }
  }
  if(intent.kind==='atk')hit(intent.value);
  else if(intent.kind==='multi'){for(var i=0;i<intent.hits;i++){if(b.over||enemy.hp<=0)break;hit(intent.value);}}
  else if(intent.kind==='def'){enemy.shield+=intent.value;events.push({type:'enemyShield',enemyId:enemy.id,amount:intent.value});}
  else if(intent.kind==='buff'){enemy.status.str+=intent.value;events.push({type:'status',enemyId:enemy.id,status:'str',amount:intent.value});}
  else if(intent.kind==='debuff'){p.status.weak+=intent.value;events.push({type:'status',status:'weak',amount:intent.value});}
  else if(intent.kind==='vuln'){p.status.vuln+=intent.value;events.push({type:'status',status:'vuln',amount:intent.value});}
  else if(intent.kind==='burn'){p.status.burn+=intent.value;events.push({type:'status',status:'burn',amount:intent.value});}
}
function endTurn(b){
  var events=[];
  if(b.over)return{ok:false,events:events};
  /* discard hand except retain cards */
  var kept=[];
  b.hand.forEach(function(inst){if(cardFx(inst).retain)kept.push(inst);else b.discard.push(inst);});
  b.hand=kept;
  if(b.player.status.weak>0)b.player.status.weak--;
  if(b.player.status.vuln>0)b.player.status.vuln--;
  /* enemy phase */
  var br=battleRng(b);
  b.enemies.forEach(function(enemy){
    if(b.over||enemy.hp<=0)return;
    enemy.shield=0;
    if(enemy.status.burn>0){
      enemy.hp-=enemy.status.burn;b.stats.damageDealt+=enemy.status.burn;
      events.push({type:'burnTick',enemyId:enemy.id,amount:enemy.status.burn});
      enemy.status.burn=Math.max(0,enemy.status.burn-1);
      if(enemy.hp<=0){enemy.hp=0;events.push({type:'enemyDied',enemyId:enemy.id});checkBattleEnd(b,events);return;}
    }
    enemyAct(b,enemy,events);
    if(enemy.status.weak>0)enemy.status.weak--;
    if(enemy.status.vuln>0)enemy.status.vuln--;
    if(enemy.hp>0)enemy.intent=chooseIntent(enemy,br.raw);
  });
  br.sync();
  checkBattleEnd(b,events);
  if(!b.over){b.turn++;startPlayerTurn(b,false);}
  return{ok:true,events:events};
}

/* ---------- encounters & rewards ---------- */
function rollEncounter(rng,act,type){
  var tier=type==='battle'?'normal':type;
  var pool=DATA.ENEMIES.filter(function(e){return e.act===act&&e.tier===tier;});
  if(type==='boss')return[rngPick(rng,pool).id];
  if(type==='elite')return[rngPick(rng,pool).id];
  var roll=rngNext(rng);
  if(act===1)return roll<0.75?[rngPick(rng,pool).id]:[rngPick(rng,pool).id,rngPick(rng,pool).id];
  if(act===2)return roll<0.45?[rngPick(rng,pool).id]:[rngPick(rng,pool).id,rngPick(rng,pool).id];
  return roll<0.3?[rngPick(rng,pool).id]:[rngPick(rng,pool).id,rngPick(rng,pool).id];
}
function rollCardRewards(rng,count,rareBonus){
  var pool=DATA.CARDS.filter(function(c){return c.rarity!=='starter';});
  var out=[],guard=0;
  while(out.length<count&&guard++<200){
    var roll=rngNext(rng)*100;
    var rarity=roll<8+(rareBonus||0)?'rare':(roll<38+(rareBonus||0)?'uncommon':'common');
    var candidates=pool.filter(function(c){return c.rarity===rarity&&out.indexOf(c.id)<0;});
    if(candidates.length)out.push(rngPick(rng,candidates).id);
  }
  return out;
}
function rollRelic(rng,owned){
  var pool=DATA.RELICS.filter(function(r){return (owned||[]).indexOf(r.id)<0;});
  if(!pool.length)return null;
  var roll=rngNext(rng);
  var rarity=roll<0.2?'rare':(roll<0.55?'uncommon':'common');
  var cand=pool.filter(function(r){return r.rarity===rarity;});
  return rngPick(rng,cand.length?cand:pool).id;
}
function goldReward(rng,act,type,bonuses){
  var base=type==='boss'?90:type==='elite'?55:rngInt(rng,18,32);
  base+=act*6;
  var mult=1+((bonuses&&bonuses.goldBonus)||0)/100;
  return Math.round(base*mult);
}
function cardPrice(card,discountPct){
  var base=card.rarity==='rare'?150:card.rarity==='uncommon'?90:50;
  return Math.round(base*(1-(discountPct||0)/100));
}
function salvageForRun(run){
  var s=run.stats.battlesWon*4+run.stats.elitesWon*15+run.stats.bossesWon*40+(run.won?80:0)+(run.act-1)*25;
  return s;
}

/* ---------- achievements ---------- */
function checkAchievements(stats,unlocked){
  unlocked=unlocked||[];
  return DATA.ACHIEVEMENTS.filter(function(a){
    return unlocked.indexOf(a.id)<0&&(stats[a.stat]||0)>=a.need;
  }).map(function(a){return a.id;});
}

/* ---------- defensive save/load ---------- */
function sanitizeMeta(raw){
  var meta={version:1,salvage:0,unlockedShips:['aegis'],metaUpgrades:{},achievements:[],
    lifetime:{runsStarted:0,runsWon:0,battlesWon:0,elitesWon:0,bossesWon:0,cardsPlayed:0,damageDealt:0,
      goldEarned:0,burnApplied:0,shieldGained:0,healed:0,cardsUpgraded:0,relicsOwnedMax:0,deckSizeMax:0,
      actReached:0,dailyRuns:0,salvageEarned:0},
    settings:{lang:'en',sound:false},run:null,tutorialSeen:false};
  if(!raw||typeof raw!=='object')return meta;
  if(typeof raw.salvage==='number'&&isFinite(raw.salvage))meta.salvage=Math.max(0,Math.floor(raw.salvage));
  if(Array.isArray(raw.unlockedShips))meta.unlockedShips=raw.unlockedShips.filter(function(id){
    return DATA.FLAGSHIPS.some(function(f){return f.id===id;});});
  if(meta.unlockedShips.indexOf('aegis')<0)meta.unlockedShips.push('aegis');
  if(raw.metaUpgrades&&typeof raw.metaUpgrades==='object'){
    DATA.META_UPGRADES.forEach(function(u){
      var v=raw.metaUpgrades[u.id];
      if(typeof v==='number'&&isFinite(v))meta.metaUpgrades[u.id]=Math.max(0,Math.min(u.max,Math.floor(v)));
    });
  }
  if(Array.isArray(raw.achievements))meta.achievements=raw.achievements.filter(function(id){
    return DATA.ACHIEVEMENTS.some(function(a){return a.id===id;});});
  if(raw.lifetime&&typeof raw.lifetime==='object'){
    Object.keys(meta.lifetime).forEach(function(k){
      var v=raw.lifetime[k];
      if(typeof v==='number'&&isFinite(v))meta.lifetime[k]=Math.max(0,v);
    });
  }
  if(raw.settings&&typeof raw.settings==='object'){
    if(raw.settings.lang==='ja'||raw.settings.lang==='en')meta.settings.lang=raw.settings.lang;
    meta.settings.sound=!!raw.settings.sound;
  }
  meta.tutorialSeen=!!raw.tutorialSeen;
  meta.run=sanitizeRun(raw.run);
  return meta;
}
function sanitizeRun(raw){
  if(!raw||typeof raw!=='object'||raw.over)return null;
  try{
    var ship=DATA.FLAGSHIPS.filter(function(f){return f.id===raw.flagship;})[0];
    if(!ship)return null;
    var deck=(Array.isArray(raw.deck)?raw.deck:[]).filter(function(c){return c&&DATA.CARD_BY_ID[c.id];})
      .map(function(c){return{id:c.id,up:c.up?1:0,uid:typeof c.uid==='number'?c.uid:uidCounter++};});
    if(!deck.length)return null;
    var act=[1,2,3].indexOf(raw.act)>=0?raw.act:1;
    var map=(raw.map&&Array.isArray(raw.map.nodes)&&raw.map.nodes.length)?raw.map:generateMap(raw.seed||'seed',act);
    var maxHp=typeof raw.maxHp==='number'&&raw.maxHp>0?raw.maxHp:ship.hp;
    var run={version:1,seed:String(raw.seed||'seed'),daily:!!raw.daily,flagship:ship.id,
      hp:Math.max(1,Math.min(maxHp,typeof raw.hp==='number'?raw.hp:maxHp)),maxHp:maxHp,
      gold:Math.max(0,typeof raw.gold==='number'?Math.floor(raw.gold):0),
      deck:deck,relics:(Array.isArray(raw.relics)?raw.relics:[]).filter(function(id){return DATA.RELIC_BY_ID[id];}),
      act:act,map:map,currentNode:typeof raw.currentNode==='string'?raw.currentNode:null,
      visited:Array.isArray(raw.visited)?raw.visited:[],reviveUsed:!!raw.reviveUsed,
      removeCount:typeof raw.removeCount==='number'?Math.max(0,Math.floor(raw.removeCount)):0,
      over:false,won:false,rngState:typeof raw.rngState==='number'?raw.rngState>>>0:hashSeed(String(raw.seed||'seed')),
      stats:{battlesWon:0,elitesWon:0,bossesWon:0,cardsPlayed:0,damageDealt:0,goldEarned:0,burnApplied:0,
             shieldGained:0,healed:0,cardsUpgraded:0,relicsOwnedMax:0,deckSizeMax:deck.length,actReached:act}};
    if(raw.stats&&typeof raw.stats==='object')Object.keys(run.stats).forEach(function(k){
      if(typeof raw.stats[k]==='number'&&isFinite(raw.stats[k]))run.stats[k]=raw.stats[k];});
    /* battle-in-progress is not restored; player resumes at map (node not consumed) */
    return run;
  }catch(e){return null;}
}
function exportSave(meta){
  var json=JSON.stringify(meta);
  if(typeof Buffer!=='undefined')return Buffer.from(json,'utf8').toString('base64');
  return btoa(unescape(encodeURIComponent(json)));
}
function importSave(text){
  try{
    var json;
    if(typeof Buffer!=='undefined')json=Buffer.from(String(text).trim(),'base64').toString('utf8');
    else json=decodeURIComponent(escape(atob(String(text).trim())));
    return sanitizeMeta(JSON.parse(json));
  }catch(e){return null;}
}

var LOGIC={hashSeed:hashSeed,makeRng:makeRng,rngNext:rngNext,rngInt:rngInt,rngPick:rngPick,shuffle:shuffle,
 dailySeed:dailySeed,computeBonuses:computeBonuses,generateMap:generateMap,nodeById:nodeById,
 cardInst:cardInst,newRun:newRun,runRng:runRng,createBattle:createBattle,playCard:playCard,endTurn:endTurn,
 cardFx:cardFx,cardNeedsTarget:cardNeedsTarget,drawCards:drawCards,rollEncounter:rollEncounter,
 rollCardRewards:rollCardRewards,rollRelic:rollRelic,goldReward:goldReward,cardPrice:cardPrice,
 salvageForRun:salvageForRun,checkAchievements:checkAchievements,sanitizeMeta:sanitizeMeta,
 sanitizeRun:sanitizeRun,exportSave:exportSave,importSave:importSave};
if(typeof module!=='undefined'&&module.exports)module.exports=LOGIC;
root.IT_LOGIC=LOGIC;
})(typeof window!=='undefined'?window:globalThis);
