const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawn } = require("node:child_process");
const corner = process.argv.includes("--corner");
const luggage = process.argv.includes("--luggage");
const green = process.argv.includes("--on-green");
const junction = process.argv.includes("--junction");
const threads = process.argv.includes("--threads");
const neighbors = process.argv.includes("--neighbors");
const partnerDrive = process.argv.includes("--partner-drive");
const pavement = process.argv.includes("--pavement");
const starlite = process.argv.includes("--starlite");
const engineSeven = process.argv.includes("--engine-seven");
const pickupShot=process.argv.includes("--pickup-shot");
const twoInks=process.argv.includes("--two-inks");
const blueBottles=process.argv.includes("--blue-bottles");
const pierCheck=process.argv.includes("--pier-check");
const play = require(pickupShot ? "./pickup-shot.cjs" : junction ? "./junction.cjs" : engineSeven ? "./engine-seven.cjs" : starlite ? "./starlite.cjs" : pavement ? "./pavement.cjs" : partnerDrive ? "./partner-drive.cjs" : neighbors ? "./neighbors.cjs" : threads ? "./threads.cjs" : green ? "./on-green.cjs" : luggage ? "./luggage.cjs" : corner ? "./corner.cjs" : "./curb-wire-public.cjs");

const mode = process.argv[2];
const beatWake=process.argv.includes("--beat-wake"),twoAprons=process.argv.includes("--two-aprons");
const halfMoon=process.argv.includes("--half-moon");
const publicSite = "https://caleb-guyer.github.io/sundown-bay/";
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function liveRelease(html,timeout) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    try {
      const response = await fetch(publicSite + "?playtest=" + Date.now(), {
        cache: "no-store", signal: AbortSignal.timeout(10000)
      });
      if (response.ok && (await response.text())===html) return true;
    } catch { /* A failed deployment must not prevent collecting gameplay evidence. */ }
    await delay(4000);
  }
  return false;
}
async function serveCheckout(html, root) {
  const files = new Map([["","index.html"],["index.html","index.html"],["sundown.js","sundown.js"],
    ["style.css","style.css"],["wordmark.svg","wordmark.svg"],["maple-leaf-1906.ogg","maple-leaf-1906.ogg"]]);
  const sources=JSON.parse(html.match(/<script type="application\/json" id="game-sources">([\s\S]*?)<\/script>/)[1]);
  for(const name of sources){assert(/^[\w-]+\.js$/.test(name));files.set(name,name);}
  for(const name of ["funkorama.mp3","funky-chunk.mp3","pelican-1b.wav","vendor/peer.min.js"])files.set(name,name);
  const types = {".html":"text/html",".js":"application/javascript",".css":"text/css",".svg":"image/svg+xml",".ogg":"audio/ogg",".mp3":"audio/mpeg",".wav":"audio/wav"};
  const server = require("node:http").createServer((req,res) => {
    const name = files.get(req.url.split("?")[0].slice(1));
    if (!name) { res.writeHead(404).end(); return; }
    const file=path.join(root,name),type=types[path.extname(name)],size=fs.statSync(file).size;
    res.setHeader("Content-Type",type.startsWith("audio/")?type:type+"; charset=utf-8");
    res.setHeader("Accept-Ranges","bytes");
    let start=0,end=size-1;
    if(req.headers.range){
      const parts=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
      if(!parts||(!parts[1]&&!parts[2])){res.writeHead(416,{"Content-Range":"bytes */"+size}).end();return;}
      if(parts[1]){start=Number(parts[1]);if(parts[2])end=Math.min(end,Number(parts[2]));}
      else start=Math.max(0,size-Number(parts[2]));
      if(start>end){res.writeHead(416,{"Content-Range":"bytes */"+size}).end();return;}
      res.statusCode=206;res.setHeader("Content-Range","bytes "+start+"-"+end+"/"+size);
    }
    res.setHeader("Content-Length",end-start+1);
    if(req.method==="HEAD"){res.end();return;}
    fs.createReadStream(file,{start,end}).pipe(res);
  });
  await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
  server.unref();
  return server;
}

