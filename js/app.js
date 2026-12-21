/* IRON TIDE app: screens, rendering, input. Logic lives in logic.js. */
(function () {
'use strict';
var D=window.IT_DATA, L=window.IT_LOGIC, I=window.IT_I18N;
var SAVE_KEY='iron-tide-save-v1';
var meta=loadMeta();
var screen='home';           /* home|ships|map|battle|reward|shop|rest|event|meta|stats|ach|settings|result */
var pendingDaily=false, selectedShip='aegis';
var battle=null, battleNode=null, selectedCard=-1;
var reward=null, shop=null, eventState=null, restMode=null;
var resultInfo=null, animFx=[];
var audioCtx=null;

function loadMeta(){
  try{var raw=localStorage.getItem(SAVE_KEY);if(raw)return L.sanitizeMeta(JSON.parse(raw));}catch(e){}
  return L.sanitizeMeta(null);
}
function save(){try{localStorage.setItem(SAVE_KEY,JSON.stringify(meta));}catch(e){}}
function lang(){return meta.settings.lang;}
function t(key,vars){var s=I.STR[lang()][key];if(s==null)return key;return typeof s==='string'?I.fmt(s,vars):s;}
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function nameOf(obj){return lang()==='ja'?obj.ja:obj.en;}
function run(){return meta.run;}
function bonuses(){var r=run();return r?L.computeBonuses(r.relics,r.flagship,meta.metaUpgrades):{};}

/* ---------- sound (WebAudio, off by default) ---------- */
function beep(freq,dur,type){
  if(!meta.settings.sound)return;
  try{
    if(!audioCtx)audioCtx=new (window.AudioContext||window.webkitAudioContext)();
    var o=audioCtx.createOscillator(),g=audioCtx.createGain();
    o.type=type||'sine';o.frequency.value=freq;
    g.gain.setValueAtTime(0.12,audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001,audioCtx.currentTime+(dur||0.15));
    o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+(dur||0.15));
  }catch(e){}
}
function sfx(kind){
  if(kind==='play')beep(520,0.12,'triangle');
  else if(kind==='hit'){beep(160,0.18,'sawtooth');beep(90,0.22,'square');}
  else if(kind==='shield')beep(340,0.14,'sine');
  else if(kind==='win'){[523,659,784,1046].forEach(function(f,i){setTimeout(function(){beep(f,0.22,'triangle');},i*130);});}
  else if(kind==='lose'){[392,330,262,196].forEach(function(f,i){setTimeout(function(){beep(f,0.26,'triangle');},i*160);});}
  else if(kind==='coin'){beep(988,0.09,'square');setTimeout(function(){beep(1319,0.14,'square');},80);}
  else beep(440,0.1,'sine');
}

/* ---------- toast & modal ---------- */
function toast(msg){
  var zone=document.getElementById('toast-zone');
  var el=document.createElement('div');el.className='toast';el.textContent=msg;
  zone.appendChild(el);setTimeout(function(){el.remove();},3400);
}
function openModal(html){
  var root=document.getElementById('modal-root');
  root.innerHTML='<div class="modal-back"><div class="modal" role="dialog" aria-modal="true">'+html+'</div></div>';
  root.querySelector('.modal-back').addEventListener('click',function(e){if(e.target===e.currentTarget)closeModal();});
}
function closeModal(){document.getElementById('modal-root').innerHTML='';}
function showTutorial(){
  openModal('<h2>'+t('tutorialTitle')+'</h2>'+t('tutorialBody')+
    '<p class="muted">'+t('keyboardHint')+'</p>'+
    '<div class="center mt"><button class="btn primary small" id="m-close">'+t('close')+'</button></div>');
  document.getElementById('m-close').onclick=function(){meta.tutorialSeen=true;save();closeModal();};
}

/* ---------- SVG art ---------- */
var HULLS=['#7a4a21','#5b3a8c','#8c2f16','#1d5c4d','#274b73','#6d213c','#4a4a55','#7a5410'];
var SAILS=['#e8e2d0','#d8b8ff','#ffb59d','#b8ffd9','#a9d1ff','#ffc4d6','#cfd8e3','#ffe9a8'];
function shipSVG(seedKey,big){
  var h=L.hashSeed(seedKey);
  var hull=HULLS[h%HULLS.length],sail=SAILS[(h>>3)%SAILS.length],accent=SAILS[(h>>6)%SAILS.length];
  var stripes=(h>>9)%3;
  var stripeSvg='';
  for(var i=0;i<stripes;i++)stripeSvg+='<rect x="'+(52+i*30)+'" y="66" width="14" height="14" fill="'+accent+'" opacity="0.85"/>';
  return '<svg viewBox="0 0 200 120" aria-hidden="true">'+
   '<path d="M100 8 L100 66" stroke="#3a2a18" stroke-width="5"/>'+
   '<path d="M104 12 L150 52 L104 52 Z" fill="'+sail+'"/>'+
   '<path d="M96 18 L58 54 L96 54 Z" fill="'+accent+'" opacity="0.9"/>'+
   '<path d="M100 8 L126 14 L100 22 Z" fill="#c22e2e"/>'+
   '<rect x="76" y="56" width="48" height="20" rx="4" fill="'+hull+'" stroke="#2c1c0c" stroke-width="2"/>'+
   '<circle cx="88" cy="66" r="5" fill="#1a1a22"/><circle cx="104" cy="66" r="5" fill="#1a1a22"/><circle cx="120" cy="66" r="5" fill="#1a1a22"/>'+
   '<path d="M22 78 L178 78 L158 108 L44 108 Z" fill="'+hull+'" stroke="#2c1c0c" stroke-width="2.5"/>'+stripeSvg+
   '<rect x="30" y="72" width="140" height="8" rx="3" fill="#e8b34b"/>'+
   (big?'<path d="M84 56 L92 38 L100 50 L108 38 L116 56 Z" fill="#e8b34b" stroke="#7a5410" stroke-width="2"/>':'')+
   '<path d="M8 112 Q30 104 52 112 T96 112 T140 112 T184 112" fill="none" stroke="#5ea8e0" stroke-width="4" stroke-linecap="round"/>'+
   '</svg>';
}
function flagshipSVG(id){
  var colors={aegis:'#2b6cb0',ember:'#c24a1e',carrier:'#5b3a8c'};
  var extra=id==='ember'?'<path d="M150 30 Q166 52 150 74 Q136 52 150 30" fill="#e4572e"/><path d="M150 44 Q160 58 150 70 Q141 58 150 44" fill="#f6d488"/>'
    :id==='carrier'?'<circle cx="152" cy="34" r="9" fill="#9b5de5"/><circle cx="170" cy="52" r="7" fill="#c39bff"/><circle cx="140" cy="56" r="6" fill="#7a4ad0"/>'
    :'<path d="M146 26 L168 34 L168 54 Q168 72 146 82 Q124 72 124 54 L124 34 Z" fill="#3d8bfd" stroke="#a9d1ff" stroke-width="3"/>';
  return '<svg viewBox="0 0 200 120" aria-hidden="true">'+
   '<path d="M92 8 L92 66" stroke="#3a2a18" stroke-width="5"/>'+
   '<path d="M96 12 L140 52 L96 52 Z" fill="#fdf6e0"/>'+
   '<path d="M88 18 L52 54 L88 54 Z" fill="#dbeafe"/>'+
   '<path d="M92 8 L118 14 L92 22 Z" fill="#e8b34b"/>'+extra+
   '<rect x="68" y="56" width="48" height="20" rx="4" fill="'+colors[id]+'" stroke="#14263c" stroke-width="2"/>'+
   '<circle cx="80" cy="66" r="5" fill="#10131c"/><circle cx="96" cy="66" r="5" fill="#10131c"/><circle cx="112" cy="66" r="5" fill="#10131c"/>'+
   '<path d="M16 78 L172 78 L152 108 L38 108 Z" fill="'+colors[id]+'" stroke="#14263c" stroke-width="2.5"/>'+
   '<rect x="24" y="72" width="140" height="8" rx="3" fill="#e8b34b"/>'+
   '<path d="M4 112 Q28 104 52 112 T100 112 T148 112 T192 112" fill="none" stroke="#5ea8e0" stroke-width="4" stroke-linecap="round"/>'+
   '</svg>';
}
function cardArt(card,fx){
  var inner;
  if(fx.burn&&!fx.dmg)inner='<path d="M48 4 Q66 26 58 42 Q52 52 40 50 Q24 46 30 28 Q34 16 48 4" fill="#e4572e"/><path d="M47 22 Q56 34 50 44 Q42 48 38 38 Q38 28 47 22" fill="#f6d488"/>';
  else if(fx.shield||fx.doubleShield)inner='<path d="M48 4 L76 14 L76 32 Q76 48 48 54 Q20 48 20 32 L20 14 Z" fill="#3d8bfd" stroke="#1d4e7e" stroke-width="3"/><path d="M48 12 L48 46" stroke="#a9d1ff" stroke-width="4"/>';
  else if(fx.heal||fx.regen)inner='<rect x="40" y="8" width="16" height="40" rx="3" fill="#57cc99"/><rect x="28" y="20" width="40" height="16" rx="3" fill="#57cc99"/>';
  else if(fx.energy||fx.haste)inner='<path d="M54 2 L26 32 L44 32 L38 54 L72 22 L52 22 Z" fill="#e8b34b" stroke="#8a5f0c" stroke-width="2.5"/>';
  else if(fx.draw)inner='<rect x="18" y="12" width="30" height="42" rx="4" fill="#fdf6e0" stroke="#8a6d2f" stroke-width="3" transform="rotate(-10 33 33)"/><rect x="46" y="10" width="30" height="42" rx="4" fill="#fff" stroke="#8a6d2f" stroke-width="3" transform="rotate(9 61 31)"/>';
  else if(card.type==='P')inner='<path d="M48 6 L58 20 L74 16 L70 32 L84 40 L70 48 L74 54 L22 54 L26 48 L12 40 L26 32 L22 16 L38 20 Z" fill="#9b5de5" stroke="#5b3a8c" stroke-width="2.5"/><circle cx="48" cy="34" r="9" fill="#e9dcff"/>';
  else if(fx.hits>1)inner='<circle cx="26" cy="20" r="9" fill="#333"/><circle cx="52" cy="14" r="9" fill="#333"/><circle cx="72" cy="28" r="9" fill="#333"/><path d="M14 44 Q48 30 86 46" stroke="#e4572e" stroke-width="4" fill="none"/>';
  else if(fx.dmg)inner='<rect x="14" y="30" width="52" height="15" rx="6" fill="#333a45"/><circle cx="76" cy="24" r="11" fill="#1a1a22"/><path d="M66 34 L88 16 L82 38 Z" fill="#e8b34b"/>';
  else inner='<circle cx="48" cy="28" r="20" fill="#2ec4b6"/><path d="M48 12 L56 28 L48 44 L40 28 Z" fill="#e0fffa"/>';
  return '<svg viewBox="0 0 96 56" aria-hidden="true">'+inner+'</svg>';
}

/* ---------- shared bits ---------- */
function cardHTML(inst,opts){
  opts=opts||{};
  var card=D.CARD_BY_ID[inst.id],fx=inst.up?card.upFx:card.fx;
  var cls='card rarity-'+card.rarity+(opts.static?' static':'')+(opts.selected?' selected':'')+(opts.unplayable?' unplayable':'');
  return '<button type="button" class="'+cls+'" '+(opts.attrs||'')+'>'+
    '<span class="cost">'+card.cost+'</span>'+
    '<div class="cname">'+esc(nameOf(card))+(inst.up?' +':'')+'</div>'+
    '<div class="ctype">'+t('type'+card.type)+' · '+t('rarity'+card.rarity.charAt(0).toUpperCase()+card.rarity.slice(1))+'</div>'+
    '<div class="cart">'+cardArt(card,fx)+'</div>'+
    '<div class="cdesc">'+esc(I.cardDesc(fx,lang()))+'</div>'+
    (opts.keyHint?'<span class="key-hint">'+opts.keyHint+'</span>':'')+
    '</button>';
}
function statusChips(status){
  var map=[['burn','statusBurn'],['weak','statusWeak'],['vuln','statusVuln'],['str','statusStr'],
           ['regen','statusRegen'],['haste','statusHaste'],['thorns','statusThorns']];
  var out='';
  map.forEach(function(pair){if(status[pair[0]]>0)
    out+='<span class="status-chip st-'+pair[0]+'">'+t(pair[1])+' '+status[pair[0]]+'</span>';});
  return out;
}
function relicChips(ids){
  if(!ids.length)return '<span class="muted">—</span>';
  return '<div class="relic-row">'+ids.map(function(id){var r=D.RELIC_BY_ID[id];
    return '<span class="relic-chip"><b>'+esc(nameOf(r))+'</b><small>'+esc(lang()==='ja'?r.descJa:r.descEn)+'</small></span>';}).join('')+'</div>';
}
function updateHUD(){
  var hud=document.getElementById('hud'),r=run();
  document.getElementById('brand-sub').textContent=t('subtitle');
  document.getElementById('btn-lang').textContent=lang()==='en'?'日本語':'English';
  document.getElementById('btn-sound').textContent=meta.settings.sound?'🔊':'🔇';
  document.getElementById('btn-sound').setAttribute('aria-pressed',meta.settings.sound?'true':'false');
  document.getElementById('link-more').textContent=t('moreGames');
  document.getElementById('footer-more').textContent=t('moreGames');
  document.getElementById('footer-hint').textContent=t('keyboardHint');
  document.documentElement.lang=lang();
  if(r&&screen!=='home'){
    hud.hidden=false;
    var dispHp=(screen==='battle'&&battle)?battle.player.hp:r.hp;
    var dispMax=(screen==='battle'&&battle)?battle.player.maxHp:r.maxHp;
    hud.innerHTML='<span class="stat">❤ <b>'+dispHp+'/'+dispMax+'</b></span>'+
      '<span class="stat">🪙 <b>'+r.gold+'</b></span>'+
      '<span class="stat">'+t('act')+' <b>'+r.act+'/3</b></span>'+
      '<span class="stat">⚙ <b>'+meta.salvage+'</b></span>'+
      '<button class="chip-btn" id="hud-deck" type="button">'+t('viewDeck')+' ('+r.deck.length+')</button>';
    document.getElementById('hud-deck').onclick=showDeck;
  }else hud.hidden=true;
}
function showDeck(){
  var r=run();if(!r)return;
  var counts={};
  r.deck.forEach(function(c){var k=c.id+(c.up?'+':'');counts[k]=(counts[k]||0)+1;});
  var chips=Object.keys(counts).sort().map(function(k){
    var up=k.endsWith('+'),id=up?k.slice(0,-1):k;
    return '<span class="deck-chip'+(up?' up':'')+'">'+esc(nameOf(D.CARD_BY_ID[id]))+(up?' +':'')+' ×'+counts[k]+'</span>';
  }).join('');
  openModal('<h2>'+t('deck')+' ('+r.deck.length+')</h2><div class="deck-list">'+chips+'</div>'+
    '<h3>'+t('relics')+'</h3>'+relicChips(r.relics)+
    '<div class="center mt"><button class="btn small" id="m-close">'+t('close')+'</button></div>');
  document.getElementById('m-close').onclick=closeModal;
}
function mergedStats(){
  var out={},r=run();
  var maxKeys={relicsOwnedMax:1,deckSizeMax:1,actReached:1};
  Object.keys(meta.lifetime).forEach(function(k){out[k]=meta.lifetime[k];});
  if(r)Object.keys(r.stats).forEach(function(k){
    out[k]=maxKeys[k]?Math.max(out[k]||0,r.stats[k]):(out[k]||0)+r.stats[k];});
  return out;
}
function checkAchievements(){
  var fresh=L.checkAchievements(mergedStats(),meta.achievements);
  fresh.forEach(function(id){
    meta.achievements.push(id);
    var a=D.ACHIEVEMENTS.filter(function(x){return x.id===id;})[0];
    toast('🏆 '+t('unlockedAch',{name:nameOf(a)}));sfx('coin');
  });
  if(fresh.length)save();
}

/* ---------- screens ---------- */
var app=document.getElementById('app');
var lastScreen=null;
function render(){
  updateHUD();
  ({home:renderHome,ships:renderShips,map:renderMap,battle:renderBattle,reward:renderReward,
    shop:renderShop,rest:renderRest,event:renderEvent,meta:renderMeta,stats:renderStats,
    ach:renderAch,settings:renderSettings,result:renderResult}[screen]||renderHome)();
  if(screen!==lastScreen){window.scrollTo(0,0);lastScreen=screen;}
}
function renderHome(){
  var r=run();
  app.innerHTML='<h1 class="hero">IRON TIDE</h1>'+
   '<p class="hero-sub">'+t('subtitle')+'</p>'+
   '<div class="hero-ship">'+flagshipSVG('aegis')+'</div>'+
   '<p class="hero-tag">'+t('tagline')+'</p>'+
   '<div class="menu">'+
   (r?'<button class="btn primary" id="m-continue">'+t('continueRun')+' — '+t('act')+' '+r.act+' · ❤ '+r.hp+'/'+r.maxHp+'</button>':'')+
   '<button class="btn'+(r?'':' primary')+'" id="m-new">'+t('newRun')+'</button>'+
   '<button class="btn" id="m-daily">'+t('dailyRun')+' <small>('+esc(L.dailySeed())+')</small></button>'+
   '<div class="menu-row">'+
     '<button class="btn small" id="m-meta">'+t('metaShop')+' (⚙ '+meta.salvage+')</button>'+
     '<button class="btn small" id="m-ach">'+t('achievements')+' ('+meta.achievements.length+'/'+D.ACHIEVEMENTS.length+')</button>'+
     '<button class="btn small" id="m-stats">'+t('stats')+'</button>'+
     '<button class="btn small" id="m-settings">'+t('settings')+'</button>'+
   '</div>'+
   '<button class="btn small" id="m-how">'+t('howTo')+'</button>'+
   '</div>';
  if(r)document.getElementById('m-continue').onclick=function(){screen='map';render();};
  document.getElementById('m-new').onclick=function(){pendingDaily=false;screen='ships';render();};
  document.getElementById('m-daily').onclick=function(){pendingDaily=true;screen='ships';render();};
  document.getElementById('m-meta').onclick=function(){screen='meta';render();};
  document.getElementById('m-ach').onclick=function(){screen='ach';render();};
  document.getElementById('m-stats').onclick=function(){screen='stats';render();};
  document.getElementById('m-settings').onclick=function(){screen='settings';render();};
  document.getElementById('m-how').onclick=showTutorial;
}
function renderShips(){
  var seedVal=pendingDaily?L.dailySeed():'';
  app.innerHTML='<div class="panel"><h2>'+t('chooseShip')+(pendingDaily?' — '+t('dailyRun'):'')+'</h2>'+
   '<div class="grid ships">'+D.FLAGSHIPS.map(function(ship){
     var unlocked=meta.unlockedShips.indexOf(ship.id)>=0;
     return '<div class="ship-card'+(selectedShip===ship.id?' selected':'')+(unlocked?'':' locked')+'" data-ship="'+ship.id+'" role="button" tabindex="0">'+
       flagshipSVG(ship.id)+'<h3>'+esc(nameOf(ship))+'</h3>'+
       '<p>❤ '+ship.hp+' · '+t('deck')+' '+ship.deck.length+'</p>'+
       '<p>'+esc(lang()==='ja'?ship.descJa:ship.descEn)+'</p>'+
       (unlocked?'':'<p><b>🔒 '+t('locked')+' — ⚙ '+ship.unlock+' '+t('salvage')+'</b></p>'+
         '<button class="btn small" data-unlock="'+ship.id+'" '+(meta.salvage>=ship.unlock?'':'disabled')+'>'+t('unlock')+'</button>')+
       '</div>';
   }).join('')+'</div>'+
   '<div class="center mt">'+
     (pendingDaily?'<p class="muted">'+t('dailySeedLabel')+': <b>'+esc(seedVal)+'</b></p>'
                  :'<input type="text" id="seed-input" placeholder="'+t('seedPlaceholder')+'" maxlength="40">')+
     '<div class="menu-row mt"><button class="btn" id="s-back">'+t('back')+'</button>'+
     '<button class="btn primary" id="s-start">'+t('start')+'</button></div>'+
   '</div></div>';
  app.querySelectorAll('[data-ship]').forEach(function(el){
    el.onclick=function(e){
      if(e.target.hasAttribute('data-unlock'))return;
      var id=el.getAttribute('data-ship');
      if(meta.unlockedShips.indexOf(id)>=0){selectedShip=id;sfx('click');render();}
    };
  });
  app.querySelectorAll('[data-unlock]').forEach(function(el){
    el.onclick=function(){
      var ship=D.FLAGSHIPS.filter(function(f){return f.id===el.getAttribute('data-unlock');})[0];
      if(meta.salvage>=ship.unlock){meta.salvage-=ship.unlock;meta.unlockedShips.push(ship.id);
        selectedShip=ship.id;save();sfx('coin');render();}
    };
  });
  document.getElementById('s-back').onclick=function(){screen='home';render();};
  document.getElementById('s-start').onclick=function(){
    if(meta.unlockedShips.indexOf(selectedShip)<0)selectedShip='aegis';
    if(run()&&!confirm(t('confirmAbandon')))return;
    if(run())finishRun(false,true);
    var seed=pendingDaily?L.dailySeed():(document.getElementById('seed-input').value.trim()||('tide-'+Math.floor(Math.random()*1e9)));
    meta.run=L.newRun({flagship:selectedShip,seed:seed,daily:pendingDaily,metaUpgrades:meta.metaUpgrades});
    meta.lifetime.runsStarted++;if(pendingDaily)meta.lifetime.dailyRuns++;
    save();checkAchievements();screen='map';sfx('win');render();
  };
}
function availableNodes(){
  var r=run();if(!r)return[];
  if(!r.currentNode)return[r.map.startId];
  var cur=L.nodeById(r.map,r.currentNode);
  return cur?cur.next:[];
}
var NODE_ICON={battle:'⚔',elite:'★',boss:'☠',event:'?',shop:'🪙',rest:'⚓'};
var NODE_COLOR={battle:'#2b6cb0',elite:'#7a4ad0',boss:'#c22e2e',event:'#2e9e8c',shop:'#c98f1f',rest:'#1e9e6a'};
function renderMap(){
  var r=run();if(!r){screen='home';render();return;}
  var avail=availableNodes();
  var W=880,H=430,padX=80,padY=60;
  function pos(n){
    var layerNodes=r.map.nodes.filter(function(m){return m.layer===n.layer;});
    var x=padX+n.layer*((W-padX*2)/5);
    var y=layerNodes.length===1?H/2:padY+n.index*((H-padY*2)/(layerNodes.length-1));
    return{x:x,y:y};
  }
  var edges='',circles='';
  r.map.nodes.forEach(function(n){
    var p=pos(n);
    n.next.forEach(function(nid){
      var q=pos(L.nodeById(r.map,nid));
      var taken=r.visited.indexOf(n.id)>=0&&r.visited.indexOf(nid)>=0;
      edges+='<line class="map-edge'+(taken?' taken':'')+'" x1="'+p.x+'" y1="'+p.y+'" x2="'+q.x+'" y2="'+q.y+'"/>';
    });
  });
  r.map.nodes.forEach(function(n){
    var p=pos(n);
    var cls='map-node'+(avail.indexOf(n.id)>=0?' available':'')+
      (r.visited.indexOf(n.id)>=0?' visited':'')+(r.currentNode===n.id?' current':'');
    var rad=n.type==='boss'?36:29;
    circles+='<g class="'+cls+'" data-node="'+n.id+'" transform="translate('+p.x+','+p.y+')">'+
      '<circle r="'+rad+'" fill="'+NODE_COLOR[n.type]+'" stroke="#0a2038"/>'+
      '<text y="8" font-size="'+(n.type==='boss'?30:24)+'">'+NODE_ICON[n.type]+'</text>'+
      '<title>'+esc(t(n.type))+' — '+esc(t('nodeDesc')[n.type])+'</title></g>';
  });
  app.innerHTML='<div class="panel"><h2>'+t('act')+' '+r.act+' — '+esc(t('actNames')[r.act-1])+'</h2>'+
   '<p class="muted">'+t('chooseNode')+' · '+t('seed')+': <b>'+esc(r.seed)+'</b>'+(r.daily?' ('+t('dailyRun')+')':'')+'</p>'+
   '<div class="map-wrap"><svg class="map-svg" viewBox="0 0 '+W+' '+H+'">'+edges+circles+'</svg></div>'+
   '<div class="legend">'+Object.keys(NODE_ICON).map(function(k){
      return '<span><b>'+NODE_ICON[k]+' '+t(k)+'</b> '+esc(t('nodeDesc')[k])+'</span>';}).join('')+'</div>'+
   '<h3>'+t('relics')+'</h3>'+relicChips(r.relics)+
   '<div class="menu-row mt"><button class="btn small" id="map-home">'+t('back')+'</button>'+
   '<button class="btn small danger" id="map-abandon">'+t('abandon')+'</button></div></div>';
  app.querySelectorAll('.map-node.available').forEach(function(el){
    el.addEventListener('click',function(){enterNode(el.getAttribute('data-node'));});
  });
  document.getElementById('map-home').onclick=function(){screen='home';render();};
  document.getElementById('map-abandon').onclick=function(){
    if(confirm(t('confirmAbandon'))){finishRun(false,false);screen='result';render();}
  };
}
function enterNode(nodeId){
  var r=run(),node=L.nodeById(r.map,nodeId);
  if(!node)return;
  var rng=L.runRng(r);
  if(node.type==='battle'||node.type==='elite'||node.type==='boss'){
    var enemyIds=L.rollEncounter(rng.raw,r.act,node.type);
    r.rngState=rng.raw.s;
    battleNode=node;selectedCard=-1;
    battle=L.createBattle(r,enemyIds,meta.metaUpgrades);
    save();screen='battle';sfx('hit');render();
  }else if(node.type==='event'){
    eventState={node:node,event:L.rngPick(rng.raw,D.EVENTS),done:null};
    r.rngState=rng.raw.s;save();screen='event';render();
  }else if(node.type==='shop'){
    var b=bonuses();
    var stock=L.rollCardRewards(rng.raw,5,b.rareChance||0).map(function(id){
      return{id:id,price:L.cardPrice(D.CARD_BY_ID[id],b.shopDiscount||0),sold:false};});
    var relicId=L.rollRelic(rng.raw,r.relics);
    shop={node:node,stock:stock,relic:relicId?{id:relicId,price:Math.round(160*(1-(b.shopDiscount||0)/100)),sold:false}:null,
          removePrice:Math.round((75+25*(r.removeCount||0))*(1-(b.shopDiscount||0)/100)),removing:false};
    r.rngState=rng.raw.s;save();screen='shop';render();
  }else if(node.type==='rest'){
    restMode={node:node,mode:'choose'};screen='rest';render();
  }
}
function resolveNode(node){
  var r=run();
  if(r.visited.indexOf(node.id)<0)r.visited.push(node.id);
  r.currentNode=node.id;
  save();
}
/* after a node fully resolves: boss -> next act or victory; else map */
function afterNode(node){
  var r=run();
  resolveNode(node);
  if(node.type==='boss'){
    if(r.act>=3){r.won=true;finishRun(true,false);screen='result';render();return;}
    r.act++;r.stats.actReached=Math.max(r.stats.actReached,r.act);
    r.map=L.generateMap(r.seed,r.act);r.currentNode=null;r.visited=[];
    var healAmt=Math.round(r.maxHp*0.25);
    r.hp=Math.min(r.maxHp,r.hp+healAmt);
    toast(t('act')+' '+r.act+' — '+t('actNames')[r.act-1]+' · '+t('healedMsg',{n:healAmt}));
    save();checkAchievements();
  }
  screen='map';render();
}
function finishRun(won,silent){
  var r=run();if(!r)return;
  r.won=won;r.over=true;
  var salvage=L.salvageForRun(r);
  meta.salvage+=salvage;meta.lifetime.salvageEarned+=salvage;
  var lt=meta.lifetime;
  lt.battlesWon+=r.stats.battlesWon;lt.elitesWon+=r.stats.elitesWon;lt.bossesWon+=r.stats.bossesWon;
  lt.cardsPlayed+=r.stats.cardsPlayed;lt.damageDealt+=r.stats.damageDealt;lt.goldEarned+=r.stats.goldEarned;
  lt.burnApplied+=r.stats.burnApplied;lt.shieldGained+=r.stats.shieldGained;lt.healed+=r.stats.healed;
  lt.cardsUpgraded+=r.stats.cardsUpgraded;
  lt.relicsOwnedMax=Math.max(lt.relicsOwnedMax,r.stats.relicsOwnedMax);
  lt.deckSizeMax=Math.max(lt.deckSizeMax,r.stats.deckSizeMax);
  lt.actReached=Math.max(lt.actReached,r.act);
  if(won)lt.runsWon++;
  resultInfo={won:won,act:r.act,seed:r.seed,battles:r.stats.battlesWon,salvage:salvage,daily:r.daily};
  meta.run=null;save();checkAchievements();
  if(!silent)sfx(won?'win':'lose');
}

/* ---------- battle ---------- */
function intentText(enemy){
  var it=enemy.intent,p=battle.player;
  function dmg(v){var d=v+(enemy.status.str||0);if(enemy.status.weak>0)d=Math.floor(d*0.75);
    if(p.status.vuln>0)d=Math.floor(d*1.5);return Math.max(0,d);}
  if(it.kind==='atk')return{cls:'',txt:'⚔ '+t('intentAtk',{n:dmg(it.value)})};
  if(it.kind==='multi')return{cls:'',txt:'⚔ '+t('intentMulti',{n:dmg(it.value),hits:it.hits})};
  if(it.kind==='def')return{cls:'def',txt:'🛡 '+t('intentDef',{n:it.value})};
  if(it.kind==='buff')return{cls:'buff',txt:'⬆ '+t('intentBuff',{n:it.value})};
  if(it.kind==='debuff')return{cls:'buff',txt:'⬇ '+t('intentDebuff',{n:it.value})};
  if(it.kind==='vuln')return{cls:'buff',txt:'⬇ '+t('intentVuln',{n:it.value})};
  return{cls:'',txt:'🔥 '+t('intentBurn',{n:it.value})};
}
function renderBattle(){
  var r=run();if(!r||!battle){screen='map';render();return;}
  var b=battle,p=b.player;
  var living=b.enemies.filter(function(e){return e.hp>0;}).length;
  var enemyHTML=b.enemies.map(function(e,idx){
    var it=intentText(e);
    var targetable=selectedCard>=0&&e.hp>0;
    return '<div class="enemy '+e.def.tier+(e.hp<=0?' dead':'')+(targetable?' targetable':'')+'" data-enemy="'+idx+'" data-eid="'+e.id+'">'+
      (e.hp>0?'<div><span class="intent '+it.cls+'">'+esc(it.txt)+'</span></div>':'')+
      shipSVG(e.id,e.def.tier==='boss')+
      '<h3>'+esc(nameOf(e.def))+'</h3>'+
      '<div class="hpbar"><div class="fill" style="width:'+Math.max(0,e.hp/e.maxHp*100)+'%"></div>'+
      '<span>'+e.hp+'/'+e.maxHp+(e.shield>0?' · 🛡'+e.shield:'')+'</span></div>'+
      '<div class="status-row">'+statusChips(e.status)+'</div></div>';
  }).join('');
  var pips='';
  for(var i=0;i<Math.max(b.maxEnergy,b.energy);i++)
    pips+='<span class="pip'+(i<b.energy?'':' spent')+'"></span>';
  var handHTML=b.hand.map(function(inst,idx){
    var card=D.CARD_BY_ID[inst.id];
    return cardHTML(inst,{selected:idx===selectedCard,unplayable:card.cost>b.energy,
      keyHint:String(idx+1),attrs:'data-hand="'+idx+'"'});
  }).join('');
  app.innerHTML='<div class="battle-scene" id="scene">'+
    '<div class="enemies">'+enemyHTML+'</div>'+
    '<div class="player-zone">'+
      '<div class="player-ship" id="player-ship">'+flagshipSVG(r.flagship)+'</div>'+
      '<div class="player-info">'+
        '<div class="hpbar player"><div class="fill" style="width:'+Math.max(0,p.hp/p.maxHp*100)+'%"></div>'+
        '<span>'+t('hull')+' '+p.hp+'/'+p.maxHp+(p.shield>0?' · 🛡'+p.shield:'')+'</span></div>'+
        '<div class="status-row" style="justify-content:flex-start">'+statusChips(p.status)+'</div>'+
        '<div class="energy-orb">'+t('energy')+' '+pips+' <span>'+b.energy+'/'+b.maxEnergy+'</span></div>'+
        '<div class="piles"><span>'+t('turn')+' '+b.turn+'</span>'+
        '<span>'+t('drawPile')+' '+b.drawPile.length+'</span>'+
        '<span>'+t('discardPile')+' '+b.discard.length+'</span>'+
        '<span>'+t('exhaustPile')+' '+b.exhaust.length+'</span></div>'+
      '</div>'+
      '<button class="btn primary" id="end-turn" style="min-width:170px">'+t('endTurn')+' ⏎</button>'+
    '</div></div>'+
    '<p class="center muted">'+t('targetHint')+'</p>'+
    '<div class="hand">'+handHTML+'</div>';
  app.querySelectorAll('[data-hand]').forEach(function(el){
    el.onclick=function(){clickCard(+el.getAttribute('data-hand'));};
  });
  app.querySelectorAll('[data-enemy]').forEach(function(el){
    el.onclick=function(){
      if(selectedCard>=0)doPlayCard(selectedCard,+el.getAttribute('data-enemy'));
    };
  });
  document.getElementById('end-turn').onclick=doEndTurn;
  /* consume animation fx */
  animFx.forEach(function(fx){
    var host=fx.enemyId?app.querySelector('[data-eid="'+fx.enemyId+'"]'):document.getElementById('player-ship');
    if(!host)return;
    if(fx.shake){host.classList.add('shake');host.classList.add('flash');}
    if(fx.text){
      var scene=document.getElementById('scene');
      var sr=scene.getBoundingClientRect(),hr=host.getBoundingClientRect();
      var d=document.createElement('div');
      d.className='dmg-float '+(fx.cls||'');d.textContent=fx.text;
      d.style.left=(hr.left-sr.left+hr.width/2-20+Math.random()*36-18)+'px';
      d.style.top=(hr.top-sr.top+16)+'px';
      scene.appendChild(d);setTimeout(function(){d.remove();},1150);
    }
  });
  animFx=[];
}
function eventsToFx(events){
  events.forEach(function(ev){
    if(ev.type==='enemyDmg'&&ev.amount>0)animFx.push({enemyId:ev.enemyId,text:'-'+ev.amount,shake:true});
    else if(ev.type==='enemyDmg'&&ev.blocked>0)animFx.push({enemyId:ev.enemyId,text:'🛡'+ev.blocked,cls:'shield'});
    else if(ev.type==='playerDmg'&&ev.amount>0)animFx.push({text:'-'+ev.amount,cls:'hurt',shake:true});
    else if(ev.type==='heal')animFx.push({text:'+'+ev.amount,cls:'heal'});
    else if(ev.type==='shield'&&ev.amount>0)animFx.push({text:'🛡+'+ev.amount,cls:'shield'});
    else if(ev.type==='burnTick')animFx.push({enemyId:ev.enemyId,text:'🔥-'+ev.amount,shake:true});
    else if(ev.type==='thorns')animFx.push({enemyId:ev.enemyId,text:'🌵-'+ev.amount});
    else if(ev.type==='gold')animFx.push({text:'🪙+'+ev.amount,cls:'heal'});
    else if(ev.type==='revive')toast('🔥 Phoenix!');
  });
}
function clickCard(idx){
  if(!battle||battle.over)return;
  var inst=battle.hand[idx];if(!inst)return;
  var card=D.CARD_BY_ID[inst.id];
  if(card.cost>battle.energy){toast(t('notEnoughEnergy'));sfx('click');return;}
  var living=battle.enemies.filter(function(e){return e.hp>0;});
  if(L.cardNeedsTarget(inst)&&living.length>1){
    selectedCard=selectedCard===idx?-1:idx;sfx('click');renderBattle();updateHUD();return;
  }
  var target=battle.enemies.indexOf(living[0]);
  doPlayCard(idx,target);
}
function doPlayCard(idx,target){
  var res=L.playCard(battle,idx,target);
  selectedCard=-1;
  if(!res.ok){toast(t('notEnoughEnergy'));render();return;}
  eventsToFx(res.events);sfx('hit');
  if(battle.over)setTimeout(endBattle,650);
  render();
}
function doEndTurn(){
  if(battle.over)return;
  selectedCard=-1;
  var res=L.endTurn(battle);
  eventsToFx(res.events);sfx('shield');
  if(battle.over)setTimeout(endBattle,650);
  render();
}
function endBattle(){
  var r=run(),b=battle,node=battleNode;
  if(!r||!b)return;
  r.hp=b.player.hp;
  if(b.reviveUsed)r.reviveUsed=true;
  r.stats.cardsPlayed+=b.stats.cardsPlayed;
  r.stats.damageDealt+=b.stats.damageDealt;
  r.stats.burnApplied+=b.stats.burnApplied;
  r.stats.shieldGained+=b.stats.shieldGained;
  r.stats.healed+=b.stats.healed;
  if(b.stats.goldEarned){r.gold+=b.stats.goldEarned;r.stats.goldEarned+=b.stats.goldEarned;}
  battle=null;battleNode=null;
  if(!b.won){save();finishRun(false,false);screen='result';render();return;}
  r.stats.battlesWon++;
  if(node.type==='elite')r.stats.elitesWon++;
  if(node.type==='boss')r.stats.bossesWon++;
  var rng=L.runRng(r),bon=bonuses();
  var gold=L.goldReward(rng.raw,r.act,node.type,bon);
  r.gold+=gold;r.stats.goldEarned+=gold;
  var healAfter=bon.healAfter||0;
  if(healAfter){var healed=Math.min(r.maxHp-r.hp,healAfter);r.hp+=healed;r.stats.healed+=healed;}
  var choices=L.rollCardRewards(rng.raw,3+(bon.extraChoice||0),bon.rareChance||0);
  var relicId=(node.type==='elite'||node.type==='boss')?L.rollRelic(rng.raw,r.relics):null;
  r.rngState=rng.raw.s;
  reward={node:node,gold:gold,choices:choices,relicId:relicId,picked:false};
  save();checkAchievements();sfx('win');
  screen='reward';render();
}
function renderReward(){
  var r=run();if(!r||!reward){screen='map';render();return;}
  app.innerHTML='<div class="panel center"><h2>⚔ '+t('victory')+'</h2>'+
   '<p>'+t('goldMsg',{n:reward.gold})+'</p>'+
   (reward.relicId?'<h3>'+t('gotRelic',{name:nameOf(D.RELIC_BY_ID[reward.relicId])})+'</h3>'+
     relicChips([reward.relicId]):'')+
   '<h3>'+t('chooseCard')+'</h3>'+
   '<div class="card-row">'+reward.choices.map(function(id,idx){
      return cardHTML({id:id,up:0},{attrs:'data-choice="'+idx+'"'});}).join('')+'</div>'+
   '<div class="menu-row"><button class="btn" id="r-skip">'+t('skip')+'</button></div></div>';
  app.querySelectorAll('[data-choice]').forEach(function(el){
    el.onclick=function(){
      var id=reward.choices[+el.getAttribute('data-choice')];
      addCardToDeck(id);toast(t('gotCard',{name:nameOf(D.CARD_BY_ID[id])}));sfx('coin');
      finishReward();
    };
  });
  document.getElementById('r-skip').onclick=finishReward;
}
function addCardToDeck(id){
  var r=run();r.deck.push(L.cardInst(id,0));
  r.stats.deckSizeMax=Math.max(r.stats.deckSizeMax,r.deck.length);save();
}
function finishReward(){
  var r=run(),node=reward.node;
  if(reward.relicId&&r.relics.indexOf(reward.relicId)<0){
    r.relics.push(reward.relicId);
    r.stats.relicsOwnedMax=Math.max(r.stats.relicsOwnedMax,r.relics.length);
    var rel=D.RELIC_BY_ID[reward.relicId];
    if(rel.key==='maxHp'){r.maxHp+=rel.value;r.hp+=rel.value;}
  }
  reward=null;save();checkAchievements();
  afterNode(node);
}

/* ---------- shop / rest / event ---------- */
function renderShop(){
  var r=run();if(!r||!shop){screen='map';render();return;}
  if(shop.removing){
    app.innerHTML='<div class="panel"><h2>'+t('removeCard')+' — 🪙 '+shop.removePrice+'</h2>'+
     '<div class="deck-list">'+r.deck.map(function(c,idx){
        return '<button class="deck-chip'+(c.up?' up':'')+'" data-remove="'+idx+'">'+
          esc(nameOf(D.CARD_BY_ID[c.id]))+(c.up?' +':'')+'</button>';}).join('')+'</div>'+
     '<div class="center mt"><button class="btn" id="sh-cancel">'+t('back')+'</button></div></div>';
    app.querySelectorAll('[data-remove]').forEach(function(el){
      el.onclick=function(){
        if(r.gold<shop.removePrice)return;
        var idx=+el.getAttribute('data-remove');
        var removed=r.deck.splice(idx,1)[0];
        r.gold-=shop.removePrice;r.removeCount=(r.removeCount||0)+1;
        shop.removePrice=Math.round(shop.removePrice*1.34);
        shop.removing=false;save();sfx('coin');
        toast(t('removedMsg',{name:nameOf(D.CARD_BY_ID[removed.id])}));render();
      };
    });
    document.getElementById('sh-cancel').onclick=function(){shop.removing=false;render();};
    return;
  }
  app.innerHTML='<div class="panel center"><h2>🪙 '+t('shopTitle')+'</h2>'+
   '<p class="muted">'+t('gold')+': <b>'+r.gold+'</b></p>'+
   '<div class="card-row">'+shop.stock.map(function(item,idx){
      return '<div class="shop-item">'+cardHTML({id:item.id,up:0},{static:true})+
        '<div class="price">🪙 '+item.price+'</div>'+
        '<button class="btn small" data-buy="'+idx+'" '+((item.sold||r.gold<item.price)?'disabled':'')+'>'+
        (item.sold?t('soldOut'):t('buy'))+'</button></div>';}).join('')+'</div>'+
   (shop.relic?'<h3>'+t('relics')+'</h3>'+relicChips([shop.relic.id])+
     '<button class="btn small" id="sh-relic" '+((shop.relic.sold||r.gold<shop.relic.price)?'disabled':'')+'>'+
     (shop.relic.sold?t('soldOut'):t('buy')+' — 🪙 '+shop.relic.price)+'</button>':'')+
   '<div class="menu-row mt"><button class="btn" id="sh-remove" '+(r.gold<shop.removePrice?'disabled':'')+'>'+
     t('removePrice',{n:shop.removePrice})+'</button>'+
   '<button class="btn primary" id="sh-leave">'+t('leave')+'</button></div></div>';
  app.querySelectorAll('[data-buy]').forEach(function(el){
    el.onclick=function(){
      var item=shop.stock[+el.getAttribute('data-buy')];
      if(item.sold||r.gold<item.price)return;
      r.gold-=item.price;item.sold=true;addCardToDeck(item.id);sfx('coin');render();
    };
  });
  var rb=document.getElementById('sh-relic');
  if(rb)rb.onclick=function(){
    if(shop.relic.sold||r.gold<shop.relic.price)return;
    r.gold-=shop.relic.price;shop.relic.sold=true;
    r.relics.push(shop.relic.id);
    r.stats.relicsOwnedMax=Math.max(r.stats.relicsOwnedMax,r.relics.length);
    var rel=D.RELIC_BY_ID[shop.relic.id];
    if(rel.key==='maxHp'){r.maxHp+=rel.value;r.hp+=rel.value;}
    save();checkAchievements();sfx('coin');render();
  };
  document.getElementById('sh-remove').onclick=function(){shop.removing=true;render();};
  document.getElementById('sh-leave').onclick=function(){var node=shop.node;shop=null;afterNode(node);};
}
function renderRest(){
  var r=run();if(!r||!restMode){screen='map';render();return;}
  var bon=bonuses();
  var healAmt=Math.round(r.maxHp*0.3*(1+(bon.restHeal||0)/100));
  if(restMode.mode==='upgrade'){
    var upgradable=r.deck.map(function(c,idx){return{c:c,idx:idx};}).filter(function(x){return !x.c.up;});
    app.innerHTML='<div class="panel"><h2>'+t('upgradeCard')+'</h2>'+
     (upgradable.length?'<div class="card-row">'+upgradable.map(function(x){
        return cardHTML({id:x.c.id,up:1},{attrs:'data-up="'+x.idx+'"'});}).join('')+'</div>'
       :'<p class="muted center">'+t('emptyDeck')+'</p>')+
     '<div class="center mt"><button class="btn" id="rest-back">'+t('back')+'</button></div></div>';
    app.querySelectorAll('[data-up]').forEach(function(el){
      el.onclick=function(){
        var c=r.deck[+el.getAttribute('data-up')];c.up=1;r.stats.cardsUpgraded++;
        save();checkAchievements();sfx('win');
        toast(t('upgradedMsg',{name:nameOf(D.CARD_BY_ID[c.id])}));
        var node=restMode.node;restMode=null;afterNode(node);
      };
    });
    document.getElementById('rest-back').onclick=function(){restMode.mode='choose';render();};
    return;
  }
  app.innerHTML='<div class="panel center"><h2>⚓ '+t('restTitle')+'</h2>'+
   '<div class="hero-ship" style="width:min(300px,80vw)">'+flagshipSVG(r.flagship)+'</div>'+
   '<p class="muted">❤ '+r.hp+'/'+r.maxHp+'</p>'+
   '<div class="menu"><button class="btn primary" id="rest-heal">'+t('repair')+' (+'+healAmt+')</button>'+
   '<button class="btn" id="rest-up">'+t('upgradeCard')+'</button>'+
   '<button class="btn" id="rest-leave">'+t('leave')+'</button></div></div>';
  document.getElementById('rest-heal').onclick=function(){
    var healed=Math.min(r.maxHp-r.hp,healAmt);r.hp+=healed;r.stats.healed+=healed;
    save();sfx('coin');toast(t('healedMsg',{n:healed}));
    var node=restMode.node;restMode=null;afterNode(node);
  };
  document.getElementById('rest-up').onclick=function(){restMode.mode='upgrade';render();};
  document.getElementById('rest-leave').onclick=function(){var node=restMode.node;restMode=null;afterNode(node);};
}
function renderEvent(){
  var r=run();if(!r||!eventState){screen='map';render();return;}
  var ev=eventState.event;
  app.innerHTML='<div class="panel"><h2>? '+esc(nameOf(ev))+'</h2>'+
   '<p style="font-size:16.5px;line-height:1.65">'+esc(lang()==='ja'?ev.textJa:ev.textEn)+'</p>'+
   (eventState.done?'<p><b>'+esc(eventState.done)+'</b></p>'+
     '<div class="center mt"><button class="btn primary" id="ev-go">'+t('continueBtn')+'</button></div>'
    :'<div class="choice-list">'+ev.choices.map(function(c,idx){
       var afford=!c.fx.costGold||r.gold>=c.fx.costGold;
       return '<button class="btn" data-choice="'+idx+'" '+(afford?'':'disabled')+'>'+
         esc(lang()==='ja'?c.ja:c.en)+'</button>';}).join('')+'</div>')+
   '</div>';
  app.querySelectorAll('[data-choice]').forEach(function(el){
    el.onclick=function(){applyEventChoice(ev.choices[+el.getAttribute('data-choice')]);};
  });
  var go=document.getElementById('ev-go');
  if(go)go.onclick=function(){var node=eventState.node;eventState=null;afterNode(node);};
}
function applyEventChoice(choice){
  var r=run(),fx=choice.fx,msgs=[];
  var rng=L.runRng(r);
  if(fx.costGold)r.gold-=fx.costGold;
  if(fx.gold){r.gold+=fx.gold;r.stats.goldEarned+=fx.gold;msgs.push(t('goldMsg',{n:fx.gold}));}
  if(fx.hpLoss){r.hp=Math.max(1,r.hp-fx.hpLoss);msgs.push('❤ -'+fx.hpLoss);}
  if(fx.heal){var healed=Math.min(r.maxHp-r.hp,fx.heal);r.hp+=healed;r.stats.healed+=healed;msgs.push(t('healedMsg',{n:healed}));}
  if(fx.maxHp){r.maxHp+=fx.maxHp;r.hp+=fx.maxHp;msgs.push(t('hull')+' +'+fx.maxHp);}
  if(fx.card){var id=L.rollCardRewards(rng.raw,1,0)[0];addCardToDeck(id);
    msgs.push(t('gotCard',{name:nameOf(D.CARD_BY_ID[id])}));}
  if(fx.relic){var rid=L.rollRelic(rng.raw,r.relics);
    if(rid){r.relics.push(rid);r.stats.relicsOwnedMax=Math.max(r.stats.relicsOwnedMax,r.relics.length);
      var rel=D.RELIC_BY_ID[rid];if(rel.key==='maxHp'){r.maxHp+=rel.value;r.hp+=rel.value;}
      msgs.push(t('gotRelic',{name:nameOf(rel)}));}
    else{r.gold+=60;msgs.push(t('goldMsg',{n:60}));}}
  if(fx.remove&&r.deck.length>5){
    var idx=L.rngInt(rng.raw,0,r.deck.length-1);
    var removed=r.deck.splice(idx,1)[0];
    msgs.push(t('removedMsg',{name:nameOf(D.CARD_BY_ID[removed.id])}));}
  if(fx.upgrade){
    var candidates=r.deck.filter(function(c){return !c.up;});
    if(candidates.length){var c=L.rngPick(rng.raw,candidates);c.up=1;r.stats.cardsUpgraded++;
      msgs.push(t('upgradedMsg',{name:nameOf(D.CARD_BY_ID[c.id])}));}}
  r.rngState=rng.raw.s;
  eventState.done=msgs.join(' · ')||'—';
  save();checkAchievements();sfx('coin');render();
}

/* ---------- meta / stats / achievements / settings / result ---------- */
function renderMeta(){
  app.innerHTML='<div class="panel"><h2>⚙ '+t('metaShop')+'</h2>'+
   '<p>'+t('salvage')+': <b style="color:var(--gold2);font-size:20px">'+meta.salvage+'</b></p>'+
   '<h3>'+t('chooseShip')+'</h3>'+
   D.FLAGSHIPS.map(function(ship){
     var unlocked=meta.unlockedShips.indexOf(ship.id)>=0;
     return '<div class="meta-row"><div class="grow"><b>'+esc(nameOf(ship))+'</b>'+
       '<p>'+esc(lang()==='ja'?ship.descJa:ship.descEn)+'</p></div>'+
       (unlocked?'<span>✔</span>':'<button class="btn small" data-unlock="'+ship.id+'" '+
         (meta.salvage>=ship.unlock?'':'disabled')+'>'+t('unlock')+' — ⚙ '+ship.unlock+'</button>')+'</div>';
   }).join('')+
   '<h3>'+t('metaShop')+'</h3>'+
   D.META_UPGRADES.map(function(u){
     var lvl=meta.metaUpgrades[u.id]||0,cost=u.baseCost*(lvl+1),maxed=lvl>=u.max;
     return '<div class="meta-row"><div class="grow"><b>'+esc(nameOf(u))+'</b> '+t('level')+' '+lvl+'/'+u.max+
       '<p>'+esc(lang()==='ja'?u.descJa:u.descEn)+'</p></div>'+
       '<button class="btn small" data-meta="'+u.id+'" '+((maxed||meta.salvage<cost)?'disabled':'')+'>'+
       (maxed?t('maxLevel'):t('buy')+' — ⚙ '+cost)+'</button></div>';
   }).join('')+
   '<div class="center mt"><button class="btn" id="meta-back">'+t('back')+'</button></div></div>';
  app.querySelectorAll('[data-unlock]').forEach(function(el){
    el.onclick=function(){
      var ship=D.FLAGSHIPS.filter(function(f){return f.id===el.getAttribute('data-unlock');})[0];
      if(meta.salvage>=ship.unlock){meta.salvage-=ship.unlock;meta.unlockedShips.push(ship.id);save();sfx('coin');render();}
    };
  });
  app.querySelectorAll('[data-meta]').forEach(function(el){
    el.onclick=function(){
      var u=D.META_UPGRADES.filter(function(x){return x.id===el.getAttribute('data-meta');})[0];
      var lvl=meta.metaUpgrades[u.id]||0,cost=u.baseCost*(lvl+1);
      if(lvl<u.max&&meta.salvage>=cost){meta.salvage-=cost;meta.metaUpgrades[u.id]=lvl+1;save();sfx('coin');render();}
    };
  });
  document.getElementById('meta-back').onclick=function(){screen='home';render();};
}
function renderStats(){
  var lt=mergedStats();
  var keys=['runsStarted','runsWon','battlesWon','elitesWon','bossesWon','cardsPlayed','damageDealt',
            'goldEarned','actReached','dailyRuns'];
  app.innerHTML='<div class="panel"><h2>'+t('stats')+' — '+t('lifetimeStats')+'</h2>'+
   '<div class="stat-grid">'+keys.map(function(k){
     return '<div class="stat-box"><div class="num">'+(lt[k]||0)+'</div><div class="lbl">'+t(k)+'</div></div>';
   }).join('')+'</div>'+
   '<p class="muted">'+t('salvage')+': ⚙ '+meta.salvage+' · '+t('achievements')+': '+
     meta.achievements.length+'/'+D.ACHIEVEMENTS.length+'</p>'+
   '<div class="center mt"><button class="btn" id="st-back">'+t('back')+'</button></div></div>';
  document.getElementById('st-back').onclick=function(){screen='home';render();};
}
function renderAch(){
  app.innerHTML='<div class="panel"><h2>🏆 '+t('achievements')+' ('+meta.achievements.length+'/'+D.ACHIEVEMENTS.length+')</h2>'+
   '<div class="ach-grid">'+D.ACHIEVEMENTS.map(function(a){
     var unlocked=meta.achievements.indexOf(a.id)>=0;
     return '<div class="ach'+(unlocked?' unlocked':'')+'"><b>'+(unlocked?'🏆 ':'🔒 ')+
       esc(unlocked?nameOf(a):t('lockedAch'))+'</b><small>'+esc(a.stat)+' ≥ '+a.need+'</small></div>';
   }).join('')+'</div>'+
   '<div class="center mt"><button class="btn" id="ach-back">'+t('back')+'</button></div></div>';
  document.getElementById('ach-back').onclick=function(){screen='home';render();};
}
function renderSettings(){
  app.innerHTML='<div class="panel"><h2>'+t('settings')+'</h2>'+
   '<div class="meta-row"><div class="grow"><b>'+t('language')+'</b></div>'+
     '<button class="btn small" id="set-lang">'+(lang()==='en'?'日本語':'English')+'</button></div>'+
   '<div class="meta-row"><div class="grow"><b>'+t('sound')+'</b></div>'+
     '<button class="btn small" id="set-sound">'+(meta.settings.sound?t('on'):t('off'))+'</button></div>'+
   '<h3>'+t('exportSave')+'</h3><p class="muted">'+t('exportHint')+'</p>'+
   '<textarea id="export-box" readonly>'+esc(L.exportSave(meta))+'</textarea>'+
   '<div class="menu-row mt"><button class="btn small" id="set-copy">'+t('copy')+'</button></div>'+
   '<h3>'+t('importSave')+'</h3><p class="muted">'+t('importHint')+'</p>'+
   '<textarea id="import-box"></textarea>'+
   '<div class="menu-row mt"><button class="btn small" id="set-import">'+t('importSave')+'</button></div>'+
   '<h3>'+t('resetAll')+'</h3>'+
   '<div class="menu-row"><button class="btn small danger" id="set-reset">'+t('resetAll')+'</button>'+
   '<button class="btn small" id="set-back">'+t('back')+'</button></div></div>';
  document.getElementById('set-lang').onclick=toggleLang;
  document.getElementById('set-sound').onclick=toggleSound;
  document.getElementById('set-copy').onclick=function(){
    copyText(document.getElementById('export-box').value);};
  document.getElementById('set-import').onclick=function(){
    var imported=L.importSave(document.getElementById('import-box').value);
    if(imported){meta=imported;save();toast(t('importOk'));screen='home';render();}
    else toast(t('importFail'));
  };
  document.getElementById('set-reset').onclick=function(){
    if(confirm(t('confirmReset'))){
      meta=L.sanitizeMeta(null);battle=null;save();screen='home';render();
    }
  };
  document.getElementById('set-back').onclick=function(){screen='home';render();};
}
function renderResult(){
  var info=resultInfo||{won:false,act:1,seed:'-',battles:0,salvage:0};
  var share=t(info.won?'shareWin':'shareLose',{act:info.act,seed:info.seed,battles:info.battles})+
    '\nhttps://mimi-muse-kun.github.io/iron-tide/';
  app.innerHTML='<div class="panel center">'+
   '<div class="hero-ship" style="width:min(340px,84vw)">'+flagshipSVG(info.won?'aegis':'ember')+'</div>'+
   '<div class="big-result">'+(info.won?'🏆 '+t('runWon'):'💀 '+t('defeat'))+'</div>'+
   '<p>'+t('reachedAct',{n:info.act})+' · '+t('battlesWon')+': '+info.battles+
     ' · '+t('seed')+': <b>'+esc(info.seed)+'</b></p>'+
   '<p><b>'+t('salvageMsg',{n:info.salvage})+'</b> (⚙ '+meta.salvage+')</p>'+
   '<h3>'+t('share')+'</h3><textarea id="share-box" readonly>'+esc(share)+'</textarea>'+
   '<div class="menu-row mt"><button class="btn small" id="res-copy">'+t('copy')+'</button>'+
   '<button class="btn small" id="res-meta">'+t('metaShop')+'</button>'+
   '<button class="btn primary small" id="res-home">'+t('newRun')+'</button></div></div>';
  document.getElementById('res-copy').onclick=function(){copyText(share);};
  document.getElementById('res-meta').onclick=function(){screen='meta';render();};
  document.getElementById('res-home').onclick=function(){screen='home';render();};
}
function copyText(text){
  function done(){toast(t('copied'));sfx('coin');}
  if(navigator.clipboard&&navigator.clipboard.writeText)
    navigator.clipboard.writeText(text).then(done,function(){fallback();});
  else fallback();
  function fallback(){
    var ta=document.createElement('textarea');ta.value=text;document.body.appendChild(ta);
    ta.select();try{document.execCommand('copy');done();}catch(e){}ta.remove();
  }
}

/* ---------- global controls ---------- */
function toggleLang(){meta.settings.lang=lang()==='en'?'ja':'en';save();render();}
function toggleSound(){meta.settings.sound=!meta.settings.sound;save();updateHUD();if(screen==='settings')render();sfx('coin');}
document.getElementById('btn-lang').onclick=toggleLang;
document.getElementById('btn-sound').onclick=toggleSound;
document.getElementById('btn-help').onclick=showTutorial;
document.addEventListener('keydown',function(e){
  var tag=(e.target&&e.target.tagName)||'';
  if(tag==='INPUT'||tag==='TEXTAREA')return;
  if(e.key==='l'||e.key==='L'){toggleLang();return;}
  if(screen!=='battle'||!battle||battle.over)return;
  if(e.key>='1'&&e.key<='9'){
    var idx=+e.key-1;
    if(selectedCard>=0){
      var livingIdx=battle.enemies.map(function(en,i){return en.hp>0?i:-1;}).filter(function(i){return i>=0;});
      if(livingIdx[idx]!=null)doPlayCard(selectedCard,livingIdx[idx]);
    }else if(idx<battle.hand.length)clickCard(idx);
  }
  else if(e.key==='Enter'){e.preventDefault();doEndTurn();}
  else if(e.key==='Escape'){selectedCard=-1;render();}
});

render();
if(!meta.tutorialSeen)showTutorial();
})();
