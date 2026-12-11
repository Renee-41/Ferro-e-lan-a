const assert = require('node:assert/strict');
const {test} = require('node:test');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {runInNewContext} = require('node:vm');

const game = readFileSync(join(__dirname,'../js/game.js'),'utf8');
const support = readFileSync(join(__dirname,'../js/support-systems.js'),'utf8');
const fn = name => game.match(new RegExp('^function '+name+'\\([^]*?^}$','m'))[0];

function finalTick(earlyClose){
  const combatant = {id:1,champId:'voltra',team:'player',alive:true,hp:12,maxhp:100};
  const enemy = {team:'enemy',alive:true};
  const noop = ()=>{};
  const state = {
    window:{}, units:[combatant,enemy], ITEM_CATALOG:{}, CHAMPION_CATALOG:{voltra:{}},
    ensureMatchStats:id=>state.matchStats[id], battleActive:true, magneticDomain:null,
    invasion:null, mode:'pve', wave:1, matchStats:{voltra:{healingReceived:13}},
    waveReports:[], waveStartStats:{}, stackEvents:[], waveStartedAt:0,
    performance:{now:()=>10}, enemySpecialsEnabled:false, stackLab:null,
    document:{getElementById:()=>({style:{}})}, finisherActive:false,
    coins:120,totalCoinsThisRun:0,teamP1:['voltra'],owned:{},waveXpPool:0,
    pendingBlessingChoice:null, updateCoinBadge:noop, unlockAchievement:noop,
    log:noop,sfxVictory:noop,startPrepTimer:noop,
    updateBattleLogic(){
      combatant.hp+=24;
      enemy.alive=false;
      if(earlyClose) state.checkVictory();
    }
  };
  runInNewContext(fn('checkVictory')+'\n'+fn('advanceBattleTick')+'\n'+support,state);
  state.advanceBattleTick(16);
  state.checkVictory(); // Duplicate checks must not pay or export again.
  return state;
}

test('reproduces late-heal discrepancy, then reconciles the last tick and pays once',()=>{
  const old = finalTick(true);
  assert.equal(old.matchStats.voltra.healingReceived,37);
  assert.equal(old.waveReports[0].stats.voltra.healingReceived,13);
  const current = finalTick(false);
  assert.equal(current.matchStats.voltra.healingReceived,37);
  assert.equal(current.waveReports[0].stats.voltra.healingReceived,37);
  assert.equal(current.waveReports.length,1);
  assert.equal(current.coins,150);
});

test('Vínculo changes each attribute once and preserves the three Domain uses',()=>{
  const ima = {champId:'ima',hp:80,maxhp:100,atk:20,speed:1,domainUsesLeft:3};
  const ferrha = {champId:'ferrha',dmgReduction:.75};
  const state = {log:()=>{}};
  runInNewContext(fn('applyFerromagneticBond'),state);
  state.applyFerromagneticBond([ima,ferrha]);
  state.applyFerromagneticBond([ima,ferrha]);
  assert.deepEqual([ima.hp,ima.maxhp,ima.atk,ima.speed,ima.domainUsesLeft,ferrha.dmgReduction],
    [95,115,25,1.18,3,.80]);
  assert.equal(ima.__polishFerrhaBond,true);
  assert.equal(ferrha.__polishImaBond,true);
});

test('campaign leaves opening, control, laboratory and bosses out of the invasion schedule',()=>{
  const state = {unifiedCampaign:true,invasionQaEnabled:false,isBossWave:false};
  runInNewContext(fn('campaignInvasion'),state);
  for(const wave of [1,2,5,7]) assert.equal(state.campaignInvasion(wave),null);
  for(const [wave,total,cap] of [[6,6,3],[16,10,4],[31,14,6]]){
    const result = state.campaignInvasion(wave);
    assert.equal(result.total,total);
    assert.equal(result.cap,cap);
  }
  state.isBossWave = true;
  assert.equal(state.campaignInvasion(21),null);
  state.isBossWave = false;
  state.invasionQaEnabled = true;
  assert.equal(state.campaignInvasion(6),null);
  state.invasionQaEnabled = false;
  state.unifiedCampaign = false;
  assert.equal(state.campaignInvasion(6),null);
});
