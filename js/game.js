const officialDistribution = window.FerroDistribution === 'official';
const releaseCandidate = officialDistribution || window.FerroDistribution === 'candidate';
const invasionQaParams = new URLSearchParams(releaseCandidate ? '' : location.search);
const unifiedCampaign = releaseCandidate || invasionQaParams.get('campaign')==='unified';
const stackLab = invasionQaParams.get('stackLab');
const stacksEnabled = unifiedCampaign || !!stackLab || invasionQaParams.get('stacks')==='1';
const combustionSplash = stacksEnabled && invasionQaParams.get('combustion')==='splash';
const invasionQaEnabled = invasionQaParams.get('invasion')==='1' || !!stackLab;
const invasionQaCap = Math.min(10, Math.max(2, Math.trunc(Number(invasionQaParams.get('cap'))) || 10));
const invasionFixture = invasionQaEnabled ? invasionQaParams.get('fixture') : null;
const transitionQa = unifiedCampaign && !invasionQaEnabled && invasionQaParams.get('transitionQA')==='1';
let failNextWaveAssembly = transitionQa && invasionQaParams.get('failAssembly')==='1';
const ruptureEnabled = !invasionQaEnabled && (unifiedCampaign || invasionQaParams.get('rupture')==='1');
const ruptureFixture = ruptureEnabled ? invasionQaParams.get('ruptureFixture') : null;
const ruptureQaCase = ruptureEnabled ? invasionQaParams.get('relics') : null;
const enemySpecialsEnabled = unifiedCampaign || invasionQaParams.get('specials')==='1';
function experimentalStorageKey(key){
  if(officialDistribution) return window.FerroSaveCompat.officialKey(key);
  if(releaseCandidate) return key+'ReleaseCandidate';
  if(unifiedCampaign) key += 'UnifiedCampaignQA';
  if(transitionQa) key += 'WaveTransitionQA';
  if(combustionSplash) key += 'CombustionSplashQA';
  if(invasionQaEnabled) return key+'InvasionQA';
  if(ruptureEnabled) key += 'RuptureQA'+(ruptureFixture ? '-'+ruptureFixture : '');
  if(ruptureQaCase) key += '-Relics-'+ruptureQaCase;
  else if(!ruptureEnabled && enemySpecialsEnabled) key += 'EnemySpecialsQA';
  return stacksEnabled ? key+'StacksQA' : key;
}
if(officialDistribution){
  try{ window.FerroSaveCompat.migrateOfficialProfile(localStorage); }
  catch(error){ console.warn('Preferências oficiais mantidas na origem.',error); }
}
const MUSIC_PREFERENCE = experimentalStorageKey('ferroLancaExperimentalMusicEnabled');
const EFFECTS_PREFERENCE = experimentalStorageKey('ferroLancaExperimentalEffectsEnabled');

function readAudioPreference(key, fallback){
  try{
    const saved = localStorage.getItem(key);
    if(saved !== null) return saved === 'true';
    if(key === EFFECTS_PREFERENCE){
      const legacy = localStorage.getItem(experimentalStorageKey('ferroLancaExperimentalSoundPref'));
      if(legacy === '0' || legacy === '1') return legacy === '1';
    }
    return fallback;
  }catch(e){ return fallback; }
}

function saveAudioPreference(key, enabled){
  try{ localStorage.setItem(key, String(enabled)); }catch(e){}
}

let musicEnabled = readAudioPreference(MUSIC_PREFERENCE, true);

(function(){
  const container = document.getElementById('intro-sparks-container');
  if(container){
    for(let i=0;i<26;i++){
      const s = document.createElement('div');
      s.className = 'intro-spark';
      s.style.left = (Math.random()*100)+'%';
      s.style.animationDelay = (Math.random()*1.4)+'s';
      s.style.setProperty('--drift', (Math.random()*60-30)+'px');
      container.appendChild(s);
    }
  }

  const music = document.getElementById('intro-music');
  const preshow = document.getElementById('intro-preshow');
  const creditEls = Object.fromEntries([...document.querySelectorAll('#intro-credits .intro-credit')].map(el=>[el.dataset.credit,el]));
  const introScreen = document.getElementById('intro-screen');
  const glowWrap = document.getElementById('intro-glow-wrap');
  const volSlider = document.getElementById('intro-volume-slider');
  const soundHint = document.getElementById('intro-sound-hint');
  const pressStartBtn = document.getElementById('intro-press-start-btn');
  const introSubtitle = document.getElementById('intro-subtitle');
  if(pressStartBtn) pressStartBtn.disabled = true;
  if(soundHint) soundHint.hidden = true;
  const overallFade = document.getElementById('intro-overall-fade');

  const CLIMAX_AT = 24;
  const WAIT_DURATION = CLIMAX_AT;
  const BG_REVEAL_DELAY = 700;
  const SUBTITLE_DELAY = 1950; // ALÉM DA RACHADURA surge no estouro da rachadura
  const PRESS_START_DELAY = 2400;
  // Mesma janela de créditos da abertura original (1 s a 21 s), agora com quatro cartões.
  const CREDIT_CARDS = [
    {id:'studio', start:1, end:5.4},
    {id:'partner', start:6, end:10.4},
    {id:'author', start:11, end:16.4},
    {id:'presents', start:17, end:21},
  ];
  const OMEN_AT = 21.6;
  const reducedIntroMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(reducedIntroMotion){
    preshow?.classList.add('intro-reduced-motion');
    introScreen.classList.add('intro-reduced-motion');
  }
  let titleTriggered = false;
  let introEnded = false;
  let introBattleActive = false; // as bolinhas só lutam a partir do clímax (nome do jogo)

  /* ============ CANVAS: simulação de guerra + brasa + feixe de luz ============ */
  const canvas = document.getElementById('intro-canvas');
  const ctx = canvas ? canvas.getContext('2d') : null;
  function resizeIntroCanvas(){
    if(!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  resizeIntroCanvas();
  window.addEventListener('resize', resizeIntroCanvas);

  const ARMY_COLORS = [ ['#e0693a','#c9a53a'], ['#4a9fd8','#8f97a3'], ['#7ec98a','#b06fd6'] ];
  let soldiers = [];
  function initSoldiers(){
    soldiers = [];
    if(!canvas) return;
    const w = canvas.width, h = canvas.height;
    const groundY = h*0.86;
    const perSide = 6;
    for(let side=0; side<2; side++){
      for(let i=0;i<perSide;i++){
        const homeX = side===0 ? w*0.06 + i*(w*0.05) : w*0.94 - i*(w*0.05);
        const pair = ARMY_COLORS[i % ARMY_COLORS.length];
        soldiers.push({
          side, homeX, x:homeX, y: groundY,
          r: 6+Math.random()*3,
          phase: Math.random()*Math.PI*2,
          colorA: pair[0], colorB: pair[1],
        });
      }
    }
  }
  initSoldiers();

  let embers = [];
  function spawnEmber(x,y){
    embers.push({x,y, vy:-(18+Math.random()*26), vx:(Math.random()*20-10), life:1, maxLife: 1.3+Math.random()*1.3, size:1.4+Math.random()*2});
  }
  function spawnEmberBurst(x,y,count){
    for(let i=0;i<count;i++){
      embers.push({ x, y, vx:(Math.random()*160-80), vy:(Math.random()*-140-40), life:1, maxLife:0.6+Math.random()*0.6, size:1.5+Math.random()*2.5 });
    }
  }

  let projectiles = [];
  function spawnProjectile(){
    if(!canvas) return;
    const w = canvas.width, h = canvas.height;
    const fromLeft = Math.random()<0.5;
    const groundY = h*0.86;
    projectiles.push({
      startX: fromLeft ? w*0.08 : w*0.92, endX: fromLeft ? w*0.92 : w*0.08,
      startY: groundY-10, t:0, duration: 1.1+Math.random()*0.4
    });
  }

  let beamActive = false, beamStart = 0;
  const BEAM_DURATION = 1300;
  function triggerBeam(){ beamActive = true; beamStart = performance.now(); }

  let lightningActive = false, lightningStart = 0, lightningX = 0, lightningY = 0;
  const LIGHTNING_DURATION = 380;
  function triggerLightning(x,y){ lightningActive = true; lightningStart = performance.now(); lightningX = x; lightningY = y; }

  function drawSoldier(s){
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, -Math.PI/2, Math.PI/2); ctx.closePath();
    ctx.fillStyle = s.colorA; ctx.fill();
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, Math.PI/2, Math.PI*1.5); ctx.closePath();
    ctx.fillStyle = s.colorB; ctx.fill();
  }

  let lastClashCycle = -1;
  let lastProjectileCycle = -1;
  function updateSoldiers(now, dt){
    if(!canvas) return;
    const CYCLE = 5000;
    const t = now % CYCLE;
    const cycleIndex = Math.floor(now/CYCLE);
    const w = canvas.width, h = canvas.height;
    const centerX = w/2;
    const groundY = h*0.86;

    soldiers.forEach(s=>{
      const dirSign = s.side===0 ? 1 : -1;
      const clashX = centerX + dirSign*(-26);
      let targetX;
      if(t < 2000){
        targetX = s.homeX + (clashX - s.homeX) * (t/2000);
      } else if(t < 2700){
        targetX = clashX + Math.sin(now/70 + s.phase)*3;
      } else if(t < 4700){
        targetX = clashX + (s.homeX - clashX) * ((t-2700)/2000);
      } else {
        targetX = s.homeX;
      }
      s.x += (targetX - s.x) * Math.min(1, dt*6);
      s.y = groundY + Math.sin(now/300 + s.phase)*2.5;
    });

    if(t>=2000 && t<2060 && lastClashCycle !== cycleIndex){
      lastClashCycle = cycleIndex;
      spawnEmberBurst(centerX, groundY-8, 10);
    }
    if(t>=900 && t<960 && lastProjectileCycle !== cycleIndex){
      lastProjectileCycle = cycleIndex;
      if(Math.random()<0.7) spawnProjectile();
    }
  }

  function updateAndDrawProjectiles(dt){
    projectiles = projectiles.filter(p=>{
      p.t += dt/p.duration;
      if(p.t>=1) return false;
      const x = p.startX + (p.endX-p.startX)*p.t;
      const arcHeight = 80;
      const y = p.startY - Math.sin(Math.PI*p.t)*arcHeight;
      const dir = p.endX>p.startX ? 1 : -1;
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(dir*(-0.3+p.t*0.6));
      ctx.strokeStyle = 'rgba(220,200,180,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-13*dir,0); ctx.lineTo(13*dir,0); ctx.stroke();
      ctx.fillStyle = 'rgba(230,210,190,0.9)';
      ctx.beginPath();
      ctx.moveTo(13*dir,0); ctx.lineTo(7*dir,-4); ctx.lineTo(7*dir,4); ctx.closePath(); ctx.fill();
      ctx.restore();
      return true;
    });
  }

  function updateAndDrawEmbers(dt){
    embers = embers.filter(e=>{
      e.life -= dt/e.maxLife;
      if(e.life<=0) return false;
      e.x += e.vx*dt; e.y += e.vy*dt;
      ctx.globalAlpha = Math.max(0, e.life);
      ctx.fillStyle = '#f2a541';
      ctx.beginPath(); ctx.arc(e.x, e.y, e.size, 0, Math.PI*2); ctx.fill();
      ctx.globalAlpha = 1;
      return true;
    });
    if(canvas && Math.random()<0.18){
      spawnEmber(Math.random()*canvas.width, canvas.height*(0.9+Math.random()*0.1));
    }
  }

  function drawBeamIfActive(now){
    if(!beamActive || !canvas) return;
    const elapsed = now - beamStart;
    if(elapsed > BEAM_DURATION){ beamActive = false; return; }
    const p = elapsed/BEAM_DURATION;
    const alpha = p<0.15 ? p/0.15 : Math.max(0, 1-((p-0.15)/0.85));
    const grad = ctx.createLinearGradient(0, canvas.height*0.5-70, 0, canvas.height*0.5+70);
    grad.addColorStop(0,'rgba(255,235,200,0)');
    grad.addColorStop(0.5,`rgba(255,235,200,${0.6*alpha})`);
    grad.addColorStop(1,'rgba(255,235,200,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, canvas.height*0.5-70, canvas.width, 140);
    ctx.fillStyle = `rgba(255,255,255,${0.4*alpha})`;
    ctx.fillRect(0, canvas.height*0.5-2, canvas.width, 4);
  }

  function drawLightningIfActive(now){
    if(!lightningActive || !canvas) return;
    const elapsed = now - lightningStart;
    if(elapsed > LIGHTNING_DURATION){ lightningActive = false; return; }
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    for(let b=0;b<3;b++){
      let cx = lightningX + (Math.random()*50-25), cy = 0;
      ctx.beginPath(); ctx.moveTo(cx,cy);
      while(cy < lightningY){
        cx += (Math.random()*36-18); cy += 22+Math.random()*22;
        ctx.lineTo(cx,cy);
      }
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = `rgba(255,235,200,${0.25*(1-elapsed/LIGHTNING_DURATION)})`;
    ctx.fillRect(0,0,canvas.width,canvas.height);
  }

  let canvasRunning = true;
  let lastFrameTime = performance.now();
  function canvasLoop(now){
    if(!canvasRunning || reducedIntroMotion || !ctx) return;
    if(canvas && ctx){
      const dt = Math.min(0.05, (now-lastFrameTime)/1000);
      lastFrameTime = now;
      ctx.clearRect(0,0,canvas.width,canvas.height);
      if(introBattleActive){
        updateSoldiers(now, dt);
        soldiers.forEach(s=>drawSoldier(s));
      }
      updateAndDrawProjectiles(dt);
      updateAndDrawEmbers(dt);
      drawBeamIfActive(now);
      drawLightningIfActive(now);
    }
    requestAnimationFrame(canvasLoop);
  }

  function endIntroSequence(){
    if(introEnded) return;
    introEnded = true;
    canvasRunning = false;
    clearInterval(tickInterval);
    if(preshow && preshow.parentNode) preshow.remove();
    if(introScreen && introScreen.parentNode) introScreen.remove();
    if(overallFade && overallFade.parentNode) overallFade.remove();
    if(canvas && canvas.parentNode) canvas.remove();
  }

  function skipToClimax(){
    if(!introStarted || introEnded || titleTriggered) return;
    clockStart = performance.now() - WAIT_DURATION*1000;
    tryPlayAudio();
    seekWebAudioTo(CLIMAX_AT);
    triggerClimax('manual');
  }
  const skipIntroBtn = document.createElement('button');
  if(preshow){
    skipIntroBtn.id = 'intro-skip-btn';
    skipIntroBtn.type = 'button';
    skipIntroBtn.textContent = 'Pular';
    skipIntroBtn.setAttribute('aria-label','Pular introdução');
    preshow.appendChild(skipIntroBtn);
    skipIntroBtn.style.visibility = 'hidden';
    skipIntroBtn.disabled = true;
    skipIntroBtn.addEventListener('click', (e)=>{
      e.preventDefault();
      e.stopPropagation();
      skipToClimax();
    });
  }

  let userVolume = volSlider ? volSlider.value/100 : 0.7;
  volSlider?.addEventListener('input', ()=>{
    userVolume = volSlider.value/100;
    applyRampedVolume(currentIntroElapsed());
  });

  function applyRampedVolume(elapsed){
    if(!gainNode || introMusicFading) return;
    const progress = Math.min(1, elapsed / WAIT_DURATION);
    const ramp = elapsed < WAIT_DURATION ? 0.10 + progress*progress*0.85
      : elapsed < WAIT_DURATION + 6 ? 0.95 : 0.35;
    gainNode.gain.value = Math.max(0, Math.min(1, ramp * userVolume));
  }

  function triggerClimax(source){
    titleTriggered = true;
    introScreen.dataset.introClimax = source;
    introScreen.style.display = 'flex';
    skipIntroBtn.disabled = true;
    preshow?.style.setProperty('display', 'none');
    applyRampedVolume(currentIntroElapsed());

    if(!reducedIntroMotion){
      introBattleActive = true;
      introScreen.classList.add('impact-shake');
      triggerBeam();
    }
    setTimeout(()=>glowWrap?.classList.add('show'), BG_REVEAL_DELAY);
    if(reducedIntroMotion){
      setTimeout(()=>introSubtitle.classList.add('intro-subtitle-ready'), SUBTITLE_DELAY);
    }

    setTimeout(()=>{
      pressStartBtn.disabled = false;
      pressStartBtn.classList.add('show');
      if(source==='manual') pressStartBtn.focus();
    }, PRESS_START_DELAY);
  }

  if(pressStartBtn){
    pressStartBtn.addEventListener('click', ()=>{
      if(!titleTriggered || introEnded || pressStartBtn.disabled) return;
      pressStartBtn.disabled = true;
      introScreen.classList.add('intro-exiting');
      window.stopIntroMusic(1600);
      const rect = pressStartBtn.getBoundingClientRect();
      if(!reducedIntroMotion){
        triggerLightning(rect.left+rect.width/2, rect.top+rect.height/2);
        spawnEmberBurst(rect.left+rect.width/2, rect.top+rect.height/2, 24);
        pressStartBtn.classList.add('impact-flash');
      }
      pressStartBtn.classList.remove('show');
      if(overallFade) overallFade.classList.add('show');
      setTimeout(()=>{
        endIntroSequence();
        if(readMobileEquipPreference()===null) document.getElementById('mobile-mode-ask-overlay').classList.add('show');
      }, reducedIntroMotion ? 0 : 850);
    });
  }

  // O relógio da abertura começa com o gesto de entrada, mesmo sem áudio.
  let clockStart = 0;
  let introStarted = false;
  let tickInterval = null;
  function currentIntroElapsed(){
    return introStarted ? Math.max(0, (performance.now() - clockStart) / 1000) : 0;
  }

  /* ============ ÁUDIO VIA WEB AUDIO API ============ */
  // <audio>.currentTime tem comportamento inconsistente entre navegadores (seek
  // ignorado, reset sozinho pro 0:00, etc). A Web Audio API agenda a reprodução
  // de um jeito preciso e não sofre desses bugs — uma vez iniciado no ponto
  // certo, ele NUNCA volta sozinho.
  let musicOutput = null;
  let audioCtx = null, audioBuffer = null, gainNode = null, sourceNode = null;
  let webAudioReady = false, audioIsPlaying = false, decodingStarted = false;

  function initWebAudio(){
    if(decodingStarted || !music) return;
    decodingStarted = true;
    try{
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if(!AudioContextClass) return;
      audioCtx = new AudioContextClass();
      gainNode = audioCtx.createGain();
      gainNode.gain.value = 0.1 * userVolume;
      musicOutput = audioCtx.createGain();
      musicOutput.gain.value = musicEnabled ? 1 : 0;
      gainNode.connect(musicOutput);
      musicOutput.connect(audioCtx.destination);
      const sourceEl = music.querySelector('source');
      const dataUri = sourceEl ? sourceEl.getAttribute('src') : '';
      const base64 = dataUri.slice(dataUri.indexOf(',')+1);
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for(let i=0;i<binary.length;i++){ bytes[i] = binary.charCodeAt(i); }
      audioCtx.decodeAudioData(bytes.buffer, (buffer)=>{
        audioBuffer = buffer;
        webAudioReady = true;
        if(audioUnlockRequested) tryPlayAudio();
      }, ()=>{ /* falha ao decodificar — segue sem música, o visual continua normal */ });
    }catch(e){ /* Web Audio não suportado — segue sem música */ }
  }

  function startWebAudioAt(offsetSeconds){
    if(!audioCtx || !audioBuffer || audioCtx.state !== 'running') return false;
    try{ if(sourceNode){ sourceNode.onended = null; sourceNode.stop(); } }catch(e){}
    sourceNode = audioCtx.createBufferSource();
    sourceNode.buffer = audioBuffer;
    sourceNode.connect(gainNode);
    applyRampedVolume(offsetSeconds);
    const safeOffset = Math.max(0, Math.min(offsetSeconds, audioBuffer.duration - 0.05));
    try{ sourceNode.start(0, safeOffset); }catch(e){ return false; }
    audioIsPlaying = true;
    return true;
  }

  // Press Start encerra a trilha da abertura com um fade.
  let introMusicFading = false;
  window.stopIntroMusic = function(fadeMs){
    if(introMusicFading) return;
    introMusicFading = true;
    if(!audioIsPlaying || !sourceNode) return;
    fadeMs = fadeMs || 600;
    try{
      if(gainNode && audioCtx){
        const now2 = audioCtx.currentTime;
        gainNode.gain.cancelScheduledValues(now2);
        gainNode.gain.setValueAtTime(gainNode.gain.value, now2);
        gainNode.gain.linearRampToValueAtTime(0, now2 + fadeMs/1000);
      }
      const nodeToStop = sourceNode;
      setTimeout(()=>{ try{ nodeToStop.stop(); }catch(e){} }, fadeMs + 50);
      audioIsPlaying = false;
    }catch(e){}
  };

  let audioUnlockRequested = false;
  function tryPlayAudio(){
    if(!musicEnabled || introMusicFading) return;
    audioUnlockRequested = true;
    if(audioIsPlaying) return;
    if(!decodingStarted){ initWebAudio(); }
    if(!audioCtx) return;

    const startWhenReady = ()=>{
      if(audioIsPlaying || !musicEnabled || introMusicFading) return;
      if(webAudioReady) startWebAudioAt(currentIntroElapsed());
    };

    if(audioCtx.state === 'running'){
      startWhenReady();
      return;
    }

    // Sem gesto o navegador pode recusar; no primeiro toque/clique chamamos de novo
    // dentro da ativação do usuário e retomamos exatamente no tempo atual da intro.
    audioCtx.resume().then(startWhenReady).catch(()=>{});
  }

  // Alinha a música ao impacto quando a abertura é pulada.
  function seekWebAudioTo(offsetSeconds){
    if(musicEnabled && webAudioReady){ startWebAudioAt(offsetSeconds); }
  }

  document.addEventListener('ferro-lanca-music-change', ()=>{
    if(musicOutput) musicOutput.gain.value = musicEnabled ? 1 : 0;
    if(musicEnabled && introStarted && !introEnded) tryPlayAudio();
  });
  if(musicEnabled) initWebAudio(); // decodifica em segundo plano
  const entry = document.createElement('button');
  entry.type = 'button';
  entry.id = 'intro-entry-btn';
  entry.textContent = 'Toque aqui para começar';
  entry.style.cssText = 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:100;min-height:48px;padding:14px 28px;border:1px solid #b89a62;border-radius:4px;background:#17130f;color:#f4dfb2;font:inherit;cursor:pointer;white-space:nowrap;touch-action:manipulation';
  if(preshow) preshow.appendChild(entry);
  function beginIntro(){
    if(introStarted) return;
    introStarted = true;
    clockStart = performance.now();
    entry.remove();
    skipIntroBtn.disabled = false;
    skipIntroBtn.style.visibility = '';
    tickInterval = setInterval(tick, 200);
    tick();
    requestAnimationFrame(canvasLoop);
  }
  entry.addEventListener('click', ()=>{
    if(introStarted) return;
    beginIntro();
    tryPlayAudio();
  });
  function tick(){
    if(!introStarted || introEnded) return;
    const elapsed = currentIntroElapsed();
    applyRampedVolume(elapsed);
    if(titleTriggered) return;
    if(elapsed >= WAIT_DURATION){
      triggerClimax('clock');
      return;
    }
    for(const {id,start,end} of CREDIT_CARDS){
      creditEls[id]?.classList.toggle('show', elapsed>=start && elapsed<=end);
    }
    preshow?.style.setProperty('--intro-p', Math.min(1, elapsed/WAIT_DURATION).toFixed(3));
    preshow?.classList.toggle('intro-omen-on', elapsed>=OMEN_AT);
  }
  if(!preshow) beginIntro();
})();

/* ============ TUTORIAL GUIADO ============ */
let tutorialSteps = [];
let tutorialStepIndex = 0;
let tutorialOnComplete = null;

function startGuidedTutorial(steps, onComplete){
  tutorialSteps = steps;
  tutorialStepIndex = 0;
  tutorialOnComplete = onComplete || null;
  document.getElementById('tutorial-overlay').style.display = 'block';
  showTutorialStep();
}

function showTutorialStep(){
  const step = tutorialSteps[tutorialStepIndex];
  if(!step){ endGuidedTutorial(); return; }
  // espera o layout assentar de verdade (útil logo após trocar de tela) antes de medir a posição do alvo
  requestAnimationFrame(()=> requestAnimationFrame(()=> positionTutorialStep(step)));
}

function positionTutorialStep(step){
  const target = document.querySelector(step.selector);
  if(!target || target.offsetParent===null){
    tutorialStepIndex++;
    showTutorialStep();
    return;
  }
  if(target.scrollIntoView) target.scrollIntoView({block:'center', behavior:'auto'});
  const rect = target.getBoundingClientRect();
  if(rect.width<4 || rect.height<4){
    // ainda não renderizou de verdade — tenta de novo no próximo quadro em vez de desenhar um anel errado
    requestAnimationFrame(()=> requestAnimationFrame(()=> positionTutorialStep(step)));
    return;
  }
  const pad = 8;
  const ring = document.getElementById('tutorial-ring');
  ring.style.left = (rect.left-pad)+'px';
  ring.style.top = (rect.top-pad)+'px';
  ring.style.width = (rect.width+pad*2)+'px';
  ring.style.height = (rect.height+pad*2)+'px';

  const tooltip = document.getElementById('tutorial-tooltip');
  const isLast = tutorialStepIndex === tutorialSteps.length-1;
  tooltip.innerHTML = `
    <div id="tutorial-step-count">Passo ${tutorialStepIndex+1} de ${tutorialSteps.length}</div>
    <h4>${step.title}</h4>
    <p>${step.text}</p>
    <div style="display:flex;justify-content:space-between;gap:8px;">
      <button class="ghost-btn" id="tutorial-skip-btn" style="flex:1;">Pular</button>
      <button class="main-btn" id="tutorial-next-btn" style="flex:1;">${isLast ? 'Concluir' : 'Próximo'}</button>
    </div>
  `;
  let tx = rect.left;
  let ty = rect.bottom + 16;
  const tooltipH = 160;
  if(ty + tooltipH > window.innerHeight) ty = rect.top - tooltipH;
  if(ty < 8) ty = 8;
  if(tx + 290 > window.innerWidth) tx = window.innerWidth - 300;
  if(tx < 8) tx = 8;
  tooltip.style.left = tx+'px';
  tooltip.style.top = ty+'px';

  document.getElementById('tutorial-next-btn').onclick = ()=>{ tutorialStepIndex++; showTutorialStep(); };
  document.getElementById('tutorial-skip-btn').onclick = endGuidedTutorial;
}

function endGuidedTutorial(){
  document.getElementById('tutorial-overlay').style.display = 'none';
  const cb = tutorialOnComplete;
  tutorialOnComplete = null;
  if(cb) cb();
}

const TUTORIAL_STEPS_MENU = [
  {selector:'[data-screen="shop"]', title:'Loja', text:'Clique aqui — é a loja onde você compra Stack Users novos e cópias pra evoluir de estrela. Só funciona durante uma partida.'},
  {selector:'[data-screen="shop"]', title:'Itens', text:'Na aba Itens da Loja, você compra itens e equipa até 3 em cada Stack User. Alguns itens combinam dois mais fracos num mais forte.'},
  {selector:'[data-screen="recommended"]', title:'Itens Recomendados', text:'Não sabe o que comprar? Aqui tem sugestão de build pra cada personagem.'},
  {selector:'[data-screen="roster"]', title:'Meu Time', text:'Veja todos os Stack Users que você já possui, com nível e estrelas.'},
  {selector:'#mode-pve', title:'Contra Bot', text:'O modo principal: sobreviva a ondas de inimigos cada vez mais fortes, ganhando moedas e XP pelo caminho.'},
  {selector:'#mode-pvp', title:'2 Jogadores', text:'Jogue no mesmo aparelho contra um amigo, cada um com seu time e suas moedas.'},
];

const TUTORIAL_STEPS_BATTLE = [
  {selector:'#roundinfo', title:'Onda e clima', text:'Aqui mostra em qual onda você está e o clima do dia — o clima pode mudar o combate (chuva, nevasca, vento forte...).'},
  {selector:'#arena', title:'A arena', text:'Seu time fica à esquerda, os inimigos à direita. A batalha acontece sozinha — seu trabalho é montar o time, os itens e a posição certa antes dela começar.'},
];

let hasSeenBattleTutorial = false;

document.getElementById('guided-tutorial-btn').addEventListener('click', ()=>{
  if(mode!==null) return;
  showScreen('menu');
  startGuidedTutorial(TUTORIAL_STEPS_MENU);
});

document.getElementById('patchnotes-btn').addEventListener('click', ()=>{
  document.getElementById('patchnotes-panel').classList.toggle('open');
  document.getElementById('patchnotes-dot').classList.remove('show');
  try{ localStorage.setItem(experimentalStorageKey('ferroLancaExperimentalNotesReadVersion'), RELEASE_NOTES_VERSION); }catch(e){}
});
document.getElementById('patchnotes-close').addEventListener('click', ()=>{
  document.getElementById('patchnotes-panel').classList.remove('open');
});
document.getElementById('tutorial-btn').addEventListener('click', ()=>{
  document.getElementById('tutorial-panel').classList.toggle('open');
});
document.getElementById('tutorial-close').addEventListener('click', ()=>{
  document.getElementById('tutorial-panel').classList.remove('open');
});

/* ============ DATA ============ */
const ELEMENT_COLORS = {fogo:'#e0693a',agua:'#4f9fd4',terra:'#b08a52',vento:'#7fd49a',metal:'#c7cfd9',gelo:'#8fd4e8',eletrico:'#f5e663',corrupted:'#9b4fd9'};
const SPECIAL_CHARGE_THRESHOLD = {lanca:3, cura:4, perfuro:4, rajada:3, furia:4, couraca:4, explosao:3, chuva:4, ima:4, congelamento:5};
// Nova roda elemental: água > fogo > gelo > terra > elétrico > metal > vento > água (fecha o ciclo)
const ADVANTAGES = [['agua','fogo'],['fogo','gelo'],['gelo','terra'],['terra','eletrico'],['eletrico','metal'],['metal','vento'],['vento','agua']];
// Resistência de controle: Metal resiste bastante (metade da duração) a atordoamento/controle vindo
// de qualquer elemento QUE NÃO SEJA elétrico (a eletricidade conduz pelo metal sem perder força).
function applyCC(target, ms, sourceElement, source=null, kind='stun'){
  let mult = 1;
  if(target.element==='metal') mult = sourceElement==='eletrico' ? 0.75 : 0.5;
  const reduced = ms*mult*(target.controlResistanceRemaining>0 ? .5 : 1);
  if(stacksEnabled){
    (target.negativeControls ||= []).push({kind,source:source?.id ?? null,element:sourceElement,remaining:reduced});
  } else target.actionTimer += reduced;
  return reduced;
}
function elemMultiplier(atk,def){
  if(ADVANTAGES.some(([a,d])=>a===atk&&d===def)) return 1.5;
  if(ADVANTAGES.some(([a,d])=>a===def&&d===atk)) return 0.67;
  return 1;
}


// Visual-test portraits: real face art when available, readable fallback for the rest.
// Kept local to the test branch so the production game remains untouched.
const CHAMPION_PORTRAITS = {
  gelida: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/2wBDAQMDAwQDBAgEBAgQCwkLEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBD/wAARCABAAEADASIAAhEBAxEB/8QAHAAAAgMAAwEAAAAAAAAAAAAABwgEBQYBAwkC/8QAOBAAAQMDAwIEBAQCCwAAAAAAAQIDBAUGEQASIQdBCBMxURQiMmEjQoHRYnEWJCUzUmN0kZSh8P/EABgBAQEBAQEAAAAAAAAAAAAAAAUEAgMG/8QAIxEAAQQCAgICAwAAAAAAAAAAAQACAxEEIRIxIkEFUWHR8P/aAAwDAQACEQMRAD8AlortyKwTX6l+stz99Sk1q4VEf25Uc/6pz99Q2GwEjjtoadeurDXTi2XINHebcuCooUxGbQ6A5FJA/GUOwAJI++NKOcGiyoxbjpajqL14pnS+Gl6v3NVXpT25MeHHecU48sflznCfuSeNL5XfFp1jrEpQoV8OW+yoFaEPLDpJzwknadntjJJ99CCBAddqLEuuTn5s99aVrBdU44Uk5wVEnGfYc+vI03/QLwcWl1Yp5vi/4b7EFTRMGlMPlK3Ek8yHsfMAfRPoMD/eGXJIFlWw4xkNBUXRHxLX1fdZZt25KuSt2O+4uUzMW0W1tDPzJKsYUPTv+vGjXIrlxDkV+pe4xLcwf+9DPqv4JrTosWTWenk+TAksoJRFkuF5pahz9R5B4GCc4wDrL+G2+bxr8St25fEt6bJpc3yGJb7hW7v2FSmnCfZKCUkdkkEeh10x8kS6WcjGdBsozruK5Ec/0gqf/Lc/fXSq6LlH1XDVMfaY5++uX2kkHOoKkDn141ZpSq3q8xmkUOdUnnFNojR1r3pTuKTjAIHfkjjSRHph1Fvi4ajeMex6+xCnSVKj/GNOIU5n6U+Y58yz7kcknto5+Mmr1yj2XRIVMQ+iJUZbiZj6M7QEJSpCDj0JOT/JOPfWW6Pivwrci3JW6hKqtw1KKVWxbZkKXtjhQQZjwJ3BGThKEkbu+Brg4sJIkuhsrTWv0I+z0r3pP4dno1XapFUmx5F4T2wr4FCiW6HFJIU68pOfxVAKShsEkcqPzYxuLjsTxByapCo02zI8BdMmeTTqlQJDkRbTG5KU7FtJTgYyo+YrPBBBONaTw5WTXaDW7lrrkt+XKk1AFch5JS4QEgFJSfp2qCk7R6bcdtNm/W6PBpKLiuWsQqYloAvSZbiW08DuVep+3Oh8jJa+SmDQ6/vteixMMxxAvPke/wBJbOvN+Xb0dsK3adIDFdqNSSqLLqVU3eUhxI3HzC0ASSn0UAM4OedKx05vVmj9Y5lZj/DTKfWYbMypMwkrww4AWi8hCskqTkqIycoWr7DTK3Pd9E6gXc/bkDqKuvUh1MiTOhSYpj4JCQhTICR8g5HJ3EkqJxgANdP7Qs6k+JGp0y3ghESnQ2JLTbgztkfC4kIB7kKWhfPPrnnVWC0kWpPkhR/COy2m3kBxpQUhaQtJHoQRkEarX2ShRHbVzDhqiQWY5RtDSNiU4+lIPyj9E4H6aiS2huKiDpMIXpZzxEP2VG6V1IXsjdHcBEVCVYcU/tONvv64PbB540j903BcK7+Yr9Lq8mlzYKWBFlMOlBhRm0JCSkj0GMnHfOO+mY8YzylxIDLwCYjJLRSvKVvPbgoobHqoAAFZAxnYnOSRpVJTMqtVBinSH2osuQlCHFvObW0pQk7As4zkJAH32+51NO6zxXaMVTgn/wDDvfT1o9MqZfdaj1OqQrnU5LnSuXlx5BWrO5I52qAzxxuCvTOjhTurXSi44wRLu2I2yoZ2uoSFJ/RY4P30uvRDq50rtbpIxY1TuPfIgQ20pKIzpbW6MBR3FOEjOTz741A6/WJa9Op1OuW0LjiyBUY7Uh1mLuIAWkK3c8A4J4Hr66JdiSh3JzaBT7MyPgGtNmlrrtpNmMXSLxo1ZdqcSCHZbq3X9yk5yDyPyqxt2+nI+2sdZfTufZ9Nj3TWFB2um4m51QdQcpC5IU280D3CQ82k9soOgpR0XFSb/jUq4XahEtGe02w/KUj+rOrejqUg7sYUQoggf5ZPbTh2tENwdObfjyI/lyXERky0AE4cacBdJ+5UgnnnknS+MwMYG/SGy5zM/ku+Qhe3AGoLkJ6SVIQOQhbhH8KRlR/Qa1SqPIfkeQy2XHFgqCBjcoAgEgd8EjP89fVmUiqVy/VW6yllUFqNNbeW2rcV4juZ5BxgKxz/AAjSEOO6a3DoC0bNO2Kgeyi11F6YdMepNCiNXJRqbUkyB+DIhqSstr5I2KHzYJ54Pvka81PFJ4ZEdH7rjXXRZ4lUOry33GEqRs+HV2ZUftk4PcDtp97R6sW/SJy4cSO1SpMpSEiNUHPLRvPP1JHlrzkYV8qh7dtVXiet2mdUOl9ZakU1ceTDDk34dKg263LYQV+UvI+ULSAQruOeeNQji7tIEa0vOG32XU0t1LTzD/yhSfKeSotq/wAKh3BGeffRQgVOZcXQGqIhtH4m03HlLZxhamnBhB55IT5ivTsM9tYq0LLqNfoVRrzNCkNwqNE+KnznSlcdhOOEFZwrepRSlKUgklXYc62nSzqrJ6VzEJnW1AqcBUwSnEuRyJAIGOFKJSQAOEkdyQRq2SpoqbtTtuN1lC3rHVV06bTLVYmrVForvkBG4pQVx2W0Zx6AgqWMjTweHCfOqFjwqJMCn34sVmdHfRlXnMSCpScnutKgtCj7pz6EaX3qNYlDvluqdV+nVNpT1FgOKqblPkPJ+IQpShvUtKvpQjds299gc+Ycgq+FXqxRK7WW7YlSXKHVoYU01H/uVlgpxlH5FoBPIGSPXGpzp9+lpoLm17W7q1doz/Ve0pz1XamUJlbkOUmBIBcDjqVB0HH0qSkI/wDZ0a7ftmjUWnSR07rwfEBje48+gJecjrcCgE49MJ4We/A4B5Xjq9RUdMrjoEuLAdq9ITVhJdZcO11kqcTvT5ieC2ecZBI5weca1jdzLjRqlcVEqT1IbgIbD0eRlTLjqXdrjAAHzkocTgcZCTzwNOYnlHTTodj0UJmNIfvv0v/Z',
  raio: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/2wBDAQMDAwQDBAgEBAgQCwkLEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBD/wAARCABAAEADASIAAhEBAxEB/8QAGwAAAwEBAAMAAAAAAAAAAAAABQcIBgQBAwn/xAA0EAABAwMDAgUDAwMEAwAAAAABAgMEBQYRBxIhADEIExQiQTJRYRUzcUJDgRcjJFJykcH/xAAZAQADAQEBAAAAAAAAAAAAAAACAwQFAQb/xAApEQACAQIEAwkBAAAAAAAAAAABAgMAEQQSITFBYfATIlFxgZGx0eGh/9oADAMBAAIRAxEAPwBHaoeIS55dan29QFogRaaVsPrjOlZeezt2lzA9oOfpAzg9+lMnT287juBmz4ADM9Eb1tUfkuFpqEkpCj5qz+2hCSCo4zk45OB0f0VNEReVv1C646naWuptSKgojduSlYURzwTjnB78jqydQdBTYelGq2otu1Zivx7kLJh1WM4Fn063vMXvGcpWClsbT23bvjj0uFwyPGGc2uaw8VizC+RR1+VCNZjaQWUoxVSZl61YK/3JCw7ChtBPfy0581wnH1K2ADsnPICnWrUJyd6+3KkzbUZLCIkeJS21M7Y6VEpQVJO7GSVEqVkkknJ6zFapzrLrweypbruXFck7MZCf4PW70e0mr+pNbEOjUxp5qGUuyn35DcaOynIBU884QltAJA5Pcj56CFpJn7NO6OtzTZQkK9pIbnnTQ0i8UuokGYiFXK6ake4j1b3Nuj5SmQMFpWO27KSe+Orn0ruPTq+qIuu01uqRnXXN82GjywpmQQMhST9JOMhQ9qu+M56kDV/XCyNK3G7A0i0c02qcSkMIYk3DJp4nvz5QQPNebU6ohKAvdsyFZA3fOOvdoL42mLUuSL/qrp5BqFMe4XMpsNqnzWm89kLYCGn2xn9txP8ABT1prIkamN9T5dD+1mMkk1pEFh51dky2FNpalwi6/Gez5ai3tVkd0qHPI/BI68XFbf6fT4Et9pUZ2YlalR1g5SEqwlfPOFc/+j8dCn/Hfoe3SmBYc8xo6gVLdkwHFOoz3TtwQB98E9FaBqhZOtzTsqFclNenjBTKZUUpIPGx5B5R+FYx8H79TlGIvlsD7/zb3okkYAZtbddaVJ/hb0e011FqrPobooshcxeydaUp5Tbp45dZdxwed6QcKBBHIPL8qd2aaWvp/e2kmmN4Q3ay84iOmj1tTbIlbSUuNs7jsUo8AJO1RI45x1Demr1x2VPg6j26H/Otd5C5DTIIRuZdCVFfHIVvSOT8kDoleOpdj1O9UaoMWbSrmRPW8/No1bS460pbhJcbUpCkkFKlHCgc4CFfcdPWXLCCbDY28bG/zQSYYyTkkkj4pD6jNPwq5KjvRjHfYeILeCMYJ9pB5BBBGD9+uWlXRctQpD1lUOSINFSDNqG0AF91G4hxxeM4TuO1PYd8Z5611/UydeUyqX3Eai0ylvSQYlK9Y5NciJUQA16hYC3AkDI35OMDJ79FL700trTDTZ+quXcxVq5dcFluls0dbMmIIy1JW6pTqFkgoSkIIIB3LAx3IgWOQOzjRd/StNnQqqkXO3jr+UjlS5b0pXo6o6+scYdUE7j/AOOf/uemnoVqBbNtXZFi6h2y3V7ckuBup050cqbP9xo/0uJ7pUMZxg9+lDR2ktykuSoxISrJUkYUn885BHVJzPDXWKvpdR9V7YQ3U6ZUPMbdRFdAkRpDZwpvYeCTkK2jIO4YwTjoMKJHOdNxwosS0ajI+x41Wde8GWjN8W0L/wBIJdYtqMsIeaLUsyYzra87FtlWFcEe5OTjn7Y6RNUtvUPw8XlDuKRPRPZadTultoLSpbJ4UlacYV9sgkj5HboBoV4mtQdJIbtluzPX0IPFxylVJKwhlzPLjf8AU0vnBwefkHqqrC1hsTV8fo1RgsxfUYGyRsmR1KPGDtG5H8qR/nrQVWk1QenH9rPv2ItIdPGl74cKOq69Jb0tB5DTU+83/LpKXAAX5iN0osoWfoK0oUMZ9xQkdyOpmmUFFu1ep0uqRHkKDxQtltISpCwSFn3YxjBz9uqjuyhLs3wWUCqtqMeqw60zNbWrKHXZCQ4XEkDBA8ktEfyeporOsNAvepKpepvktVdAAg1taFBmpMHHltzPLClJdCSAHwDuHCxn3nkwjRVQ6Hn7VzDM7s7jYmurS+1KrqRebliWy8GKc2wX3mZa0ttNhJPmPBYyCEoUtwnceUnIwCOgd+UCNqLdlM070yYf/SqHHdiUl1ScPVV0rK3XyPhSyAEI/pQhAPuJ6s3wm6DNWFYdbduSlx25N0vrDkdhZUyunlA8varggq3r5GDsVg43HpRV+zadpNrrAqD8d8Uam1lp4YHubbKgoH88EHjuPz1wjOohG/H68hTFazmU7cPv1pFWJo3UrlrLtqzGRHrzGVMwZKPJXNwDvbbJGA7jPsVwr4OemPpxqhWdC6fXdIr4ts1u0aosu+mWssPw3iNoeQcEA4CcpII3ITyCM9VnVaZpFrRUGkxarHZuGKoOxpsJYRIynkKSrA8wDAOD7hj4x11XV4e6LqJGbReU2KuWwMeuiwSl1/7qWN+3d9zyD8jo4VRNGOUjx61oJ3L6gZhyqNE3K22/TrgrtCcmmA95kCrqhpeZnRwrmNLbzhWOQFZ3pzghQxildMtXdBrrmx4gsuiUaqOEFDU2mtICnD2Db6Mc/bO0/wCehsPwiVKzqsufZmrFVpiCchCYKfLX9t7RWUKH4IPS91h011httIqU2vs1mnhX7jMRDSEHvhTSQAnt8Dp10Y91teVK1tZl051TviboVAr9mL0ZtZPpGIEdL1PfeTtBqaT+wtXypxAWnHwUpznv18zdJbebq2qlGi1ZsNt06Y0hDbgwfMW8lDIOf+qljjj6Or3b8SWl2szdI1BvVqsUh2mSmnVORWfVU111IztcSnK46+PpIUk90k9ukU54e5k6rzNQ9Lblg16MzPFQZmxHM+UtLgcQH2zhbOVJHKkbdwHOCeuyQCXs3XUje53+9aRhpjhleKTS/LrhV12neVq3syzBpcws1Npj2sPoKPPaQdgW2T9YynGU5GeDg9Dry0ys6/UFFxwXESCjyvVsEBwAdtyTwrB/g/GesneNouRNDKxeNuwpzXpnEXNbwjpSp+m1F1e59gbf7YdKwodihZ7ggdanTfUmj6pWrDuamuoEpTbaKnDxtciSwkeY2tHce7JB7EEY+ep5g0D50OvXxxqjDumIjyHauCjeGixYCmaii6GP1mK4l6LUGYzrLgWnlPmp9yF54BwEn89OyFTqFb1OZq9VhOPy3kK8uKUhccLHclYPvT8jGOMZ+ese26oEkgj/AB0Un1R5VvRYCAVttvOOOHvtUcAD8DA/ySelTTyTiz0yPDrA11O9cNeuhU5alTKdTnQfp/4wSUj7ZTjj+esFcLUKsxn4slhry3kFCkhIAI/jt0Uqz5TuOe3x1k6lUktpJJ6jErKdKsESkV//2Q==',
  jedegar: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAoHCAkIBgoJCAkMCwoMDxoRDw4ODx8WGBMaJSEnJiQhJCMpLjsyKSw4LCMkM0Y0OD0/QkNCKDFITUhATTtBQj//2wBDAQsMDA8NDx4RER4/KiQqPz8/Pz8/Pz8/Pz8/Pz8/Pz8/Pz8/Pz8/Pz8/Pz8/Pz8/Pz8/Pz8/Pz8/Pz8/Pz8/Pz//wAARCABAAEADASIAAhEBAxEB/8QAGwAAAgMBAQEAAAAAAAAAAAAABQcDBAYCAQD/xAA0EAACAQMDAgQDBwMFAAAAAAABAgMABBEFEiExQRMiUWEGcYEUMpGx0eHwI1KhBxUkQpL/xAAYAQADAQEAAAAAAAAAAAAAAAABAgMABP/EAB0RAAICAwEBAQAAAAAAAAAAAAABAhEDEiIxIUH/2gAMAwEAAhEDEQA/ANVJdTu7HxnHPZqq6hq6aZbePeXUiKTgAEksfQCoNU1CHTbZ7icEhewIGfxpf/EXxE+tlIraF4YFXD5IJbnPX6DioJWXLGtfGWp6jNtsbqa1tU9JCGc/ztQsa9rhQs2oXSk9Ha4b8s1VmCQ6KhCgvNIPOccAZOPyqskrkCNE3A92FOqYGXTr+rhsJq187nv4zY/OuoPiXWYZwzajdOvceO/61VhUI4VY97t69T/PWrMelPPC8zeQDlMd/wBqzlFehUJPwaeg6+mqafCUvg9wsa+Mocghse9FhczKR/Vf/wBGkbpl1Jb3oeUbvCcFgOpGeRTnguEureO4iOUlAZT86RqjIxn+oV7CUhslyZUfxG4+6O389qwg/qRsIwQg4LMcZPsKYfxhYRR5u5BuhLvI6jq8mAqA+36GlxIZDCEUfe4HsKaIGWJJmdYolAl8P7oPReP2qVUvJLd5UgBVOuwY/wA1zBHHPC/hzKGyECA4Yn29q0ejFobYQsuB7Uk56r4Wx49n6BrW2nQwyiLZ4o3YbDhhnHmFGNT1JLciEIrSEebLbQtEJtsMJcIck/8AVcn/ABQi4itrmWecMudu0yBQeCORzUdtnbLaOCpABJPD1KSZQCFlzheR68U3dBVBZyRQnMCyb4cf2OAwH0yR9KTljGxkKr1c+XPrmmb8AyTf7fPbyg7Y38pPVecbT+Y+tdEjkQfvYI7u2nt5VVkkUrhhn60qNX0i50y9+xyruJG6Nl53D+A028eY1V1FrGOES3xRfDIZWI8wI54pU6DQnrOFBfR+G2W6Djp8619rPHMvA2yLwynqKo6jc6Rc6lENPsjBsYsW3dR8u1e6nb7SZomKSKe3Wp5Omi+HmLZYvvtEakpLPsPYAED5+1Bb2WQWog3AyOcttGOKK6ams6kqxxpGIe80mVXHt/d9KNRadDprxu1slw8eWM0kYxk9/n86EefQzla5Mz8PaVJc6tbwlGVIZAZmxyOf2pmaNafZLeUFNnjTNIFPUA9M+/61BoTWCWrm2CRyFi8u58sT6knrRSGaGZgsUqO2cYDc1RuyFEFyCsExDiMhThjxisFq0bNbmdXkuEYZ83JB9OKbVxpllcjE8AcehJwfpmoYvh/SYgRHZqoLbvvN1/GhTApISVjZXM7GUweHzt8VxtBB7Z70ZhskinQti6mJyPEPkGOen6007jQNKldWksFkYnbnc3A/GoF0PTY2Eq6T5wm/lzw3p161mmwqSRmY5kjieeXIUcBiO3bAoXJDNq8pe5ytsp8kXTcfemC2kae2AbDcEIVTuOMHuOe1dwaTYbD/AMIR4JUAseg6Ec0ig0M8iZiLaytoF2Roo9SFr5V3zrtGFDde9bs6TYFSptlwfc/rXselWEbApaoCOnU0dH+g3R//2Q==',
  terrus: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAoHCAkIBgoJCAkMCwoMDxoRDw4ODx8WGBMaJSEnJiQhJCMpLjsyKSw4LCMkM0Y0OD0/QkNCKDFITUhATTtBQj//2wBDAQsMDA8NDx4RER4/KiQqPz8/Pz8/Pz8/Pz8/Pz8/Pz8/Pz8/Pz8/Pz8/Pz8/Pz8/Pz8/Pz8/Pz8/Pz8/Pz8/Pz//wAARCABAAEADASIAAhEBAxEB/8QAGgAAAgMBAQAAAAAAAAAAAAAABQYDBAcCAf/EADMQAAIBAwMCBAQFAwUAAAAAAAECAwAEEQUSIQYxEyJBcRRRYZEjMkKBsQdSwWKh0fDx/8QAGAEBAQEBAQAAAAAAAAAAAAAAAgEDBAD/xAAcEQADAQADAQEAAAAAAAAAAAAAAQIREiExA2H/2gAMAwEAAhEDEQA/AHjnOSeB9aTNX69gt7gw6dAJ9khVpJG2qcf245PvTTrMTS6JexrKsTPCwEjNtCnHcn0rB+UMjO4kcEooTnH1zREPd3/Ua6a18O0tIxckkGUMSo9gfWg79U9QPu8bVXjAOdoAH8CglhBHOwGzLfqcnhR7/OnSx0u2lvAggTwYUXykcOTyc/P0oVSk0iHRR0zrXUrW5ZZrtbmIjO2RcgH6YrS9M1C31SxjuLd1O9dxUMCVpS1HSrCbMbWkagflKDafuKl6TtF03UibZGEc6sro2eNuCCP2b/Y0ZtNir5uUN7naM8n2FcCTP6X+1STKSpwCTnsDioQpU52Nn6vWpiCOsbee60WSKKZYYVRpJmJwSF7KPcmsgitpLiAJCpcKSSu4Av8Afua2DrS1mvNC+HhJVWYvIR/aqk4rMtFIns5rWNlSXdnlcnb3/kd6LeLRxKp4ddOWwmuX8QHEQ/IeAD7Ucu7bWF8V4HaNeWBjkxz6dhn/ABQ6yQLqN4ELRgkEZPY4pitpZFQvcygxqMjJwBWNU906IlccBmjvrkqu15LkBS0YdRlm9OaJ9F6nqd5qNzHdQIIxhmbB8p3ADB7fQ0K1XqL4W9XwfDnjxy6kn07Y/wA02dHeLL4zmNFhkjV/Lz58+hqzu60G844mMkykpgBTz+qoPDOMbIyP3q0wzmudprY5yTw1kTbIAVPoayPWunLjStaguB+FHMz7dhwUwTx9sUZ6w6s1C3vvh9KuUWAkbZFGc+UE+/JpEtr24uNYSe7neWRt3Ltkng1H4VdNF43HwV7cRyOS2787HlvrUjXpvDFbSOyxmTLkHsO2Kl1yy+JMUyDzOvel/M2n3OJRlQc4+dGcZpWy/wAGG/iitpVitbRXVuC3iksPpnPFNXQN3b2MOoLdXaRW0TAI0zhceuOaz+61RLiWER4RQMEY/mo7y6S5uDJIqlQAoQju3qSaSkNXpu8uo2qaYb5JFlgxlShzv+QFLOl9UyHVDaXzpulOUzwE/wBOaAaVIun9Otd3niNPLhlQtgAYOwYPvn2oMttNLOs8g8snmLE8c0fWTMRQvy5h0+JiSzI2B9qpWewss0u4SRDaVA9O1X4dKvJ5TLcCSOVnyCFJwKZNG6etGDy3ULOxbYd7lSzEemPvTbUz2RJ09QJe/gawhjdiHXg54obMI5C0swaTI43HFMd1oVkkg+HjljkOfznxB+3/ALQu50G6Z928TY7l1Ix7DtUnghU7fpWtdOSWz+JklSOI/oiU7j+/b0qbTrOK51OO3hjEcKeaVyckqPr9e1EZ7OTEUMCs0ad3CkBj9vlUGmzHTNT8KWCU205AkIQ8EHgivNtoixMKanNHczRq/wCIqchW4Un5n58eles0ccYaRDJIBgLwNv8AxVm5tUu33WcJTccCRs/iHPcfL/vvXAtpI2WKaF1PcEj1/wA0YazC1un/2Q==',
  voltra: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAoHCAkIBgoJCAkMCwoMDxoRDw4ODx8WGBMaJSEnJiQhJCMpLjsyKSw4LCMkM0Y0OD0/QkNCKDFITUhATTtBQj//2wBDAQsMDA8NDx4RER4/KiQqPz8/Pz8/Pz8/Pz8/Pz8/Pz8/Pz8/Pz8/Pz8/Pz8/Pz8/Pz8/Pz8/Pz8/Pz8/Pz8/Pz//wAARCABAAEADASIAAhEBAxEB/8QAGgAAAwEBAQEAAAAAAAAAAAAABAUGAwcCAP/EADMQAAIBAgUCBQIEBgMAAAAAAAECAwQRAAUSITEGQRMiUWFxMpEjQoGhFCQzNFJyweHw/8QAGQEAAgMBAAAAAAAAAAAAAAAAAwQAAgUB/8QAHxEAAgICAgMBAAAAAAAAAAAAAAECEQMhEjETIkFh/9oADAMBAAIRAxEAPwDq5iryP7qO9u0fsP8As/rhZ1hmsmU9N1MsRRqgoVW5AuxHb39BgTqHqOqiogMpozMKqQU9PUtIAhcg+YAXLKLHfYbY4jWVNU9fVNNJ485chn5u/cg9sQ6kYZjV5hWzSNWMZqx/rkk8zD59MLtEiowklZ0O5sb/AGwapiSMqwDT2uNLXA9mHrglJKfSqSU7IBu5AJJ+P2xDtAU00VOyPA0hsoL+IL2bvsO2C3pfFoXqoJvxU0sV08g+hvjOSCORB4QbW5NlI/KO5wRkVU1LBmFIqh5aiMKmoXGxuAPQ4LiSlKmDyXFWhTFG0yv5tBjIvvxg+AEvGFcLHcXdjwb2vjGWOSao/l42jY7FSp29iDjSIGKV6eom0oo31rtiiW6LX9KfqnqTOZaijpJIZaRaOMIq/QpYDkgcG1hbtiYgm8UzySuzWvpPYt8dhc4bdZVq13U9TOrGTWQRY303Fyo7f+OE8z2roo2Tw4lYCy4qurLfaH2QdLCojSaqfkeUKMOc76dpaSjFVTrqnHa5uT2GCOnsxoJRLDSzhnVriM7MBYX2+b4EzjMMyrZTBHRiKlj8wWVtPiEbAkjn/UfrhO5uY7xgoaRO19FPTaSVkF0FwW9RfnuMKShlGqBG0xi7uqny4t8vp53yF5MxCx60KrGqkAIO59++AMopmhgIkiFtLPIzEgoOx+3/ADgiy0n+Anitr9JSCrkWQmrlkktcfUSR6YMzSc1FLTySRL4pjs0i/mAOxPvxhfBEJRqHIYk/GGBq5ocvWnkhSSNGJUMLFCfcdvbDsXppvsTktqh31JkjZLRZbIrmU1MfiT1CbqH7J8gEfJOEMlI0tY6ag8kh/C0ktr746D/D5mKWioM3zHxqWGUTPSIdcikcIznb99r8YnZ8tq6Wtmq43iowsjTxSAnyH/Ec79sL+SN1Yfxzq6C8kpaemhpJbomhgbuBdfUX5xY0bJUwakU2U82Iv8XxAR1kOXrHFUTBqipJZ7WYR3tpuPvcfGKrLI6+VA1TNK0I4GsKvxYb2wrli07Y5hknGke6uMSzyU8xtGxJVTwVPI+98R/UslXCXpoqi1LO+kpsC2kDYn0xU12YeJOaWi/EmOzMOEHfCDqymCQUaKCWQleLljiYl7KzmZ+jokGikjYgixBsVvg6hdYxIJCzQNG1xfa5439QcZGJdSsh373wwyvLnzMx0UW0zSEqdJa+3oBjSg6dozZK1TOlZXl8dFRok7lyo++B83hpqqkkikU6CLkKbHbfbH1XVckPjCjmjqWN7tbax74yN9mvrolM6y6ePKYq8f1gxcEr+Qna/vxvhCmbZrDTLTCqlEP0gDsPS+L3P1SjyaoCRqgcaAB6k4jo55Wy2WNooisklw1rFTxe4+BhzE+S2J5lxlpjXJc1SjiIeEMXt5la1xgjqDNpI6nL8woEWSVZVZFkQMp8p2IxPWLqdK6Cu5B5B+fTB9fFVQ5ZQKiLKjuWWSM6hxxccHnY4JLHFSUolI5G4uMhx0nl1BPBVzV8ojjqYGijmKlvBkuCQ3cEi+/pjfpfJqyfNhFQZgtLIpOmU3Gob8Y89CdZw5FTT0GZ0wankcus8cepkc8gjuNhjpeTxZZXZg+bx18FTJKBpWKyootYbHcn5wS6An//2Q=='
};
function championPortraitHtml(id, def){
  const src = CHAMPION_PORTRAITS[id];
  if(src){
    return `<div class="champ-portrait has-art" data-element="${def.element}" title="${def.name}">
      <img src="${src}" alt="Retrato de ${def.name}">
    </div>`;
  }
  return `<div class="champ-portrait portrait-fallback elem-${def.element}" data-element="${def.element}" title="${def.name}">
    <span>${def.name.slice(0,1).toUpperCase()}</span>
  </div>`;
}

const CHAMPION_CATALOG = {
  ferrha:{name:'Ferrha',element:'metal',role:'Tanque · Lança',cost:90,hp:210,atk:15,range:1,speed:0.9,taunt:2,special:'lanca',desc:'Provoca inimigos próximos e crava a lança com dano extra a cada 3º golpe. Passiva: ao chegar a 1 de HP, ergue uma barreira de ferro — fica imune a todo dano e imóvel, empurra inimigos adjacentes 2 blocos pra trás, cura 45% da vida e ganha +15% de defesa por estrela por 2s (uma vez por batalha). Assim que a barreira acaba, ela puxa todo inimigo num raio de 5 blocos de volta pra perto dela e os atordoa por 1,6s.'},
  voss:{name:'Voss',element:'agua',role:'Atiradora',cost:80,hp:95,atk:19,range:3,speed:1,special:'perfuro',desc:'A cada 4 tiros, dispara um disparo perfurante que ignora parte da defesa do alvo. Como todo Stack User de longa distância, causa mais dano quanto mais longe estiver do alvo (+8% por bloco além do 1º).'},
  nyx:{name:'Nyx',element:'vento',role:'Assassina',cost:90,hp:100,atk:15,range:1,speed:1.8,special:'rajada',desc:'A cada 3 golpes, ataca duas vezes seguidas no mesmo alvo. Como todo Stack User de Vento, tem 20% de chance de esquivar de ataques físicos (sobe pra 30% com menos de 40% de vida). Não vale contra habilidades/passivas.'},
  shava:{name:'Shava',element:'vento',role:'Lutadora de Capoeira',cost:120,hp:140,atk:16,range:1,speed:1.3,special:'shava',desc:'Quando um inimigo está a 3+ blocos, avança até ele (dano dobrado), priorizando quem tem mais vida — recarrega em 10s e só ativa com o alvo a até 5 blocos. Se o alvo estiver abaixo de 10% de vida, executa na hora e arremessa o corpo em outro inimigo próximo (atordoa 2s, reduz dano dele por 5s). Senão, empurra o alvo até 5 blocos — se bater em parede/obstáculo, atordoa 4s e reduz armadura por 3s. A cada 3 golpes, cura 10% do dano causado. A cada 6 golpes no mesmo alvo, cria um vórtice que atordoa (0,8s, sem dano) inimigos num raio de 2 blocos, exceto o próprio alvo.'},
  kael:{name:'Kael',element:'fogo',role:'Berserker',cost:110,hp:120,atk:18,range:1,speed:1,special:'furia',desc:'Quanto menor a vida dele, mais forte ataca — e a cada 4 golpes solta um golpe flamejante ainda mais forte. Passiva: ao chegar a 1 de HP, entra em frenesi por 3s (uma vez por batalha) — fica imortal, mais rápido, com dano ainda maior (escala com estrela) e vampirismo de 9 de vida por golpe.'},
  terrus:{name:'Terrus',element:'terra',role:'Guardião',cost:110,hp:230,atk:11,range:1,speed:0.8,special:'couraca',desc:'Reduz todo dano recebido em 20% — e a cada 4 golpes causa um tremor que dá mais dano e cura um pouco dele mesmo. Passiva: ao cair pela primeira vez abaixo de 30% de vida, petrifica a pele — fica imune por 2s, cura 20% da vida e ganha defesa extra permanente pro resto da batalha (uma vez por batalha).'},
  jedegar:{name:'Jedegar',element:'terra',role:'Pilar da Perseverança',cost:130,hp:190,atk:10,range:1,speed:0.9,special:'jedegar',desc:'A cada 3,1s ergue um pilar de pedra perto do aliado MAIS DISTANTE dela (assim os pilares se espalham pelo time, mesmo se ela avançar sozinha) — pilares amplificam o dano de aliados num raio de 2 blocos em 10% (dobra pra 20% depois do 5º pilar), e cada um aguenta 2 golpes de inimigo comum (1 de chefe) antes de cair. Ao ser atingido, um pilar libera energia que fortalece os pilares próximos por 3s. Ao erguer o 5º pilar da partida, o efeito de todos dobra permanentemente e inimigos perto de pilares perdem 30% de defesa. Na primeira vez que cai abaixo de 30% de vida, ergue um pilar debaixo do inimigo mais próximo (arremessando ele longe) e foge sobre uma fileira de pedra recém-criada. Ao morrer, ergue um círculo protetor ao redor do aliado mais ferido (escudo, dano e velocidade de ataque por 5s) — os pilares dela desmoronam 5s depois da sua morte.'},
  pyra:{name:'Pyra',element:'fogo',role:'Maga',cost:85,hp:100,atk:21,range:3,speed:0.7,special:'explosao',desc:'A cada 3 golpes, sua explosão também atinge o inimigo mais próximo do alvo com dano total. Como todo Stack User de longa distância, causa mais dano quanto mais longe estiver do alvo (+8% por bloco além do 1º).'},
  glacia:{name:'Glacia',element:'agua',role:'Suporte',cost:70,hp:100,atk:11,range:2,speed:1,special:'cura',desc:'A cada 4 ataques, cura 25% da vida do aliado mais ferido. Como todo Stack User de longa distância, causa mais dano quanto mais longe estiver do alvo (+8% por bloco além do 1º).'},
  zeph:{name:'Zeph',element:'vento',role:'Arqueira veloz',cost:95,hp:80,atk:14,range:3,speed:1.12,special:'chuva',desc:'A cada 4 tiros, dispara uma flecha extra em outro inimigo aleatório. Como todo Stack User de Vento, tem 20% de chance de esquivar de ataques físicos (sobe pra 30% com menos de 40% de vida). Não vale contra habilidades/passivas. Como todo Stack User de longa distância, causa mais dano quanto mais longe estiver do alvo (+8% por bloco além do 1º).'},
  ima:{name:'Ímã',element:'metal',role:'Controladora',cost:100,hp:105,atk:15,range:1,speed:1,special:'ima',desc:'A cada 4 golpes, magnetiza o alvo, puxando-o pra perto dela e causando dano extra. Passiva: aliados de metal adjacentes a ela ganham +8% de defesa.'},
  frosk:{name:'Frosk',element:'gelo',role:'Lutador Congelante',cost:70,hp:115,atk:16,range:1,speed:1.25,special:'congelamento',desc:'Passiva: pele de gelo permanente, reduz todo dano recebido em 15%. A cada 4 golpes, congela o alvo, paralisando por 1,5s — e causa 30% de dano extra nesse golpe.'},
  gelida:{name:'Gélida',element:'gelo',role:'Espectro Glacial',cost:115,hp:130,atk:20,range:1,speed:1,special:'congelamento',desc:'A cada 5 golpes, congela o alvo, paralisando por 0,5s. Passiva: ao morrer, fica em espectro por 5s — mira o inimigo com MENOS vida da arena inteira. Se ele já estiver com 5% de vida ou menos, ela o executa na hora (só demora 3s pra trocar de lugar); senão, arremessa um pilar de gelo nele, jogando-o até a parede, atordoando-o por 3s (imóvel até acabar) e causando 30 de dano a cada 0,5s. Se o alvo morrer antes do espectro acabar, ela toma o lugar dele, volta à batalha com 60% de vida E dobra o próprio dano até o fim da onda. Só pode renascer 2 vezes por partida — depois disso, se morrer de novo, é de vez.'},
  raio:{name:'Raio',element:'eletrico',role:'Combatente Elétrico',cost:140,hp:104,atk:17,range:1,speed:1.2,special:null,desc:'Habilidade única: a cada 5 golpes acertados, OU sempre que chegar a 10% de vida (pode repetir depois que curar), dispara um combo relâmpago de 8 golpes em ~3 segundos — empurra o inimigo pra longe, se teleporta do lado dele, bate e repete. Fica imune a todo dano durante o combo. Cada golpe consome 5% da vida dele mesmo como combustível, e quanto menos vida ele tiver, mais forte ele bate (até +150%). O 8º golpe não empurra, atordoa (se o inimigo sobreviver) e causa 10x o dano dos outros golpes (+10% se tiver item de dano equipado). Se terminar com 3% de vida ou menos, fica atordoado por 3s (ainda imune) e depois sofre uma sobrecarga: cura 10% da vida e ganha velocidade de ataque por 5s.'},
  shecry:{name:'Shecry',element:'gelo',role:'Colosso Glacial',cost:125,hp:245,atk:18,range:1,speed:0.85,special:null,desc:'Quanto mais vida ela perdeu, mais dano ela causa (até +120%); quanto mais vida ela ainda tem, mais resistente ela fica (até +35% de redução de dano). Passiva: ao cair abaixo de 30% de vida (uma vez por batalha), ganha um escudo baseado na vida máxima e cria uma aura que reduz a velocidade de movimento e ataque de quem estiver a até 2 blocos dela — o efeito da aura vai enfraquecendo aos poucos ao longo de 6 segundos.'},
  nerith:{name:'Nerith',element:'agua',role:'Profetisa das Marés',cost:135,hp:300,atk:5,range:1,speed:0.9,special:null,desc:'Bate muito fraco sozinha — sua força de verdade são os tentáculos. Invoca um tentáculo perto dela mesma, num ritmo que cresce a cada um (2,5s, 3s, 3,5s, 4s), até um limite de 4 vivos ao mesmo tempo — se um for destruído, o próximo demora só 1,5s. Os tentáculos não se movem, atacam com alcance de 3 blocos, causam dano considerável, mas têm pouca vida — fáceis de destruir. Se Nerith morrer, todos os tentáculos vivos entram em frenesi: atacam mais rápido e miram inimigos aleatórios até serem destruídos.'},
  voltra:{name:'Voltra',element:'eletrico',role:'Tecelã de Correntes',cost:135,hp:110,atk:16,range:3,speed:1,special:null,desc:'Corrente Elétrica: cada ataque eletrifica o alvo, reduzindo a velocidade dele com base no seu ataque — e se outro inimigo estiver a até 3 blocos, o efeito se propaga pra ele também (25% mais fraco a cada salto). Reação em Cadeia: cada inimigo tocado pela corrente dá 1 carga; ao acumular 10, ela entra em Sobrecarga por 5s. Se ela morrer durante esse período, fica imune por 4s carregando energia ao máximo antes de explodir numa onda de choque que atinge a arena inteira — puxa todo inimigo pra perto de onde ela caiu, paralisa todos por 5s e causa dano extra (mais forte quanto mais inimigos estiverem eletrificados/por perto).'},
};

if(stacksEnabled) CHAMPION_CATALOG.vulkan = {name:'Vulkan',element:'metal',role:'Suporte · Ferreiro de Guerra',cost:90,hp:155,atk:10,range:1,speed:0.9,desc:'Experimental · Têmpera reforça em 25% os bônus de ataque, velocidade e defesa do equipamento de um aliado em até três hexágonos. Duração e recarga de seis segundos.'};

if(stacksEnabled){
  CHAMPION_CATALOG.ima.desc = 'Domínio Ferromagnético: até três duelos por onda, com ou sem Ferrha. Cada duelo dura até cinco segundos.';
  CHAMPION_CATALOG.raio.desc = 'Imune durante o Combo Relâmpago. Multiplicador final de 5×. Ao entrar em Sobrecarga, recupera até 60% do HP máximo e fica vulnerável, sem ações normais, por cinco segundos.';
  CHAMPION_CATALOG.nyx.desc = 'Instinto Predatório: após um abate, avança um passo em direção ao inimigo elegível com menor percentual de HP em até quatro hexágonos. Somente o próximo impacto recebe +35% de dano, inclusive em Rajada. Intervalo de 1,8 segundo.';
  CHAMPION_CATALOG.pyra.desc = 'Combustão: ataques diretos queimam por três segundos. ' +
    (combustionSplash ? 'Nesta variante, a Explosão nativa também aplica ou renova a queimadura no alvo secundário adjacente. ' : 'A Explosão nativa atinge um alvo secundário adjacente a cada três ataques. ') +
    'A explosão por morte de um alvo em Combustão não propaga queimaduras.';
  CHAMPION_CATALOG.voltra.desc = 'Atiradora elétrica. O puxão magnético alcança inimigos em até cinco hexágonos. Esse limite é do puxão, com regras próprias para dano e controle.';
}

function updateTemper(unit,dt){
  if(unit.temper){
    unit.temper.remaining -= dt;
    if(unit.temper.remaining<=0){
      for(const [key,bonus] of Object.entries(unit.temper.bonuses)) unit[key] -= bonus;
      recordStackEvent('vulkan-expire',{target:unit.id});
      unit.temper = null;
    }
  }
  if(unit.champId!=='vulkan') return;
  unit.temperCooldown = (unit.temperCooldown ?? 6000)-dt;
  if(unit.temperCooldown>0) return;
  const nearby = units.filter(ally=>ally.alive && ally!==unit && ally.team===unit.team &&
    ally.itemIds?.length && !ally.temper && hexDistance(unit,ally)<=3);
  nearby.sort((a,b)=>Number(!!a.wasTempered)-Number(!!b.wasTempered) || hexDistance(unit,a)-hexDistance(unit,b));
  for(const ally of nearby){
    const def = CHAMPION_CATALOG[ally.champId];
    if(!def) continue;
    const progress = {level:ally.level,stars:ally.stars,itemIds:ally.itemIds};
    const equipped = computeUnitStats(def,progress);
    const plain = computeUnitStats(def,{...progress,itemIds:[]});
    const bonuses = Object.fromEntries(['atk','speed','dmgReduction'].map(key=>[key,Math.max(0,(equipped[key]-plain[key])*.25)]));
    if(!Object.values(bonuses).some(Boolean)) continue;
    for(const [key,bonus] of Object.entries(bonuses)) ally[key] += bonus;
    ally.temper = {remaining:6000,bonuses};
    ally.wasTempered = true;
    recordStackEvent('vulkan-temper',{target:ally.id,bonuses,durationMs:6000});
    unit.temperCooldown = 6000;
    log(`Vulkan usa Têmpera em ${ally.name}.`,'hl');
    spawnCastEffect(ally.rx,ally.ry,'#efa962');
    return;
  }
}

if(stacksEnabled) CHAMPION_CATALOG.nymara = {name:'Nymara',element:'agua',role:'Suporte · Purificadora',cost:90,hp:135,atk:8,range:2,speed:0.9,desc:'Experimental · Maré Serena purifica controles elegíveis em até três hexágonos e reduz pela metade novos atrasos de ação por quatro segundos. Recarga de seis segundos.'};

function useSereneTide(unit,dt,now){
  if(unit.champId!=='nymara') return;
  unit.tideCooldown = (unit.tideCooldown ?? 0)-dt;
  if(unit.tideCooldown>0 || unit.negativeControls?.length) return;
  const candidates = units.filter(ally=>ally.alive && ally.team===unit.team && hexDistance(unit,ally)<=3 &&
    (ally.negativeControls?.length || ally.electroSlowUntil>now || ally.shockedUntil>now));
  const danger = ally=>ally.hp/ally.maxhp;
  candidates.sort((a,b)=>danger(a)-danger(b) || hexDistance(unit,a)-hexDistance(unit,b));
  const target = candidates[0];
  if(!target) return;
  const removed = (target.negativeControls || []).map(({kind,remaining,source,element})=>({kind,remainingMs:remaining,source,element}));
  if(target.electroSlowUntil>now) removed.push({kind:'slow',remainingMs:target.electroSlowUntil-now,source:target.slowSource});
  if(target.shockedUntil>now) removed.push({kind:'shock',remainingMs:target.shockedUntil-now});
  recordStackEvent('nymara-tide',{target:target.id,removed,resistance:.5,durationMs:4000});
  target.negativeControls = [];
  target.electroSlowUntil = 0;
  target.shockedUntil = 0;
  target.controlResistanceRemaining = 4000;
  unit.tideCooldown = 6000;
  log(`Nymara usa Maré Serena em ${target.name}.`,'hl');
  spawnCastEffect(target.rx,target.ry,'#83e2f0');
}

if(stacksEnabled) CHAMPION_CATALOG.kairo = {name:'Kairo',element:'eletrico',role:'Lutador · Duelista',cost:100,hp:165,atk:14,range:1,speed:1.1,desc:'Experimental · Interrompe a próxima especial elegível em até três hexágonos. O golpe comum ainda acontece. Recarga de 6,5 segundos.'};

function tryKairoInterrupt(caster){
  if(!stacksEnabled || caster.team!=='enemy' || caster.isBoss || caster.borrowedChampPower ||
    !Object.hasOwn(ENEMY_CYCLIC_SPECIALS,caster.special)) return false;
  const threshold = SPECIAL_CHARGE_THRESHOLD[caster.special];
  if((caster.hitCount+1)%threshold!==0) return false;
  if(caster.special==='cura' && !units.some(unit=>unit.alive && unit!==caster && unit.team===caster.team && unit.hp<unit.maxhp)) return false;
  const kairo = units.find(unit=>unit.alive && unit.team!==caster.team && unit.champId==='kairo' &&
    !(unit.interruptCooldown>0) && !unit.negativeControls?.length && hexDistance(unit,caster)<=3);
  if(!kairo) return false;
  caster.hitCount++;
  kairo.interruptCooldown = 6500;
  recordStackEvent('kairo-interrupt',{caster:caster.id,skill:caster.special,chargeConsumed:threshold,cooldownMs:6500});
  log(`Kairo interrompe ${ENEMY_CYCLIC_SPECIALS[caster.special].name} de ${caster.name}.`,'hl');
  spawnCastEffect(caster.rx,caster.ry,'#f4dd77');
  return true;
}

const ITEM_CATALOG = {
  luneta:{name:'Luneta de Longo Alcance', kind:'longa distância', cost:60, desc:'+1 de alcance e +15% de dano — só faz efeito em Stack Users de alcance 2+.', effect:{range:1, atkPct:0.15, appliesTo:'ranged'}},
  mira:{name:'Mira Telescópica', kind:'longa distância', cost:65, desc:'+20% de velocidade de ataque — só faz efeito em Stack Users de alcance 2+.', effect:{speedPct:0.20, appliesTo:'ranged'}},
  manopla:{name:'Manopla de Aço', kind:'corpo a corpo', cost:60, desc:'+35% de dano — só faz efeito em Stack Users corpo a corpo (alcance 1).', effect:{atkPct:0.35, appliesTo:'melee'}},
  punho_serra:{name:'Punho de Serra', kind:'corpo a corpo', cost:70, desc:'Ignora 15% da redução de dano do alvo a cada golpe, e dá +40 de HP — só corpo a corpo (alcance 1). Ótimo contra tanques.', effect:{hpFlat:40, appliesTo:'melee'}},
  presas_sangrentas:{name:'Presas Sangrentas', kind:'corpo a corpo', cost:75, desc:'Cura 8% do dano causado como vida a cada golpe, e dá +35 de HP — só corpo a corpo (alcance 1). Vampirismo bem mais forte que o Amuleto Vital, mas exclusivo de quem luta de perto.', effect:{hpFlat:35, appliesTo:'melee'}},
  furia_crescente:{name:'Fúria Crescente', kind:'corpo a corpo', cost:70, desc:'18% de chance a cada golpe de causar 50% de dano bônus — só corpo a corpo (alcance 1).', effect:{appliesTo:'melee'}},
  botas_lutador:{name:'Botas de Lutador', kind:'corpo a corpo', cost:65, desc:'+22% de velocidade de ataque — só corpo a corpo (alcance 1). Mais forte que as Botas Aceleradas normais, mas exclusiva de quem luta de perto.', effect:{speedPct:0.22, appliesTo:'melee'}},
  brasa:{name:'Brasa Selvagem', kind:'dano ativo', cost:80, desc:'A cada 5s, queima os inimigos ao redor por 4 de dano mágico. Efeito varia pelo elemento de quem usa: Fogo e Vento formam uma onda que se espalha pelos blocos (1s de atraso por bloco de distância — Vento alcança 6 blocos, Fogo alcança 3), Água vaporiza (+20% da vida atual do alvo após 2s), Terra atordoa por 0,5s, Metal marca o alvo (vulnerável, +15% de dano por 3s), Gelo aplica queimadura gelada (dano contínuo que não para até o fim da rodada), Elétrico causa sobrecarga (-20% de velocidade por 4s, com chance de saltar pra outro inimigo perto).', effect:{}},
  placa:{name:'Placa de Blindagem', kind:'tanque', cost:70, desc:'+40 de HP máximo e reduz 10% do dano recebido.', effect:{hpFlat:40, dmgReductionPct:0.10, appliesTo:'all'}},
  botas:{name:'Botas Aceleradas', kind:'velocidade', cost:65, desc:'+15% de velocidade de ataque, em qualquer Stack User.', effect:{speedPct:0.15, appliesTo:'all'}},
  amuleto:{name:'Amuleto Vital', kind:'vampirismo', cost:75, desc:'Cura 3 de vida a cada golpe acertado, em qualquer Stack User. Empilha se equipar mais de um.', effect:{}},
  amplificador:{name:'Núcleo Amplificador', kind:'passiva', cost:90, desc:'+20% de força em toda passiva especial do usuário (duração, cura, dano bônus, defesa permanente). Empilha até 3x.', effect:{}},
  furia_blindada:{name:'Fúria Blindada', kind:'combinado · corpo a corpo', recipe:['manopla','placa'], desc:'Combinação de Manopla de Aço + Placa de Blindagem. +35% de dano, +30 de HP e 5% de redução de dano — só corpo a corpo.', effect:{atkPct:0.35, hpFlat:30, dmgReductionPct:0.05, appliesTo:'melee'}},
  carniceiro:{name:'Carniceiro', kind:'combinado · corpo a corpo', recipe:['punho_serra','presas_sangrentas'], desc:'Combinação de Punho de Serra + Presas Sangrentas. Ignora 25% da redução de dano do alvo, cura 12% do dano causado como vida, e dá +65 de HP — só corpo a corpo.', effect:{hpFlat:65, appliesTo:'melee'}},
  fio_mortal:{name:'Fio Mortal', kind:'combinado · corpo a corpo', recipe:['manopla','punho_serra'], desc:'Combinação de Manopla de Aço + Punho de Serra. +35% de dano, ignora 25% da redução de dano do alvo, e dá +45 de HP — só corpo a corpo. Build de dano com um pouco de fôlego.', effect:{atkPct:0.35, hpFlat:45, appliesTo:'melee'}},
  investida_feroz:{name:'Investida Feroz', kind:'combinado · corpo a corpo', recipe:['manopla','botas_lutador'], desc:'Combinação de Manopla de Aço + Botas de Lutador. +35% de dano e +22% de velocidade de ataque — só corpo a corpo. Build agressiva, ótima pra quem depende de acertar vários golpes rápido pra ativar a habilidade (Raio, Frosk, Nyx).', effect:{atkPct:0.35, speedPct:0.22, appliesTo:'melee'}},
  olho_falcao:{name:'Olho de Falcão', kind:'combinado · longa distância', recipe:['luneta','botas'], desc:'Combinação de Luneta de Longo Alcance + Botas Aceleradas. +1 de alcance e +15% de dano — mas o efeito de verdade é a mira: em vez de atacar o inimigo mais próximo, sempre foca automaticamente em quem estiver com MENOS vida dentro do alcance. Só alcance 2+.', effect:{range:1, atkPct:0.15, appliesTo:'ranged'}},
  coracao_ferro:{name:'Coração de Ferro', kind:'combinado · tanque', recipe:['amuleto','placa'], desc:'Combinação de Amuleto Vital + Placa de Blindagem. +60 de HP e 15% de redução de dano, em qualquer Stack User.', effect:{hpFlat:60, dmgReductionPct:0.15, appliesTo:'all'}},
  nucleo_eterno:{name:'Núcleo Eterno', kind:'combinado · passiva', recipe:['amplificador','placa'], desc:'Combinação de Núcleo Amplificador + Placa de Blindagem. +30% de força em toda passiva especial (mais forte que o Amplificador sozinho), +40 de HP e 10% de redução de dano.', effect:{hpFlat:40, dmgReductionPct:0.10, appliesTo:'all'}},
  coracao_vital:{name:'Coração Vital', kind:'vida', cost:65, desc:'+80 de HP máximo, em qualquer Stack User.', effect:{hpFlat:80, appliesTo:'all'}},
  manto_robusto:{name:'Manto Robusto', kind:'vida', cost:75, desc:'+15% de HP máximo, em qualquer Stack User.', effect:{hpPct:0.15, appliesTo:'all'}},
  muralha_viva:{name:'Muralha Viva', kind:'combinado · vida/tanque', recipe:['coracao_vital','placa'], desc:'Combinação de Coração Vital + Placa de Blindagem. +150 de HP máximo e 20% de redução de dano, em qualquer Stack User.', effect:{hpFlat:150, dmgReductionPct:0.20, appliesTo:'all'}},
  precisao_mortal:{name:'Precisão Mortal', kind:'combinado · longa distância', recipe:['mira','luneta'], desc:'Combinação de Mira Telescópica + Luneta de Longo Alcance. +2 de alcance, +30% de dano e +30% de velocidade de ataque — só alcance 2+.', effect:{range:2, atkPct:0.30, speedPct:0.30, appliesTo:'ranged'}},
  brasa_eterna:{name:'Brasa Eterna', kind:'combinado · dano ativo', recipe:['brasa','amplificador'], desc:'Combinação de Brasa Selvagem + Núcleo Amplificador. A Brasa Selvagem ativa 30% mais rápido (a cada 3,5s) e causa 75% mais dano — o efeito elemental de cada personagem continua o mesmo.', effect:{}},
  vigor_absoluto:{name:'Vigor Absoluto', kind:'combinado · vida', recipe:['manto_robusto','coracao_vital'], desc:'Combinação de Manto Robusto + Coração Vital. +20% de HP máximo, e regenera 2% da vida máxima a cada 3 segundos enquanto estiver vivo — ótimo pra batalhas longas, diferente da defesa de impacto da Muralha Viva.', effect:{hpPct:0.20, appliesTo:'all'}},
  nucleo_rachadura:{name:'Núcleo da Rachadura', kind:'relíquia · chefe', isRelic:true, desc:'Relíquia rara — só dropa de chefe. +35% de dano e +20% de velocidade, em qualquer Stack User. Não tem receita, não dá pra comprar.', effect:{atkPct:0.35, speedPct:0.20, appliesTo:'all'}},
  fragmento_corrompido:{name:'Fragmento Corrompido', kind:'relíquia · chefe', isRelic:true, desc:'Relíquia rara — só dropa de chefe. A cada abate, 25% de chance de curar 15% da vida máxima na hora. Não tem receita, não dá pra comprar.', effect:{onKillHealChance:0.25, onKillHealPct:0.15, appliesTo:'all'}},
  coroa_ferro:{name:'Coroa de Ferro', kind:'relíquia · chefe', isRelic:true, desc:'Relíquia rara — só dropa de chefe. +220 de HP máximo e 18% de redução de dano, em qualquer Stack User. Não tem receita, não dá pra comprar.', effect:{hpFlat:220, dmgReductionPct:0.18, appliesTo:'all'}},
};

// ---- Ícones simples (linha, sem emoji) pros itens ----
const ITEM_ICON_SHAPES = {
  telescope: '<line x1="7" y1="25" x2="24" y2="8"/><circle cx="24" cy="8" r="4"/><circle cx="7" cy="25" r="2"/>',
  crosshair: '<circle cx="16" cy="16" r="9"/><line x1="16" y1="2" x2="16" y2="9"/><line x1="16" y1="23" x2="16" y2="30"/><line x1="2" y1="16" x2="9" y2="16"/><line x1="23" y1="16" x2="30" y2="16"/>',
  fist: '<rect x="8" y="13" width="16" height="12" rx="3"/><circle cx="12" cy="10" r="3"/><circle cx="17" cy="8" r="3"/><circle cx="22" cy="10" r="3"/>',
  flame: '<path d="M16 4c-6 8-8 12-8 16a8 8 0 0 0 16 0c0-4-2-8-4-11-1 3-3 4-4 2-1-2 0-5 0-7z"/>',
  shield: '<path d="M16 3 27 8V16C27 23 22 27 16 29 10 27 5 23 5 16V8Z"/>',
  boot: '<path d="M11 4h6v14h6a4 4 0 0 1 4 4v2H8v-6a4 4 0 0 1 3-4z"/>',
  gem: '<path d="M16 3 27 13 16 29 5 13Z"/><path d="M5 13H27M16 3 11 13M16 3 21 13M16 29 11 13M16 29 21 13"/>',
  core: '<circle cx="16" cy="16" r="6"/><line x1="16" y1="2" x2="16" y2="7"/><line x1="16" y1="25" x2="16" y2="30"/><line x1="2" y1="16" x2="7" y2="16"/><line x1="25" y1="16" x2="30" y2="16"/><line x1="6" y1="6" x2="9.5" y2="9.5"/><line x1="22.5" y1="22.5" x2="26" y2="26"/><line x1="6" y1="26" x2="9.5" y2="22.5"/><line x1="22.5" y1="9.5" x2="26" y2="6"/>',
  eye: '<path d="M3 16C8 8 24 8 29 16 24 24 8 24 3 16Z"/><circle cx="16" cy="16" r="4"/>',
  heart: '<path d="M16 27C6 19 3 13 3 9a6 6 0 0 1 13-2 6 6 0 0 1 13 2c0 4-3 10-13 18z"/>',
  cloak: '<path d="M16 4 6 28Q16 22 26 28Z"/>',
  fang: '<path d="M10 4 14 20 10 28 6 20Z"/><path d="M22 4 26 20 22 28 18 20Z"/>',
  burst: '<path d="M16 2 19 12 29 9 21 16 29 23 19 20 16 30 13 20 3 23 11 16 3 9 13 12Z"/>',
};
const ITEM_ICON_SHAPE_BY_ID = {
  luneta:'telescope', mira:'crosshair', manopla:'fist', brasa:'flame', placa:'shield', botas:'boot',
  amuleto:'gem', amplificador:'core', furia_blindada:'fist', olho_falcao:'crosshair', coracao_ferro:'heart',
  nucleo_eterno:'core', coracao_vital:'heart', manto_robusto:'cloak', muralha_viva:'heart',
  precisao_mortal:'crosshair', brasa_eterna:'flame', vigor_absoluto:'heart',
  punho_serra:'fist', presas_sangrentas:'fang', furia_crescente:'burst', carniceiro:'fang', fio_mortal:'fist',
  botas_lutador:'boot', investida_feroz:'boot',
};
function itemIconSVG(itemId, size){
  size = size || 32;
  const shapeKey = ITEM_ICON_SHAPE_BY_ID[itemId] || 'gem';
  const shape = ITEM_ICON_SHAPES[shapeKey];
  const isCombined = !!(ITEM_CATALOG[itemId] && ITEM_CATALOG[itemId].recipe);
  const backdrop = isCombined ? '<polygon points="16,1 30,8.5 30,23.5 16,31 2,23.5 2,8.5" fill="none" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.5"/>' : '';
  return `<svg width="${size}" height="${size}" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${backdrop}${shape}</svg>`;
}

// Bônus por estrela (permanente, ganho fundindo cópias). Cada estrela acima da 1ª
// aplica esses percentuais — o tipo de personagem define pra onde o bônus pesa mais.
const ROLE_STAR_PROFILE = {
  'Tanque · Lança': {hp:0.22, atk:0.12, speed:0,    defFlat:0.05},
  'Guardião':       {hp:0.22, atk:0.12, speed:0,    defFlat:0.05},
  'Atiradora':      {hp:0.06, atk:0.22, speed:0.05, defFlat:0},
  'Assassina':      {hp:0.06, atk:0.14, speed:0.18, defFlat:0},
  'Arqueira veloz': {hp:0.06, atk:0.14, speed:0.18, defFlat:0},
  'Berserker':      {hp:0.10, atk:0.22, speed:0.05, defFlat:0},
  'Maga':           {hp:0.06, atk:0.22, speed:0.05, defFlat:0},
  'Suporte':        {hp:0.16, atk:0.14, speed:0.05, defFlat:0.02},
  'Controladora':   {hp:0.14, atk:0.16, speed:0.08, defFlat:0.03},
  'Lutador Congelante': {hp:0.16, atk:0.18, speed:0.06, defFlat:0.02},
  'Espectro Glacial':   {hp:0.18, atk:0.16, speed:0.04, defFlat:0.04},
  'Combatente Elétrico': {hp:0.12, atk:0.20, speed:0.10, defFlat:0},
  'Colosso Glacial': {hp:0.24, atk:0.14, speed:0, defFlat:0.04},
  'Profetisa das Marés': {hp:0.20, atk:0.08, speed:0.05, defFlat:0.03},
  'Tecelã de Correntes': {hp:0.14, atk:0.18, speed:0.10, defFlat:0},
  'Pilar da Perseverança': {hp:0.20, atk:0.10, speed:0.03, defFlat:0.04},
  'Lutadora de Capoeira': {hp:0.12, atk:0.20, speed:0.10, defFlat:0},
};
const MAX_STARS = 4;
const STAR_BORDER_COLORS = {1:'#b0743a', 2:'#c7cdd6', 3:'#e8c250', 4:'#d3e6f0'};
function starIcons(stars){ return '★'.repeat(stars) + '☆'.repeat(MAX_STARS-stars); }

const ENEMY_CATALOG = {
  grum:{name:'Grum',element:'terra',hp:140,atk:13,range:1,speed:0.9,special:'couraca'},
  ashka:{name:'Ashka',element:'fogo',hp:100,atk:17,range:3,speed:1,special:'explosao'},
  ktul:{name:'Ktul',element:'vento',hp:90,atk:12,range:1,speed:1.7,special:'rajada'},
  aquin:{name:'Aquin',element:'agua',hp:110,atk:15,range:2,speed:1,special:'perfuro'},
  ferrix:{name:'Ferrix',element:'metal',hp:160,atk:14,range:1,speed:0.85,taunt:1.5,special:'lanca'},
  draka:{name:'Draka',element:'fogo',hp:95,atk:16,range:1,speed:1.6,special:'furia'},
  boru:{name:'Boru',element:'terra',hp:150,atk:16,range:1,speed:0.9,special:'couraca'},
  sylv:{name:'Sylv',element:'vento',hp:85,atk:14,range:2,speed:1.3,special:'chuva'},
  kryo:{name:'Kryo',element:'gelo',hp:105,atk:14,range:1,speed:1.1,special:'congelamento'},
  voltz:{name:'Voltz',element:'eletrico',hp:90,atk:15,range:1,speed:1.4,special:'rajada'},
  eco_rachadura:{name:'Eco da Rachadura',element:'corrupted',hp:40000,atk:55,range:2,speed:0.85},
};

/* ============ STATE ============ */
let coins = 120;
let owned = {}; // champId -> {stars, copies, level, xp, itemIds: [até 3]}
// (a seed do personagem inicial acontece no fluxo de verdade — openStarterPick/hardResetProgress
// pro PvE, startPvpSetup pro PvP, ou resumeSavedGame — não aqui, senão a Ferrha aparecia em
// "Meu Time" antes até da pessoa começar a primeira partida.)
let itemInventory = {}; // itemId -> quantity owned, unequipped

let mode = null; // 'pve' | 'pvp'
let testMode = false; // Teste Mode: moedas infinitas + time de até 5
let TEAM_MAX = 3;
let inMatch = false; // compras só liberadas enquanto isso for true
window.addEventListener('beforeunload', (e)=>{
  if(!inMatch) return;
  e.preventDefault();
  e.returnValue = ''; // exigido pelos navegadores pra mostrar o aviso nativo de confirmação
});
let teamSelectStage = null; // for pvp: 'p1' or 'p2'
let teamP1 = [], teamP2 = [];
let wave = 1;
let totalCoinsThisRun = 0;
let editingMidRun = false;
let editingMidRunSide = 'solo'; // 'solo' | 'p1' | 'p2' — pra onde o "Ajustar equipe" grava a mudança
let pvpP1 = null, pvpP2 = null; // {coins, owned, itemInventory} — economia independente de cada jogador
let activePvpPlayer = null; // 'p1' | 'p2' | null — qual jogador está "carregado" nas variáveis globais agora
let pvpRound = 1;
let pvpDraftCallback = null; // usado na escolha inicial de time do PvP
let newcomerChamps = new Set(); // champIds with the catch-up XP buff
let activeXpDebuffs = []; // champIds earning reduced xp THIS wave (post-survivor debuff)
let pendingXpDebuffChamp = null; // will become active next wave
let roundXpGain = {}; // champId -> xp earned this wave
let roundLevelUps = []; // champIds that leveled up this wave
let roundDeaths = []; // names that died this wave
let waveReports = [];
let waveStartStats = {};
let waveStartedAt = 0;
let matchStats = {}; // champId -> {damageDealt, damageTaken, kills}

// Recordes pessoais — separados do save normal do jogo (que reseta ao recarregar a página).
// Ficam guardados de verdade, pro Perfil mostrar o histórico da pessoa.
const PERSONAL_RECORDS_KEY = experimentalStorageKey('ferroLancaExperimentalPersonalRecords');
let personalRecords = { maxWave: 0, maxDamageByChamp: {} };
try{
  const rawRecords = localStorage.getItem(PERSONAL_RECORDS_KEY);
  if(rawRecords) personalRecords = Object.assign({maxWave:0, maxDamageByChamp:{}}, JSON.parse(rawRecords));
}catch(e){}
function savePersonalRecords(){
  try{ localStorage.setItem(PERSONAL_RECORDS_KEY, JSON.stringify(personalRecords)); }catch(e){}
}
function checkWaveRecord(w){
  if(w > personalRecords.maxWave){
    personalRecords.maxWave = w;
    savePersonalRecords();
  }
}
function checkDamageRecord(champId, dmg){
  if(dmg > (personalRecords.maxDamageByChamp[champId]||0)){
    personalRecords.maxDamageByChamp[champId] = dmg;
    savePersonalRecords();
  }
}
function ensureMatchStats(champId){
  if(!matchStats[champId]) matchStats[champId] = {damageDealt:0, damageTaken:0, kills:0, deaths:0};
  return matchStats[champId];
}
function recordMatchDeath(unit){
  const stats = ensureMatchStats(unit.champId);
  stats.deaths = (stats.deaths ?? 0)+1;
}
let roundSurvivorChampId = null;

/* ============ SCREEN NAV ============ */
function showScreen(id){
  document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));
  document.getElementById('screen-'+id).classList.add('active');
  document.querySelectorAll('.nav-btn').forEach(b=>b.classList.remove('active'));
  const navScreen = id === 'items' ? 'shop' : id;
  const navBtn = document.querySelector(`.nav-btn[data-screen="${navScreen}"]`);
  if(navBtn) navBtn.classList.add('active');
  const status = document.getElementById('rupture-blessing');
  if(status) status.hidden = !inMatch || !hasBlessing(SOVEREIGNTY);
}
function setMenuLocked(locked){
  const btn = document.querySelector('.nav-btn[data-screen="menu"]');
  if(btn){
    btn.disabled = locked;
    btn.style.opacity = locked ? '0.35' : '1';
    btn.style.pointerEvents = locked ? 'none' : 'auto';
  }
  const guidedBtn = document.getElementById('guided-tutorial-btn');
  if(guidedBtn){
    guidedBtn.style.opacity = locked ? '0.35' : '1';
    guidedBtn.style.pointerEvents = locked ? 'none' : 'auto';
  }
}

document.querySelectorAll('.nav-btn').forEach(btn=>{
  btn.addEventListener('click', ()=>{
    const s = btn.dataset.screen;
    if(s==='shop') renderShop();
    if(s==='items') renderItems();
    if(s==='roster') renderRoster();
    if(s==='recommended') renderRecommended();
    if(s==='achievements') renderAchievementsList();
    if(s==='profile') renderProfile();
    if(s==='leaderboard') renderLeaderboard();
    showScreen(s);
  });
});
document.querySelectorAll('[data-shop-screen]').forEach(button=>{
  button.addEventListener('click', ()=>{
    const screen = button.dataset.shopScreen;
    if(screen === 'shop') renderShop();
    else renderItems();
    showScreen(screen);
  });
});

function updateCoinBadge(){
  document.getElementById('coin-count').textContent = testMode ? '∞' : coins;
  if(!testMode && coins>=1000) unlockAchievement('rich');
}

/* ============ SOM (sintetizado via Web Audio API — sem arquivo de áudio) ============ */
let soundEnabled = readAudioPreference(EFFECTS_PREFERENCE, false);
let audioCtx = null;
let effectsOutput = null;
const EFFECTS_VOLUME_KEY = experimentalStorageKey('ferroLancaExperimentalEffectsVolume');
let effectsVolume = 1;
try{
  const saved = localStorage.getItem(EFFECTS_VOLUME_KEY);
  if(saved!==null && Number.isFinite(Number(saved))) effectsVolume = Math.max(0,Math.min(1,Number(saved)));
}catch(e){}
function getAudioCtx(){
  if(!audioCtx){
    try{
      audioCtx = new (window.AudioContext||window.webkitAudioContext)();
      effectsOutput = audioCtx.createGain();
      effectsOutput.gain.value = soundEnabled ? effectsVolume : 0;
      effectsOutput.connect(audioCtx.destination);
    }catch(e){ audioCtx = null; return null; }
  }
  if(audioCtx.state==='suspended') audioCtx.resume();
  return audioCtx;
}

// Toca um tom simples com envelope (ataque rápido, decaimento) — a peça básica de todo efeito daqui.
function playTone(freq, dur, type, vol, freqEnd){
  if(!soundEnabled) return;
  const ctx = getAudioCtx();
  if(!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if(freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(1,freqEnd), ctx.currentTime+dur);
  gain.gain.setValueAtTime(0, ctx.currentTime);
  gain.gain.linearRampToValueAtTime(vol||0.15, ctx.currentTime+0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime+dur);
  osc.connect(gain); gain.connect(effectsOutput);
  osc.start(); osc.stop(ctx.currentTime+dur+0.02);
}

// Rajada de ruído filtrado — usada pra choques, whooshes, e o rangido da fratura.
function playNoise(dur, filterFreq, filterType, vol){
  if(!soundEnabled) return;
  const ctx = getAudioCtx();
  if(!ctx) return;
  const bufferSize = Math.floor(ctx.sampleRate*dur);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for(let i=0;i<bufferSize;i++) data[i] = (Math.random()*2-1) * (1 - i/bufferSize);
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = filterType || 'bandpass';
  filter.frequency.value = filterFreq || 1200;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol||0.12, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime+dur);
  noise.connect(filter); filter.connect(gain); gain.connect(effectsOutput);
  noise.start();
}

function sfxMeleeHit(){ playNoise(0.08, 2200, 'bandpass', 0.10); playTone(1800, 0.05, 'square', 0.05); }
function sfxRangedHit(){ playTone(900, 0.08, 'triangle', 0.08, 500); }
function sfxFogo(){ playNoise(0.25, 700, 'lowpass', 0.14); }
function sfxAgua(){ playNoise(0.2, 1400, 'bandpass', 0.12); }
function sfxTerra(){ playTone(90, 0.3, 'sine', 0.16, 55); }
function sfxVento(){ playNoise(0.3, 2200, 'highpass', 0.09); }
function sfxMetal(){ playTone(2400, 0.18, 'square', 0.08, 1200); }
function sfxGelo(){ playTone(1600, 0.2, 'sine', 0.1, 2400); }
function sfxEletrico(){ playTone(300, 0.12, 'sawtooth', 0.09, 2000); }
function sfxFractureCrack(){ playNoise(0.4, 300, 'lowpass', 0.18); playTone(60, 0.4, 'sawtooth', 0.12, 30); }
function sfxCoin(){ playTone(1100, 0.09, 'sine', 0.10, 1500); }
function sfxLevelUp(){ playTone(700, 0.12, 'triangle', 0.12, 1400); setTimeout(()=>playTone(1100,0.16,'triangle',0.12,1800), 90); }
function sfxVictory(){ [520,660,880].forEach((f,i)=>setTimeout(()=>playTone(f,0.22,'triangle',0.12), i*110)); }
function sfxDefeat(){ playTone(220, 0.5, 'sawtooth', 0.12, 90); }
function sfxUiClick(){ playTone(500, 0.04, 'sine', 0.06); }

function elementSfx(element){
  if(element==='fogo') sfxFogo();
  else if(element==='agua') sfxAgua();
  else if(element==='terra') sfxTerra();
  else if(element==='vento') sfxVento();
  else if(element==='metal') sfxMetal();
  else if(element==='gelo') sfxGelo();
  else if(element==='eletrico') sfxEletrico();
}

/* ============ CONQUISTAS ============ */
const ACH_KEY = experimentalStorageKey('ferroLancaExperimentalAchievements_v1');
const ACHIEVEMENTS = {
  rupture_discovered:{name:'O Chamado do Abismo',icon:'◇',desc:'Nem todas as portas deveriam ser abertas.',ruptureEvent:true},
  rupture_victory:{name:'Além da Rachadura',icon:'✧',desc:'Aquilo que deveria destruí-lo agora serve à sua vontade.',ruptureEvent:true},
  rupture_defeat:{name:'Consumido pela Corrupção',icon:'◆',desc:'Você retornou. Mas algo retornou com você.',ruptureEvent:true},
  wave10: {icon:'⚔️', name:'Sobrevivente', desc:'Alcance a onda 10'},
  wave20: {icon:'🛡️', name:'Veterano', desc:'Alcance a onda 20'},
  wave30: {icon:'👑', name:'Lenda da Rachadura', desc:'Alcance a onda 30'},
  wave40: {icon:'🌌', name:'Além do Limite', desc:'Alcance a onda 40'},
  wave50: {icon:'🕳️', name:'No Coração da Rachadura', desc:'Alcance a onda 50'},
  wave15_expand: {icon:'🗺️', name:'Novo Horizonte', desc:'Veja a arena se expandir na onda 15'},
  boss_slayer: {icon:'💀', name:'Caçador de Chefes', desc:'Derrote um chefe'},
  double_boss_slayer: {icon:'⚠️', name:'Chefe em Dobro', desc:'Derrote um chefe que veio com poder emprestado E passiva rara (onda 25+)'},
  corrupted_hunter: {icon:'🌀', name:'Purificador', desc:'Derrote 10 criaturas corrompidas'},
  perfect_wave: {icon:'✨', name:'Sem Arranhões', desc:'Vença uma onda sem perder ninguém do time'},
  no_deaths_20: {icon:'🕊️', name:'Intocável', desc:'Chegue na onda 20 sem perder nenhum Stack User na partida'},
  solo_survivor: {icon:'🔥', name:'Último de Pé', desc:'Vença uma onda a partir da 10 sendo o único sobrevivente'},
  four_star: {icon:'⭐', name:'Estrela Máxima', desc:'Evolua um Stack User até 4 estrelas'},
  full_roster: {icon:'👥', name:'Colecionador', desc:'Tenha 5 Stack Users no time na mesma partida'},
  team_expansion_first: {icon:'📈', name:'Mais Espaço', desc:'Compre a primeira expansão de time (onda 40+)'},
  team_expansion_full: {icon:'🏰', name:'Exército Completo', desc:'Leve o time até 8 Stack Users'},
  voltra_wipe: {icon:'⚡', name:'Explosão Suprema', desc:'Vença uma onda com a explosão da Voltra eliminando o último inimigo'},
  nerith_swarm: {icon:'🐙', name:'Enxame Completo', desc:'Tenha os 4 tentáculos da Nerith vivos ao mesmo tempo'},
  mono_element: {icon:'🔮', name:'Pureza Elemental', desc:'Vença uma onda com um time formado só por um elemento'},
  rich: {icon:'💰', name:'Bolso Cheio', desc:'Tenha 1000 moedas guardadas ao mesmo tempo'},
  segredo_onda60: {icon:'👁️', name:'Olá? AI MEU DEUS', desc:'', secret:true},
};
let unlockedAchievements = new Set();
try{
  const raw = localStorage.getItem(ACH_KEY);
  if(raw) unlockedAchievements = new Set(JSON.parse(raw));
}catch(e){}
// Conquistas da partida ATUAL (reinicia a cada nova partida) — é isso que vai pro Placar,
// não a coleção vitalícia inteira. O Perfil continua usando unlockedAchievements (vitalícia).
let matchAchievements = new Set();

let corruptedKillCount = 0;
try{ corruptedKillCount = parseInt(localStorage.getItem(experimentalStorageKey('ferroLancaExperimentalCorruptedKills'))||'0',10) || 0; }catch(e){}
function trackCorruptedKill(){
  corruptedKillCount++;
  try{ localStorage.setItem(experimentalStorageKey('ferroLancaExperimentalCorruptedKills'), String(corruptedKillCount)); }catch(e){}
  if(corruptedKillCount>=10) unlockAchievement('corrupted_hunter');
}

/* ============ PERFIL ============ */
const PROFILE_NAME_KEY = experimentalStorageKey('ferroLancaExperimentalPlayerName');
/* ============ PLACAR (Firestore) ============ */
const LIKED_ENTRIES_KEY = experimentalStorageKey('ferroLancaExperimentalLikedEntries');
function getLikedEntries(){
  try{ return new Set(JSON.parse(localStorage.getItem(LIKED_ENTRIES_KEY) || '[]')); }catch(e){ return new Set(); }
}
function markEntryLiked(id){
  const liked = getLikedEntries();
  liked.add(id);
  try{ localStorage.setItem(LIKED_ENTRIES_KEY, JSON.stringify([...liked])); }catch(e){}
}
function buildMyTeamSnapshot(){
  return Object.entries(owned).map(([champId, prog])=>{
    const def = CHAMPION_CATALOG[champId];
    if(!def) return null;
    const itemNames = (prog.itemIds||[]).filter(Boolean).map(iid=>ITEM_CATALOG[iid]?ITEM_CATALOG[iid].name:iid);
    if(prog.relicId && ITEM_CATALOG[prog.relicId]) itemNames.push(ITEM_CATALOG[prog.relicId].name+' (relíquia)');
    return { champId, name:def.name, element:def.element, level:prog.level||1, stars:prog.stars||1, items:itemNames };
  }).filter(Boolean);
}
// The experimental and candidate packages never submit to the production board.
const leaderboardWritesEnabled = false;
// Local outbox: only results explicitly approved by the player are queued.
const PENDING_RECORDS_KEY = experimentalStorageKey('ferroLancaExperimentalPendingRecordsV1');
let pendingRecords = [];
try {
  const saved = JSON.parse(localStorage.getItem(PENDING_RECORDS_KEY) || '[]');
  if(Array.isArray(saved)) pendingRecords = saved.filter(r=>r && typeof r.id==='string' && r.payload);
}catch(e){}
function persistPendingRecords(){
  try{ localStorage.setItem(PENDING_RECORDS_KEY, JSON.stringify(pendingRecords)); return true; }
  catch(e){ console.warn('Não foi possível persistir os recordes pendentes.',e); return false; }
}
function queueMyResult(){
  if(!leaderboardWritesEnabled) throw new Error('Publicação desativada neste build.');
  const team = buildMyTeamSnapshot();
  if(!team.length) throw new Error('Nenhum Stack User para publicar.');
  let playerName = 'Anônimo';
  try{ playerName = localStorage.getItem(PROFILE_NAME_KEY) || 'Anônimo'; }catch(e){}
  const record = {
    id: 'run-' + (globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)),
    payload: {
      playerName: playerName.trim().slice(0,24) || 'Anônimo',
      maxWave: wave,
      team,
      badges: [...matchAchievements].filter(id=>ACHIEVEMENTS[id]).map(id=>ACHIEVEMENTS[id].icon),
      likes: 0
    }
  };
  pendingRecords.push(record);
  persistPendingRecords();
  return record;
}
const recordWrites = new Map();
function postMyResult(record){
  if(!leaderboardWritesEnabled) return Promise.reject(new Error('Publicação desativada neste build.'));
  if(recordWrites.has(record.id)) return recordWrites.get(record.id);
  const work = (async ()=>{
    if(!window.__lb?.ready) throw new Error('Placar indisponível: conexão com Firebase não iniciada.');
    const {db, doc, runTransaction, serverTimestamp} = window.__lb;
    const ref = doc(db,'leaderboard',record.id);
    // Stable document ID and a transaction avoid duplicate entries after uncertain retries.
    let timer;
    try{
      await Promise.race([
        runTransaction(db, async tx=>{
          const existing = await tx.get(ref);
          if(!existing.exists()) tx.set(ref,{...record.payload,createdAt:serverTimestamp()});
        }),
        new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Tempo limite de envio. Tente novamente.')),15000);})
      ]);
      pendingRecords = pendingRecords.filter(r=>r.id!==record.id);
      persistPendingRecords();
      return true;
    }finally{clearTimeout(timer);}
  })().finally(()=>recordWrites.delete(record.id));
  recordWrites.set(record.id,work);
  return work;
}
function publicationError(e){
  console.error('Falha ao publicar recorde:',e);
  if(e?.code==='permission-denied') return 'O Firebase recusou a publicação (permissão negada).';
  return 'Não foi possível confirmar a publicação. Tente novamente.';
}
function renderPendingRecordsControl(){
  const status = document.getElementById('leaderboard-status');
  let btn = document.getElementById('leaderboard-retry-btn');
  if(!btn){
    btn = document.createElement('button');
    btn.id='leaderboard-retry-btn';
    btn.className='ghost-btn';
    btn.style.marginBottom='10px';
    status.insertAdjacentElement('afterend',btn);
  }
  btn.hidden = !leaderboardWritesEnabled || pendingRecords.length===0;
  btn.textContent = 'Tentar publicar recordes pendentes ('+pendingRecords.length+')';
  btn.onclick = async ()=>{
    btn.disabled=true;
    let failures=0;
    try{
      for(const record of [...pendingRecords]){
        try{await postMyResult(record);}catch(e){failures++;publicationError(e);}
      }
      await renderLeaderboard();
      showAppToast(failures?'Alguns recordes continuam pendentes. Tente novamente.':'Recordes publicados com sucesso!',6000);
    }finally{btn.disabled=false;renderPendingRecordsControl();}
  };
}
function formatLeaderboardDate(timestamp){
  try{
    const date = timestamp?.toDate?.();
    if(!date || !Number.isFinite(date.getTime())) return 'Data de publicação indisponível';
    return new Intl.DateTimeFormat('pt-BR',{
      dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'
    }).format(date)+' (Brasília)';
  }catch(e){return 'Data de publicação indisponível';}
}
async function likeEntry(entryId, btnEl){
  if(!leaderboardWritesEnabled || !window.__lb?.ready) return;
  const liked = getLikedEntries();
  if(liked.has(entryId)) return; // já curtiu antes nesse navegador
  btnEl.disabled = true;
  try{
    const { db, doc, updateDoc, increment } = window.__lb;
    await updateDoc(doc(db, 'leaderboard', entryId), { likes: increment(1) });
    markEntryLiked(entryId);
    const countEl = btnEl.querySelector('.like-count');
    if(countEl) countEl.textContent = (parseInt(countEl.textContent,10)||0) + 1;
    btnEl.classList.add('liked');
  }catch(e){
    btnEl.disabled = false;
    console.error(e);
  }
}

function escapeLeaderboardText(value){
  return String(value).replace(/[&<>"']/g, char=>({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  })[char]);
}

let leaderboardSort = 'createdAt';
let leaderboardRequest = 0;
const leaderboardFixture = invasionQaParams.get('leaderboard')==='qa';

function makeLeaderboardFixture(field){
  const date = index=>({toDate:()=>new Date(Date.UTC(2026,11,index))});
  const entries = [
    {id:'legacy',playerName:'Histórico sem data',maxWave:99},
    ...Array.from({length:31},(_,i)=>({id:'record-'+i,playerName:'Recorde '+i,maxWave:50,createdAt:date(1)})),
    {id:'fresh',playerName:'Partida recente',maxWave:2,createdAt:date(2)}
  ];
  const docs = entries.filter(row=>row[field]!==undefined)
    .sort((a,b)=>field==='maxWave' ? b.maxWave-a.maxWave : b.createdAt.toDate()-a.createdAt.toDate())
    .slice(0,30).map(row=>({id:row.id,data:()=>row}));
  return {empty:docs.length===0,docs};
}

async function renderLeaderboard(){
  const request = ++leaderboardRequest;
  const field = leaderboardSort;
  if(!leaderboardFixture) renderPendingRecordsControl();
  const listEl = document.getElementById('leaderboard-list');
  const statusEl = document.getElementById('leaderboard-status');
  if(!document.getElementById('leaderboard-sort')){
    const label = document.createElement('label');
    label.textContent = 'Ordenar placar ';
    const select = document.createElement('select');
    select.id = 'leaderboard-sort';
    select.add(new Option('Partidas recentes','createdAt'));
    select.add(new Option('Maiores recordes','maxWave'));
    select.value = field;
    select.onchange = ()=>{ leaderboardSort = select.value; renderLeaderboard(); };
    label.append(select);
    statusEl.before(label);
  }
  if(!leaderboardFixture && !window.FerroHistoricalLeaderboard){
    statusEl.textContent = 'Placar indisponível no momento (sem conexão com o banco de dados).';
    listEl.innerHTML = '';
    return;
  }
  statusEl.textContent = 'Carregando...';
  listEl.innerHTML = '';
  try{
    let snap;
    if(leaderboardFixture){
      if(invasionQaParams.get('fail')===field) throw new Error('Falha simulada de consulta.');
      snap = makeLeaderboardFixture(field);
    } else {
      snap = await window.FerroHistoricalLeaderboard.read(field);
    }
    if(request!==leaderboardRequest) return;
    statusEl.textContent = snap.empty ? 'Nenhum registro nesta visualização.' : leaderboardFixture ? 'Dados fictícios · QA' : '';
    const liked = getLikedEntries();
    listEl.innerHTML = snap.docs.map(d=>{
      const data = d.data();
      const id = d.id;
      const alreadyLiked = liked.has(id);
      const teamHtml = (Array.isArray(data.team) ? data.team : [])
        .filter(u=>u && typeof u.element==='string').map(u=>`
        <div style="padding:6px 8px; background:rgba(0,0,0,0.2); border:1px solid #3a3f47; border-radius:4px; font-size:11px;">
          <span class="champ-tag elem-${escapeLeaderboardText(u.element)}" style="margin-right:6px;">${escapeLeaderboardText(u.element.toUpperCase())}</span>
          <strong>${escapeLeaderboardText(u.name || "Stack User")}</strong> — ${starIcons(Number.isInteger(u.stars) && u.stars >= 1 && u.stars <= MAX_STARS ? u.stars : 1)} Nv.${escapeLeaderboardText(u.level ?? 1)}
          ${Array.isArray(u.items) && u.items.length ? `<div style="color:var(--gold); margin-top:2px;">🎒 ${escapeLeaderboardText(u.items.join(', '))}</div>` : '<div style="color:var(--steel); margin-top:2px;">Sem itens</div>'}
        </div>
      `).join('');
      return `
        <div style="padding:14px; background:rgba(0,0,0,0.15); border:1px solid #3a3f47; border-radius:6px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
            <div style="font-family:'Oswald',sans-serif; font-size:15px; color:#eae4d8;">${escapeLeaderboardText(data.playerName||'Anônimo')}</div>
            <div style="color:var(--gold); font-family:'JetBrains Mono',monospace; font-size:13px;">🌊 Onda ${escapeLeaderboardText(data.maxWave||0)}</div>
          </div>
          <div class="subtitle" style="margin-bottom:8px;">Publicado em: ${formatLeaderboardDate(data.createdAt)}</div>
          ${(Array.isArray(data.badges) && data.badges.length) ? `<div style="margin-bottom:8px; font-size:14px; letter-spacing:2px;" title="${data.badges.length} emblema${data.badges.length>1?'s':''} de conquista">${escapeLeaderboardText(data.badges.join(' '))}</div>` : ''}
          <div style="display:grid; grid-template-columns:repeat(auto-fill,minmax(150px,1fr)); gap:6px; margin-bottom:10px;">${teamHtml}</div>
          <button class="ghost-btn like-btn${alreadyLiked?' liked':''}" data-entry-id="${escapeLeaderboardText(id)}"  ${alreadyLiked || !leaderboardWritesEnabled || leaderboardFixture?'disabled':''}>
            ${alreadyLiked?'❤️':'🤍'} <span class="like-count">${escapeLeaderboardText(data.likes||0)}</span>
          </button>
        </div>
      `;
    }).join('');
    listEl.querySelectorAll('.like-btn').forEach(btn=>{
      btn.addEventListener('click', ()=> likeEntry(btn.dataset.entryId, btn));
    });
  }catch(e){
    if(request!==leaderboardRequest) return;
    statusEl.textContent = 'Não deu pra carregar o placar agora — tenta de novo daqui a pouco.';
    console.error(e);
  }
}

if(leaderboardFixture || officialDistribution){
  const nav = document.querySelector('[data-screen=leaderboard]');
  nav.hidden=false;
  nav.style.display='';
}

function renderProfile(){
  const nameInput = document.getElementById('profile-name-input');
  try{
    const savedName = localStorage.getItem(PROFILE_NAME_KEY);
    if(savedName!==null) nameInput.value = savedName;
  }catch(e){}
  const ids = Object.keys(ACHIEVEMENTS);
  const unlockedCount = ids.filter(id=>unlockedAchievements.has(id)).length;
  document.getElementById('profile-badges-progress').textContent = `${unlockedCount} de ${ids.length} emblemas desbloqueados`;
  const gridEl = document.getElementById('profile-badges-grid');
  gridEl.innerHTML = ids.map(id=>{
    const def = ACHIEVEMENTS[id];
    const unlocked = unlockedAchievements.has(id);
    const icon = (def.secret && !unlocked) ? '❓' : def.icon;
    const label = (def.secret && !unlocked) ? '???' : def.name;
    return `
      <div title="${label}" style="display:flex; flex-direction:column; align-items:center; gap:4px; padding:8px 4px; background:${unlocked?'rgba(232,194,80,0.08)':'rgba(0,0,0,0.15)'}; border:1px solid ${unlocked?'var(--gold)':'#3a3f47'}; border-radius:6px;">
        <div style="font-size:22px; opacity:${unlocked?1:0.25};">${icon}</div>
        <div style="font-family:'JetBrains Mono',monospace; font-size:9px; text-align:center; color:${unlocked?'var(--gold)':'#8b95a3'}; line-height:1.2;">${label}</div>
      </div>
    `;
  }).join('');

  document.getElementById('profile-max-wave').textContent = personalRecords.maxWave>0 ? `🌊 Maior onda alcançada: ${personalRecords.maxWave}` : '🌊 Ainda não alcançou nenhuma onda.';
  const dmgListEl = document.getElementById('profile-damage-list');
  const dmgEntries = Object.entries(personalRecords.maxDamageByChamp)
    .filter(([cid])=>CHAMPION_CATALOG[cid])
    .sort((a,b)=>b[1]-a[1]);
  if(dmgEntries.length===0){
    dmgListEl.innerHTML = '<div class="subtitle">Nenhum dano registrado ainda — entra numa partida!</div>';
  } else {
    dmgListEl.innerHTML = dmgEntries.map(([cid,dmg])=>`
      <div style="display:flex; justify-content:space-between; padding:6px 10px; background:rgba(0,0,0,0.15); border:1px solid #3a3f47; border-radius:4px; font-family:'JetBrains Mono',monospace; font-size:12px;">
        <span>${CHAMPION_CATALOG[cid].name}</span>
        <span style="color:var(--gold);">${dmg}</span>
      </div>
    `).join('');
  }
}
document.getElementById('profile-name-input').addEventListener('input', (e)=>{
  try{ localStorage.setItem(PROFILE_NAME_KEY, e.target.value); }catch(err){}
});

function renderAchievementsList(){
  const ids = Object.keys(ACHIEVEMENTS);
  const unlockedCount = ids.filter(id=>unlockedAchievements.has(id)).length;
  document.getElementById('achievements-progress').textContent = `${unlockedCount} de ${ids.length} desbloqueadas`;
  const listEl = document.getElementById('achievements-list');
  listEl.innerHTML = ids.map(id=>{
    const def = ACHIEVEMENTS[id];
    const unlocked = unlockedAchievements.has(id);
    if(def.secret && !unlocked){
      return `
        <div style="display:flex; align-items:center; gap:12px; padding:10px 12px; background:rgba(0,0,0,0.15); border:1px solid #3a3f47; border-radius:6px;">
          <div style="font-size:24px; opacity:0.25;">❓</div>
          <div>
            <div style="font-family:'Oswald',sans-serif; font-size:14px; color:#8b95a3;">??? 🔒</div>
            <div style="font-family:'JetBrains Mono',monospace; font-size:11px; color:var(--steel);">Conquista secreta.</div>
          </div>
        </div>
      `;
    }
    const descLine = def.secret ? '' : `<div style="font-family:'JetBrains Mono',monospace; font-size:11px; color:var(--steel);">${def.desc}</div>`;
    return `
      <div style="display:flex; align-items:center; gap:12px; padding:10px 12px; background:${unlocked?'rgba(232,194,80,0.08)':'rgba(0,0,0,0.15)'}; border:1px solid ${unlocked?'var(--gold)':'#3a3f47'}; border-radius:6px;">
        <div style="font-size:24px; opacity:${unlocked?1:0.25};">${def.icon}</div>
        <div>
          <div style="font-family:'Oswald',sans-serif; font-size:14px; color:${unlocked?'var(--gold)':'#8b95a3'};">${def.name}${unlocked?'':' 🔒'}</div>
          ${descLine}
        </div>
      </div>
    `;
  }).join('');
}

function unlockAchievement(id){
  if(mode==='pve' && wave < 7 && !ACHIEVEMENTS[id]?.ruptureEvent) return; // conquistas só liberam a partir da onda 7 — muito fácil pegar 2 de uma vez na primeira rodada
  matchAchievements.add(id); // conta pra essa partida mesmo que já fosse vitalícia
  if(unlockedAchievements.has(id)) return;
  unlockedAchievements.add(id);
  try{ localStorage.setItem(ACH_KEY, JSON.stringify([...unlockedAchievements])); }catch(e){}
  showAchievementToast(id);
}

function showAchievementToast(id){
  const def = ACHIEVEMENTS[id];
  if(!def) return;
  const container = document.getElementById('achievement-toast-container');
  const toast = document.createElement('div');
  toast.className = 'achievement-toast';
  toast.innerHTML = `
    <div class="achievement-toast-icon">${def.icon}</div>
    <div>
      <div class="achievement-toast-label">Conquista desbloqueada</div>
      <div class="achievement-toast-name">${def.name}</div>
      ${def.secret ? '' : `<div class="achievement-toast-desc">${def.desc}</div>`}
    </div>
  `;
  container.appendChild(toast);
  requestAnimationFrame(()=> requestAnimationFrame(()=> toast.classList.add('show')));
  sfxLevelUp();
  setTimeout(()=>{
    toast.classList.remove('show');
    setTimeout(()=> toast.remove(), 450);
  }, 4500);
}

/* ============ SUGESTÃO DE TIME ============ */
const ROLE_CATEGORY = {
  ferrha:'tank', terrus:'tank', shecry:'tank',
  glacia:'suporte',
  ima:'controle',
  voss:'longa distância', pyra:'longa distância', zeph:'longa distância', voltra:'longa distância',
  nyx:'corpo a corpo', kael:'corpo a corpo', frosk:'corpo a corpo',
  gelida:'especial', raio:'especial', nerith:'especial',
};
const ROLE_LABELS = {
  tank:'tanque', suporte:'suporte', controle:'controlador',
  'longa distância':'atirador', 'corpo a corpo':'lutador corpo a corpo', especial:'especialista',
};
function computeTeamSuggestion(teamIds){
  const priorityOrder = ['tank','suporte','longa distância','controle'];
  const teamCategories = new Set(teamIds.map(id=>ROLE_CATEGORY[id]));
  for(const cat of priorityOrder){
    if(!teamCategories.has(cat)){
      const candidates = Object.entries(CHAMPION_CATALOG)
        .filter(([id])=>ROLE_CATEGORY[id]===cat && !teamIds.includes(id))
        .sort((a,b)=>a[1].cost-b[1].cost);
      if(candidates.length) return {category:cat, champId:candidates[0][0]};
    }
  }
  return null;
}
let suggestionsEnabled = true;
try{
  const savedPref = localStorage.getItem(experimentalStorageKey('ferroLancaExperimentalSuggestionsEnabled'));
  if(savedPref!==null) suggestionsEnabled = savedPref==='1';
}catch(e){}
function setSuggestionsEnabled(on){
  suggestionsEnabled = on;
  const btn = document.getElementById('suggestions-toggle-btn');
  btn.classList.toggle('on', on);
  btn.textContent = on ? 'Ligado' : 'Desligado';
  btn.title = on ? 'Sugestões de time (ligadas)' : 'Sugestões de time (desligadas)';
  try{ localStorage.setItem(experimentalStorageKey('ferroLancaExperimentalSuggestionsEnabled'), on?'1':'0'); }catch(e){}
  if(!on) document.getElementById('suggestion-popup').classList.remove('show');
}
document.getElementById('suggestions-toggle-btn').addEventListener('click', ()=> setSuggestionsEnabled(!suggestionsEnabled));

const MOBILE_EQUIP_KEY = experimentalStorageKey('ferroLancaExperimentalMobileEquip');
function readMobileEquipPreference(){
  try{ return localStorage.getItem(MOBILE_EQUIP_KEY); }catch(e){ return null; }
}
function setMobileEquipMode(on, remember=true){
  if(remember){
    try{ localStorage.setItem(MOBILE_EQUIP_KEY, on?'1':'0'); }catch(e){}
  }
  mobileEquipMode = on;
  const btn = document.getElementById('mobile-mode-toggle-btn');
  btn.textContent = mobileEquipMode ? 'Ligado' : 'Desligado';
  btn.classList.toggle('on', mobileEquipMode);
  selectedInventoryItem = null;
  document.querySelectorAll('.inv-tile.selected-for-equip').forEach(t=>t.classList.remove('selected-for-equip'));
}
document.getElementById('mobile-mode-toggle-btn').addEventListener('click', ()=> setMobileEquipMode(!mobileEquipMode));

let appToastTimer = null;
function showAppToast(message, durationMs){
  const toast = document.getElementById('app-toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(appToastTimer);
  appToastTimer = setTimeout(()=> toast.classList.remove('show'), durationMs || 4000);
}

const GAME_VERSION = document.getElementById('game-version').textContent.trim();
const EXPERIMENTAL_BUILD = 'adr-rc2-intro-remake02-notas01';
const RELEASE_NOTES_VERSION = 'v1.0-alem-da-rachadura';
const buildLabel = document.getElementById('game-version');
const experimentalLabel = document.createElement('span');
experimentalLabel.textContent = officialDistribution ? ' · Além da Rachadura' : ` · Além da Rachadura · ${EXPERIMENTAL_BUILD}`;
buildLabel.after(experimentalLabel);
buildLabel.closest('h1').nextElementSibling.textContent =
  'Contra Bot salva durante a preparação. Recarregar durante o combate encerra a tentativa.';

// Bolinha de "não lido" nas Notas — diferente do aviso acima, essa mostra até pra quem
// tá jogando pela primeira vez (o importante aqui é "você já leu ISSO", não "mudou algo").
try{
  const notesReadVersion = localStorage.getItem(experimentalStorageKey('ferroLancaExperimentalNotesReadVersion'));
  if(notesReadVersion !== RELEASE_NOTES_VERSION){
    document.getElementById('patchnotes-dot').classList.add('show');
  }
}catch(e){}

document.getElementById('mobile-mode-ask-yes').addEventListener('click', ()=>{
  document.getElementById('mobile-mode-ask-overlay').classList.remove('show');
  setMobileEquipMode(true);
  showAppToast('📱 O modo de celular foi ativado — você pode trocar isso nas Configurações.');
});
document.getElementById('mobile-mode-ask-no').addEventListener('click', ()=>{
  setMobileEquipMode(false);
  document.getElementById('mobile-mode-ask-overlay').classList.remove('show');
});

document.querySelectorAll('.item-filter-btn').forEach(btn=>{
  btn.addEventListener('click', ()=>{
    currentItemFilter = btn.dataset.itemfilter;
    document.querySelectorAll('.item-filter-btn').forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    renderItems();
  });
});
setSuggestionsEnabled(suggestionsEnabled);

/* ============ FEEDBACK ============ */
(function(){
  const overlay = document.getElementById('feedback-overlay');
  const openBtn = document.getElementById('feedback-btn');
  const closeBtn = document.getElementById('feedback-close-btn');
  const sendBtn = document.getElementById('feedback-send-btn');
  const subjectEl = document.getElementById('feedback-subject');
  const bodyEl = document.getElementById('feedback-body');
  const FB_TARGET_B64 = 'RW56b2RlamVzdXNwZW5pY2hlQGdtYWlsLmNvbQ==';
  if(openBtn) openBtn.addEventListener('click', ()=> overlay.classList.add('show'));
  if(closeBtn) closeBtn.addEventListener('click', ()=> overlay.classList.remove('show'));
  if(sendBtn) sendBtn.addEventListener('click', ()=>{
    const subject = (subjectEl.value || 'Sugestão para Ferro & Lança').trim();
    const body = (bodyEl.value || '').trim();
    if(!body){ bodyEl.focus(); return; }
    const target = atob(FB_TARGET_B64);
    const mailUrl = `mailto:${target}?subject=${encodeURIComponent('[Ferro & Lança] '+subject)}&body=${encodeURIComponent(body)}`;
    window.location.href = mailUrl;
    overlay.classList.remove('show');
    subjectEl.value = '';
    bodyEl.value = '';
  });
})();

function showTeamSuggestion(teamIds){
  document.getElementById('suggestion-popup').classList.remove('show');
  if(!suggestionsEnabled) return;
  if(!teamIds || teamIds.length===0) return;
  const suggestion = computeTeamSuggestion(teamIds);
  if(!suggestion) return;
  const def = CHAMPION_CATALOG[suggestion.champId];
  document.getElementById('suggestion-text').innerHTML =
    `Seu time precisa de um <strong style="color:var(--frost);">${ROLE_LABELS[suggestion.category]}</strong> → <strong style="color:var(--molten);">${def.name}</strong>`;
  document.getElementById('suggestion-popup').classList.add('show');
}
document.getElementById('suggestion-close-btn').addEventListener('click', ()=>{
  document.getElementById('suggestion-popup').classList.remove('show');
});

const soundShortcut = document.getElementById('sound-toggle-btn');
const audioSettings = document.querySelector('#screen-settings .panel > div');

function addAudioSetting(label, description, onToggle){
  const row = document.createElement('div');
  row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px;background:rgba(0,0,0,0.15);border:1px solid #3a3f47;border-radius:6px';
  const text = document.createElement('div');
  const title = document.createElement('div');
  title.textContent = label;
  const help = document.createElement('div');
  help.className = 'subtitle';
  help.textContent = description;
  text.append(title, help);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'ghost-btn';
  button.setAttribute('aria-label', label);
  button.addEventListener('click', onToggle);
  row.append(text, button);
  audioSettings.append(row);
  return button;
}

function renderAudioToggle(button, enabled){
  button.textContent = enabled ? 'Ligado' : 'Desligado';
  button.setAttribute('aria-pressed', String(enabled));
  button.classList.toggle('on', enabled);
}

const battleMusic = document.getElementById('battle-music');
const battleTracks = [
  ['Smoldering Resolve', './assets/audio/smoldering-resolve.m4a'],
  ['Rising Dawn', './assets/audio/rising-dawn.m4a'],
  ['Fragile Propulsion', './assets/audio/fragile-propulsion.m4a'],
  ['Shadow Strategy', './assets/audio/shadow-strategy.m4a']
];
const MUSIC_VOLUME_KEY = experimentalStorageKey('ferroLancaExperimentalMusicVolume');
let musicVolume = 0.3;
try{
  const saved = localStorage.getItem(MUSIC_VOLUME_KEY);
  if(saved!==null && Number.isFinite(Number(saved))) musicVolume = Math.max(0,Math.min(1,Number(saved)));
}catch(e){}
let battleMusicActive = false;
let battleTrack = 0;
let battleQueue = [];
let fadeInTrack = false;
let failedTracks = 0;
let manualFade = 0;
let musicManuallyPaused = false;
let repeatBattleTrack = false;
let battleHistory = [];
let battleHistoryIndex = -1;

function shuffleBattleQueue(exclude, includeAll){
  const queue = battleTracks.map((_,index)=>index).filter(index=>includeAll || index!==exclude);
  for(let i=queue.length-1;i>0;i--){
    const j = Math.floor(Math.random()*(i+1));
    [queue[i],queue[j]] = [queue[j],queue[i]];
  }
  if(queue[0]===exclude) queue.push(queue.shift());
  return queue;
}

function playBattleMusic(){
  if(battleMusicActive && musicEnabled && !musicManuallyPaused) battleMusic.play().catch(()=>{});
}

function loadBattleTrack(index){
  battleTrack = index;
  battleMusic.src = battleTracks[index][1];
  fadeInTrack = true;
  battleMusic.volume = 0;
  playBattleMusic();
  syncBattlePlayer();
}

function startBattleMusic(){
  if(battleMusicActive) return;
  battleMusicActive = true;
  failedTracks = 0;
  musicManuallyPaused = false;
  repeatBattleTrack = false;
  battleHistory = [0];
  battleHistoryIndex = 0;
  battleQueue = shuffleBattleQueue(0, false);
  loadBattleTrack(0);
}

function nextBattleTrack(){
  if(!battleMusicActive) return;
  cancelAnimationFrame(manualFade);
  manualFade = 0;
  if(battleHistoryIndex+1===battleHistory.length){
    if(!battleQueue.length) battleQueue = shuffleBattleQueue(battleTrack, true);
    battleHistory.push(battleQueue.shift());
  }
  loadBattleTrack(battleHistory[++battleHistoryIndex]);
}

function stopBattleMusic(){
  battleMusicActive = false;
  cancelAnimationFrame(manualFade);
  manualFade = 0;
  battleMusic.pause();
  battleMusic.currentTime = 0;
  syncBattlePlayer();
}

battleMusic.addEventListener('ended', ()=>{
  failedTracks = 0;
  if(battleMusicActive && repeatBattleTrack){
    battleMusic.currentTime = 0;
    playBattleMusic();
  } else nextBattleTrack();
});
battleMusic.addEventListener('error', ()=>{
  if(!battleMusicActive) return;
  if(++failedTracks >= battleTracks.length){
    stopBattleMusic();
    showAppToast('Trilha indisponível nesta partida.');
  } else nextBattleTrack();
});
battleMusic.addEventListener('playing', ()=>{
  if(!battleMusicActive || !fadeInTrack) return;
  fadeInTrack = false;
  showAppToast('♪ '+battleTracks[battleTrack][0], 2500);
});
battleMusic.addEventListener('timeupdate', ()=>{
  if(!battleMusicActive || manualFade) return;
  const remaining = Number.isFinite(battleMusic.duration) ? battleMusic.duration-battleMusic.currentTime : 1;
  battleMusic.volume = musicVolume*Math.max(0,Math.min(1,battleMusic.currentTime/0.65,remaining/0.8));
});

const volumeSlider = document.createElement('input');
volumeSlider.type = 'range';
volumeSlider.min = '0';
volumeSlider.max = '1';
volumeSlider.step = '0.01';
volumeSlider.value = String(musicVolume);
volumeSlider.setAttribute('aria-label','Volume da música de gameplay');
const volumeLabel = document.createElement('label');
volumeLabel.append('Volume da música de gameplay ', volumeSlider);
audioSettings.append(volumeLabel);
volumeSlider.addEventListener('input', ()=>{
  musicVolume = Number(volumeSlider.value);
  battleMusic.volume = musicVolume;
  try{ localStorage.setItem(MUSIC_VOLUME_KEY,String(musicVolume)); }catch(e){}
});
function fadeToBattleTrack(onComplete){
  if(!battleMusicActive || manualFade) return;
  if(battleMusic.paused){ onComplete(); return; }
  const start = performance.now();
  const volume = battleMusic.volume;
  const fade = now=>{
    const progress = Math.min(1,(now-start)/320);
    battleMusic.volume = volume*(1-progress);
    if(progress===1){ manualFade = 0; onComplete(); }
    else manualFade = requestAnimationFrame(fade);
  };
  manualFade = requestAnimationFrame(fade);
}
const nextTrackButton = addAudioSetting('Próxima faixa','Avança a trilha durante a partida.',()=>fadeToBattleTrack(nextBattleTrack));
nextTrackButton.textContent = 'Avançar';

const musicToggle = addAudioSetting('Música', 'Trilhas da abertura e das partidas.',  ()=>{
  musicEnabled = !musicEnabled;
  saveAudioPreference(MUSIC_PREFERENCE, musicEnabled);
  renderAudioToggle(musicToggle, musicEnabled);
  if(musicEnabled) playBattleMusic();
  else battleMusic.pause();
  syncBattlePlayer();
  document.dispatchEvent(new Event('ferro-lanca-music-change'));
});

const soundtrackPlayer = document.createElement('details');
soundtrackPlayer.style.cssText = 'margin-top:10px;border-top:1px solid #3a3f47;padding-top:8px';
soundtrackPlayer.open = !matchMedia('(max-width: 720px)').matches;
soundtrackPlayer.innerHTML = `<summary>Trilha sonora · <span data-track-name></span></summary>
  <div style="display:flex;gap:4px;flex-wrap:wrap;margin:6px 0">
    <button class="ghost-btn" data-previous aria-label="Faixa anterior">⏮</button>
    <button class="ghost-btn" data-play aria-label="Reproduzir música">▶</button>
    <button class="ghost-btn" data-next aria-label="Próxima faixa">⏭</button>
    <button class="ghost-btn" data-repeat aria-label="Repetir faixa" aria-pressed="false">↻</button>
  </div>
  <input type="range" min="0" max="0" step="0.1" value="0" aria-label="Posição da faixa" style="width:100%">
  <small data-track-time>0:00 / —</small>`;
document.getElementById('log').after(soundtrackPlayer);
const playerTrackName = soundtrackPlayer.querySelector('[data-track-name]');
const playerTime = soundtrackPlayer.querySelector('[data-track-time]');
const playerSeek = soundtrackPlayer.querySelector('input');
const playerPlay = soundtrackPlayer.querySelector('[data-play]');
const playerPrevious = soundtrackPlayer.querySelector('[data-previous]');
const playerNext = soundtrackPlayer.querySelector('[data-next]');
const playerRepeat = soundtrackPlayer.querySelector('[data-repeat]');

function syncBattlePlayer(){
  const seconds = time=>`${Math.floor(time/60)}:${String(Math.floor(time%60)).padStart(2,'0')}`;
  const duration = battleMusicActive && Number.isFinite(battleMusic.duration) ? battleMusic.duration : 0;
  const current = battleMusicActive ? battleMusic.currentTime : 0;
  const playing = battleMusicActive && !battleMusic.paused;
  playerTrackName.textContent = battleMusicActive ? battleTracks[battleTrack][0] : 'Sem faixa';
  playerPlay.disabled = !battleMusicActive || !musicEnabled;
  playerPlay.title = musicEnabled ? '' : 'Música desligada nas Configurações';
  playerPlay.textContent = playing ? 'Ⅱ' : '▶';
  playerPlay.setAttribute('aria-label',playing ? 'Pausar música' : 'Reproduzir música');
  playerPrevious.disabled = !battleMusicActive || battleHistoryIndex<1;
  playerNext.disabled = playerRepeat.disabled = !battleMusicActive;
  playerRepeat.setAttribute('aria-pressed',String(repeatBattleTrack));
  playerSeek.disabled = !duration;
  playerSeek.max = String(duration);
  playerSeek.value = String(current);
  playerTime.textContent = `${seconds(current)} / ${duration ? seconds(duration) : '—'}`;
}

playerPlay.onclick = ()=>{
  if(battleMusic.paused){ musicManuallyPaused = false; playBattleMusic(); }
  else { musicManuallyPaused = true; battleMusic.pause(); }
  syncBattlePlayer();
};
playerPrevious.onclick = ()=>fadeToBattleTrack(()=>{
  if(battleHistoryIndex>0) loadBattleTrack(battleHistory[--battleHistoryIndex]);
});
playerNext.onclick = ()=>fadeToBattleTrack(nextBattleTrack);
playerRepeat.onclick = ()=>{ repeatBattleTrack = !repeatBattleTrack; syncBattlePlayer(); };
playerSeek.oninput = ()=>{ if(!playerSeek.disabled) battleMusic.currentTime = Number(playerSeek.value); };
for(const event of ['timeupdate','loadedmetadata','playing','pause','emptied']){
  battleMusic.addEventListener(event,syncBattlePlayer);
}
syncBattlePlayer();

const effectsToggle = addAudioSetting('Efeitos sonoros', 'Golpes, habilidades e outros efeitos do jogo.', ()=>{
  setSoundEnabled(!soundEnabled);
});

const effectsSlider = volumeSlider.cloneNode();
effectsSlider.value = String(effectsVolume);
effectsSlider.setAttribute('aria-label','Volume dos efeitos sonoros');
const effectsLabel = document.createElement('label');
effectsLabel.append('Volume dos efeitos sonoros ',effectsSlider);
audioSettings.append(effectsLabel);
effectsSlider.addEventListener('input',()=>{
  effectsVolume = Number(effectsSlider.value);
  if(effectsOutput) effectsOutput.gain.value = soundEnabled ? effectsVolume : 0;
  try{ localStorage.setItem(EFFECTS_VOLUME_KEY,String(effectsVolume)); }catch(e){}
});

function renderSoundEnabled(){
  renderAudioToggle(effectsToggle, soundEnabled);
  soundShortcut.textContent = soundEnabled ? '🔊 Efeitos' : '🔇 Efeitos';
  soundShortcut.title = soundEnabled ? 'Efeitos sonoros ligados' : 'Efeitos sonoros desligados';
  soundShortcut.setAttribute('aria-label', 'Efeitos sonoros');
  soundShortcut.setAttribute('aria-pressed', String(soundEnabled));
  soundShortcut.classList.toggle('on', soundEnabled);
}

function setSoundEnabled(on){
  soundEnabled = on;
  saveAudioPreference(EFFECTS_PREFERENCE, on);
  if(effectsOutput) effectsOutput.gain.value = on ? effectsVolume : 0;
  if(on) getAudioCtx();
  renderSoundEnabled();
}

soundShortcut.addEventListener('click', ()=>setSoundEnabled(!soundEnabled));
renderAudioToggle(musicToggle, musicEnabled);
renderSoundEnabled();

function updateBestWaveDisplay(){ const el = document.getElementById('best-wave-label'); if(el) el.textContent = bestWaveEver; }
updateCoinBadge();

/* ============ SHOP ============ */
// Adiciona um Stack User recém-comprado direto no time ativo (sem precisar de "ajustar equipe" separado).
function addToActiveTeam(champId){
  if(mode==='pve'){
    if(!teamP1.includes(champId)){
      const hadTeammates = teamP1.length>0;
      teamP1.push(champId);
      if(hadTeammates) grantCatchUpJoin(champId);
    }
  } else if(mode==='pvp'){
    if(activePvpPlayer==='p2'){
      if(!teamP2.includes(champId)) teamP2.push(champId);
    } else {
      if(!teamP1.includes(champId)) teamP1.push(champId);
    }
  }
}
// Quando um Stack User entra num time que já tá em andamento, ele pula pra perto do nível
// do resto do grupo (em vez de sempre nascer no 1) e ganha XP turbinado até alcançar de vez.
function grantCatchUpJoin(champId){
  const prog = owned[champId];
  if(!prog) return;
  const veteranLevels = teamP1.filter(id=>id!==champId && owned[id]).map(id=>owned[id].level);
  if(veteranLevels.length===0) return;
  const minVeteranLevel = Math.min(...veteranLevels);
  let startLevel = Math.max(1, minVeteranLevel-1);
  if(hasBlessing('reforco_tardio')) startLevel += 8;
  if(startLevel > prog.level){
    prog.level = startLevel;
    prog.xp = 0;
    log(`${CHAMPION_CATALOG[champId].name} entra no time já no nível ${startLevel}, pra não ficar tão atrás do resto do grupo!`, 'hl');
  }
  if(minVeteranLevel - prog.level > 0) newcomerChamps.add(champId);
}

/* ============ BÊNÇÃOS ============ */
// A cada 2 chefes derrotados (chefe duplo conta como 1), o jogador escolhe 1 de 3 bênçãos —
// cada uma tem um lado bom e um lado ruim, sem exceção.
const SOVEREIGNTY = 'soberania_rachadura';
const RUPTURE_CURSE = 'rachadura_consumiu_voce';
const RUPTURE_CURSE_MULTIPLIERS = Object.freeze({hp:2.5,attack:2,attackSpeed:1.5});
const CORRUPTION_TICK = Symbol('absoluteCorruption');
const BLESSINGS = {
  [SOVEREIGNTY]:{name:'Soberania da Rachadura',icon:'✧',pro:'A corrupção já não é sua inimiga. Ela se curva diante de você.',con:'',hidden:true},
  furia_coletiva: {name:'Fúria Coletiva', icon:'⚔️', pro:'+15% de dano em todo o time', con:'-10% de vida máxima em todo o time'},
  passo_leve: {name:'Passo Leve', icon:'💨', pro:'+20% de velocidade de movimento e ataque em todo o time', con:'-15% de redução de dano em todo o time'},
  forja_barata: {name:'Bênção do Ferreiro', icon:'🔨', pro:'Itens combináveis custam 30% menos moedas pra montar', con:'+10% de dano recebido em todo o time'},
  vinculo_duplo: {name:'Vínculo Duplo', icon:'🔗', pro:'2 Stack Users aleatórios passam a poder equipar até 5 itens', con:'Esses 2 mesmos Stack Users ganham 25% menos XP'},
  reforco_tardio: {name:'Reforço Tardio', icon:'📯', pro:'Todo Stack User comprado a partir de agora entra 8 níveis mais alto', con:'Personagens custam 15% mais moedas na loja'},
  folego_extra: {name:'Fôlego Extra', icon:'❤️', pro:'+18% de vida máxima em todo o time', con:'-10% de velocidade de ataque em todo o time'},
};
let activeBlessings = []; // ids das bênçãos escolhidas nessa partida
function showActiveRuptureBlessing(){
  const blessing = BLESSINGS[SOVEREIGNTY];
  const dialog = document.createElement('dialog');
  dialog.className = 'rupture-outcome';
  dialog.innerHTML = `<h2>Bênção ativa</h2><div class="champ-card"><div class="champ-name">${blessing.icon} ${blessing.name}</div>
    <p>${blessing.pro}</p><p>Corrupção Absoluta · 5% do HP máximo por segundo; 2% em chefes.</p></div>
    <form method="dialog"><button class="ghost-btn">Fechar</button></form>`;
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  document.body.append(dialog);
  dialog.showModal();
}
document.getElementById('rupture-blessing')?.addEventListener('click',showActiveRuptureBlessing);
let bossDefeatCount = 0;
let bossCountedThisWave = false;
let pendingBlessingChoice = false;
let extraSlotChampIds = []; // preenchido pela bênção Vínculo Duplo

function getItemSlotCount(champId){
  return extraSlotChampIds.includes(champId) ? 5 : 3;
}
function hasBlessing(id){ return activeBlessings.includes(id); }
// Limitador de economia: quando o time já tá muito completo (estrelas máximas / itens cheios),
// o ganho de moeda cai — força escolher entre comprar item OU a expansão de time lá pela onda 40.
function computeCompletionPenalty(){
  if(teamP1.length===0) return 1;
  let maxedCount = 0, itemizedCount = 0, counted = 0;
  teamP1.forEach(id=>{
    const p = owned[id];
    if(!p) return;
    counted++;
    if(p.stars>=MAX_STARS) maxedCount++;
    const slots = getItemSlotCount(id);
    const filled = (p.itemIds||[]).filter(Boolean).length;
    if(filled>=slots) itemizedCount++;
  });
  if(counted===0) return 1;
  const completion = (maxedCount/counted + itemizedCount/counted) / 2;
  return 1 - completion*0.45; // até 45% de redução quando o time tá 100% maxado
}

function championFirstCost(id){
  let cost = SPECIAL_PASSIVE_CHAMPS.includes(id) ? Math.round(CHAMPION_CATALOG[id].cost*1.2) : CHAMPION_CATALOG[id].cost;
  if(hasBlessing('reforco_tardio')) cost = Math.round(cost*1.15);
  return cost;
}

function showBlessingChoice(onResolved){
  const pool = Object.keys(BLESSINGS).filter(id=>!BLESSINGS[id].hidden && !activeBlessings.includes(id));
  if(pool.length===0){
    const taxCost = 500;
    const paid = Math.min(taxCost, coins);
    coins -= paid;
    updateCoinBadge();
    const el = document.getElementById('blessing-cards');
    el.innerHTML = `<div class="champ-card" style="border-color:var(--ember);">
      <div class="champ-name" style="color:var(--ember);">🏛️ Notificação da Rachadura</div>
      <div class="champ-desc">Você não tem mais bênçãos novas pra receber — mas ainda precisa pagar imposto sobre as anteriores. Sem direito a recurso.</div>
      <div class="champ-stats" style="color:var(--ember);">Cobrado: ${paid} moedas${paid<taxCost?' (tudo que você tinha)':''}.</div>
      <button class="main-btn" style="margin-top:8px;width:100%;">Pagar e seguir em frente</button>
    </div>`;
    const okBtn = el.querySelector('button');
    okBtn.addEventListener('click', ()=>{
      document.getElementById('blessing-overlay').classList.remove('show');
      pendingBlessingChoice = false;
      if(onResolved) onResolved();
    });
    log(`🏛️ Imposto sobre bênçãos cobrado: ${paid} moedas.`, 'hl');
    document.getElementById('blessing-overlay').classList.add('show');
    return;
  }
  const shuffled = pool.sort(()=>Math.random()-0.5).slice(0,3);
  const el = document.getElementById('blessing-cards');
  const skipCost = 500;
  el.innerHTML = shuffled.map(id=>{
    const b = BLESSINGS[id];
    return `<div class="champ-card" style="cursor:pointer;" data-blessing="${id}">
      <div class="champ-name">${b.icon} ${b.name}</div>
      <div class="champ-stats" style="color:#7bbf6a;">✓ ${b.pro}</div>
      <div class="champ-stats" style="color:#c94d3d;">✗ ${b.con}</div>
    </div>`;
  }).join('') + `<div class="champ-card" style="cursor:pointer;border-color:var(--steel);" data-blessing-skip="1">
      <div class="champ-name" style="color:var(--steel);">🚫 Não quero bênção</div>
      <div class="champ-stats">Paga ${skipCost} moedas pra dispensar todas as três — sem pró, sem contra.</div>
    </div>`;
  el.querySelectorAll('[data-blessing]').forEach(card=>{
    card.addEventListener('click', ()=>{
      applyBlessing(card.dataset.blessing);
      document.getElementById('blessing-overlay').classList.remove('show');
      pendingBlessingChoice = false;
      if(onResolved) onResolved();
    });
  });
  const skipBtn = el.querySelector('[data-blessing-skip]');
  if(skipBtn){
    skipBtn.addEventListener('click', ()=>{
      if(coins < skipCost){
        skipBtn.querySelector('.champ-stats').textContent = `Moeda insuficiente (precisa de ${skipCost}).`;
        skipBtn.querySelector('.champ-stats').style.color = '#c94d3d';
        return;
      }
      coins -= skipCost;
      updateCoinBadge();
      log(`🚫 Bênção dispensada por ${skipCost} moedas.`, 'hl');
      document.getElementById('blessing-overlay').classList.remove('show');
      pendingBlessingChoice = false;
      if(onResolved) onResolved();
    });
  }
  document.getElementById('blessing-overlay').classList.add('show');
}

function applyBlessing(id){
  activeBlessings.push(id);
  const b = BLESSINGS[id];
  log(`✨ Bênção escolhida: ${b.name} — ${b.pro} / ${b.con}`, 'hl');
  if(id==='vinculo_duplo'){
    const pool = teamP1.slice();
    for(let i=0;i<2 && pool.length>0;i++){
      const idx = Math.floor(Math.random()*pool.length);
      extraSlotChampIds.push(pool.splice(idx,1)[0]);
    }
    log(`🔗 ${extraSlotChampIds.map(id=>CHAMPION_CATALOG[id].name).join(' e ')} agora podem equipar até 5 itens!`, 'hl');
  }
}

const MAX_OWNED_CHAMPS_BASE = 5;
const TEAM_EXPANSION_COSTS = [1500, 2200, 3000]; // custo de cada tier: 5→6, 6→7, 7→8
const TEAM_EXPANSION_UNLOCK_WAVE = 40;
let teamExpansionTier = 0; // 0 a 3 — cada tier soma +1 no limite de personagens
function getMaxOwnedChamps(){ return MAX_OWNED_CHAMPS_BASE + teamExpansionTier; }
const SPECIAL_PASSIVE_CHAMPS = ['ferrha','kael','terrus','gelida','raio','ima','shecry'];

function renderShop(){
  const notice = document.getElementById('shop-battle-purchase-note');
  if(notice) notice.hidden = !battleActive;
  const el = document.getElementById('shop-cards');
  el.innerHTML = '';
  if(mode==='pve' && wave>=TEAM_EXPANSION_UNLOCK_WAVE && teamExpansionTier<TEAM_EXPANSION_COSTS.length){
    const expCost = TEAM_EXPANSION_COSTS[teamExpansionTier];
    const nextCap = getMaxOwnedChamps()+1;
    const card = document.createElement('div');
    card.className = 'champ-card';
    card.style.cssText = 'border-color:var(--gold);background:linear-gradient(135deg,rgba(232,194,80,0.12),rgba(0,0,0,0.1));';
    card.innerHTML = `
      <div class="champ-name" style="color:var(--gold);">⭐ Expandir o Time</div>
      <div class="champ-desc">Libera espaço pra mais 1 Stack User no time — limite atual: ${getMaxOwnedChamps()}, vira ${nextCap}.</div>
      <div class="champ-stats" style="color:var(--gold);">${expCost} moedas</div>
      <button class="main-btn" style="margin-top:8px;width:100%;" ${coins<expCost?'disabled':''}>Comprar expansão</button>
    `;
    card.querySelector('button').addEventListener('click', ()=>{
      if(coins < expCost) return;
      coins -= expCost;
      teamExpansionTier++;
      sfxCoin();
      log(`Time expandido! Agora dá pra ter até ${getMaxOwnedChamps()} Stack Users.`, 'hl');
      unlockAchievement('team_expansion_first');
      if(teamExpansionTier>=TEAM_EXPANSION_COSTS.length) unlockAchievement('team_expansion_full');
      updateCoinBadge();
      renderShop();
    });
    el.appendChild(card);
  }
  const distinctOwned = Object.keys(owned).length;
  const atCap = distinctOwned >= getMaxOwnedChamps();
  const sortedChampEntries = Object.entries(CHAMPION_CATALOG).sort((a,b)=>a[1].cost-b[1].cost);
  sortedChampEntries.forEach(([id,def])=>{
    const isOwned = !!owned[id];
    const prog = owned[id];
    const copyCost = Math.round(def.cost*0.5);
    const firstCost = championFirstCost(id);
    const card = document.createElement('div');
    card.className = 'champ-card ' + (isOwned?'':'locked') + ' bg-'+def.element;
    let ownedBlock = '';
    if(isOwned){
      ownedBlock = `<div class="champ-stats" style="color:var(--gold);margin-top:4px;">${starIcons(prog.stars)} · Nv. ${prog.level} (${formatXp(prog.xp)}/${xpToNextLevel(prog.level)} xp)</div>`;
      if(prog.stars < MAX_STARS){
        ownedBlock += `<div class="champ-stats">Cópias pra evoluir: ${prog.copies}/2</div>`;
        ownedBlock += inMatch
          ? `<button class="main-btn buy-btn" data-buy="${id}" ${coins<copyCost?'disabled':''}>Comprar cópia — ${copyCost} 🪙</button>`
          : `<div class="champ-stats" style="color:var(--steel);">Só dá pra comprar durante uma partida</div>`;
      } else {
        ownedBlock += `<div class="champ-stats" style="color:var(--gold);">Estrela máxima</div>`;
      }
    } else if(atCap && inMatch){
      const options = Object.keys(owned).map(oid=>`<option value="${oid}">${CHAMPION_CATALOG[oid].name}</option>`).join('');
      ownedBlock = `
        <div class="champ-stats" style="color:var(--ember);">Time no limite de ${getMaxOwnedChamps()} — troque alguém por ${def.name}</div>
        <select class="swap-select" data-swaptarget="${id}" style="width:100%;margin:4px 0;padding:4px;background:#1a1c20;color:#eae4d8;border:1px solid #3a3f47;border-radius:4px;">${options}</select>
        <button class="main-btn buy-btn" data-swapbuy="${id}" ${coins<firstCost?'disabled':''}>Trocar — ${firstCost} 🪙</button>
      `;
    } else {
      ownedBlock = inMatch
        ? `<button class="main-btn buy-btn" data-buy="${id}" ${coins<firstCost?'disabled':''}>Comprar — ${firstCost} 🪙</button>`
        : `<div class="champ-stats" style="color:var(--steel);">Só dá pra comprar durante uma partida</div>`;
    }
    card.innerHTML = `
      <div class="champ-card-head">
        ${championPortraitHtml(id, def)}
        <div class="champ-card-head-copy">
          <div class="champ-name">${def.name}</div>
          <span class="champ-tag elem-${def.element}">${def.element.toUpperCase()}</span>
          <span class="champ-tag" style="background:#333;color:#ccc;">${def.role}</span>
        </div>
      </div>
      <div class="champ-desc">${def.desc}</div>
      <div class="champ-stats">HP ${def.hp} · ATK ${def.atk} · ALC ${def.range} · VEL ${def.speed}</div>
      ${ownedBlock}
    `;
    el.appendChild(card);
  });
  if(!inMatch) return;
  el.querySelectorAll('[data-swapbuy]').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const newId = btn.dataset.swapbuy;
      const firstCost = championFirstCost(newId);
      const select = el.querySelector(`[data-swaptarget="${newId}"]`);
      const oldId = select.value;
      if(coins < firstCost || !oldId) return;
      coins -= firstCost;
      delete owned[oldId];
      teamP1 = teamP1.filter(cid=>cid!==oldId);
      delete teamP1Positions[oldId];
      owned[newId] = {stars:1, copies:0, level:1, xp:0, itemIds:[]};
      addToActiveTeam(newId);
      log(`${CHAMPION_CATALOG[oldId].name} foi trocado por ${CHAMPION_CATALOG[newId].name}.`, 'sys');
      updateCoinBadge();
      renderShop();
    });
  });
  el.querySelectorAll('[data-buy]').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const id = btn.dataset.buy;
      const isNew = !owned[id];
      const cost = isNew ? championFirstCost(id) : Math.round(CHAMPION_CATALOG[id].cost*0.5);
      if(coins < cost) return;
      coins -= cost;
      sfxCoin();
      if(!owned[id]){
        owned[id] = {stars:1, copies:0, level:1, xp:0, itemIds:[]};
        if(Object.keys(owned).length>=5) unlockAchievement('full_roster');
      } else {
        const prog = owned[id];
        prog.copies++;
        if(prog.copies >= 2 && prog.stars < MAX_STARS){
          prog.stars++;
          prog.copies = 0;
          sfxLevelUp();
          log(`${CHAMPION_CATALOG[id].name} fundiu e virou ${starIcons(prog.stars)}!`, 'sys');
          if(prog.stars>=MAX_STARS) unlockAchievement('four_star');
        }
      }
      if(isNew) addToActiveTeam(id);
      updateCoinBadge();
      renderShop();
    });
  });
}

/* ============ ITEMS ============ */
// Classes recomendadas por item, pra filtrar na loja (separado do ITEM_CATALOG
// pra não precisar editar cada item existente — é só uma camada de "curadoria").
const ITEM_CLASS_TAGS = {
  luneta:['longa_distancia'], mira:['longa_distancia'], olho_falcao:['longa_distancia'], precisao_mortal:['longa_distancia'],
  manopla:['corpo_a_corpo'], punho_serra:['corpo_a_corpo'], presas_sangrentas:['corpo_a_corpo'], furia_crescente:['corpo_a_corpo'],
  furia_blindada:['corpo_a_corpo'], carniceiro:['corpo_a_corpo'], fio_mortal:['corpo_a_corpo'],
  botas_lutador:['corpo_a_corpo'], investida_feroz:['corpo_a_corpo'],
  placa:['tanque'], coracao_ferro:['tanque'], muralha_viva:['tanque'],
  nucleo_eterno:['tanque','suporte'], amplificador:['tanque','suporte'],
  botas:['longa_distancia','corpo_a_corpo'], amuleto:['corpo_a_corpo'],
  brasa:['tanque','corpo_a_corpo'], brasa_eterna:['tanque','corpo_a_corpo'],
  coracao_vital:['tanque','suporte'], manto_robusto:['tanque','suporte'], vigor_absoluto:['tanque','suporte'],
  // relíquias de chefe não entram em nenhum filtro de classe — só aparecem em "Todos"
};
let currentItemFilter = 'todos';

function renderItems(){
  const notice = document.getElementById('items-battle-purchase-note');
  if(notice) notice.hidden = !battleActive;
  const el = document.getElementById('item-cards');
  el.innerHTML = '';
  const sortedItemEntries = Object.entries(ITEM_CATALOG).filter(([id])=>{
    if(currentItemFilter==='todos') return true;
    return (ITEM_CLASS_TAGS[id]||[]).includes(currentItemFilter);
  }).sort((a,b)=>{
    const rank = (d)=> d.isRelic ? 2 : (d.recipe ? 1 : 0);
    const rankDiff = rank(a[1]) - rank(b[1]);
    if(rankDiff !== 0) return rankDiff;
    return (a[1].cost||0) - (b[1].cost||0);
  });
  sortedItemEntries.forEach(([id,def])=>{
    const owned_count = itemInventory[id]||0;
    const card = document.createElement('div');
    card.className = 'champ-card';
    let actionBlock;
    if(def.isRelic){
      actionBlock = `<div class="champ-stats" style="color:var(--gold);">✨ Só dropa de chefe — não dá pra comprar</div>`;
    } else if(def.recipe){
      const compNames = def.recipe.map(cid=>ITEM_CATALOG[cid].name).join(' + ');
      const canCombine = def.recipe.every(cid => (itemInventory[cid]||0) > 0);
      actionBlock = `<div class="champ-stats" style="color:var(--gold);">Receita: ${compNames}</div>` + (inMatch
        ? `<button class="main-btn buy-btn" data-combine="${id}" ${canCombine?'':'disabled'}>Combinar</button>`
        : `<div class="champ-stats" style="color:var(--steel);">Só dá pra combinar durante uma partida</div>`);
    } else {
      const itemCost = hasBlessing('forja_barata') ? Math.round(def.cost*0.7) : def.cost;
      actionBlock = inMatch
        ? `<button class="main-btn buy-btn" data-buyitem="${id}" ${coins<itemCost?'disabled':''}>Comprar — ${itemCost} 🪙</button>`
        : `<div class="champ-stats" style="color:var(--steel);">Só dá pra comprar durante uma partida</div>`;
    }
    card.innerHTML = `
      <div style="display:flex;align-items:center;gap:8px;">
        <div style="color:var(--molten);flex-shrink:0;">${itemIconSVG(id,28)}</div>
        <div class="champ-name" style="margin:0;">${def.name}</div>
      </div>
      <span class="champ-tag" style="background:#333;color:#ccc;">${def.kind.toUpperCase()}</span>
      <div class="champ-desc">${def.desc}</div>
      <div class="champ-stats">Em estoque: ${owned_count}</div>
      ${actionBlock}
    `;
    el.appendChild(card);
  });
  if(!inMatch) return;
  el.querySelectorAll('[data-buyitem]').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const id = btn.dataset.buyitem;
      const cost = hasBlessing('forja_barata') ? Math.round(ITEM_CATALOG[id].cost*0.7) : ITEM_CATALOG[id].cost;
      if(coins >= cost){
        coins -= cost;
        sfxCoin();
        itemInventory[id] = (itemInventory[id]||0) + 1;
        updateCoinBadge();
        renderItems();
      }
    });
  });
  el.querySelectorAll('[data-combine]').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const id = btn.dataset.combine;
      const def = ITEM_CATALOG[id];
      const canCombine = def.recipe.every(cid => (itemInventory[cid]||0) > 0);
      if(canCombine){
        def.recipe.forEach(cid=>{ itemInventory[cid] -= 1; });
        itemInventory[id] = (itemInventory[id]||0) + 1;
        renderItems();
      }
    });
  });
}

/* ============ RECOMMENDED ITEMS ============ */
const RECOMMENDED_ITEMS = {
  ferrha: {items:['placa','muralha_viva','nucleo_eterno'], note:'Ela já nasce tanque — reforce a defesa e amplifique a barreira/puxada com item de passiva.'},
  voss: {items:['luneta','olho_falcao'], note:'Alcance e dano pra ela atirar de mais longe com segurança.'},
  nyx: {items:['furia_crescente','botas_lutador'], note:'Crítico e velocidade de ataque — ela já esquiva bastante sozinha, então é ir no ataque rápido.'},
  kael: {items:['amplificador','nucleo_eterno','presas_sangrentas'], note:'Amplifique o frenesi: mais duração, mais vampirismo, mais dano — as Presas Sangrentas dão ainda mais sustentação corpo a corpo.'},
  terrus: {items:['placa','nucleo_eterno','coracao_vital'], note:'Quanto mais vida e defesa, mais forte fica a Pele de Pedra.'},
  pyra: {items:['luneta','mira'], note:'Longa distância pra explodir os inimigos de longe com mais segurança.'},
  glacia: {items:['botas','amplificador'], note:'Cura mais rápido e mais forte pros aliados.'},
  zeph: {items:['mira','olho_falcao'], note:'Velocidade de ataque pra disparar a chuva de flechas com mais frequência.'},
  ima: {items:['amplificador','placa'], note:'Fortalece a aura de defesa pros aliados de metal e aguenta mais no corpo a corpo — ela é 100% corpo a corpo agora.'},
  frosk: {items:['punho_serra','coracao_vital'], note:'Perfuração de armadura pra furar tanque inimigo, e mais vida pra aguentar o combate corpo a corpo.'},
  gelida: {items:['amplificador','nucleo_eterno'], note:'Aumenta a duração do espectro e a cura ao renascer.'},
  raio: {items:['botas_lutador','carniceiro'], note:'Velocidade de ataque pra ativar o combo mais rápido, e o Carniceiro dá perfuração + vampirismo pra sustentar a briga.'},
  shecry: {items:['coracao_vital','manto_robusto','muralha_viva'], note:'Mais vida bruta vira mais defesa (a passiva dela escala com a vida atual) e escudo maior na ultimate.'},
  nerith: {items:['coracao_vital','manto_robusto'], note:'Ela mesma é frágil e não briga direto — o importante é sobreviver enquanto os tentáculos fazem o trabalho.'},
  voltra: {items:['mira','olho_falcao'], note:'A onda de choque dela escala com velocidade de ataque — quanto mais rápida, mais forte a explosão.'},
  jedegar: {items:['coracao_vital','manto_robusto','placa'], note:'Ela vive de sobreviver — vida e defesa extra deixam os pilares e a passiva de morte mais fáceis de aproveitar.'},
  shava: {items:['presas_sangrentas','botas_lutador'], note:'Vampirismo pra sustentar o combo de golpes, e velocidade pra chegar nos 3/6 golpes mais rápido.'},
};

function renderRecommended(){
  const el = document.getElementById('recommended-cards');
  el.innerHTML = '';
  Object.entries(RECOMMENDED_ITEMS).forEach(([champId,rec])=>{
    const def = CHAMPION_CATALOG[champId];
    const card = document.createElement('div');
    card.className = 'champ-card bg-'+def.element;
    const iconsRow = rec.items.map(itemId=>{
      const itemDef = ITEM_CATALOG[itemId];
      return `<div style="display:flex;flex-direction:column;align-items:center;gap:2px;width:64px;">
        <div style="color:var(--molten);">${itemIconSVG(itemId,30)}</div>
        <div style="font-size:10px;text-align:center;color:var(--steel);line-height:1.2;">${itemDef.name}</div>
      </div>`;
    }).join('');
    card.innerHTML = `
      <div class="champ-card-head">
        ${championPortraitHtml(id, def)}
        <div class="champ-card-head-copy">
          <div class="champ-name">${def.name}</div>
          <span class="champ-tag elem-${def.element}">${def.element.toUpperCase()}</span>
        </div>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin:8px 0;">${iconsRow}</div>
      <div class="champ-desc">${rec.note}</div>
    `;
    el.appendChild(card);
  });
}

/* ============ ROSTER VIEW ============ */
const COMBAT_STANCES = {
  standard: ['◈ Padrão','Mantém as prioridades e a movimentação originais.'],
  aggressive: ['⚔ Agressiva','Prioriza inimigos com menos HP absoluto entre os que estão ao alcance.'],
  defensive: ['⛨ Defensiva','Ataca ao alcance e espera até duas ações antes de sair da posição.'],
  guard: ['◆ Proteção','Prioriza ameaças próximas de aliados feridos.'],
  hunt: ['◎ Caçada','Prioriza inimigos com menor percentual de HP entre os candidatos alcançáveis.']
};

function combatStance(value){
  return Object.hasOwn(COMBAT_STANCES,value) ? value : 'standard';
}

function appendStancePicker(card, champId, progress){
  if(mode!=='pve') return;
  const label = document.createElement('label');
  label.className = 'champ-stats';
  label.textContent = 'Postura de '+CHAMPION_CATALOG[champId].name+' ';
  const select = document.createElement('select');
  const description = document.createElement('div');
  description.id = 'stance-description-'+champId;
  select.setAttribute('aria-describedby',description.id);
  for(const [id,[name]] of Object.entries(COMBAT_STANCES)) select.add(new Option(name,id));
  select.value = combatStance(progress.stance);
  select.disabled = battleActive;
  description.textContent = COMBAT_STANCES[select.value][1];
  select.addEventListener('click',event=>event.stopPropagation());
  select.addEventListener('change',()=>{
    if(battleActive){ select.value = combatStance(progress.stance); return; }
    progress.stance = combatStance(select.value);
    description.textContent = COMBAT_STANCES[progress.stance][1];
    saveGameSnapshot();
  });
  label.addEventListener('click',event=>event.stopPropagation());
  label.append(select,description);
  card.append(label);
}

function renderRoster(){
  const el = document.getElementById('roster-cards');
  el.innerHTML = '';
  Object.entries(owned).forEach(([id,prog])=>{
    const def = CHAMPION_CATALOG[id];
    const card = document.createElement('div');
    card.className = 'champ-card bg-'+def.element;
    if(!prog.itemIds) prog.itemIds = [];
    const slotCount = getItemSlotCount(id);
    while(prog.itemIds.length<slotCount) prog.itemIds.push(null);

    let slotsHtml = '<div style="display:flex;gap:6px;margin-top:6px;">';
    for(let slot=0; slot<slotCount; slot++){
      const current = prog.itemIds[slot];
      const icon = current ? itemIconSVG(current, 20) : '';
      const title = current ? ITEM_CATALOG[current].name : (mobileEquipMode ? 'Slot vazio — toque após selecionar o item' : 'Slot vazio — arraste um item aqui');
      slotsHtml += `<div class="equip-slot${current?' filled':''}" data-equip-slot="${id}" data-slot-index="${slot}" title="${title}">${icon}</div>`;
    }
    slotsHtml += '</div>';

    const equippedNames = prog.itemIds.filter(Boolean).map(iid=>ITEM_CATALOG[iid].name);
    const relicIcon = prog.relicId ? itemIconSVG(prog.relicId, 18) : '▢';
    const relicSlotHtml = `
      <div class="equip-slot${prog.relicId?' filled':''}" data-equip-relic="${id}" title="${prog.relicId?ITEM_CATALOG[prog.relicId].name:'Slot de relíquia — funciona mesmo com os 3 itens normais cheios'}">${relicIcon}</div>
    `;
    card.innerHTML = `
      <div class="champ-card-head champ-card-head-roster">
        ${championPortraitHtml(id, def)}
        <div class="champ-card-head-copy">
          <div class="champ-name" style="margin:0;">${def.name}</div>
          <span class="champ-tag elem-${def.element}">${def.element.toUpperCase()}</span>
          <span class="champ-tag" style="background:#333;color:#ccc;">${def.role}</span>
        </div>
        <div class="champ-card-head-relic">${relicSlotHtml}</div>
      </div>
      <div class="champ-desc">${def.desc}</div>
      <div class="champ-stats" style="color:var(--gold);">${starIcons(prog.stars)} · Nível ${prog.level} · XP ${formatXp(prog.xp)}/${xpToNextLevel(prog.level)}</div>
      <div class="champ-stats">HP ${computeUnitStats(def,prog).hp} · ATK ${computeUnitStats(def,prog).atk}</div>
      <div class="champ-stats" style="margin-top:6px;">Itens (até 3): <strong style="color:var(--gold);">${equippedNames.length?equippedNames.join(', '):'Nenhum'}</strong>${prog.relicId?` · Relíquia: <strong style="color:var(--gold);">${ITEM_CATALOG[prog.relicId].name}</strong>`:''}</div>
      ${slotsHtml}
    `;
    appendStancePicker(card,id,prog);
    card.addEventListener('click', e=>equipSelectedOnCard(e, card));
    el.appendChild(card);
  });
  el.querySelectorAll('[data-equip-slot]').forEach(slotEl=>{
    slotEl.addEventListener('click', ()=>{
      if(tryEquipSelectedItem(slotEl)) return;
      const champId = slotEl.dataset.equipSlot;
      const slot = parseInt(slotEl.dataset.slotIndex,10);
      const prog = owned[champId];
      const oldItemId = prog.itemIds[slot];
      if(!oldItemId) return; // slot vazio — clique não faz nada, é só pra arrastar
      itemInventory[oldItemId] = (itemInventory[oldItemId]||0) + 1;
      prog.itemIds[slot] = null;
      renderRoster();
    });
  });
  el.querySelectorAll('[data-equip-relic]').forEach(slotEl=>{
    slotEl.addEventListener('click', ()=>{
      if(tryEquipSelectedItem(slotEl)) return;
      const champId = slotEl.dataset.equipRelic;
      const prog = owned[champId];
      if(!prog.relicId) return;
      itemInventory[prog.relicId] = (itemInventory[prog.relicId]||0) + 1;
      prog.relicId = null;
      renderRoster();
    });
  });
  renderInventoryPanel();
}

function equipItemFromDrag(itemId, champId, targetSlotEl){
  const prog = owned[champId];
  if(!prog) return false;
  const isRelic = !!ITEM_CATALOG[itemId].isRelic;
  if(targetSlotEl.dataset.equipRelic){
    if(!isRelic) return false; // só relíquia entra no slot de relíquia
    if((itemInventory[itemId]||0)<=0) return false;
    if(prog.relicId) itemInventory[prog.relicId] = (itemInventory[prog.relicId]||0) + 1;
    itemInventory[itemId] -= 1;
    prog.relicId = itemId;
    return true;
  }
  if(targetSlotEl.dataset.equipSlot){
    if(isRelic) return false; // relíquia não entra em slot normal
    if((itemInventory[itemId]||0)<=0) return false;
    const slot = parseInt(targetSlotEl.dataset.slotIndex,10);
    const oldItemId = prog.itemIds[slot];
    if(oldItemId) itemInventory[oldItemId] = (itemInventory[oldItemId]||0) + 1;
    itemInventory[itemId] -= 1;
    prog.itemIds[slot] = itemId;
    const requirement = ITEM_CATALOG[itemId].effect?.appliesTo;
    const ranged = CHAMPION_CATALOG[champId].range >= 2;
    if((requirement==='melee' && ranged) || (requirement==='ranged' && !ranged)){
      showAppToast('Equipado. Alguns efeitos deste item exigem outro alcance de ataque.');
    }
    return true;
  }
  return false;
}

// gera o HTML dos slots de equipamento (itens + relíquia) de um personagem —
// usado tanto em "Meu Time" quanto na tela de posicionamento, pro visual bater.
function buildEquipSlotsHtml(champId){
  const prog = owned[champId];
  const slotCount = getItemSlotCount(champId);
  while(prog.itemIds.length<slotCount) prog.itemIds.push(null);
  let html = '<div style="display:flex;gap:5px;margin-top:6px;flex-wrap:wrap;align-items:center;">';
  for(let slot=0; slot<slotCount; slot++){
    const current = prog.itemIds[slot];
    const icon = current ? itemIconSVG(current, 18) : '';
    const title = current ? ITEM_CATALOG[current].name : (mobileEquipMode ? 'Slot vazio — toque após selecionar o item' : 'Slot vazio — arraste um item aqui');
    html += `<div class="equip-slot${current?' filled':''}" data-equip-slot="${champId}" data-slot-index="${slot}" title="${title}">${icon}</div>`;
  }
  const relicIcon = prog.relicId ? itemIconSVG(prog.relicId, 16) : '▢';
  html += `<div class="equip-slot${prog.relicId?' filled':''}" data-equip-relic="${champId}" title="${prog.relicId?ITEM_CATALOG[prog.relicId].name:'Slot de relíquia'}">${relicIcon}</div>`;
  html += '</div>';
  return html;
}

function renderInventoryPanel(gridId){
  gridId = gridId || 'inventory-grid';
  const grid = document.getElementById(gridId);
  if(!grid) return;
  grid.dataset.renderTarget = gridId==='position-inventory-grid' ? 'position' : 'roster';
  if(selectedInventoryItem?.tileEl.parentElement===grid) selectedInventoryItem = null;
  grid.innerHTML = '';
  if(gridId==='position-inventory-grid'){
    document.querySelector('#screen-position .subtitle').textContent = mobileEquipMode
      ? 'Para equipar, toque no item e depois em um slot compatível. Toque novamente no item para cancelar. Para posicionar, toque no Stack User e depois no hexágono.'
      : 'Arraste um item até um slot para equipar. Para posicionar, selecione o Stack User e depois o hexágono.';
  }
  if(gridId==='inventory-grid'){
    const instructions = grid.parentElement.querySelector('.subtitle');
    if(instructions) instructions.textContent = mobileEquipMode
      ? 'Toque no item e depois no personagem ou slot. Toque novamente no item para cancelar.'
      : 'Arraste um item até um slot. Clique num slot equipado para retirar o item.';
  }
  const entries = Object.entries(itemInventory).filter(([iid,count])=>count>0 && ITEM_CATALOG[iid]);
  if(entries.length===0){
    grid.innerHTML = '<div class="inv-empty-msg">Nenhum item livre no momento — compre na Loja.</div>';
    return;
  }
  entries.forEach(([iid,count])=>{
    const tile = document.createElement('div');
    tile.className = 'inv-tile';
    tile.dataset.itemId = iid;
    tile.title = ITEM_CATALOG[iid].name + (mobileEquipMode ? ' — toque para selecionar ou cancelar' : ' — clique pra vender, ou arraste pra equipar');
    tile.innerHTML = itemIconSVG(iid, 24) + `<span class="inv-count">${count}</span>`;
    tile.addEventListener('pointerdown', (e)=> onInvTilePointerDown(e, iid, grid.dataset.renderTarget));
    grid.appendChild(tile);
  });
}

/* ============ ARRASTAR ITEM (ponteiro — funciona no mouse e no toque) ============ */
/* Distingue clique (abre venda) de arraste (equipar ou soltar na lixeira pra vender)
   por um limiar de movimento — só vira "arraste de verdade" depois de mexer uns pixels. */
let dragState = null;
const DRAG_RENDER_TARGETS = { roster: renderRoster, position: renderPositionScreen };
const RELIC_SELL_XP = 30; // XP total dado ao vender uma relíquia de chefe, dividido entre quem for escolhido

let mobileEquipMode = false;
let selectedInventoryItem = null; // { itemId, renderTargetKey } — usado só no modo celular
setMobileEquipMode(readMobileEquipPreference()==='1', false);
function onInvTileClickSelect(itemId, tileEl, renderTargetKey){
  if(selectedInventoryItem && selectedInventoryItem.itemId===itemId && selectedInventoryItem.tileEl===tileEl){
    // Um segundo toque cancela a seleção.
    selectedInventoryItem = null;
    document.querySelectorAll('.inv-tile.selected-for-equip').forEach(t=>t.classList.remove('selected-for-equip'));
    return;
  }
  document.querySelectorAll('.inv-tile.selected-for-equip').forEach(t=>t.classList.remove('selected-for-equip'));
  tileEl.classList.add('selected-for-equip');
  selectedInventoryItem = { itemId, renderTargetKey, tileEl };
}
function tryEquipSelectedItem(slotEl){
  if(!selectedInventoryItem) return false;
  const champId = slotEl.dataset.equipSlot || slotEl.dataset.equipRelic;
  const equipped = equipItemFromDrag(selectedInventoryItem.itemId, champId, slotEl);
  if(equipped){
    const renderFn = DRAG_RENDER_TARGETS[selectedInventoryItem.renderTargetKey] || renderRoster;
    selectedInventoryItem = null;
    renderFn();
  }
  else showAppToast('Selecione um slot compatível com o equipamento.');
  return true;
}
function equipSelectedOnCard(event, card){
  if(!selectedInventoryItem || event.target.closest('.equip-slot')) return false;
  const selector = ITEM_CATALOG[selectedInventoryItem.itemId].isRelic ? '[data-equip-relic]' : '[data-equip-slot]:not(.filled)';
  const slot = card.querySelector(selector);
  if(slot) return tryEquipSelectedItem(slot);
  showAppToast('Selecione um slot compatível para substituir o equipamento.');
  return true;
}
function onInvTilePointerDown(e, itemId, renderTargetKey){
  e.preventDefault();
  const tileEl = e.target.closest('.inv-tile');
  if(mobileEquipMode){
    onInvTileClickSelect(itemId, tileEl, renderTargetKey);
    return;
  }
  const startX = e.clientX, startY = e.clientY;
  let started = false;
  function moveCheck(ev){
    if(started) return;
    if(Math.abs(ev.clientX-startX)>6 || Math.abs(ev.clientY-startY)>6){
      started = true;
      window.removeEventListener('pointermove', moveCheck);
      window.removeEventListener('pointerup', upCheck);
      beginItemDrag(ev, itemId, tileEl, renderTargetKey);
    }
  }
  function upCheck(){
    window.removeEventListener('pointermove', moveCheck);
    window.removeEventListener('pointerup', upCheck);
    if(!started) openSellFlow(itemId); // foi só um toque/clique — abre a opção de vender
  }
  window.addEventListener('pointermove', moveCheck);
  window.addEventListener('pointerup', upCheck, { once:true });
}
function beginItemDrag(e, itemId, tileEl, renderTargetKey){
  const ghost = document.getElementById('drag-ghost');
  ghost.innerHTML = itemIconSVG(itemId, 26);
  ghost.style.display = 'flex';
  ghost.style.left = e.clientX+'px';
  ghost.style.top = e.clientY+'px';
  dragState = { itemId, hoverEl: null, renderTargetKey: renderTargetKey || 'roster' };
  tileEl.classList.add('dragging');
  document.getElementById('item-trash-zone').style.display = 'flex';
  window.addEventListener('pointermove', onItemDragMove);
  window.addEventListener('pointerup', onItemDragEnd, { once:true });
}
function onItemDragMove(e){
  if(!dragState) return;
  const ghost = document.getElementById('drag-ghost');
  ghost.style.left = e.clientX+'px';
  ghost.style.top = e.clientY+'px';
  const under = document.elementFromPoint(e.clientX, e.clientY);
  const trashEl = under ? under.closest('#item-trash-zone') : null;
  const slotEl = !trashEl && under ? under.closest('.equip-slot') : null;
  const hoverEl = trashEl || slotEl;
  if(dragState.hoverEl && dragState.hoverEl !== hoverEl){
    dragState.hoverEl.classList.remove('drop-hover');
    document.getElementById('item-trash-zone').classList.remove('trash-hover');
  }
  if(trashEl){ trashEl.classList.add('trash-hover'); }
  else if(slotEl){ slotEl.classList.add('drop-hover'); }
  dragState.hoverEl = hoverEl;
}
function onItemDragEnd(e){
  window.removeEventListener('pointermove', onItemDragMove);
  if(!dragState){
    document.getElementById('drag-ghost').style.display = 'none';
    document.getElementById('item-trash-zone').style.display = 'none';
    return;
  }
  // checa o que está embaixo do ponteiro ANTES de esconder a lixeira/fantasma,
  // senão o hit-test não encontra mais nada ali (era a causa do item "voltar sozinho")
  const under = document.elementFromPoint(e.clientX, e.clientY);
  const trashEl = under ? under.closest('#item-trash-zone') : null;
  const slotEl = (!trashEl && under) ? under.closest('.equip-slot') : null;

  document.getElementById('drag-ghost').style.display = 'none';
  document.getElementById('item-trash-zone').style.display = 'none';
  document.getElementById('item-trash-zone').classList.remove('trash-hover');
  document.querySelectorAll('.inv-tile.dragging').forEach(t=>t.classList.remove('dragging'));

  if(trashEl){
    openSellFlow(dragState.itemId);
    dragState = null;
    return;
  }
  if(slotEl){
    slotEl.classList.remove('drop-hover');
    const champId = slotEl.dataset.equipSlot || slotEl.dataset.equipRelic;
    const equipped = equipItemFromDrag(dragState.itemId, champId, slotEl);
    if(equipped){
      const renderFn = DRAG_RENDER_TARGETS[dragState.renderTargetKey] || renderRoster;
      renderFn();
    }
  }
  dragState = null;
}

/* ============ VENDER ITEM ============ */
function refreshAllInventoryPanels(){
  if(document.getElementById('inventory-grid')) renderInventoryPanel('inventory-grid');
  if(document.getElementById('position-inventory-grid')) renderInventoryPanel('position-inventory-grid');
}
function openSellFlow(itemId){
  if((itemInventory[itemId]||0)<=0) return;
  const idef = ITEM_CATALOG[itemId];
  if(idef.isRelic) openRelicSellPicker(itemId);
  else openNormalSellConfirm(itemId);
}
function openNormalSellConfirm(itemId){
  const idef = ITEM_CATALOG[itemId];
  const sellValue = Math.round((idef.cost||0) * 0.2);
  document.getElementById('sell-confirm-icon').innerHTML = itemIconSVG(itemId, 44);
  document.getElementById('sell-confirm-name').textContent = idef.name;
  document.getElementById('sell-confirm-detail').textContent = `Vender por ${sellValue} 🪙 (20% do valor original)`;
  const overlay = document.getElementById('sell-confirm-overlay');
  overlay.classList.add('show');
  const okBtn = document.getElementById('sell-confirm-ok');
  okBtn.onclick = ()=>{
    itemInventory[itemId] -= 1;
    coins += sellValue;
    updateCoinBadge();
    refreshAllInventoryPanels();
    overlay.classList.remove('show');
  };
  document.getElementById('sell-confirm-cancel').onclick = ()=> overlay.classList.remove('show');
}
function openRelicSellPicker(itemId){
  const idef = ITEM_CATALOG[itemId];
  document.getElementById('sell-relic-name').textContent = `Vender ${idef.name}`;
  const listEl = document.getElementById('sell-relic-champs');
  listEl.innerHTML = '';
  const okBtn = document.getElementById('sell-relic-ok');
  const previewEl = document.getElementById('sell-relic-preview');
  function updatePreview(){
    const checked = Array.from(listEl.querySelectorAll('input:checked'));
    okBtn.disabled = checked.length===0;
    previewEl.textContent = checked.length ? `${(RELIC_SELL_XP/checked.length).toFixed(1)} XP pra cada um (${checked.length} escolhido${checked.length>1?'s':''})` : 'Escolha pelo menos um Stack User.';
  }
  Object.keys(owned).forEach(cid=>{
    const def = CHAMPION_CATALOG[cid];
    const row = document.createElement('label');
    row.className = 'sell-relic-champ-row';
    row.innerHTML = `<input type="checkbox" value="${cid}"> ${def.name} <span style="color:var(--steel);margin-left:auto;">Nv.${owned[cid].level}</span>`;
    row.querySelector('input').addEventListener('change', updatePreview);
    listEl.appendChild(row);
  });
  updatePreview();
  const overlay = document.getElementById('sell-relic-overlay');
  overlay.classList.add('show');
  okBtn.onclick = ()=>{
    const checked = Array.from(listEl.querySelectorAll('input:checked')).map(i=>i.value);
    if(checked.length===0) return;
    itemInventory[itemId] -= 1;
    const xpEach = RELIC_SELL_XP/checked.length;
    checked.forEach(cid=> awardXp(cid, xpEach));
    refreshAllInventoryPanels();
    if(document.getElementById('screen-roster').classList.contains('active')) renderRoster();
    if(document.getElementById('screen-position').classList.contains('active')) renderPositionScreen();
    overlay.classList.remove('show');
  };
  document.getElementById('sell-relic-cancel').onclick = ()=> overlay.classList.remove('show');
}
function scaledStat(base, level){ return Math.round(base * (1 + 0.08*(level-1))); }
// Vida escala separado do ataque, e mais forte — os inimigos aceleram (quase quadrático) depois
// da onda 10, então a vida dos Stack Users também precisa acelerar, senão eles ficam pra trás.
function scaledHp(base, level){
  const n = level-1;
  return Math.round(base * (1 + 0.12*n + 0.006*n*n));
}

function starMultiplier(role, stars){
  const profile = ROLE_STAR_PROFILE[role] || {hp:0.15, atk:0.15, speed:0.05, defFlat:0.02};
  const n = Math.max(0, (stars||1) - 1);
  return {
    hpMult: 1 + profile.hp*n,
    atkMult: 1 + profile.atk*n,
    speedMult: 1 + profile.speed*n,
    defAdd: profile.defFlat*n
  };
}

function effectiveItemIds(prog){
  return [...(prog.itemIds||[]), prog.relicId].filter(Boolean);
}
function computeUnitStats(def, prog){
  let hp = scaledHp(def.hp, prog.level);
  let atk = scaledStat(def.atk, prog.level);
  let range = def.range;
  let speed = def.speed;
  let dmgReduction = 0;

  const starM = starMultiplier(def.role, prog.stars||1);
  hp = Math.round(hp*starM.hpMult);
  atk = Math.round(atk*starM.atkMult);
  speed = Math.round(speed*starM.speedMult*100)/100;
  dmgReduction += starM.defAdd;

  effectiveItemIds(prog).forEach(iid=>{
    const item = iid ? ITEM_CATALOG[iid] : null;
    if(!item) return;
    const isRanged = def.range > 1;
    const applies = item.effect.appliesTo==='all' || (item.effect.appliesTo==='ranged' && isRanged) || (item.effect.appliesTo==='melee' && !isRanged);
    if(applies){
      if(item.effect.hpFlat) hp += item.effect.hpFlat;
      if(item.effect.hpPct) hp = Math.round(hp*(1+item.effect.hpPct));
      if(item.effect.atkFlat) atk += item.effect.atkFlat;
      if(item.effect.atkPct) atk = Math.round(atk * (1+item.effect.atkPct));
      if(item.effect.range) range += item.effect.range;
      if(item.effect.dmgReductionPct) dmgReduction += item.effect.dmgReductionPct;
      if(item.effect.speedPct) speed = Math.round(speed*(1+item.effect.speedPct)*100)/100;
    }
  });
  dmgReduction = Math.min(dmgReduction, 0.6);

  if(hasBlessing('furia_coletiva')){ atk = Math.round(atk*1.15); hp = Math.round(hp*0.90); }
  if(hasBlessing('passo_leve')){ speed = Math.round(speed*1.20*100)/100; dmgReduction = Math.max(0, dmgReduction-0.15); }
  if(hasBlessing('folego_extra')){ hp = Math.round(hp*1.18); speed = Math.round(speed*0.90*100)/100; }
  if(hasBlessing('forja_barata')) dmgReduction = Math.max(0, dmgReduction-0.10);

  if(currentWeather==='chuva' && def.element==='agua') atk = Math.round(atk*1.10);
  if(currentWeather==='tempestade_areia' && range>1) range = Math.max(1, range-1);
  if(currentWeather==='nevasca' && def.element!=='vento') speed = Math.round(speed*0.85*100)/100;

  return {hp, atk, range, speed, dmgReduction};
}

function xpToNextLevel(level){
  if(level===1) return 3;
  if(level===2) return 7;
  return 7 + 5*(level-2);
}
function awardXp(champId, amount){
  if(!owned[champId]) return;
  if(extraSlotChampIds.includes(champId)) amount = amount*0.75; // contra do Vínculo Duplo
  const prog = owned[champId];
  prog.xp += amount;
  roundXpGain[champId] = (roundXpGain[champId]||0) + amount;
  let needed = xpToNextLevel(prog.level);
  let leveledUp = false;
  while(prog.xp >= needed){
    prog.xp -= needed;
    prog.level++;
    leveledUp = true;
    if(!roundLevelUps.includes(champId)) roundLevelUps.push(champId);
    log(`${CHAMPION_CATALOG[champId].name} subiu para o nível ${prog.level}!`, 'sys');
    needed = xpToNextLevel(prog.level);
  }
  if(leveledUp) trySoloLine(champId, 'levelup');
}
function formatXp(n){ return Number.isInteger(n) ? n : n.toFixed(1); }
function catchUpMultiplier(champId){
  if(!newcomerChamps.has(champId)) return 1;
  const veteranLevels = teamP1.filter(id=>id!==champId && owned[id]).map(id=>owned[id].level);
  if(veteranLevels.length===0) return 1;
  const lvl = owned[champId] ? owned[champId].level : 1;
  const gap = Math.max(0, Math.min(...veteranLevels) - lvl);
  return Math.min(10, 1 + gap*0.7); // quanto maior o atraso, mais forte o bônus, até 10x
}
function killXpAmount(champId){
  if(activeXpDebuffs.includes(champId)) return 1;
  return Math.round(2*catchUpMultiplier(champId)*10)/10;
}
function survivorXpAmount(champId){
  if(activeXpDebuffs.includes(champId)) return 3.5;
  return Math.round(7*catchUpMultiplier(champId)*10)/10;
}
function recomputeNewcomerBuffs(){
  if(newcomerChamps.size===0) return;
  const veteranLevels = teamP1.filter(id=>!newcomerChamps.has(id)).map(id=>owned[id].level);
  [...newcomerChamps].forEach(id=>{
    if(!teamP1.includes(id)){ newcomerChamps.delete(id); return; }
    if(veteranLevels.length===0) return;
    const minVeteranLevel = Math.min(...veteranLevels);
    const lvl = owned[id] ? owned[id].level : 1;
    if(minVeteranLevel - lvl <= 2) newcomerChamps.delete(id);
  });
}
let waveXpPool = 0; // XP de abate da rodada, somada e dividida igualmente entre o time no fim da onda
function resetRoundTracking(){
  roundXpGain = {}; roundLevelUps = []; roundDeaths = []; roundSurvivorChampId = null;
  waveXpPool = 0;
}

/* ============ MODE SELECT -> TEAM SELECT ============ */
function resetMatchProgression(){
  Object.values(owned).forEach(prog=>{
    prog.level = 1;
    prog.xp = 0;
    prog.itemIds = [];
    // stars e copies são permanentes — não resetam aqui
  });
  itemInventory = {};
}

const STACK_LAB_TEAMS = {
  voltra:['voltra','ferrha','voss'],
  raio:['raio','ferrha','voss'],
  zeph:['zeph','ferrha','voss'],
  pyra:['pyra','ferrha','voss'],
  nyx:['nyx','ferrha','voss'],
  ima:['ima','ferrha','voss'], imaSolo:['ima'],
  vulkan:['vulkan','ferrha','voss'], nymara:['nymara','ferrha','voss'],
  kairo:['kairo','ferrha','voss'], combined:['vulkan','nymara','kairo']
};
const STARTER_CHOICES = Object.hasOwn(STACK_LAB_TEAMS,stackLab) ? STACK_LAB_TEAMS[stackLab] : ['voss','zeph','pyra','frosk'];
function seedStackLab(){
  for(const id of STACK_LAB_TEAMS[stackLab] || []){
    owned[id] = {stars:1,copies:0,level:1,xp:0,itemIds:id==='ferrha'||id==='kairo'?['manopla']:id==='voss'?['luneta']:[]};
  }
}
let currentStarterChamp = 'ferrha';

function openStarterPick(){
  const cardsEl = document.getElementById('starter-cards');
  cardsEl.innerHTML = '';
  STARTER_CHOICES.forEach(id=>{
    const def = CHAMPION_CATALOG[id];
    const card = document.createElement('div');
    card.className = 'champ-card bg-'+def.element;
    card.innerHTML = `
      <div class="champ-card-head">
        ${championPortraitHtml(id, def)}
        <div class="champ-card-head-copy">
          <div class="champ-name">${def.name}</div>
          <span class="champ-tag elem-${def.element}">${def.element.toUpperCase()}</span>
          <span class="champ-tag" style="background:#333;color:#ccc;">${def.role}</span>
        </div>
      </div>
      <div class="champ-desc">${def.desc}</div>
      <div class="champ-stats">HP ${def.hp} · ATK ${def.atk} · ALC ${def.range} · VEL ${def.speed}</div>
      <button class="main-btn" style="margin-top:8px;width:100%;">Escolher</button>
    `;
    card.querySelector('button').addEventListener('click', ()=>{
      currentStarterChamp = id;
      hardResetProgress();
      if(invasionQaEnabled) owned[id].stance = combatStance(invasionQaParams.get('stance'));
      clearGameSnapshot();
      resetRoundTracking();
      resetMatchProgression();
      seedStackLab();
      if(arenaExpanded){ arenaExpanded = false; RADIUS = 4; regenerateAllHexes(); }
      document.getElementById('confirm-team-btn').textContent = 'Confirmar';
      openTeamSelect('Monte seu time inicial (1 a 3 — pode crescer até 5 comprando na Loja)');
    });
    cardsEl.appendChild(card);
  });
  showScreen('starter');
}

document.getElementById('mode-pve').addEventListener('click', ()=>{
  if(typeof window.stopIntroMusic === 'function') window.stopIntroMusic();
  mode = 'pve'; teamSelectStage='solo'; teamP1=[]; wave=1; totalCoinsThisRun=0;
  editingMidRun=false; editingMidRunSide='solo'; newcomerChamps=new Set(); activeXpDebuffs=[]; pendingXpDebuffChamp=null;
  testMode=false; TEAM_MAX=3;
  openStarterPick();
});
document.getElementById('cancel-starter-btn').addEventListener('click', ()=>{
  mode = null;
  showScreen('menu');
});

// ---- PvP: economia independente por jogador ----
const PVP_DRAFT_POOL = Object.keys(CHAMPION_CATALOG).filter(id=>id!=='ferrha');

function savePvpCoins(){
  if(activePvpPlayer==='p1') pvpP1.coins = coins;
  else if(activePvpPlayer==='p2') pvpP2.coins = coins;
}
function loadPvpPlayer(who){
  savePvpCoins();
  const snap = who==='p1' ? pvpP1 : pvpP2;
  coins = snap.coins;
  owned = snap.owned;
  itemInventory = snap.itemInventory;
  activePvpPlayer = who;
  updateCoinBadge();
  // re-renderiza a tela atual (se for loja/itens/time) pra não ficar com botões travados do outro jogador
  const activeScreen = document.querySelector('.screen.active');
  if(activeScreen){
    if(activeScreen.id==='screen-shop') renderShop();
    else if(activeScreen.id==='screen-items') renderItems();
    else if(activeScreen.id==='screen-roster') renderRoster();
  }
}

function openPvpDraft(label, onConfirm){
  teamDraft = [];
  document.getElementById('teamselect-title').textContent = `${label} — escolha até ${TEAM_MAX} (um de cada, sem Ferrha)`;
  const cardsEl = document.getElementById('teamselect-cards');
  cardsEl.innerHTML = '';
  PVP_DRAFT_POOL.forEach(id=>{
    const def = CHAMPION_CATALOG[id];
    const card = document.createElement('div');
    card.className = 'champ-card bg-'+def.element;
    card.dataset.id = id;
    card.innerHTML = `
      <div class="champ-card-head">
        ${championPortraitHtml(id, def)}
        <div class="champ-card-head-copy">
          <div class="champ-name">${def.name}</div>
          <span class="champ-tag elem-${def.element}">${def.element.toUpperCase()}</span>
        </div>
      </div>
      <div class="champ-desc">${def.desc}</div>
      <div class="champ-stats">HP ${def.hp} · ATK ${def.atk} · ALC ${def.range} · VEL ${def.speed}</div>
    `;
    card.addEventListener('click', ()=>{
      if(card.classList.contains('selected')){
        card.classList.remove('selected');
        teamDraft = teamDraft.filter(x=>x!==id);
      } else if(teamDraft.length < TEAM_MAX){
        card.classList.add('selected');
        teamDraft.push(id);
      }
      renderTeamSlots();
      document.getElementById('confirm-team-btn').disabled = teamDraft.length < 1;
    });
    cardsEl.appendChild(card);
  });
  renderTeamSlots();
  document.getElementById('confirm-team-btn').disabled = true;
  document.getElementById('confirm-team-btn').textContent = 'Confirmar';
  pvpDraftCallback = onConfirm;
  showScreen('teamselect');
}

function startPvpSetup(isTest){
  mode = 'pvp';
  testMode = isTest;
  TEAM_MAX = isTest ? 5 : 3;
  pvpRound = 1;
  jedegarProgress = {};
  matchAchievements = new Set();
  logHistory = [];
  banterNextRoundP1 = {};
  banterNextRoundP2 = {};
  if(arenaExpanded){ arenaExpanded = false; RADIUS = 4; regenerateAllHexes(); }
  setupArenaForRound(1);
  const startCoins = isTest ? 999999 : 120;
  pvpP1 = {coins:startCoins, owned:{}, itemInventory:{}};
  pvpP2 = {coins:startCoins, owned:{}, itemInventory:{}};
  loadPvpPlayer('p1');
  const label1 = isTest ? 'Jogador 1 (Teste Mode)' : 'Jogador 1';
  const label2 = isTest ? 'Jogador 2 (Teste Mode)' : 'Jogador 2';
  openPvpDraft(label1, (team1)=>{
    team1.forEach(id=>{ owned[id] = {stars:1, copies:0, level:1, xp:0, itemIds:[]}; });
    teamP1 = [...team1];
    savePvpCoins();
    const defaultSlotsP1 = getPlayerZoneSlots();
    openPositionSelect(teamP1, 'left', defaultSlotsP1, 'Jogador 1 — posicione seu time', (positions)=>{
      teamP1Positions = positions;
      showHandoff('Jogador 2', ()=>{
        loadPvpPlayer('p2');
        openPvpDraft(label2, (team2)=>{
          team2.forEach(id=>{ owned[id] = {stars:1, copies:0, level:1, xp:0, itemIds:[]}; });
          teamP2 = [...team2];
          savePvpCoins();
          const defaultSlotsP2 = getEnemyZoneSlots();
          openPositionSelect(teamP2, 'right', defaultSlotsP2, 'Jogador 2 — posicione seu time', (positions2)=>{
            teamP2Positions = positions2;
            startPvpRound();
          });
        });
      });
    });
  });
}
document.getElementById('mode-pvp').addEventListener('click', ()=>{ if(typeof window.stopIntroMusic === 'function') window.stopIntroMusic(); startPvpSetup(false); });

let teamDraft = [];
function openTeamSelect(title){
  const prefillSource = editingMidRunSide==='p2' ? teamP2 : teamP1;
  const initialSoloTeam = mode==='pve' && !inMatch && owned[currentStarterChamp]
    ? (STACK_LAB_TEAMS[stackLab] || [currentStarterChamp])
    : [];
  teamDraft = editingMidRun ? [...prefillSource] : initialSoloTeam;
  document.getElementById('teamselect-title').textContent = title;
  const cardsEl = document.getElementById('teamselect-cards');
  cardsEl.innerHTML = '';
  Object.keys(owned).forEach(id=>{
    const def = CHAMPION_CATALOG[id];
    const prog = owned[id];
    const card = document.createElement('div');
    card.className = 'champ-card bg-'+def.element + (teamDraft.includes(id) ? ' selected' : '');
    card.dataset.id = id;
    card.innerHTML = `
      <div class="champ-card-head">
        ${championPortraitHtml(id, def)}
        <div class="champ-card-head-copy">
          <div class="champ-name">${def.name}</div>
          <span class="champ-tag elem-${def.element}">${def.element.toUpperCase()}</span>
          <span class="champ-tag" style="background:#333;color:#ccc;">${def.role}</span>
        </div>
      </div>
      <div class="champ-desc">${def.desc}</div>
      <div class="champ-stats">${starIcons(prog.stars)} · Nv.${prog.level} · HP ${computeUnitStats(def,prog).hp} · ATK ${computeUnitStats(def,prog).atk}</div>
    `;
    card.addEventListener('click', ()=>{
      if(card.classList.contains('selected')){
        card.classList.remove('selected');
        teamDraft = teamDraft.filter(x=>x!==id);
      } else if(teamDraft.length < TEAM_MAX){
        card.classList.add('selected');
        teamDraft.push(id);
      }
      renderTeamSlots();
      document.getElementById('confirm-team-btn').disabled = teamDraft.length < 1;
    });
    cardsEl.appendChild(card);
  });
  renderTeamSlots();
  document.getElementById('confirm-team-btn').disabled = teamDraft.length < 1;
  showScreen('teamselect');
}
function renderTeamSlots(){
  const wrap = document.getElementById('team-slots');
  wrap.innerHTML = '';
  for(let i=0;i<TEAM_MAX;i++){
    const id = teamDraft[i];
    const slot = document.createElement('div');
    slot.className = 'team-slot' + (id ? ' filled' : '');
    slot.textContent = id ? CHAMPION_CATALOG[id].name : 'vazio';
    wrap.appendChild(slot);
  }
}
document.getElementById('cancel-team-btn').addEventListener('click', ()=>{
  if(pvpDraftCallback){
    pvpDraftCallback = null;
    mode = null;
    setMenuLocked(false);
    showScreen('menu');
    return;
  }
  if(editingMidRun){
    editingMidRun = false;
    document.getElementById('confirm-team-btn').textContent = 'Confirmar';
    showScreen('battle');
  } else {
    mode = null;
    setMenuLocked(false);
    showScreen('menu');
  }
});
document.getElementById('confirm-team-btn').addEventListener('click', ()=>{
  if(pvpDraftCallback){
    const cb = pvpDraftCallback;
    pvpDraftCallback = null;
    cb([...teamDraft]);
    return;
  }
  if(editingMidRun){
    if(editingMidRunSide==='p2'){
      teamP2 = [...teamDraft];
    } else if(editingMidRunSide==='p1'){
      teamP1 = [...teamDraft];
    } else {
      const newIds = teamDraft.filter(id=>!teamP1.includes(id));
      newIds.forEach(id=>{
        const keptMembers = teamDraft.filter(x=>x!==id);
        if(keptMembers.length>0) newcomerChamps.add(id);
      });
      teamP1 = [...teamDraft];
      recomputeNewcomerBuffs();
    }
    editingMidRun = false;
    document.getElementById('confirm-team-btn').textContent = 'Confirmar';
    log('Equipe ajustada — mudanças valem a partir da próxima rodada.', 'sys');
    showScreen('battle');
    return;
  }
  if(mode==='pve'){
    teamP1 = [...teamDraft];
    const defaultSlots = getPlayerZoneSlots();
    openPositionSelect(teamP1, 'left', defaultSlots, 'Posicione seu time', (positions)=>{
      teamP1Positions = positions;
      startPveRun();
    });
  }
});

/* ============ HEX ENGINE ============ */
const SIZE = 30;
let RADIUS = 4;
let arenaExpanded = false;
const svg = document.getElementById('arena');
function hexToPixel(q,r){ return {x: SIZE*1.5*q+250, y: SIZE*Math.sqrt(3)*(r+q/2)+230}; }
function hexDistance(a,b){ return (Math.abs(a.q-b.q)+Math.abs(a.q+a.r-b.q-b.r)+Math.abs(a.r-b.r))/2; }
function neighbors(h){ return [[1,0],[1,-1],[0,-1],[-1,0],[-1,1],[0,1]].map(([dq,dr])=>({q:h.q+dq,r:h.r+dr})); }
function inGrid(h){ return hexDistance(h,{q:0,r:0}) <= RADIUS; }
function hexKey(h){ return h.q+','+h.r; }
function hexPoints(cx,cy){ const pts=[]; for(let i=0;i<6;i++){ const a=Math.PI/180*(60*i); pts.push((cx+SIZE*0.92*Math.cos(a))+','+(cy+SIZE*0.92*Math.sin(a))); } return pts.join(' '); }
let allHexes = [];
let fullViewBox = {x:0, y:0, w:500, h:460};
function regenerateAllHexes(){
  allHexes = [];
  for(let q=-RADIUS;q<=RADIUS;q++) for(let r=-RADIUS;r<=RADIUS;r++){ const h={q,r}; if(inGrid(h)) allHexes.push(h); }
  recomputeFullViewBox();
  computeHexLabels();
}
// Coordenadas tipo tabuleiro de xadrez (coluna=letra, linha=número), pra combinar posição por voz/chat
// com quem não consegue ver a tela — "coloca a Ferrha na casa D9".
let hexLabelMap = {}; // hexKey -> "D9"
function computeHexLabels(){
  hexLabelMap = {};
  for(let q=-RADIUS; q<=RADIUS; q++){
    const rsForQ = allHexes.filter(h=>h.q===q).map(h=>h.r).sort((a,b)=>a-b);
    if(!rsForQ.length) continue;
    const colLetter = String.fromCharCode(65 + (q+RADIUS));
    rsForQ.forEach((r,i)=>{ hexLabelMap[q+','+r] = colLetter+(i+1); });
  }
}
function hexLabel(h){ return hexLabelMap[hexKey(h)] || ''; }
// Zona de nascimento/posicionamento perto de cada borda — cresce junto com o raio da arena,
// pra ocupar mais espaço quando a arena expande em vez de ficar presa numa coluna fininha.
function getEdgeZoneSlots(side){
  const margin = Math.max(2, Math.round(RADIUS*0.45));
  const cols = [];
  for(let i=0;i<margin;i++) cols.push(side==='left' ? -RADIUS+i : RADIUS-i);
  let slots = [];
  cols.forEach(q=>{ allHexes.filter(h=>h.q===q).forEach(h=>slots.push(h)); });
  slots.sort((a,b)=>Math.abs(a.r)-Math.abs(b.r));
  return slots;
}
function getPlayerZoneSlots(){ return getEdgeZoneSlots('left'); }
function getEnemyZoneSlots(){ return getEdgeZoneSlots('right'); }
function recomputeFullViewBox(){
  let minX=Infinity, minY=Infinity, maxX=-Infinity, maxY=-Infinity;
  allHexes.forEach(h=>{
    const p = hexToPixel(h.q,h.r);
    if(p.x<minX) minX=p.x; if(p.x>maxX) maxX=p.x;
    if(p.y<minY) minY=p.y; if(p.y>maxY) maxY=p.y;
  });
  const pad = SIZE*1.6;
  fullViewBox = {x:minX-pad, y:minY-pad, w:(maxX-minX)+pad*2, h:(maxY-minY)+pad*2};
}
regenerateAllHexes();

/* ============ ARENA FEATURES: clima, obstáculos, lava, portais, zona, chefe, tremor ============ */
let obstacleHexes = new Set();
let hazardHexes = new Set();
let voidHexes = new Set();
let currentBiome = 'grama'; // 'grama' | 'rachadura' — tema visual do chão, escala com a onda/rodada
const BIOME_LABELS = { grama:'Campo verde', rachadura:'Terreno corrompido' };
function hexNoise(q,r,salt){
  // hash determinístico simples — o mesmo hex sempre dá o mesmo valor pro mesmo salt, sem precisar guardar estado
  let h = (q*374761393 + r*668265263 + salt*2246822519) | 0;
  h = (h ^ (h>>>13)) * 1274126177;
  h = h ^ (h>>>16);
  return ((h>>>0) % 1000) / 1000;
}
let portalPairs = [];
let supplyCrate = null; // {q,r,claimed}
const WEATHERS = ['limpo','chuva','tempestade_areia','nevasca','vento_forte'];
const WEATHER_LABELS = {limpo:'☀️ Limpo', chuva:'🌧️ Chuva', tempestade_areia:'🏜️ Tempestade de areia', nevasca:'❄️ Nevasca', vento_forte:'💨 Vento forte'};
let currentWeather = 'limpo';
let isBossWave = false;
let bestWaveEver = 0;
let shakeUntil = 0, shakeIntensity = 0, shakeTotalDuration = 1;

// ---- Arena Fraturada: a arena parte ao meio periodicamente, com um portal de cada lado pra atravessar ----
let fractureState = 'idle'; // 'idle' | 'active'
let fractureNextAt = 0;
let fractureEndAt = 0;
let fractureHexes = new Set();
let fracturePortalPairs = [];
const FRACTURE_INTERVAL = 9000;
const FRACTURE_DURATION = 4000;
const FRACTURE_AXES = ['q','r','s'];
let fractureAxisIndex = 0;

// Prisão de gelo da Gélida — puramente visual, mostra pilares/muralha de gelo ao redor de quem ela prendeu.
let icePrisonHexes = []; // {q, r, until}
function spawnIcePrison(centerHex, durationMs){
  const now = performance.now();
  const ring = [centerHex, ...neighbors(centerHex)].filter(h=>inGrid(h));
  ring.forEach(h=>icePrisonHexes.push({q:h.q, r:h.r, until: now+durationMs}));
}

function scheduleNextFracture(now){
  fractureState = 'idle';
  fractureHexes = new Set();
  fracturePortalPairs = [];
  fractureNextAt = now + FRACTURE_INTERVAL;
}

// Garante que nenhum bloco livre da arena fique isolado (cercado por obstáculo/fratura/zona) sem caminho pro resto do mapa.
function ensureMapConnectivity(){
  const start = allHexes.find(h=>!isBlockedTile(h));
  if(!start) return;
  const allPortalPairs = [...portalPairs, ...fracturePortalPairs];
  function flood(from){
    const visited = new Set([hexKey(from)]);
    const queue = [from];
    let qi = 0;
    while(qi < queue.length){
      const h = queue[qi++];
      const hk = hexKey(h);
      neighbors(h).forEach(n=>{
        if(!inGrid(n)) return;
        const k = hexKey(n);
        if(visited.has(k)) return;
        if(isBlockedTile(n)) return;
        visited.add(k);
        queue.push(n);
      });
      allPortalPairs.forEach(([a,b])=>{
        const ak = hexKey(a), bk = hexKey(b);
        if(hk===ak && !visited.has(bk) && !isBlockedTile(b)){ visited.add(bk); queue.push(b); }
        if(hk===bk && !visited.has(ak) && !isBlockedTile(a)){ visited.add(ak); queue.push(a); }
      });
    }
    return visited;
  }
  let reached = flood(start);
  let safety = 0;
  while(safety < 300){
    const unreached = allHexes.filter(h=>!isBlockedTile(h) && !reached.has(hexKey(h)));
    if(unreached.length===0) break;
    let reconnected = false;
    for(const h of unreached){
      const blockedNeighbor = neighbors(h).find(n=>inGrid(n) && isBlockedTile(n));
      if(blockedNeighbor){
        const k = hexKey(blockedNeighbor);
        obstacleHexes.delete(k);
        voidHexes.delete(k);
        fractureHexes.delete(k);
        reconnected = true;
        break;
      }
    }
    if(!reconnected) break;
    reached = flood(start);
    safety++;
  }
}

function triggerFracture(now){
  fractureState = 'active';
  fractureEndAt = now + FRACTURE_DURATION;
  fractureHexes = new Set();
  fracturePortalPairs = [];

  const axis = FRACTURE_AXES[fractureAxisIndex % FRACTURE_AXES.length];
  fractureAxisIndex++;

  function axisValue(h){ return axis==='q' ? h.q : axis==='r' ? h.r : (-h.q-h.r); }

  allHexes.forEach(h=>{
    if(axisValue(h)===0){
      const hk = hexKey(h);
      const occupant = units.find(u=>u.alive && u.q===h.q && u.r===h.r);
      if(occupant){
        knockbackFromFractureLine(occupant, axis);
        applyCC(occupant, 500, 'terra');
        spawnFloatText(occupant.rx, occupant.ry-40, 'EMPURRADO!', '#e8e0ff');
        spawnCastEffect(occupant.rx, occupant.ry, '#e8e0ff');
      }
      if(jedegarStructures[hk]){
        const pp = hexToPixel(h.q, h.r);
        spawnFloatText(pp.x, pp.y-30, 'PILAR DESTRUÍDO!', '#e8e0ff');
        spawnCastEffect(pp.x, pp.y, '#e8e0ff');
        delete jedegarStructures[hk];
      }
      fractureHexes.add(hk);
    }
  });

  const occupiedNow = new Set();
  units.filter(u=>u.alive).forEach(u=>occupiedNow.add(hexKey(u)));

  const sideA = allHexes.filter(h=>!fractureHexes.has(hexKey(h)) && !occupiedNow.has(hexKey(h)) && axisValue(h)<0);
  const sideB = allHexes.filter(h=>!fractureHexes.has(hexKey(h)) && !occupiedNow.has(hexKey(h)) && axisValue(h)>0);
  if(sideA.length && sideB.length){
    const a = sideA[Math.floor(Math.random()*sideA.length)];
    const b = sideB[Math.floor(Math.random()*sideB.length)];
    fracturePortalPairs.push([a,b]);
  }

  log('⚡ A arena racha ao meio, empurrando quem estava no caminho! Um portal se abre de cada lado pra atravessar.', 'hl');
  triggerScreenShake(9, 300);
  sfxFractureCrack();
  ensureMapConnectivity();
}

// Empurra quem estiver em cima da linha de fratura 3 blocos pra longe dela (pro lado do próprio time), com leve atordoamento.
function knockbackFromFractureLine(unit, axis){
  const dir = unit.team==='player' ? -1 : 1;
  let dq=0, dr=0;
  if(axis==='q'){ dq = dir; dr = 0; }
  else if(axis==='r'){ dq = 0; dr = dir; }
  else { dq = dir; dr = -dir; }
  let dest = clampHexToGrid({q: unit.q + dq*3, r: unit.r + dr*3});
  const occ = occupiedMap();
  if((occ[hexKey(dest)] !== undefined && occ[hexKey(dest)] !== unit.id) || isBlockedTile(dest)){
    dest = clampHexToGrid({q: unit.q + dq, r: unit.r + dr});
    if((occ[hexKey(dest)] !== undefined && occ[hexKey(dest)] !== unit.id) || isBlockedTile(dest)) dest = {q:unit.q, r:unit.r};
  }
  unit.q = dest.q; unit.r = dest.r;
  const p = hexToPixel(unit.q, unit.r);
  unit.targetRx = p.x; unit.targetRy = p.y;
  checkPortalTeleport(unit);
}

function healFracture(now){
  fractureHexes = new Set();
  fracturePortalPairs = [];
  fractureState = 'idle';
  log('A arena se recompõe.', 'sys');
  scheduleNextFracture(now);
}

// Pilares da Jedegar: hexKey -> {q, r, ownerId, hitsTaken, hitsNeeded, boostUntil, createdAt}
let jedegarStructures = {};
function isBlockedTile(h){
  const k = hexKey(h);
  return obstacleHexes.has(k) || voidHexes.has(k) || fractureHexes.has(k) || jedegarStructures[k] !== undefined;
}
function triggerScreenShake(intensity, durationMs){
  shakeUntil = performance.now() + durationMs;
  shakeIntensity = intensity;
  shakeTotalDuration = durationMs;
}

function setupArenaForRound(roundNum){
  if(roundNum>15 && !arenaExpanded){
    arenaExpanded = true;
    RADIUS += 4;
    regenerateAllHexes();
    log('🗺️ A arena se expande — mais espaço pra batalha!', 'hl');
    unlockAchievement('wave15_expand');
  }
  obstacleHexes = new Set();
  hazardHexes = new Set();
  voidHexes = new Set();
  jedegarStructures = {};
  icePrisonHexes = [];
  portalPairs = [];
  supplyCrate = null;

  const used = new Set();
  const playerSlotsFixed = getPlayerZoneSlots();
  const enemySlotsFixed = getEnemyZoneSlots();
  [...playerSlotsFixed, ...enemySlotsFixed, {q:0,r:0}].forEach(h=>used.add(hexKey(h)));

  function pickFreeHex(){
    const candidates = allHexes.filter(h=>!used.has(hexKey(h)));
    if(candidates.length===0) return null;
    const h = candidates[Math.floor(Math.random()*candidates.length)];
    used.add(hexKey(h));
    return h;
  }

  currentWeather = WEATHERS[Math.floor(Math.random()*WEATHERS.length)];
  currentBiome = roundNum>=10 ? 'rachadura' : 'grama';
  isBossWave = roundNum>15 ? (roundNum % 3 === 0) : (roundNum % 5 === 0);

  if(roundNum>=2){
    for(let i=0;i<2;i++){ const h=pickFreeHex(); if(h) obstacleHexes.add(hexKey(h)); }
  }
  if(roundNum>=3){
    const lavaCount = Math.random()<0.6 ? 1 : 2;
    for(let i=0;i<lavaCount;i++){ const h=pickFreeHex(); if(h) hazardHexes.add(hexKey(h)); }
  }
  if(roundNum>=4 && Math.random()<0.5){
    const a=pickFreeHex(), b=pickFreeHex();
    if(a && b) portalPairs.push([a,b]);
  }
  // depois que a arena expande (onda 15+), o encolhimento reinicia a contagem e para numa borda bem maior —
  // senão, na onda 35+ a zona instável já tinha esmagado a arena grande de volta pra quase nada.
  const shrinkBase = RADIUS>4 ? Math.max(0, roundNum-15) : roundNum;
  const shrinkLevel = Math.floor(shrinkBase/6);
  const minEffRadius = RADIUS>4 ? 5 : 2;
  if(shrinkLevel>0){
    const effRadius = Math.max(minEffRadius, RADIUS-shrinkLevel);
    allHexes.forEach(h=>{
      const k = hexKey(h);
      if(hexDistance(h,{q:0,r:0}) > effRadius && !used.has(k)){ voidHexes.add(k); used.add(k); }
    });
  }
  if(roundNum>=2 && Math.random()<0.7){
    const h = pickFreeHex();
    if(h) supplyCrate = {q:h.q, r:h.r, claimed:false};
  }
  ensureMapConnectivity();
}

/* ============ BATTLE STATE ============ */
let units = [];
let floatingTexts = [];
let castEffects = [];
let lightningBolts = []; // {x1,y1,x2,y2,age,life} — o raio visual passando entre os inimigos na corrente da Voltra
function spawnLightningBolt(x1,y1,x2,y2){
  lightningBolts.push({x1,y1,x2,y2,age:0,life:400});
}
let shockwaveRings = []; // {x,y,age,life,maxRadius,color} — anel se expandindo, tipo escudo, mas crescendo até cobrir o mapa
function spawnShockwaveRing(x,y,maxRadius,color,delay){
  shockwaveRings.push({x,y,age:-(delay||0),life:750,maxRadius:maxRadius||520,color:color||'#f5e663'});
}
let shrinkingRings = []; // {x,y,age,life,startRadius,color} — o oposto: anel encolhendo em direção à Voltra, durante a carga
function spawnShrinkingRing(x,y,startRadius,color){
  shrinkingRings.push({x,y,age:0,life:650,startRadius:startRadius||300,color:color||'#f5e663'});
}
let battleActive = false;
let battlePaused = false;
let lastTs = null;
let frameCount = 0, fpsTimer = 0;
let prepTimerHandle = null;

let logHistory = []; // [{wave, lines:[{text,cls}]}], mais recente por último
let viewingWaveIndex = -1; // -1 = seguir sempre a onda mais recente

function log(msg, cls){
  if(logHistory.length===0) logHistory.push({wave:1, lines:[]});
  logHistory[logHistory.length-1].lines.push({text:msg, cls});
  const wasFollowingLatest = (viewingWaveIndex===-1 || viewingWaveIndex===logHistory.length-1);
  while(logHistory.length>6) logHistory.shift();
  if(wasFollowingLatest) viewingWaveIndex = logHistory.length-1;
  renderLog();
}

function startNewWaveLog(waveNum){
  stackEvents = [];
  waveStartStats = structuredClone(matchStats);
  waveStartedAt = performance.now();
  logHistory.push({wave:waveNum, lines:[]});
  while(logHistory.length>6) logHistory.shift();
  viewingWaveIndex = logHistory.length-1;
  renderLog();
}

function renderLog(){
  if(logHistory.length===0) return;
  const idx = Math.max(0, Math.min(viewingWaveIndex===-1?logHistory.length-1:viewingWaveIndex, logHistory.length-1));
  const entry = logHistory[idx];
  const logEl = document.getElementById('log');
  logEl.innerHTML = '';
  entry.lines.forEach(l=>{
    const d = document.createElement('div');
    if(l.cls) d.className = l.cls;
    d.textContent = l.text;
    logEl.appendChild(d);
  });
  logEl.scrollTop = logEl.scrollHeight;
  document.getElementById('log-wave-label').textContent = 'Onda '+entry.wave;
  document.getElementById('log-prev-btn').disabled = idx<=0;
  document.getElementById('log-next-btn').disabled = idx>=logHistory.length-1;
}
document.getElementById('log-prev-btn').addEventListener('click', ()=>{
  const idx = viewingWaveIndex===-1 ? logHistory.length-1 : viewingWaveIndex;
  if(idx>0){ viewingWaveIndex = idx-1; renderLog(); }
});
document.getElementById('log-next-btn').addEventListener('click', ()=>{
  const idx = viewingWaveIndex===-1 ? logHistory.length-1 : viewingWaveIndex;
  if(idx<logHistory.length-1){ viewingWaveIndex = idx+1; renderLog(); }
});

function makeUnit(id, team, champId, def, level, q, r, statOverride, stars, itemIds){
  const p = hexToPixel(q,r);
  const lvl = level||1;
  const hp = statOverride ? statOverride.hp : scaledStat(def.hp, lvl);
  const atk = statOverride ? statOverride.atk : scaledStat(def.atk, lvl);
  const range = statOverride ? statOverride.range : def.range;
  const dmgReduction = statOverride ? statOverride.dmgReduction : 0;
  const speed = statOverride ? statOverride.speed : def.speed;
  return {
    id, team, champId, name:def.name, element:def.element, color:ELEMENT_COLORS[def.element],
    q,r, rx:p.x, ry:p.y, targetRx:p.x, targetRy:p.y,
    hp, maxhp: hp, atk,
    range, speed, taunt:def.taunt||0, special:def.special||null, dmgReduction,
    hitCount:0, alive:true, actionTimer: 600/(speed||1),
    attackAnim:null, flashUntil:0, level:lvl, stars: stars||1,
    frenzyUsed:false, frenzyUntil:0, barrierUsed:false, barrierUntil:0,
    itemIds: itemIds||[], emberCooldown: 0, vulnerableUntil: 0,
    hazardTimer: 0, crateShieldUntil: 0, isBoss: false,
    frostburnActive: false, frostburnTimer: 0, shockedUntil: 0,
    iceUsed: false, ghostUntil: 0, ghostTargetId: null, stoneSkinUsed: false, barrierFollowupDone: false,
    gelidaRevivesUsed: 0, gelidaDmgBuffUntil: 0,
    imaUsesLeft: 3, domainUsesLeft: 3,
    comboUsed: false, comboActive: false, comboHitsDone: 0, comboTargetId: null, comboNextAt: 0, comboBaseDmg: 0, comboHpArmed: true,
    comboPhase: null, overloadUntil: 0,
    shecryUltUsed: false, shecryUltStartAt: 0, shecryUltUntil: 0, shecryShield: 0,
    tentacleCooldown: 2500, isTentacle: false, cantMove: false, tentacleParentId: null, tentacleFrenzy: false,
    electroSlowUntil: 0, electroSlowPct: 0, chainCharge: 0, overchargeUntil: 0, overchargeTickAt: 0,
    voltraDetonating: false, voltraDetonateUntil: 0,
    borrowedChampPower: null, vigorRegenAt: 0, imaProcAt: 0,
    lastPortalOrigin: null, portalCooldownUntil: 0,
    isWave60Boss: false, ecoSummonAt: 0, ecoBlastAt: 0,
    jedegarPillarTimer: 3100, jedegarShieldUntil: 0, jedegarDeathBuffUntil: 0, jedegarSecretBonus: false,
    shavaSecretBonus: false,
    shavaKickCooldown: 0, shavaHitCount: 0, shavaComboTargetId: null, shavaComboTargetHits: 0,
    shavaWeakenUntil: 0, shavaArmorDebuffUntil: 0,
    shavaDashStartAt: 0, shavaDashFromRx: 0, shavaDashFromRy: 0, shavaDashToRx: 0, shavaDashToRy: 0, shavaDashDuration: 0, shavaLastTrailAt: 0
  };
}

// Progresso da Jedegar que precisa sobreviver entre rodadas (as unidades são recriadas
// do zero a cada rodada, mas "5 pilares no total" e o gatilho de 30% de vida são
// marcos de PARTIDA inteira, não de uma rodada só).
let jedegarProgress = {}; // "time_jedegar" -> {pillarsBuilt, milestoneReached, lowHpUsed, firstPillarAnnounced}
function getJedegarProgress(u){
  const key = u.team+'_jedegar';
  if(!jedegarProgress[key]) jedegarProgress[key] = {pillarsBuilt:0, milestoneReached:false, lowHpUsed:false, firstPillarAnnounced:false};
  return jedegarProgress[key];
}

/* ============ POSITION SELECT ============ */
let teamP1Positions = {}; // champId -> {q,r}
let teamP2Positions = {};
let posDraft = {};
let posSelectedChamp = null;
let posConfirmCallback = null;
let posTeamIds = [];
let posSide = 'left';
let posDefaultSlots = [];

function isZoneHex(h, side){ return side==='left' ? h.q<0 : h.q>0; }

let posTimerHandle = null;

let handoffCallback = null;
function showHandoff(label, onContinue){
  document.getElementById('handoff-title').textContent = `Vez do ${label}!`;
  handoffCallback = onContinue;
  setNavLocked(true);
  showScreen('handoff');
}
document.getElementById('handoff-continue-btn').addEventListener('click', ()=>{
  const cb = handoffCallback;
  handoffCallback = null;
  setNavLocked(false);
  if(cb) cb();
});

function setNavLocked(locked){
  document.querySelectorAll('.nav-btn').forEach(btn=>{
    if(btn.dataset.screen==='menu') return;
    btn.disabled = locked;
    btn.style.opacity = locked ? '0.35' : '1';
    btn.style.pointerEvents = locked ? 'none' : 'auto';
  });
}

function openPositionSelect(teamIds, side, defaultSlots, title, onConfirm, timerSeconds, presetMap){
  posTeamIds = [...teamIds];
  posSide = side;
  posDefaultSlots = defaultSlots;
  posConfirmCallback = onConfirm;
  posSelectedChamp = null;
  posDraft = {};
  posTeamIds.forEach((cid,i)=>{
    posDraft[cid] = (presetMap && presetMap[cid]) || defaultSlots[i] || defaultSlots[defaultSlots.length-1];
  });
  document.getElementById('position-title').textContent = title;
  clearTimeout(posTimerHandle);
  const timerLabel = document.getElementById('position-timer-label');
  if(timerSeconds){
    let t = timerSeconds;
    timerLabel.style.display = 'block';
    timerLabel.textContent = `Tempo pra reorganizar: ${t}s`;
    const tick = ()=>{
      t--;
      timerLabel.textContent = `Tempo pra reorganizar: ${t}s`;
      if(t<=0){ confirmPosition(); return; }
      posTimerHandle = setTimeout(tick, 1000);
    };
    posTimerHandle = setTimeout(tick, 1000);
  } else {
    timerLabel.style.display = 'none';
  }
  setNavLocked(true);
  renderPositionScreen();
  showScreen('position');
}

function confirmPosition(){
  clearTimeout(posTimerHandle);
  setNavLocked(false);
  const cb = posConfirmCallback;
  const result = {...posDraft};
  posConfirmCallback = null;
  if(cb) cb(result);
}

function applyDefaultPositions(){
  posTeamIds.forEach((cid,i)=>{ posDraft[cid] = posDefaultSlots[i] || posDefaultSlots[posDefaultSlots.length-1]; });
  posSelectedChamp = null;
  renderPositionScreen();
}

function renderPositionScreen(){
  const svgEl = document.getElementById('position-arena');
  svgEl.setAttribute('viewBox', `${fullViewBox.x} ${fullViewBox.y} ${fullViewBox.w} ${fullViewBox.h}`);
  svgEl.innerHTML = '';
  allHexes.forEach(h=>{
    const p = hexToPixel(h.q,h.r);
    const hk = hexKey(h);
    const inZone = isZoneHex(h, posSide);
    let fill = inZone ? 'rgba(242,165,65,0.08)' : 'rgba(255,255,255,0.02)';
    let stroke = inZone ? '#8a6a3a' : '#3a3f47';
    if(obstacleHexes.has(hk)){ fill = 'rgba(120,120,130,0.35)'; stroke = '#8a8f99'; }
    else if(voidHexes.has(hk)){ fill = 'rgba(150,40,40,0.28)'; stroke = '#7a2a2a'; }
    else if(hazardHexes.has(hk)){ fill = 'rgba(224,105,58,0.25)'; stroke = '#e0693a'; }
    const poly = document.createElementNS('http://www.w3.org/2000/svg','polygon');
    poly.setAttribute('points', hexPoints(p.x,p.y));
    poly.setAttribute('fill', fill);
    poly.setAttribute('stroke', stroke);
    poly.setAttribute('stroke-width','1');
    poly.dataset.q = h.q; poly.dataset.r = h.r;
    poly.style.cursor = inZone ? 'pointer' : 'default';
    if(inZone){
      poly.addEventListener('click', ()=> onPositionHexClick(h.q, h.r));
    }
    svgEl.appendChild(poly);

    const coordLabel = document.createElementNS('http://www.w3.org/2000/svg','text');
    coordLabel.setAttribute('x', p.x); coordLabel.setAttribute('y', p.y+3);
    coordLabel.setAttribute('text-anchor','middle');
    coordLabel.setAttribute('font-family',"'JetBrains Mono',monospace");
    coordLabel.setAttribute('font-size','8');
    coordLabel.setAttribute('fill', inZone ? 'rgba(242,165,65,0.55)' : 'rgba(255,255,255,0.18)');
    coordLabel.setAttribute('pointer-events','none');
    coordLabel.textContent = hexLabel(h);
    svgEl.appendChild(coordLabel);

    if(obstacleHexes.has(hk)){
      const tower = document.createElementNS('http://www.w3.org/2000/svg','rect');
      tower.setAttribute('x', p.x-8); tower.setAttribute('y', p.y-10);
      tower.setAttribute('width', 16); tower.setAttribute('height', 20);
      tower.setAttribute('rx', 2); tower.setAttribute('fill', '#5a5f68'); tower.setAttribute('stroke', '#8a8f99');
      svgEl.appendChild(tower);
    }
    if(hazardHexes.has(hk)){
      const lava = document.createElementNS('http://www.w3.org/2000/svg','circle');
      lava.setAttribute('cx', p.x); lava.setAttribute('cy', p.y); lava.setAttribute('r', 10);
      lava.setAttribute('fill', '#e0693a'); lava.setAttribute('opacity','0.7');
      svgEl.appendChild(lava);
    }
  });

  portalPairs.forEach(([a,b])=>{
    [a,b].forEach(h=>{
      const p = hexToPixel(h.q,h.r);
      const ring = document.createElementNS('http://www.w3.org/2000/svg','circle');
      ring.setAttribute('cx', p.x); ring.setAttribute('cy', p.y); ring.setAttribute('r', 11);
      ring.setAttribute('fill', 'none'); ring.setAttribute('stroke', '#9b6bd9'); ring.setAttribute('stroke-width', '2.5');
      svgEl.appendChild(ring);
    });
  });

  if(supplyCrate && !supplyCrate.claimed){
    const p = hexToPixel(supplyCrate.q, supplyCrate.r);
    const crate = document.createElementNS('http://www.w3.org/2000/svg','rect');
    crate.setAttribute('x', p.x-8); crate.setAttribute('y', p.y-8);
    crate.setAttribute('width', 16); crate.setAttribute('height', 16);
    crate.setAttribute('rx', 2); crate.setAttribute('fill', '#e8c250'); crate.setAttribute('stroke', '#fff2e6');
    svgEl.appendChild(crate);
  }

  posTeamIds.forEach(cid=>{
    const def = CHAMPION_CATALOG[cid];
    const pos = posDraft[cid];
    if(!pos) return;
    const p = hexToPixel(pos.q, pos.r);
    const g = document.createElementNS('http://www.w3.org/2000/svg','g');
    g.dataset.champId = cid;
    g.style.cursor = 'pointer';
    const circ = document.createElementNS('http://www.w3.org/2000/svg','circle');
    circ.setAttribute('cx',p.x); circ.setAttribute('cy',p.y); circ.setAttribute('r',15);
    circ.setAttribute('fill', ELEMENT_COLORS[def.element]);
    circ.setAttribute('stroke', posSelectedChamp===cid ? '#e8c250' : '#191b1f');
    circ.setAttribute('stroke-width', posSelectedChamp===cid ? 3.5 : 1.5);
    g.appendChild(circ);
    const label = document.createElementNS('http://www.w3.org/2000/svg','text');
    label.setAttribute('x',p.x); label.setAttribute('y',p.y-20);
    label.setAttribute('class','hex-label');
    label.textContent = def.name;
    g.appendChild(label);
    g.addEventListener('pointerdown', (e)=> onUnitPointerDown(e, cid));
    svgEl.appendChild(g);
  });

  const chipsEl = document.getElementById('position-chips');
  chipsEl.innerHTML = '';
  posTeamIds.forEach(cid=>{
    const def = CHAMPION_CATALOG[cid];
    const chip = document.createElement('div');
    chip.className = 'champ-card bg-'+def.element + (posSelectedChamp===cid ? ' selected' : '');
    chip.innerHTML = `<div class="champ-name">${def.name}</div><span class="champ-tag elem-${def.element}">${def.element.toUpperCase()}</span>${buildEquipSlotsHtml(cid)}`;
    chip.addEventListener('click', (e)=>{
      if(e.target.closest('.equip-slot') || equipSelectedOnCard(e, chip)) return;
      posSelectedChamp = (posSelectedChamp===cid ? null : cid);
      renderPositionScreen();
    });
    chipsEl.appendChild(chip);
  });
  chipsEl.querySelectorAll('[data-equip-slot]').forEach(slotEl=>{
    slotEl.addEventListener('click', (e)=>{
      e.stopPropagation();
      if(tryEquipSelectedItem(slotEl)) return;
      const champId = slotEl.dataset.equipSlot;
      const slot = parseInt(slotEl.dataset.slotIndex,10);
      const prog = owned[champId];
      const oldItemId = prog.itemIds[slot];
      if(!oldItemId) return;
      itemInventory[oldItemId] = (itemInventory[oldItemId]||0) + 1;
      prog.itemIds[slot] = null;
      renderPositionScreen();
    });
  });
  chipsEl.querySelectorAll('[data-equip-relic]').forEach(slotEl=>{
    slotEl.addEventListener('click', (e)=>{
      e.stopPropagation();
      if(tryEquipSelectedItem(slotEl)) return;
      const champId = slotEl.dataset.equipRelic;
      const prog = owned[champId];
      if(!prog.relicId) return;
      itemInventory[prog.relicId] = (itemInventory[prog.relicId]||0) + 1;
      prog.relicId = null;
      renderPositionScreen();
    });
  });
  renderInventoryPanel('position-inventory-grid');
}

function onPositionHexClick(q, r){
  if(!posSelectedChamp) return;
  const occupantId = Object.keys(posDraft).find(cid => posDraft[cid].q===q && posDraft[cid].r===r);
  const oldPos = posDraft[posSelectedChamp];
  if(occupantId && occupantId!==posSelectedChamp){
    posDraft[occupantId] = oldPos;
  }
  posDraft[posSelectedChamp] = {q, r};
  posSelectedChamp = null;
  renderPositionScreen();
}

/* ============ ARRASTAR STACK USER PELA ARENA (fase de posicionamento) ============ */
function onUnitPointerDown(e, cid){
  e.stopPropagation();
  e.preventDefault();
  const startX = e.clientX, startY = e.clientY;
  let started = false;
  function moveCheck(ev){
    if(started) return;
    if(Math.abs(ev.clientX-startX)>6 || Math.abs(ev.clientY-startY)>6){
      started = true;
      window.removeEventListener('pointermove', moveCheck);
      window.removeEventListener('pointerup', upCheck);
      beginUnitDrag(ev, cid);
    }
  }
  function upCheck(){
    window.removeEventListener('pointermove', moveCheck);
    window.removeEventListener('pointerup', upCheck);
    if(!started){
      // foi só um clique — mantém o comportamento original (seleciona, clica no hex depois)
      posSelectedChamp = (posSelectedChamp===cid ? null : cid);
      renderPositionScreen();
    }
  }
  window.addEventListener('pointermove', moveCheck);
  window.addEventListener('pointerup', upCheck, { once:true });
}
let unitDragState = null;
function beginUnitDrag(e, cid){
  const ghost = document.getElementById('unit-drag-ghost');
  ghost.textContent = CHAMPION_CATALOG[cid].name;
  ghost.style.display = 'block';
  ghost.style.left = e.clientX+'px';
  ghost.style.top = e.clientY+'px';
  unitDragState = { cid, hoverHex: null };
  window.addEventListener('pointermove', onUnitDragMove);
  window.addEventListener('pointerup', onUnitDragEnd, { once:true });
}
function onUnitDragMove(e){
  if(!unitDragState) return;
  const ghost = document.getElementById('unit-drag-ghost');
  ghost.style.left = e.clientX+'px';
  ghost.style.top = e.clientY+'px';
  const under = document.elementFromPoint(e.clientX, e.clientY);
  const hexEl = under ? under.closest('polygon') : null;
  const validHex = (hexEl && hexEl.dataset.q!==undefined) ? hexEl : null;
  if(unitDragState.hoverHex && unitDragState.hoverHex !== validHex){
    unitDragState.hoverHex.classList.remove('position-hex-hover');
  }
  if(validHex){ validHex.classList.add('position-hex-hover'); }
  unitDragState.hoverHex = validHex;
}
function onUnitDragEnd(e){
  window.removeEventListener('pointermove', onUnitDragMove);
  if(!unitDragState) return;
  const under = document.elementFromPoint(e.clientX, e.clientY);
  const hexEl = under ? under.closest('polygon') : null;
  document.getElementById('unit-drag-ghost').style.display = 'none';
  if(hexEl) hexEl.classList.remove('position-hex-hover');
  if(hexEl && hexEl.dataset.q!==undefined){
    const q = parseInt(hexEl.dataset.q,10), r = parseInt(hexEl.dataset.r,10);
    if(isZoneHex({q,r}, posSide)){
      const cid = unitDragState.cid;
      const occupantId = Object.keys(posDraft).find(oid => posDraft[oid].q===q && posDraft[oid].r===r);
      const oldPos = posDraft[cid];
      if(occupantId && occupantId!==cid){ posDraft[occupantId] = oldPos; }
      posDraft[cid] = {q, r};
    }
  }
  posSelectedChamp = null;
  unitDragState = null;
  renderPositionScreen();
}

document.getElementById('confirm-position-btn').addEventListener('click', confirmPosition);
document.getElementById('reset-position-btn').addEventListener('click', applyDefaultPositions);

function buildTeams(playerIds1, playerIds2OrEnemies, mode2p, ownedSrc1, ownedSrc2){
  magneticDomain = null;
  units = [];
  let id = 0;
  const src1 = ownedSrc1 || owned;
  const src2 = ownedSrc2 || owned;
  const playerSlots = getPlayerZoneSlots();
  const enemySlots = getEnemyZoneSlots();

  playerIds1.forEach((cid,i)=>{
    const def = CHAMPION_CATALOG[cid];
    const prog = src1[cid] || {level:1, stars:1, itemIds:[]};
    const statOverride = computeUnitStats(def, prog);
    const slot = teamP1Positions[cid] || playerSlots[i] || playerSlots[playerSlots.length-1];
    units.push(makeUnit(id++, 'player', cid, def, prog.level, slot.q, slot.r, statOverride, prog.stars, effectiveItemIds(prog)));
    if(stacksEnabled && !mode2p && cid==='ima') units[units.length-1].special = null;
    units[units.length-1].stance = mode2p ? 'standard' : combatStance(prog.stance);
    units[units.length-1].stanceWait = 0;
  });
  applySecretPassives(units.filter(u=>u.team==='player'));
  if(stacksEnabled && !mode2p) applyFerromagneticBond(units);

  if(mode2p){
    playerIds2OrEnemies.forEach((cid,i)=>{
      const def = CHAMPION_CATALOG[cid];
      const prog = src2[cid] || {level:1, stars:1, itemIds:[]};
      const statOverride = computeUnitStats(def, prog);
      const slot = teamP2Positions[cid] || enemySlots[i] || enemySlots[enemySlots.length-1];
      units.push(makeUnit(id++, 'enemy', cid, def, prog.level, slot.q, slot.r, statOverride, prog.stars, effectiveItemIds(prog)));
    });
    applySecretPassives(units.filter(u=>u.team==='enemy'));
  } else {
    playerIds2OrEnemies.forEach((cid,i)=>{
      const def = ENEMY_CATALOG[cid];
      units.push(makeUnit(id++, 'enemy', cid, def, 1, enemySlots[i].q, enemySlots[i].r));
    });
  }
}

function applyFerromagneticBond(side){
  const ima = side.find(unit=>unit.champId==='ima');
  const ferrha = side.find(unit=>unit.champId==='ferrha');
  if(!ima || !ferrha || ima.__polishFerrhaBond) return;
  // The legacy tick uses these same flags, so it cannot apply the bonus twice.
  ima.__polishFerrhaBond = true;
  ferrha.__polishImaBond = true;
  const previousMax = ima.maxhp;
  ima.maxhp = Math.round(previousMax*1.15);
  ima.hp += ima.maxhp-previousMax;
  ima.atk = Math.round(ima.atk*1.25);
  ima.speed = Math.round(ima.speed*1.18*100)/100;
  ferrha.dmgReduction = Math.min(.80,(ferrha.dmgReduction||0)+.08);
  log('Vínculo Ferromagnético: atributos ativos · três Domínios por onda.', 'hl');
}

// Passivas secretas entre duplas específicas — como as unidades são recriadas do zero a cada
// rodada/formação de time, isso já "desativa sozinho" se o jogador tirar alguém do time (a
// próxima vez que buildTeams rodar, a dupla simplesmente não vai mais estar junta).
function applySecretPassives(sideUnits){
  const jedegar = sideUnits.find(u=>u.champId==='jedegar');
  const terrus = sideUnits.find(u=>u.champId==='terrus');
  if(jedegar && terrus){
    jedegar.jedegarSecretBonus = true;
    terrus.dmgReduction = Math.min(0.75, (terrus.dmgReduction||0) + 0.10);
    log('✨ Jedegar e Terrus têm uma passiva secreta!', 'hl');
  }
  const shava = sideUnits.find(u=>u.champId==='shava');
  const kael = sideUnits.find(u=>u.champId==='kael');
  if(shava && kael){
    shava.shavaSecretBonus = true;
    shava.hp = Math.round(shava.hp*1.10); shava.maxhp = shava.hp;
    kael.shavaSecretBonus = true;
    kael.hp = Math.round(kael.hp*1.10); kael.maxhp = kael.hp;
    log('✨ Shava e Kael têm uma passiva secreta!', 'hl');
  }
}

let currentEnemyCount = 3; // cresce sem limite depois da onda 5, reseta a cada nova run
let lastWaveEvent = 'none'; // 'boost' | 'grow' | 'none' — setado por randomEnemyWave, lido por logReinforcements

function waveAtkBonus(waveNum){
  if(waveNum<=10) return 0.5*(waveNum-1);
  const base = 0.5*9; // valor acumulado até a onda 10, sem salto na transição
  const extra = waveNum-10;
  return base + 0.5*extra + 0.05*extra*extra; // depois da onda 10 acelera aos poucos, sem pulo
}
function waveHpScale(waveNum){
  if(waveNum<=4) return 0.5 + 0.1*(waveNum-1); // ondas 1-4: praticamente impossível de perder, pra poder juntar moeda pro chefe
  if(waveNum<=10) return 1 + 0.1*(waveNum-1);
  const base = 1 + 0.1*9;
  const extra = waveNum-10;
  return base + 0.1*extra + 0.01*extra*extra;
}

const ENEMY_CYCLIC_SPECIALS = {
  lanca:{name:'Lança',range:'melee'},
  perfuro:{name:'Perfuração',range:'ranged'},
  rajada:{name:'Rajada',range:'ranged'},
  congelamento:{name:'Congelamento',range:'any'},
  cura:{name:'Cura',range:'any'}
};

function planEnemySpecials(picks, waveNum, enabled=enemySpecialsEnabled){
  if(!enabled || waveNum<6) return picks;
  const eligible = picks.filter(pick=>!pick.isBoss && !pick.isDisciple);
  if(!eligible.length) return picks;
  const rate = waveNum<=10 ? .1 : waveNum<=20 ? .2 : waveNum<=30 ? .3 : waveNum<=50 ? .4 : .5;
  const quota = Math.max(1,Math.ceil(eligible.length*rate));
  const slots = eligible.filter(pick=>!pick.scaled.special && !pick.borrowedChampPower);
  const categories = [slots.filter(pick=>pick.scaled.range<=1),slots.filter(pick=>pick.scaled.range>1)];
  const remaining = Math.min(slots.length,Math.max(0,quota-eligible.filter(pick=>pick.scaled.special).length));
  for(let index=0;index<remaining;index++){
    const primary = categories[index%categories.length];
    const group = primary.length ? primary : categories.find(category=>category.length);
    // Select near successive proportional positions, while rotating eligible categories.
    const position = Math.min(group.length-1,Math.floor((index+.5)*group.length/remaining));
    const [pick] = group.splice(position,1);
    const range = pick.scaled.range>1 ? 'ranged' : 'melee';
    const compatible = Object.entries(ENEMY_CYCLIC_SPECIALS)
      .filter(([,special])=>special.range==='any' || special.range===range)
      .map(([id])=>id);
    const special = compatible[index%compatible.length];
    pick.scaled.special = special;
    pick.experimentalSpecial = special;
  }
  return picks;
}

function applyEnemySpecialPlan(unit, pick){
  if(!pick.experimentalSpecial) return;
  unit.special = pick.experimentalSpecial;
  unit.experimentalSpecial = pick.experimentalSpecial;
  unit.specialTelemetry = {activations:0, healing:0, control:[]};
}

function recordEnemySpecial(unit){
  if(!unit.specialTelemetry) return;
  unit.specialTelemetry.activations++;
  log(`${unit.name} ativa ${ENEMY_CYCLIC_SPECIALS[unit.experimentalSpecial].name}.`,'sys');
}

function enemySpecialReport(planned){
  return {
    planned:planned.filter(pick=>pick.experimentalSpecial).length,
    introduced:units.filter(unit=>unit.specialTelemetry).map(unit=>({
      id:unit.id, enemy:unit.champId, skill:unit.experimentalSpecial, ...unit.specialTelemetry
    }))
  };
}

// Experimental schedule. Boss and disciple waves keep the regular generator.
function campaignInvasion(waveNum){
  if(!unifiedCampaign || invasionQaEnabled || isBossWave || waveNum<6 || waveNum%5!==1) return null;
  if(waveNum<16) return {total:6,cap:3};
  if(waveNum<31) return {total:10,cap:4};
  return {total:14,cap:6};
}

function randomEnemyWave(waveNum, invasionPlan=null){
  const keys = Object.keys(ENEMY_CATALOG).filter(k=>k!=='eco_rachadura'); // exclusivo da onda 60, nunca sorteado à toa
  let count, boostThisWave;
  lastWaveEvent = 'none';

  if(waveNum===60){
    lastWaveEvent = 'boss';
    const expansionMultBoss = 1 + teamExpansionTier*0.12;
    const hp = Math.round(40000*expansionMultBoss);
    const atk = Math.round(55*expansionMultBoss);
    return [{key:'eco_rachadura', boosted:false, isBoss:true, isWave60Boss:true, scaled:{hp, atk, range:2, speed:0.85, stars:1, special:null}}];
  }

  if(isBossWave){
    const doubleBoss = waveNum>30 && Math.random()<0.5; // subiu de 30% pra 50%
    const bossCount = doubleBoss ? 2 : 1;
    lastWaveEvent = 'boss';
    const results = [];
    for(let bi=0; bi<bossCount; bi++){
      const k = keys[Math.floor(Math.random()*keys.length)];
      const base = ENEMY_CATALOG[k];
      const scale = 1 + 0.12*waveNum;
      let bossMult;
      if(waveNum===5) bossMult = {hp:0.7, atk:0.4, stars:1}; // primeiro chefe: bem fraco de propósito, dá pra passar com qualquer time
      else if(waveNum<=15) bossMult = {hp:3.2, atk:1.5, stars:2};
      else if(Math.random()<0.35) bossMult = {hp:5.5, atk:2.4, stars:4}; // chance de vir MUITO mais forte
      else bossMult = {hp:4.2, atk:1.9, stars:3};
      let bossSpecial = base.special || null;
      let borrowedPower = null;
      let borrowedChampPower = null;
      if(waveNum>15){
        // depois da onda 15, o chefe sempre vem com uma habilidade cíclica emprestada de algum Stack User
        const SU_POWERS = ['lanca','ima','perfuro','rajada','furia','couraca','explosao','chuva','congelamento'];
        borrowedPower = SU_POWERS[Math.floor(Math.random()*SU_POWERS.length)];
        bossSpecial = borrowedPower;
      }
      if(waveNum>25){
        // depois da onda 25, chance extra de vir TAMBÉM com uma passiva de personagem (menos a cura da Glacia, inútil pra um chefe sozinho)
        const CHAMP_POWERS = ['kael','ferrha','terrus','raio'];
        const champPowerChance = 0.5;
        if(Math.random() < champPowerChance){
          borrowedChampPower = CHAMP_POWERS[Math.floor(Math.random()*CHAMP_POWERS.length)];
        }
      }
      const expansionMultBoss = 1 + teamExpansionTier*0.12;
      // quando vêm dois juntos, cada um fica um pouco mais fraco individualmente — senão dobra a dificuldade de vez
      const dualPenalty = doubleBoss ? 0.75 : 1;
      results.push({key:k, boosted:false, isBoss:true, isDualBoss:doubleBoss, borrowedPower, borrowedChampPower, scaled:{...base, hp:Math.round(base.hp*bossMult.hp*scale*expansionMultBoss*dualPenalty), atk:Math.round(base.atk*bossMult.atk*scale*expansionMultBoss*dualPenalty), stars:bossMult.stars, special:bossSpecial}});
      // discípulos: o chefe pode nascer com 2-3 inimigos fracos protegendo ele, senão o time foca e mata rápido demais
      if(waveNum>15 && Math.random()<0.55){
        const discipleCount = 2 + Math.floor(Math.random()*2);
        for(let d=0; d<discipleCount; d++){
          const dk = keys[Math.floor(Math.random()*keys.length)];
          const dbase = ENEMY_CATALOG[dk];
          results.push({key:dk, boosted:false, isBoss:false, isDisciple:true, scaled:{...dbase, hp:Math.round(dbase.hp*0.4*scale), atk:Math.round(dbase.atk*0.5*scale), stars:1, special:null}});
        }
      }
    }
    return results;
  }

  if(waveNum <= 5){
    // ondas 1-4: sempre só 2 inimigos fracos, sem reforço — praticamente impossível de perder até aqui
    const addExtraEnemy = waveNum>4 && waveNum%4===0 && Math.random()<0.5;
    count = waveNum<=4 ? 2 : (addExtraEnemy ? 4 : 3);
    boostThisWave = (waveNum>4 && waveNum%4===0 && !addExtraEnemy);
    currentEnemyCount = count;
    if(addExtraEnemy) lastWaveEvent = 'grow';
    else if(boostThisWave) lastWaveEvent = 'boost';
  } else {
    // depois da onda 5: sem limite de 3-4 — toda rodada rola entre fortalecer OU somar mais um inimigo
    if(Math.random() < 0.4){
      boostThisWave = true; // 40%: fortalece um inimigo (mais dano), quantidade não muda
      count = currentEnemyCount;
      lastWaveEvent = 'boost';
    } else {
      boostThisWave = false; // 60%: aparece mais um inimigo
      currentEnemyCount = Math.min(currentEnemyCount + 1, 11 + teamExpansionTier*2);
      count = currentEnemyCount;
      lastWaveEvent = 'grow';
    }
  }

  const picks = [];
  for(let i=0;i<(invasionPlan?.total ?? count);i++) picks.push(keys[Math.floor(Math.random()*keys.length)]);
  const boostIndex = boostThisWave ? Math.floor(Math.random()*picks.length) : -1;
  const starChance = waveNum<=4 ? 0 : (waveNum>30 ? 0.55 : (waveNum>15 ? 0.35 : 0.20));
  const starRollIndex = Math.random()<starChance ? Math.floor(Math.random()*picks.length) : -1;
  const threeStarChance = waveNum>30 ? 0.75 : (waveNum>15 ? 0.4 : 0); // depois da onda 30, MUITO mais chance de vir 3 estrelas
  const starRollLevel = (waveNum>15 && Math.random()<threeStarChance) ? 3 : 2;
  const SU_POWERS_POOL = ['lanca','ima','perfuro','rajada','furia','couraca','explosao','chuva','congelamento'];
  const CHAMP_POWERS_POOL = ['kael','ferrha','terrus','raio'];
  return planEnemySpecials(picks.map((k,i)=>{
    const base = ENEMY_CATALOG[k];
    // Onda 1 é bem mais fraca (20% do dano base e 65% da vida); depois disso o dano sobe aos poucos,
    // e a partir da onda 10 acelera de leve e sem saltos pra não ficar fraco demais no longo prazo.
    const easyFactor = waveNum<=4 ? (0.12 + 0.03*(waveNum-1)) : 0.35;
    const easyAtk = base.atk * easyFactor;
    let scaledAtk = Math.round((easyAtk + waveAtkBonus(waveNum)) * 10) / 10;
    let hpScale = waveHpScale(waveNum);
    if(teamExpansionTier>0){
      // time expandido enfrenta inimigos proporcionalmente mais fortes, não só mais numerosos
      const expansionMult = 1 + teamExpansionTier*0.12;
      scaledAtk = Math.round(scaledAtk*expansionMult*10)/10;
      hpScale *= expansionMult;
    }
    if(i===boostIndex){ scaledAtk = Math.round(scaledAtk*1.4*10)/10; hpScale *= 1.3; }
    const hasStarRoll = i===starRollIndex;
    const enemyStars = hasStarRoll ? starRollLevel : 1;
    if(hasStarRoll){
      const mult = enemyStars===3 ? {atk:1.5, hp:1.65} : {atk:1.25, hp:1.3};
      scaledAtk = Math.round(scaledAtk*mult.atk*10)/10; hpScale *= mult.hp;
    }
    // inimigos com 2-3 estrelas também podem vir com poder emprestado, igual os chefes — chance maior a partir da onda 15
    let enemySpecial = hasStarRoll ? (base.special || null) : null;
    let enemyBorrowedChampPower = null;
    if(hasStarRoll){
      const borrowChance = waveNum>15 ? 0.6 : 0.25;
      if(Math.random() < borrowChance){
        enemySpecial = SU_POWERS_POOL[Math.floor(Math.random()*SU_POWERS_POOL.length)];
      }
      if(waveNum>30 && enemyStars===3 && Math.random()<0.35){
        enemyBorrowedChampPower = CHAMP_POWERS_POOL[Math.floor(Math.random()*CHAMP_POWERS_POOL.length)];
      }
    }
    return {
      key:k, boosted:i===boostIndex, twoStar:hasStarRoll, borrowedChampPower:enemyBorrowedChampPower,
      scaled:{...base, hp:Math.round(base.hp*hpScale), atk:scaledAtk, stars:enemyStars, special:enemySpecial}
    };
  }),waveNum);
}

function startPveRun(){
  ruptureState = {version:1,status:'idle'};
  setMenuLocked(true);
  document.getElementById('quit-battle-btn').style.display = 'none';
  document.getElementById('view-summary-btn').style.display = 'none';
  matchStats = {};
  waveReports = [];
  inMatch = true;
  currentEnemyCount = 3;
  activeBlessings = [];
  jedegarProgress = {};
  matchAchievements = new Set();
  bossDefeatCount = 0;
  bossCountedThisWave = false;
  interactionFiredThisRound = false;
  pendingBlessingChoice = false;
  extraSlotChampIds = [];
  document.getElementById('blessing-overlay').classList.remove('show');
  banterNextRoundPve = {};
  if(arenaExpanded){ arenaExpanded = false; RADIUS = 4; regenerateAllHexes(); }
  setupArenaForRound(1);
  scheduleNextFracture(performance.now());
  document.getElementById('roundinfo').textContent = `Onda 1 — ${BIOME_LABELS[currentBiome]} — ${WEATHER_LABELS[currentWeather]}`;
  resetRoundTracking();
  const wavePicks = randomEnemyWave(1);
  ENEMY_TEMP = {}; wavePicks.forEach(w=>ENEMY_TEMP[w.key]=w.scaled);
  logHistory = [];
  startNewWaveLog(1);
  invasion = null;
  if(invasionQaEnabled){
    const keys = enemySpecialsEnabled || invasionFixture || stackLab ? ['ktul','sylv'] : ['ktul'];
    const plan = Array.from({length:50},(_,index)=>{
      const key = keys[index%keys.length];
      return {key,scaled:{...ENEMY_CATALOG[key],special:null}};
    });
    const requestedWave = Math.trunc(Number(invasionQaParams.get('specialWave')));
    const distributionWave = Math.min(60,Math.max(1,requestedWave || 20));
    invasion = {total:plan.length,spawned:0,cap:invasionQaCap,plan:planEnemySpecials(plan,distributionWave,enemySpecialsEnabled || !!stackLab)};
    if(enemySpecialsEnabled && (invasionFixture==='heal' || invasionFixture==='heal-full')){
      const assigned = plan.find(pick=>pick.experimentalSpecial);
      if(assigned && assigned!==plan[0]){
        delete assigned.experimentalSpecial;
        assigned.scaled.special = null;
      }
      plan[0].experimentalSpecial = 'cura';
    }

    buildTeams(teamP1, [], false);
    if((stackLab==='ima'||stackLab==='imaSolo') && invasionFixture==='domain'){
      const ima = units.find(unit=>unit.champId==='ima');
      ima.atk = 100;
      ima.actionTimer = 60000;
      for(const ally of units.filter(unit=>unit!==ima)) ally.actionTimer = 60000;
    }
    if(STACK_LAB_TEAMS[stackLab]){
      Object.assign(plan[0],{experimentalSpecial:'congelamento'});
      Object.assign(plan[1],{experimentalSpecial:'perfuro'});
    }
    fillInvasion();
    configureCharacterLab();
    if(stackLab==='nymara' || stackLab==='combined'){
      const ally = units.find(unit=>unit.team==='player' && unit.champId!=='nymara');
      if(ally) applyCC(ally,1600,'gelo',units.find(unit=>unit.team==='enemy'),'freeze');
    }
    if(invasionFixture==='win'){
      for(const unit of units.filter(unit=>unit.team==='player')){
        unit.hp = unit.maxhp = 5000;
        unit.atk = 100;
      }
    }
    log('Cenário QA de invasão: 50 inimigos, limite '+invasion.cap+' simultâneos.', 'sys');
  } else {
    buildTeams(teamP1, wavePicks.map(w=>w.key), false);
    applyTempEnemyStats(wavePicks);
  }
  log(`Onda 1 iniciada!`, 'sys');
  logReinforcements(wavePicks, 1);
  checkDuoBanter(teamP1, banterNextRoundPve, wave);
  document.getElementById('nav-battle-btn').style.display = 'inline-block';
  showScreen('battle');
  startBattleLoopIfNeeded();
  battleActive = true;
  startBattleMusic();
  document.getElementById('banner').style.display='none';
  document.getElementById('banner').className='';
  if(!hasSeenBattleTutorial){
    hasSeenBattleTutorial = true;
    setTimeout(()=> startGuidedTutorial(TUTORIAL_STEPS_BATTLE), 400);
  }
  lastWonWave = 0;
}
const BORROWED_POWER_NAMES = {
  lanca: 'lança da Ferrha', ima: 'magnetização da Ímã', perfuro: 'perfuração da Voss', rajada: 'rajada da Nyx',
  furia: 'fúria cíclica da Pyra/Kael', couraca: 'couraça do Terrus', explosao: 'explosão da Pyra', chuva: 'chuva de flechas da Zeph', congelamento: 'congelamento da Gélida/Frosk',
};
const BORROWED_CHAMP_POWER_NAMES = {
  kael: 'frenesi do Kael', ferrha: 'barreira de ferro da Ferrha', terrus: 'Pele de Pedra do Terrus', raio: 'combo relâmpago do Raio',
};
function logReinforcements(wavePicks, waveNum){
  if(lastWaveEvent==='boss'){
    const bosses = wavePicks.filter(w=>w.isBoss);
    const disciples = wavePicks.filter(w=>w.isDisciple);
    if(bosses.length>=2){
      log(`⚠️⚠️ DOIS CHEFES na mesma onda! ${bosses.map(w=>ENEMY_CATALOG[w.key].name).join(' e ')} apareceram bem mais fortes.`, 'hl');
    } else {
      log(`⚠ Onda de chefe! ${ENEMY_CATALOG[bosses[0].key].name} apareceu bem mais forte${bosses[0].scaled.stars>=4?' — E COM 4 ESTRELAS!':''}.`, 'hl');
    }
    if(disciples.length>0){
      log(`🗡️ O chefe não veio sozinho — ${disciples.length} inimigos vieram protegendo!`, 'hl');
    }
    bosses.forEach(w=>{
      if(w.borrowedPower){
        log(`🌀 ${ENEMY_CATALOG[w.key].name} veio com uma habilidade emprestada: ${BORROWED_POWER_NAMES[w.borrowedPower] || w.borrowedPower}!`, 'hl');
        if(w.borrowedChampPower){
          log(`⚠ E também com uma passiva rara: ${BORROWED_CHAMP_POWER_NAMES[w.borrowedChampPower]}! Chefe em dobro.`, 'hl');
        }
      }
    });
  } else if(lastWaveEvent==='grow'){
    log(`Reforço da rodada ${waveNum}: um inimigo extra entrou na batalha! (total: ${wavePicks.length})`, 'sys');
  } else if(lastWaveEvent==='boost'){
    const boosted = wavePicks.find(w=>w.boosted);
    if(boosted) log(`Reforço da rodada ${waveNum}: ${ENEMY_CATALOG[boosted.key].name} ficou mais forte!`, 'sys');
  }
  const twoStar = wavePicks.find(w=>w.twoStar);
  if(twoStar){
    log(`${'★'.repeat(twoStar.scaled.stars)} ${ENEMY_CATALOG[twoStar.key].name} apareceu com ${twoStar.scaled.stars} estrelas — vai usar habilidade!`, 'hl');
    if(twoStar.scaled.special) log(`🌀 Poder emprestado: ${BORROWED_POWER_NAMES[twoStar.scaled.special] || twoStar.scaled.special}.`, 'hl');
    if(twoStar.borrowedChampPower) log(`⚠ E também uma passiva rara: ${BORROWED_CHAMP_POWER_NAMES[twoStar.borrowedChampPower]}!`, 'hl');
  }
}
let corruptedIdCounter = 90000;
// Criaturas neutras que emergem da Rachadura depois da onda 15 — atacam jogador E inimigos, sem lado nenhum.
// Como team:'corrupted' é diferente tanto de 'player' quanto de 'enemy', o sistema normal de alvo
// (que já escolhe qualquer unidade de time diferente) já faz elas brigarem com todo mundo sozinho.
function applyRuptureCurse(unit){
  if(ruptureState.curse!==RUPTURE_CURSE || unit.ruptureCursed || unit.team==='player' || unit.element!=='corrupted') return;
  unit.hp *= RUPTURE_CURSE_MULTIPLIERS.hp;
  unit.maxhp *= RUPTURE_CURSE_MULTIPLIERS.hp;
  unit.atk *= RUPTURE_CURSE_MULTIPLIERS.attack;
  unit.ruptureAttackSpeed = RUPTURE_CURSE_MULTIPLIERS.attackSpeed;
  unit.ruptureCursed = true;
}

function spawnCorruptedCreatures(waveNum,fixtureCount=0){
  if(waveNum<=15 && !fixtureCount) return;
  const count = fixtureCount || Math.min(8, Math.floor((waveNum-14)/1.5));
  if(count<=0) return;
  const occ = occupiedMap();
  let centerHexes = allHexes.filter(h=>Math.abs(h.q)<=2 && !isBlockedTile(h) && occ[hexKey(h)]===undefined);
  const now = performance.now();
  let spawned = 0;
  for(let i=0;i<count;i++){
    if(centerHexes.length===0) break;
    const idx = Math.floor(Math.random()*centerHexes.length);
    const h = centerHexes.splice(idx,1)[0];
    const waveScale = 1 + Math.max(0,waveNum-15)*0.06;
    // hordas: morrem rápido (menos vida), mas causam bastante dano — e explodem ao morrer
    const statOverride = { hp: Math.round(85*waveScale), atk: Math.round(23*waveScale), range: 1, speed: 1.1, dmgReduction: 0 };
    const def = {name:'Devorador', element:'corrupted', hp:statOverride.hp, atk:statOverride.atk, range:1, speed:1.1};
    const u = makeUnit(corruptedIdCounter++, 'corrupted', 'devorador', def, 1, h.q, h.r, statOverride, 1, []);
    applyRuptureCurse(u);
    u.spawnPortalUntil = now + 900;
    u.actionTimer = 900; // fica "emergindo" do portal antes de poder agir
    units.push(u);
    occ[hexKey(h)] = u.id;
    spawned++;
  }
  if(spawned>0){
    log(`🌀 ${spawned} criatura${spawned>1?'s':''} corrompida${spawned>1?'s':''} emerge${spawned>1?'m':''} da Rachadura — ataca todo mundo, sem lado nenhum!`, 'hl');
    triggerScreenShake(6, 300);
  }
}

let ENEMY_TEMP = {};
let plannedSpecialPicks = [];
function applyTempEnemyStats(wavePicks){
  plannedSpecialPicks = wavePicks;
  wavePicks.forEach((w,i)=>{
    const u = units.filter(x=>x.team==='enemy')[i];
    if(u){
      u.hp = w.scaled.hp; u.maxhp = w.scaled.hp; u.atk = w.scaled.atk; u.isBoss = !!w.isBoss;
      u.stars = w.scaled.stars || 1;
      u.special = w.scaled.special || null;
      applyEnemySpecialPlan(u,w);
      u.borrowedChampPower = w.borrowedChampPower || null;
      u.isDisciple = !!w.isDisciple;
      u.isWave60Boss = !!w.isWave60Boss;
      applyRuptureCurse(u);
      if(u.isWave60Boss){
        const now = performance.now();
        u.ecoBlastAt = now + 3000;
        u.ecoSummonAt = now + 5000;
      }
    }
  });
}

function startPvpRound(){
  setMenuLocked(true);
  document.getElementById('quit-battle-btn').style.display = 'block';
  inMatch = true;
  savePvpCoins();
  scheduleNextFracture(performance.now());
  startNewWaveLog(pvpRound);
  buildTeams(teamP1, teamP2, true, pvpP1.owned, pvpP2.owned);
  document.getElementById('roundinfo').textContent = `Rodada ${pvpRound} — Jogador 1 (esq.) vs Jogador 2 (dir.) — ${BIOME_LABELS[currentBiome]} — ${WEATHER_LABELS[currentWeather]}`;
  log(`Rodada ${pvpRound} iniciada!`, 'sys');
  checkDuoBanter(teamP1, banterNextRoundP1, pvpRound);
  checkDuoBanter(teamP2, banterNextRoundP2, pvpRound);
  document.getElementById('nav-battle-btn').style.display = 'inline-block';
  showScreen('battle');
  startBattleLoopIfNeeded();
  battleActive = true;
  startBattleMusic();
  document.getElementById('banner').style.display='none';
  document.getElementById('banner').className='';
}

function startPvpPrep(who, thenFn){
  loadPvpPlayer(who);
  setNavLocked(false);
  const gain = 15 + pvpRound*5;
  coins += gain;
  savePvpCoins();
  updateCoinBadge();
  const label = who==='p1' ? 'Jogador 1' : 'Jogador 2';
  log(`${label} ganhou +${gain} moedas pra se preparar.`, 'sys');

  const overlay = document.getElementById('prep-overlay');
  const timerEl = document.getElementById('prep-timer');
  document.querySelector('#prep-overlay h3').textContent = `Vez do ${label} se preparar`;
  document.getElementById('prep-stats').innerHTML = '';
  overlay.style.display = 'flex';
  let t = 15;
  timerEl.textContent = t;
  let paused = false;
  const readLogBtn = document.getElementById('read-log-btn');
  readLogBtn.textContent = 'Ler registro';
  function tick(){
    if(paused) return;
    t--;
    timerEl.textContent = t;
    if(t<=0){ overlay.style.display='none'; thenFn(); return; }
    prepTimerHandle = setTimeout(tick, 1000);
  }
  prepTimerHandle = setTimeout(tick, 1000);
  document.getElementById('skip-prep-btn').onclick = ()=>{ clearTimeout(prepTimerHandle); overlay.style.display='none'; thenFn(); };
  readLogBtn.onclick = ()=>{
    paused = !paused;
    if(paused){
      clearTimeout(prepTimerHandle);
      readLogBtn.textContent = 'Continuar preparo';
    } else {
      readLogBtn.textContent = 'Ler registro';
      prepTimerHandle = setTimeout(tick, 1000);
    }
  };
}

function endPvpRoundAndContinue(){
  pvpRound++;
  setupArenaForRound(pvpRound);
  showHandoff('Jogador 1', ()=>{
    startPvpPrep('p1', ()=>{
      const defaultSlotsP1 = getPlayerZoneSlots();
      openPositionSelect(teamP1, 'left', defaultSlotsP1, `Jogador 1 — reorganize seu time (Rodada ${pvpRound})`, (positions)=>{
        teamP1Positions = positions;
        showHandoff('Jogador 2', ()=>{
          startPvpPrep('p2', ()=>{
            const defaultSlotsP2 = getEnemyZoneSlots();
            openPositionSelect(teamP2, 'right', defaultSlotsP2, `Jogador 2 — reorganize seu time (Rodada ${pvpRound})`, (positions2)=>{
              teamP2Positions = positions2;
              startPvpRound();
            }, 10, teamP2Positions);
          });
        });
      }, 10, teamP1Positions);
    });
  });
}

/* ============ SALVAR / CONTINUAR PARTIDA (Contra Bot) ============ */
// Salva só em pontos seguros (início de cada onda) — não tenta gravar o estado vivo de uma luta em andamento.
const SAVE_KEY = experimentalStorageKey('ferroLancaExperimentalSave_v1');
const PREP_SAVE_KEY = experimentalStorageKey('ferroLancaExperimentalPrep_v2');
let safePrep = false;
let lastWonWave = 0;
window.addEventListener('pagehide', ()=>saveGameSnapshot());

function saveGameSnapshot(){
  if(mode!=='pve' || !safePrep || invasionQaEnabled) return;
  const snapshot = {
    wave: lastWonWave + 1, lastWonWave, teamP1, owned, coins, itemInventory, teamP1Positions,
    currentStarterChamp, totalCoinsThisRun, bestWaveEver, arenaExpanded, RADIUS, teamExpansionTier,
    activeBlessings, bossDefeatCount, extraSlotChampIds, matchStats, waveReports,
    ruptureState,
    currentEnemyCount, jedegarProgress, banterNextRoundPve,
    newcomerChamps:[...newcomerChamps], activeXpDebuffs,
    pendingXpDebuffChamp, matchAchievements:[...matchAchievements],
  };
  try{ localStorage.setItem(PREP_SAVE_KEY, JSON.stringify(snapshot)); }catch(e){}
}

// These tokens were saved by main's late-game module. The module registers their
// definitions asynchronously, after the continue card first checks storage.
const LEGACY_BLESSING_IDS = [
  'sede_forja','vidro_vivo','ultimo_de_pe','aposta_rachadura','tempestade_caotica','sangue_no_chao',
  'ritmo_quebrado','pacto_gigante','forge_atk','forge_hp','forge_speed','forge_wild','forge_wild_atk',
  'forge_wild_hp','forge_wild_speed','forge_wild_enemy','blessing_reroll_spent','rupture_sem_freio',
  'rupture_fome','rupture_titas','rupture_ouro_maldito','rupture_instavel','rupture_ultimo'
];
function snapshotCatalogs(){
  return {
    items:ITEM_CATALOG, achievements:ACHIEVEMENTS, enemies:ENEMY_CATALOG, specials:ENEMY_CYCLIC_SPECIALS,
    stances:COMBAT_STANCES, blessings:{...Object.fromEntries(LEGACY_BLESSING_IDS.map(id=>[id,true])),...BLESSINGS}
  };
}

function loadGameSnapshot(){
  try{
    if(invasionQaEnabled) return null;
    const catalogs = snapshotCatalogs();
    if(officialDistribution) window.FerroSaveCompat.migrateOfficialSnapshot(localStorage,CHAMPION_CATALOG,catalogs);
    return window.FerroSaveCompat.decode(localStorage.getItem(PREP_SAVE_KEY),CHAMPION_CATALOG,catalogs);
  }catch(error){
    console.warn('Preparação não carregada; os dados de origem foram preservados.',error);
    return null;
  }
}

function clearGameSnapshot(){
  safePrep = false;
  if(invasionQaEnabled) return;
  try{ localStorage.removeItem(PREP_SAVE_KEY); localStorage.removeItem(SAVE_KEY); }catch(e){}
  refreshContinueCard();
}

function refreshContinueCard(){
  const card = document.getElementById('mode-continue');
  const snap = loadGameSnapshot();
  if(snap){
    card.style.display = 'block';
    document.getElementById('continue-summary').textContent =
      `Onda ${snap.wave} · ${snap.teamP1.length} Stack User${snap.teamP1.length>1?'s':''} · ${snap.coins} moedas`;
  } else {
    card.style.display = 'none';
  }
}

function resumeSavedGame(){
  const snap = loadGameSnapshot();
  if(!snap) return;
  const equipment = [...Object.keys(snap.itemInventory),...Object.values(snap.owned).flatMap(progress=>progress.itemIds.filter(Boolean))];
  if(equipment.some(id=>!Object.hasOwn(ITEM_CATALOG,id))){
    showAppToast('Esta preparação usa equipamentos indisponíveis. O save foi mantido.',7000);
    return;
  }
  if(typeof window.stopIntroMusic === 'function') window.stopIntroMusic();
  mode = 'pve'; testMode = false; TEAM_MAX = 3;
  wave = snap.wave;
  lastWonWave = snap.lastWonWave;
  ruptureState = snap.ruptureState?.version===1 ? snap.ruptureState : {version:1,status:'idle'};
  safePrep = true;
  currentEnemyCount = snap.currentEnemyCount ?? 3;
  jedegarProgress = snap.jedegarProgress || {};
  banterNextRoundPve = snap.banterNextRoundPve || {};
  newcomerChamps = new Set(snap.newcomerChamps || []);
  activeXpDebuffs = snap.pendingXpDebuffChamp ? [snap.pendingXpDebuffChamp] : snap.activeXpDebuffs || [];
  pendingXpDebuffChamp = null;
  matchAchievements = new Set(snap.matchAchievements || []);
  teamP1 = snap.teamP1;
  owned = snap.owned;
  coins = snap.coins;
  itemInventory = snap.itemInventory;
  teamP1Positions = snap.teamP1Positions || {};
  currentStarterChamp = snap.currentStarterChamp || 'ferrha';
  totalCoinsThisRun = snap.totalCoinsThisRun || 0;
  teamExpansionTier = snap.teamExpansionTier || 0;
  activeBlessings = snap.activeBlessings || [];
  bossDefeatCount = snap.bossDefeatCount || 0;
  extraSlotChampIds = snap.extraSlotChampIds || [];
  bossCountedThisWave = false;
  interactionFiredThisRound = false;
  pendingBlessingChoice = false;
  if(snap.bestWaveEver > bestWaveEver) bestWaveEver = snap.bestWaveEver;
  if(arenaExpanded !== !!snap.arenaExpanded || RADIUS !== (snap.RADIUS||4)){
    arenaExpanded = !!snap.arenaExpanded;
    RADIUS = snap.RADIUS || 4;
    regenerateAllHexes();
  }
  inMatch = true;
  document.getElementById('nav-battle-btn').style.display = 'inline-block';
  updateCoinBadge();
  updateBestWaveDisplay();
  document.getElementById('quit-battle-btn').style.display = 'none';
  document.getElementById('view-summary-btn').style.display = 'none';
  matchStats = snap.matchStats || {};
  waveReports = snap.waveReports || [];
  setupArenaForRound(wave);
  scheduleNextFracture(performance.now());
  document.getElementById('roundinfo').textContent = `Onda ${wave} — ${BIOME_LABELS[currentBiome]} — ${WEATHER_LABELS[currentWeather]}`;
  if(ruptureEnabled && ruptureState.status==='pending'){
    showRuptureDecision();
    return;
  }
  const defaultSlots = getPlayerZoneSlots();
  openPositionSelect(teamP1, 'left', defaultSlots, `Continuando de onde parou (Onda ${wave})`, (positions)=>{
    teamP1Positions = positions;
    finishPrepContinue();
  }, null, teamP1Positions);
}

document.getElementById('mode-continue').addEventListener('click', resumeSavedGame);

function hardResetProgress(){
  coins = 120;
  owned = {};
  owned[currentStarterChamp] = {stars:1, copies:0, level:1, xp:0, itemIds:[]};
  itemInventory = {};
  teamP1Positions = {};
  teamP2Positions = {};
  teamExpansionTier = 0;
  updateCoinBadge();
}

function quitToMenu(){
  if(mode==='pve') checkWaveRecord(wave);
  actuallyQuitToMenu();
}
function actuallyQuitToMenu(){
  stopBattleMusic();
  if(mode==='pve' && wave > bestWaveEver){ bestWaveEver = wave; updateBestWaveDisplay(); }
  if(mode==='pve') checkWaveRecord(wave);
  battleActive = false;
  inMatch = false;
  mode = null;
  setMenuLocked(false);
  clearTimeout(prepTimerHandle);
  document.getElementById('prep-overlay').style.display='none';
  document.getElementById('nav-battle-btn').style.display = 'none';
  hardResetProgress();
  clearGameSnapshot();
  pvpP1 = null; pvpP2 = null; activePvpPlayer = null; pvpRound = 1;
  showScreen('menu');
}
document.getElementById('quit-battle-btn').addEventListener('click', quitToMenu);
document.getElementById('summary-back-btn').addEventListener('click', quitToMenu);
document.getElementById('view-summary-btn').addEventListener('click', ()=>{
  renderMatchSummary();
  showScreen('summary');
});

function buildMatchReport(result='defeat'){
  const ranking = Object.entries(matchStats)
    .filter(([champId])=>CHAMPION_CATALOG[champId])
    .sort(([, a], [, b])=>b.damageDealt - a.damageDealt)
    .map(([champId, stats])=>({
      champId,
      name: CHAMPION_CATALOG[champId].name,
      damageDealt: stats.damageDealt,
      damageTaken: stats.damageTaken,
      damageMitigated: stats.damageMitigated ?? null,
      healingReceived: stats.healingReceived ?? 0,
      selfHealing: stats.selfHealing ?? 0,
      healingDone: stats.healingDone ?? 0,
      kills: stats.kills,
      deaths: stats.deaths || 0,
      corruptionAffected: stats.corruptionAffected || 0,
      corruptionDamage: stats.corruptionDamage || 0,
      corruptionKills: stats.corruptionKills || 0
    }));
  return {
    version: GAME_VERSION,
    build: EXPERIMENTAL_BUILD,
    ...(unifiedCampaign ? {campaign:'unified'} : {}),
    lastWonWave,
    ...(stacksEnabled ? {combustionVariant:combustionSplash?'splash':'direct'} : {}),
    waves: waveReports,
    ...(ruptureEnabled ? {rupture:ruptureState} : {}),
    result,
    wave,
    bestWave: bestWaveEver,
    team: buildMyTeamSnapshot(),
    blessings: activeBlessings,
    achievements: [...matchAchievements],
    bossesDefeated: bossDefeatCount,
    ranking
  };
}

function downloadMatchReport(report, filename){
  const blob = new Blob([JSON.stringify(report, null, 2)], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename || `ferro-e-lanca-onda-${report.wave}.json`;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url), 1000);
}

function renderMatchSummary(){
  const report = buildMatchReport();
  document.getElementById('summary-headline').textContent =
    `Derrota na onda ${report.wave}`
    + ` · Última onda normal vencida: ${report.lastWonWave} · Melhor onda alcançada: ${report.bestWave}`;
  const tableEl = document.getElementById('summary-table');
  const maxDamage = report.ranking[0]?.damageDealt || 1;
  tableEl.innerHTML = report.ranking.length ? report.ranking.map((stats, index)=>`
    <details style="padding:10px 0;border-bottom:1px solid #3a3f47;">
      <summary style="cursor:pointer;color:var(--gold);">${index + 1}. ${stats.name} — ${stats.damageDealt} de dano</summary>
      <meter aria-label="Dano causado em relação ao primeiro lugar" min="0" max="${maxDamage}"
        value="${stats.damageDealt}" style="width:100%;accent-color:var(--ember);"></meter>
      <div class="champ-stats">Dano recebido: ${stats.damageTaken} · Mitigado registrado: ${stats.damageMitigated ?? 'sem dados'} · Abates: ${stats.kills} · Mortes: ${stats.deaths}</div>
      <div class="champ-stats">Cura recebida: ${stats.healingReceived} · Autocura: ${stats.selfHealing} · Cura de suporte: ${stats.healingDone}</div>
      ${stats.corruptionAffected ? `<div class="champ-stats">Corrupção Absoluta · Dano: ${formatCorruptionDamage(stats.corruptionDamage)} · Afetados: ${stats.corruptionAffected} · Abates: ${stats.corruptionKills}</div>` : ''}
    </details>`).join('') : '<div class="champ-stats">Nenhum combate registrado.</div>';
  const encounter = report.rupture?.encounter;
  if(encounter){
    const section = document.createElement('section');
    const heading = document.createElement('h3');
    heading.textContent = 'Confronto especial · A Ruptura';
    const overview = document.createElement('p');
    overview.textContent = `${report.rupture.status==='victory'?'Vitória':'Derrota'} · ${encounter.spawned}/${encounter.planned} entradas · ${report.rupture.reward ?? 0} moedas`
      + (report.rupture.blessing ? ' · Soberania da Rachadura' : report.rupture.curse ? ' · A Rachadura Consumiu Você' : '');
    section.append(heading,overview);
    for(const [id,stats] of Object.entries(encounter.stats)){
      const line = document.createElement('p');
      line.textContent = `${CHAMPION_CATALOG[id]?.name || id} · Dano: ${stats.damageDealt ?? 0} · Recebido: ${stats.damageTaken ?? 0} · Mitigado: ${stats.damageMitigated ?? 0} · Abates: ${stats.kills ?? 0} · Mortes: ${stats.deaths ?? 0}`;
      section.append(line);
    }
    tableEl.append(section);
  }
  const download = document.createElement('button');
  download.type = 'button';
  download.className = 'ghost-btn';
  download.style.marginTop = '12px';
  download.textContent = 'Baixar relatório JSON';
  download.onclick = ()=>downloadMatchReport(report);
  tableEl.append(download);
}

/* ============ BATTLE LOGIC ============ */
function occupiedMap(){
  const occupied = {};
  units.filter(u=>u.alive).forEach(u=>occupied[hexKey(u)]=u.id);
  for(const unit of magneticDomain?.pair || []) occupied[hexKey(unit)] = unit.id;
  return occupied;
}

function nearestEnemy(u){
  const enemies = units.filter(o=>o.alive && o.team!==u.team);
  if(!enemies.length) return null;
  const taunters = enemies.filter(e=>e.taunt && hexDistance(u,e)<=e.taunt);
  const pool = taunters.length ? taunters : enemies;
  if(!taunters.length && u.range>1 && hasItem(u,'olho_falcao')){
    // Olho de Falcão: em vez de mirar no mais próximo, foca sempre no inimigo com menos vida ao alcance
    const inRange = pool.filter(e=>hexDistance(u,e)<=u.range);
    if(inRange.length){
      inRange.sort((a,b)=>a.hp-b.hp);
      return inRange[0];
    }
  }
  pool.sort((a,b)=>hexDistance(u,a)-hexDistance(u,b));
  return pool[0];
}

function tryMoveToward(u, target){
  const occ = occupiedMap();
  let step = findPathStep({q:u.q,r:u.r}, {q:target.q,r:target.r}, u.range, occ);
  if(!step){
    // sem caminho direto até o alvo — procura o portal mais próximo como rota alternativa
    const allPortals = [...portalPairs, ...fracturePortalPairs].flat();
    if(allPortals.length){
      let closest = null, closestDist = Infinity;
      allPortals.forEach(p=>{
        const d = hexDistance(u, p);
        if(d < closestDist){ closestDist = d; closest = p; }
      });
      if(closest && closestDist>0){
        step = findPathStep({q:u.q,r:u.r}, {q:closest.q,r:closest.r}, 0, occ);
      }
    }
  }
  if(step){
    u.q=step.q; u.r=step.r;
    checkPortalTeleport(u);
    const p = hexToPixel(u.q,u.r);
    u.targetRx=p.x; u.targetRy=p.y;
    return true;
  }
  return false;
}

// Teletransporta a unidade se ela pisar em uma ponta de portal.
function checkPortalTeleport(u){
  const hk = hexKey(u);
  const allPairs = [...portalPairs, ...fracturePortalPairs];
  const now = performance.now();
  for(const [a,b] of allPairs){
    let dest = null;
    if(hexKey(a)===hk) dest = b;
    else if(hexKey(b)===hk) dest = a;
    if(dest){
      // evita ficar entrando e saindo do mesmo portal toda hora — mas depois de 5s libera de novo,
      // pra funcionar como saída de emergência se a unidade ficar presa num canto.
      if(u.lastPortalOrigin===hk && now < (u.portalCooldownUntil||0)) return false;
      u.q = dest.q; u.r = dest.r;
      const p = hexToPixel(u.q,u.r);
      u.rx = p.x; u.ry = p.y; u.targetRx = p.x; u.targetRy = p.y;
      spawnCastEffect(p.x, p.y, '#9b6bd9');
      u.lastPortalOrigin = hexKey(dest);
      u.portalCooldownUntil = now + 5000;
      return true;
    }
  }
  return false;
}

// BFS pathfinding: finds the first step from `start` toward a hex within `rangeNeeded`
// of `goal`, routing around occupied tiles (so a hero won't just stand still behind an ally).
function findPathStep(start, goal, rangeNeeded, occ){
  if(!frameCaptureActive) return searchPathStep(start,goal,rangeNeeded,occ);
  const startAt = performance.now();
  try{ return searchPathStep(start,goal,rangeNeeded,occ); }
  finally{ framePathMs += performance.now()-startAt; framePathCalls++; }
}

function searchPathStep(start, goal, rangeNeeded, occ){
  const startKey = hexKey(start);
  const visited = new Set([startKey]);
  const queue = [{h:start, first:null}];
  let qi = 0;
  while(qi < queue.length){
    const {h, first} = queue[qi++];
    if(hexDistance(h, goal) <= rangeNeeded && first){
      return first;
    }
    for(const n of neighbors(h)){
      if(!inGrid(n)) continue;
      const k = hexKey(n);
      if(visited.has(k)) continue;
      if(occ[k] !== undefined) continue; // can't path through occupied tiles
      if(isBlockedTile(n)) continue; // torres/obstáculos e a zona instável bloqueiam passagem
      visited.add(k);
      queue.push({h:n, first: first || n});
    }
  }
  return null;
}

// Keeps a hex position inside the arena — reserved for future knockback/wall mechanics
// (enemies that shove heroes into the boundary). Not wired into gameplay yet.
function clampHexToGrid(h){
  if(inGrid(h)) return h;
  let best = allHexes[0], bestDist = Infinity;
  allHexes.forEach(hx=>{ const d = hexDistance(hx, h); if(d < bestDist){ bestDist = d; best = hx; } });
  return {q:best.q, r:best.r};
}

// Empurra `unit` para longe de `source` por `distance` blocos, sem sair da arena e evitando ladrilhos ocupados.
function knockbackUnit(source, unit, distance){
  const dq = unit.q - source.q, dr = unit.r - source.r;
  let dest = clampHexToGrid({q: unit.q + dq*distance, r: unit.r + dr*distance});
  const occ = occupiedMap();
  if((occ[hexKey(dest)] !== undefined && occ[hexKey(dest)] !== unit.id) || isBlockedTile(dest)){
    dest = clampHexToGrid({q: unit.q + dq, r: unit.r + dr});
    if((occ[hexKey(dest)] !== undefined && occ[hexKey(dest)] !== unit.id) || isBlockedTile(dest)) dest = {q:unit.q, r:unit.r};
  }
  unit.q = dest.q; unit.r = dest.r;
  const p = hexToPixel(unit.q, unit.r);
  unit.targetRx = p.x; unit.targetRy = p.y;
  checkPortalTeleport(unit);
}

// Puxa `unit` pro hex livre mais próximo adjacente a `source` (habilidade magnética da Ímã).
function pullAdjacent(source, unit){
  const occ = occupiedMap();
  const candidates = neighbors(source).filter(n=>inGrid(n) && !isBlockedTile(n) && (occ[hexKey(n)]===undefined || occ[hexKey(n)]===unit.id));
  if(candidates.length===0) return;
  candidates.sort((a,b)=>hexDistance(a,unit)-hexDistance(b,unit));
  const dest = candidates[0];
  unit.q = dest.q; unit.r = dest.r;
  const p = hexToPixel(unit.q, unit.r);
  unit.targetRx = p.x; unit.targetRy = p.y;
  checkPortalTeleport(unit);
}

function hasItem(u, itemId){ return (u.itemIds||[]).includes(itemId); }
function countItem(u, itemId){ return (u.itemIds||[]).filter(x=>x===itemId).length; }
// Multiplicador de força de passiva — cresce com o Núcleo Amplificador equipado (até 3x, +20% cada).
function passiveAmp(u){ return 1 + 0.20*countItem(u,'amplificador') + 0.30*countItem(u,'nucleo_eterno'); }

// Pilares da Jedegar amplificam o dano de aliados no raio de 2 blocos (15%, 30% depois do
// marco de 5 pilares), e o golpe que atinge um pilar libera +15% temporário por 3s.
// Não empilha entre pilares diferentes — pega sempre o melhor bônus disponível.
function jedegarAuraMultiplier(u){
  const now = performance.now();
  let mult = 1;
  Object.values(jedegarStructures).forEach(s=>{
    if(s.ownerTeam !== u.team) return;
    if(hexDistance(s, u) > 2) return;
    const owner = units.find(o=>o.id===s.ownerId);
    const milestoneUp = owner ? getJedegarProgress(owner).milestoneReached : false;
    let bonus = milestoneUp ? 0.20 : 0.10;
    if(s.boostUntil && now < s.boostUntil) bonus += 0.15;
    mult = Math.max(mult, 1+bonus);
  });
  if(u.jedegarSecretBonus) mult += 0.10;
  return mult;
}
// Depois do marco de 5 pilares, inimigos perto de QUALQUER pilar perdem 30% de defesa.
function jedegarEnemyDefenseDebuff(u){
  const now = performance.now();
  let found = false;
  Object.values(jedegarStructures).forEach(s=>{
    if(s.ownerTeam === u.team) return; // só afeta quem NÃO é do time da Jedegar
    if(hexDistance(s, u) > 2) return;
    const owner = units.find(o=>o.id===s.ownerId);
    if(owner && getJedegarProgress(owner).milestoneReached) found = true;
  });
  return found;
}

// ---- Brasa Selvagem: item ativo independente do ciclo de ataque normal ----
let emberEvents = []; // {time, targetId, type}
function emberBaseDmg(u){
  const base = currentWeather==='chuva' ? 2 : 4;
  return (u && hasItem(u,'brasa_eterna')) ? Math.round(base*1.75) : base;
}
// ---- Raio: combo elétrico de 8 golpes (empurra, teleporta do lado do alvo, bate, repete) ----
function triggerComboUltimate(unit, attacker){
  if(unit.overloadRecovery>0) return;
  unit.comboActive = true;
  unit.comboHitsDone = 0;
  let target = (attacker && attacker.alive && attacker.team!==unit.team) ? attacker : null;
  if(!target){
    const enemies = units.filter(o=>o.alive && o.team!==unit.team);
    enemies.sort((a,b)=>hexDistance(unit,a)-hexDistance(unit,b));
    target = enemies[0] || null;
  }
  unit.comboTargetId = target ? target.id : null;
  unit.comboBaseDmg = Math.max(1, Math.round(unit.atk*0.35));
  unit.comboNextAt = performance.now();
  spawnFloatText(unit.rx, unit.ry-34, 'COMBO ELÉTRICO!', '#f5e663');
  const raioComboPhrase = randomPhrase('raio_combo');
  spawnFloatText(unit.rx, unit.ry-58, raioComboPhrase, '#f5e663', 'dramatic');
  log(`${unit.name}: "${raioComboPhrase}"`, 'hl');
  log(`${unit.name} dispara um combo relâmpago!`, 'hl');
  if(!target) unit.comboActive = false;
}

function updateComboState(){
  const now = performance.now();
  units.forEach(u=>{
    if(!u.comboActive) return;
    if(now < u.comboNextAt) return;

    if(u.comboPhase==='selfstun'){
      u.hp = Math.min(u.maxhp, u.hp + Math.round(u.maxhp*0.10));
      u.overloadUntil = now + 5000;
      spawnFloatText(u.rx, u.ry-40, 'SOBRECARGA!', '#f5e663');
      const raioOverloadPhrase = randomPhrase('raio_overload');
      spawnFloatText(u.rx, u.ry-64, raioOverloadPhrase, '#f5e663', 'dramatic');
      log(`${u.name}: "${raioOverloadPhrase}"`, 'hl');
      spawnCastEffect(u.rx, u.ry, '#f5e663');
      log(`${u.name} sofre uma sobrecarga, cura 10% da vida e fica mais rápido por 5s!`, 'hl');
      u.comboActive = false;
      u.comboPhase = null;
      return;
    }

    const target = units.find(x=>x.id===u.comboTargetId);
    if(!target || !target.alive){ u.comboActive = false; return; }

    u.comboHitsDone++;
    const isFinal = u.comboHitsDone >= 8;
    const source = {element:'eletrico', team:u.team, champId:u.champId, name:u.name};
    const hpFrac = Math.max(0.01, u.hp/u.maxhp);
    const missingBonus = 1 + (1-hpFrac)*1.5; // quanto menos vida, mais dano (até +150%)
    let dmg;
    if(!isFinal){
      dmg = Math.round(u.comboBaseDmg * missingBonus);
    } else {
      const hasDmgItem = (u.itemIds||[]).some(iid=>{
        const it = ITEM_CATALOG[iid];
        return it && it.effect && (it.effect.atkFlat || it.effect.atkPct);
      });
      dmg = Math.round(u.comboBaseDmg * (stacksEnabled && u.champId==='raio' && u.team==='player' ? 5 : 10) * missingBonus * (hasDmgItem ? 1.10 : 1));
    }
    applyDamage(source, target, dmg, isFinal ? '⚡FINAL' : '⚡', true);
    spawnCastEffect(target.rx, target.ry, '#f5e663');

    // o combo consome a própria vida como combustível
    u.hp = Math.max(Math.round(u.maxhp*0.01), u.hp - Math.round(u.maxhp*0.05));

    if(!isFinal){
      if(target.alive){
        knockbackUnit(u, target, 10);
        const occ = occupiedMap();
        const candidates = neighbors(target).filter(n=>inGrid(n) && !isBlockedTile(n) && (occ[hexKey(n)]===undefined || occ[hexKey(n)]===u.id));
        if(candidates.length){
          const dest = candidates[Math.floor(Math.random()*candidates.length)];
          u.q = dest.q; u.r = dest.r;
          const p = hexToPixel(u.q,u.r);
          u.rx=p.x; u.ry=p.y; u.targetRx=p.x; u.targetRy=p.y;
        }
        u.comboNextAt = now + 350;
      } else {
        finishRaioCombo(u, now);
      }
    } else {
      if(target.alive){
        applyCC(target, 1500, 'eletrico');
        spawnFloatText(target.rx, target.ry-40, 'ATORDOADO', '#f5e663');
      }
      finishRaioCombo(u, now);
    }
  });
}

function finishRaioCombo(u, now){
  if(stacksEnabled && u.champId==='raio' && u.team==='player'){
    u.comboActive = false;
    u.comboPhase = null;
    u.overloadRecovery = 5000;
    const before = u.hp;
    u.hp = Math.min(u.maxhp,u.hp+Math.round(u.maxhp*.6));
    const heal = u.hp - before;
    if(window.FerroSupportStats){
      window.FerroSupportStats.recordHeal(u,u,heal);
    } else if(heal>0){
      const stats = ensureMatchStats(u.champId);
      stats.healingReceived = (stats.healingReceived ?? 0) + heal;
      stats.selfHealing = (stats.selfHealing ?? 0) + heal;
    }
    recordStackEvent('raio-overload',{heal,durationMs:5000});
    log('Raio entra em Sobrecarga e fica vulnerável por 5 segundos.','hl');
    spawnCastEffect(u.rx,u.ry,'#f5e663');
    return;
  }
  if(u.hp/u.maxhp <= 0.03){
    spawnFloatText(u.rx, u.ry-40, 'SOBRECARREGANDO', '#f5e663');
    const raioLowPhrase = randomPhrase('raio_low');
    spawnFloatText(u.rx, u.ry-64, raioLowPhrase, '#f5e663', 'dramatic');
    log(`${u.name}: "${raioLowPhrase}"`, 'hl');
    log(`${u.name} quase se sobrecarrega — fica atordoado, mas ainda imune.`, 'hl');
    u.comboPhase = 'selfstun';
    u.comboNextAt = now + 3000;
  } else {
    u.comboActive = false;
  }
}

function triggerEmberItem(u){
  const now = performance.now();
  const radius = u.element==='vento' ? 6 : 3;
  const targets = units.filter(o=>o.alive && o.team!==u.team && hexDistance(u,o)<=radius);
  if(targets.length===0) return;
  elementSfx(u.element);
  u.emberCooldown = hasItem(u,'brasa_eterna') ? 3500 : 5000;
  spawnCastEffect(u.rx, u.ry, '#e0693a');
  log(`${u.name} ativa a Brasa Selvagem!`, 'hl');

  if(u.element==='fogo' || u.element==='vento'){
    // onda de fogo se espalhando pelos blocos: 1 segundo de atraso por bloco de distância
    log(`Uma onda de fogo começa a se espalhar!`, 'sys');
    targets.forEach(t=>{
      const dist = hexDistance(u,t);
      const delay = Math.max(0, dist-1) * 1000;
      emberEvents.push({time: now+delay, targetId:t.id, type:'wave', sourceId:u.id});
    });
    return;
  }

  const fireSource = {element:'fogo', team:u.team, champId:u.champId, name:u.name};
  const shockSource = {element:'eletrico', team:u.team, champId:u.champId, name:u.name};
  targets.forEach(t=>{
    applyDamage(fireSource, t, emberBaseDmg(u), '🔥', true);
    if(u.element==='terra' && t.alive){
      applyCC(t, 500, 'terra');
      spawnFloatText(t.rx, t.ry-40, 'ATORDOADO', '#b08a52');
    }
    if(u.element==='metal' && t.alive){
      t.vulnerableUntil = now + 3000;
      spawnFloatText(t.rx, t.ry-40, 'VULNERÁVEL', '#c7cfd9');
    }
    if(u.element==='gelo' && t.alive){
      // queimadura congelante: dano contínuo que dura até o fim da rodada (não expira sozinha)
      t.frostburnActive = true;
      if(!t.frostburnTimer || t.frostburnTimer<=0) t.frostburnTimer = 1000;
      spawnFloatText(t.rx, t.ry-40, 'QUEIMADURA GELADA', '#8fd4e8');
    }
    if(u.element==='eletrico' && t.alive){
      // sobrecarga: reduz a velocidade de ataque do alvo, e tem chance de saltar pra outro inimigo perto
      t.shockedUntil = now + 4000;
      spawnFloatText(t.rx, t.ry-40, 'SOBRECARGA', '#f5e663');
      if(Math.random() < 0.4){
        const chainCandidates = units.filter(o=>o.alive && o.team!==u.team && o.id!==t.id && hexDistance(u,o)<=radius+2);
        if(chainCandidates.length){
          const chainTarget = chainCandidates[Math.floor(Math.random()*chainCandidates.length)];
          applyDamage(shockSource, chainTarget, emberBaseDmg(u), '⚡', true);
          chainTarget.shockedUntil = now + 4000;
          spawnCastEffect(chainTarget.rx, chainTarget.ry, '#f5e663');
          spawnFloatText(chainTarget.rx, chainTarget.ry-24, 'CADEIA!', '#f5e663');
        }
      }
    }
    if(t.alive){
      if(u.element==='agua'){
        spawnFloatText(t.rx, t.ry-24, 'VAPORIZANDO', '#4f9fd4');
        emberEvents.push({time: now+2000, targetId:t.id, type:'vaporize'});
      } else {
        emberEvents.push({time: now+1000, targetId:t.id, type:'tick', sourceId:u.id});
      }
    }
  });
}
function updateEmberEvents(){
  if(emberEvents.length===0) return;
  const now = performance.now();
  const pending = [];
  emberEvents.forEach(ev=>{
    if(now < ev.time){ pending.push(ev); return; }
    const t = units.find(x=>x.id===ev.targetId);
    if(t && t.alive){
      if(ev.type==='tick'){
        const src = units.find(x=>x.id===ev.sourceId);
        applyDamage({element:'fogo', team: t.team==='player'?'enemy':'player', champId:'brasa', name:'Brasa Selvagem'}, t, emberBaseDmg(src), '🔥', true);
      } else if(ev.type==='wave'){
        const src = units.find(x=>x.id===ev.sourceId);
        applyDamage({element:'fogo', team: t.team==='player'?'enemy':'player', champId:'brasa', name:'Brasa Selvagem'}, t, emberBaseDmg(src), '🔥', true);
        spawnCastEffect(t.rx, t.ry, '#e0693a');
      } else if(ev.type==='iceTick'){
        applyDamage({element:'gelo', team: t.team==='player'?'enemy':'player', champId:'gelo_pilar', name:'Pilar de Gelo'}, t, ev.dmg||8, '❄', true);
      } else if(ev.type==='vaporize'){
        const dmg = Math.max(1, Math.round(t.hp*0.20));
        t.hp -= dmg;
        t.flashUntil = now+150;
        spawnFloatText(t.rx, t.ry-24, 'VAPORIZA '+dmg, '#4f9fd4');
        if(t.hp<=0){
          t.hp=0; t.alive=false;
          log(`${t.name} vaporizou!`, 'sys');
          if(t.team==='player'){ roundDeaths.push(t.name); recordMatchDeath(t); }
        }
      }
    }
  });
  emberEvents = pending;
}

// Falas soltas individuais — cada personagem tem a própria, sem depender de estar em dupla com ninguém.
const SOLO_LINES = {
  ferrha: {levelup:'Fico mais firme a cada dia.', battlestart:'Ninguém passa enquanto eu estiver de pé.'},
  voss: {levelup:'Minha mira melhora. As perguntas continuam as mesmas.', battlestart:'Vamos ver o que esse lugar esconde.'},
  nyx: {levelup:'Nem eu percebi.', battlestart:'Vocês nem vão me ver chegar.'},
  kael: {levelup:'Mais fogo. Mais poder. Nunca é suficiente.', battlestart:'Vamos ver até onde eu aguento dessa vez.'},
  terrus: {levelup:'A vila que eu perdi teria orgulho disso.', battlestart:'Fico de guarda. Como sempre.'},
  pyra: {levelup:'Cada nível é mais um passo perto de entender a Rachadura.', battlestart:'Deixa eu estudar isso de perto.'},
  glacia: {levelup:'Espero que isso seja o suficiente pra mantê-los vivos.', battlestart:'Fico de olho em todo mundo.'},
  zeph: {levelup:'Mais rápida. Sempre mais rápida.', battlestart:'Última a chegar, primeira a sair.'},
  ima: {levelup:'Ainda não sei o que significa "querer". Mas isso ajuda.', battlestart:'Tudo que reluz vem pra perto de mim.'},
  frosk: {levelup:'Mais forte. Bom.', battlestart:'Chega perto que eu congelo.'},
  gelida: {levelup:'Mais um nível. Mais um empréstimo contra a morte.', battlestart:'Dessa vez eu não vou ficar pra trás.'},
  raio: {levelup:'Mais carga. Mais risco. Perfeito.', battlestart:'Vamos ver se eu aguento até o fim dessa vez.'},
  shecry: {levelup:'Quanto mais eu aguento, mais forte eu fico.', battlestart:'Tentem me machucar. Vejam o que acontece.'},
  nerith: {levelup:'ELE está satisfeito com esse progresso.', battlestart:'Eles já sabem que estamos aqui.'},
  voltra: {levelup:'Mais carga na corrente. Vai doer mais.', battlestart:'Sintam a eletricidade no ar.'},
};
function fireSoloLine(champId, moment){
  const lines = SOLO_LINES[champId];
  if(!lines || !lines[moment]) return;
  const name = CHAMPION_CATALOG[champId].name;
  const text = lines[moment];
  log(`${name}: "${text}"`, 'hl');
  const u = units.find(o=>o.alive && o.champId===champId);
  if(u) spawnFloatText(u.rx, u.ry-50, text, '#eae4d8', 'banter');
}
function trySoloLine(champId, moment){
  if(interactionFiredThisRound) return; // já teve uma interação nessa rodada — espera a próxima
  const lines = SOLO_LINES[champId];
  if(!lines || !lines[moment]) return;
  const chance = moment==='levelup' ? 0.25 : 0.15;
  if(Math.random() > chance) return;
  interactionFiredThisRound = true;
  fireSoloLine(champId, moment);
}

const CATCHPHRASES = {
  kael: ['QUEIMA TUDO!'],
  ferrha_barrier_2: ['ISSO NEM COMEÇOU!'],
  ferrha_barrier_many: ['NINGUÉM PASSA POR MIM!'],
  ferrha_pull: ['VOLTA AQUI!'],
  gelida_ult: ['VOU TE LEVAR COMIGO!'],
  gelida_revive: ['ACHARAM QUE EU MORRI?'],
  terrus: ['TENTA DE NOVO.'],
  raio_combo: ['NÃO VOU PARAR!'],
  raio_low: ['SÓ MAIS UM POUCO...'],
  raio_overload: ['SE PREPARA.'],
  nerith_frenzy: ['VOCÊS VÃO RESPONDER A ELE AGORA!'],
  voltra_overcharge: ['SINTA A CORRENTE!'],
  voltra_detonate: ['NÃO VOU CAIR SOZINHA.'],
};
function randomPhrase(key){
  const arr = CATCHPHRASES[key];
  return arr[Math.floor(Math.random()*arr.length)];
}

// ---- Interações entre personagens: cada Stack User aparece em pelo menos uma dupla ----
const DUO_BANTER = [
  {pair:['ferrha','kael'], lines:[
    {speaker:'ferrha', text:'Kael, o que você era antes de ganhar um Stack?'},
    {speaker:'kael', text:'Eu? Há, eu não era ninguém...'},
  ]},
  {pair:['ferrha','ima'], lines:[
    {speaker:'ima', text:'Você é feita do mesmo metal que eu?'},
    {speaker:'ferrha', text:'Eu forjei o meu. Você nasceu com o seu.'},
  ]},
  {pair:['gelida','frosk'], lines:[
    {speaker:'frosk', text:'Você morreu de novo?'},
    {speaker:'gelida', text:'"De novo" é forte. Eu só... adio.'},
  ]},
  {pair:['kael','raio'], lines:[
    {speaker:'raio', text:'Você e eu, a gente não devia lutar do mesmo lado.'},
    {speaker:'kael', text:'Relaxa. Só um de nós vai explodir por vez.'},
  ]},
  {pair:['raio','kael','voltra'], lines:[
    {speaker:'raio', text:'Só um de nós vai explodir por vez, lembra?'},
    {speaker:'kael', text:'Dessa vez talvez seja eu.'},
    {speaker:'voltra', text:'Vocês chamam isso de explosão? Amadores.'},
  ]},
  {pair:['kael','terrus'], lines:[
    {speaker:'terrus', text:'Nem tudo se resolve no soco. Precisa de meditação.'},
    {speaker:'kael', text:'Eu posso calar sua boca com um soco. Isso resolveria.'},
    {speaker:'terrus', text:'Tenta a sorte.'},
  ]},
  {pair:['jedegar','terrus'], lines:[
    {speaker:'jedegar', text:'Terrus... é você mesmo? O guardião que protegeu minha vila?'},
    {speaker:'terrus', text:'...não me lembro de você.'},
    {speaker:'jedegar', text:'Não precisa lembrar. Eu nunca esqueci.'},
  ]},
  {pair:['shava','kael'], lines:[
    {speaker:'shava', text:'Sei de onde você vem. Minha vila nunca esqueceu o que a sua fez.'},
    {speaker:'kael', text:'Eu nem tinha nascido. Mas se quer briga, eu aceito.'},
    {speaker:'shava', text:'Não é briga. É questão de honra.'},
  ]},
  {pair:['terrus','shecry'], lines:[
    {speaker:'shecry', text:'Você nunca perde a paciência, Terrus.'},
    {speaker:'terrus', text:'Pressa é o que quebra pedra antes da hora.'},
  ]},
  {pair:['voss','zeph'], lines:[
    {speaker:'zeph', text:'Aposto uma flecha que acerto o alvo antes de você.'},
    {speaker:'voss', text:'Aposta feita. Só não erra igual da última vez.'},
  ]},
  {pair:['nyx','pyra'], lines:[
    {speaker:'pyra', text:'Você nunca fica pra ver o resultado do que fez, sabia?'},
    {speaker:'nyx', text:'Eu já sei o resultado antes de fazer.'},
  ]},
  {pair:['voss','glacia'], lines:[
    {speaker:'voss', text:'Por que você se importa tanto com todo mundo, Glacia?'},
    {speaker:'glacia', text:'Prefiro não falar sobre isso.'},
  ]},
  {pair:['ima','raio'], lines:[
    {speaker:'ima', text:'Você conduz eletricidade melhor do que eu conduzo metal?'},
    {speaker:'raio', text:'Testamos um dia desses. Só não fica muito perto.'},
  ]},
  {pair:['terrus','ferrha'], lines:[
    {speaker:'terrus', text:'Gastei várias moedas na loja, Ferrha.'},
    {speaker:'ferrha', text:'Você sabe que eu sou Ferreira, eu faço um desconto pra você.'},
  ]},
  {pair:['shecry','kael'], lines:[
    {speaker:'kael', text:'A gente já lutou antes, Shecry. Nenhum dos dois caiu.'},
    {speaker:'shecry', text:'Porque quanto mais eu apanho, mais forte eu fico.'},
    {speaker:'kael', text:'Mesma coisa comigo. Só que em chamas.'},
  ]},
  {pair:['zeph','nyx'], lines:[
    {speaker:'zeph', text:'Aposto que eu sou mais rápida que você, Nyx.'},
    {speaker:'nyx', text:'Rápida eu já sou. Rápida demais pra você notar.'},
  ]},
  {pair:['pyra','glacia'], lines:[
    {speaker:'pyra', text:'Cura é fácil quando não é você na linha de frente, Glacia.'},
    {speaker:'glacia', text:'E fogo é fácil quando não é você que apaga o incêndio depois.'},
  ]},
  {pair:['voss','terrus'], lines:[
    {speaker:'voss', text:'Há quanto tempo você guarda essa vila que nem existe mais, Terrus?'},
    {speaker:'terrus', text:'Não conto. Prefiro dormir tranquilo.'},
  ]},
  {pair:['nerith','raio'], lines:[
    {speaker:'raio', text:'Já pensou o que rola se eu acertar um combo em você na água, Nerith?'},
    {speaker:'nerith', text:'Já pensei no que ELE faria com você depois.'},
  ]},
  {pair:['nerith','glacia'], lines:[
    {speaker:'glacia', text:'Seus tentáculos me dão medo, Nerith.'},
    {speaker:'nerith', text:'Eles só atacam quando ELE manda.'},
    {speaker:'glacia', text:'ELE? Como assim ELE? Quem é ELE?'},
  ]},
  {pair:['voltra','ima'], lines:[
    {speaker:'ima', text:'Sua corrente elétrica não me assusta mais, sabia?'},
    {speaker:'voltra', text:'Ainda bem. Não seria justo mesmo.'},
  ]},
  {pair:['voltra','shecry'], lines:[
    {speaker:'shecry', text:'Gelo conduz eletricidade pior que água, Voltra.'},
    {speaker:'voltra', text:'Então nunca teste isso comigo por perto.'},
  ]},
  {pair:['voltra','raio'], lines:[
    {speaker:'raio', text:'Duas fontes de energia elétrica no mesmo time, Voltra? Vai dar curto.'},
    {speaker:'voltra', text:'Só se você não souber controlar a sua. *Risos*'},
    {speaker:'raio', text:'*Risos*'},
  ]},
];
let banterNextRoundPve = {};
let banterNextRoundP1 = {};
let banterNextRoundP2 = {};
let interactionFiredThisRound = false; // garante só 1 interação (dupla, trio ou solo) por rodada

function checkDuoBanter(teamIds, tracker, currentRound){
  if(interactionFiredThisRound) return;
  const eligibleDuos = DUO_BANTER.filter(duo=>{
    const key = duo.pair.slice().sort().join('-');
    const nextRound = tracker[key] || 1;
    return currentRound >= nextRound && duo.pair.every(id=>teamIds.includes(id));
  });
  const eligibleSolos = teamIds.filter(id=>{
    if(!SOLO_LINES[id] || !SOLO_LINES[id].battlestart) return false;
    const key = 'solo_'+id;
    const nextRound = tracker[key] || 1;
    return currentRound >= nextRound;
  });
  const total = eligibleDuos.length + eligibleSolos.length;
  if(total===0) return;
  const roll = Math.floor(Math.random()*total);
  interactionFiredThisRound = true;
  if(roll < eligibleDuos.length){
    const duo = eligibleDuos[roll];
    const key = duo.pair.slice().sort().join('-');
    tracker[key] = currentRound + 4;
    duo.lines.forEach((line,idx)=>{
      setTimeout(()=>{
        const name = CHAMPION_CATALOG[line.speaker].name;
        log(`${name}: "${line.text}"`, 'hl');
        const speakerUnit = units.find(u=>u.alive && u.champId===line.speaker);
        if(speakerUnit){
          spawnFloatText(speakerUnit.rx, speakerUnit.ry-50, line.text, '#eae4d8', 'banter');
        } else {
          log(`(${name} não foi encontrado em campo pra mostrar a fala)`, 'sys');
        }
      }, idx*2200);
    });
  } else {
    const champId = eligibleSolos[roll-eligibleDuos.length];
    tracker['solo_'+champId] = currentRound + 4;
    fireSoloLine(champId, 'battlestart');
  }
}

function spawnFloatText(x,y,text,color,mode){
  const isBig = mode==='dramatic' || mode==='banter';
  const shakes = mode==='dramatic';
  floatingTexts.push({x,y,text,color,life: isBig?3500:800, age:0, big:isBig, shake:shakes});
}
function spawnCastEffect(x,y,color){
  castEffects.push({x,y,color,age:0,life:450});
}

let combustionBlastActive = false;

function applyCombustion(unit,target,origin){
  if(!stacksEnabled || unit.champId!=='pyra' || unit.team!=='player' || !target.alive || target.inMagneticDomain) return;
  const action = target.combustion ? 'refresh' : 'apply';
  const source = {id:unit.id,champId:unit.champId,name:unit.name,team:unit.team,element:unit.element,alive:false};
  target.combustion = {source,remaining:3000,nextTick:2000,damage:Math.max(1,Math.round(unit.atk*.18)),blast:Math.max(1,Math.round(unit.atk*.45))};
  recordStackEvent('pyra-combustion',{source:unit.id,target:target.id,origin,action});
}

function updateCombustion(unit,dt){
  const burn = unit.combustion;
  if(!burn) return;
  burn.remaining -= dt;
  while(unit.alive && burn.nextTick>=0 && burn.nextTick>=burn.remaining){
    burn.nextTick -= 1000;
    const before = unit.hp;
    applyDamage(burn.source,unit,burn.damage,'COMBUSTÃO');
    recordStackEvent('pyra-tick',{source:burn.source.id,target:unit.id,damage:Math.max(0,before-unit.hp)});
  }
  if(burn.remaining<=0) unit.combustion = null;
}

function explodeCombustion(unit){
  const burn = unit.combustion;
  unit.combustion = null;
  if(!burn || combustionBlastActive) return;
  combustionBlastActive = true;
  try{
    for(const enemy of units.filter(other=>other.alive && other.team!==burn.source.team && hexDistance(other,unit)<=1)){
      const before = enemy.hp;
      applyDamage(burn.source,enemy,burn.blast,'EXPLOSÃO');
      recordStackEvent('pyra-blast',{source:burn.source.id,trigger:unit.id,target:enemy.id,damage:Math.max(0,before-enemy.hp)});
    }
  } finally { combustionBlastActive = false; }
}

function markAbsoluteCorruption(attacker,target){
  if(mode!=='pve' || invasion?.rupture || !hasBlessing(SOVEREIGNTY) || target.absoluteCorruption ||
    attacker.team!=='player' || attacker.alive===false || !Object.hasOwn(CHAMPION_CATALOG,attacker.champId) ||
    (target.team!=='enemy' && target.team!=='corrupted')) return;
  target.absoluteCorruption = {
    msToTick:1000,
    source:{team:'player',champId:attacker.champId,name:attacker.name,element:'corrupted',alive:false,itemIds:[]}
  };
  const stats = ensureMatchStats(attacker.champId);
  stats.corruptionAffected = (stats.corruptionAffected || 0)+1;
  log(`${attacker.name} aplica Corrupção Absoluta em ${target.name}.`,'hl');
}

function formatCorruptionDamage(amount){
  return String(Number(amount.toFixed(2)));
}

function updateAbsoluteCorruption(target,dt){
  const effect = target.absoluteCorruption;
  if(!effect || !target.alive) return;
  effect.msToTick -= dt;
  while(effect.msToTick<=0 && target.alive){
    effect.msToTick += 1000;
    const rate = target.isBoss || target.isWave60Boss ? 0.02 : 0.05;
    applyCoreDamage(effect.source,target,target.maxhp*rate,CORRUPTION_TICK,true);
  }
}

function applyDamage(attacker, target, baseDmg, tag, ignoreDefense){
  const corruptionTick = tag===CORRUPTION_TICK;
  if(corruptionTick && !target.alive) return;
  if((attacker.inMagneticDomain || target.inMagneticDomain) && !resolvingDomainHit) return;
  const now = performance.now();
  if(target.element==='vento' && !ignoreDefense && target.alive){
    const lowHp = target.hp/target.maxhp < 0.40;
    const isBot = !!ENEMY_CATALOG[target.champId];
    const dodgeChance = isBot ? (lowHp?0.20:0.10) : (lowHp?0.30:0.20);
    if(Math.random() < dodgeChance){
      spawnFloatText(target.rx, target.ry-24, 'ESQUIVOU', '#7fd49a');
      return;
    }
  }
  const mult = corruptionTick ? 1 : elemMultiplier(attacker.element, target.element);
  let dmg = corruptionTick ? baseDmg : Math.round(baseDmg * mult * jedegarAuraMultiplier(attacker) * (attacker.jedegarDeathBuffUntil && now < attacker.jedegarDeathBuffUntil ? 1.25 : 1) * (attacker.shavaSecretBonus ? 1.15 : 1) * (attacker.shavaWeakenUntil && now < attacker.shavaWeakenUntil ? 0.75 : 1));
  if(!corruptionTick && countItem(attacker,'furia_crescente')>0 && Math.random()<0.18){
    dmg = Math.round(dmg*1.5);
    spawnFloatText(attacker.rx, attacker.ry-36, 'CRÍTICO!', '#e8c250');
  }
  if(attacker.champId==='gelida' && attacker.gelidaDmgBuffUntil && now < attacker.gelidaDmgBuffUntil) dmg = Math.round(dmg*2); // fúria glacial pós-renascimento
  if(!corruptionTick && target.vulnerableUntil && now < target.vulnerableUntil) dmg = Math.round(dmg*1.15);
  const damageBeforeDefense = dmg;
  if(!ignoreDefense){
    let effectiveReduction = target.dmgReduction || 0;
    if(target.barrierUntil && now < target.barrierUntil) effectiveReduction = Math.min(0.9, effectiveReduction + 0.15*(target.stars||1)*passiveAmp(target));
    if(target.element==='metal'){
      const auraSource = units.find(o=>o.alive && o.team===target.team && o.champId==='ima' && o.id!==target.id && hexDistance(o,target)<=1);
      if(auraSource) effectiveReduction += 0.08*passiveAmp(auraSource);
    }
    if(target.champId==='shecry'){
      effectiveReduction += (target.hp/target.maxhp) * 0.35;
    }
    if(target.crateShieldUntil && now < target.crateShieldUntil) effectiveReduction += 0.10;
    if(target.special==='couraca') dmg = Math.round(dmg*0.8);
    let armorPenPct = 0;
    if(countItem(attacker,'punho_serra')>0) armorPenPct = Math.max(armorPenPct, 0.15*countItem(attacker,'punho_serra'));
    if(countItem(attacker,'carniceiro')>0) armorPenPct = Math.max(armorPenPct, 0.25);
    if(countItem(attacker,'fio_mortal')>0) armorPenPct = Math.max(armorPenPct, 0.25);
    if(armorPenPct>0) effectiveReduction = effectiveReduction * (1-Math.min(1,armorPenPct));
    if(jedegarEnemyDefenseDebuff(target)) effectiveReduction = Math.max(0, effectiveReduction - 0.30);
    if(target.jedegarShieldUntil && now < target.jedegarShieldUntil) effectiveReduction = Math.min(0.9, effectiveReduction + 0.20);
    if(target.champId==='frosk') effectiveReduction = Math.min(0.9, effectiveReduction + 0.15); // pele de gelo, passiva permanente
    if(target.shavaArmorDebuffUntil && now < target.shavaArmorDebuffUntil) effectiveReduction = Math.max(0, effectiveReduction - 0.20);
    if(effectiveReduction) dmg = Math.round(dmg*(1-effectiveReduction));
    if(target.special==='couraca' || effectiveReduction) spawnCastEffect(target.rx, target.ry, target.color);
  }
  if((target.frenzyUntil && now < target.frenzyUntil) || (target.barrierUntil && now < target.barrierUntil) || (target.ghostUntil && now < target.ghostUntil) || (target.champId==='raio' && target.comboActive) || (target.voltraDetonateUntil && now < target.voltraDetonateUntil)){
    dmg = 0;
    const immuneColor = (target.barrierUntil && now < target.barrierUntil) ? '#c7cfd9' : (target.ghostUntil && now<target.ghostUntil) ? '#8fd4e8' : (target.champId==='raio' && target.comboActive) ? '#f5e663' : (target.voltraDetonateUntil && now<target.voltraDetonateUntil) ? '#f5e663' : '#e0693a';
    spawnFloatText(target.rx, target.ry-24, 'IMUNE', immuneColor);
  }
  if(target.shecryShield>0 && dmg>0){
    const absorbed = Math.min(dmg, target.shecryShield);
    target.shecryShield -= absorbed;
    dmg -= absorbed;
    if(absorbed>0) spawnFloatText(target.rx, target.ry-30, `ESCUDO -${formatCorruptionDamage(absorbed)}`, '#8fd4e8');
  }
  if(target.team==='player' && CHAMPION_CATALOG[target.champId]){
    const stats = ensureMatchStats(target.champId);
    stats.damageMitigated = (stats.damageMitigated || 0) + Math.max(0, damageBeforeDefense - dmg);
  }
  if(corruptionTick) dmg = Math.min(dmg,target.hp);
  target.hp -= dmg;
  target.flashUntil = now+150;
  if(dmg>0){
    if(!corruptionTick){
      if(attacker.range && attacker.range>1) sfxRangedHit(); else sfxMeleeHit();
    }
    if(attacker.team==='player'){
      const stats = ensureMatchStats(attacker.champId);
      stats.damageDealt = (stats.damageDealt ?? 0) + dmg;
      if(corruptionTick) stats.corruptionDamage = (stats.corruptionDamage || 0)+dmg;
      if(!invasion?.rupture) checkDamageRecord(attacker.champId, stats.damageDealt);
    }
    if(target.team==='player'){
      const stats = ensureMatchStats(target.champId);
      stats.damageTaken = (stats.damageTaken ?? 0) + dmg;
    }
    if(attacker.isTentacle){
      spawnCastEffect(target.rx, target.ry, '#4f9fd4');
      triggerScreenShake(attacker.tentacleFrenzy ? 6 : 4, 140);
    }
  }
  let color = mult>1 ? '#f2a541' : (mult<1 ? '#7d8590' : '#e8e0d4');
  if(dmg>0) spawnFloatText(target.rx, target.ry-24, corruptionTick ? formatCorruptionDamage(dmg) : (tag?tag+' ':'')+String(dmg), corruptionTick ? '#c792ff' : color);
  const cls = attacker.champId==='ferrha' ? 'hl' : '';
  const suffix = mult>1 ? ' (vantagem elemental!)' : mult<1 ? ' (resistido)' : '';
  if(dmg>0 && !corruptionTick) log(`${attacker.name} atinge ${target.name} — ${dmg} de dano${suffix}`, cls);

  if((target.champId==='terrus' || target.borrowedChampPower==='terrus') && !target.stoneSkinUsed && target.hp>0 && target.hp/target.maxhp<=0.30){
    target.stoneSkinUsed = true;
    target.barrierUntil = now + 2000*passiveAmp(target);
    target.hp = Math.min(target.maxhp, target.hp + Math.round(target.maxhp*0.20*passiveAmp(target)));
    target.dmgReduction = Math.min(0.6, (target.dmgReduction||0) + 0.15*passiveAmp(target));
    spawnCastEffect(target.rx, target.ry, '#b08a52');
    spawnFloatText(target.rx, target.ry-34, 'PELE DE PEDRA!', '#b08a52');
    const terrusPhrase = randomPhrase('terrus');
    spawnFloatText(target.rx, target.ry-58, terrusPhrase, '#b08a52', 'dramatic');
    log(`${target.name}: "${terrusPhrase}"`, 'hl');
    log(`${target.name} petrifica a pele — fica imune por 2s, cura 20% da vida e ganha defesa permanente!`, 'hl');
    triggerScreenShake(6, 180);
  }

  if(target.champId==='jedegar' && target.hp>0 && target.hp/target.maxhp<=0.30){
    const jprog = getJedegarProgress(target);
    if(!jprog.lowHpUsed){
      jprog.lowHpUsed = true;
      const nearEnemy = units.filter(o=>o.alive && o.team!==target.team).sort((a,b)=>hexDistance(target,a)-hexDistance(target,b))[0];
      if(nearEnemy){
        knockbackUnit(target, nearEnemy, 8); // ergue um pilar debaixo dele, arremessando longe
        knockbackUnit(nearEnemy, target, 4); // ela foge sobre uma fileira de pedra recém-criada
      }
      spawnCastEffect(target.rx, target.ry, '#8a6a4a');
      spawnFloatText(target.rx, target.ry-40, 'PILAR DE FUGA!', '#8a6a4a');
      log(`${target.name} ergue um pilar sob o inimigo mais próximo, arremessando-o longe, e foge sobre uma fileira de pedra recém-criada!`, 'hl');
      triggerScreenShake(8, 260);
    }
  }

  if((target.champId==='raio' || target.borrowedChampPower==='raio') && !target.comboActive && target.comboHpArmed && target.hp>0 && target.hp/target.maxhp<=0.10){
    target.comboHpArmed = false;
    triggerComboUltimate(target, corruptionTick ? null : attacker);
  }

  if(target.champId==='shecry' && !target.shecryUltUsed && target.hp>0 && target.hp/target.maxhp<=0.30){
    target.shecryUltUsed = true;
    target.shecryUltStartAt = now;
    target.shecryUltUntil = now + 6000*passiveAmp(target);
    target.shecryShield = Math.round(target.maxhp*0.25*passiveAmp(target));
    spawnCastEffect(target.rx, target.ry, '#8fd4e8');
    spawnFloatText(target.rx, target.ry-34, 'MANTO GLACIAL!', '#8fd4e8');
    log(`${target.name} ergue um escudo de gelo e desacelera tudo ao redor!`, 'hl');
    triggerScreenShake(7, 220);
  }

  if(dmg>0 && attacker.champId==='kael' && attacker.frenzyUntil && now < attacker.frenzyUntil){
    const healAmt = Math.round(9*passiveAmp(attacker));
    attacker.hp = Math.min(attacker.maxhp, attacker.hp + healAmt);
    spawnFloatText(attacker.rx, attacker.ry-40, `+${healAmt} vida`, '#7bbf6a');
  }
  if(dmg>0 && countItem(attacker,'amuleto')>0){
    const healAmt = 3*countItem(attacker,'amuleto');
    attacker.hp = Math.min(attacker.maxhp, attacker.hp + healAmt);
    spawnFloatText(attacker.rx, attacker.ry-46, `+${healAmt} vida`, '#7bbf6a');
  }
  if(dmg>0 && (countItem(attacker,'presas_sangrentas')>0 || countItem(attacker,'carniceiro')>0)){
    const lifestealPct = countItem(attacker,'carniceiro')>0 ? 0.12 : 0.08*countItem(attacker,'presas_sangrentas');
    const healAmt = Math.round(dmg*lifestealPct);
    if(healAmt>0){
      attacker.hp = Math.min(attacker.maxhp, attacker.hp + healAmt);
      spawnFloatText(attacker.rx, attacker.ry-52, `+${healAmt} vida`, '#c2445a');
    }
  }
  if(!corruptionTick && dmg>0 && attacker.champId==='shava'){
    attacker.shavaHitCount = (attacker.shavaHitCount||0) + 1;
    if(attacker.shavaHitCount % 3 === 0){
      const shavaHealAmt = Math.round(dmg*0.10);
      attacker.hp = Math.min(attacker.maxhp, attacker.hp + shavaHealAmt);
      spawnFloatText(attacker.rx, attacker.ry-52, `+${shavaHealAmt} vida`, '#c9d9e8');
    }
    if(attacker.shavaComboTargetId === target.id){
      attacker.shavaComboTargetHits = (attacker.shavaComboTargetHits||0) + 1;
    } else {
      attacker.shavaComboTargetId = target.id;
      attacker.shavaComboTargetHits = 1;
    }
    if(attacker.shavaComboTargetHits % 6 === 0){
      spawnFloatText(attacker.rx, attacker.ry-58, 'Ápice da tormenta!', '#c9d9e8', 'dramatic');
      log(`${attacker.name}: "Ápice da tormenta!"`, 'hl');
      const vortexNearby = units.filter(o=>o.alive && o.team!==attacker.team && o.id!==target.id && hexDistance(attacker,o)<=2);
      if(vortexNearby.length){
        vortexNearby.forEach(o=>{ applyCC(o, 800, attacker.element); knockbackUnit(attacker, o, 1); });
        spawnCastEffect(attacker.rx, attacker.ry, '#c9d9e8');
        triggerScreenShake(6, 200);
        log(`${attacker.name} cria um vórtice, empurrando e atordoando ${vortexNearby.length} inimigo${vortexNearby.length>1?'s':''} ao redor!`, 'hl');
      }
    }
  }
  if(target.hp<=0){
    if((target.champId==='kael' || target.borrowedChampPower==='kael') && !target.frenzyUsed){
      target.hp = 1;
      target.frenzyUsed = true;
      target.frenzyUntil = now + 3000*passiveAmp(target);
      spawnCastEffect(target.rx, target.ry, '#e0693a');
      spawnFloatText(target.rx, target.ry-34, 'FRENESI!', '#e0693a');
      const kaelPhrase = randomPhrase('kael');
      spawnFloatText(target.rx, target.ry-58, kaelPhrase, '#e0693a', 'dramatic');
      log(`${target.name}: "${kaelPhrase}"`, 'hl');
      log(`${target.name} entra em frenesi — imortal, mais rápido e mais forte por 3 segundos!`, 'hl');
      triggerScreenShake(10, 300);
    } else if((target.champId==='ferrha' || target.borrowedChampPower==='ferrha') && !target.barrierUsed){
      target.barrierUsed = true;
      target.barrierUntil = now + 2000*passiveAmp(target);
      target.hp = Math.min(target.maxhp, Math.round(target.maxhp*0.45*passiveAmp(target)));
      spawnCastEffect(target.rx, target.ry, '#c7cfd9');
      spawnFloatText(target.rx, target.ry-34, 'BARREIRA!', '#c7cfd9');
      const adjacentEnemies = units.filter(o=>o.alive && o.team!==target.team && hexDistance(o,target)===1);
      const barrierPhraseKey = adjacentEnemies.length>=3 ? 'ferrha_barrier_many' : 'ferrha_barrier_2';
      const ferrhaBarrierPhrase = randomPhrase(barrierPhraseKey);
      spawnFloatText(target.rx, target.ry-58, ferrhaBarrierPhrase, '#c7cfd9', 'dramatic');
      log(`${target.name}: "${ferrhaBarrierPhrase}"`, 'hl');
      log(`${target.name} ergue uma barreira de ferro, cura 45% da vida e empurra os inimigos ao redor!`, 'hl');
      const barrierKnockback = currentWeather==='vento_forte' ? 3 : 2;
      adjacentEnemies.forEach(e=>knockbackUnit(target, e, barrierKnockback));
      triggerScreenShake(8, 250);
    } else if(target.champId==='gelida' && owned['gelida'] && (owned['gelida'].gelidaRevivesUsed||0) < 2){
      target.hp = 1;
      spawnCastEffect(target.rx, target.ry, '#8fd4e8');
      spawnFloatText(target.rx, target.ry-34, 'ÚLTIMO SUSPIRO', '#8fd4e8');
      log(`${target.name} usa seu último suspiro glacial!`, 'hl');

      // agora ela mira o inimigo com MENOS vida da arena inteira, não quem a matou — dá mais chance da passiva funcionar.
      const enemies = units.filter(o=>o.alive && o.team!==target.team);
      enemies.sort((a,b)=>(a.hp/a.maxhp)-(b.hp/b.maxhp));
      const ghostTarget = enemies[0] || null;
      target.ghostTargetId = ghostTarget ? ghostTarget.id : null;

      if(ghostTarget){
        const lowFrac = ghostTarget.hp/ghostTarget.maxhp;
        if(lowFrac <= 0.05){
          // execução instantânea — ela fica em silêncio dessa vez
          ghostTarget.hp = 0; ghostTarget.alive = false;
          spawnFloatText(ghostTarget.rx, ghostTarget.ry-40, 'EXECUTADO!', '#8fd4e8');
          spawnCastEffect(ghostTarget.rx, ghostTarget.ry, '#8fd4e8');
          log(`${target.name} executa ${ghostTarget.name} na hora com o gelo!`, 'hl');
          if(ghostTarget.team==='player'){ roundDeaths.push(ghostTarget.name); recordMatchDeath(ghostTarget); }
          triggerScreenShake(10, 260);
          target.ghostUntil = now + 3000*passiveAmp(target);
          if(mode==='pve' && ghostTarget.team==='enemy' && !units.some(o=>o.alive && o.team==='enemy')){
            triggerFinisherSequence(target, ()=>{ checkVictory(); });
          }
        } else {
          const gelidaUltPhrase = randomPhrase('gelida_ult');
          spawnFloatText(target.rx, target.ry-58, gelidaUltPhrase, '#8fd4e8', 'dramatic');
          log(`${target.name}: "${gelidaUltPhrase}"`, 'hl');
          knockbackUnit(target, ghostTarget, 10);
          applyCC(ghostTarget, 3000, 'gelo');
          spawnFloatText(ghostTarget.rx, ghostTarget.ry-40, 'PRESO NO GELO', '#8fd4e8');
          spawnCastEffect(ghostTarget.rx, ghostTarget.ry, '#8fd4e8');
          spawnIcePrison({q:ghostTarget.q, r:ghostTarget.r}, 3000);
          triggerScreenShake(8, 260);
          const pillarDmg = Math.round(30*passiveAmp(target));
          for(let i=1;i<=6;i++){
            emberEvents.push({time: now + i*500, targetId: ghostTarget.id, type:'iceTick', dmg: pillarDmg});
          }
          target.ghostUntil = now + 5000*passiveAmp(target);
        }
      } else {
        target.ghostUntil = now + 5000*passiveAmp(target);
      }
    } else if(target.champId==='voltra' && target.overchargeUntil && now < target.overchargeUntil && !target.voltraDetonating){
      target.hp = 1;
      target.voltraDetonating = true;
      target.voltraDetonateUntil = now + 4000;
      spawnCastEffect(target.rx, target.ry, '#f5e663');
      spawnFloatText(target.rx, target.ry-34, 'CARREGANDO...', '#f5e663');
      const voltraDetonatePhrase = randomPhrase('voltra_detonate');
      spawnFloatText(target.rx, target.ry-58, voltraDetonatePhrase, '#f5e663', 'dramatic');
      log(`${target.name}: "${voltraDetonatePhrase}"`, 'hl');
      log(`${target.name} entra em colapso — carrega energia pra explodir em 4 segundos!`, 'hl');
      triggerScreenShake(6, 200);
      // 4 pulsos durante a carga — cada um menor que o anterior, puxando os inimigos pra perto aos poucos.
      // Quando ela explode, libera o efeito acumulado de uma vez (a onda de choque que já existe).
      const pulseSizes = [450, 320, 200, 90];
      pulseSizes.forEach((size, i)=>{
        setTimeout(()=>{
          if(!target.alive || !target.voltraDetonating) return;
          const enemiesNow = units.filter(o=>o.alive && o.team!==target.team);
          enemiesNow.forEach(o=>{ if(canVoltraPull(target,o)) pullAdjacent(target,o); });
          spawnShrinkingRing(target.rx, target.ry, size, '#f5e663');
          triggerScreenShake(3+i, 150);
        }, i*1000);
      });
    } else {
      target.hp=0; target.alive=false;
      if(stacksEnabled) explodeCombustion(target);
      log(`${target.name} caiu em combate.`, 'sys');
      if(target.team==='player'){ roundDeaths.push(target.name); recordMatchDeath(target); }
      if(target.team==='corrupted'){
        const nearby = units.filter(o=>o.alive && hexDistance(o,target)<=1);
        if(nearby.length){
          const explodeDmg = Math.round(target.maxhp*0.35);
          const explodeSource = {element:'corrupted', team:'corrupted', champId:'devorador', name:target.name};
          nearby.forEach(o=> applyDamage(explodeSource, o, explodeDmg, '💥', true));
          spawnCastEffect(target.rx, target.ry, '#9b4fd9');
          triggerScreenShake(5, 150);
        }
      }
      if(target.champId==='nerith'){
        const tentacles = units.filter(o=>o.alive && o.isTentacle && o.tentacleParentId===target.id);
        if(tentacles.length){
          tentacles.forEach(t=>{ t.tentacleFrenzy = true; });
          spawnFloatText(target.rx, target.ry-40, 'TENTÁCULOS ENLOUQUECEM!', '#4f9fd4');
          const nerithPhrase = randomPhrase('nerith_frenzy');
          spawnFloatText(target.rx, target.ry-64, nerithPhrase, '#4f9fd4', 'dramatic');
          log(`${target.name}: "${nerithPhrase}"`, 'hl');
          triggerScreenShake(8, 260);
          log(`Os tentáculos de ${target.name} entram em frenesi!`, 'hl');
        }
      }
      if(target.champId==='jedegar'){
        const jedegarDeathPhrase = 'A morte é apenas uma nova etapa de nossa ascensão!';
        spawnCastEffect(target.rx, target.ry, '#8a6a4a');
        spawnFloatText(target.rx, target.ry-64, jedegarDeathPhrase, '#8a6a4a', 'dramatic');
        log(`${target.name}: "${jedegarDeathPhrase}"`, 'hl');
        triggerScreenShake(10, 320);
        const jedegarAllies = units.filter(o=>o.alive && o.team===target.team && o.id!==target.id);
        if(jedegarAllies.length){
          jedegarAllies.sort((a,b)=>(a.hp/a.maxhp)-(b.hp/b.maxhp));
          const jedegarChosen = jedegarAllies[0];
          jedegarChosen.jedegarShieldUntil = now + 5000;
          jedegarChosen.jedegarDeathBuffUntil = now + 5000;
          spawnCastEffect(jedegarChosen.rx, jedegarChosen.ry, '#8a6a4a');
          spawnFloatText(jedegarChosen.rx, jedegarChosen.ry-34, 'BÊNÇÃO DE JEDEGAR', '#8a6a4a');
          log(`${target.name} ergue um círculo protetor ao redor de ${jedegarChosen.name} — escudo, dano e velocidade de ataque por 5 segundos!`, 'hl');
        }
        const jedegarDeadId = target.id;
        setTimeout(()=>{
          Object.keys(jedegarStructures).forEach(k=>{
            if(jedegarStructures[k].ownerId === jedegarDeadId) delete jedegarStructures[k];
          });
        }, 5000);
      }
      if(target.isTentacle){
        const parent = units.find(x=>x.id===target.tentacleParentId);
        if(parent && parent.alive){
          const remaining = units.filter(o=>o.alive && o.isTentacle && o.tentacleParentId===parent.id).length;
          if(remaining===3) parent.tentacleCooldown = 1500; // ela tinha o limite de 4, abriu vaga — reabastece rápido
        }
      }
      if(mode==='pve' && attacker.team==='player' && (target.team==='enemy' || target.team==='corrupted')){
        const xpAmt = (2 + Math.floor(wave/6)) + (target.team==='corrupted' ? 3 : 0);
        if(!invasion?.rupture){
          waveXpPool += xpAmt;
          if(!corruptionTick) spawnFloatText(attacker.rx, attacker.ry-34, `+${formatXp(xpAmt)} xp (time)`, '#e8c250');
        }
        const stats = ensureMatchStats(attacker.champId);
        stats.kills = (stats.kills ?? 0)+1;
        if(corruptionTick) stats.corruptionKills = (stats.corruptionKills || 0)+1;
        if(stacksEnabled && attacker.champId==='nyx' && attacker.alive) triggerPredatoryInstinct(attacker);
        if(hasItem(attacker,'fragmento_corrompido') && Math.random()<0.25 && attacker.alive && attacker.hp<attacker.maxhp){
          const healAmt = Math.round(attacker.maxhp*0.15);
          attacker.hp = Math.min(attacker.maxhp, attacker.hp+healAmt);
          spawnFloatText(attacker.rx, attacker.ry-30, `+${healAmt} ✨`, '#9b4fd9');
        }
        if(target.team==='corrupted'){
          spawnFloatText(target.rx, target.ry-24, `Purificado`, '#9b4fd9');
          trackCorruptedKill();
        }
        if(target.isBoss){
          unlockAchievement('boss_slayer');
          if(target.special && target.borrowedChampPower) unlockAchievement('double_boss_slayer');
          if(Math.random() < 0.4){
            const relicIds = Object.keys(ITEM_CATALOG).filter(id=>ITEM_CATALOG[id].isRelic);
            const relicId = relicIds[Math.floor(Math.random()*relicIds.length)];
            itemInventory[relicId] = (itemInventory[relicId]||0) + 1;
            spawnFloatText(target.rx, target.ry-50, `✨ ${ITEM_CATALOG[relicId].name}!`, '#e8c250', 'dramatic');
            log(`✨ ${target.name} deixou cair uma relíquia: ${ITEM_CATALOG[relicId].name}!`, 'hl');
          }
          if(!bossCountedThisWave){
            bossCountedThisWave = true;
            bossDefeatCount++;
            if(bossDefeatCount%3===0) pendingBlessingChoice = true;
          }
        }
        if(!corruptionTick && target.team==='enemy' && isPassiveMoment(attacker) && !units.some(o=>o.alive && o.team==='enemy')){
          triggerFinisherSequence(resolveRealAttacker(attacker), ()=>{ checkVictory(); });
        }
      }
    }
  }
  if(!corruptionTick && dmg>0 && target.alive && target.hp>0) markAbsoluteCorruption(attacker,target);
}

const applyCoreDamage = applyDamage;

// Corrente Elétrica da Voltra: eletrifica o alvo (reduz velocidade), propaga pra outro inimigo a até 3 blocos
// (25% mais fraca a cada salto), e acumula carga até estourar a Sobrecarga.
function applyElectricChain(u, target, visited, fromX, fromY){
  if(!visited) visited = new Set();
  if(visited.has(target.id)) return;
  visited.add(target.id);
  const now = performance.now();
  const baseSlowPct = Math.min(0.5, Math.max(0.1, u.atk*0.012));
  const hopFactor = Math.pow(0.75, visited.size-1);
  target.electroSlowPct = baseSlowPct*hopFactor;
  target.electroSlowUntil = now + 3000;
  if(stacksEnabled) target.slowSource = u.id;
  spawnFloatText(target.rx, target.ry-30, 'ELETRIFICADO', '#f5e663');
  spawnCastEffect(target.rx, target.ry, '#f5e663');
  if(fromX!==undefined) spawnLightningBolt(fromX, fromY, target.rx, target.ry);
  u.chainCharge = (u.chainCharge||0) + 1;
  if(u.chainCharge>=10 && now>=(u.overchargeUntil||0)){
    u.chainCharge = 0;
    u.overchargeUntil = now + 5000;
    spawnFloatText(u.rx, u.ry-40, 'SOBRECARGA!', '#f5e663');
    const voltraOverchargePhrase = randomPhrase('voltra_overcharge');
    spawnFloatText(u.rx, u.ry-64, voltraOverchargePhrase, '#f5e663', 'dramatic');
    log(`${u.name}: "${voltraOverchargePhrase}"`, 'hl');
    log(`${u.name} entra em Sobrecarga! Se morrer nos próximos 5s, explode numa onda de choque.`, 'hl');
    triggerScreenShake(7,220);
  }
  const targetX = target.rx, targetY = target.ry;
  setTimeout(()=>{
    if(!u.alive) return;
    const next = units.find(o=>o.alive && o.team!==u.team && !visited.has(o.id) && hexDistance(o,target)<=3);
    if(next) applyElectricChain(u, next, visited, targetX, targetY);
  }, 1000); // 1s de atraso entre cada salto, pra dar tempo do raio visual passar de um pro outro
}

// Onda de choque da Voltra: dispara quando um inimigo eletrificado morre durante a Sobrecarga —
// paralisa todo mundo do lado inimigo por 5s, com dano que escala conforme quantos estavam na corrente/por perto.
// Onda de choque da Voltra: dispara quando ELA MESMA morre durante a própria Sobrecarga —
// puxa todo inimigo pra perto de onde ela caiu, paralisa todo mundo por 5s, com dano que escala
// conforme quantos inimigos estavam eletrificados/por perto.
function canVoltraPull(voltra,target){
  return !stacksEnabled || voltra.champId!=='voltra' || voltra.team!=='player' || hexDistance(voltra,target)<=5;
}

function triggerElectricShockwave(voltra, deadUnit){
  const now = performance.now();
  const chainedCount = units.filter(o=>o.alive && o.team!==voltra.team && o.electroSlowUntil && now<o.electroSlowUntil).length;
  const nearbyCount = units.filter(o=>o.alive && o.team!==voltra.team && hexDistance(o,deadUnit)<=3).length;
  const speedBonus = 1 + Math.max(0, voltra.speed - 1) * 2; // quanto mais velocidade de ataque, mais forte a onda
  const shockDmg = Math.round((90 + (chainedCount+nearbyCount)*25) * speedBonus);
  const targets = units.filter(o=>o.alive && o.team!==voltra.team);
  const hadTargets = targets.length>0;
  const shockSource = {element:'eletrico', team:voltra.team, champId:voltra.champId, name:voltra.name};
  targets.forEach(o=>{
    if(canVoltraPull(voltra,o)) pullAdjacent(voltra, o);
    applyCC(o, 5000, 'eletrico');
    applyDamage(shockSource, o, shockDmg, '⚡ONDA', true);
  });
  const isWipe = hadTargets && voltra.team==='player' && !units.some(o=>o.alive && o.team!==voltra.team);
  if(isWipe) unlockAchievement('voltra_wipe');
  spawnFloatText(deadUnit.rx, deadUnit.ry-40, 'ONDA DE CHOQUE!', '#f5e663');
  spawnShockwaveRing(deadUnit.rx, deadUnit.ry, 520, '#f5e663', 0);
  spawnShockwaveRing(deadUnit.rx, deadUnit.ry, 520, '#fff2a8', 120);
  log(`${voltra.name} morre em Sobrecarga e detona uma onda de choque${stacksEnabled && voltra.team==='player' ? ' — puxa inimigos até cinco hexágonos e paralisa o lado inimigo por 5s!' : ' — puxa e paraliza todos os inimigos por 5s!'}`, 'hl');
  triggerScreenShake(10, 320);
  if(mode==='pve' && isWipe){
    triggerFinisherSequence(voltra, ()=>{ checkVictory(); });
  }
}

let tentacleIdCounter = 80000;
// Nerith invoca tentáculos perto de quem ela está atacando — eles não se movem, batem com alcance 3,
// têm pouca vida e dano considerável. Até 5 vivos por vez.
function spawnNerithTentacle(nerith){
  const aliveTentacles = units.filter(o=>o.alive && o.isTentacle && o.tentacleParentId===nerith.id);
  if(aliveTentacles.length>=4) return;
  const center = {q:nerith.q, r:nerith.r};
  const occ = occupiedMap();
  const candidates = allHexes.filter(h=>hexDistance(h,center)<=2 && !isBlockedTile(h) && occ[hexKey(h)]===undefined);
  if(candidates.length===0) return;
  const spot = candidates[Math.floor(Math.random()*candidates.length)];
  const starMult = 1 + (nerith.stars-1)*0.15;
  const def = {name:'Tentáculo', element:'agua', hp:Math.round(28*starMult), atk:Math.round(22*starMult), range:3, speed:1};
  const statOverride = {hp:def.hp, atk:def.atk, range:3, speed:1, dmgReduction:0};
  const t = makeUnit(tentacleIdCounter++, nerith.team, 'tentaculo', def, 1, spot.q, spot.r, statOverride, 1, []);
  t.isTentacle = true;
  t.cantMove = true;
  t.tentacleParentId = nerith.id;
  t.spawnPortalUntil = performance.now() + 900; // mesmo efeito de portal das criaturas corrompidas
  t.actionTimer = 900;
  units.push(t);
  spawnCastEffect(t.rx, t.ry, '#4f9fd4');
  if(aliveTentacles.length+1>=4) unlockAchievement('nerith_swarm');
}
function getTentacleTarget(t){
  const parent = units.find(x=>x.id===t.tentacleParentId);
  if(!t.tentacleFrenzy && parent && parent.alive && parent.attackAnim){
    const parentTarget = units.find(x=>x.id===parent.attackAnim.targetId && x.alive);
    if(parentTarget && hexDistance(t,parentTarget)<=t.range) return parentTarget;
  }
  const inRange = units.filter(o=>o.alive && o.team!==t.team && hexDistance(t,o)<=t.range);
  if(inRange.length===0) return null;
  return inRange[Math.floor(Math.random()*inRange.length)];
}

function tryAttackNearbyStructure(u){
  const now = performance.now();
  const entries = Object.entries(jedegarStructures).filter(([k,s])=> s.ownerTeam !== u.team && hexDistance(u,s) <= u.range);
  if(entries.length===0) return false;
  const [key, s] = entries[0];
  s.hitsTaken += 1;
  const p = hexToPixel(s.q, s.r);
  spawnFloatText(p.x, p.y-20, 'PILAR ATINGIDO', '#c9a53a');
  triggerScreenShake(3, 150);
  // libera energia: fortalece os pilares aliados próximos por 3s
  Object.values(jedegarStructures).forEach(other=>{
    if(other===s || other.ownerTeam!==s.ownerTeam) return;
    if(hexDistance(other, s) <= 2) other.boostUntil = now + 3000;
  });
  const needed = u.isBoss ? 1 : s.hitsNeeded;
  if(s.hitsTaken >= needed){
    delete jedegarStructures[key];
    log('Um pilar de Jedegar foi destruído.', 'sys');
  }
  return true;
}
function chooseStanceTarget(u, original){
  const stance = combatStance(u.stance);
  if(!original || stance==='standard' || u.isTentacle) return original;
  const enemies = units.filter(enemy=>enemy.alive && enemy.team!==u.team);
  if(enemies.some(enemy=>enemy.taunt && hexDistance(u,enemy)<=enemy.taunt)) return original;
  const inRange = enemies.filter(enemy=>hexDistance(u,enemy)<=u.range);
  if(hasItem(u,'olho_falcao') && u.range>1 && inRange.length) return original;
  // Preserve the class rework when its preferred marksman is reachable.
  if(window.FerroClasses?.get(u.champId)==='lutador' &&
    window.FerroClasses?.get(original.champId)==='atirador') return original;
  const distance = (a,b)=>hexDistance(u,a)-hexDistance(u,b);
  if(stance==='aggressive' || stance==='defensive'){
    return inRange.sort(stance==='aggressive' ? (a,b)=>a.hp-b.hp || distance(a,b) : distance)[0] || original;
  }
  const hpRatio = unit=>unit.hp/Math.max(1,unit.maxhp);
  let candidates = enemies;
  let priority = (a,b)=>hpRatio(a)-hpRatio(b) || distance(a,b);
  if(stance==='guard'){
    const ally = units.filter(unit=>unit!==u && unit.alive && unit.team===u.team && hpRatio(unit)<=0.6)
      .sort((a,b)=>hpRatio(a)-hpRatio(b) || distance(a,b))[0];
    if(!ally) return original;
    candidates = enemies.filter(enemy=>hexDistance(ally,enemy)<=Math.max(2,enemy.range));
    priority = (a,b)=>hexDistance(ally,a)-hexDistance(ally,b) || distance(a,b);
  }
  const occupied = occupiedMap();
  return candidates.sort(priority).slice(0,3).find(enemy=>hexDistance(u,enemy)<=u.range ||
    (!u.cantMove && findPathStep(u,enemy,u.range,occupied))) || original;
}

function triggerPredatoryInstinct(nyx){
  if(nyx.predatoryCooldown>0 || nyx.negativeControls?.length) return;
  const candidates = units.filter(enemy=>enemy.alive && enemy.team!==nyx.team && hexDistance(nyx,enemy)<=4)
    .sort((a,b)=>a.hp/a.maxhp-b.hp/b.maxhp || hexDistance(nyx,a)-hexDistance(nyx,b));
  for(const enemy of candidates){
    if(hexDistance(nyx,enemy)<=nyx.range || !tryMoveToward(nyx,enemy)) continue;
    nyx.predatoryBonus = true;
    nyx.predatoryCooldown = 1800;
    log('Nyx avança com Instinto Predatório.','hl');
    recordStackEvent('nyx-advance',{target:enemy.id});
    break;
  }
}

function unitStaminaTick(unit,dt){
  const position = hexKey(unit);
  unit.strideCooldown = Math.max(0,(unit.strideCooldown||0)-dt);
  if(!unit.strideCooldown) unit.strideActive = false;
  if(!unit.strideActive && unit.staminaPosition===position && !unit.strideCooldown){
    unit.stamina = Math.min(4,(unit.stamina ?? 4)+dt/1200);
  }
  unit.staminaPosition = position;
}

function zephStride(unit,target){
  if(!stacksEnabled || unit.champId!=='zeph' || unit.team!=='player' || unit.cantMove || unit.negativeControls?.length) return;
  const stamina = unit.stamina ?? 4;
  if(stamina<1 || (unit.strideCooldown>0 && !unit.strideActive)) return;
  const occupied = occupiedMap();
  const distance = hexDistance(unit,target);
  const slot = neighbors(unit).find(hex=>inGrid(hex) && !isBlockedTile(hex) &&
    occupied[hexKey(hex)]===undefined && hexDistance(hex,target)>=distance && hexDistance(hex,target)<=unit.range);
  if(!slot) return;
  unit.q = slot.q;
  unit.r = slot.r;
  const point = hexToPixel(slot.q,slot.r);
  unit.targetRx = point.x;
  unit.targetRy = point.y;
  checkPortalTeleport(unit);
  unit.stamina = stamina-1;
  unit.strideActive = unit.stamina>=1;
  unit.strideCooldown = 1800;
  unit.strideShot = true;
  recordStackEvent('zeph-stride',{remaining:unit.stamina});
}

function doAction(u){
  // pilares da Jedegar viram alvo de verdade — se tiver um por perto, tem uma chance boa
  // de atacar ele em vez do inimigo normal, senão eles nunca eram destruídos na prática.
  if(!u.isTentacle && Math.random() < 0.35 && tryAttackNearbyStructure(u)) return;
  const targetStart = frameCaptureActive ? performance.now() : 0;
  const original = u.isTentacle ? getTentacleTarget(u) : nearestEnemy(u);
  const target = chooseStanceTarget(u, original);
  if(frameCaptureActive){ frameTargetMs += performance.now()-targetStart; frameTargetCalls++; }
  if(!target){
    tryAttackNearbyStructure(u);
    return;
  }
  const dist = hexDistance(u,target);
  if(dist <= u.range){
    if(u.stance==='defensive') u.stanceWait = 0;
    zephStride(u,target);
    if(!u.strideShot && u.range>1 && dist===1 && !u.cantMove && performance.now() >= (u.kiteCooldownUntil||0)){
      // atiradores tentam se afastar do corpo a corpo, mas só a cada 5s (senão fica fugindo toda hora)
      const occ = occupiedMap();
      const retreatOptions = neighbors(u).filter(n=>inGrid(n) && !isBlockedTile(n) && occ[hexKey(n)]===undefined && hexDistance(n,target) > dist);
      if(retreatOptions.length){
        const dest = retreatOptions[Math.floor(Math.random()*retreatOptions.length)];
        u.q = dest.q; u.r = dest.r;
        const p = hexToPixel(u.q,u.r);
        u.targetRx = p.x; u.targetRy = p.y;
        checkPortalTeleport(u);
        u.kiteCooldownUntil = performance.now() + 5000;
        return;
      }
    }
    if(currentWeather==='vento_forte' && u.range>1 && Math.random()<0.15){
      spawnFloatText(u.rx, u.ry-24, 'ERROU (vento)', '#7fd49a');
      log(`${u.name} erra o tiro por causa do vento forte.`, 'sys');
      return;
    }
    u.attackAnim = {targetId:target.id, start:performance.now(), duration:280};
    let dmg = u.atk;
    if(u.range>1){
      const distBonus = 1 + Math.max(0, dist-1)*0.08;
      dmg = Math.round(dmg*distBonus);
    }
    if(u.champId==='shecry'){
      const missingFrac = 1 - (u.hp/u.maxhp);
      dmg = Math.round(dmg*(1 + missingFrac*1.2));
    }

    const baseImpactDamage = dmg;
    if(u.predatoryBonus){ dmg = Math.round(dmg*1.35); u.predatoryBonus = false; }
    if(tryKairoInterrupt(u)){ applyDamage(u,target,dmg); return; }

    if(u.special==='lanca'){
      u.hitCount++;
      if(u.hitCount%3===0){ recordEnemySpecial(u); dmg=Math.round(dmg*1.8); applyDamage(u,target,dmg,'⚔'); spawnCastEffect(target.rx,target.ry,u.color); triggerScreenShake(5,150); return; }
    }

    if(u.special==='perfuro'){
      u.hitCount++;
      if(u.hitCount%4===0){ recordEnemySpecial(u); dmg=Math.round(dmg*1.6); applyDamage(u,target,dmg,'🎯',true); spawnCastEffect(target.rx,target.ry,u.color); return; }
    }

    if(u.special==='rajada'){
      u.hitCount++;
      if(u.hitCount%3===0){
        recordEnemySpecial(u);
        applyDamage(u,target,dmg,'⚡'); spawnCastEffect(u.rx,u.ry,u.color);
        if(target.alive) applyDamage(u,target,baseImpactDamage,'⚡');
        spawnCastEffect(target.rx,target.ry,u.color);
        return;
      }
    }

    if(u.special==='chuva'){
      u.hitCount++;
      if(u.hitCount%4===0){
        const others = units.filter(o=>o.alive && o.team!==u.team && o.id!==target.id);
        if(others.length){
          const r = others[Math.floor(Math.random()*others.length)];
          applyDamage(u, r, Math.round(u.atk*0.7), '➹');
          spawnCastEffect(r.rx, r.ry, u.color);
        }
      }
    }

    if(u.special==='furia'){
      const missing = 1-(u.hp/u.maxhp);
      dmg = Math.round(dmg*(1+missing*0.8));
      const inFrenzy = u.frenzyUntil && performance.now() < u.frenzyUntil;
      if(inFrenzy) dmg = Math.round(dmg*(1.5 + 0.10*((u.stars||1)-1)));
      u.hitCount++;
      if(u.hitCount%4===0){ dmg = Math.round(dmg*1.6); applyDamage(u,target,dmg,'🔥'); spawnCastEffect(target.rx,target.ry,u.color); return; }
      if(missing>0.3 || inFrenzy) spawnCastEffect(u.rx,u.ry, inFrenzy ? '#e0693a' : u.color);
    }

    if(u.special==='couraca'){
      u.hitCount++;
      if(u.hitCount%4===0){
        dmg = Math.round(dmg*1.5);
        applyDamage(u,target,dmg,'⛰');
        u.hp = Math.min(u.maxhp, u.hp + Math.round(u.maxhp*0.10));
        spawnCastEffect(u.rx,u.ry,u.color);
        triggerScreenShake(6,180);
        return;
      }
    }

    if(u.special==='ima'){
      u.hitCount++;
      if(u.hitCount%4===0 && u.imaUsesLeft>0){
        u.imaUsesLeft--;
        u.imaProcAt = performance.now();
        dmg = Math.round(dmg*1.5);
        applyDamage(u,target,dmg,'🧲');
        if(target.alive) pullAdjacent(u, target);
        const others = units.filter(o=>o.alive && o.team!==u.team && o.id!==target.id);
        others.forEach(o=>knockbackUnit(u, o, 2));
        spawnCastEffect(target.rx, target.ry, u.color);
        spawnFloatText(u.rx, u.ry-40, `ÍMÃ (${u.imaUsesLeft} restantes)`, u.color);
        triggerScreenShake(5,150);
        return;
      }
    }

    if(u.special==='congelamento'){
      u.hitCount++;
      const freezeInterval = u.champId==='frosk' ? 4 : 5;
      if(u.hitCount%freezeInterval===0){
        recordEnemySpecial(u);
        const freezeDmg = u.champId==='frosk' ? Math.round(dmg*1.3) : dmg;
        applyDamage(u,target,freezeDmg,'❄');
        if(target.alive){
          const stunMs = u.champId==='frosk' ? 1500 : 500;
          const appliedMs = applyCC(target, stunMs, 'gelo', u, 'freeze');
          if(u.specialTelemetry) u.specialTelemetry.control.push({
            kind:'freeze', target:target.id, requestedMs:stunMs, appliedMs
          });
          spawnFloatText(target.rx, target.ry-40, 'CONGELADO', u.color);
          spawnCastEffect(target.rx, target.ry, u.color);
        }
        return;
      }
    }

    applyCombustion(u,target,'direct');
    if(u.champId==='voltra'){
      applyDamage(u,target,dmg);
      if(target.alive) applyElectricChain(u, target, null, u.rx, u.ry);
    } else {
      applyDamage(u,target,dmg);
    }

    if((u.champId==='raio' || u.borrowedChampPower==='raio') && !u.comboActive){
      u.hitCount++;
      if(u.hitCount>=5){ triggerComboUltimate(u, null); u.hitCount = 0; }
    }

    if(u.special==='explosao'){
      u.hitCount++;
      if(u.hitCount%3===0){
        const enemies = units.filter(o=>o.alive && o.team!==u.team && o.id!==target.id);
        enemies.sort((a,b)=>hexDistance(target,a)-hexDistance(target,b));
        const secondary = enemies[0];
        if(secondary && hexDistance(target,secondary)<=1){
          if(combustionSplash) applyCombustion(u,secondary,'native-explosion');
          applyDamage(u,secondary,u.atk,'✹');
          spawnCastEffect(secondary.rx,secondary.ry,u.color);
        }
      }
    }

    if(u.special==='cura'){
      u.hitCount++;
      if(u.hitCount%4===0){
        const allies = units.filter(o=>o.alive && o.team===u.team && o.hp<o.maxhp);
        allies.sort((a,b)=>(a.hp/a.maxhp)-(b.hp/b.maxhp));
        if(allies[0]){ const before = allies[0].hp; allies[0].hp = Math.min(allies[0].maxhp, allies[0].hp+Math.round(allies[0].maxhp*0.25));
          recordEnemySpecial(u);
          if(u.specialTelemetry){
            u.specialTelemetry.healing += allies[0].hp-before;
            (u.specialTelemetry.heals ||= []).push({target:allies[0].id,before,after:allies[0].hp});
          } spawnFloatText(allies[0].rx, allies[0].ry-24, '+cura', '#7bbf6a'); spawnCastEffect(allies[0].rx, allies[0].ry, u.color); log(`${u.name} cura ${allies[0].name}.`,'hl'); }
      }
    }
  } else {
    if(u.cantMove) return; // tentáculos não se movem, só atacam se o alvo entrar no alcance
    if(u.barrierUntil && performance.now() < u.barrierUntil) return; // imóvel durante a barreira
    if(u.stance==='defensive' && !target.taunt && u.stanceWait++ < 2) return;
    if(!tryMoveToward(u, target) && target!==original) tryMoveToward(u, original);
  }
}

function consumeNegativeControl(unit,dt){
  unit.controlResistanceRemaining = Math.max(0,(unit.controlResistanceRemaining||0)-dt);
  const queue = unit.negativeControls;
  while(dt>0 && queue?.length){
    const used = Math.min(dt,queue[0].remaining);
    queue[0].remaining -= used;
    dt -= used;
    if(queue[0].remaining<=0) queue.shift();
  }
  return dt;
}

let magneticDomain = null;
let stackEvents = [];
function recordStackEvent(type, detail){
  if(stacksEnabled && stackEvents.length<200) stackEvents.push({type,...detail});
}
let resolvingDomainHit = false;

function domainPriority(enemy){
  return enemy.taunt || enemy.special==='couraca' ? 0 : enemy.range>1 ? 2 : 1;
}

function beginMagneticDomain(dt){
  const ima = units.find(unit=>unit.alive && unit.team==='player' && unit.champId==='ima' && unit.domainUsesLeft>0);
  if(!ima) return;
  ima.domainCooldown = (ima.domainCooldown ?? 3500)-dt;
  if(ima.domainCooldown>0 || ima.negativeControls?.length) return;
  const target = units.filter(unit=>unit.alive && unit.team==='enemy' && !unit.isBoss && !unit.isDisciple &&
    !unit.isTentacle && !unit.isWave60Boss && !unit.borrowedChampPower && unit.element!=='corrupted' &&
    !unit.comboActive && !unit.ghostUntil && hexDistance(ima,unit)<=5)
    .sort((a,b)=>domainPriority(a)-domainPriority(b) || hexDistance(ima,a)-hexDistance(ima,b))[0];
  if(!target) return;
  const pair = [ima,target];
  const stolen = {atk:target.atk*.3,speed:target.speed*.3,dmgReduction:(target.dmgReduction||0)*.3};
  for(const [key,value] of Object.entries(stolen)){
    ima[key] += value;
    target[key] -= value;
  }
  for(const unit of pair) unit.inMagneticDomain = true;
  units = units.filter(unit=>!pair.includes(unit));
  ima.domainUsesLeft--;
  ima.domainCooldown = 3000;
  magneticDomain = {pair,stolen,remaining:5000,timers:pair.map((unit,index)=>invasionFixture==='domain' && index===0 ? 0 : Math.max(0,unit.actionTimer))};
  log(`Ímã isola ${target.name} no Domínio Ferromagnético · ${ima.domainUsesLeft} usos restantes.`,'hl');
  recordStackEvent('domain-start',{target:target.id,category:['tanque','lutador','atirador'][domainPriority(target)],stolen,remainingUses:ima.domainUsesLeft});
}

function endMagneticDomain(){
  const {pair:[ima,target],stolen,timers,remaining} = magneticDomain;
  ima.actionTimer = Math.max(0,timers[0]);
  if(invasionFixture==='domain') ima.actionTimer = 60000;
  target.actionTimer = Math.max(0,timers[1]);
  const won = ima.alive && !target.alive;
  for(const [key,value] of Object.entries(stolen)){
    if(!won) ima[key] -= value;
    target[key] += value;
  }
  if(won && Object.hasOwn(ENEMY_CYCLIC_SPECIALS,target.special)){
    ima.special = target.special;
    ima.hitCount = 0;
  }
  recordStackEvent('domain-end',{target:target.id,result:won?'victory':ima.alive?'expired':'defeat',durationMs:5000-remaining,retained:won?stolen:{},copied:won && Object.hasOwn(ENEMY_CYCLIC_SPECIALS,target.special)?target.special:null,remainingUses:ima.domainUsesLeft});
  magneticDomain = null;
  for(const unit of [ima,target]){
    unit.inMagneticDomain = false;
    if(unit.alive && (isBlockedTile(unit) || units.some(other=>other.alive && hexKey(other)===hexKey(unit)))){
      const occupied = occupiedMap();
      const slot = allHexes.filter(hex=>!isBlockedTile(hex) && occupied[hexKey(hex)]===undefined)
        .sort((a,b)=>hexDistance(unit,a)-hexDistance(unit,b))[0];
      if(slot){
        Object.assign(unit,slot);
        const point = hexToPixel(unit.q,unit.r);
        unit.rx = unit.targetRx = point.x;
        unit.ry = unit.targetRy = point.y;
      }
    }
    units.push(unit);
  }
  log(won ? 'Ímã venceu o domínio e conserva os ganhos nesta onda.' : 'O Domínio Ferromagnético terminou.','hl');
}

function updateMagneticDomain(dt){
  if(!magneticDomain){ beginMagneticDomain(dt); return; }
  const domain = magneticDomain;
  const elapsed = Math.min(dt,domain.remaining);
  domain.remaining -= elapsed;
  const arenaUnits = units;
  units = domain.pair;
  resolvingDomainHit = true;
  try{ domain.pair.forEach(unit=>updateAbsoluteCorruption(unit,elapsed)); }
  finally{ resolvingDomainHit = false; units = arenaUnits; }
  // Only the duelists can receive and deliver these basic strikes.
  for(let index=0;index<2;index++){
    const attacker = domain.pair[index], target = domain.pair[1-index];
    domain.timers[index] -= consumeNegativeControl(attacker,elapsed);
  }
  while(domain.pair.every(unit=>unit.alive)){
    const index = domain.timers[0]<=domain.timers[1] ? 0 : 1;
    if(domain.timers[index]>0) break;
    const attacker = domain.pair[index], target = domain.pair[1-index];
    domain.timers[index] += 900/Math.max(.1,attacker.speed);
    const arena = units;
    units = domain.pair;
    resolvingDomainHit = true;
    try{ applyDamage(attacker,target,Math.round(attacker.atk),'◇'); }
    finally{ resolvingDomainHit = false; units = arena; }
  }
  if(domain.remaining<=0 || domain.pair.some(unit=>!unit.alive)){
    endMagneticDomain();
    return domain.pair;
  }
}

function updateBattleLogic(dt){
  if(finisherActive) return; // pausa a física normal enquanto a cinemática do golpe final roda
  const returned = stacksEnabled && mode==='pve' ? updateMagneticDomain(dt) : null;
  const now = performance.now();
  units.forEach(u=>{
    if(!u.alive || returned?.includes(u)) return;

    updateAbsoluteCorruption(u,dt);
    if(!u.alive) return;
    if(stacksEnabled){ updateCombustion(u,dt); if(!u.alive) return; }

    if(u.voltraDetonating && now >= u.voltraDetonateUntil){
      u.voltraDetonating = false;
      u.hp = 0; u.alive = false;
      log(`${u.name} caiu em combate.`, 'sys');
      if(u.team==='player'){ roundDeaths.push(u.name); recordMatchDeath(u); }
      triggerElectricShockwave(u, u);
      return;
    }

    if(u.ghostUntil){
      if(now >= u.ghostUntil){
        const target = units.find(x=>x.id===u.ghostTargetId);
        if(target && !target.alive){
          u.q = target.q; u.r = target.r;
          const p = hexToPixel(u.q,u.r);
          u.rx=p.x; u.ry=p.y; u.targetRx=p.x; u.targetRy=p.y;
          u.hp = Math.min(u.maxhp, Math.round(u.maxhp*0.60*passiveAmp(u)));
          u.ghostUntil = 0; u.ghostTargetId = null;
          if(u.champId==='gelida'){
            if(owned['gelida']) owned['gelida'].gelidaRevivesUsed = (owned['gelida'].gelidaRevivesUsed||0) + 1;
            const usedNow = owned['gelida'] ? owned['gelida'].gelidaRevivesUsed : 1;
            u.gelidaDmgBuffUntil = now + 999999; // dura até o fim da onda (unidade é recriada do zero na próxima)
            spawnFloatText(u.rx, u.ry-46, 'FÚRIA GLACIAL!', '#8fd4e8');
            const left = Math.max(0, 2-usedNow);
            log(`${u.name} volta com muito mais força até o fim da onda! (${left} renascimento${left===1?'':'s'} restante${left===1?'':'s'})`, 'hl');
          }
          spawnCastEffect(u.rx, u.ry, '#8fd4e8');
          spawnFloatText(u.rx, u.ry-34, 'RENASCEU!', '#8fd4e8');
          if(u.champId==='gelida'){
            const gelidaRevivePhrase = randomPhrase('gelida_revive');
            spawnFloatText(u.rx, u.ry-58, gelidaRevivePhrase, '#8fd4e8', 'dramatic');
            log(`${u.name}: "${gelidaRevivePhrase}"`, 'hl');
          }
          log(`${u.name} toma o lugar do inimigo e volta à batalha!`, 'hl');
        } else {
          u.hp = 0; u.alive = false; u.ghostUntil = 0;
          log(`${u.name} não resistiu e caiu de vez.`, 'sys');
          if(u.team==='player'){ roundDeaths.push(u.name); recordMatchDeath(u); }
          return;
        }
      } else {
        return; // em espectro: não age nem sofre dano (imunidade tratada em applyDamage)
      }
    }

    if(u.champId==='raio' && !u.comboHpArmed && u.hp/u.maxhp>0.25){
      u.comboHpArmed = true;
    }

    if(u.champId==='ferrha' && u.barrierUsed && u.barrierUntil && now>=u.barrierUntil && !u.barrierFollowupDone){
      u.barrierFollowupDone = true;
      const nearby = units.filter(o=>o.alive && o.team!==u.team && hexDistance(u,o)<=5);
      if(nearby.length){
        nearby.forEach(o=>{
          pullAdjacent(u, o);
          applyCC(o, 1600, 'metal');
        });
        spawnCastEffect(u.rx, u.ry, u.color);
        spawnFloatText(u.rx, u.ry-40, 'ATRAÇÃO!', u.color);
        const ferrhaPullPhrase = randomPhrase('ferrha_pull');
        spawnFloatText(u.rx, u.ry-64, ferrhaPullPhrase, u.color, 'dramatic');
        log(`${u.name}: "${ferrhaPullPhrase}"`, 'hl');
        log(`${u.name} puxa os inimigos de volta pra perto e os atordoa!`, 'hl');
        triggerScreenShake(7, 200);
      }
    }

    if(u.alive && u.hp<u.maxhp && hasItem(u,'vigor_absoluto') && now>=u.vigorRegenAt){
      u.vigorRegenAt = now + 3000;
      const healAmt = Math.round(u.maxhp*0.02);
      u.hp = Math.min(u.maxhp, u.hp+healAmt);
      spawnFloatText(u.rx, u.ry-24, `+${healAmt}`, '#7bbf6a');
    }

    if(u.isWave60Boss && u.alive){
      if(now >= u.ecoBlastAt){
        u.ecoBlastAt = now + 5000;
        const targets = units.filter(o=>o.alive && o.team==='player' && hexDistance(u,o)<=3);
        const blastSource = {element:'corrupted', team:'enemy', champId:'eco_rachadura', name:u.name};
        spawnShockwaveRing(u.rx, u.ry, 220, '#9b4fd9', 0);
        spawnFloatText(u.rx, u.ry-40, 'RAJADA DE ENERGIA!', '#9b4fd9');
        log(`${u.name} solta uma rajada de energia!`, 'hl');
        triggerScreenShake(10, 300);
        setTimeout(()=>{
          targets.forEach(o=>{ if(o.alive) applyDamage(blastSource, o, Math.round(u.atk*1.8), '💥', true); });
        }, 350);
      }
      if(now >= u.ecoSummonAt){
        u.ecoSummonAt = now + 9000;
        const occ = occupiedMap();
        const nearby = neighbors(u).filter(n=>inGrid(n) && !isBlockedTile(n) && occ[hexKey(n)]===undefined);
        const spawnCount = Math.min(3, nearby.length);
        for(let i=0;i<spawnCount;i++){
          const spot = nearby[i];
          const waveScaleForSpawn = 1 + Math.max(0,wave-15)*0.06;
          const statOverride = { hp: Math.round(70*waveScaleForSpawn), atk: Math.round(20*waveScaleForSpawn), range:1, speed:1.1, dmgReduction:0 };
          const def2 = {name:'Fragmento Corrompido', element:'corrupted', hp:statOverride.hp, atk:statOverride.atk, range:1, speed:1.1};
          const newU = makeUnit(corruptedIdCounter++, 'enemy', 'devorador', def2, 1, spot.q, spot.r, statOverride, 1, []);
          applyRuptureCurse(newU);
          newU.spawnPortalUntil = now+900;
          newU.actionTimer = 900;
          occ[hexKey(spot)] = newU.id;
          units.push(newU);
        }
        if(spawnCount>0){
          spawnFloatText(u.rx, u.ry-50, 'INVOCANDO FRAGMENTOS!', '#9b4fd9');
          log(`${u.name} invoca fragmentos corrompidos pra ajudar na luta!`, 'hl');
        }
      }
    }

    if(u.champId==='nerith' && u.alive){
      const aliveTentacleCount = units.filter(o=>o.alive && o.isTentacle && o.tentacleParentId===u.id).length;
      if(aliveTentacleCount<4){
        u.tentacleCooldown -= dt;
        if(u.tentacleCooldown<=0){
          spawnNerithTentacle(u);
          const newCount = units.filter(o=>o.alive && o.isTentacle && o.tentacleParentId===u.id).length;
          u.tentacleCooldown = 2500 + newCount*500; // 1º:2.5s, 2º:3s, 3º:3.5s, 4º:4s
        }
      }
    }

    if(u.champId==='shava' && u.alive){
      u.shavaKickCooldown -= dt;
      if(u.shavaKickCooldown<=0){
        const enemies = units.filter(o=>o.alive && o.team!==u.team);
        const inRange = enemies.filter(o=>{ const d=hexDistance(u,o); return d>=3 && d<=5; });
        if(inRange.length){
          inRange.sort((a,b)=>b.hp-a.hp); // prioriza quem tem mais vida
          const kickTarget = inRange[0];
          u.shavaKickCooldown = 10000;

          // avança até perto do alvo — corrida visual (não teleporte instantâneo), a posição
          // lógica já muda na hora (pro combate ser justo), mas o visual "corre" até lá.
          const occ = occupiedMap();
          const adjacentFree = neighbors(kickTarget).filter(n=>inGrid(n) && !isBlockedTile(n) && occ[hexKey(n)]===undefined);
          let landingX = u.rx, landingY = u.ry;
          if(adjacentFree.length){
            adjacentFree.sort((a,b)=>hexDistance(a,u)-hexDistance(b,u));
            u.q = adjacentFree[0].q; u.r = adjacentFree[0].r;
            const p = hexToPixel(u.q,u.r);
            landingX = p.x; landingY = p.y;
            u.shavaDashFromRx = u.rx; u.shavaDashFromRy = u.ry;
            u.shavaDashToRx = p.x; u.shavaDashToRy = p.y;
            u.shavaDashStartAt = now;
            u.shavaDashDuration = 220;
            u.targetRx = p.x; u.targetRy = p.y;
            checkPortalTeleport(u);
          }
          spawnFloatText(landingX, landingY-40, 'Golpe aéreo', '#c9d9e8', 'dramatic');
          log(`${u.name}: "Golpe aéreo"`, 'hl');
          spawnShockwaveRing(landingX, landingY, 200, '#c9d9e8', 0); // onda de vento no impacto, estilo Voltra
          triggerScreenShake(5, 180);

          if(kickTarget.hp>0 && kickTarget.hp/kickTarget.maxhp < 0.10){
            // execução na hora
            kickTarget.hp = 0; kickTarget.alive = false;
            spawnFloatText(landingX, landingY-58, 'Golpe aéreo: último sopro', '#c9d9e8', 'dramatic');
            log(`${u.name}: "Golpe aéreo: último sopro"`, 'hl');
            log(`${u.name} executa ${kickTarget.name}!`, 'hl');
            if(kickTarget.team==='player'){ roundDeaths.push(kickTarget.name); recordMatchDeath(kickTarget); }
            spawnCastEffect(kickTarget.rx, kickTarget.ry, '#c9d9e8');
            // arremessa o corpo em outro inimigo próximo — atordoa, sem causar dano
            const others = units.filter(o=>o.alive && o.team===kickTarget.team && o.id!==kickTarget.id && hexDistance(kickTarget,o)<=2);
            if(others.length){
              const thrown = others[Math.floor(Math.random()*others.length)];
              applyCC(thrown, 2000, u.element);
              thrown.shavaWeakenUntil = now + 5000;
              spawnFloatText(thrown.rx, thrown.ry-30, 'ATINGIDO PELO CORPO', '#c9d9e8');
              log(`O corpo de ${kickTarget.name} acerta ${thrown.name} — atordoado, com dano reduzido por 5s.`, 'hl');
            }
            if(mode==='pve' && kickTarget.team==='enemy' && !units.some(o=>o.alive && o.team==='enemy')){
              triggerFinisherSequence(u, ()=>{ checkVictory(); });
            }
          } else {
            // repulsão — dano dobrado, e se bater em algo, atordoa + reduz armadura
            spawnFloatText(landingX, landingY-58, 'Golpe aéreo: onda de ar', '#c9d9e8', 'dramatic');
            log(`${u.name}: "Golpe aéreo: onda de ar"`, 'hl');
            applyDamage(u, kickTarget, u.atk*2, '💨', false);
            if(kickTarget.alive){
              const beforeQ = kickTarget.q, beforeR = kickTarget.r;
              knockbackUnit(u, kickTarget, 5);
              const traveled = hexDistance({q:beforeQ,r:beforeR}, kickTarget);
              if(traveled < 5){
                // não percorreu a distância inteira — bateu em obstáculo/parede/estrutura/fenda
                applyCC(kickTarget, 4000, u.element);
                kickTarget.shavaArmorDebuffUntil = now + 3000;
                spawnFloatText(kickTarget.rx, kickTarget.ry-30, 'BATEU NA PAREDE!', '#c9d9e8');
                log(`${kickTarget.name} bate contra um obstáculo — atordoado, com armadura reduzida por 3s.`, 'hl');
                triggerScreenShake(6, 200);
              }
            }
          }
        }
      }
    }

    if(u.champId==='jedegar' && u.alive){
      u.jedegarPillarTimer -= dt;
      if(u.jedegarPillarTimer<=0){
        u.jedegarPillarTimer = 3100;
        const activeCount = Object.values(jedegarStructures).filter(s=>s.ownerId===u.id).length;
        // mira no aliado MAIS DISTANTE dela (não nela mesma) — assim os pilares se espalham pelo
        // time em vez de empilhar tudo perto dela quando ela avança sozinha longe de todo mundo.
        const allies = units.filter(o=>o.alive && o.team===u.team && o.id!==u.id);
        let targetUnit = u;
        if(allies.length){
          allies.sort((a,b)=> hexDistance(u,b) - hexDistance(u,a));
          targetUnit = allies[0];
        }
        const occ = occupiedMap();
        const freeNeighbors = activeCount < 5 ? neighbors(targetUnit).filter(n=> inGrid(n) && !isBlockedTile(n) && occ[hexKey(n)]===undefined) : [];
        // nunca constrói no último hex livre ao redor de quem tá recebendo o pilar — sempre
        // precisa sobrar pelo menos 1 saída, senão prende a unidade (ela ou o aliado alvo).
        if(freeNeighbors.length>1){
          const chosen = freeNeighbors[0];
          jedegarStructures[hexKey(chosen)] = {q:chosen.q, r:chosen.r, ownerId:u.id, ownerTeam:u.team, hitsTaken:0, hitsNeeded:2, boostUntil:0, createdAt:now};
          const chosenPixel = hexToPixel(chosen.q, chosen.r);
          spawnCastEffect(chosenPixel.x, chosenPixel.y, '#8a6a4a');
          const prog = getJedegarProgress(u);
          prog.pillarsBuilt++;
          if(!prog.firstPillarAnnounced){
            prog.firstPillarAnnounced = true;
            spawnFloatText(u.rx, u.ry-40, 'Ascensão do pico celeste', '#c9a53a');
            log(`${u.name}: "Ascensão do pico celeste"`, 'hl');
          }
          if(prog.pillarsBuilt>=5 && !prog.milestoneReached){
            prog.milestoneReached = true;
            spawnFloatText(u.rx, u.ry-56, 'Estamos a um passo do paraíso!', '#e8c250');
            log(`${u.name}: "Estamos a um passo do paraíso!" — os pilares dela ficam permanentemente muito mais fortes!`, 'hl');
            triggerScreenShake(6, 300);
          }
        }
      }
    }

    if(u.frostburnActive && u.alive){
      u.frostburnTimer -= dt;
      if(u.frostburnTimer<=0){
        const frostSource = {element:'gelo', team: u.team==='player'?'enemy':'player', champId:'queimadura_gelada', name:'Queimadura Gelada'};
        applyDamage(frostSource, u, 3, '❄', true);
        u.frostburnTimer = 1000;
      }
    }

    const hk = hexKey(u);
    if(hazardHexes.has(hk) || voidHexes.has(hk)){
      u.hazardTimer -= dt;
      if(u.hazardTimer<=0){
        const inVoid = voidHexes.has(hk);
        const dmgAmt = inVoid ? Math.max(1,Math.round(u.maxhp*0.08)) : 6;
        const envSource = {element:'terra', team: u.team==='player'?'enemy':'player', champId:'arena', name: inVoid?'Zona instável':'Lava'};
        applyDamage(envSource, u, dmgAmt, inVoid?'⚠':'🌋', true);
        u.hazardTimer = 1000;
      }
    } else {
      u.hazardTimer = 0;
    }

    if(supplyCrate && !supplyCrate.claimed && u.alive && u.q===supplyCrate.q && u.r===supplyCrate.r){
      supplyCrate.claimed = true;
      u.hp = Math.min(u.maxhp, u.hp + Math.round(u.maxhp*0.30));
      u.crateShieldUntil = now + 5000;
      spawnFloatText(u.rx, u.ry-40, 'SUPRIMENTO!', '#e8c250');
      spawnCastEffect(u.rx, u.ry, '#e8c250');
      log(`${u.name} pegou a caixa de suprimento!`, 'hl');
    }

    if(hasItem(u,'brasa')){
      u.emberCooldown -= dt;
      if(u.emberCooldown <= 0) triggerEmberItem(u);
    }
    if(stacksEnabled){
      updateTemper(u,dt);
      useSereneTide(u,dt,now);
      if(u.champId==='zeph' && u.team==='player'){
        unitStaminaTick(u,dt);
      }
      if(u.predatoryCooldown>0) u.predatoryCooldown -= dt;
      if(u.interruptCooldown>0) u.interruptCooldown -= dt;
    }
    const actionDt = stacksEnabled ? consumeNegativeControl(u,dt) : dt;
    if(u.overloadRecovery>0){ u.overloadRecovery = Math.max(0,u.overloadRecovery-dt); return; }
    u.actionTimer -= actionDt;
    if(actionDt>0 && u.actionTimer <= 0 && u.alive && !u.comboActive && !u.voltraDetonating){
      const previousAttack = u.attackAnim;
      doAction(u);
      const inFrenzy = u.frenzyUntil && now < u.frenzyUntil;
      let effSpeed = inFrenzy ? (u.speed||1)*1.8 : (u.speed||1);
      if(u.shockedUntil && now < u.shockedUntil) effSpeed *= 0.8;
      if(u.electroSlowUntil && now < u.electroSlowUntil) effSpeed *= (1 - u.electroSlowPct);
      if(u.tentacleFrenzy) effSpeed *= 1.6;
      if(u.overloadUntil && now < u.overloadUntil) effSpeed *= 1.3;
      if(u.jedegarDeathBuffUntil && now < u.jedegarDeathBuffUntil) effSpeed *= 1.25;
      const nearbyShecry = units.find(o=>o.alive && o.champId==='shecry' && o.team!==u.team && o.shecryUltUntil && now<o.shecryUltUntil && hexDistance(o,u)<=2);
      if(nearbyShecry){
        const totalDur = 6000*passiveAmp(nearbyShecry);
        const elapsed = now - nearbyShecry.shecryUltStartAt;
        const strength = Math.max(0, 1 - elapsed/totalDur);
        effSpeed *= (1 - 0.30*strength);
      }
      if(u.strideShot){ effSpeed *= 1.2; u.strideShot = false; }
      if(u.ruptureAttackSpeed && previousAttack!==u.attackAnim) effSpeed *= u.ruptureAttackSpeed;
      u.actionTimer += 900/effSpeed;
    }
  });
}

function advanceBattleTick(dt){
  updateBattleLogic(dt);
  // Legacy modules can record healing after the core simulation returns.
  if(!finisherActive && window.FerroBattleTime?.getSpeed()!==0) checkVictory();
}

// Scenario is opt-in and limited to the first PvE wave.
let invasion = null;

// Laboratory presets affect only the opening invasion.
function configureCharacterLab(){
  if(!Object.hasOwn(STACK_LAB_TEAMS,stackLab)) return;
  const heroId = stackLab==='imaSolo' ? 'ima' : stackLab;
  const hero = units.find(unit=>unit.team==='player' && unit.champId===heroId);
  if(!hero) return;
  const enemies = units.filter(unit=>unit.team==='enemy');
  const preset = {
    nyx:['burst',2,3], pyra:['combustion',2,3], raio:['overload',1,2],
    ima:['expire',2,3], kairo:['freeze',3,4], voltra:['magnet',4,5,6]
  }[heroId];
  const duelDefeat = heroId==='ima' && invasionFixture==='duel-defeat';
  if(!duelDefeat && (!preset || invasionFixture!==preset[0])) return;
  if(duelDefeat) hero.hp = 1;
  const distances = preset.slice(1);
  for(const [index, distance] of distances.entries()){
    const enemy = enemies[index];
    if(!enemy) break;
    const occupied = occupiedMap();
    const slot = allHexes.find(hex=>hexDistance(hero,hex)===distance &&
      !isBlockedTile(hex) && !hazardHexes.has(hexKey(hex)) && occupied[hexKey(hex)]===undefined &&
      (heroId!=='pyra' || index!==1 || hexDistance(enemies[0],hex)===1));
    if(!slot) continue;
    Object.assign(enemy,slot);
    const point = hexToPixel(enemy.q,enemy.r);
    enemy.rx = enemy.targetRx = point.x;
    enemy.ry = enemy.targetRy = point.y;
  }
  const target = enemies[0];
  if(!target) return;
  if(heroId==='nyx' || heroId==='pyra'){
    for(const unit of units) unit.actionTimer = 4000;
    hero.actionTimer = 1000;
    hero.hitCount = 2;
    target.hp = target.maxhp = 150;
    if(heroId==='nyx'){
      hero.atk = 20;
      hero.predatoryBonus = true;
    } else if(enemies[1]){
      enemies[1].hp = enemies[1].maxhp = 150;
      applyCombustion(hero,enemies[1],'fixture');
    }
  }
  if(heroId==='ima'){
    hero.domainCooldown = 100;
    hero.actionTimer = 1400;
    target.actionTimer = 2200;
    if(invasionFixture==='expire') target.hp = target.maxhp = 1500;
    else { target.atk = 40; target.actionTimer = 150; }
  }
  if(heroId==='kairo'){
    target.hitCount = SPECIAL_CHARGE_THRESHOLD.congelamento-1;
    target.actionTimer = 300;
    target.range = Math.max(target.range,3);
    target.cantMove = true;
  }
  if(heroId==='raio'){
    target.hp = target.maxhp = 1500;
    hero.hp = Math.ceil(hero.maxhp*.8);
    triggerComboUltimate(hero,target);
  }
}

function fillInvasion(){
  const active = [...units,...(magneticDomain?.pair || [])].filter(u=>u.alive);
  const enemies = active.filter(u=>u.team==='enemy').length;
  const cap = invasion.cap ?? invasionQaCap;
  if(invasion.spawned && enemies > Math.min(4, cap - 1)) return;
  const occupied = new Set(active.map(hexKey));
  const batch = Math.min(invasion.spawned ? 6 : 10, invasion.total - invasion.spawned, cap - enemies);
  for(let i=0;i<batch;i++){
    const direction = invasion.spawned % 6;
    const slots = allHexes.filter(h=>!occupied.has(hexKey(h)) && !isBlockedTile(h) && !hazardHexes.has(hexKey(h)));
    const projection = h=>[h.q,h.r,-h.q-h.r,-h.q,-h.r,h.q+h.r][direction];
    slots.sort((a,b)=>projection(b)-projection(a));
    const slot = slots[0];
    if(!slot) break;
    const pick = invasion.plan[invasion.spawned];
    const key = pick.key;
    const enemy = makeUnit('invasion-'+invasion.spawned,'enemy',key,ENEMY_CATALOG[key],1,slot.q,slot.r);
    enemy.hp = enemy.maxhp = invasion.campaign ? pick.scaled.hp : 30;
    enemy.atk = invasion.campaign ? pick.scaled.atk : 1;
    enemy.special = invasion.campaign ? pick.scaled.special : null;
    if(invasion.campaign){
      enemy.stars = pick.scaled.stars || 1;
      enemy.borrowedChampPower = pick.borrowedChampPower || null;
    }
    applyEnemySpecialPlan(enemy,pick);
    applyRuptureCurse(enemy);
    if((stackLab==='ima'||stackLab==='imaSolo') && invasionFixture==='domain' && !invasion.rupture){
      enemy.hp = enemy.maxhp = 5;
      enemy.atk = 0;
      enemy.actionTimer = 60000;
      const ima = units.find(unit=>unit.champId==='ima') || magneticDomain?.pair[0];
      if(ima && invasion.spawned<4){
        const near = allHexes.find(hex=>hexDistance(hex,ima)<=4 && !isBlockedTile(hex) &&
          !hazardHexes.has(hexKey(hex)) && !occupied.has(hexKey(hex)));
        if(near){
          Object.assign(enemy,near);
          const p = hexToPixel(near.q,near.r);
          enemy.rx = enemy.targetRx = p.x;
          enemy.ry = enemy.targetRy = p.y;
        }
      }
    } else if(stackLab && invasion.spawned<2 && !invasion.rupture){
      enemy.hitCount = SPECIAL_CHARGE_THRESHOLD[enemy.special]-1;
      enemy.hp = enemy.maxhp = 75;
    }
    if(!invasion.rupture && (invasionFixture==='heal' || invasionFixture==='heal-full')){
      if(invasion.spawned===0){ enemy.hitCount=3; enemy.range=20; enemy.cantMove=true; enemy.actionTimer=900; }
      if(invasion.spawned===1 && invasionFixture==='heal') enemy.hp=25;
    }
    enemy.invasionRevealAt = performance.now() + 360;
    units.push(enemy);
    occupied.add(hexKey(enemy));
    invasion.spawned++;
  }
}

function checkVictory(){
  if(!battleActive) return;
  if(magneticDomain){ if(invasion) fillInvasion(); return; }
  const playerAlive = units.some(u=>u.team==='player'&&u.alive);
  if(playerAlive && invasion) fillInvasion();
  const enemyAlive = units.some(u=>u.team==='enemy'&&u.alive);
  if(playerAlive && invasion && invasion.spawned<invasion.total) return;
  if(!playerAlive || !enemyAlive){
    battleActive = false;
    const bannerEl = document.getElementById('banner');
    bannerEl.style.display='block';
    if(mode==='pve'){
      // Experimental invasions count simultaneous elimination as a defeat.
      const won = !enemyAlive && (!invasion || (playerAlive && invasion.spawned===invasion.total));
      const stats = Object.fromEntries(Object.entries(matchStats)
        .filter(([id])=>CHAMPION_CATALOG[id])
        .map(([id, current])=>[id, Object.fromEntries(Object.entries(current)
          .map(([key, value])=>[key, value - (waveStartStats[id]?.[key] ?? 0)]))]));
      if(invasion?.rupture){
        finishRuptureEncounter(won,stats);
        return;
      }
      waveReports.push({wave, ...(stackEvents.length ? {stackEvents:[...stackEvents]} : {}), result:won?'victory':'defeat',
        elapsedWallMs:Math.round(performance.now()-waveStartedAt), stats,
        ...((enemySpecialsEnabled || stackLab) ? {enemySpecials:enemySpecialReport(invasion?.plan || plannedSpecialPicks)} : {}),
        ...(invasion ? {invasion:{planned:invasion.total, spawned:invasion.spawned, cap:invasion.cap ?? invasionQaCap}} : {})});
      invasion = null;
      if(won){
        bannerEl.className='win'; bannerEl.textContent=`Onda ${wave} concluída!`;
        const aliveUnits = units.filter(u=>u.team==='player' && u.alive);
        let coinGain = 12 + wave*6;
        if(wave===1) coinGain += 2; // ajuste pra fechar 140 de ouro certinho na primeira rodada
        if(wave<=5) coinGain += 10; // reforço até a onda 5, pra facilitar chegar preparado no primeiro chefe
        else coinGain += 15 + (wave-5)*8; // reforço maior depois da onda 5, crescendo com a dificuldade
        let coinBonusMsg = '';
        if(wave>5){
          const aliveBonus = aliveUnits.length*3;
          coinGain += aliveBonus;
          coinBonusMsg = ' (+' + aliveBonus + ' por ' + aliveUnits.length + ' SU vivo' + (aliveUnits.length>1?'s':'') + ')';
          if(teamP1.length>1 && aliveUnits.length===1){
            coinGain += 20;
            coinBonusMsg += ' (+20 bônus de sobrevivente solo)';
          }
        }
        if(wave>30){
          const penalty = computeCompletionPenalty();
          if(penalty < 0.98){
            coinGain = Math.round(coinGain*penalty);
            coinBonusMsg += ` (-${Math.round((1-penalty)*100)}% por time já muito completo)`;
          }
        }
        coins += coinGain; totalCoinsThisRun += coinGain; updateCoinBadge();
        if(teamP1.length>0 && waveXpPool>0){
          const baseShare = waveXpPool / teamP1.length;
          teamP1.forEach(id=>{
            if(owned[id]) awardXp(id, Math.round(baseShare*catchUpMultiplier(id)*10)/10);
          });
          log(`${formatXp(Math.round(waveXpPool*10)/10)} XP de abate dividido igualmente entre o time!`, 'sys');
        }
        aliveUnits.forEach(u=>{
          if(owned[u.champId]) awardXp(u.champId, Math.round(3*catchUpMultiplier(u.champId)*10)/10);
        });
        if(teamP1.length > 1 && aliveUnits.length === 1){
          const survivor = aliveUnits[0];
          const bonusAmt = survivorXpAmount(survivor.champId);
          awardXp(survivor.champId, bonusAmt);
          roundSurvivorChampId = survivor.champId;
          pendingXpDebuffChamp = survivor.champId;
          log(`${survivor.name} foi o único sobrevivente e ganhou +${formatXp(bonusAmt)} XP bônus!`, 'hl');
          if(wave>=10) unlockAchievement('solo_survivor');
        }
        if(aliveUnits.length === teamP1.length) unlockAchievement('perfect_wave');
        if(wave>=10) unlockAchievement('wave10');
        if(wave>=20) unlockAchievement('wave20');
        if(wave>=30) unlockAchievement('wave30');
        if(wave>=40) unlockAchievement('wave40');
        if(wave>=50) unlockAchievement('wave50');
        if(wave>=20 && Object.values(matchStats).every(s=>!(s.deaths>0))) unlockAchievement('no_deaths_20');
        if(teamP1.length>0){
          const elements = teamP1.map(id=>CHAMPION_CATALOG[id].element);
          if(elements.every(e=>e===elements[0])) unlockAchievement('mono_element');
        }
        if(aliveUnits.length===0) log(`Ninguém sobreviveu, mas o time inimigo caiu junto — a onda ${wave} ainda conta como vencida!`, 'hl');
        log(`Onda ${wave} vencida! +${coinGain} moedas${coinBonusMsg}.`, 'sys');
        sfxVictory();
        if(pendingBlessingChoice) showBlessingChoice(startPrepTimer);
        else startPrepTimer();
      } else {
        bannerEl.className='lose'; bannerEl.textContent=`Derrota na onda ${wave}`;
        log(`Time derrotado na onda ${wave}. Total ganho na run: ${totalCoinsThisRun} moedas.`, 'sys');
        sfxDefeat();
        stopBattleMusic();
        if(wave > bestWaveEver){ bestWaveEver = wave; updateBestWaveDisplay(); }
        checkWaveRecord(wave);
        document.getElementById('quit-battle-btn').style.display = 'block';
        document.getElementById('view-summary-btn').style.display = 'block';
      }
    } else {
      if(playerAlive && !enemyAlive){
        bannerEl.className='win'; bannerEl.textContent=`Jogador 1 vence a rodada ${pvpRound}!`;
        log(`Jogador 1 venceu a rodada ${pvpRound}.`, 'sys');
      } else if(!playerAlive && enemyAlive){
        bannerEl.className='win'; bannerEl.textContent=`Jogador 2 vence a rodada ${pvpRound}!`;
        log(`Jogador 2 venceu a rodada ${pvpRound}.`, 'sys');
      } else {
        bannerEl.className='lose'; bannerEl.textContent=`Rodada ${pvpRound} empatou!`;
        log(`A rodada ${pvpRound} terminou empatada.`, 'sys');
      }
      endPvpRoundAndContinue();
    }
  }
}

function renderPrepStats(){
  const el = document.getElementById('prep-stats');
  let html = '';
  const xpEntries = Object.entries(roundXpGain);
  if(xpEntries.length){
    html += `<div><strong style="color:var(--molten);">XP ganho na rodada:</strong><br>`;
    xpEntries.forEach(([cid,amt])=>{
      html += `${CHAMPION_CATALOG[cid].name}: +${formatXp(amt)} xp<br>`;
    });
    html += `</div>`;
  }
  if(roundLevelUps.length){
    html += `<div style="margin-top:8px;"><strong style="color:var(--gold);">Subiram de nível:</strong><br>`;
    roundLevelUps.forEach(cid=>{
      html += `<span style="text-shadow:0 0 6px var(--gold);">✦ ${CHAMPION_CATALOG[cid].name} — Nv.${owned[cid].level}</span><br>`;
    });
    html += `</div>`;
  }
  if(roundDeaths.length){
    html += `<div style="margin-top:8px;"><strong style="color:var(--hp-bad);">Caíram em combate:</strong><br>${roundDeaths.join(', ')}</div>`;
  }
  if(roundSurvivorChampId){
    html += `<div style="margin-top:8px;"><strong style="color:var(--frost);">Último de pé:</strong> ${CHAMPION_CATALOG[roundSurvivorChampId].name} (vai ganhar menos XP na próxima rodada)</div>`;
  }
  el.innerHTML = html || '<div style="opacity:.6;">Sem eventos nesta rodada.</div>';
}

function updateGlobalPrepTimer(t){
  const badge = document.getElementById('global-prep-timer');
  if(!badge) return;
  badge.style.display = 'inline-block';
  badge.textContent = `⏱ Próxima onda: ${t}s`;
  if(t<=10){
    badge.classList.add('danger');
    const intensity = Math.max(0, Math.min(1, (10-t)/10));
    const steel = [139,149,163], red = [232,57,74];
    const mix = steel.map((c,i)=> Math.round(c + (red[i]-c)*intensity));
    badge.style.color = `rgb(${mix.join(',')})`;
    badge.style.borderColor = `rgb(${mix.join(',')})`;
    badge.style.setProperty('--danger-glow', (0.2 + intensity*0.7).toFixed(2));
    badge.style.animationDuration = Math.max(0.28, (t/10)).toFixed(2)+'s';
  } else {
    badge.classList.remove('danger');
    badge.style.color = '';
    badge.style.borderColor = '';
  }
}
function hideGlobalPrepTimer(){
  const badge = document.getElementById('global-prep-timer');
  if(badge){ badge.style.display = 'none'; badge.classList.remove('danger'); }
}
const RUPTURE_RELICS = ['coroa_ferro','fragmento_corrompido','nucleo_rachadura'];
let ruptureState = {version:1,status:'idle'};
let rupturePreparation = null;

function equippedRuptureRelics(team,progress){
  const carriers = RUPTURE_RELICS.map(relic=>({
    relic,champion:team.find(id=>Object.hasOwn(CHAMPION_CATALOG,id) && progress[id]?.relicId===relic)
  }));
  return carriers.every(entry=>entry.champion) ? carriers : null;
}

function seedRuptureQa(){
  const cases = {
    none:[], one:[0], two:[0,1], inventory:[],
    equipped:[0,1,2], outside:[0,1,2], repeated:[0,0,0], resolved:[0,1,2]
  };
  if(!Object.hasOwn(cases,ruptureQaCase)) return;
  const roster = [...new Set([currentStarterChamp,'ferrha','frosk','voss'])].slice(0,3);
  teamP1 = ruptureQaCase==='outside' ? roster.slice(0,2) : roster;
  roster.forEach((id,index)=>{
    owned[id] ||= {level:1,stars:1,copies:0,xp:0,itemIds:[]};
    if(cases[ruptureQaCase][index]!==undefined) owned[id].relicId = RUPTURE_RELICS[cases[ruptureQaCase][index]];
  });
  if(ruptureQaCase==='inventory') RUPTURE_RELICS.forEach(id=>{ itemInventory[id]=1; });
  if(ruptureQaCase==='resolved') ruptureState = {version:1,status:'fled',wave:2,choice:'flee',reward:0};
}

function showRuptureDecision(){
  if(document.getElementById('experimental-rupture-choice')?.open) return;
  const dialog = document.createElement('dialog');
  dialog.id = 'experimental-rupture-choice';
  dialog.className = 'rupture-outcome';
  dialog.innerHTML = '<h2>A Ruptura</h2><p>As três relíquias abriram uma fenda. <strong>Enfrentar:</strong> vencer concede Soberania da Rachadura. Perder fortalece as criaturas corrompidas até o fim da partida.</p><p><strong>Fugir:</strong> continue sem prêmio ou penalidade.</p><button class="ghost-btn" data-choice="flee">Fugir</button> <button class="main-btn" data-choice="fight">Enfrentar</button>';
  dialog.addEventListener('cancel',event=>event.preventDefault());
  dialog.addEventListener('click',event=>{
    const choice = event.target.closest('[data-choice]')?.dataset.choice;
    if(!choice || ruptureState.status!=='pending') return;
    ruptureState.choice = choice;
    if(choice==='flee'){
      ruptureState.status = ruptureState.result = 'fled';
      ruptureState.rewardProcessed = true;
    }
    ruptureState.reward = 0;
    dialog.close();
    dialog.remove();
    if(choice==='fight') startRuptureEncounter();
    else {
      setNavLocked(false);
      saveGameSnapshot();
      if(ruptureFixture==='flee'){
        downloadMatchReport(buildMatchReport('continued'),'ferro-e-lanca-ruptura-fuga.json');
      }
      startNextNormalWave();
    }
  });
  document.body.append(dialog);
  dialog.showModal();
  ruptureState.found = true;
  unlockAchievement('rupture_discovered');
  saveGameSnapshot();
}

function startRuptureEncounter(){
  const forceLoss = ruptureFixture==='loss' || ruptureFixture==='curse';
  const forceWin = ruptureFixture==='win' || ruptureFixture==='corruption';
  rupturePreparation = structuredClone({matchStats,owned,coins,itemInventory,teamP1,teamP1Positions,
    totalCoinsThisRun,jedegarProgress,teamExpansionTier,bossDefeatCount,pendingBlessingChoice});
  try{
    setMenuLocked(true);
    setNavLocked(true);
    resetRoundTracking();
    const plan = Array.from({length:20},(_,index)=>{
      const key = index%2 ? 'sylv' : 'ktul';
      return {key,scaled:{...ENEMY_CATALOG[key],special:null}};
    });
    invasion = {total:plan.length,spawned:0,rupture:true,cap:6,plan:planEnemySpecials(plan,20,true)};
    startNewWaveLog(wave);
    buildTeams(teamP1,[],false);
    fillInvasion();
    if(invasion.spawned!==invasion.cap) throw new Error('A arena não comporta a Ruptura.');
    for(const unit of units){
      if(unit.team==='player' && forceLoss){ unit.hp = 1; unit.atk = 1; }
      if(unit.team==='enemy' && forceLoss){ unit.range = 20; unit.atk = 100; unit.actionTimer = 100; }
      if(unit.team==='player' && forceWin){ unit.hp = unit.maxhp = 5000; unit.atk = 1000; unit.range = 20; }
    }
    document.getElementById('banner').style.display='none';
    log('A Ruptura — confronto especial antes da onda '+wave+'.','hl');
    showScreen('battle');
    startBattleLoopIfNeeded();
    localStorage.removeItem(SAVE_KEY);
    localStorage.removeItem(PREP_SAVE_KEY);
    safePrep = false;
    ruptureState.status = 'started';
    battleActive = true;
  }catch(error){
    console.error('Falha ao montar a Ruptura',error);
    restoreRupturePreparation();
    ruptureState.choice = null;
    showRuptureDecision();
    showAppToast('A Ruptura não iniciou. Você pode tentar novamente ou fugir.',8000);
    return;
  }
  startBattleMusic();
}

function restoreRupturePreparation(){
  ({matchStats,owned,coins,itemInventory,teamP1,teamP1Positions,totalCoinsThisRun,
    jedegarProgress,teamExpansionTier,bossDefeatCount,pendingBlessingChoice} = rupturePreparation);
  rupturePreparation = null;
  invasion = null;
  units = [];
  resetRoundTracking();
  updateCoinBadge();
}

function finishRuptureEncounter(won,stats){
  if(ruptureState.status!=='started' || ruptureState.rewardProcessed || !invasion?.rupture) return;
  ruptureState.status = ruptureState.result = won ? 'victory' : 'defeat';
  ruptureState.encounter = {
    planned:invasion.total,spawned:invasion.spawned,cap:invasion.cap,
    elapsedWallMs:Math.round(performance.now()-waveStartedAt), stats,
    enemySpecials:enemySpecialReport(invasion.plan),
    ...(stackEvents.length ? {stackEvents:[...stackEvents]} : {})
  };
  restoreRupturePreparation();
  ruptureState.rewardProcessed = true;
  if(won){
    ruptureState.blessing = SOVEREIGNTY;
    if(!hasBlessing(SOVEREIGNTY)) activeBlessings.push(SOVEREIGNTY);
  } else {
    ruptureState.curse = RUPTURE_CURSE;
  }
  safePrep = true;
  unlockAchievement(won ? 'rupture_victory' : 'rupture_defeat');
  saveGameSnapshot();
  const banner = document.getElementById('banner');
  banner.className = won ? 'win' : 'lose';
  banner.textContent = won ? 'Ruptura vencida' : 'Derrota na Ruptura';
  banner.style.display = 'block';
  const continuePreparation = ()=>openPositionSelect(teamP1,'left',getPlayerZoneSlots(),'Após a Ruptura · Onda '+wave,positions=>{
    teamP1Positions = positions;
    finishPrepContinue();
  },null,teamP1Positions);
  const dialog = document.createElement('dialog');
  dialog.className = 'rupture-outcome';
  const blessingBadge = document.getElementById('rupture-blessing');
  if(blessingBadge) blessingBadge.hidden = !won;
  dialog.innerHTML = won
    ? `<h2>${BLESSINGS[SOVEREIGNTY].name.toUpperCase()}</h2><p>${BLESSINGS[SOVEREIGNTY].pro}</p>`
    : '<h2>A RACHADURA CONSUMIU VOCÊ</h2><p>Você não conquistou a corrupção. Agora ela caça você.</p>';
  dialog.innerHTML += '<form method="dialog"><button class="main-btn">Continuar para a preparação</button></form>';
  dialog.addEventListener('close',()=>{ dialog.remove(); continuePreparation(); },{once:true});
  document.body.append(dialog);
  dialog.showModal();
}

function startPrepTimer(){
  if(ruptureQaCase && wave===1) seedRuptureQa();
  lastWonWave = wave;
  safePrep = mode==='pve';
  saveGameSnapshot();
  const overlay = document.getElementById('prep-overlay');
  const timerEl = document.getElementById('prep-timer');
  document.querySelector('#prep-overlay h3').textContent = 'Próxima rodada em';
  renderPrepStats();
  overlay.style.display = 'flex';
  showTeamSuggestion(teamP1);
  let t = wave>=5 ? 40 : 20;
  timerEl.textContent = t;
  updateGlobalPrepTimer(t);
  let paused = false;
  const readLogBtn = document.getElementById('read-log-btn');
  readLogBtn.textContent = 'Ler registro';
  function tick(){
    if(paused) return;
    t--;
    timerEl.textContent = t;
    updateGlobalPrepTimer(t);
    if(t<=0){ finishPrep(); return; }
    prepTimerHandle = setTimeout(tick, 1000);
  }
  prepTimerHandle = setTimeout(tick, 1000);
  document.getElementById('skip-prep-btn').onclick = ()=>{ clearTimeout(prepTimerHandle); finishPrep(); };
  readLogBtn.onclick = ()=>{
    paused = !paused;
    if(paused){
      clearTimeout(prepTimerHandle);
      readLogBtn.textContent = 'Continuar preparo';
    } else {
      readLogBtn.textContent = 'Ler registro';
      prepTimerHandle = setTimeout(tick, 1000);
    }
  };
}
function finishPrep(){
  document.getElementById('prep-overlay').style.display='none';
  hideGlobalPrepTimer();
  activeXpDebuffs = pendingXpDebuffChamp ? [pendingXpDebuffChamp] : [];
  pendingXpDebuffChamp = null;
  recomputeNewcomerBuffs();
  resetRoundTracking();
  wave++;
  if(wave===60) unlockAchievement('segredo_onda60');
  setupArenaForRound(wave);
  scheduleNextFracture(performance.now());
  document.getElementById('roundinfo').textContent = `Onda ${wave} — ${BIOME_LABELS[currentBiome]} — ${WEATHER_LABELS[currentWeather]}`;

  const defaultSlots = getPlayerZoneSlots();
  openPositionSelect(teamP1, 'left', defaultSlots, `Reorganize seu time (Onda ${wave})`, (positions)=>{
    teamP1Positions = positions;
    finishPrepContinue();
  }, 10, teamP1Positions);
}

function finishPrepContinue(){
  if(ruptureEnabled && mode==='pve' && !battleActive && safePrep && wave===lastWonWave+1){
    if(ruptureState.status==='pending') return;
    const carriers = equippedRuptureRelics(teamP1,owned);
    if(ruptureState.status==='idle' && carriers){
      ruptureState = {version:1,status:'pending',wave,carriers,found:false,choice:null,result:null,blessing:null,curse:null,rewardProcessed:false};
      saveGameSnapshot();
      showRuptureDecision();
      return;
    }
  }
  startNextNormalWave();
}

function validateInvasionPlan(config,picks){
  const {total,cap} = config;
  if(!Number.isInteger(total) || !Number.isInteger(cap) || cap<1 || cap>total ||
    !Array.isArray(picks) || picks.length!==total){
    throw new Error('Quantidade ou limite inválido no plano da invasão.');
  }
  for(const pick of picks){
    if(!pick || !Object.hasOwn(ENEMY_CATALOG,pick.key) || pick.isBoss || pick.isDisciple ||
      !Number.isFinite(pick.scaled?.hp) || pick.scaled.hp<=0 ||
      !Number.isFinite(pick.scaled?.atk) || pick.scaled.atk<0){
      throw new Error('Inimigo inválido no plano da invasão.');
    }
  }
}

let waveAssemblyPending = false;

function startNextNormalWave(){
  if(waveAssemblyPending || battleActive || (ruptureEnabled && !safePrep)) return;
  waveAssemblyPending = true;
  saveGameSnapshot();
  setMenuLocked(true);
  const fade = document.getElementById('wave-transition-fade');
  fade.style.opacity = '1';
  setTimeout(()=>{
    try{
      document.getElementById('quit-battle-btn').style.display = 'none';
      document.getElementById('view-summary-btn').style.display = 'none';
      document.getElementById('suggestion-popup').classList.remove('show');
      bossCountedThisWave = false;
      interactionFiredThisRound = false;
      const invasionConfig = campaignInvasion(wave);
      const wavePicks = randomEnemyWave(wave,invasionConfig);
      if(invasionConfig) validateInvasionPlan(invasionConfig,wavePicks);
      startNewWaveLog(wave);
      if(invasionConfig){
        buildTeams(teamP1, [], false);
        invasion = {...invasionConfig,campaign:true,spawned:0,plan:wavePicks};
        fillInvasion();
        if(invasion.spawned!==invasion.cap) throw new Error('A arena não comporta o lote inicial da invasão.');
        log(`Invasão: ${invasion.total} inimigos · até ${invasion.cap} simultâneos.`, 'sys');
      } else {
        buildTeams(teamP1, wavePicks.map(w=>w.key), false);
        applyTempEnemyStats(wavePicks);
      }
      const showCurse = ruptureFixture==='curse' && ruptureState.curse===RUPTURE_CURSE &&
        wave===ruptureState.wave;
      spawnCorruptedCreatures(wave,showCurse ? 1 : 0);
      if(ruptureFixture==='corruption' && ruptureState.blessing===SOVEREIGNTY && wave===ruptureState.wave){
        const enemies = units.filter(unit=>unit.team==='enemy');
        enemies.slice(0,2).forEach((enemy,index)=>{
          enemy.isBoss = index===1;
          enemy.hp = enemy.maxhp = 400;
          enemy.atk = 0;
          enemy.actionTimer = 60000;
          enemy.dmgReduction = .9;
        });
      }
      // full heal happens naturally since buildTeams recreates units at max hp
      document.getElementById('banner').style.display='none';
      log(`Onda ${wave} iniciada. Time totalmente recuperado.`, 'sys');
      if(!invasionConfig) logReinforcements(wavePicks, wave);
      checkDuoBanter(teamP1, banterNextRoundPve, wave);
      if(failNextWaveAssembly && invasionConfig){
        failNextWaveAssembly = false;
        throw new Error('Falha controlada de montagem para QA.');
      }
      showScreen('battle');
      startBattleLoopIfNeeded();
      // No game tick can run until this task completes. Consume the checkpoint
      // immediately before marking the battle active.
      if(!invasionQaEnabled && safePrep){
        localStorage.removeItem(SAVE_KEY);
        localStorage.removeItem(PREP_SAVE_KEY);
      }
      safePrep = false;
      battleActive = true;
    }catch(error){
      console.error('Falha ao montar a onda',wave,error);
      // Keep the last stored preparation. Do not overwrite it with partial state.
      safePrep = false;
      invasion = null;
      units = [];
      inMatch = false;
      stopBattleMusic();
      setMenuLocked(false);
      setNavLocked(false);
      refreshContinueCard();
      showScreen('menu');
      showAppToast('A onda não iniciou. Use Continuar partida para retomar a preparação.',8000);
      return;
    }finally{
      waveAssemblyPending = false;
      fade.style.opacity = '0';
    }
    refreshContinueCard();
    startBattleMusic();
  }, 380);
}

/* ============ RENDER LOOP ============ */
function updateAnimations(dt){
  units.forEach(u=>{
    u.rx += (u.targetRx - u.rx) * Math.min(1, dt*0.006);
    u.ry += (u.targetRy - u.ry) * Math.min(1, dt*0.006);
  });
  floatingTexts.forEach(f=>f.age += dt);
  floatingTexts = floatingTexts.filter(f=>f.age < f.life);
  castEffects.forEach(c=>c.age += dt);
  castEffects = castEffects.filter(c=>c.age < c.life);
  lightningBolts.forEach(b=>b.age += dt);
  lightningBolts = lightningBolts.filter(b=>b.age < b.life);
  shockwaveRings.forEach(s=>s.age += dt);
  shockwaveRings = shockwaveRings.filter(s=>s.age < s.life);
  shrinkingRings.forEach(s=>s.age += dt);
  shrinkingRings = shrinkingRings.filter(s=>s.age < s.life);
}

function renderFrame(){
  svg.innerHTML = '';
  const now0 = performance.now();
  let shakeX = 0, shakeY = 0;
  if(now0 < shakeUntil){
    const remaining = Math.max(0, (shakeUntil-now0)/shakeTotalDuration);
    shakeX = (Math.random()*2-1)*shakeIntensity*remaining;
    shakeY = (Math.random()*2-1)*shakeIntensity*remaining;
  }
  svg.setAttribute('viewBox', `${(camViewBox.x+shakeX).toFixed(1)} ${(camViewBox.y+shakeY).toFixed(1)} ${camViewBox.w.toFixed(1)} ${camViewBox.h.toFixed(1)}`);

  allHexes.forEach(h=>{
    const p = hexToPixel(h.q,h.r);
    const hk = hexKey(h);
    const isFreeHex = !obstacleHexes.has(hk) && !voidHexes.has(hk) && !hazardHexes.has(hk);

    const biomeFill = currentBiome==='rachadura' ? 'rgba(58,32,74,0.55)' : 'rgba(28,58,34,0.55)';
    const biomeBase = document.createElementNS('http://www.w3.org/2000/svg','polygon');
    biomeBase.setAttribute('points', hexPoints(p.x,p.y));
    biomeBase.setAttribute('fill', biomeFill);
    biomeBase.setAttribute('data-terrain-base','true');
    svg.appendChild(biomeBase);

    let zone = h.q<0 ? 'rgba(63,127,168,0.06)' : h.q>0 ? 'rgba(209,72,31,0.06)' : 'rgba(255,255,255,0.03)';
    let stroke = currentBiome==='rachadura' ? '#5a3a78' : '#3d6b45';
    if(obstacleHexes.has(hk)){ zone = 'rgba(120,120,130,0.35)'; stroke = '#8a8f99'; }
    else if(voidHexes.has(hk)){ zone = 'rgba(150,40,40,0.28)'; stroke = '#7a2a2a'; }
    else if(hazardHexes.has(hk)){ zone = 'rgba(224,105,58,0.25)'; stroke = '#e0693a'; }
    const poly = document.createElementNS('http://www.w3.org/2000/svg','polygon');
    poly.setAttribute('points', hexPoints(p.x,p.y));
    poly.setAttribute('data-grid-tile',`${h.q},${h.r}`);
    poly.setAttribute('data-free-tile',isFreeHex);
    poly.setAttribute('fill', zone);
    poly.setAttribute('stroke', stroke);
    poly.setAttribute('stroke-width','1');
    svg.appendChild(poly);

    if(isFreeHex && currentBiome==='grama' && !window.Arena3D?.ready){
      for(let i=0;i<3;i++){
        const rx = hexNoise(h.q,h.r,i*7+1), ry = hexNoise(h.q,h.r,i*7+2);
        const bx = p.x + (rx-0.5)*18, by = p.y + (ry-0.5)*18;
        const blade = document.createElementNS('http://www.w3.org/2000/svg','line');
        blade.setAttribute('x1', bx); blade.setAttribute('y1', by+3);
        blade.setAttribute('x2', bx + (hexNoise(h.q,h.r,i*7+3)-0.5)*3); blade.setAttribute('y2', by-3);
        blade.setAttribute('stroke', '#16281a');
        blade.setAttribute('stroke-width','1.2');
        blade.setAttribute('stroke-linecap','round');
        svg.appendChild(blade);
      }
      if(hexNoise(h.q,h.r,99) > 0.82){
        const tx = p.x + (hexNoise(h.q,h.r,98)-0.5)*10, ty = p.y + (hexNoise(h.q,h.r,97)-0.5)*10;
        const trunk = document.createElementNS('http://www.w3.org/2000/svg','rect');
        trunk.setAttribute('x', tx-1.5); trunk.setAttribute('y', ty-2);
        trunk.setAttribute('width','3'); trunk.setAttribute('height','9');
        trunk.setAttribute('fill','#4a3623');
        svg.appendChild(trunk);
        const canopy = document.createElementNS('http://www.w3.org/2000/svg','circle');
        canopy.setAttribute('cx', tx); canopy.setAttribute('cy', ty-6);
        canopy.setAttribute('r','7');
        canopy.setAttribute('fill','#2d5a34');
        canopy.setAttribute('stroke','#1a3a20');
        svg.appendChild(canopy);
      }
    } else if(isFreeHex && !window.Arena3D?.ready && currentBiome==='rachadura' && hexNoise(h.q,h.r,55) > 0.45){
      const veinPulse = 0.35 + 0.25*Math.sin(now0/260 + (h.q*3+h.r));
      const ang = hexNoise(h.q,h.r,56)*Math.PI*2;
      const vein = document.createElementNS('http://www.w3.org/2000/svg','line');
      vein.setAttribute('x1', p.x - Math.cos(ang)*7); vein.setAttribute('y1', p.y - Math.sin(ang)*7);
      vein.setAttribute('x2', p.x + Math.cos(ang)*7); vein.setAttribute('y2', p.y + Math.sin(ang)*7);
      vein.setAttribute('stroke', '#b98cf0');
      vein.setAttribute('stroke-width','1');
      vein.setAttribute('stroke-opacity', veinPulse.toFixed(2));
      svg.appendChild(vein);
    }

    const coordLabel = document.createElementNS('http://www.w3.org/2000/svg','text');
    coordLabel.setAttribute('x', p.x); coordLabel.setAttribute('y', p.y+3);
    coordLabel.setAttribute('text-anchor','middle');
    coordLabel.setAttribute('font-family',"'JetBrains Mono',monospace");
    coordLabel.setAttribute('font-size','7');
    coordLabel.setAttribute('fill', 'rgba(255,255,255,0.12)');
    coordLabel.setAttribute('pointer-events','none');
    coordLabel.textContent = hexLabel(h);
    svg.appendChild(coordLabel);

    if(obstacleHexes.has(hk)){
      const tower = document.createElementNS('http://www.w3.org/2000/svg','rect');
      tower.setAttribute('x', p.x-8); tower.setAttribute('y', p.y-10);
      tower.setAttribute('width', 16); tower.setAttribute('height', 20);
      tower.setAttribute('rx', 2);
      tower.setAttribute('fill', '#5a5f68');
      tower.setAttribute('stroke', '#8a8f99');
      svg.appendChild(tower);
    }
    if(jedegarStructures[hk]){
      const s = jedegarStructures[hk];
      const boosted = s.boostUntil && performance.now() < s.boostUntil;
      const dmgFrac = s.hitsTaken / s.hitsNeeded; // 0 = intacto, se aproxima de 1 = quase caindo
      const phase = (s.createdAt||0);
      const pulse = 0.5 + 0.5*Math.sin(now0/450 + phase);
      const swayY = Math.sin(now0/600 + phase) * 1.4;

      const glowBg = document.createElementNS('http://www.w3.org/2000/svg','circle');
      glowBg.setAttribute('cx', p.x); glowBg.setAttribute('cy', p.y+2);
      glowBg.setAttribute('r', (12+pulse*3).toFixed(1));
      glowBg.setAttribute('fill', boosted ? 'rgba(232,194,80,0.28)' : 'rgba(138,106,74,0.20)');
      svg.appendChild(glowBg);

      const pillar = document.createElementNS('http://www.w3.org/2000/svg','polygon');
      const topY = (p.y-16-swayY).toFixed(1), midY = (p.y-9-swayY*0.4).toFixed(1);
      pillar.setAttribute('points', `${p.x-7},${p.y+11} ${p.x-9},${midY} ${p.x},${topY} ${p.x+9},${midY} ${p.x+7},${p.y+11}`);
      pillar.setAttribute('fill', boosted ? '#c9a53a' : '#8a6a4a');
      pillar.setAttribute('stroke', boosted ? '#e8c250' : '#5a4530');
      pillar.setAttribute('stroke-width', '1.5');
      pillar.setAttribute('opacity', ((1 - dmgFrac*0.35) * (0.85+pulse*0.15)).toFixed(2));
      const glowStrength = boosted ? (6+pulse*4) : (2+pulse*2);
      pillar.style.filter = `drop-shadow(0 0 ${glowStrength.toFixed(1)}px rgba(${boosted?'232,194,80':'201,165,58'},0.7))`;
      svg.appendChild(pillar);
    }
    if(hazardHexes.has(hk)){
      const pulse = 0.5 + 0.3*Math.sin(now0/200);
      const lava = document.createElementNS('http://www.w3.org/2000/svg','circle');
      lava.setAttribute('cx', p.x); lava.setAttribute('cy', p.y); lava.setAttribute('r', 10);
      lava.setAttribute('fill', '#e0693a');
      lava.setAttribute('opacity', pulse.toFixed(2));
      svg.appendChild(lava);
    }
    if(fractureHexes.has(hk)){
      const crackPulse = 0.55 + 0.3*Math.sin(now0/110);
      const crackFill = document.createElementNS('http://www.w3.org/2000/svg','polygon');
      crackFill.setAttribute('points', hexPoints(p.x,p.y));
      crackFill.setAttribute('fill', 'rgba(240,240,255,0.18)');
      crackFill.setAttribute('stroke', '#e8e0ff');
      crackFill.setAttribute('stroke-width','1.5');
      crackFill.setAttribute('stroke-opacity', crackPulse.toFixed(2));
      svg.appendChild(crackFill);
      const crackLine = document.createElementNS('http://www.w3.org/2000/svg','line');
      crackLine.setAttribute('x1', p.x-9); crackLine.setAttribute('y1', p.y-6);
      crackLine.setAttribute('x2', p.x+9); crackLine.setAttribute('y2', p.y+6);
      crackLine.setAttribute('stroke', '#ffffff'); crackLine.setAttribute('stroke-width','1.5');
      crackLine.setAttribute('stroke-opacity', crackPulse.toFixed(2));
      svg.appendChild(crackLine);
    }
  });

  icePrisonHexes = icePrisonHexes.filter(ip=>now0 < ip.until);
  icePrisonHexes.forEach(ip=>{
    const p = hexToPixel(ip.q, ip.r);
    const life = Math.max(0, (ip.until-now0)/3000);
    const pulse = 0.5 + 0.35*Math.sin(now0/100);
    const shard = document.createElementNS('http://www.w3.org/2000/svg','polygon');
    shard.setAttribute('points', hexPoints(p.x,p.y));
    shard.setAttribute('fill', 'rgba(143,212,232,0.22)');
    shard.setAttribute('stroke', '#8fd4e8');
    shard.setAttribute('stroke-width','1.5');
    shard.setAttribute('stroke-opacity', (pulse*life).toFixed(2));
    svg.appendChild(shard);
    const pillar = document.createElementNS('http://www.w3.org/2000/svg','polygon');
    const pw=6, ph=18;
    pillar.setAttribute('points', `${p.x-pw},${p.y+ph/2} ${p.x-pw*0.4},${p.y-ph/2} ${p.x+pw*0.4},${p.y-ph/2} ${p.x+pw},${p.y+ph/2}`);
    pillar.setAttribute('fill', 'rgba(200,235,245,0.55)');
    pillar.setAttribute('stroke', '#e8f6ff');
    pillar.setAttribute('stroke-width','1');
    pillar.setAttribute('opacity', life.toFixed(2));
    svg.appendChild(pillar);
  });

  portalPairs.forEach(([a,b])=>{
    [a,b].forEach(h=>{
      const p = hexToPixel(h.q,h.r);
      const pulse = 0.5 + 0.35*Math.sin(now0/150);
      const ring = document.createElementNS('http://www.w3.org/2000/svg','circle');
      ring.setAttribute('cx', p.x); ring.setAttribute('cy', p.y); ring.setAttribute('r', 11);
      ring.setAttribute('fill', 'none');
      ring.setAttribute('stroke', '#9b6bd9');
      ring.setAttribute('stroke-width', '2.5');
      ring.setAttribute('opacity', pulse.toFixed(2));
      svg.appendChild(ring);
    });
  });

  fracturePortalPairs.forEach(([a,b])=>{
    [a,b].forEach(h=>{
      const p = hexToPixel(h.q,h.r);
      const pulse = 0.5 + 0.4*Math.sin(now0/110);
      const ring = document.createElementNS('http://www.w3.org/2000/svg','circle');
      ring.setAttribute('cx', p.x); ring.setAttribute('cy', p.y); ring.setAttribute('r', 12);
      ring.setAttribute('fill', 'none');
      ring.setAttribute('stroke', '#e8e0ff');
      ring.setAttribute('stroke-width', '3');
      ring.setAttribute('stroke-dasharray', '3 2');
      ring.setAttribute('opacity', pulse.toFixed(2));
      svg.appendChild(ring);
    });
  });

  if(supplyCrate && !supplyCrate.claimed){
    const p = hexToPixel(supplyCrate.q, supplyCrate.r);
    const pulse = 0.6 + 0.3*Math.sin(now0/180);
    const crate = document.createElementNS('http://www.w3.org/2000/svg','rect');
    crate.setAttribute('x', p.x-8); crate.setAttribute('y', p.y-8);
    crate.setAttribute('width', 16); crate.setAttribute('height', 16);
    crate.setAttribute('rx', 2);
    crate.setAttribute('fill', '#e8c250');
    crate.setAttribute('stroke', '#fff2e6');
    crate.setAttribute('opacity', pulse.toFixed(2));
    svg.appendChild(crate);
  }

  const now = performance.now();
  if(magneticDomain){
    const [ima,target] = magneticDomain.pair;
    const wall = document.createElementNS('http://www.w3.org/2000/svg','line');
    for(const [key,value] of Object.entries({x1:ima.rx,y1:ima.ry,x2:target.rx,y2:target.ry,stroke:'#aebac7','stroke-width':5,'stroke-dasharray':'6 4'})) wall.setAttribute(key,value);
    svg.appendChild(wall);
    for(const [unit,color] of [[ima,'#c7d0d9'],[target,'#df5258']]){
      const trail = document.createElementNS('http://www.w3.org/2000/svg','circle');
      for(const [key,value] of Object.entries({cx:unit.rx,cy:unit.ry,r:12,fill:'none',stroke:color,'stroke-width':3})) trail.setAttribute(key,value);
      svg.appendChild(trail);
    }
  }
  units.filter(u=>u.alive).forEach(u=>{
    if(now < u.invasionRevealAt){
      const silhouette = document.createElementNS('http://www.w3.org/2000/svg','path');
      silhouette.setAttribute('d','M -10 9 Q -9 0 -4 -1 A 5 5 0 1 1 4 -1 Q 9 0 10 9 Z');
      silhouette.setAttribute('transform',`translate(${u.rx} ${u.ry})`);
      silhouette.setAttribute('fill','#29213a');
      silhouette.setAttribute('stroke','#eee1ff');
      silhouette.setAttribute('stroke-width','1.8');
      svg.appendChild(silhouette);
      return;
    }
    let drawX = u.rx, drawY = u.ry;
    if(u.champId==='shava' && u.shavaDashStartAt && now - u.shavaDashStartAt < u.shavaDashDuration){
      const dashT = Math.min(1, (now - u.shavaDashStartAt) / u.shavaDashDuration);
      drawX = u.shavaDashFromRx + (u.shavaDashToRx - u.shavaDashFromRx) * dashT;
      drawY = u.shavaDashFromRy + (u.shavaDashToRy - u.shavaDashFromRy) * dashT;
      if(!u.shavaLastTrailAt || now - u.shavaLastTrailAt > 35){
        u.shavaLastTrailAt = now;
        spawnCastEffect(drawX, drawY, '#c9d9e8'); // rastro de vento atrás dela durante a corrida
      }
    }
    if(u.attackAnim){
      const elapsed = now - u.attackAnim.start;
      if(elapsed < u.attackAnim.duration){
        const target = units.find(o=>o.id===u.attackAnim.targetId);
        if(target){
          const t = elapsed/u.attackAnim.duration;
          const lunge = Math.sin(t*Math.PI)*9;
          const dx = target.rx-u.rx, dy = target.ry-u.ry;
          const dist = Math.hypot(dx,dy)||1;
          drawX += (dx/dist)*lunge; drawY += (dy/dist)*lunge;
        }
      } else { u.attackAnim = null; }
    }
    const flashing = now < u.flashUntil;
    const g = document.createElementNS('http://www.w3.org/2000/svg','g');
    g.setAttribute('data-unit-id',u.id);

    if(u.taunt){
      const ring = document.createElementNS('http://www.w3.org/2000/svg','circle');
      ring.setAttribute('cx',drawX); ring.setAttribute('cy',drawY); ring.setAttribute('r',20);
      ring.setAttribute('fill','none'); ring.setAttribute('stroke', u.color); ring.setAttribute('stroke-opacity','0.3'); ring.setAttribute('stroke-width','2');
      g.appendChild(ring);
    }

    if(roundLevelUps.includes(u.champId)){
      const pulse = 0.4 + 0.3*Math.sin(now/220);
      const glow = document.createElementNS('http://www.w3.org/2000/svg','circle');
      glow.setAttribute('cx',drawX); glow.setAttribute('cy',drawY); glow.setAttribute('r',18);
      glow.setAttribute('fill','none'); glow.setAttribute('stroke', '#e8c250');
      glow.setAttribute('stroke-opacity', pulse.toFixed(2)); glow.setAttribute('stroke-width','3');
      g.appendChild(glow);
    }

    if(u.champId==='shava' && u.alive){
      const chargeProgress = Math.max(0, Math.min(1, 1 - (u.shavaKickCooldown/10000)));
      if(chargeProgress > 0.12){
        const ringCount = 1 + Math.floor(chargeProgress*3); // 1 a 4 anéis conforme carrega
        for(let ri=0; ri<ringCount; ri++){
          const spin = (now/(260-ri*30)) * (ri%2===0 ? 1 : -1) * 40;
          const ring = document.createElementNS('http://www.w3.org/2000/svg','circle');
          ring.setAttribute('cx',drawX); ring.setAttribute('cy',drawY); ring.setAttribute('r', 15+ri*5);
          ring.setAttribute('fill','none'); ring.setAttribute('stroke', '#c9d9e8');
          ring.setAttribute('stroke-width','1.6');
          ring.setAttribute('stroke-dasharray','7 11');
          ring.setAttribute('stroke-dashoffset', spin.toFixed(1));
          ring.setAttribute('stroke-opacity', (chargeProgress*0.75).toFixed(2));
          g.appendChild(ring);
        }
        if(chargeProgress > 0.85){
          // quase pronta pro chute — um brilho extra pra avisar que tá quase ativando
          const readyPulse = 0.5 + 0.5*Math.sin(now/90);
          const readyGlow = document.createElementNS('http://www.w3.org/2000/svg','circle');
          readyGlow.setAttribute('cx',drawX); readyGlow.setAttribute('cy',drawY); readyGlow.setAttribute('r',13);
          readyGlow.setAttribute('fill','none'); readyGlow.setAttribute('stroke', '#eaf2f8');
          readyGlow.setAttribute('stroke-opacity', readyPulse.toFixed(2)); readyGlow.setAttribute('stroke-width','2.5');
          g.appendChild(readyGlow);
        }
      }
    }

    if(u.frenzyUntil && now < u.frenzyUntil){
      const pulse = 0.5 + 0.4*Math.sin(now/100);
      const glow = document.createElementNS('http://www.w3.org/2000/svg','circle');
      glow.setAttribute('cx',drawX); glow.setAttribute('cy',drawY); glow.setAttribute('r',22);
      glow.setAttribute('fill','none'); glow.setAttribute('stroke', '#e0693a');
      glow.setAttribute('stroke-opacity', pulse.toFixed(2)); glow.setAttribute('stroke-width','3.5');
      g.appendChild(glow);
    }

    if(u.barrierUntil && now < u.barrierUntil){
      const pulse = 0.5 + 0.35*Math.sin(now/130);
      const glow = document.createElementNS('http://www.w3.org/2000/svg','circle');
      glow.setAttribute('cx',drawX); glow.setAttribute('cy',drawY); glow.setAttribute('r',24);
      glow.setAttribute('fill','none'); glow.setAttribute('stroke', '#c7cfd9');
      glow.setAttribute('stroke-opacity', pulse.toFixed(2)); glow.setAttribute('stroke-width','4');
      glow.setAttribute('stroke-dasharray','4 3');
      g.appendChild(glow);
    }

    if(u.ghostUntil && now < u.ghostUntil){
      const pulse = 0.35 + 0.25*Math.sin(now/160);
      const glow = document.createElementNS('http://www.w3.org/2000/svg','circle');
      glow.setAttribute('cx',drawX); glow.setAttribute('cy',drawY); glow.setAttribute('r',18);
      glow.setAttribute('fill','#8fd4e8'); glow.setAttribute('fill-opacity', (pulse*0.4).toFixed(2));
      glow.setAttribute('stroke', '#8fd4e8'); glow.setAttribute('stroke-opacity', pulse.toFixed(2)); glow.setAttribute('stroke-width','2.5');
      g.appendChild(glow);
    }

    if(u.comboActive){
      const flicker = Math.random()>0.4 ? 0.9 : 0.3;
      const glow = document.createElementNS('http://www.w3.org/2000/svg','circle');
      glow.setAttribute('cx',drawX); glow.setAttribute('cy',drawY); glow.setAttribute('r',19);
      glow.setAttribute('fill','none'); glow.setAttribute('stroke', '#f5e663');
      glow.setAttribute('stroke-opacity', flicker.toFixed(2)); glow.setAttribute('stroke-width','3');
      g.appendChild(glow);
    }

    if(u.shecryUltUntil && now < u.shecryUltUntil){
      const totalDur = 6000*passiveAmp(u);
      const elapsed = now - u.shecryUltStartAt;
      const strength = Math.max(0, 1 - elapsed/totalDur);
      const glow = document.createElementNS('http://www.w3.org/2000/svg','circle');
      glow.setAttribute('cx',drawX); glow.setAttribute('cy',drawY); glow.setAttribute('r',24);
      glow.setAttribute('fill','none'); glow.setAttribute('stroke', '#8fd4e8');
      glow.setAttribute('stroke-opacity', (strength*0.9).toFixed(2)); glow.setAttribute('stroke-width','4');
      glow.setAttribute('stroke-dasharray','5 3');
      g.appendChild(glow);
    }

    if(u.spawnPortalUntil && now < u.spawnPortalUntil){
      const spawnDur = 900;
      const spawnElapsed = spawnDur - (u.spawnPortalUntil - now);
      const spin = (spawnElapsed/1000) * 360;
      const portalColor = u.isTentacle ? '#4f9fd4' : '#9b4fd9';
      for(let ring=0; ring<2; ring++){
        const rSize = 26 - ring*7;
        const portalRing = document.createElementNS('http://www.w3.org/2000/svg','circle');
        portalRing.setAttribute('cx',drawX); portalRing.setAttribute('cy',drawY); portalRing.setAttribute('r',rSize);
        portalRing.setAttribute('fill','none'); portalRing.setAttribute('stroke', portalColor);
        portalRing.setAttribute('stroke-width','3');
        portalRing.setAttribute('stroke-dasharray','7 5');
        portalRing.setAttribute('stroke-dashoffset', (ring===0?spin:-spin).toFixed(1));
        portalRing.setAttribute('opacity','0.85');
        g.appendChild(portalRing);
      }
    }

    if(dramaticActive && u.id===dramaticUnitId){
      const pulse = 0.55 + 0.4*Math.sin(now/90);
      const glow = document.createElementNS('http://www.w3.org/2000/svg','circle');
      glow.setAttribute('cx',drawX); glow.setAttribute('cy',drawY); glow.setAttribute('r',20);
      glow.setAttribute('fill','none'); glow.setAttribute('stroke', '#c94d3d');
      glow.setAttribute('stroke-opacity', pulse.toFixed(2)); glow.setAttribute('stroke-width','3');
      g.appendChild(glow);
    }

    if(u.isBoss){
      const pulse = 0.5 + 0.35*Math.sin(now/160);
      const bossGlow = document.createElementNS('http://www.w3.org/2000/svg','circle');
      bossGlow.setAttribute('cx',drawX); bossGlow.setAttribute('cy',drawY); bossGlow.setAttribute('r',27);
      bossGlow.setAttribute('fill','none'); bossGlow.setAttribute('stroke','#e8c250');
      bossGlow.setAttribute('stroke-opacity', pulse.toFixed(2)); bossGlow.setAttribute('stroke-width','3');
      g.appendChild(bossGlow);
    }

    let circ;
    if(u.isTentacle){
      circ = document.createElementNS('http://www.w3.org/2000/svg','rect');
      circ.setAttribute('x', drawX-9); circ.setAttribute('y', drawY-11);
      circ.setAttribute('width', 18); circ.setAttribute('height', 22);
      circ.setAttribute('rx', 3);
      circ.setAttribute('fill', flashing ? '#ffffff' : (u.tentacleFrenzy ? '#7fd4c8' : '#2f6f8f'));
      circ.setAttribute('stroke', STAR_BORDER_COLORS[u.stars] || STAR_BORDER_COLORS[1]);
      circ.setAttribute('stroke-width', 2);
      circ.setAttribute('opacity', '0.68');
    } else {
      circ = document.createElementNS('http://www.w3.org/2000/svg','circle');
      circ.setAttribute('cx',drawX); circ.setAttribute('cy',drawY); circ.setAttribute('r', u.isBoss ? 20 : 14);
      circ.setAttribute('fill', flashing ? '#ffffff' : u.color);
      circ.setAttribute('stroke', STAR_BORDER_COLORS[u.stars] || STAR_BORDER_COLORS[1]);
      circ.setAttribute('stroke-width', u.team==='player' ? 3 : 2);
    }
    if(u.spawnPortalUntil && now < u.spawnPortalUntil){
      const spawnFrac = 1 - Math.max(0, (u.spawnPortalUntil-now))/900;
      const baseOpacity = u.isTentacle ? 0.68 : 1;
      circ.setAttribute('opacity', (Math.max(0.15, spawnFrac)*baseOpacity).toFixed(2));
    }
    g.appendChild(circ);

    if(u.absoluteCorruption || u.ruptureCursed){
      const radius = u.isBoss ? 24 : 18;
      const aura = document.createElementNS(svg.namespaceURI,'path');
      aura.setAttribute('d',
        `M${drawX-radius} ${drawY}a${radius} ${radius} 0 1 0 ${radius*2} 0a${radius} ${radius} 0 1 0 ${-radius*2} 0`
        + `M${drawX+radius+3} ${drawY-12}h2 M${drawX-radius-5} ${drawY+9}h1 M${drawX+radius+1} ${drawY+4}h1`);
      aura.setAttribute('class',u.ruptureCursed ? 'rupture-aura cursed' : 'rupture-aura');
      g.appendChild(aura);
    }

    const label = document.createElementNS('http://www.w3.org/2000/svg','text');
    label.setAttribute('x',drawX); label.setAttribute('y', u.isBoss ? drawY-27 : drawY-20);
    label.setAttribute('class','hex-label');
    label.textContent = (u.isBoss ? '★ ' : '')+u.name+(u.ruptureCursed ? ' ◆' : u.absoluteCorruption ? ' ✧' : '');
    g.appendChild(label);

    if(u.team==='player' && (u.itemIds||[]).some(iid=>ITEM_CATALOG[iid] && ITEM_CATALOG[iid].isRelic)){
      const relicMark = document.createElementNS('http://www.w3.org/2000/svg','text');
      relicMark.setAttribute('x', drawX+12); relicMark.setAttribute('y', u.isBoss ? drawY-34 : drawY-27);
      relicMark.setAttribute('font-size','11'); relicMark.setAttribute('text-anchor','middle');
      relicMark.textContent = '✨';
      g.appendChild(relicMark);
    }

    const barW = u.isBoss ? 40 : 30, barH=4;
    const barYOffset = u.isBoss ? 24 : 18;
    const track = document.createElementNS('http://www.w3.org/2000/svg','rect');
    track.setAttribute('x',drawX-barW/2); track.setAttribute('y',drawY+barYOffset);
    track.setAttribute('width',barW); track.setAttribute('height',barH); track.setAttribute('fill','#111');
    g.appendChild(track);
    const fillW = Math.max(0, barW*(u.hp/u.maxhp));
    const fill = document.createElementNS('http://www.w3.org/2000/svg','rect');
    fill.setAttribute('x',drawX-barW/2); fill.setAttribute('y',drawY+barYOffset);
    fill.setAttribute('width',fillW); fill.setAttribute('height',barH);
    fill.setAttribute('fill', u.hp/u.maxhp>0.35 ? '#7bbf6a' : '#c94d3d');
    g.appendChild(fill);

    if(stacksEnabled && u.champId==='zeph' && u.team==='player'){
      const staminaBar = document.createElementNS('http://www.w3.org/2000/svg','g');
      const staminaLabel = document.createElementNS('http://www.w3.org/2000/svg','title');
      staminaLabel.textContent = `Estamina: ${(u.stamina??4).toFixed(1)} / 4`;
      staminaBar.appendChild(staminaLabel);
      for(const [width, fill] of [[barW,'#172837'],[barW*(u.stamina??4)/4,'#75ddff']]){
        const rect = document.createElementNS('http://www.w3.org/2000/svg','rect');
        for(const [key,value] of Object.entries({x:drawX-barW/2,y:drawY+barYOffset+barH+8,width,height:3,rx:1,fill})) rect.setAttribute(key,value);
        staminaBar.appendChild(rect);
      }
      g.appendChild(staminaBar);
    }
    const manaThresh = SPECIAL_CHARGE_THRESHOLD[u.special];
    if(manaThresh){
      if(u.experimentalSpecial){
        const title = document.createElementNS('http://www.w3.org/2000/svg','title');
        title.textContent = ENEMY_CYCLIC_SPECIALS[u.experimentalSpecial].name;
        g.appendChild(title);
      }
      const manaY = drawY+barYOffset+barH+2;
      const manaProgress = (u.hitCount % manaThresh) / manaThresh;
      const manaTrack = document.createElementNS('http://www.w3.org/2000/svg','rect');
      manaTrack.setAttribute('x',drawX-barW/2); manaTrack.setAttribute('y',manaY);
      manaTrack.setAttribute('width',barW); manaTrack.setAttribute('height',3); manaTrack.setAttribute('fill','#111');
      g.appendChild(manaTrack);
      const manaFill = document.createElementNS('http://www.w3.org/2000/svg','rect');
      manaFill.setAttribute('x',drawX-barW/2); manaFill.setAttribute('y',manaY);
      manaFill.setAttribute('width', Math.max(0, barW*manaProgress)); manaFill.setAttribute('height',3);
      manaFill.setAttribute('fill','#3f7fa8');
      g.appendChild(manaFill);
    }

    if(u.champId==='voltra'){
      const chargeY = drawY+barYOffset+barH+2;
      const overcharging = u.overchargeUntil && now < u.overchargeUntil;
      const chargeProgress = overcharging ? 1 : Math.min(1, (u.chainCharge||0)/10);
      const chargeTrack = document.createElementNS('http://www.w3.org/2000/svg','rect');
      chargeTrack.setAttribute('x',drawX-barW/2); chargeTrack.setAttribute('y',chargeY);
      chargeTrack.setAttribute('width',barW); chargeTrack.setAttribute('height',3); chargeTrack.setAttribute('fill','#111');
      g.appendChild(chargeTrack);
      const chargeFill = document.createElementNS('http://www.w3.org/2000/svg','rect');
      chargeFill.setAttribute('x',drawX-barW/2); chargeFill.setAttribute('y',chargeY);
      chargeFill.setAttribute('width', Math.max(0, barW*chargeProgress)); chargeFill.setAttribute('height',3);
      chargeFill.setAttribute('fill', overcharging ? '#fff2a8' : '#f5e663');
      if(overcharging){
        const pulse = 0.6+0.4*Math.sin(now/70);
        chargeFill.setAttribute('opacity', pulse.toFixed(2));
      }
      g.appendChild(chargeFill);
    }

    svg.appendChild(g);
  });

  floatingTexts.forEach(f=>{
    const t = document.createElementNS('http://www.w3.org/2000/svg','text');
    const riseY = f.big ? f.y - (f.age/f.life)*42 : f.y - (f.age/f.life)*26;
    const shakeX = f.shake ? (Math.random()-0.5)*4 : 0;
    const opacity = 1 - (f.age/f.life);
    t.setAttribute('x', f.x+shakeX); t.setAttribute('y', riseY);
    t.setAttribute('text-anchor','middle');
    if(f.big){
      t.setAttribute('font-family',"Oswald, sans-serif");
      t.setAttribute('font-size', f.shake ? '17' : '13');
      t.setAttribute('font-weight','700');
      t.setAttribute('letter-spacing','0.5');
      t.setAttribute('stroke','#0a0807');
      t.setAttribute('stroke-width', f.shake ? '3' : '2.5');
      t.setAttribute('paint-order','stroke');
    } else {
      t.setAttribute('font-family','JetBrains Mono, monospace');
      t.setAttribute('font-size','12');
      t.setAttribute('font-weight','700');
    }
    t.setAttribute('fill', f.color);
    t.setAttribute('opacity', opacity.toFixed(2));
    t.textContent = f.text;
    svg.appendChild(t);
  });

  castEffects.forEach(c=>{
    const t = c.age / c.life;
    const ring = document.createElementNS('http://www.w3.org/2000/svg','circle');
    ring.setAttribute('cx', c.x); ring.setAttribute('cy', c.y);
    ring.setAttribute('r', 6 + t*22);
    ring.setAttribute('fill','none');
    ring.setAttribute('stroke', c.color);
    ring.setAttribute('stroke-width','2.5');
    ring.setAttribute('opacity', (1-t).toFixed(2));
    svg.appendChild(ring);
  });

  lightningBolts.forEach(b=>{
    const t = b.age / b.life;
    const dx = b.x2-b.x1, dy = b.y2-b.y1;
    const segments = 5;
    let d = `M ${b.x1} ${b.y1} `;
    for(let i=1;i<segments;i++){
      const frac = i/segments;
      const px = b.x1 + dx*frac + (Math.random()-0.5)*10;
      const py = b.y1 + dy*frac + (Math.random()-0.5)*10;
      d += `L ${px} ${py} `;
    }
    d += `L ${b.x2} ${b.y2}`;
    const bolt = document.createElementNS('http://www.w3.org/2000/svg','path');
    bolt.setAttribute('d', d);
    bolt.setAttribute('fill','none');
    bolt.setAttribute('stroke', '#fff2a8');
    bolt.setAttribute('stroke-width', (3*(1-t)+0.5).toFixed(1));
    bolt.setAttribute('opacity', (1-t).toFixed(2));
    svg.appendChild(bolt);
    const boltGlow = document.createElementNS('http://www.w3.org/2000/svg','path');
    boltGlow.setAttribute('d', d);
    boltGlow.setAttribute('fill','none');
    boltGlow.setAttribute('stroke', '#f5e663');
    boltGlow.setAttribute('stroke-width', (7*(1-t)).toFixed(1));
    boltGlow.setAttribute('opacity', (0.35*(1-t)).toFixed(2));
    svg.appendChild(boltGlow);
  });

  shockwaveRings.forEach(s=>{
    if(s.age<0) return; // ainda no atraso, não desenha
    const t = Math.min(1, s.age / s.life);
    const radius = s.maxRadius * t;
    const opacity = (1-t) * 0.9;
    const ring = document.createElementNS('http://www.w3.org/2000/svg','circle');
    ring.setAttribute('cx', s.x); ring.setAttribute('cy', s.y);
    ring.setAttribute('r', radius.toFixed(1));
    ring.setAttribute('fill','none'); ring.setAttribute('stroke', s.color);
    ring.setAttribute('stroke-width', (5*(1-t)+1.5).toFixed(1));
    ring.setAttribute('stroke-dasharray','9 5');
    ring.setAttribute('opacity', opacity.toFixed(2));
    svg.appendChild(ring);
    const ringGlow = document.createElementNS('http://www.w3.org/2000/svg','circle');
    ringGlow.setAttribute('cx', s.x); ringGlow.setAttribute('cy', s.y);
    ringGlow.setAttribute('r', radius.toFixed(1));
    ringGlow.setAttribute('fill','none'); ringGlow.setAttribute('stroke', s.color);
    ringGlow.setAttribute('stroke-width', (14*(1-t)).toFixed(1));
    ringGlow.setAttribute('opacity', (opacity*0.3).toFixed(2));
    svg.appendChild(ringGlow);
  });

  shrinkingRings.forEach(s=>{
    const t = Math.min(1, s.age / s.life);
    const radius = Math.max(2, s.startRadius * (1-t));
    const opacity = 0.25 + t*0.65; // vai ficando mais intenso conforme encolhe
    const ring = document.createElementNS('http://www.w3.org/2000/svg','circle');
    ring.setAttribute('cx', s.x); ring.setAttribute('cy', s.y);
    ring.setAttribute('r', radius.toFixed(1));
    ring.setAttribute('fill','none'); ring.setAttribute('stroke', s.color);
    ring.setAttribute('stroke-width', (2+4*t).toFixed(1));
    ring.setAttribute('stroke-dasharray','9 5');
    ring.setAttribute('opacity', opacity.toFixed(2));
    svg.appendChild(ring);
    const ringGlow2 = document.createElementNS('http://www.w3.org/2000/svg','circle');
    ringGlow2.setAttribute('cx', s.x); ringGlow2.setAttribute('cy', s.y);
    ringGlow2.setAttribute('r', radius.toFixed(1));
    ringGlow2.setAttribute('fill','none'); ringGlow2.setAttribute('stroke', s.color);
    ringGlow2.setAttribute('stroke-width', (10*t).toFixed(1));
    ringGlow2.setAttribute('opacity', (opacity*0.3).toFixed(2));
    svg.appendChild(ringGlow2);
  });
  renderWeatherEffects(now0);
}

/* ============ EFEITOS VISUAIS DE CLIMA ============ */
// Desenhados por cima de tudo, no fim do quadro. Preparado pra trocar de clima no MEIO da
// batalha com uma transição suave (fade), pensando num futuro personagem que controla o clima.
let lastRenderedWeather = null;
let weatherTransitionStart = 0;
const WEATHER_TRANSITION_MS = 1500;
function renderWeatherEffects(now0){
  if(currentWeather !== lastRenderedWeather){
    weatherTransitionStart = now0;
    lastRenderedWeather = currentWeather;
  }
  const fadeIn = Math.min(1, (now0 - weatherTransitionStart) / WEATHER_TRANSITION_MS);
  const w = currentWeather;
  const bx = camViewBox.x, by = camViewBox.y, bw = camViewBox.w, bh = camViewBox.h;

  if(w==='limpo' || !w){
    const glow = document.createElementNS('http://www.w3.org/2000/svg','rect');
    glow.setAttribute('x',bx); glow.setAttribute('y',by); glow.setAttribute('width',bw); glow.setAttribute('height',bh);
    glow.setAttribute('fill','rgba(232,194,80,0.03)'); glow.setAttribute('pointer-events','none');
    svg.appendChild(glow);
    return;
  }

  const TINTS = {
    chuva:'rgba(80,110,150,0.07)', nevasca:'rgba(150,180,210,0.08)',
    tempestade_areia:'rgba(200,150,80,0.09)', vento_forte:null,
  };
  if(TINTS[w]){
    const tint = document.createElementNS('http://www.w3.org/2000/svg','rect');
    tint.setAttribute('x',bx); tint.setAttribute('y',by); tint.setAttribute('width',bw); tint.setAttribute('height',bh);
    tint.setAttribute('fill',TINTS[w]); tint.setAttribute('opacity',fadeIn.toFixed(2)); tint.setAttribute('pointer-events','none');
    svg.appendChild(tint);
  }

  if(w==='chuva'){
    for(let i=0;i<18;i++){
      const seedX = bx + ((i*53.7) % bw);
      const y = by + (((now0/6 + i*90) % (bh+40)) - 20);
      const line = document.createElementNS('http://www.w3.org/2000/svg','line');
      line.setAttribute('x1',seedX.toFixed(1)); line.setAttribute('y1',y.toFixed(1));
      line.setAttribute('x2',(seedX-4).toFixed(1)); line.setAttribute('y2',(y+14).toFixed(1));
      line.setAttribute('stroke','rgba(150,180,220,0.55)'); line.setAttribute('stroke-width','1.3');
      line.setAttribute('opacity',fadeIn.toFixed(2)); line.setAttribute('pointer-events','none');
      svg.appendChild(line);
    }
  } else if(w==='nevasca'){
    for(let i=0;i<15;i++){
      const seedX = bx + ((i*61.3) % bw);
      const y = by + (((now0/14 + i*70) % (bh+30)) - 15);
      const x = seedX + Math.sin(now0/700+i)*12;
      const flake = document.createElementNS('http://www.w3.org/2000/svg','circle');
      flake.setAttribute('cx',x.toFixed(1)); flake.setAttribute('cy',y.toFixed(1));
      flake.setAttribute('r',(1.6+(i%3)*0.5).toFixed(1));
      flake.setAttribute('fill','rgba(255,255,255,0.8)');
      flake.setAttribute('opacity',fadeIn.toFixed(2)); flake.setAttribute('pointer-events','none');
      svg.appendChild(flake);
    }
  } else if(w==='tempestade_areia'){
    for(let i=0;i<15;i++){
      const seedY = by + ((i*29.3) % bh);
      const x = bx + (((now0/5 + i*80) % (bw+40)) - 20);
      const dust = document.createElementNS('http://www.w3.org/2000/svg','circle');
      dust.setAttribute('cx',x.toFixed(1)); dust.setAttribute('cy',(seedY+Math.sin(now0/500+i)*6).toFixed(1));
      dust.setAttribute('r',(1.2+(i%3)*0.6).toFixed(1));
      dust.setAttribute('fill','rgba(224,180,110,0.6)');
      dust.setAttribute('opacity',fadeIn.toFixed(2)); dust.setAttribute('pointer-events','none');
      svg.appendChild(dust);
    }
  } else if(w==='vento_forte'){
    for(let i=0;i<8;i++){
      const cycle = 2200;
      const t = ((now0 + i*280) % cycle) / cycle;
      const y = by + ((i*47) % bh);
      const x = bx - 30 + t*(bw+60);
      const streakOpacity = Math.sin(t*Math.PI) * fadeIn;
      const streak = document.createElementNS('http://www.w3.org/2000/svg','path');
      streak.setAttribute('d', `M${(x-18).toFixed(1)},${y.toFixed(1)} Q${(x-9).toFixed(1)},${(y-4).toFixed(1)} ${x.toFixed(1)},${y.toFixed(1)}`);
      streak.setAttribute('stroke','rgba(220,230,240,0.55)'); streak.setAttribute('stroke-width','1.6'); streak.setAttribute('fill','none');
      streak.setAttribute('opacity',streakOpacity.toFixed(2)); streak.setAttribute('pointer-events','none');
      svg.appendChild(streak);
    }
  }
}

let rafRunning = false;
let dramaticActive = false;
let dramaticUnitId = null;
let camViewBox = {x:0, y:0, w:500, h:460};
let finisherActive = false; // pausa a lógica de batalha enquanto a cinemática do golpe final roda

// Só considera "golpe final" quando o abate vem de uma passiva/habilidade especial em andamento —
// não de um ataque básico qualquer.
// Vários efeitos especiais (combo do Raio, corrente da Voltra, etc) aplicam dano usando um objeto
// genérico só pra registrar a origem, em vez da unidade de verdade — isso resolve pra unidade real,
// pra checar as flags de passiva certinho e pra pegar a cor certa no retrato do golpe final.
function resolveRealAttacker(attacker){
  if(attacker && attacker.id!==undefined) return attacker;
  if(!attacker) return null;
  return units.find(u=>u.alive && u.champId===attacker.champId && u.team===attacker.team) || null;
}
function isPassiveMoment(rawAttacker){
  const attacker = resolveRealAttacker(rawAttacker);
  if(!attacker) return false;
  const now = performance.now();
  return !!(
    (attacker.frenzyUntil && now < attacker.frenzyUntil) || attacker.comboActive ||
    attacker.tentacleFrenzy || attacker.isTentacle ||
    (attacker.ghostUntil && now < attacker.ghostUntil) ||
    (attacker.overchargeUntil && now < attacker.overchargeUntil) ||
    attacker.voltraDetonating ||
    (attacker.barrierUntil && now < attacker.barrierUntil) ||
    (attacker.shecryUltUntil && now < attacker.shecryUltUntil) ||
    (attacker.imaProcAt && now - attacker.imaProcAt < 300)
  );
}

// Dispara a cinemática de "golpe final", estilo jogo de luta: vinheta fechando, retrato do
// personagem no centro, câmera dramática nele, flash de impacto, e só então libera o resultado.
function triggerFinisherSequence(killer, onDone){
  finisherActive = true;
  dramaticActive = true;
  dramaticUnitId = killer.id;
  const overlay = document.getElementById('finisher-overlay');
  const portrait = document.getElementById('finisher-portrait');
  const nameEl = document.getElementById('finisher-name');
  const flash = document.getElementById('finisher-flash');
  portrait.style.background = killer.color;
  portrait.style.color = killer.color;
  nameEl.textContent = killer.name;
  overlay.classList.add('show');
  triggerScreenShake(6, 300);
  const pulseFlash = (shakeStrength, shakeDur, big)=>{
    flash.classList.remove('pulse','pulse-big'); void flash.offsetWidth; flash.classList.add(big?'pulse-big':'pulse');
    triggerScreenShake(shakeStrength, shakeDur);
  };
  // sequência de flashes tipo raio/estroboscópio, crescendo até o golpe final
  setTimeout(()=> pulseFlash(6, 150), 900);
  setTimeout(()=> pulseFlash(8, 180), 1200);
  setTimeout(()=> pulseFlash(10, 220), 1550);
  setTimeout(()=> pulseFlash(20, 500, true), 2050); // o flash grande do golpe final
  setTimeout(()=>{
    overlay.classList.remove('show');
    finisherActive = false;
    dramaticActive = false;
    dramaticUnitId = null;
    onDone();
  }, 3400);
}

function updateDramaticCheck(){
  if(finisherActive) return; // a cinemática do golpe final já controla a câmera sozinha
  if(!battleActive){
    if(dramaticActive){ dramaticActive=false; dramaticUnitId=null; }
    return;
  }
  if(dramaticActive){
    const u = units.find(x=>x.id===dramaticUnitId);
    const stillAlone = u && u.alive && units.filter(o=>o.team===u.team && o.alive).length===1;
    if(!u || !u.alive || !stillAlone || u.hp/u.maxhp > 0.25){
      dramaticActive = false;
      dramaticUnitId = null;
    }
    return;
  }
  for(const t of ['player','enemy']){
    const aliveOfTeam = units.filter(o=>o.team===t && o.alive);
    if(aliveOfTeam.length===1 && aliveOfTeam[0].hp/aliveOfTeam[0].maxhp <= 0.15){
      dramaticActive = true;
      dramaticUnitId = aliveOfTeam[0].id;
      break;
    }
  }
}

// Aproxima/afasta a câmera aos poucos em vez de cortar de repente pro zoom.
// Câmera dinâmica: em vez de mostrar sempre a arena inteira (o que deixa muito vazio quando a luta
// tá concentrada num canto), ela se ajusta sozinha pra enquadrar onde as unidades vivas realmente estão.
function computeDynamicViewTarget(){
  const aliveUnits = units.filter(u=>u.alive);
  if(aliveUnits.length===0) return fullViewBox;
  let minX=Infinity, minY=Infinity, maxX=-Infinity, maxY=-Infinity;
  aliveUnits.forEach(u=>{
    if(u.rx<minX) minX=u.rx; if(u.rx>maxX) maxX=u.rx;
    if(u.ry<minY) minY=u.ry; if(u.ry>maxY) maxY=u.ry;
  });
  const pad = 95;
  let x = minX-pad, y = minY-pad, w = (maxX-minX)+pad*2, h = (maxY-minY)+pad*2;
  const minSize = 230; // não deixa apertar demais quando sobra 1-2 unidades bem próximas
  if(w<minSize){ const cx=x+w/2; w=minSize; x=cx-w/2; }
  if(h<minSize){ const cy=y+h/2; h=minSize; y=cy-h/2; }
  w = Math.min(w, fullViewBox.w);
  h = Math.min(h, fullViewBox.h);
  return {x,y,w,h};
}

function updateCamera(rawDt){
  let targetX, targetY, targetW, targetH;
  if(dramaticActive){
    const u = units.find(x=>x.id===dramaticUnitId);
    if(u){
      const zoomSize = 190;
      targetW = zoomSize; targetH = zoomSize;
      targetX = u.rx - zoomSize/2;
      targetY = u.ry - zoomSize/2;
    } else {
      const t = computeDynamicViewTarget();
      targetX=t.x; targetY=t.y; targetW=t.w; targetH=t.h;
    }
  } else {
    const t = computeDynamicViewTarget();
    targetX=t.x; targetY=t.y; targetW=t.w; targetH=t.h;
  }
  const ease = Math.min(1, rawDt*0.0035);
  camViewBox.x += (targetX-camViewBox.x)*ease;
  camViewBox.y += (targetY-camViewBox.y)*ease;
  camViewBox.w += (targetW-camViewBox.w)*ease;
  camViewBox.h += (targetH-camViewBox.h)*ease;
}

function startBattleLoopIfNeeded(){
  if(rafRunning) return;
  rafRunning = true;
  lastTs = null; frameCount=0; fpsTimer=0;
  requestAnimationFrame(loop);
}
const frameProfile = invasionQaParams.get('profile')==='1' ? [] : null;
let frameSampleIndex = 0;
let frameCaptureActive = false;
let framePathMs = 0, framePathCalls = 0, frameTargetMs = 0, frameTargetCalls = 0;
const skipHiddenArena = invasionQaParams.get('renderHidden')!=='1';
if(frameProfile){
  window.FerroFrameProfile = {
    snapshot:()=>frameProfile.slice(),
    reset:()=>{ frameProfile.length = 0; frameSampleIndex = 0; }
  };
  const panel = document.createElement('details');
  panel.style.cssText = 'position:fixed;bottom:8px;left:8px;z-index:90;max-width:min(520px,95vw);background:#16191e;color:#fff;padding:8px';
  panel.innerHTML = '<summary>Diagnóstico de desempenho</summary><div></div><pre style="white-space:pre-wrap"></pre>';
  const output = panel.querySelector('pre');
  const capture = ()=>{
    const frames = window.FerroFrameProfile.snapshot();
    const column = key=>frames.map(frame=>frame[key]).filter(Number.isFinite).sort((a,b)=>a-b);
    const mean = values=>values.length ? values.reduce((a,b)=>a+b,0)/values.length : null;
    const intervals = column('frameIntervalMs').filter(value=>value>0);
    const percentile = p=>intervals[Math.max(0,Math.ceil(p*intervals.length)-1)] ?? null;
    const averageMs = mean(intervals);
    const means = Object.fromEntries(['workMs','simulationAndCameraMs','animationsMs','embersMs','comboMs','renderMs','pathMs','pathCalls','targetMs','targetCalls','arenaRedraws','activeUnits','floatingTexts','castEffects','arenaNodes']
      .map(key=>[key,mean(column(key))]));
    return {build:EXPERIMENTAL_BUILD, browser:navigator.userAgent, samples:frames.length,
      fps:averageMs ? 1000/averageMs : null, averageMs, medianMs:percentile(.5), p95Ms:percentile(.95), p99Ms:percentile(.99), means, frames};
  };
  const show = ()=>{
    const {frames,...summary} = capture();
    output.textContent = JSON.stringify(summary,(_,value)=>typeof value==='number'?Number(value.toFixed(2)):value,2);
  };
  for(const [label,action] of [
    ['Iniciar',()=>{ frameCaptureActive=true; output.textContent='Capturando…'; }],
    ['Reiniciar',()=>{ window.FerroFrameProfile.reset(); frameCaptureActive=true; output.textContent='Capturando…'; }],
    ['Encerrar',()=>{ frameCaptureActive=false; show(); }],
    ['Exportar JSON',()=>downloadMatchReport(capture(),'ferro-frame-profile.json')]
  ]){
    const button = document.createElement('button');
    button.type='button';
    button.textContent=label;
    button.onclick=action;
    panel.querySelector('div').append(button);
  }
  document.body.append(panel);
}
function loop(ts){
  if(lastTs===null) lastTs = ts;
  const rawDt = ts - lastTs;
  lastTs = ts;
  frameCount++; fpsTimer += rawDt;
  if(fpsTimer >= 1000){ document.getElementById('fps').textContent = 'FPS: '+frameCount; frameCount=0; fpsTimer=0; }
  const frameStart = frameCaptureActive ? performance.now() : 0;
  if(frameCaptureActive) framePathMs = framePathCalls = frameTargetMs = frameTargetCalls = 0;
  const shouldRenderArena = !skipHiddenArena || battleActive || document.getElementById('screen-battle').classList.contains('active');
  updateDramaticCheck();
  updateCamera(rawDt);
  const dt = dramaticActive ? rawDt*0.4 : rawDt; // câmera lenta discreta no momento dramático
  if(battleActive){
    advanceBattleTick(dt);
    if(battleActive && fractureState==='idle' && ts>=fractureNextAt) triggerFracture(ts);
    else if(battleActive && fractureState==='active' && ts>=fractureEndAt) healFracture(ts);
  }
  if(!frameCaptureActive){
    updateAnimations(dt);
    updateEmberEvents();
    updateComboState();
    if(shouldRenderArena){
      renderFrame();
      window.Arena3D?.frame(units);
    }
  } else {
    const animationStart = performance.now();
    updateAnimations(dt);
    const emberStart = performance.now();
    updateEmberEvents();
    const comboStart = performance.now();
    updateComboState();
    const renderStart = performance.now();
    if(shouldRenderArena){
      renderFrame();
      window.Arena3D?.frame(units);
    }
    const end = performance.now();
    frameProfile[frameSampleIndex++ % 600] = {
      wave, phase:battleActive?'battle':document.querySelector('.screen.active')?.id,
      speed:window.FerroBattleTime?.getSpeed(),
      frameIntervalMs:rawDt, workMs:end-frameStart,
      simulationAndCameraMs:animationStart-frameStart,
      animationsMs:emberStart-animationStart, embersMs:comboStart-emberStart,
      comboMs:renderStart-comboStart, renderMs:end-renderStart,
      pathMs:framePathMs,pathCalls:framePathCalls,targetMs:frameTargetMs,targetCalls:frameTargetCalls,
      arenaRedraws:Number(shouldRenderArena),
      activeUnits:units.reduce((count, unit)=>count+Number(unit.alive),0),
      floatingTexts:floatingTexts.length, castEffects:castEffects.length,
      arenaNodes:svg.childElementCount
    };
  }
  requestAnimationFrame(loop);
}

refreshContinueCard();

// Explicitly launched by QA. Never starts a fixture on refresh.
if(transitionQa){
  const transitionButton = document.createElement('button');
  transitionButton.className = 'ghost-btn';
  transitionButton.textContent = 'QA · Testar ondas 5 → 6 → 7';
  transitionButton.addEventListener('click', ()=>{
    if(inMatch || battleActive || waveAssemblyPending) return;
    if(loadGameSnapshot()){
      showAppToast('Já existe uma preparação de QA. Use Continuar partida.');
      return;
    }
    const progress = {
      frosk:{level:5,stars:2,copies:0,xp:0,itemIds:[],stance:'aggressive'},
      ferrha:{level:5,stars:2,copies:0,xp:0,itemIds:[]},
      voss:{level:5,stars:2,copies:0,xp:0,itemIds:[]}
    };
    const snapshot = {
      wave:5,lastWonWave:4,teamP1:Object.keys(progress),owned:progress,
      coins:74,itemInventory:{},currentStarterChamp:'frosk',currentEnemyCount:2
    };
    try{ localStorage.setItem(PREP_SAVE_KEY,JSON.stringify(snapshot)); }
    catch(error){
      console.error('Falha ao gravar preparação de QA',error);
      showAppToast('Não foi possível gravar a preparação de QA.');
      return;
    }
    refreshContinueCard();
    resumeSavedGame();
  });
  document.getElementById('mode-continue').after(transitionButton);
}
