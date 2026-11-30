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
    const probe=window.streetProbe={runs:{},painted:0,rainFrames:0};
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
      const result=begin.apply(this,args);
      if(this.rasterActive&&this.rasterDisplayed)probe.view=this;
      return result;
    };
    BayStreetRaster.prototype.present=function(){
      present.call(this);
      if(this===probe.view?.streetRaster)probe.painted++;
    };
    BayFrameCheck.prototype.frame=function(...args){
      const run=this.run;
      if(run&&run.framesAtStart==null){run.framesAtStart=probe.painted;run.rainAtStart=probe.rainFrames;}
      const row=frame.apply(this,args);
      if(row){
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
  }
  console.log("PERF Street output",await js("streetProbe.view.streetRaster.presenter?'opaque WebGL texture':'opaque Canvas 2D'"));
  await screenshot("street-budget.jpg");
  const drivePath=require.resolve("./drive.cjs"),drive=require(drivePath);
  require.cache[drivePath].exports=async args=>{
    await send("Profiler.enable");await send("Profiler.setSamplingInterval",{interval:2000});
    const profileBegin=await js("performance.now()");await send("Profiler.start");
    await js(`(()=>{
      let until=0,base=0,last=0,cost={},cb=new WeakMap();
      const frame=BayFrameCheck.prototype.frame,raf=requestAnimationFrame;
      const rows=window.startProfile=[];
      for(const [proto,name] of [[BayView.prototype,"add"],[BayStreetRaster.prototype,"draw"],[BayStreetRaster.prototype,"present"],[BayPlayerMesh.prototype,"skin"],[BayStreetRaster.prototype,"print"]]){
        const old=proto[name];proto[name]=function(...args){
          if(!until)return old.apply(this,args);
          const a=performance.now();try{return old.apply(this,args);}finally{cost[name]=(cost[name]||0)+performance.now()-a;}
        };
      }
      const map=drawBayMap;window.drawBayMap=function(...args){const s=performance.now();try{return map(...args);}finally{cost.map=(cost.map||0)+performance.now()-s;}};
      BayFrameCheck.prototype.frame=function(t,...args){
        if(this.run?.id==="Street drive"&&!base){base=performance.now();until=base+5000;last=t;}
        if(until){const now=performance.now();rows.push({t:now,relative:now-base,delta:t-last,lag:now-t,...cost});
          last=t;cost={};if(now>until)until=0;}
        return frame.call(this,t,...args);
      };
      window.requestAnimationFrame=function(f){
        let traced=cb.get(f);
        if(!traced){traced=function(...args){if(!until)return f(...args);
          const s=performance.now();try{return f(...args);}finally{cost[f.name||"anonymous"]=(cost[f.name||"anonymous"]||0)+performance.now()-s;}};
          cb.set(f,traced);}
        return raf.call(window,traced);
      };
    })()`);
    const attempt=drive(args);
    // Collect the launch before the gameplay driver can finish or lose the car.
    attempt.catch(()=>{});
    await waitFor("window.startProfile?.some(f=>f.relative>5000)",100000);
    const {profile}=await send("Profiler.stop");await send("Profiler.disable");
    const frames=await js("startProfile"),nodes=new Map(profile.nodes.map(n=>[n.id,n]));
    for(const row of [...frames].sort((a,b)=>b.delta-a.delta).slice(0,6)){
      const end=row.t,begin=end-row.delta,hot=new Map();let at=profileBegin;
      profile.samples.forEach((id,i)=>{at+=profile.timeDeltas[i]/1000;if(at<begin||at>end)return;
        const name=nodes.get(id).callFrame.functionName||"(anonymous)";
        hot.set(name,(hot.get(name)||0)+profile.timeDeltas[i]/1000);});
      console.log("PERF drive hitch",JSON.stringify(Object.fromEntries(Object.entries(row).map(([k,v])=>[k,Math.round(v)]))),JSON.stringify([...hot].sort((a,b)=>b[1]-a[1]).slice(0,8)));
    }
    const result=await attempt;
    await screenshot("street-drive.jpg");
    return result;
  };
  await require("./street-route.cjs")(controls);
  const rows=await js("streetProbe.runs");
  console.log("PERF painted Street frames",JSON.stringify(rows));
  for(const id of ["Street walk","Street drive"]){
    const r=rows[id];
    assert(r&&r.painted>=r.measured-1&&r.coverage>.10,"Each measured frame must show a newly drawn Street scene: "+id);
  }
  assert(rows["Street walk"].rain>rows["Street walk"].measured*.2,"Walk through the evening shower");
};
