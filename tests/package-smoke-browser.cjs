/* Smoke test of built packages on ONE origin: official entry, migration of legacy copies,
   intro → PRESS START → menu, safe rollback and return. External hosts are recorded and
   aborted; nothing is published. Three.js CDN imports are served from a local three@0.180.0.
   Usage: FERRO_TEST_TOOLS=… FERRO_BROWSER=… node tests/package-smoke-browser.cjs OFFICIAL_DIR ROLLBACK_SAFE_DIR */
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const tools=process.env.FERRO_TEST_TOOLS;const {chromium}=require(path.join(tools,'playwright'));
const [officialDir,rollbackDir]=process.argv.slice(2).map(p=>path.resolve(p));
const mime={'.js':'text/javascript','.html':'text/html','.css':'text/css','.glb':'model/gltf-binary','.png':'image/png','.json':'application/json','.m4a':'audio/mp4'};
let served=officialDir;
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://local');
  if(url.pathname==='/__blank'){res.setHeader('Content-Type','text/html');return res.end('<!doctype html><title>blank</title>');}
  const vendor=url.pathname.startsWith('/__three/');
  const base=vendor?path.join(tools,'three'):served;
  const rel=vendor?url.pathname.slice(9):url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1));
  const file=path.resolve(base,rel);
  if(!file.startsWith(base+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}
  res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
  if(vendor&&file.endsWith('.js'))return res.end(fs.readFileSync(file,'utf8').replace(/from 'three'/g,"from '/__three/build/three.module.js'"));
  fs.createReadStream(file).pipe(res);
});
const legacy={wave:7,teamP1:['frosk'],owned:{frosk:{level:4,stars:2,xp:6.3,copies:1,itemIds:['manopla',null]}},
  coins:164,itemInventory:{placa:1},teamP1Positions:{frosk:{q:-2,r:1}},RADIUS:4};
const seed={ferroLancaSave_v1:JSON.stringify(legacy),ferroLancaPlayerName:'Comandante',ferroLancaAchievements_v1:'["wave5"]'};
const storage=page=>page.evaluate(()=>Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])));

