const assert = require('node:assert/strict');
const {test} = require('node:test');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {runInNewContext} = require('node:vm');
const read = file => readFileSync(join(__dirname,'..',file),'utf8');
const game = read('js/game.js');
const fn = name => game.match(new RegExp('^function '+name+'\\([^]*?^}$','m'))[0];

test('cadeia dos módulos preserva plano, chefes e escala de bênção',()=>{
  const element = {style:{},appendChild(){},addEventListener(){},setAttribute(){},getAttribute(){},querySelector(){return {};},querySelectorAll(){return [];},closest(){return this;}};
  const state = {
    document:{head:element,body:element,getElementById:id=>id==='arena'?element:null,
      createElement:()=>({...element}),createElementNS:()=>({...element})},
    window:{}, getComputedStyle:()=>({position:'relative'}),
    mode:'pve', wave:6, unifiedCampaign:true, invasionQaEnabled:false,
    isBossWave:false, currentEnemyCount:2, teamExpansionTier:0,
    ENEMY_CATALOG:{ktul:{hp:40,atk:4}}, BLESSINGS:{}, activeBlessings:['aposta_rachadura'],
    planEnemySpecials:picks=>picks
  };
  for(const file of [fn('waveAtkBonus'),fn('waveHpScale'),fn('campaignInvasion'),fn('randomEnemyWave'),
    read('js/impact-surprise.js'),read('js/rupture-endgame.js')]) runInNewContext(file,state);
  assert.ok(state.window.FerroRupture);
  assert.ok(state.window.__ferroImpactSurprise);
  assert.equal(state.randomEnemyWave(1).length,2);
  const picks = state.randomEnemyWave(6,state.campaignInvasion(6));
  assert.equal(picks.length,6);
  assert.ok(picks.every(pick=>pick.key==='ktul' && pick.scaled.hp>=40));
  state.isBossWave = true;
  assert.equal(state.randomEnemyWave(5)[0].isBoss,true);
  const forge = state.randomEnemyWave(15)[0];
  assert.equal(forge.key,'colosso_forja');
  assert.equal(forge.isRewardBoss,true);
});

test('plano curto, esparso ou com inimigo inválido é rejeitado antes da montagem',()=>{
  const state = {ENEMY_CATALOG:{ktul:{}}};
  runInNewContext(fn('validateInvasionPlan'),state);
  const pick = {key:'ktul',scaled:{hp:50,atk:5}};
  const config = {total:6,cap:3};
  assert.doesNotThrow(()=>state.validateInvasionPlan(config,Array(6).fill(pick)));
  assert.throws(()=>state.validateInvasionPlan(config,[pick]),/Quantidade/);
  assert.throws(()=>state.validateInvasionPlan(config,Array(6)),/Inimigo/);
  assert.throws(()=>state.validateInvasionPlan(config,Array(6).fill({...pick,isBoss:true})),/Inimigo/);
});

test('falha de montagem preserva checkpoint, início válido consome apenas o perfil ativo',()=>{
  const noop = ()=>{};
  const state = {
    battleActive:false,safePrep:true,ruptureEnabled:true,invasionQaEnabled:false,wave:6,
    waveAssemblyPending:false, ruptureFixture:null, failNextWaveAssembly:true,inMatch:true,units:[], invasion:null,
    teamP1:['frosk'],banterNextRoundPve:{},SAVE_KEY:'old-qa',PREP_SAVE_KEY:'qa',
    document:{getElementById:()=>({style:{},classList:{remove:noop}})},console:{error:noop},
    setTimeout:cb=>{state.runAssembly=cb;},saveGameSnapshot:noop,setMenuLocked:noop,setNavLocked:noop,
    campaignInvasion:()=>({total:6,cap:3}),randomEnemyWave:()=>[],validateInvasionPlan:noop,
    startNewWaveLog:noop,buildTeams:noop,fillInvasion:()=>{state.invasion.spawned=3;},
    spawnCorruptedCreatures:noop,log:noop,checkDuoBanter:noop,startBattleLoopIfNeeded:noop,
    stopBattleMusic:noop,refreshContinueCard:noop,showScreen:screen=>{state.screen=screen;},
    showAppToast:noop,startBattleMusic:noop
  };
  const saves = new Map([['qa','preparação 6'],['normal','controle']]);
  state.localStorage = {removeItem:key=>saves.delete(key)};
  runInNewContext(fn('startNextNormalWave'),state);
  state.startNextNormalWave();
  assert.equal(saves.get('qa'),'preparação 6');
  state.runAssembly();
  assert.equal(saves.get('qa'),'preparação 6');
  assert.equal(state.battleActive,false);
  assert.equal(state.screen,'menu');
  state.safePrep=true;
  state.startNextNormalWave();
  state.runAssembly();
  assert.equal(state.battleActive,true);
  assert.equal(saves.has('qa'),false);
  assert.equal(saves.get('normal'),'controle');
});
