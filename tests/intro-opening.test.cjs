const assert = require('node:assert/strict');
const {test} = require('node:test');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {runInNewContext} = require('node:vm');

const game = readFileSync(join(__dirname,'../js/game.js'),'utf8');
const opening = game.slice(game.indexOf('(function(){'),game.indexOf('/* ============ TUTORIAL GUIADO'));
const node = ()=>({
  events:{},dataset:{},style:{setProperty(key,value){this[key]=value;}},classes:new Set(),
  get classList(){ return {add:name=>this.classes.add(name),remove:name=>this.classes.delete(name),
    toggle:(name,force)=>{ (force ?? !this.classes.has(name)) ? this.classes.add(name) : this.classes.delete(name); }}; },
  setAttribute(){},appendChild(child){ child.parentNode=this; },
  addEventListener(name,action){ this.events[name]=action; },
  remove(){this.parentNode=null;},focus(){this.focused=true;},
  querySelector(){return {getAttribute:()=> 'data:audio/mpeg;base64,AA=='};}
});

function launch(reduced){
  const ids = Object.fromEntries(['intro-preshow','intro-screen','intro-press-start-btn','intro-subtitle',
    'intro-glow-wrap','intro-music'].map(id=>[id,node()]));
  const credits = ['studio','partner','author','presents'].map(credit=>{const el=node();el.dataset.credit=credit;return el;});
  const created=[],scheduled=new Map(),offsets=[],gains=[];
  let time=0,next=0;
  const audioParam = ()=>({value:0});
  const window = {innerWidth:1200,innerHeight:800,addEventListener(){},matchMedia:()=>({matches:reduced}),
    AudioContext:class {
      state='running';
      destination={};
      createGain(){const gain=audioParam();gains.push(gain);return {gain,connect(){}};}
      createBufferSource(){return {connect(){},start(_when,offset){offsets.push(offset);},stop(){}};}
      decodeAudioData(_bytes,done){done({duration:100});}
    }};
  function schedule(action,delay,repeat=false){scheduled.set(++next,{at:time+delay,action,repeat:repeat?delay:0});return next;}
  runInNewContext(opening,{window,document:{
    getElementById:id=>ids[id] ?? null,
    querySelectorAll:selector=>selector==='#intro-credits .intro-credit'?credits:[],
    createElement:()=>{const el=node();created.push(el);return el;},addEventListener(){}
  },musicEnabled:true,atob,performance:{now:()=>time},requestAnimationFrame(){},
  setTimeout:schedule,setInterval:(action,delay)=>schedule(action,delay,true),
  clearInterval:id=>scheduled.delete(id)});
  return {
    ids,offsets,gains,
    shown:()=>credits.filter(el=>el.classes.has('show')).map(el=>el.dataset.credit),
    entry:created.find(el=>el.id==='intro-entry-btn'),
    skip:created.find(el=>el.id==='intro-skip-btn'),
    tick(ms){
      const until=time+ms;
      while(scheduled.size){
        const [id,event]=[...scheduled].sort((left,right)=>left[1].at-right[1].at)[0];
        if(event.at>until) break;
        time=event.at;
        if(event.repeat) event.at+=event.repeat;
        else scheduled.delete(id);
        event.action();
      }
      time=until;
    }
  };
}

for(const reduced of [false,true]){
  test(`relógio original e clímax da expansão com movimento ${reduced?'reduzido':'normal'}`,()=>{
    const {ids,offsets,gains,entry,skip,tick,shown}=launch(reduced);
    const screen=ids['intro-screen'],subtitle=ids['intro-subtitle'],start=ids['intro-press-start-btn'];
    tick(30000);
    assert.deepEqual(offsets,[]);
    entry.events.click();
    assert.equal(screen.style.display,undefined);
    assert.equal(skip.disabled,false);
    assert.deepEqual(offsets,[0]);
    assert.equal(gains[0].value,0.1 * 0.7);
    const preshow=ids['intro-preshow'];
    // Marcos da abertura original: cartões entre 1 s e 21 s, clímax aos 24 s.
    tick(1200);  assert.deepEqual(shown(),['studio']);
    tick(4800);  assert.deepEqual(shown(),['partner']);      // 6,0 s
    tick(5000);  assert.deepEqual(shown(),['author']);       // 11,0 s
    tick(1000);  assert.deepEqual(shown(),['author']);       // 12,0 s
    assert.equal(gains[0].value,(0.10 + 0.5**2*0.85)*0.7);
    tick(5000);  assert.deepEqual(shown(),['presents']);     // 17,0 s
    assert.equal(preshow.classes.has('intro-omen-on'),false);
    tick(4800);  assert.deepEqual(shown(),[]);               // 21,8 s
    assert.equal(preshow.classes.has('intro-omen-on'),true);
    assert.equal(preshow.style['--intro-p'],(21.8/24).toFixed(3));
    tick(2199);
    assert.equal(screen.style.display,undefined);
    tick(1);
    assert.equal(screen.style.display,'flex');
    assert.equal(screen.dataset.introClimax,'clock');
    assert.equal(screen.classes.has('intro-reduced-motion'),reduced);
    assert.equal(start.disabled,true);
    assert.equal(screen.classes.has('impact-shake'),!reduced);
    assert.equal(ids['intro-glow-wrap'].classes.has('show'),false);
    tick(700);
    assert.equal(ids['intro-glow-wrap'].classes.has('show'),true);
    assert.equal(subtitle.classes.has('intro-subtitle-ready'),false);
    tick(600);
    assert.equal(subtitle.classes.has('intro-subtitle-ready'),false);
    tick(649);
    assert.equal(subtitle.classes.has('intro-subtitle-ready'),false);
    tick(1);                                   // +1,95 s: estouro da rachadura
    assert.equal(subtitle.classes.has('intro-subtitle-ready'),reduced);
    assert.equal(start.disabled,true);
    tick(450);                                 // +2,4 s, igual à original
    assert.equal(start.disabled,false);
    tick(3600);
    assert.equal(gains[0].value,0.35*0.7);
    assert.deepEqual(offsets,[0]);
  });

  test(`Pular inicia o clímax sem confirmar PRESS START com movimento ${reduced?'reduzido':'normal'}`,()=>{
    const {ids,offsets,entry,skip,tick}=launch(reduced);
    const screen=ids['intro-screen'], start=ids['intro-press-start-btn'];
    entry.events.click();
    tick(1000);
    skip.events.click({preventDefault(){},stopPropagation(){}});
    assert.equal(screen.dataset.introClimax,'manual');
    assert.equal(start.disabled,true);
    assert.equal(ids['intro-subtitle'].classes.has('intro-subtitle-ready'),false);
    assert.deepEqual(offsets,[0,24]);
    tick(2400);
    assert.equal(start.disabled,false);
    assert.equal(start.focused,true);
    assert.equal(ids['intro-subtitle'].classes.has('intro-subtitle-ready'),reduced);
  });
}
