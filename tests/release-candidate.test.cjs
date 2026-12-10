const assert = require('node:assert/strict');
const {test} = require('node:test');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {runInNewContext} = require('node:vm');
const {FerroSaveCompat} = require('../js/save-compat.js');

const game = readFileSync(join(__dirname,'../js/game.js'),'utf8');
const fn = name => game.match(new RegExp('^(?:async )?function '+name+'\\([^]*?^}$','m'))[0];
const champions = {frosk:{},ferrha:{},nymara:{}};
const oldKey = 'ferroLancaSave_v1';
const candidateKey = 'ferroLancaExperimentalPrep_v2ReleaseCandidate';
const legacy = {
  wave:7,teamP1:['frosk'],owned:{frosk:{level:4,stars:2,xp:6.3,copies:1,itemIds:['manopla',null]}},
  coins:164,itemInventory:{placa_blindagem:1},teamP1Positions:{frosk:{q:-2,r:1}},RADIUS:4
};

test('checkpoint oficial v1 é convertido em cópia sem alterar o original',()=>{
  const source = JSON.stringify(legacy);
  const migrated = FerroSaveCompat.decode(source,champions,{legacy:true});
  assert.deepEqual(migrated,{...legacy,lastWonWave:6});
  assert.deepEqual(FerroSaveCompat.decode(JSON.stringify(migrated),champions),migrated);
  assert.equal(FerroSaveCompat.decode(JSON.stringify(migrated),champions,{legacy:true}),null);
});

test('preparações atuais preservam personagens, equipamentos, posturas e estatísticas',()=>{
  const current = {
    ...legacy,lastWonWave:6,teamP1:['frosk','nymara'],
    owned:{...legacy.owned,nymara:{level:3,stars:1,xp:2,itemIds:['amplificador'],stance:'guard'}},
    activeBlessings:['ritmo_quebrado'],matchAchievements:['wave5'],
    matchStats:{frosk:{healingReceived:10}},waveReports:[{wave:6,result:'victory'}]
  };
  assert.deepEqual(FerroSaveCompat.decode(JSON.stringify(current),champions),current);
});

test('snapshot incompleto ou malformado é recusado sem escrever ou apagar dados',()=>{
  for(const change of [
    {owned:{frosk:{level:4,stars:2,itemIds:{}}}},
    {owned:{frosk:{level:4,stars:9,itemIds:[]}}},
    {itemInventory:{placa_blindagem:-1}},
    {teamP1:['frosk','frosk']},
    {waveReports:'invalid'},
    {teamP1Positions:{frosk:{q:50,r:0}}}
  ]){
    const source = JSON.stringify({...legacy,lastWonWave:6,...change});
    assert.equal(FerroSaveCompat.decode(source,champions),null);
  }
  assert.equal(FerroSaveCompat.decode('{',champions),null);
  assert.equal(FerroSaveCompat.decode(null,champions),null);
});

test('ensaio em cópia: falha de gravação e rollback mantêm os bytes lidos pela main',()=>{
  const source = JSON.stringify(legacy);
  const store = new Map([
    [oldKey,source],['ferroLancaMusicEnabled','false'],['ferroLancaEffectsEnabled','true'],
    ['ferroLancaAchievements_v1','["wave5"]'],
    ['ferroLancaExperimentalPrep_v2WaveTransitionQA','fixture'],
    ['ferroLancaExperimentalPendingRecordsV1','pending']
  ]);
  const before = new Map(store);
  const converted = FerroSaveCompat.decode(store.get(oldKey),champions,{legacy:true});
  const copy = JSON.stringify(converted);
  const failStorage = {setItem(){throw new Error('quota');}};
  assert.throws(()=>failStorage.setItem(candidateKey,copy),/quota/);
  assert.deepEqual(store,before);
  store.set(candidateKey,copy);
  assert.equal(FerroSaveCompat.decode(store.get(candidateKey),champions).coins,164);
  // The earlier build reads its own key. It doesn't need to interpret any candidate data.
  assert.equal(store.get(oldKey),source);
  assert.equal(store.get('ferroLancaMusicEnabled'),'false');
  assert.equal(store.get('ferroLancaAchievements_v1'),'["wave5"]');
  store.delete(candidateKey);
  assert.deepEqual(store,before);
});

test('candidato ignora parâmetros de fixture e conserva namespace próprio',()=>{
  const prelude = game.slice(0,game.indexOf('const MUSIC_PREFERENCE'));
  const state = {window:{FerroDistribution:'candidate'},URLSearchParams,location:{
    search:'?invasion=1&stackLab=ima&transitionQA=1&failAssembly=1&combustion=splash&leaderboard=qa'
  }};
  const flags = runInNewContext(prelude+
    '\n[unifiedCampaign, stacksEnabled, ruptureEnabled,enemySpecialsEnabled,invasionQaEnabled,transitionQa,failNextWaveAssembly,combustionSplash,invasionQaParams.get("leaderboard"),experimentalStorageKey("prep")]',state);
  assert.deepEqual(Array.from(flags),[true,true,true,true,false,false,false,false,null,'prepReleaseCandidate']);
});

test('placar bloqueia publicação e curtidas mesmo se um conector estiver presente',async()=>{
  let writes=0;
  const state = {
    leaderboardWritesEnabled:false,
    window:{__lb:{ready:true,runTransaction:()=>writes++,updateDoc:()=>writes++}},
    recordWrites:new Map()
  };
  runInNewContext([fn('queueMyResult'),fn('postMyResult'),fn('likeEntry')].join('\n'),state);
  assert.throws(()=>state.queueMyResult(),/desativada/);
  await assert.rejects(state.postMyResult({id:'mock',payload:{}}),/desativada/);
  await state.likeEntry('mock',{});
  assert.equal(writes,0);
});

test('ordenações do placar mantêm atividade recente e recorde legado separados',()=>{
  const make = runInNewContext(fn('makeLeaderboardFixture')+'\nmakeLeaderboardFixture',{});
  assert.equal(make('createdAt').docs[0].id,'fresh');
  assert.ok(make('createdAt').docs.every(row=>row.id!=='legacy'));
  assert.equal(make('maxWave').docs[0].id,'legacy');
  assert.ok(make('maxWave').docs.every(row=>row.id!=='fresh'));
});
