/* IRON TIDE data tables. Compact tuples are parsed below.
   Card: id|nameEN|nameJA|cost|rarity|type(A/S/P)|effects|upgradedEffects
   Effect keys: dmg,hits,all,shield,draw,energy,burn,weak,vuln,str,regen,haste,
                heal,thorns,ex(exhaust),retain,loseHp,shieldDmg,doubleShield,gold */
(function (root) {
'use strict';
function parseFx(s){var o={};if(!s)return o;s.split(',').forEach(function(p){var kv=p.split(':');o[kv[0]]=kv.length>1?+kv[1]:1;});return o;}

var CARD_ROWS = [
 // --- starter / flagship signature ---
 'strike|Hull Strike|船体打撃|1|starter|A|dmg:6|dmg:9',
 'guard|Guard Plating|防護装甲|1|starter|S|shield:5|shield:8',
 'aegis_wall|Aegis Wall|イージスの壁|1|starter|S|shield:7,retain:1|shield:10,retain:1',
 'ember_shell|Ember Shell|残り火の砲弾|1|starter|A|dmg:5,burn:2|dmg:7,burn:3',
 'drone_swarm|Drone Swarm|ドローン群|1|starter|A|dmg:2,hits:3|dmg:3,hits:3',
 // --- common attacks (16) ---
 'broadside|Broadside|舷側砲|1|common|A|dmg:8|dmg:11',
 'torpedo|Torpedo|魚雷|2|common|A|dmg:14|dmg:19',
 'flak|Flak Burst|対空砲火|1|common|A|dmg:3,hits:2|dmg:4,hits:2',
 'ram|Ramming Speed|体当たり|1|common|A|dmg:10,loseHp:2|dmg:14,loseHp:2',
 'splash|Splash Salvo|水柱斉射|1|common|A|dmg:5,all:1|dmg:8,all:1',
 'piercer|Armor Piercer|徹甲弾|1|common|A|dmg:6,vuln:1|dmg:9,vuln:1',
 'suppression|Suppression Fire|制圧射撃|1|common|A|dmg:4,weak:1|dmg:6,weak:2',
 'incendiary|Incendiary Round|焼夷弾|1|common|A|dmg:4,burn:2|dmg:6,burn:3',
 'twin_guns|Twin Guns|連装砲|2|common|A|dmg:5,hits:2|dmg:7,hits:2',
 'depth_charge|Depth Charge|爆雷|2|common|A|dmg:9,all:1|dmg:13,all:1',
 'boarding|Boarding Party|接舷強襲|1|common|A|dmg:7,gold:6|dmg:10,gold:10',
 'overcharge|Overcharge Shot|過充電射撃|0|common|A|dmg:4,ex:1|dmg:7,ex:1',
 'anchor_drop|Anchor Drop|錨落とし|2|common|A|dmg:12,weak:1|dmg:16,weak:2',
 'wave_cutter|Wave Cutter|波切り|1|common|A|dmg:7,draw:1|dmg:10,draw:1',
 'flare|Signal Flare|信号弾|0|common|A|dmg:3,vuln:1,ex:1|dmg:5,vuln:2,ex:1',
 'chain_shot|Chain Shot|鎖弾|1|common|A|dmg:6,weak:1,vuln:1|dmg:9,weak:1,vuln:1',
 // --- common skills (14) ---
 'bulkhead|Bulkhead|隔壁|1|common|S|shield:8|shield:12',
 'evasive|Evasive Maneuver|回避機動|1|common|S|shield:5,draw:1|shield:8,draw:1',
 'repair_crew|Repair Crew|修理班|1|common|S|heal:4,ex:1|heal:7,ex:1',
 'full_speed|Full Speed|全速前進|0|common|S|haste:1,ex:1|haste:2,ex:1',
 'recon|Recon Flight|偵察飛行|0|common|S|draw:2,ex:1|draw:3,ex:1',
 'smoke|Smoke Screen|煙幕|1|common|S|shield:6,weak:1,all:1|shield:9,weak:1,all:1',
 'brace|Brace for Impact|衝撃に備えよ|1|common|S|shield:6,retain:1|shield:9,retain:1',
 'salvage_net|Salvage Net|回収ネット|1|common|S|shield:4,gold:8|shield:6,gold:14',
 'coolant|Coolant Flush|冷却水|0|common|S|energy:1,ex:1|energy:1,draw:1,ex:1',
 'targeting|Targeting Lock|照準固定|1|common|S|vuln:2|vuln:3',
 'intimidate|Intimidate|威圧|1|common|S|weak:2,all:1|weak:3,all:1',
 'patch|Emergency Patch|応急修理|0|common|S|shield:4|shield:7',
 'lookout|Crow\'s Nest|見張り台|1|common|S|draw:2|draw:2,shield:3',
 'ballast|Ballast Shift|バラスト移動|1|common|S|shield:7,haste:1|shield:10,haste:1',
 // --- uncommon attacks (14) ---
 'railgun|Railgun|レールガン|2|uncommon|A|dmg:18|dmg:24',
 'missile_rain|Missile Rain|ミサイルの雨|2|uncommon|A|dmg:4,hits:3|dmg:5,hits:3',
 'firestorm|Firestorm|火炎嵐|2|uncommon|A|dmg:7,burn:3,all:1|dmg:10,burn:4,all:1',
 'execution|Execution Salvo|処刑斉射|2|uncommon|A|dmg:16,vuln:2|dmg:22,vuln:2',
 'shrapnel|Shrapnel Cloud|破片雲|1|uncommon|A|dmg:3,hits:3,all:0|dmg:4,hits:3',
 'harpoon|Harpoon|銛|1|uncommon|A|dmg:9,weak:2|dmg:13,weak:2',
 'broadside_plus|Grand Broadside|大舷側砲|3|uncommon|A|dmg:24|dmg:32',
 'napalm|Napalm Tide|ナパーム潮|1|uncommon|A|burn:5|burn:8',
 'crossfire|Crossfire|十字砲火|2|uncommon|A|dmg:8,all:1,weak:1|dmg:11,all:1,weak:1',
 'sniper|Sniper Turret|狙撃砲塔|1|uncommon|A|dmg:11|dmg:15',
 'voltaic|Voltaic Arc|電弧|1|uncommon|A|dmg:6,energy:1|dmg:9,energy:1',
 'keel_breaker|Keel Breaker|竜骨砕き|2|uncommon|A|dmg:13,vuln:2,weak:1|dmg:18,vuln:2,weak:1',
 'storm_shells|Storm Shells|嵐の砲弾|2|uncommon|A|dmg:6,hits:2,burn:1|dmg:8,hits:2,burn:2',
 'boarding_axe|Boarding Axes|乗り込み斧|1|uncommon|A|dmg:8,heal:3|dmg:12,heal:4',
 // --- uncommon skills (12) ---
 'fortify|Fortify|要塞化|2|uncommon|S|shield:16|shield:22',
 'overdrive|Overdrive|オーバードライブ|1|uncommon|S|energy:2,ex:1|energy:2,draw:1,ex:1',
 'drydock|Field Drydock|野戦ドック|2|uncommon|S|heal:10,ex:1|heal:16,ex:1',
 'adaptive|Adaptive Armor|適応装甲|1|uncommon|S|shield:8,thorns:2|shield:11,thorns:3',
 'tailwind|Tailwind|追い風|1|uncommon|S|haste:2,draw:1|haste:3,draw:1',
 'battle_plan|Battle Plan|作戦計画|1|uncommon|S|draw:3|draw:4',
 'shield_wall|Shield Wall|盾の壁|2|uncommon|S|shield:12,retain:1|shield:17,retain:1',
 'counterfire|Counterfire|反撃砲火|1|uncommon|S|thorns:4|thorns:6',
 'medbay|Medbay Surge|医療区画|1|uncommon|S|regen:3,ex:1|regen:5,ex:1',
 'reroute|Reroute Power|電力再配分|0|uncommon|S|energy:1,draw:1|energy:1,draw:2',
 'decoy|Decoy Buoy|囮ブイ|1|uncommon|S|shield:10,weak:1,all:1|shield:14,weak:2,all:1',
 'war_chest|War Chest|軍資金|0|uncommon|S|gold:15,ex:1|gold:25,ex:1',
 // --- powers (10) ---
 'gun_drills|Gun Drills|砲術訓練|1|uncommon|P|str:1|str:2',
 'boiler|Boiler Room|ボイラー室|1|uncommon|P|haste:1,regen:1|haste:2,regen:1',
 'spiked_hull|Spiked Hull|棘の船体|1|common|P|thorns:2|thorns:3',
 'fire_control|Fire Control|射撃管制|2|rare|P|str:2,draw:1|str:3,draw:1',
 'reactor|Tide Reactor|潮汐炉|2|rare|P|haste:2,energy:1|haste:3,energy:1',
 'auto_repair|Auto-Repair Drones|自動修理ドローン|1|uncommon|P|regen:2|regen:3',
 'war_banner|War Banner|軍旗|1|common|P|str:1,shield:4|str:1,shield:8',
 'pressure_hull|Pressure Hull|耐圧殻|1|uncommon|P|shield:10,thorns:1|shield:14,thorns:2',
 'phoenix_coils|Phoenix Coils|不死鳥コイル|2|rare|P|regen:3,burn:2,all:1|regen:4,burn:3,all:1',
 'admiral|Admiral\'s Orders|提督の命令|1|rare|P|str:1,haste:1,draw:2|str:2,haste:1,draw:2',
 // --- rare (13) ---
 'doomsday|Doomsday Cannon|終末砲|3|rare|A|dmg:34,ex:1|dmg:45,ex:1',
 'tidal_wave|Tidal Wave|大津波|3|rare|A|dmg:20,all:1|dmg:27,all:1',
 'meteor|Meteor Strike|隕石落下|2|rare|A|dmg:22,burn:4|dmg:30,burn:5',
 'thousand_guns|Thousand Guns|千の砲門|3|rare|A|dmg:3,hits:6|dmg:4,hits:6',
 'shield_bash|Shield Bash|盾撃|1|rare|A|shieldDmg:1,shield:4|shieldDmg:1,shield:7',
 'mirror_sea|Mirror Sea|鏡の海|1|rare|S|doubleShield:1,ex:1|doubleShield:1,draw:1,ex:1',
 'second_wind|Second Wind|再起の風|0|rare|S|energy:2,draw:2,ex:1|energy:3,draw:2,ex:1',
 'grand_repair|Grand Repair|大修理|2|rare|S|heal:18,shield:8,ex:1|heal:26,shield:12,ex:1',
 'black_flag|Black Flag|黒旗|1|rare|S|weak:3,vuln:3,all:1,ex:1|weak:4,vuln:4,all:1,ex:1',
 'inferno|Inferno|業火|2|rare|A|burn:9,all:1|burn:13,all:1',
 'leviathan_call|Call the Leviathan|リヴァイアサン召喚|3|rare|A|dmg:26,weak:2,all:1,ex:1|dmg:34,weak:3,all:1,ex:1',
 'perfect_storm|Perfect Storm|完全な嵐|2|rare|A|dmg:5,hits:4,burn:1|dmg:6,hits:4,burn:2',
 'iron_tide|IRON TIDE|鉄の潮|2|rare|A|dmg:15,shield:15|dmg:20,shield:20'
];
var CARDS = CARD_ROWS.map(function(r){var p=r.split('|');return{
  id:p[0],en:p[1],ja:p[2],cost:+p[3],rarity:p[4],type:p[5],
  fx:parseFx(p[6]),upFx:parseFx(p[7])};});
var CARD_BY_ID={}; CARDS.forEach(function(c){CARD_BY_ID[c.id]=c;});

/* Enemy: id|EN|JA|hp|act|tier|moves  move=kind:value(xhits) kinds atk,def,buff(str),debuff(weak),vuln,burn,multi */
var ENEMY_ROWS=[
 'skiff|Pirate Skiff|海賊スキフ|28|1|normal|atk:6,atk:8,def:6',
 'gunboat|Rust Gunboat|錆びた砲艦|36|1|normal|atk:7,multi:3x2,def:8',
 'smuggler|Smuggler Brig|密輸ブリッグ|32|1|normal|atk:6,debuff:1,atk:9',
 'mine_layer|Mine Layer|機雷敷設艦|34|1|normal|burn:2,atk:6,def:10',
 'corsair|Corsair Sloop|私掠スループ|40|1|normal|multi:4x2,atk:8,buff:1',
 'barnacle|Barnacle Hulk|フジツボ廃船|48|1|normal|atk:9,def:12,atk:7',
 'frigate|Iron Frigate|鉄のフリゲート|58|2|normal|atk:10,multi:4x3,def:10',
 'sub|Silent Submarine|静寂の潜水艦|52|2|normal|atk:12,debuff:1,atk:9',
 'carrier|Drone Carrier|ドローン空母|56|2|normal|multi:3x3,buff:1,atk:10',
 'flame_ship|Flame Ship|火炎船|54|2|normal|burn:3,atk:9,multi:5x2',
 'warden|Harbor Warden|港の番人|66|2|normal|def:14,atk:11,vuln:1',
 'raider|Storm Raider|嵐の襲撃者|50|2|normal|multi:5x2,atk:8,buff:1',
 'dread_cruiser|Dread Cruiser|畏怖の巡洋艦|84|3|normal|atk:14,multi:5x3,def:14',
 'void_ship|Void Ship|虚空船|78|3|normal|debuff:2,atk:13,burn:3',
 'fortress|Floating Fortress|浮遊要塞|105|3|normal|def:18,atk:15,multi:6x2',
 'kraken|Kraken|クラーケン|92|3|normal|multi:6x3,atk:12,debuff:1',
 'ghost|Ghost Galleon|幽霊ガレオン|82|3|normal|atk:13,vuln:2,multi:7x2',
 'armada|Armada Vanguard|艦隊前衛|95|3|normal|buff:2,atk:14,def:12',
 'elite_twins|Twin Destroyers|双子駆逐艦|72|1|elite|multi:4x3,atk:10,buff:1',
 'elite_mortar|Mortar Barge|臼砲バージ|80|1|elite|atk:13,def:12,burn:2',
 'elite_reaper|Reaper Frigate|死神フリゲート|105|2|elite|atk:15,multi:6x2,debuff:1',
 'elite_furnace|Furnace Hulk|炉心廃船|118|2|elite|burn:4,atk:13,def:16',
 'elite_abyss|Abyssal Hunter|深淵の狩人|150|3|elite|multi:7x3,atk:17,vuln:1',
 'elite_titan|Titan Barge|巨人バージ|175|3|elite|atk:19,def:20,buff:2',
 'boss_leviathan|The Leviathan|リヴァイアサン|120|1|boss|atk:12,multi:5x3,buff:1,def:14',
 'boss_dread|Dreadnought Prime|ドレッドノート・プライム|185|2|boss|atk:16,multi:6x3,debuff:1,def:18',
 'boss_sovereign|Tide Sovereign|潮の君主|260|3|boss|atk:19,multi:7x3,burn:3,buff:1,def:20'
];
var ENEMIES=ENEMY_ROWS.map(function(r){var p=r.split('|');return{id:p[0],en:p[1],ja:p[2],hp:+p[3],act:+p[4],tier:p[5],
  moves:p[6].split(',').map(function(m){var kv=m.split(':');var v=kv[1];var hits=1;
    if(v.indexOf('x')>0){var s=v.split('x');v=s[0];hits=+s[1];}
    return{kind:kv[0],value:+v,hits:hits};})};});
var ENEMY_BY_ID={};ENEMIES.forEach(function(e){ENEMY_BY_ID[e.id]=e;});

/* Relic: id|EN|JA|rarity|key|value|descEN|descJA */
var RELIC_ROWS=[
 'brass_compass|Brass Compass|真鍮の羅針盤|common|startGold|40|Start each run with +40 gold.|ラン開始時に金貨+40。',
 'thick_hull|Thick Hull|厚い船体|common|maxHp|12|+12 max Hull.|最大船体+12。',
 'spare_sails|Spare Sails|予備の帆|common|shieldStart|6|Gain 6 Shield at the start of each battle.|戦闘開始時にシールド+6。',
 'powder_keg|Powder Keg|火薬樽|common|strengthStart|1|Gain 1 Strength at the start of each battle.|戦闘開始時に筋力+1。',
 'repair_kit|Repair Kit|修理キット|common|healAfter|3|Heal 3 after each battle.|戦闘後に3回復。',
 'gold_teeth|Gold Teeth|金の歯|common|goldBonus|25|+25% gold from battles.|戦闘の金貨+25%。',
 'merchant_flag|Merchant Flag|商人旗|common|shopDiscount|20|Shop prices are 20% lower.|ショップ価格20%引き。',
 'ember_core|Ember Core|残り火の核|uncommon|burnBonus|1|Your Burn applies +1 stack.|炎上付与+1。',
 'barbed_net|Barbed Net|棘の網|uncommon|thornsStart|2|Gain 2 Thorns at the start of each battle.|戦闘開始時に棘+2。',
 'tide_charm|Tide Charm|潮のお守り|uncommon|retainShield|50|Keep 50% of your Shield between turns.|ターン終了時にシールドの50%を保持。',
 'spyglass|Spyglass|望遠鏡|uncommon|drawFirst|2|Draw 2 extra cards on turn 1.|1ターン目に2枚多く引く。',
 'heavy_anchor|Heavy Anchor|重い錨|uncommon|maxHp|20|+20 max Hull.|最大船体+20。',
 'dock_tools|Dock Tools|ドック工具|uncommon|restHeal|50|Repair docks heal 50% more.|修理ドックの回復量+50%。',
 'lucky_coin|Lucky Coin|幸運のコイン|uncommon|rareChance|12|Card rewards are more likely to be rare.|カード報酬がレアになりやすい。',
 'storm_lantern|Storm Lantern|嵐のランタン|rare|energy|1|+1 Energy every turn.|毎ターンエネルギー+1。',
 'captain_hat|Captain\'s Hat|船長の帽子|rare|draw|1|Draw 1 extra card every turn.|毎ターン1枚多く引く。',
 'phoenix_flag|Phoenix Flag|不死鳥の旗|rare|revive|1|Once per run, survive lethal damage at 1 Hull.|ラン中1回、致命傷を船体1で耐える。',
 'war_drum|War Drum|戦太鼓|rare|strengthStart|2|Gain 2 Strength at the start of each battle.|戦闘開始時に筋力+2。',
 'aegis_core|Aegis Core|イージス核|rare|shieldStart|14|Gain 14 Shield at the start of each battle.|戦闘開始時にシールド+14。',
 'vampire_sail|Vampire Sail|吸血の帆|rare|healAfter|6|Heal 6 after each battle.|戦闘後に6回復。',
 'treasure_map|Treasure Map|宝の地図|uncommon|startGold|90|Start each run with +90 gold.|ラン開始時に金貨+90。',
 'iron_rations|Iron Rations|鉄の糧食|common|maxHp|8|+8 max Hull.|最大船体+8。',
 'signal_mirror|Signal Mirror|信号鏡|common|drawFirst|1|Draw 1 extra card on turn 1.|1ターン目に1枚多く引く。',
 'oil_slick|Oil Slick|油膜|uncommon|weakStart|1|All enemies start battles with 1 Weak.|敵全員が弱体1で戦闘開始。',
 'frost_keel|Frost Keel|霜の竜骨|uncommon|vulnStart|1|All enemies start battles with 1 Vulnerable.|敵全員が脆弱1で戦闘開始。',
 'salvage_crane|Salvage Crane|回収クレーン|rare|goldBonus|50|+50% gold from battles.|戦闘の金貨+50%。',
 'tide_crown|Tide Crown|潮の王冠|rare|energyFirst|2|Gain 2 Energy on turn 1.|1ターン目にエネルギー+2。'
];
var RELICS=RELIC_ROWS.map(function(r){var p=r.split('|');return{id:p[0],en:p[1],ja:p[2],rarity:p[3],key:p[4],value:+p[5],descEn:p[6],descJa:p[7]};});
var RELIC_BY_ID={};RELICS.forEach(function(r){RELIC_BY_ID[r.id]=r;});

var FLAGSHIPS=[
 {id:'aegis',en:'Aegis Cruiser',ja:'イージス巡洋艦',hp:72,unlock:0,passive:'shieldStart:5',
  descEn:'Balanced flagship. Starts each battle with 5 Shield.',descJa:'バランス型旗艦。戦闘開始時にシールド5。',
  deck:['strike','strike','strike','strike','guard','guard','guard','aegis_wall','broadside','bulkhead']},
 {id:'ember',en:'Ember Corsair',ja:'残り火のコルセア',hp:66,unlock:60,passive:'burnBonus:1',
  descEn:'Aggressive flagship. Your Burn applies +1 stack.',descJa:'攻撃型旗艦。炎上付与+1。',
  deck:['strike','strike','strike','guard','guard','ember_shell','ember_shell','incendiary','flak','full_speed']},
 {id:'carrier',en:'Void Carrier',ja:'虚空空母',hp:72,unlock:150,passive:'drawFirst:2',
  descEn:'Drone flagship. Draw 2 extra cards on turn 1.',descJa:'ドローン旗艦。1ターン目に2枚多く引く。',
  deck:['strike','strike','guard','guard','guard','drone_swarm','drone_swarm','recon','evasive','wave_cutter']}
];

/* Events: choices fx keys gold,hpLoss,heal,maxHp,card,relic,remove,upgrade,salvage,costGold */
function ev(id,en,ja,textEn,textJa,choices){return{id:id,en:en,ja:ja,textEn:textEn,textJa:textJa,choices:choices};}
function ch(en,ja,fx){return{en:en,ja:ja,fx:fx};}
var EVENTS=[
 ev('wreck','Floating Wreck','漂流する難破船','A wreck drifts by, cargo still lashed to its deck.','甲板に荷物を残した難破船が漂っている。',
   [ch('Salvage the cargo (+55 gold)','荷物を回収する（金貨+55）',{gold:55}),
    ch('Search the cabin (random card)','船室を探す（ランダムカード）',{card:1}),
    ch('Sail on (+8 Hull)','航行を続ける（船体+8）',{heal:8})]),
 ev('shrine','Tide Shrine','潮の祠','A shrine of shells hums with the tide.','貝殻の祠が潮とともに鳴っている。',
   [ch('Offer 40 gold (random relic)','金貨40を捧げる（ランダムモジュール）',{costGold:40,relic:1}),
    ch('Pray (+6 max Hull)','祈る（最大船体+6）',{maxHp:6}),
    ch('Leave','立ち去る',{})]),
 ev('storm','Sudden Storm','突然の嵐','Black clouds swallow the horizon.','黒い雲が水平線を呑み込む。',
   [ch('Ride it out (-8 Hull, +70 gold)','乗り切る（船体-8、金貨+70）',{hpLoss:8,gold:70}),
    ch('Anchor and repair (+12 Hull)','錨を下ろして修理（船体+12）',{heal:12}),
    ch('Outrun it (upgrade a random card)','振り切る（ランダムカード強化）',{upgrade:1})]),
 ev('merchant','Drifting Merchant','漂流商人','A merchant rows over with a hopeful grin.','商人が期待に満ちた笑顔で漕いでくる。',
   [ch('Buy supplies for 35 gold (+16 Hull)','金貨35で物資を買う（船体+16）',{costGold:35,heal:16}),
    ch('Sell scrap (+45 gold)','スクラップを売る（金貨+45）',{gold:45}),
    ch('Trade charts (remove a card)','海図を交換する（カード1枚削除）',{remove:1})]),
 ev('whale','The Great Whale','大クジラ','A whale surfaces beside your hull, singing.','クジラが船体脇に浮上し、歌っている。',
   [ch('Listen (+10 max Hull)','耳を澄ます（最大船体+10）',{maxHp:10}),
    ch('Follow it (+60 gold)','後を追う（金貨+60）',{gold:60}),
    ch('Feed it (heal fully is too much: +20 Hull)','餌をやる（船体+20）',{heal:20})]),
 ev('ghost_crew','Ghost Crew','幽霊船員','Translucent sailors offer to drill your gunners.','半透明の船員が砲手の訓練を申し出る。',
   [ch('Accept the drill (upgrade a random card)','訓練を受ける（ランダムカード強化）',{upgrade:1}),
    ch('Ask for treasure (+50 gold)','宝を聞く（金貨+50）',{gold:50}),
    ch('Banish them (random card)','追い払う（ランダムカード）',{card:1})]),
 ev('reef','Crystal Reef','水晶の岩礁','Crystals glow beneath clear water.','澄んだ水の下で水晶が光る。',
   [ch('Mine crystals (-6 Hull, +85 gold)','水晶を採る（船体-6、金貨+85）',{hpLoss:6,gold:85}),
    ch('Harvest gently (+40 gold)','丁寧に採る（金貨+40）',{gold:40}),
    ch('Study them (random relic, -10 Hull)','研究する（ランダムモジュール、船体-10）',{relic:1,hpLoss:10})]),
 ev('lighthouse','Dark Lighthouse','暗い灯台','The lighthouse keeper begs for lamp oil.','灯台守がランプ油を乞うている。',
   [ch('Give 25 gold (upgrade a random card)','金貨25を渡す（ランダムカード強化）',{costGold:25,upgrade:1}),
    ch('Climb and look (random card)','登って眺める（ランダムカード）',{card:1}),
    ch('Rest below (+14 Hull)','下で休む（船体+14）',{heal:14})]),
 ev('mutiny','Restless Crew','不穏な船員','The crew mutters about the long voyage.','船員たちが長い航海に不満を漏らす。',
   [ch('Pay a bonus of 40 gold (+18 Hull)','金貨40の手当（船体+18）',{costGold:40,heal:18}),
    ch('Give a speech (remove a card)','演説する（カード1枚削除）',{remove:1}),
    ch('Work them harder (-5 Hull, +65 gold)','働かせる（船体-5、金貨+65）',{hpLoss:5,gold:65})]),
 ev('kraken_egg','Strange Egg','奇妙な卵','A huge egg pulses in a tide pool.','潮だまりで巨大な卵が脈打つ。',
   [ch('Take it (random relic)','持ち帰る（ランダムモジュール）',{relic:1}),
    ch('Sell it (+75 gold)','売る（金貨+75）',{gold:75}),
    ch('Leave it (+6 max Hull)','置いていく（最大船体+6）',{maxHp:6})]),
 ev('fog','Silver Fog','銀の霧','Fog that smells of coins rolls in.','金貨の匂いの霧が押し寄せる。',
   [ch('Sail blind (-7 Hull, random card)','盲航する（船体-7、ランダムカード）',{hpLoss:7,card:1}),
    ch('Wait it out (+10 Hull)','やり過ごす（船体+10）',{heal:10}),
    ch('Ring the bell (+35 gold)','鐘を鳴らす（金貨+35）',{gold:35})]),
 ev('arena','Floating Arena','浮遊闘技場','Fighters bet on your next broadside.','闘士たちが次の舷側砲に賭けている。',
   [ch('Show off (-9 Hull, +95 gold)','見せつける（船体-9、金貨+95）',{hpLoss:9,gold:95}),
    ch('Bet safely (+45 gold)','堅く賭ける（金貨+45）',{gold:45}),
    ch('Recruit a fighter (random card)','闘士を雇う（ランダムカード）',{card:1})]),
 ev('library','Sunken Library','沈んだ図書館','Books float in a glass dome under the waves.','波の下、ガラスドームに本が浮かぶ。',
   [ch('Read tactics (upgrade a random card)','戦術書を読む（ランダムカード強化）',{upgrade:1}),
    ch('Read history (+8 max Hull)','歴史書を読む（最大船体+8）',{maxHp:8}),
    ch('Take a manual (random card)','手引書を持ち帰る（ランダムカード）',{card:1})]),
 ev('forge','Volcano Forge','火山の鍛冶場','A forge glows on a black island.','黒い島で鍛冶場が赤く光る。',
   [ch('Reforge a card for 30 gold (upgrade)','金貨30で鍛え直す（強化）',{costGold:30,upgrade:1}),
    ch('Plate the hull (+12 max Hull)','船体を補強（最大船体+12）',{maxHp:12}),
    ch('Melt scrap (+55 gold)','スクラップを溶かす（金貨+55）',{gold:55})])
];

/* Achievements: stat key + threshold. Stats come from meta.lifetime merged with run stats. */
var ACH_ROWS=[
 'first_battle|First Blood|初陣|battlesWon|1','wins10|Seasoned Captain|歴戦の船長|battlesWon|10',
 'wins50|Sea Legend|海の伝説|battlesWon|50','wins150|Tide Conqueror|潮の征服者|battlesWon|150',
 'elite1|Elite Hunter|エリート狩り|elitesWon|1','elite10|Elite Bane|エリートの天敵|elitesWon|10',
 'boss1|Leviathan Slayer|リヴァイアサン討伐|bossesWon|1','boss3|Sovereign\'s End|君主の終焉|bossesWon|3',
 'run_win1|Iron Tide|鉄の潮|runsWon|1','run_win5|Five Voyages|五つの航海|runsWon|5',
 'runs10|Persistent|不屈|runsStarted|10','runs30|Old Salt|古参の船乗り|runsStarted|30',
 'cards100|Card Shark|カードの達人|cardsPlayed|100','cards500|Deck Master|デッキマスター|cardsPlayed|500',
 'cards1500|Grand Admiral|大提督|cardsPlayed|1500','dmg1000|Heavy Hitter|重砲|damageDealt|1000',
 'dmg10000|Fleet Breaker|艦隊破壊者|damageDealt|10000','gold1000|Treasure Hunter|宝探し|goldEarned|1000',
 'gold5000|Rich Captain|裕福な船長|goldEarned|5000','relics5|Collector|収集家|relicsOwnedMax|5',
 'relics10|Curator|学芸員|relicsOwnedMax|10','deck20|Big Deck|大デッキ|deckSizeMax|20',
 'deck30|Floating Arsenal|浮遊兵器庫|deckSizeMax|30','act2|Into the Deep|深海へ|actReached|2',
 'act3|The Final Sea|最後の海|actReached|3','daily1|Daily Sailor|デイリー船乗り|dailyRuns|1',
 'daily7|Week of Tides|一週間の潮|dailyRuns|7','burn50|Arsonist|放火魔|burnApplied|50',
 'shield200|Iron Wall|鉄壁|shieldGained|200','heal100|Shipwright|船大工|healed|100',
 'upgrades10|Refined Fleet|精錬された艦隊|cardsUpgraded|10','salvage500|Salvager|回収業者|salvageEarned|500'
];
var ACHIEVEMENTS=ACH_ROWS.map(function(r){var p=r.split('|');return{id:p[0],en:p[1],ja:p[2],stat:p[3],need:+p[4]};});

var META_UPGRADES=[
 {id:'hull',en:'Reinforced Hull',ja:'補強船体',descEn:'+4 max Hull per level (max 5).',descJa:'最大船体+4/レベル（最大5）。',max:5,baseCost:40},
 {id:'purse',en:'Deep Purse',ja:'深い財布',descEn:'+15 starting gold per level (max 5).',descJa:'開始金貨+15/レベル（最大5）。',max:5,baseCost:30},
 {id:'charts',en:'Better Charts',ja:'良い海図',descEn:'Card rewards offer +1 choice at level 1 (max 1).',descJa:'カード報酬の選択肢+1（最大1）。',max:1,baseCost:120},
 {id:'rations',en:'Hardtack',ja:'乾パン',descEn:'Heal 2 more after battles per level (max 3).',descJa:'戦闘後回復+2/レベル（最大3）。',max:3,baseCost:50},
 {id:'lookout',en:'Sharp Lookout',ja:'鋭い見張り',descEn:'Draw 1 extra card on turn 1 (max 1).',descJa:'1ターン目に1枚多く引く（最大1）。',max:1,baseCost:100}
];

var DATA={CARDS:CARDS,CARD_BY_ID:CARD_BY_ID,ENEMIES:ENEMIES,ENEMY_BY_ID:ENEMY_BY_ID,
 RELICS:RELICS,RELIC_BY_ID:RELIC_BY_ID,FLAGSHIPS:FLAGSHIPS,EVENTS:EVENTS,
 ACHIEVEMENTS:ACHIEVEMENTS,META_UPGRADES:META_UPGRADES,parseFx:parseFx};
if(typeof module!=='undefined'&&module.exports)module.exports=DATA;
root.IT_DATA=DATA;
})(typeof window!=='undefined'?window:globalThis);
