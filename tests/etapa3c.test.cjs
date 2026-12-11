const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {runInNewContext} = require('node:vm');
const {test} = require('node:test');
const assert = require('node:assert/strict');

const game = readFileSync(join(__dirname,'../js/game.js'),'utf8');
const support = readFileSync(join(__dirname,'../js/support-systems.js'),'utf8');
function load(name, context, source=game){
  const [,code] = source.match(new RegExp('^([ ]*)function '+name+'\\([^]*?\\n\\1}$','m'));
  const start = source.indexOf(code+'function '+name+'(');
  const end = source.indexOf('\n'+code+'}\n',start);
  const declaration = source.slice(start,end+code.length+2);
  return runInNewContext('('+declaration+')',context);
}

test('Rajada: 27, 20 e 20 com ATK 20; nova ativação sobrevive à resolução',()=>{
  const attacker = {champId:'nyx',range:3,atk:20,hitCount:2,special:'rajada',predatoryBonus:true};
  const target = {alive:true};
  const hits = [];
  let reactivate = false;
  attacker.cantMove = true;
  // Distância um remove o bônus de alcance para isolar o cálculo pedido.
  const context = {
    Math, performance:{now:()=>0}, frameCaptureActive:false,currentWeather:'normal',
    nearestEnemy:()=>target,chooseStanceTarget:(_,enemy)=>enemy,hexDistance:()=>1,
    tryAttackNearbyStructure:()=>false,zephStride:()=>{},tryKairoInterrupt:()=>false,
    recordEnemySpecial:()=>{},spawnCastEffect:()=>{},applyCombustion:()=>{},
    applyDamage:(_,__,damage)=>{
      hits.push(damage);
      if(reactivate && hits.length===1) attacker.predatoryBonus = true;
    }
  };
  const attack = load('doAction',context);
  attack(attacker);
  attack(attacker);
  assert.deepEqual(hits,[27,20,20]);
  hits.length = 0;
  Object.assign(attacker,{hitCount:2,predatoryBonus:true});
  reactivate = true;
  attack(attacker);
  assert.deepEqual(hits,[27,20]);
  assert.equal(attacker.predatoryBonus,true);
  attack(attacker);
  assert.deepEqual(hits,[27,20,27]);
});

test('Sobrecarga em HP parcial, quase cheio e cheio reconcilia autocura',()=>{
  const stats = {healingReceived:0,healingDone:0};
  const direct = new Map();
  const recordHeal = load('recordHeal',{statFor:()=>stats,tickDirectReceived:direct,SUPPORT_IDS:new Set(['raio'])},support);
  const events = [];
  const finish = load('finishRaioCombo',{
    stacksEnabled:true,window:{FerroSupportStats:{recordHeal}},log:()=>{},spawnCastEffect:()=>{},
    recordStackEvent:(type,data)=>events.push({type,...data})
  });
  const unit = {id:1,team:'player',champId:'raio',maxhp:100};
  for(const hp of [20,90,100]){
    Object.assign(unit,{hp,comboActive:true});
    finish(unit,0);
    assert.equal(unit.hp,Math.min(hp+60,100));
    assert.equal(unit.comboActive,false);
    assert.equal(unit.overloadRecovery,5000);
  }
  assert.deepEqual(events.map(event=>event.heal),[60,10,0]);
  assert.deepEqual(stats,{healingReceived:70,healingDone:0,selfHealing:70});
  assert.equal(direct.get(1),70);
});

test('A entrada HTML contabiliza a Sobrecarga sem o módulo opcional',()=>{
  const stats = {};
  const finish = load('finishRaioCombo',{
    stacksEnabled:true,window:{},ensureMatchStats:()=>stats,
    log:()=>{},spawnCastEffect:()=>{},recordStackEvent:()=>{}
  });
  const unit = {team:'player',champId:'raio',hp:50,maxhp:100};
  finish(unit,0);
  finish(unit,0);
  assert.deepEqual(stats,{healingReceived:50,selfHealing:50});
});

test('Combustão diferencia aplicação e renovação e bloqueia cascata de mortes',()=>{
  const pyra = {id:1,team:'player',champId:'pyra',atk:20};
  const [primary,secondary,third] = [2,3,4].map(id=>({id,team:'enemy',alive:true,hp:3}));
  const events = [];
  const context = {
    stacksEnabled:true,combustionBlastActive:false,units:[primary,secondary,third],
    hexDistance:(a,b)=>Math.abs(a.id-b.id),
    recordStackEvent:(type,data)=>events.push({type,...data}),
    applyDamage:(source,target,damage)=>{
      target.hp = Math.max(0,target.hp-damage);
      if(target.hp===0){ target.alive=false; explode(target); }
    }
  };
  const burn = load('applyCombustion',context);
  const explode = load('explodeCombustion',context);
  burn(pyra,primary,'direct');
  burn(pyra,secondary,'direct');
  burn(pyra,secondary,'native-explosion');
  assert.deepEqual(events.map(({action})=>action),['apply','apply','refresh']);
  assert.equal(secondary.combustion.damage,4);
  assert.equal(secondary.combustion.blast,9);
  assert.equal(secondary.combustion.remaining,3000);
  primary.alive=false;
  explode(primary);
  assert.equal(secondary.alive,false);
  assert.equal(third.hp,3);
  assert.equal(third.combustion,undefined);
  assert.deepEqual(events.at(-1),{type:'pyra-blast',source:1,trigger:2,target:3,damage:3});
});
