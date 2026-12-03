const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

module.exports=async function streetBudget(controls){
  const {js,send,waitFor}=controls;
  if(fs.existsSync(path.join(__dirname,"throttle-renderer"))){
    await send("Emulation.setCPUThrottlingRate",{rate:2});
    console.log("PERF renderer CPU throttle 2x");
  }
  await js(`(()=>{
    const probe=window.streetProbe={runs:{},painted:0,rainFrames:0,launches:{}};
    const hasLongFrames=window.PerformanceObserver?.supportedEntryTypes.includes("long-animation-frame")||false;
    if(hasLongFrames){
      // Chromium reports the script and rendering portions of long frames.
      // Keep only the three longest entries overlapping each opening second.
      const observer=new PerformanceObserver(list=>{
        const launch=probe.launch;
        if(!launch)return;
        for(const entry of list.getEntries()){
          const end=entry.startTime+entry.duration;
          if(end<=launch.start||entry.startTime>=launch.start+1000)continue;
          const longest=entry.scripts.reduce((prev,s)=>!prev||s.duration>prev.duration?s:prev,null);
          launch.longFrames.push({startMs:Math.round(entry.startTime-launch.start),durationMs:Math.round(entry.duration),
            renderTailMs:entry.renderStart?Math.round(end-entry.renderStart):null,
            styleLayoutTailMs:entry.styleAndLayoutStart?Math.round(end-entry.styleAndLayoutStart):null,
            longestScript:longest?{name:longest.sourceFunctionName||longest.invoker,durationMs:Math.round(longest.duration),
              forcedStyleLayoutMs:Math.round(longest.forcedStyleAndLayoutDuration)}:null});
          launch.longFrames.sort((a,b)=>b.durationMs-a.durationMs);launch.longFrames.length=Math.min(3,launch.longFrames.length);
        }
      });
      observer.observe({type:"long-animation-frame"});
    }
    const start=BayFrameCheck.prototype.start;
    BayFrameCheck.prototype.start=function(...args){
      const request=performance.now();start.apply(this,args);this.run.requestTime=request;
    };
    const rain=BayCoastArt.streetRain;
    BayCoastArt.streetRain=function(raster,weather,...args){
      if(weather?.rain>=.025){
        if(!document.getElementById("rain").hidden)throw Error("Two rain surfaces are visible");
        probe.rainFrames++;
      }
      return rain.call(this,raster,weather,...args);
    };
    const begin=BayView.prototype.begin,present=BayStreetRaster.prototype.present,frame=BayFrameCheck.prototype.frame;
    BayView.prototype.begin=function(...args){
      if(probe.timed)probe.worldStart=performance.now();
      const result=begin.apply(this,args);
      if(this.rasterActive&&this.rasterDisplayed)probe.view=this;
      return result;
    };
    BayStreetRaster.prototype.present=function(){
      const before=probe.timed?performance.now():0;
      present.call(this);
      if(this===probe.view?.streetRaster){
        probe.painted++;
        if(probe.timed){
          const end=performance.now();
          probe.previousWork=end-probe.tickStart;probe.previousWorld=end-probe.worldStart;probe.previousUpload=end-before;probe.presentAt=end;
        }
      }
    };
    BayFrameCheck.prototype.frame=function(...args){
      const run=this.run;
      if(run&&run.framesAtStart==null){
        run.framesAtStart=probe.painted;run.rainAtStart=probe.rainFrames;run.stalls=[];
        run.previousStamp=args[0];probe.previousWork=probe.previousWorld=probe.previousUpload=0;
        probe.launch=probe.launches[run.id]={start:args[0],firstCallbackAfterRequestMs:Math.round(performance.now()-run.requestTime),
          hasLongFrames,longFrames:[]};
      }
      probe.timed=!!run;
      if(run){
        const previousTick=probe.tickStart;
        probe.tickStart=performance.now();
        const gap=args[0]-run.previousStamp;run.previousStamp=args[0];
        if(gap>50&&(run.stalls.length<5||gap>run.stalls.at(-1).gapMs)){
          run.stalls.push({atMs:Math.round(run.ms),gapMs:Math.round(gap),x:Math.round(args[1].x),z:Math.round(args[1].z),
            previousGameToPresentMs:Math.round(probe.previousWork),previousWorldMs:Math.round(probe.previousWorld),
            previousUploadMs:Math.round(probe.previousUpload),timeBetweenCallbacksMs:Math.round(probe.tickStart-previousTick),
            afterPresentMs:Math.round(probe.tickStart-probe.presentAt),callbackDelayMs:Math.round(probe.tickStart-args[0]),
            display:probe.view?.frameFit||1});
          run.stalls.sort((a,b)=>b.gapMs-a.gapMs);run.stalls.length=Math.min(5,run.stalls.length);
        }
      }
      const row=frame.apply(this,args);
      if(row){
        console.log("Street long-frame samples",run.id,run.stalls);
        probe.stalls??={};probe.stalls[run.id]=run.stalls;
        const depth=probe.view.streetRaster.depth;
        probe.runs[run.id]={painted:probe.painted-run.framesAtStart,measured:row.frames,display:probe.view.frameFit||1,
          rain:probe.rainFrames-run.rainAtStart,coverage:depth.reduce((n,z)=>n+(z>0),0)/depth.length};
      }
      return row;
    };
  })()`);
  await waitFor("streetProbe.painted>=4",30000);
  async function screenshot(name){
    const shot=await send("Page.captureScreenshot",{format:"jpeg",quality:90});
    fs.writeFileSync(name,Buffer.from(shot.data,"base64"));
    // Check the actual browser composite. Counting triangles or reading the
    // source canvas can't detect a missing Street surface beneath a working HUD.
    const {result,exceptionDetails}=await send("Runtime.evaluate",{awaitPromise:true,returnByValue:true,expression:`(async()=>{
      const picture=new Image();picture.src="data:image/jpeg;base64,${shot.data}";await picture.decode();
      const box=document.getElementById("streetRaster").getBoundingClientRect();
      const sx=picture.naturalWidth/innerWidth,sy=picture.naturalHeight/innerHeight;
      const sample=document.createElement("canvas");sample.width=64;sample.height=32;
      const ctx=sample.getContext("2d");ctx.drawImage(picture,(box.x+box.width*.26)*sx,(box.y+box.height*.35)*sy,
        box.width*.48*sx,box.height*.33*sy,0,0,64,32);
      const data=ctx.getImageData(0,0,64,32).data,bins=new Map();
      for(let i=0;i<data.length;i+=4){
        const color=(data[i]>>4)*256+(data[i+1]>>4)*16+(data[i+2]>>4);bins.set(color,(bins.get(color)||0)+1);
      }
      return {colors:bins.size,dominant:Math.max(...bins.values())/(64*32)};
    })()`});
    assert(!exceptionDetails,"Could not decode the Street screenshot");
    const sample=result.value;console.log("PERF visible Street scene",name,JSON.stringify(sample));
    assert(sample.colors>=8&&sample.dominant<.85,"Missing city in browser screenshot: "+name);
  }
  console.log("PERF Street output",await js("streetProbe.view.streetRaster.presenter?'opaque WebGL texture':'opaque Canvas 2D'"));
  await screenshot("street-budget.jpg");
  const drivePath=require.resolve("./drive.cjs"),drive=require(drivePath);
  require.cache[drivePath].exports=async args=>{
    const result=await drive(args);
    await screenshot("street-drive.jpg");
    return result;
  };
  await require("./street-route.cjs")(controls);
  const rows=await js("streetProbe.runs");
  console.log("PERF painted Street frames",JSON.stringify(rows));
  console.log("PERF Street long frames",JSON.stringify(await js("streetProbe.stalls")));
  const launches=await js("streetProbe.launches");
  for(const [id,launch] of Object.entries(launches))console.log("PERF Street opening",id,JSON.stringify(launch));
  for(const id of ["Street walk","Street drive"]){
    const r=rows[id];
    assert(r&&r.painted>=r.measured-1&&r.coverage>.10,"Each measured frame must show a newly drawn Street scene: "+id);
  }
  assert(rows["Street walk"].rain>rows["Street walk"].measured*.2,"Walk through the evening shower");
};
