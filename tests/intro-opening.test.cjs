const assert = require('node:assert/strict');
const {test} = require('node:test');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {runInNewContext} = require('node:vm');

const game = readFileSync(join(__dirname,'../js/game.js'),'utf8');
const opening = game.slice(game.indexOf('(function(){'),game.indexOf('/* ============ TUTORIAL GUIADO'));
const node = ()=>({
  events:{},style:{setProperty(){}},classes:new Set(),
  get classList(){ return {add:name=>this.classes.add(name),remove:name=>this.classes.delete(name)}; },
  setAttribute(){},appendChild(child){ child.parentNode=this; },
  addEventListener(name,action){ this.events[name]=action; },
  remove(){this.parentNode=null;},focus(){this.focused=true;},
  querySelector(){return {getAttribute:()=> 'data:audio/mpeg;base64,AA=='};}
});

function launch(reduced){
  const ids = Object.fromEntries(['intro-preshow','intro-screen','intro-press-start-btn','intro-subtitle',
    'intro-glow-wrap','intro-music'].map(id=>[id,node()]));
  ids['intro-subtitle'].hidden = true;
  const created=[],scheduled=new Map(),offsets=[];
  let time=0,next=0;
  const audioParam = ()=>({value:0});
  const window = {innerWidth:1200,innerHeight:800,addEventListener(){},matchMedia:()=>({matches:reduced}),
    AudioContext:class {
      state='running';
      destination={};
      createGain(){return {gain:audioParam(),connect(){}};}
      createBufferSource(){return {connect(){},start(_when,offset){offsets.push(offset);},stop(){}};}
      decodeAudioData(_bytes,done){done({duration:100});}
    }};
  runInNewContext(opening,{window,document:{
    getElementById:id=>ids[id] ?? null,
    createElement:()=>{const el=node();created.push(el);return el;},addEventListener(){}
  },musicEnabled:true,atob,performance:{now:()=>time},requestAnimationFrame(){},
  setTimeout:(action,delay)=>{scheduled.set(++next,{at:time+delay,action});return next;},
  clearTimeout:id=>scheduled.delete(id)});
  return {
    ids,offsets,
    entry:created.find(el=>el.id==='intro-entry-btn'),
    skip:created.find(el=>el.id==='intro-skip-btn'),
    tick(ms){
      const until=time+ms;
      for(const [id,{at,action}] of scheduled){
        if(at>until) continue;
        time=at;
        scheduled.delete(id);
        action();
      }
      time=until;
    }
  };
}

for(const reduced of [false,true]){
  test(`abertura em etapas com movimento ${reduced?'reduzido':'normal'}`,()=>{
    const {ids,offsets,entry,skip,tick}=launch(reduced);
    const screen=ids['intro-screen'],subtitle=ids['intro-subtitle'],start=ids['intro-press-start-btn'];
    entry.events.click();
    assert.equal(screen.style.display,'flex');
    assert.equal(subtitle.hidden,true);
    assert.equal(start.disabled,true);
    assert.equal(skip.disabled,false);
    assert.deepEqual(offsets,[23.25]);
    tick(749);
    assert.equal(screen.classes.has('rupture-impact'),false);
    tick(1);
    assert.equal(screen.classes.has('rupture-impact'),true);
    assert.equal(subtitle.hidden,true);
    assert.equal(start.disabled,true);
    tick(1000);
    assert.equal(subtitle.hidden,false);
    assert.equal(start.disabled,false);
    assert.equal(skip.hidden,true);
    assert.equal(screen.classes.has('reveal-instant'),false);
  });

  test(`pulo explícito com movimento ${reduced?'reduzido':'normal'}`,()=>{
    const {ids,offsets,entry,skip,tick}=launch(reduced);
    entry.events.click();
    skip.events.click({preventDefault(){},stopPropagation(){}});
    tick(2000);
    assert.equal(ids['intro-screen'].classes.has('rupture-impact'),false);
    assert.equal(ids['intro-screen'].classes.has('reveal-instant'),true);
    assert.equal(ids['intro-subtitle'].hidden,false);
    assert.equal(ids['intro-press-start-btn'].focused,true);
    assert.deepEqual(offsets,[23.25,24]);
  });
}
