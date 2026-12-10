/* Validação do checkpoint antes de alterar o estado em memória. */
(function(root){
  const isRecord = value=>value!==null && typeof value==='object' && !Array.isArray(value);
  const isCount = value=>Number.isSafeInteger(value) && value>=0;
  const isAmount = value=>Number.isFinite(value) && value>=0;
  const isId = value=>typeof value==='string' && /^[a-z][a-z0-9_]*$/.test(value);

  const ownId = (catalog,id)=>isId(id) && (!catalog || Object.hasOwn(catalog,id));
  const optional = (object,key,valid)=>!Object.hasOwn(object,key) || valid(object[key]);
  const isBool = value=>typeof value==='boolean';
  const oneOf = (...values)=>value=>values.includes(value);
  const records = (object,keyCheck,valueCheck)=>isRecord(object) &&
    Object.entries(object).every(([key,value])=>keyCheck(key) && valueCheck(value));
  const unitId = value=>isCount(value) || typeof value==='string' && /^[a-z0-9_-]+$/i.test(value);
  const result = oneOf('victory','defeat');
  const counters = new Set(['kills','deaths','corruptionKills','corruptionAffected']);
  const stats = (table,champions)=>records(table,id=>ownId(champions,id) ||
    ['arena','devorador','tentacle','tentaculo'].includes(id),
    entry=>records(entry,key=>/^[a-z][a-zA-Z0-9_]*$/.test(key),isAmount) &&
      Object.entries(entry).every(([key,value])=>!counters.has(key) || isCount(value)));

  function telemetry(report, catalogs){
    return optional(report,'elapsedWallMs',isCount) &&
      optional(report,'stats',entry=>stats(entry,catalogs.champions)) &&
      optional(report,'stackEvents',events=>Array.isArray(events) && events.every(event=>
        isRecord(event) && typeof event.type==='string' && /^[a-z][a-z-]+$/.test(event.type) &&
        validTelemetryValue(event))) &&
      optional(report,'enemySpecials',data=>isRecord(data) && isCount(data.planned) &&
        Array.isArray(data.introduced) && data.introduced.length<=data.planned &&
        data.introduced.every(entry=>isRecord(entry) && unitId(entry.id) && ownId(catalogs.enemies,entry.enemy) &&
          ownId(catalogs.specials,entry.skill) && isCount(entry.activations) && isAmount(entry.healing) &&
          Array.isArray(entry.control) && entry.control.every(control=>isRecord(control) && isId(control.kind) &&
            unitId(control.target) && isAmount(control.requestedMs) && isAmount(control.appliedMs))));
  }

  function validTelemetryValue(value){
    if(typeof value==='number') return isAmount(value);
    if(value===null || typeof value==='boolean' || typeof value==='string') return true;
    if(Array.isArray(value)) return value.every(validTelemetryValue);
    return records(value,key=>/^[a-z][a-zA-Z0-9_]*$/.test(key),validTelemetryValue);
  }

  const validInvasion = data=>isRecord(data) && isCount(data.planned) && data.planned>0 &&
    isCount(data.spawned) && data.spawned<=data.planned &&
    isCount(data.cap) && data.cap>0 && data.cap<=data.planned;

  function validRupture(state,save,catalogs){
    if(!isRecord(state) || state.version!==1 || !oneOf('idle','pending','fled','victory','defeat')(state.status) ||
      !optional(state,'found',isBool) || !optional(state,'rewardProcessed',isBool) ||
      !optional(state,'choice',oneOf(null,'fight','flee')) || !optional(state,'result',oneOf(null,'fled','victory','defeat')) ||
      !optional(state,'blessing',oneOf(null,'soberania_rachadura')) ||
      !optional(state,'curse',oneOf(null,'rachadura_consumiu_voce')) ||
      !optional(state,'reward',isCount)) return false;
    if(state.status!=='idle' && (!isCount(state.wave) || state.wave<1 || state.wave>save.wave)) return false;
    if(state.status==='pending' && state.wave!==save.wave) return false;
    if(state.result!=null && state.result!==state.status) return false;
    if(state.choice==='flee' && state.status!=='fled' || state.choice==='fight' && !result(state.status)) return false;
    if(state.blessing && (state.status!=='victory' || !save.activeBlessings?.includes(state.blessing)) ||
      state.curse && state.status!=='defeat' ||
      save.activeBlessings?.includes('soberania_rachadura') && state.blessing!=='soberania_rachadura') return false;
    if(state.rewardProcessed && (state.status==='pending' || state.status==='idle' ||
      state.status==='victory' && !state.blessing || state.status==='defeat' && !state.curse)) return false;
    return optional(state,'carriers',carriers=>Array.isArray(carriers) && carriers.length===3 &&
      new Set(carriers.map(entry=>entry?.relic)).size===3 && new Set(carriers.map(entry=>entry?.champion)).size===3 &&
      carriers.every(entry=>isRecord(entry) && ownId(catalogs.champions,entry.champion) &&
        oneOf('coroa_ferro','fragmento_corrompido','nucleo_rachadura')(entry.relic))) &&
      optional(state,'encounter',encounter=>result(state.status) && validInvasion(encounter) &&
        telemetry(encounter,catalogs) && (state.status!=='victory' || encounter.spawned===encounter.planned));
  }

  function decode(raw, champions, {legacy=false,items,blessings,achievements,enemies,specials,stances}={}){
    try{
      const save = JSON.parse(raw);
      if(!isRecord(save) || !isCount(save.wave) || save.wave<1 ||
        !Array.isArray(save.teamP1) || save.teamP1.length<1 || save.teamP1.length>8 ||
        new Set(save.teamP1).size!==save.teamP1.length ||
        !isRecord(save.owned) || !isCount(save.coins) || !isRecord(save.itemInventory)) return null;

      if(legacy){
        // The official v1 stores the next wave to play, without battle reports.
        if(Object.hasOwn(save,'lastWonWave') || Object.hasOwn(save,'waveReports')) return null;
        save.lastWonWave = save.wave-1;
      }
      if(save.lastWonWave!==save.wave-1 || save.RADIUS!==undefined && ![4,8].includes(save.RADIUS)) return null;

      for(const [id,progress] of Object.entries(save.owned)){
        if(!Object.hasOwn(champions,id) || !isRecord(progress) ||
          !isCount(progress.level) || progress.level<1 ||
          !Number.isInteger(progress.stars) || progress.stars<1 || progress.stars>4 ||
          !isAmount(progress.xp ?? 0) || !isCount(progress.copies ?? 0) ||
          !Array.isArray(progress.itemIds) || progress.itemIds.length>5 ||
          progress.itemIds.some(item=>item!==null && (!ownId(items,item) || items?.[item]?.isRelic)) ||
          !optional(progress,'relicId',id=>id===null || ownId(items,id) && (!items || items[id].isRelic)) ||
          !optional(progress,'stance',id=>ownId(stances,id)) || !optional(progress,'gelidaRevivesUsed',isCount)) return null;
      }
      if(save.teamP1.some(id=>!isId(id) || !Object.hasOwn(save.owned,id))) return null;
      for(const [id,quantity] of Object.entries(save.itemInventory)){
        if(!ownId(items,id) || !isCount(quantity)) return null;
      }
      const knownBlessing = id=>ownId(blessings,id) ||
        typeof id==='string' && /^rupture_checkpoint_(?:[1-9][0-9]*)$/.test(id);
      for(const [key,validId] of Object.entries({
        activeBlessings:knownBlessing,matchAchievements:id=>ownId(achievements,id),
        extraSlotChampIds:id=>Object.hasOwn(save.owned,id),newcomerChamps:id=>Object.hasOwn(champions,id),
        activeXpDebuffs:id=>Object.hasOwn(champions,id)
      })){
        if(!optional(save,key,entries=>Array.isArray(entries) && entries.every(validId))) return null;
      }
      if(!optional(save,'teamP1Positions',positions=>records(positions,id=>Object.hasOwn(champions,id),pos=>
        isRecord(pos) && Number.isInteger(pos.q) && Number.isInteger(pos.r) &&
        Math.max(Math.abs(pos.q),Math.abs(pos.r),Math.abs(pos.q+pos.r))<=(save.RADIUS ?? 8)))) return null;
      for(const key of ['totalCoinsThisRun','bestWaveEver','teamExpansionTier','bossDefeatCount','currentEnemyCount']){
        if(!optional(save,key,isCount)) return null;
      }
      if(!optional(save,'arenaExpanded',isBool) ||
        !optional(save,'currentStarterChamp',id=>Object.hasOwn(champions,id)) ||
        !optional(save,'pendingXpDebuffChamp',id=>id===null || Object.hasOwn(champions,id)) ||
        !optional(save,'banterNextRoundPve',entry=>records(entry,id=>/^[a-z0-9_-]+$/.test(id),isCount)) ||
        !optional(save,'jedegarProgress',entry=>records(entry,isId,row=>isRecord(row) &&
          optional(row,'pillarsBuilt',isCount) &&
          ['milestoneReached','lowHpUsed','firstPillarAnnounced'].every(key=>optional(row,key,isBool))))) return null;
      const catalogs = {champions,enemies,specials};
      if(!optional(save,'matchStats',entry=>stats(entry,champions)) ||
        !optional(save,'ruptureState',state=>validRupture(state,save,catalogs)) ||
        save.activeBlessings?.includes('soberania_rachadura') && !save.ruptureState ||
        !optional(save,'waveReports',reports=>Array.isArray(reports) &&
          reports.every((report,index)=>isRecord(report) && isCount(report.wave) && report.wave>0 &&
            report.wave<=save.lastWonWave && (!index || report.wave>reports[index-1].wave) &&
            result(report.result) && telemetry(report,catalogs) && optional(report,'invasion',validInvasion)))) return null;
      return save;
    }catch{
      return null;
    }
  }

  const officialKey = key=>key.replace(/^ferroLancaExperimental/,'ferroLanca')+'_ADR';
  const legacySaveKey = 'ferroLancaSave_v1';
  const profileMarker = 'ferroLancaProfileMigration_ADR_v1';
  const saveMarker = 'ferroLancaSnapshotMigration_ADR_v1';
  const destination = officialKey('ferroLancaExperimentalPrep_v2');
  const parse = text=>{try{return JSON.parse(text);}catch{return undefined;}};
  const bit = oneOf('0','1');
  // Only canonical keys read by main are eligible. The QA Auto setting was shared by
  // previews on the old origin and therefore cannot be attributed to an official profile.
  const preferences = {
    MusicEnabled:oneOf('true','false'),EffectsEnabled:oneOf('true','false'),SoundPref:bit,
    SuggestionsEnabled:bit,CltMode:bit,
    CorruptedKills:raw=>/^\d+$/.test(raw) && isCount(Number(raw)),
    PlayerName:raw=>raw.length<=24,
    Achievements_v1:raw=>{
      const ids = parse(raw);
      return Array.isArray(ids) && ids.every(isId) &&
        !ids.some(id=>['rupture_discovered','rupture_victory','rupture_defeat'].includes(id));
    },
    PersonalRecords:raw=>{
      const record = parse(raw);
      return isRecord(record) && isCount(record.maxWave) && records(record.maxDamageByChamp,isId,isAmount);
    }
  };

  function migrateOfficialProfile(storage){
    if(storage.getItem(profileMarker)!==null) return 'already-migrated';
    const copied = [], invalid = [];
    for(const [suffix,valid] of Object.entries(preferences)){
      const source = 'ferroLanca'+suffix;
      const raw = storage.getItem(source);
      if(raw===null) continue;
      if(!valid(raw)){ invalid.push(source); continue; }
      const target = officialKey(source);
      if(storage.getItem(target)===null){
        storage.setItem(target,raw);
        if(storage.getItem(target)!==raw) throw new Error('Falha ao verificar cópia de perfil.');
      }
      copied.push(source);
    }
    storage.setItem(profileMarker,JSON.stringify({version:1,copied,invalid}));
    return 'migrated';
  }

  function migrateOfficialSnapshot(storage,champions,catalogs){
    if(storage.getItem(saveMarker)!==null) return 'already-migrated';
    const raw = storage.getItem(legacySaveKey);
    const existing = storage.getItem(destination);
    const snapshot = raw===null ? null : decode(raw,champions,{...catalogs,legacy:true});
    if(raw!==null && !snapshot && existing===null) return 'invalid-source';
    const status = existing!==null ? 'kept-destination' : snapshot ? 'migrated' : 'no-source';
    if(status==='migrated'){
      const converted = JSON.stringify(snapshot);
      storage.setItem(destination,converted);
      if(storage.getItem(destination)!==converted) throw new Error('Falha ao verificar cópia de preparação.');
    }
    storage.setItem(saveMarker,JSON.stringify({version:1,status,source:legacySaveKey}));
    return status;
  }

  root.FerroSaveCompat = Object.freeze({decode,officialKey,migrateOfficialProfile,migrateOfficialSnapshot});
})(typeof window==='undefined' ? module.exports : window);
