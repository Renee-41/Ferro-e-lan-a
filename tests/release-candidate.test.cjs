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

test('validação recusa corrupção interna, preservando o formato histórico válido',()=>{
  const items = {manopla:{},placa_blindagem:{},coroa_ferro:{isRelic:true}};
  const catalogs = {items,achievements:{rupture_victory:{}},blessings:{soberania_rachadura:{}}};
  const valid = {...legacy,lastWonWave:6,matchStats:{frosk:{damageDealt:22.5,kills:1}},
    waveReports:[{wave:6,result:'victory',elapsedWallMs:15,stats:{frosk:{damageDealt:22.5,kills:1}}}],
    activeBlessings:['soberania_rachadura'],matchAchievements:['rupture_victory'],
    ruptureState:{version:1,status:'victory',choice:'fight',wave:6,result:'victory',
      found:true,reward:0,rewardProcessed:true,blessing:'soberania_rachadura',
      encounter:{planned:20,spawned:20,cap:6,stats:{frosk:{kills:20}}}}};
  const decode = raw=>FerroSaveCompat.decode(raw,champions,catalogs);
  assert.deepEqual(decode(JSON.stringify(valid)),valid);
  for(const patch of [
    {matchStats:{frosk:{damageTaken:-1}}}, {matchStats:{frosk:{kills:0.25}}},
    {matchStats:{frosk:{damageDealt:'30'}}}, {matchStats:{unknown:{kills:1}}},
    {waveReports:[{wave:7,result:'victory'}]}, {waveReports:[valid.waveReports[0],valid.waveReports[0]]},
    {waveReports:[{wave:4,result:'victory',stats:{frosk:{healingDone:null}}}]},
    {waveReports:[{wave:4,result:'victory',invasion:{planned:6,spawned:7,cap:3}}]},
    {itemInventory:{unknown:4}}, {owned:{frosk:{...legacy.owned.frosk,relicId:'manopla'}}},
    {ruptureState:{...valid.ruptureState,curse:'rachadura_consumiu_voce'}},
    {ruptureState:{...valid.ruptureState,status:'started'}},
    {ruptureState:{...valid.ruptureState,encounter:{planned:20,spawned:19,cap:6}}},
    {matchAchievements:['unknown']}, {activeBlessings:['unknown']}
  ]) assert.equal(decode(JSON.stringify({...valid,...patch})),null,JSON.stringify(patch));
  assert.equal(decode(JSON.stringify(valid).replace('22.5','1e309')),null);
  assert.deepEqual(decode(JSON.stringify({...legacy,lastWonWave:6})),{...legacy,lastWonWave:6});
});

test('migração real: cópia oficial, falha de recibo, recarga e preservação no rollback',()=>{
  const keys = new Map([
    [oldKey,JSON.stringify(legacy)],
    ['ferroLancaMusicEnabled','false'],['ferroLancaEffectsEnabled','true'],
    ['ferroLancaAchievements_v1','["wave5"]'],
    ['ferroLancaPersonalRecords','{"maxWave":7,"maxDamageByChamp":{"frosk":22}}'],
    ['ferroLancaCltMode','1'],['ferroLancaPlayerName','Renee'],
    ['ferroLancaExperimentalAchievements_v1ReleaseCandidate','["rupture_victory"]'],
    ['ferroLancaQaAutoRounds','1'],[candidateKey,'fixture'],
    ['ferroLancaPendingRecordsV1','[{"id":"old"}]']
  ]);
  const before = new Map(keys);
  let failMarker = true;
  const storage = {
    getItem:key=>keys.get(key) ?? null,
    setItem(key,value){
      if(failMarker && key==='ferroLancaSnapshotMigration_ADR_v1') throw Error('quota');
      keys.set(key,value);
    }
  };
  const prepKey = FerroSaveCompat.officialKey('ferroLancaExperimentalPrep_v2');
  assert.equal(FerroSaveCompat.migrateOfficialProfile(storage),'migrated');
  assert.throws(()=>FerroSaveCompat.migrateOfficialSnapshot(storage,champions),/quota/);
  for(const [key,raw] of before) assert.equal(keys.get(key),raw);
  failMarker = false;
  assert.equal(FerroSaveCompat.migrateOfficialSnapshot(storage,champions),'kept-destination');
  assert.equal(JSON.parse(keys.get(prepKey)).lastWonWave,6);
  assert.equal(keys.get('ferroLancaAchievements_v1_ADR'),'["wave5"]');
  assert.equal(keys.get('ferroLancaMusicEnabled_ADR'),'false');
  assert.equal(keys.get('ferroLancaCltMode_ADR'),'1');
  assert.equal(keys.has('ferroLancaAutoRoundsADR'),false);
  assert.equal(keys.has('ferroLancaPendingRecordsV1_ADR'),false);
  keys.delete(prepKey); // the first valid combat consumes the converted preparation
  assert.equal(FerroSaveCompat.migrateOfficialSnapshot(storage,champions),'already-migrated');
  assert.equal(keys.has(prepKey),false);
  keys.set('ferroLancaAchievements_v1_ADR','["wave5","rupture_victory"]');
  assert.equal(FerroSaveCompat.migrateOfficialProfile(storage),'already-migrated');
  assert.equal(keys.get('ferroLancaAchievements_v1_ADR'),'["wave5","rupture_victory"]');
  for(const [key,raw] of before) assert.equal(keys.get(key),raw);
});

