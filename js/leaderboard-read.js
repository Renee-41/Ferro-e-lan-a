/* Official history uses a bounded Firestore list request. No write SDK is loaded. */
(function(root){
  const endpoint = 'https://firestore.googleapis.com/v1/projects/ferro-lanca/databases/(default)/documents/leaderboard';

  function value(field){
    if(!field) return undefined;
    if(Object.hasOwn(field,'stringValue')) return field.stringValue;
    if(Object.hasOwn(field,'integerValue')) return Number(field.integerValue);
    if(Object.hasOwn(field,'doubleValue')) return Number(field.doubleValue);
    if(Object.hasOwn(field,'timestampValue')) return {toDate:()=>new Date(field.timestampValue)};
    if(Object.hasOwn(field,'arrayValue')) return (field.arrayValue.values ?? []).map(value);
    if(Object.hasOwn(field,'mapValue')) return fields(field.mapValue.fields);
    return undefined;
  }

  function fields(data){
    return Object.fromEntries(Object.entries(data ?? {}).map(([key,field])=>[key,value(field)]));
  }

  async function read(sort, fetchHistory=fetch){
    if(sort!=='createdAt' && sort!=='maxWave') throw new RangeError('Ordenação inválida.');
    const params = new URLSearchParams({pageSize:'30',orderBy:sort+' desc'});
    for(const field of ['playerName','maxWave','createdAt','team','badges','likes']) params.append('mask.fieldPaths',field);
    const response = await fetchHistory(endpoint+'?'+params,{method:'GET',credentials:'omit',signal:AbortSignal.timeout(8000)});
    if(!response.ok) throw new Error('Histórico indisponível (HTTP '+response.status+').');
    const payload = await response.json();
    const docs = (payload.documents ?? [])
      .filter(doc=>typeof doc.name==='string' && doc.fields)
      .slice(0,30)
      .map(doc=>({id:doc.name.split('/').at(-1),data:()=>fields(doc.fields)}));
    return {docs,empty:docs.length===0};
  }

  root.FerroHistoricalLeaderboard = Object.freeze({read});
})(typeof window==='undefined' ? module.exports : window);