(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const port=server.address().port;
  const browser=await chromium.launch({executablePath:process.env.FERRO_BROWSER,headless:true,args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
  const context=await browser.newContext({viewport:{width:1366,height:900}});
  const external=[],errors=[];
  await context.route('**/*',route=>{
    const req=route.request(),u=new URL(req.url());
    if(u.hostname==='esm.sh'||u.hostname==='cdn.jsdelivr.net'){
      const i=u.pathname.indexOf('/examples/');const dest=i>=0?'/__three'+u.pathname.slice(i):'/__three/build/three.module.js';
      return route.fulfill({contentType:'text/javascript',body:`export * from 'http://127.0.0.1:${port}${dest}';`});
    }
    if(u.hostname!=='127.0.0.1'){external.push(`${req.method()} ${u.hostname}${u.pathname}`);return route.abort();}
    return route.continue();
  });
  const page=await context.newPage();
  const local=[];
  page.on('request',r=>{const u=new URL(r.url());if(u.hostname==='127.0.0.1')local.push(u.pathname);});
  page.on('pageerror',e=>errors.push(e.message));
  const phase=async(dir,label)=>{
    served=dir;external.length=0;errors.length=0;local.length=0;
    await page.goto(`http://127.0.0.1:${port}/`,{waitUntil:'load'});await page.waitForTimeout(2500);
    return {label,external:[...new Set(external)],errors:[...errors],local:[...local]};
  };
  const report={};
  try{
    await page.goto(`http://127.0.0.1:${port}/__blank`);
    await page.evaluate(s=>{localStorage.clear();for(const [k,v] of Object.entries(s))localStorage.setItem(k,v);},seed);

    // 1. Official package, first visit: migration of copies, intro and menu.
    let p=await phase(officialDir,'official-1');
    assert.equal(await page.evaluate(()=>window.FerroDistribution),'official');
    assert.deepEqual(p.errors,[]);
    assert.ok(!p.local.some(x=>x.endsWith('/js/firebase.js')),'official must not load the legacy connector');
    const writes=p.external.filter(x=>/firestore/.test(x)&&!x.startsWith('GET '));
    assert.deepEqual(writes,[]);
    let s=await storage(page);
    for(const [k,v] of Object.entries(seed))assert.equal(s[k],v,`legacy key ${k} must stay byte-identical`);
    assert.equal(s.ferroLancaPlayerName_ADR,'Comandante');
    const intro=await page.evaluate(()=>({
      rift:!!document.getElementById('intro-rift'),credits:document.querySelectorAll('#intro-credits .intro-credit').length,
      subtitle:document.getElementById('intro-subtitle')?.textContent.trim(),
      header:document.querySelector('h1')?.textContent.replace(/\s+/g,' ').trim()
    }));
    assert.ok(intro.rift);assert.equal(intro.credits,4);assert.equal(intro.subtitle,'além da rachadura');
    await page.click('#intro-entry-btn');await page.waitForTimeout(800);
    await page.click('#intro-skip-btn');
    await page.waitForFunction(()=>!document.getElementById('intro-press-start-btn').disabled,null,{timeout:8000});
    await page.click('#intro-press-start-btn');
    await page.waitForFunction(()=>{const el=document.getElementById('intro-screen');return !el||getComputedStyle(el).display==='none';},null,{timeout:8000});
    await page.waitForTimeout(1200);
    await page.screenshot({path:path.join(process.env.SMOKE_OUT||'/tmp','smoke-official-menu.png')});
    // The snapshot migrates lazily when the menu first reads the continue point.
    await page.evaluate(()=>typeof loadGameSnapshot==='function'&&loadGameSnapshot());
    s=await storage(page);
    for(const [k,v] of Object.entries(seed))assert.equal(s[k],v);
    const prep=JSON.parse(s.ferroLancaPrep_v2_ADR);
    assert.equal(prep.lastWonWave,6);assert.equal(prep.coins,164);
    assert.equal(JSON.parse(s.ferroLancaSnapshotMigration_ADR_v1).status,'migrated');
    report.official={external:p.external,intro,continueCard:await page.evaluate(()=>document.getElementById('continue-card')?.textContent.replace(/\s+/g,' ').trim()||null)};

    // 2. Reload: no re-import, legacy untouched.
    p=await phase(officialDir,'official-2');
    assert.deepEqual(p.errors,[]);
    s=await storage(page);
    for(const [k,v] of Object.entries(seed))assert.equal(s[k],v);
    const adrAfterOfficial=Object.fromEntries(Object.entries(s).filter(([k])=>/_ADR/.test(k)));

    // 3. Safe rollback on the same origin.
    p=await phase(rollbackDir,'rollback-safe');
    assert.deepEqual(p.errors,[]);
    assert.equal(await page.evaluate(()=>window.__lb&&window.__lb.ready),false);
    assert.deepEqual(p.external.filter(x=>/firestore|firebasejs/.test(x)),[]);
    s=await storage(page);
    for(const [k,v] of Object.entries(seed))assert.equal(s[k],v);
    for(const [k,v] of Object.entries(adrAfterOfficial))assert.equal(s[k],v,`ADR key ${k} must survive rollback`);
    report.rollback={external:p.external};

    // 4. Return to the official package.
    p=await phase(officialDir,'official-3');
    assert.deepEqual(p.errors,[]);
    s=await storage(page);
    for(const [k,v] of Object.entries(adrAfterOfficial))assert.equal(s[k],v);
    assert.equal(JSON.parse(s.ferroLancaSnapshotMigration_ADR_v1).status,'migrated');
    console.log(JSON.stringify({status:'PASS',...report},null,1));
  }catch(e){console.error(e);console.log(JSON.stringify({status:'FAIL',report,errors},null,1));process.exitCode=1;}
  finally{await browser.close();server.close();}
})();