test('leitor do histórico usa só GET, sem credenciais e com projeção limitada',async()=>{
  const {FerroHistoricalLeaderboard} = require('../js/leaderboard-read.js');
  for(const sort of ['createdAt','maxWave']){
    const result = await FerroHistoricalLeaderboard.read(sort,async(url,options)=>{
      const path = new URL(url);
      assert.equal(path.hostname,'firestore.googleapis.com');
      assert.equal(path.searchParams.get('orderBy'),sort+' desc');
      assert.equal(path.searchParams.get('pageSize'),'30');
      assert.equal(options.method,'GET');
      assert.equal(options.credentials,'omit');
      return {ok:true,json:async()=>({documents:[{name:'documents/leaderboard/mock',fields:{
        playerName:{stringValue:'Histórico'},maxWave:{integerValue:'22'},likes:{integerValue:'2'},
        createdAt:{timestampValue:'2026-12-01T00:00:00Z'}
      }}]})};
    });
    assert.equal(result.docs[0].data().maxWave,22);
    assert.equal(result.docs[0].data().createdAt.toDate().getUTCDate(),1);
  }
  await assert.rejects(FerroHistoricalLeaderboard.read('maxWave',async()=>({ok:false,status:403})),/403/);
});

test('Auto só aciona controles próprios de preparação, inclusive após recarregar',()=>{
  const code = readFileSync(join(__dirname,'../js/qa-run-flow.js'),'utf8');
  const storage = new Map();
  const run = ()=>{
    const buttons = new Map();
    const make = id=>({id,shown:false,disabled:false,textContent:'',clicks:0,style:{},
      classList:{toggle(){},contains:()=>buttons.get(id)?.shown},
      getClientRects(){return this.shown?[{}]:[];},click(){this.clicks++;},
      querySelector:()=>null,addEventListener(){},appendChild(){},
      contains:el=>id==='prep-overlay' && el.id==='skip-prep-btn'});
    for(const id of ['intro-preshow','intro-screen','intro-skip-btn','intro-press-start-btn','skip-prep-btn',
      'prep-overlay','screen-position','confirm-position-btn','reset-position-btn','other-skip']) buttons.set(id,make(id));
    const state = {
      window:{FerroDistribution:'official'},mode:'pve',safePrep:true,battleActive:false,waveAssemblyPending:false,
      posConfirmCallback:()=>{},wave:1,lastWonWave:1,modal:false,
      document:{getElementById:id=>buttons.get(id) ?? null,createElement:()=>make('temp'),
        querySelectorAll:()=>[],querySelector:()=>state.modal?{}:null,head:make('head'),body:make('body'),
        addEventListener(){}},
      localStorage:{getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)},
      getComputedStyle:el=>({display:el.shown?'block':'none'}),
      MutationObserver:class {observe(){}},setTimeout:action=>action(),setInterval:action=>{state.tick=action;}
    };
    runInNewContext(code,state);
    return {state,button:id=>buttons.get(id),flow:state.window.FerroQaRunFlow};
  };
  const first = run();
  assert.equal(first.flow.getAuto(),false);
  first.button('skip-prep-btn').shown = true;
  first.state.tick();
  assert.equal(first.button('skip-prep-btn').clicks,0);
  first.flow.setAuto(true);
  first.state.tick();
  assert.equal(first.button('skip-prep-btn').clicks,1);
  const next = run();
  assert.equal(next.flow.getAuto(),true);
  next.button('skip-prep-btn').shown = true;
  next.button('intro-preshow').shown = true;
  next.button('intro-screen').shown = true;
  next.button('intro-skip-btn').shown = true;
  next.button('intro-press-start-btn').shown = true;
  next.button('other-skip').shown = true;
  next.state.tick();
  for(const id of ['skip-prep-btn','intro-skip-btn','intro-press-start-btn','other-skip']) assert.equal(next.button(id).clicks,0);
  next.button('intro-preshow').shown = false;
  next.button('intro-screen').shown = false;
  next.state.wave = 2;
  next.button('screen-position').shown = true;
  next.button('confirm-position-btn').shown = true;
  next.state.modal = true;
  next.state.tick();
  assert.equal(next.button('confirm-position-btn').clicks,0);
  next.state.modal = false;
  next.state.tick();
  assert.equal(next.button('confirm-position-btn').clicks,1);
  next.flow.setAuto(false);
  assert.equal(run().flow.getAuto(),false);
});

test('entrada oficial ativa a expansão sem interpretar flags de QA ou ler chaves experimentais',()=>{
  const prelude = game.slice(0,game.indexOf('const MUSIC_PREFERENCE'));
  const state = {window:{FerroDistribution:'official',FerroSaveCompat},URLSearchParams,
    localStorage:{getItem:()=>null,setItem(){}},
    location:{search:'?campaign=legacy&invasion=1&profile=1&stackLab=ima&ruptureFixture=win&relics=equipped&leaderboard=qa&combustion=splash'}
  };
  const flags = runInNewContext(prelude+
    '\n[unifiedCampaign, stacksEnabled, ruptureEnabled, invasionQaEnabled, transitionQa, combustionSplash, ruptureFixture, ruptureQaCase, invasionQaParams.has("profile"), experimentalStorageKey("ferroLancaExperimentalAchievements_v1")]',state);
  assert.deepEqual(Array.from(flags),[true,true,true,false,false,false,null,null,false,'ferroLancaAchievements_v1_ADR']);
});
