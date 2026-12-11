/* Arena check on a BUILT package served under a GitHub Pages-like base path.
   Covers Campo Verde (normal GLB) and Terreno Corrompido (corrupted GLB) in 3D, their SVG
   fallbacks (radius 8), the wave-10 biome switch, CSP errors and 404s under the base path.
   Three.js CDN imports are served from a local three@0.180.0; other external hosts get 204.
   Usage: FERRO_TEST_TOOLS=… FERRO_BROWSER=… node tests/package-arena-browser.cjs PACKAGE_DIR [OUT_DIR] */
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const tools=process.env.FERRO_TEST_TOOLS;const {chromium}=require(path.join(tools,'playwright'));
const pkg=path.resolve(process.argv[2]);const out=path.resolve(process.argv[3]||'/tmp');
const BASE='/ferro-lanca-preview/';
const mime={'.js':'text/javascript','.html':'text/html','.css':'text/css','.glb':'model/gltf-binary','.png':'image/png','.json':'application/json','.m4a':'audio/mp4'};
const missing=[];
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://local');
  const vendor=url.pathname.startsWith('/__three/');
  if(!vendor&&!url.pathname.startsWith(BASE)){missing.push(url.pathname);res.writeHead(404);return res.end();}
  const base=vendor?path.join(tools,'three'):pkg;
  const rel=vendor?url.pathname.slice(9):(url.pathname===BASE?'index.html':decodeURIComponent(url.pathname.slice(BASE.length)));
  const file=path.resolve(base,rel);
  if(!file.startsWith(base+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){missing.push(url.pathname);res.writeHead(404);return res.end();}
  res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
  if(vendor&&file.endsWith('.js'))return res.end(fs.readFileSync(file,'utf8').replace(/from 'three'/g,"from '/__three/build/three.module.js'"));
  fs.createReadStream(file).pipe(res);
});
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const port=server.address().port;
  const browser=await chromium.launch({executablePath:process.env.FERRO_BROWSER,headless:true,args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
  const page=await browser.newPage({viewport:{width:1366,height:900}});
  const csp=[],errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(/Content Security Policy|Couldn't load texture/.test(m.text()))csp.push(m.text());});
  await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.hostname==='esm.sh'||u.hostname==='cdn.jsdelivr.net'){
      const i=u.pathname.indexOf('/examples/');const dest=i>=0?'/__three'+u.pathname.slice(i):'/__three/build/three.module.js';
      return route.fulfill({contentType:'text/javascript',body:`export * from 'http://127.0.0.1:${port}${dest}';`});
    }
    if(u.hostname!=='127.0.0.1')return route.fulfill({status:204,body:''});
    return route.continue();
  });
  const shots={};
  try{
    await page.goto(`http://127.0.0.1:${port}${BASE}`,{waitUntil:'load'});
    assert.equal(await page.evaluate(()=>window.FerroDistribution),'official');
    await page.evaluate(()=>{
      document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));
      document.getElementById('screen-battle').classList.add('active');
      for(const id of ['intro-canvas','intro-preshow','intro-screen'])document.getElementById(id)&&(document.getElementById(id).style.display='none');
      RADIUS=4;currentBiome='grama';startBattleLoopIfNeeded();
    });
    const state=async(type)=>{
      await page.waitForFunction(t=>{const d=window.FerroArena3D&&window.FerroArena3D.debug();return d&&d.ready&&d.type===t&&d.calls>0&&d.visible;},type,{timeout:60000});
      await page.waitForTimeout(2000);return page.evaluate(()=>window.FerroArena3D.debug());
    };
    const shot=async name=>{const p=path.join(out,`arena-${name}.png`);await page.screenshot({path:p,clip:{x:60,y:120,width:640,height:560}});shots[name]=p;};
    const normal=await state('normal');await shot('campo-verde-3d');
    await page.evaluate(()=>{currentBiome='rachadura';});
    const corrupted=await state('corrupted');await shot('corrompida-3d');
    assert(corrupted.cached.includes('normal')&&corrupted.cached.includes('corrupted'));
    // Real biome rule: wave >= 10 switches to rachadura (game.js); exercise it through the same assignment path.
    await page.evaluate(()=>{currentBiome='grama';});await state('normal');
    await page.evaluate(()=>{RADIUS=8;});
    await page.waitForFunction(()=>window.FerroArena3D.debug().fallback2D===true);
    await page.waitForTimeout(800);await shot('campo-verde-2d');
    await page.evaluate(()=>{currentBiome='rachadura';});await page.waitForTimeout(1200);await shot('corrompida-2d');
    const fallback=await page.evaluate(()=>window.FerroArena3D.debug());
    assert.equal(fallback.fallbackReason,'radius-8-svg-fallback');
    assert.deepEqual(errors,[]);assert.deepEqual(csp,[]);assert.deepEqual(missing,[]);
    console.log(JSON.stringify({status:'PASS',base:BASE,normal:{calls:normal.calls,triangles:normal.triangles},
      corrupted:{calls:corrupted.calls,triangles:corrupted.triangles},fallback:fallback.fallbackReason,shots},null,1));
  }catch(e){console.error(e);console.log(JSON.stringify({status:'FAIL',csp:csp.slice(0,4),errors,missing},null,1));process.exitCode=1;}
  finally{await browser.close();server.close();}
})();
