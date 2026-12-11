const assert = require('node:assert/strict');
const {test} = require('node:test');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {runInNewContext} = require('node:vm');
const game = readFileSync(join(__dirname,'../js/game.js'),'utf8');
const fn = name=>game.match(new RegExp('^function '+name+'\\([^]*?^}$','m'))[0];
const noop = ()=>{};

function context(){
  const state = {
    performance:{now:()=>5000}, mode:'pve', wave:16, lastWonWave:15, invasion:null,
    waveXpPool:0, matchStats:{}, CHAMPION_CATALOG:{nyx:{},frosk:{},pyra:{}}, ENEMY_CATALOG:{},
    stacksEnabled:true, resolvingDomainHit:false, units:[], activeBlessings:['soberania_rachadura'],
    ruptureState:{status:'victory'}, logs:[], floats:[], toasts:[],
    countItem:()=>0, hasItem:()=>false, elemMultiplier:()=>1, jedegarAuraMultiplier:()=>1,
    jedegarEnemyDefenseDebuff:()=>false, isPassiveMoment:()=>false, checkDamageRecord:noop,
    sfxRangedHit:noop, sfxMeleeHit:noop, explodeCombustion:noop, spawnCastEffect:noop,
    trackCorruptedKill:noop, log:(message)=>state.logs.push(message),
    spawnFloatText:(x,y,message,color)=>state.floats.push({message,color})
  };
  runInNewContext(game.match(/^const SOVEREIGNTY[^]*?^const BLESSINGS = \{/m)[0].split('const BLESSINGS')[0]+
    [fn('applyRuptureCurse'),fn('hasBlessing'),fn('ensureMatchStats'),fn('markAbsoluteCorruption'),
      fn('formatCorruptionDamage'),fn('updateAbsoluteCorruption'),fn('applyDamage')].join('\n')+
    '\nconst applyCoreDamage = applyDamage;',state);
  return state;
}
const hero = champId=>({champId,team:'player',name:champId,alive:true});
const enemy = overrides=>({hp:200,maxhp:200,team:'enemy',name:'Alvo',element:'fogo',alive:true,...overrides});
const close = (a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);

test('corrupção usa HP máximo, mantém primeiro autor e cadência mesmo com cura ou outro ataque',()=>{
  const state = context();
  const target = enemy({dmgReduction:.5});
  state.applyDamage(hero('nyx'),target,20);
  state.updateAbsoluteCorruption(target,750);
  state.applyDamage(hero('frosk'),target,20);
  target.hp += 10;
  state.updateAbsoluteCorruption(target,249);
  assert.equal(target.hp,190);
  state.updateAbsoluteCorruption(target,1);
  assert.equal(target.hp,180);
  assert.equal(state.matchStats.nyx.damageDealt,20);
  assert.equal(state.matchStats.nyx.corruptionDamage,10);
  assert.equal(state.matchStats.nyx.corruptionAffected,1);
  assert.equal(state.matchStats.frosk.corruptionAffected,undefined);
  assert.equal(state.logs.filter(line=>line.includes('aplica Corrupção')).length,1);
  assert.ok(state.floats.some(entry=>entry.message==='10' && entry.color==='#c792ff'));
});

test('chefe e corrompido têm taxas de 2% e 5%; recrutado também pode aplicar',()=>{
  const state = context();
  const boss = enemy({isWave60Boss:true,element:'corrupted'});
  const neutral = enemy({team:'corrupted',element:'corrupted'});
  for(const target of [boss,neutral]){
    state.applyDamage(hero('pyra'),target,1);
    state.updateAbsoluteCorruption(target,1000);
  }
  assert.equal(boss.hp,195);
  assert.equal(neutral.hp,189);
  assert.equal(state.matchStats.pyra.corruptionAffected,2);
  assert.equal(state.matchStats.pyra.corruptionDamage,14);
});

test('imunidade bloqueia aplicação e ticks, escudo absorve sem reiniciar, abate reconcilia uma vez',()=>{
  const state = context();
  const target = enemy({barrierUntil:6000});
  state.passiveAmp = ()=>1;
  state.applyDamage(hero('nyx'),target,1);
  assert.equal(target.absoluteCorruption,undefined);
  target.barrierUntil = 0;
  state.applyDamage(hero('nyx'),target,1);
  target.barrierUntil = 6000;
  state.updateAbsoluteCorruption(target,1000);
  assert.equal(target.hp,199);
  target.barrierUntil = 0;
  target.shecryShield = 4;
  target.hp = 8;
  state.updateAbsoluteCorruption(target,1999);
  assert.equal(target.hp,2);
  assert.equal(state.matchStats.nyx.kills,0);
  state.updateAbsoluteCorruption(target,1);
  state.updateAbsoluteCorruption(target,2000);
  const stats = state.matchStats.nyx;
  assert.equal(stats.kills,1);
  assert.equal(stats.corruptionKills,1);
  assert.equal(stats.corruptionDamage,8);
  assert.equal(stats.damageDealt,9);
  assert.equal(state.waveXpPool,4);
});

test('a mesma duração de simulação em 1x e 2x produz exatamente a mesma corrupção',()=>{
  const simulate = speed=>{
    const state = context();
    const target = enemy({maxhp:107,hp:107});
    state.applyDamage(hero('nyx'),target,1);
    for(let frame=0;frame<200/speed;frame++) state.updateAbsoluteCorruption(target,20*speed);
    return [target.hp,state.matchStats.nyx.corruptionDamage,target.absoluteCorruption.msToTick];
  };
  assert.deepEqual(simulate(1),simulate(2));
  close(simulate(1)[1],21.4);
});

test('maldição multiplica os atributos efetivos de corrompidos uma vez, preservando movimento',()=>{
  const state = context();
  state.ruptureState = {curse:'rachadura_consumiu_voce'};
  const target = enemy({element:'corrupted',hp:80,maxhp:100,atk:23,speed:1.1});
  const ordinary = enemy({atk:23,speed:1.1});
  state.applyRuptureCurse(target);
  state.applyRuptureCurse(target);
  state.applyRuptureCurse(ordinary);
  assert.deepEqual([target.hp,target.maxhp,target.atk,target.speed,target.ruptureAttackSpeed],[200,250,46,1.1,1.5]);
  assert.deepEqual([ordinary.hp,ordinary.atk,ordinary.ruptureCursed],[200,23,undefined]);
});

test('vitória e derrota são resolvidas uma vez e restauram a preparação antes de gravar o resultado',()=>{
  for(const won of [true,false]){
    const state = context();
    const initial = {owned:{nyx:{level:3,xp:17,stars:2,itemIds:['arco']}},coins:150,itemInventory:{arco:1},
      teamP1:['nyx'],teamP1Positions:{nyx:{q:1,r:2}},matchStats:{nyx:{damageDealt:30}},
      totalCoinsThisRun:30,jedegarProgress:{},teamExpansionTier:0,bossDefeatCount:0,pendingBlessingChoice:false};
    const written = [];
    Object.assign(state,initial,{
      rupturePreparation:structuredClone(initial),owned:{},coins:300,waveXpPool:99,activeBlessings:['outra'],
      ruptureState:{status:'started',found:true,choice:'fight',wave:16,reward:0},
      invasion:{rupture:true,total:20,spawned:won?20:6,cap:6,plan:[]},stackEvents:[],waveStartedAt:0,
      unlockedAchievements:new Set(),matchAchievements:new Set(),localStorage:{setItem:noop},ACH_KEY:'ach',
      ACHIEVEMENTS:{rupture_victory:{ruptureEvent:true},rupture_defeat:{ruptureEvent:true}},
      BLESSINGS:{soberania_rachadura:{name:'Soberania da Rachadura',pro:'texto'}},
      showAchievementToast:id=>state.toasts.push(id),updateCoinBadge:noop,enemySpecialReport:()=>({}),
      document:{getElementById:()=>({style:{}}),createElement:()=>({addEventListener:noop,showModal:noop}),body:{append:noop}},
      saveGameSnapshot:()=>written.push(structuredClone({ruptureState:state.ruptureState,
        activeBlessings:state.activeBlessings,coins:state.coins,owned:state.owned,safePrep:state.safePrep}))
    });
    runInNewContext([fn('unlockAchievement'),fn('resetRoundTracking'),fn('restoreRupturePreparation'),fn('finishRuptureEncounter')].join('\n'),state);
    state.finishRuptureEncounter(won,{nyx:{damageDealt:22}});
    state.finishRuptureEncounter(!won,{});
    state.unlockAchievement(won?'rupture_victory':'rupture_defeat');
    assert.equal(written.length,1);
    assert.equal(written[0].ruptureState.result,won?'victory':'defeat');
    assert.equal(written[0].ruptureState.encounter.stats.nyx.damageDealt,22);
    assert.equal(written[0].ruptureState.rewardProcessed,true);
    assert.equal(written[0].ruptureState.curse,won?undefined:'rachadura_consumiu_voce');
    assert.deepEqual(written[0].activeBlessings,won?['outra','soberania_rachadura']:['outra']);
    assert.equal(written[0].safePrep,true);
    assert.equal(written[0].coins,150);
    assert.deepEqual(written[0].owned,initial.owned);
    assert.equal(state.waveXpPool,0);
    assert.equal(state.matchStats.nyx.damageDealt,30);
    assert.equal(state.lastWonWave,15);
    assert.equal(state.toasts.length,1);
  }
});
