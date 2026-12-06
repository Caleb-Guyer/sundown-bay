/* Hosted diagnostic. Instrument the fixed checkout's test harness, never its shipped assets. */
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {execFileSync}=require("node:child_process"),{createHash}=require("node:crypto");
const helpers=".github/benchmarks";
function edit(file,anchor,replacement){
  const source=fs.readFileSync(file,"utf8");
  assert.equal(source.split(anchor).length,2,"Missing unique hook: "+anchor);
  fs.writeFileSync(file,source.replace(anchor,()=>replacement));
}
function install(){
  const live=".github/playtests/live.cjs",drive=helpers+"/drive.cjs",route=helpers+"/launch-walk.cjs",trace=helpers+"/ocean-trace.cjs";
  // ocean-trace --install attaches the historical collector at the original Enter/pause sequence.
  edit(live,'"--headless", "--mute-audio",','...(fs.readFileSync(".github/benchmarks/compositor","utf8").trim()==="cpu"?["--disable-gpu-compositing"]:[]), "--headless", "--mute-audio",');
  edit(live,"window.audioStarts = window.cursorRequests = 0;",`window.audioStarts = window.cursorRequests = window.swapMediaStarts = 0;
      HTMLMediaElement.prototype.play=function(){++window.swapMediaStarts;throw Error("Unexpected media playback");};
      let swapSeed=44511;Math.random=()=>((swapSeed=(Math.imul(swapSeed,1664525)+1013904223)>>>0)/4294967296);`);
  edit(drive,'const driveKeys=(${require("../playtests/coast-driver.cjs").toString()});','const driveKeys=()=>["KeyW"];');
  const original=fs.readFileSync(drive,"utf8"),start=original.indexOf('  const row="JSON.parse');
  const end=original.indexOf("\n};\nmodule.exports.stageDrive",start);
  assert(start>0&&end>start);
  fs.writeFileSync(drive,original.slice(0,start)+`  try{
    await waitFor("pair.lost||oceanTrace.done",20000);
    assert(!await js("pair.lost||null"),"Lost the staged car");
  }finally{await js("pair.stop=true;cancelAnimationFrame(pair.driverFrame);releaseDriveKeys();true");}
  await trace.result;
  return await js("({start:pair.start,kind:v.kind,speed:v.speed,keys:oceanTrace.keys})");`+original.slice(end));
  edit(route,'console.log("PERF constrained drive",asset,JSON.stringify(drive));',"return drive;");
  edit(trace,'const view=streetProbe.view;','const view=streetProbe.view;q.keys=[];addEventListener("keydown",e=>{if(q.rows.length||pair.start)q.keys.push(e.code);},true);');
  edit(trace,'if(row){row.after=performance.now();row.upload=row.after-start;}',`if(row&&this===view.streetRaster){
        row.after=performance.now();row.upload=row.after-start;row.paints=(row.paints||0)+1;
        row.raster=[this.width,this.height];row.fit=view.frameFit;
      }`);
}