async function run() {
  assert.equal(process.platform, "linux", "Browser playtests run on GitHub's Linux machines");
  assert.equal(process.env.GITHUB_ACTIONS, "true", "Use a hosted runner for browser tests");
  if(mode==="--wait-for-pages"){
    const root=path.resolve(__dirname,"../..");
    const html=fs.readFileSync(path.join(root,"index.html"),"utf8");
    assert(await liveRelease(html,600000),"Pages did not serve this release within ten minutes");
    const asset=html.match(/<script src="(sundown\.js\?v=[a-f0-9]+)"/)[1];
    const response=await fetch(publicSite+asset,{signal:AbortSignal.timeout(20000)});
    assert(response.ok&&fs.readFileSync(path.join(root,"sundown.js")).equals(Buffer.from(await response.arrayBuffer())),"Published game differs from checkout");
    console.log("Pages is serving "+asset);return;
  }
  assert(["overhead", "street"].includes(mode));
  const compare=process.argv.includes("--compare-drive");
  const canvasStreet=process.argv.includes("--canvas-street");
  const streetFit=process.argv.includes("--street-fit");
  const streetCadence=process.argv.includes("--street-cadence");
  const chromebook=process.argv.includes("--chromebook");
  const root=path.resolve(__dirname,"../..",(pierCheck||compare)&&process.argv.includes("--baseline")?"baseline-release":".");
  const html = fs.readFileSync(path.join(root,"index.html"), "utf8");
  const asset = html.match(/<script src="(sundown\.js\?v=[a-f0-9]+)"/)[1];
  const publicOpening=process.argv.includes("--pages-opening");
  const published=process.env.GITHUB_REF==="refs/heads/main"&&(publicOpening||process.env.SUNDOWN_PIN_PLAYTEST!=="1");
  const server = published&&!pierCheck&&!compare&&await liveRelease(html,45000) ? null : await serveCheckout(html,root);
  const site = server ? "http://127.0.0.1:" + server.address().port + "/" : publicSite;
  console.log("Playtesting " + (server ? "runner checkout" : "GitHub Pages") + " · " + asset);
  const profile = fs.mkdtempSync(path.join(process.env.RUNNER_TEMP, "bay-wire-"));
  const chrome = spawn("google-chrome", [
    "--headless", "--mute-audio", pierCheck||chromebook||streetFit||streetCadence?"--window-size=1366,768":"--window-size=1024,640", "--no-first-run",
    ...(streetFit||streetCadence?["--disable-gpu-compositing","--disable-gpu-rasterization"]:[]),
    ...(process.argv.includes("--friend-drive")||process.argv.includes("--friend-rooms")?["--disable-background-timer-throttling","--disable-renderer-backgrounding","--disable-backgrounding-occluded-windows"]:[]),
    "--disable-sync", "--disable-extensions", "--disable-background-networking",
    "--remote-debugging-pipe", "--user-data-dir=" + profile,
    ...(mode === "street"&&!canvasStreet ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : ["--disable-webgl"]),
    "about:blank"
  ], { stdio: ["ignore", "ignore", "inherit", "pipe", "pipe"] });
  const pending = new Map(), errors = [];
  let seq = 0, session = "", buffer = "";
  function disconnect(reason) {
    for (const finish of [...pending.values()]) finish({ error: { message: reason } });
  }
  for (const pipe of [chrome.stdio[3], chrome.stdio[4]]) {
    pipe.on("error", e => disconnect("Chrome pipe closed: " + e.message));
  }
  chrome.once("exit", (code, signal) => disconnect("Chrome exited (" + (signal || code) + ")"));
  chrome.stdio[4].setEncoding("utf8");
  chrome.stdio[4].on("data", chunk => {
    buffer += chunk;
    let cut;
    while ((cut = buffer.indexOf("\0")) >= 0) {
      const message = JSON.parse(buffer.slice(0, cut));
      buffer = buffer.slice(cut + 1);
      if (message.method === "Runtime.exceptionThrown") {
        const error = message.params.exceptionDetails;
        errors.push(error.exception?.description || error.text);
      }
      pending.get(message.id)?.(message);
    }
  });
  function send(method, params = {}, sessionId = session, timeout = 18000) {
    const id = ++seq;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { pending.delete(id); reject(Error("Timeout in " + method)); }, timeout);
      pending.set(id, reply => {
        clearTimeout(timer); pending.delete(id);
        if (reply.error) reject(Error(reply.error.message)); else resolve(reply.result);
      });
      chrome.stdio[3].write(JSON.stringify({ id, method, params, ...(sessionId && { sessionId }) }) + "\0");
    });
  }
  async function js(expression) {
    const result = await send("Runtime.evaluate", { expression, returnByValue: true });
    if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  }
  async function waitFor(expression, timeout = 15000) {
    const end = Date.now() + timeout;
    const condition = "Boolean(" + expression + ")";
    while (Date.now() < end) { if (await js(condition)) return; await delay(65); }
    throw Error("Timed out waiting for " + expression + "\n" + errors.join("\n"));
  }
  function key(type, code, modifiers=0) {
    const value = code.startsWith("Key") ? code.slice(3).toLowerCase() : code;
    return send("Input.dispatchKeyEvent", { type, code, key: value, modifiers, windowsVirtualKeyCode: code === "Escape" ? 27 : code.charCodeAt(3) });
  }
  async function tap(code) { await key("keyDown", code); await key("keyUp", code); }
  try {
    // Chrome starts with a clean blank tab. A cold hosted worker can take a while
    // to initialize its software GPU before the first DevTools reply.
    const { targetInfos } = await send("Target.getTargets", {}, "", 75000);
    const page = targetInfos.find(t => t.type === "page" && t.url === "about:blank")
      || await send("Target.createTarget", { url: "about:blank" }, "", 75000);
    session = (await send("Target.attachToTarget", { targetId: page.targetId, flatten: true }, "", 75000)).sessionId;
    await send("Page.enable"); await send("Runtime.enable");
    const privateDriver=process.argv.includes("--private-driver");
    if(privateDriver||process.argv.includes("--webgl-geometry")){
      assert(mode==="street"&&["--public-record","--clean-through","--foot-pursuit"].some(flag=>process.argv.includes(flag)));
      // Keep native submissions available for pixel comparisons. The separate
      // privacy run withholds the name and exercises the player's adaptive path.
      await send("Page.addScriptToEvaluateOnNewDocument",{source:privateDriver?`{
        const gl=WebGLRenderingContext.prototype,extension=gl.getExtension;
        gl.getExtension=function(name){return name==="WEBGL_debug_renderer_info"?null:extension.call(this,name);};
      }`:`{
        const gl=WebGLRenderingContext.prototype,param=gl.getParameter;
        gl.getParameter=function(key){return key===0x9246?"Geometry test adapter":param.call(this,key);};
      }`});
      if(privateDriver&&!process.argv.includes("--two-core")){
        await send("Emulation.setHardwareConcurrencyOverride",{hardwareConcurrency:8});
        await send("Page.addScriptToEvaluateOnNewDocument",{source:"Object.defineProperty(navigator,'deviceMemory',{get:()=>8})"});
      }
    }
    if(pierCheck||canvasStreet||chromebook||streetFit||streetCadence||privateDriver&&process.argv.includes("--two-core")||process.env.BAY_SMALL_STREET==="1"){
      await send("Emulation.setHardwareConcurrencyOverride",{hardwareConcurrency:2});
      await send("Page.addScriptToEvaluateOnNewDocument",{source:"Object.defineProperty(navigator,'deviceMemory',{get:()=>4})"});
    }
    await send("Page.addScriptToEvaluateOnNewDocument", { source: `
      window.audioStarts = window.cursorRequests = 0;
      localStorage.setItem("sundownBay.audio", "off");
      if(${mode==="overhead"}&&!localStorage.getItem("sundownBay.camera"))localStorage.setItem("sundownBay.camera",JSON.stringify({overhead:true}));
      if(${!twoInks&&!pierCheck&&!canvasStreet&&!process.argv.includes("--public-record")}&&!localStorage.getItem("sundownBay.publicRecord.v1"))localStorage.setItem("sundownBay.publicRecord.v1",JSON.stringify({intro:true,stage:"meet",morning:${halfMoon||pickupShot?JSON.stringify({luis:mode==="street"?"aboard":"ashore",second:21604}):"null"}}));
      if(${beatWake}&&!localStorage.getItem("sundownBay.wakeClock.v1"))localStorage.setItem("sundownBay.publicRecord.v1",JSON.stringify({intro:true,stage:"filed",pass:true,trips:1,berth:0}));
      for (const name of ["requestPointerLock", "webkitRequestPointerLock", "mozRequestPointerLock"]) {
        const native=Element.prototype[name];
        Object.defineProperty(Element.prototype, name, {value(...args) { ++window.cursorRequests;
          if(${process.argv.includes("--mouse-look")}&&native)return native.apply(this,args);
          throw Error("Unexpected cursor capture"); }});
      }
      for (const name of ["AudioContext", "webkitAudioContext"]) if (window[name]) {
        window[name] = class { constructor() { ++window.audioStarts; throw Error("Audio started"); } };
      }
    ` });
    if(process.argv.includes("--passing"))await send("Page.addScriptToEvaluateOnNewDocument",{source:`
      if(!localStorage.getItem("sundownBay.secondUnit.v1"))localStorage.setItem("sundownBay.secondUnit.v1",
        JSON.stringify({solo:true,guest:{x:152.31,z:-107.27,yaw:-1.4}}));
    `});
    if(streetFit)await send("Page.addScriptToEvaluateOnNewDocument",{source:`
      sessionStorage.setItem("sundownBay.streetPresentation.v1",JSON.stringify([innerWidth,innerHeight,devicePixelRatio,.61,Date.now()]));
      localStorage.setItem("sundownBay.secondUnit.v1",JSON.stringify({solo:true,guest:{x:-94.6,z:57.8,yaw:Math.PI}}));
    `});
    if(streetCadence)await send("Page.addScriptToEvaluateOnNewDocument",{source:"("+require("./street-cadence.cjs").install+")()"});
    if(compare&&!process.argv.includes("--control")){
      await send("Page.addScriptToEvaluateOnNewDocument",{source:`{
        for(const proto of [HTMLCanvasElement.prototype,OffscreenCanvas.prototype]){
          const get=proto.getContext;
          proto.getContext=function(k,o,...rest){return get.call(this,k,k==="2d"?{...o,willReadFrequently:true}:o,...rest)};
        }
        addEventListener("DOMContentLoaded",()=>{
          const el=document.createElement("style");el.textContent="#vignette,#sky{display:none!important} #game .vehicle,#game .location{filter:none!important} #overhead{will-change:transform;contain:paint}";document.head.append(el);
        })
      }`});
    }
    await send("Page.navigate", { url: site + "?playtest=" + Date.now() });
    await waitFor("document.readyState==='complete' && typeof BayCurbWire==='object'");
    if(publicOpening){
      assert(!server,"The opening must load from the public Pages URL");
      assert.equal(await js("location.origin"),new URL(publicSite).origin);
      assert(await js("Array.from(document.scripts).some(s=>s.src.endsWith("+JSON.stringify(asset)+"))"));
      await js("document.querySelector('#play').click()");await waitFor("document.querySelector('#intro').hidden");
      assert.equal(await js("audioStarts+cursorRequests"),0);assert.deepEqual(errors,[]);
      console.log("PASS public release started from Play without audio or cursor capture",asset);return;
    }
    assert(await js(`(()=>{const rect=document.querySelector('#intro').getBoundingClientRect();
      return rect.x===0&&rect.y===0&&rect.width===innerWidth&&rect.height===innerHeight&&
        getComputedStyle(document.querySelector('#sky')).position==='absolute';})()`),"Title and sky fill the viewport");
    assert.deepEqual(await js("performance.getEntriesByType('resource').map(e=>e.name).filter(n=>new URL(n).pathname.endsWith('.js'))"), [site + asset]);
    if(pierCheck){
      await require("../benchmarks/pier-frames.cjs")({js,send,waitFor,key,tap,mode,asset});
      assert.equal(await js("audioStarts+cursorRequests"),0);assert.deepEqual(errors,[]);return;
    }
    if (mode === "overhead"&&!chromebook) await send("Emulation.setCPUThrottlingRate", { rate: 4 });
    assert.equal(await js("document.querySelectorAll('#intro button').length"), 1);
    if(canvasStreet){
      assert.equal(mode,"street");
      await require("./canvas-street.cjs")({js,send,tap,waitFor,mode});
      assert.deepEqual(errors,[]);assert.equal(await js("audioStarts+cursorRequests"),0);return;
    }
    if(streetFit){
      assert.equal(mode,"street");
      await require("./street-fit.cjs")({js,send,tap,waitFor});
      assert.deepEqual(errors,[]);assert.equal(await js("audioStarts+cursorRequests"),0);return;
    }
    if(streetCadence){
      assert.equal(mode,"street");
      await require("./street-cadence.cjs")({js,send,key,tap,waitFor});
      assert.deepEqual(errors,[]);assert.equal(await js("audioStarts+cursorRequests"),0);return;
    }
    if(process.argv.includes("--soundcheck")){
      try{await require("./soundcheck.cjs")({js,send,key,tap,waitFor,mode});}
      catch(error){
        console.error("Last soundcheck state",await js(`(()=>{
          const truck=window.soundQA?.truck;
          return {objective:document.querySelector("#objective")?.innerText,context:document.querySelector("#context")?.innerText,
            panel:document.querySelector("#panel")?.dataset.screen,truck:truck&&[truck.x,truck.z,truck.speed,truck.integrity],
            media:window.soundMediaStarts,audio:window.audioStarts,pointer:window.cursorRequests};
        })()`).catch(()=>null));
        throw error;
      }
      assert.deepEqual(errors,[]);return;
    }
    if(twoInks||blueBottles){
      const snap=async label=>{
        if(!process.argv.includes("--frames"))return;
        const {data}=await send("Page.captureScreenshot",{format:"jpeg",quality:90}),dir=path.join(__dirname,"curb-wire-proof");
        fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,mode+"-"+label+".jpg"),Buffer.from(data,"base64"));
      };
      await require(blueBottles?"./blue-bottles.cjs":"./two-inks.cjs")({js,send,key,tap,waitFor,snap,mode});
      assert.deepEqual(errors,[]);assert.equal(await js("audioStarts+cursorRequests"),0);return;
    }
    await js("document.querySelector('#play').click()");
    await waitFor("!document.querySelector('#hud').hidden");
    assert.equal(await js("document.querySelector('#world').hidden"), mode === "overhead");
    if(chromebook){
      await require("../benchmarks/chromebook.cjs")({js,send,tap,waitFor,mode,asset});
      assert.equal(await js("audioStarts+cursorRequests"),0);assert.deepEqual(errors,[]);return;
    }
    if(compare){
      const drive=await require("../benchmarks/drive.cjs")({js,send,tap,waitFor,mode});
      assert.equal(await js("audioStarts+cursorRequests"),0);assert.deepEqual(errors,[]);
      assert(!await js("!!document.pointerLockElement"));
      console.log("Paired release drive",asset,JSON.stringify(drive));
      fs.appendFileSync(path.join(process.env.RUNNER_TEMP,"bay-drives.jsonl"),JSON.stringify({asset,...drive})+"\n");
      return;
    }
    assert(await js(`(()=>{const surface=document.querySelector('${mode==="street"?"#world":"#overhead"}');
      const rect=surface.getBoundingClientRect();return rect.x===0&&rect.y===0&&rect.width===innerWidth&&rect.height===innerHeight;})()`),"Play surface fills the viewport");
    const jumps = process.argv.includes("--picture-jumps");
    if(process.argv.includes("--passing")){
      // A returning player is parked beside Nita. Use the visible prompt and the real starter meter.
      const label="document.querySelector('#context').innerText";
      const book="JSON.parse(localStorage.getItem('sundownBay.v1'))?.passing?.nita?.help";
      await waitFor(label+".includes('Help Nita')");
      await tap("KeyF");await waitFor("document.querySelector('#starterDial')");
      const {data}=await send("Page.captureScreenshot",{format:"jpeg",quality:90});
      const dir=path.join(__dirname,"curb-wire-proof");fs.mkdirSync(dir,{recursive:true});
      fs.writeFileSync(path.join(dir,mode+"-nita.jpg"),Buffer.from(data,"base64"));
      for(let n=0;n<4;n++){
        await waitFor(label+".includes('Now!')");
        await tap("KeyF");
        if(await js(book+"===1"))break;
        await waitFor("!"+label+".includes('Now!')");
      }
      await waitFor(book+"===1");
      assert.equal(await js("audioStarts+cursorRequests"),0);
      await send("Page.reload");await waitFor("document.readyState==='complete'&&typeof BayPassing==='object'");
      await js("document.querySelector('#play').click()");
      await waitFor(label+".includes('Help Nita')");
      await tap("KeyF");await waitFor("document.querySelector('#speech').textContent.includes('good-luck charm')");
      assert.equal(await js(book),1);assert.equal(await js("audioStarts+cursorRequests"),0);assert.deepEqual(errors,[]);
      console.log("PASS",mode,"Nita roadside repair and recognition after reload. Audio starts 0, cursor locks 0.");return;
    }
    if(process.argv.includes("--shore-drive")){
      await require("./shore-drive.cjs")({js,key,tap,waitFor,mode});assert.deepEqual(errors,[]);return;
    }
    if(["--civic-care","--annex-launch","--homes","--home-stereo","--turnstile","--freight-counter","--dead-air","--revue","--last-dance-solo"].some(flag=>process.argv.includes(flag))){
      const stereo=process.argv.includes("--home-stereo");
      await require("./civic-care.cjs")({js,send,tap,key,waitFor,mode,annex:process.argv.includes("--annex-launch"),housing:stereo||process.argv.includes("--homes"),stereo,shop:process.argv.includes("--turnstile"),freightCounter:process.argv.includes("--freight-counter"),deadAir:process.argv.includes("--dead-air")});
      assert.equal(await js("audioStarts+cursorRequests+careMediaStarts"),0);assert.deepEqual(errors,[]);return;
    }
    if(process.argv.includes("--motor-book")){
      await require("./motor-book.cjs")({js,send,tap,waitFor,mode});
      assert.equal(await js("audioStarts+cursorRequests"),0);assert.deepEqual(errors,[]);return;
    }
    if(process.argv.includes("--county-lockdown")){
      await require("./county-lockdown.cjs")({js,send,waitFor,key,tap,mode});assert.deepEqual(errors,[]);return;
    }
    if(process.argv.includes("--friend-drive")){
      await require("./friend-drive.cjs")({js,send,tap,site});
      assert.equal(await js("audioStarts+cursorRequests"),0);assert.deepEqual(errors,[]);return;
    }
    if(process.argv.includes("--friend-rooms")){
      await require("./friend-rooms.cjs")({js,send,tap,site});assert.deepEqual(errors,[]);return;
    }
    if(process.argv.includes("--cross-rooms")){
      await require("./friend-rooms.cjs").cross({js,send,tap});assert.deepEqual(errors,[]);return;
    }
    if(process.argv.includes("--canal-airport")){
      await require("./airport.cjs")({js,send,waitFor,tap,errors,mode});return;
    }
    const returnCheck=["club-chart","airport-car","north-county"].find(name=>process.argv.includes("--"+name));
    if(returnCheck){
      await require("./"+returnCheck+".cjs")({js,send,waitFor,key,tap,mode,errors});
      assert.equal(await js("audioStarts+cursorRequests"),0);assert.deepEqual(errors,[]);return;
    }
    if(process.argv.includes("--flight-club")){
      await require("./flight-club.cjs")({js,send,waitFor,key,tap,errors,mode});return;
    }
    if(process.argv.includes("--palm-passenger")){
      await require("./palm-passenger.cjs")({js,send,waitFor,tap,mode});
      assert.equal(await js("audioStarts+cursorRequests"),0);assert.deepEqual(errors,[]);return;
    }
    if(process.argv.includes("--windshield")||process.argv.includes("--route-six-windshield")||process.argv.includes("--armed-response")){
      const test=require("./windshield.cjs");
      const scenario=process.argv.includes("--armed-response")?test.response:process.argv.includes("--route-six-windshield")?test.bus:test;
      await scenario({js,send,waitFor,tap,errors,mode});return;
    }
    const coachCheck=["coach-detour","coach-relief","coach-patient"].find(name=>process.argv.includes("--"+name));
    if(coachCheck){
      await require("./"+coachCheck+".cjs")({js,send,waitFor,key,tap,mode,errors});
      assert.equal(await js("audioStarts+cursorRequests"),0);assert.deepEqual(errors,[]);return;
    }
    if(process.argv.includes("--hot-heels")){
      await require("./hot-heels.cjs")({js,send,waitFor,tap,errors,mode});return;
    }
    if(process.argv.includes("--civic-life")){await require("./civic-life.cjs")({js,send,waitFor,tap,mode,errors});return;}
    if(halfMoon){
      await require("./half-moon.cjs")({js,send,waitFor,tap,key,mode});
      assert.equal(await js("audioStarts+cursorRequests"),0);assert.deepEqual(errors,[]);
      if(published)assert(await liveRelease(html,180000),"Half Moon build did not reach Pages");
      console.log("PASS Half Moon",mode,"dive, drawer handoff and pocket transfer after reload. No audio starts or pointer capture.");
      return;
    }
    const cup = process.argv.includes("--coast-cup");
    const houseLights = process.argv.includes("--house-lights");
    const bumpers = process.argv.includes("--bumpers");
    const angling = process.argv.includes("--red-cork");
    const freight = process.argv.includes("--port-spur");
    const caps = process.argv.includes("--summer-caps");
    const lanes = process.argv.includes("--boulevard");
    const wheel=process.argv.includes("--one-wheel"),mouseLook=process.argv.includes("--mouse-look");
    const windows = process.argv.includes("--open-windows");
    const needle = process.argv.includes("--needle-drop");
    const rank = process.argv.includes("--ring-twice");
    const lights = process.argv.includes("--road-lights");
    const sand = process.argv.includes("--soft-sand");
    const campaign = process.argv.includes("--public-record");
    const beat = process.argv.includes("--ocean-beat");
    const carbon = process.argv.includes("--carbon-copies");
    const featurePrint=process.argv.includes("--feature-print");
    const footPursuit=process.argv.includes("--foot-pursuit");
    const cleanThrough=process.argv.includes("--clean-through");
    const walkHome=process.argv.includes("--walk-home"),pressRun=process.argv.includes("--press-run");
    const airReplay=process.argv.includes("--last-seen");
    const action=process.argv.includes("--street-action"),admission=process.argv.includes("--admission");
    if (!pickupShot && !twoAprons && !beatWake && !pressRun && !mouseLook && !wheel && !cleanThrough && !walkHome && !airReplay && !featurePrint && !footPursuit && !admission && !action && !campaign && !sand && !lights && !rank && !needle && !windows && !junction && !lanes && !caps && !freight && !angling && !bumpers && !houseLights && !cup && !beat && !carbon && !jumps && !corner && !luggage && !green && !threads && !neighbors && !partnerDrive && !pavement && !starlite && !engineSeven) await tap("KeyM");
    const activity = needle ? require("./needle-drop.cjs") : windows ? require("./open-windows.cjs") : lanes ? require("./boulevard.cjs") : caps ? require("./summer-caps.cjs") : freight ? require("./port-spur.cjs") : angling ? require("./red-cork.cjs") : bumpers ? require("./bumpers.cjs") : houseLights ? require("./house-lights.cjs") : cup ? require("./coast-cup.cjs") : beat ? require("./ocean-beat.cjs") : carbon ? require("./carbon-copies.cjs") : jumps ? require("./picture-jumps.cjs") : play;
    await (twoAprons ? require("./two-aprons.cjs") : beatWake ? require("./beat-wake.cjs") : pressRun ? require("./press-run.cjs") : mouseLook ? require("./mouse-look.cjs") : wheel ? require("./one-wheel.cjs") : cleanThrough ? require("./clean-through.cjs") : walkHome ? require("./walk-home.cjs") : airReplay ? require("./last-seen.cjs") : featurePrint ? require("./feature-print.cjs") : footPursuit ? require("./foot-pursuit.cjs") : admission ? require("./street-admission.cjs") : action ? require("./street-action.cjs") : campaign ? require("./public-record.cjs") : sand ? require("./soft-sand.cjs") : lights ? require("./road-lights.cjs") : rank ? require("./ring-twice.cjs") : activity)({ js, send, waitFor, key, tap, errors, mode, local: false });
    assert.equal(await js("!!document.pointerLockElement"), false);
    assert.equal(await js("audioStarts"), 0);
    assert.equal(await js("cursorRequests"), mouseLook?2:0);
    if(server)console.log("Verified runner checkout " + asset);
    if(server&&published){
      // The short mouse test can finish while Pages is still deploying this commit.
      assert(await liveRelease(html,180000),"Pages has not published the tested release");
      const response=await fetch(publicSite+asset,{signal:AbortSignal.timeout(20000)});
      assert(response.ok);
      assert(fs.readFileSync(path.join(__dirname,"../../sundown.js")).equals(Buffer.from(await response.arrayBuffer())));
    }
    if(published)console.log("Verified public bundle " + asset);
  } finally {
    server?.close();
    if (chrome.exitCode === null) chrome.kill();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
