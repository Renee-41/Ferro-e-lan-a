/* Validação do checkpoint antes de alterar o estado em memória. */
(function(root){
  const isRecord = value=>value!==null && typeof value==='object' && !Array.isArray(value);
  const isCount = value=>Number.isSafeInteger(value) && value>=0;
  const isAmount = value=>Number.isFinite(value) && value>=0;
  const isId = value=>typeof value==='string' && /^[a-z][a-z0-9_]*$/.test(value);

  function decode(raw, champions, {legacy=false}={}){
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
          progress.itemIds.some(item=>item!==null && !isId(item))) return null;
      }
      if(save.teamP1.some(id=>!isId(id) || !Object.hasOwn(save.owned,id))) return null;
      for(const [id,quantity] of Object.entries(save.itemInventory)){
        if(!isId(id) || !isCount(quantity)) return null;
      }
      for(const key of ['activeBlessings','extraSlotChampIds','newcomerChamps','activeXpDebuffs','matchAchievements']){
        if(save[key]!==undefined && (!Array.isArray(save[key]) || save[key].some(id=>!isId(id)))) return null;
      }
      if(save.teamP1Positions!==undefined && (!isRecord(save.teamP1Positions) ||
        Object.values(save.teamP1Positions).some(pos=>!isRecord(pos) ||
          !Number.isInteger(pos.q) || !Number.isInteger(pos.r) || Math.max(Math.abs(pos.q),Math.abs(pos.r),Math.abs(pos.q+pos.r))>8))) return null;
      if(save.matchStats!==undefined && !isRecord(save.matchStats) ||
        save.waveReports!==undefined && !Array.isArray(save.waveReports)) return null;
      return save;
    }catch{
      return null;
    }
  }

  root.FerroSaveCompat = Object.freeze({decode});
})(typeof window==='undefined' ? module.exports : window);
