// Testes das regras de suspensão no emulador (projeto demo-*, nunca a produção).
// Uso: cd firebase && npm install && npm run test:rules   (requer Java 11+)
import {test, before, after, beforeEach} from 'node:test';
import {readFileSync} from 'node:fs';
import {initializeTestEnvironment, assertSucceeds, assertFails} from '@firebase/rules-unit-testing';
import {doc, getDoc, getDocs, setDoc, addDoc, updateDoc, deleteDoc, collection, query, orderBy, limit,
  increment, runTransaction, serverTimestamp} from 'firebase/firestore';

let env;
const entry = {playerName:'Comandante', maxWave:18, team:['ferrha'], badges:[], likes:3, createdAt:new Date('2026-12-01T12:00:00Z')};

before(async()=>{
  env = await initializeTestEnvironment({projectId:'demo-ferro-lanca',
    firestore:{rules:readFileSync(new URL('./firestore.rules',import.meta.url),'utf8'),host:'127.0.0.1',port:8080}});
});
after(async()=>env?.cleanup());
beforeEach(async()=>{
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async ctx=>{
    await setDoc(doc(ctx.firestore(),'leaderboard','hist-1'),entry);
    await setDoc(doc(ctx.firestore(),'leaderboard','hist-2'),{...entry,maxWave:9,createdAt:new Date('2026-12-05T12:00:00Z')});
  });
});
const anon = ()=>env.unauthenticatedContext().firestore();
const user = ()=>env.authenticatedContext('alguem').firestore();

test('leitura histórica: get e as duas ordenações do leitor oficial (30 registros)', async()=>{
  await assertSucceeds(getDoc(doc(anon(),'leaderboard','hist-1')));
  for(const field of ['createdAt','maxWave']){
    const snap = await assertSucceeds(getDocs(query(collection(anon(),'leaderboard'),orderBy(field,'desc'),limit(30))));
    if(snap.size!==2) throw new Error('esperava 2 registros históricos');
  }
});

test('leitura via REST GET, como js/leaderboard-read.js', async()=>{
  const base = 'http://127.0.0.1:8080/v1/projects/demo-ferro-lanca/databases/(default)/documents/leaderboard';
  const params = new URLSearchParams({pageSize:'30',orderBy:'maxWave desc'});
  for(const f of ['playerName','maxWave','createdAt','team','badges','likes']) params.append('mask.fieldPaths',f);
  const response = await fetch(base+'?'+params,{method:'GET'});
  if(!response.ok) throw new Error('GET recusado: HTTP '+response.status);
  const body = await response.json();
  if(body.documents?.length!==2) throw new Error('esperava 2 documentos');
});

for(const [label,db] of [['anônimo',anon],['autenticado',user]]){
  test(`publicação recusada (${label}): transação da V1.0, setDoc e addDoc de versões antigas`, async()=>{
    const ref = doc(db(),'leaderboard','novo-recorde');
    await assertFails(runTransaction(db(),async tx=>{
      const existing = await tx.get(ref);
      if(!existing.exists()) tx.set(ref,{...entry,createdAt:serverTimestamp()});
    }));
    await assertFails(setDoc(doc(db(),'leaderboard','outro'),entry));
    await assertFails(addDoc(collection(db(),'leaderboard'),entry));
  });
  test(`curtida, edição e exclusão recusadas (${label})`, async()=>{
    await assertFails(updateDoc(doc(db(),'leaderboard','hist-1'),{likes:increment(1)}));
    await assertFails(updateDoc(doc(db(),'leaderboard','hist-1'),{maxWave:999}));
    await assertFails(setDoc(doc(db(),'leaderboard','hist-1'),{...entry,maxWave:999}));
    await assertFails(deleteDoc(doc(db(),'leaderboard','hist-1')));
  });
}

test('dados históricos intactos após as tentativas', async()=>{
  await env.withSecurityRulesDisabled(async ctx=>{
    const snap = await getDoc(doc(ctx.firestore(),'leaderboard','hist-1'));
    if(snap.data().likes!==3 || snap.data().maxWave!==18) throw new Error('histórico alterado');
  });
});