module.exports=async function diagnose(controls){
  const {js,send,waitFor,asset}=controls;
  const mode=fs.readFileSync(helpers+"/compositor","utf8").trim();
  assert(["angle","cpu"].includes(mode));
  const source=path.resolve("baseline-release"),sha=execFileSync("git",["-C",source,"rev-parse","HEAD"],{encoding:"utf8"}).trim();
  assert.equal(sha,"b8a917f839287cd9edd7d61b8c965e0e788e2b49");
  assert.equal(asset,"sundown.js?v="+createHash("sha256").update(fs.readFileSync(path.join(source,"sundown.js"))).digest("hex").slice(0,16));
  const {gpu}=await send("SystemInfo.getInfo",{},"");
  const compositor=gpu.featureStatus.gpu_compositing;
  assert(compositor,"Missing Chromium compositor capability");
  const browser=(await send("Browser.getVersion",{},"")).product;
  await js(`(()=>{window.streetProbe={};const begin=BayView.prototype.begin;
    BayView.prototype.begin=function(...args){
      const result=begin.apply(this,args);
      if(this.rasterActive&&this.rasterDisplayed)streetProbe.view=this;
      return result;
    };
  })();true`);
  await waitFor("streetProbe.view?.softwareDisplay&&streetProbe.view.streetRaster?.ctx",25000);
  await js(`(()=>{const view=streetProbe.view,game=document.getElementById("game");
    // The real opaque Canvas 2D presenter already exists. Turn off only the automatic
    // display-size feedback for this fixed-size comparison. No resize occurs afterward.
    view.softwareDisplay=false;view.frameFit=.70;
    game.classList.add("street-fitted");game.style.setProperty("--street-fit",.70);
    window.swapLayout=()=>{const r=document.getElementById("streetRaster").getBoundingClientRect(),s=view.streetRaster;
      return {box:[r.width,r.height],viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,
        raster:[s.width,s.height],fit:view.frameFit,active:!!(view.rasterActive&&view.rasterDisplayed),
        presenter:s.presenter?"WebGL texture":s.ctx?"opaque Canvas 2D":"unknown",
        pixels:s.depth.reduce((n,d)=>n+(d>0),0)/s.depth.length};};
  })();true`);
  function checkLayout(state){
    assert(state.active&&state.presenter==="opaque Canvas 2D"&&state.pixels>.1,JSON.stringify(state));
    assert.deepEqual(state.viewport,[1366,681]);assert.deepEqual(state.raster,[293,146]);
    assert.equal(state.fit,.70);
    for(let i=0;i<2;i++)assert(Math.abs(state.box[i]-state.viewport[i]*.70)<1.5);
  }
  await waitFor("swapLayout().box[0]>900&&swapLayout().pixels>.1");
  const before=await js("swapLayout()");checkLayout(before);
  const trip=await require("./launch-walk.cjs")(controls);
  const after=await js("swapLayout()");checkLayout(after);
  const details=await js(`({audio:audioStarts,media:swapMediaStarts,pointer:cursorRequests,mode:localStorage.getItem("sundownBay.audio"),
    location:location.hostname,position:[v.x,v.z],carStayed:pair.map.streetCar===v,
    paintOK:oceanTrace.rows.every(r=>r.paints===1&&r.fit===.70&&r.raster[0]===293&&r.raster[1]===146),
    frames:oceanTrace.rows.length,duration:oceanTrace.rows.at(-1).raf-oceanTrace.rows[0].raf})`);
  assert(details.location==="127.0.0.1"&&details.mode==="off"&&!details.audio&&!details.media&&!details.pointer);
  assert(details.carStayed&&details.paintOK&&details.frames>=30&&details.duration>=3400&&details.duration<4000);
  assert(Math.hypot(trip.start[0]-145.7,trip.start[1]-77.5)<.2,"Staged start drifted");
  assert(trip.keys.includes("KeyW")&&!trip.keys.some(k=>["KeyA","KeyS","KeyD"].includes(k)));
  assert(Math.hypot(details.position[0]-trip.start[0],details.position[1]-trip.start[1])>3&&trip.speed>1);
  const {data}=await send("Page.captureScreenshot",{format:"jpeg",quality:85});
  fs.writeFileSync(path.join(process.env.RUNNER_TEMP,"drive.jpg"),Buffer.from(data,"base64"));
  const {result,exceptionDetails}=await send("Runtime.evaluate",{awaitPromise:true,returnByValue:true,expression:`(async()=>{
    const img=new Image();img.src="data:image/jpeg;base64,${data}";await img.decode();
    const canvas=document.createElement("canvas");canvas.width=64;canvas.height=32;
    const ctx=canvas.getContext("2d"),box=document.getElementById("streetRaster").getBoundingClientRect();
    const dx=img.naturalWidth/innerWidth,dy=img.naturalHeight/innerHeight;
    ctx.drawImage(img,(box.x+box.width*.23)*dx,(box.y+box.height*.28)*dy,box.width*.54*dx,box.height*.45*dy,0,0,64,32);
    const p=ctx.getImageData(0,0,64,32).data,colors=new Map();
    for(let i=0;i<p.length;i+=4){const c=(p[i]>>4)*256+(p[i+1]>>4)*16+(p[i+2]>>4);colors.set(c,(colors.get(c)||0)+1);}
    return {colors:colors.size,dominant:Math.max(...colors.values())/(64*32)};
  })()`});
  assert(!exceptionDetails&&result.value.colors>=8&&result.value.dominant<.85,"Missing street in compositor image");
  const record={mode,sha,asset,browser,compositor,gl:gpu.auxAttributes.glRenderer,before,after,trip,details,screenshot:result.value};
  fs.writeFileSync(path.join(process.env.RUNNER_TEMP,"sample.json"),JSON.stringify(record,null,2));
  console.log("PERF launch arm",JSON.stringify(record));
};
if(require.main===module&&process.argv[2]==="install")install();
