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
    const probe=window.streetProbe={runs:{},painted:0};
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
      if(run&&run.framesAtStart==null)run.framesAtStart=probe.painted;
      const row=frame.apply(this,args);
      if(row){
        const depth=probe.view.streetRaster.depth;
        probe.runs[run.id]={painted:probe.painted-run.framesAtStart,measured:row.frames,display:probe.view.frameFit||1,
          coverage:depth.reduce((n,z)=>n+(z>0),0)/depth.length};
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
  await js(`(()=>{
    let top={},start=0,prior=0,opened=0,slice=null;
    streetProbe.times=[];
    const original=BayStreetRaster.prototype.draw,begin=BayStreetRaster.prototype.begin,present=BayStreetRaster.prototype.present,frame=BayFrameCheck.prototype.frame;
    BayStreetRaster.prototype.begin=function(...args){opened=performance.now();return begin.apply(this,args);};
    BayStreetRaster.prototype.draw=function(name,...args){
      if(!slice)return original.call(this,name,...args);
      const t=performance.now();try{return original.call(this,name,...args);}
      finally{top[name]=(top[name]||0)+(performance.now()-t);}
    };
    BayStreetRaster.prototype.present=function(){
      const t=performance.now();present.call(this);
      if(slice){slice.scene+=t-opened;slice.flip+=performance.now()-t;}
    };
    BayFrameCheck.prototype.frame=function(now,...args){
      if(this.run?.id==="Street walk"){
        if(!start){start=now;prior=now;}
        const idx=Math.floor((now-start)/2000);
        if(slice!==streetProbe.times[idx]){
          if(slice)slice.top=Object.entries(top).sort((a,b)=>b[1]-a[1]).slice(0,4);
          slice=streetProbe.times[idx]={frames:0,lag:0,scene:0,flip:0,dt:0};top={};
        }
        slice.lag+=performance.now()-now;slice.dt+=now-prior;prior=now;slice.frames++;
      }else slice=null;
      return frame.call(this,now,...args);
    };
  })()`);
  await send("Profiler.enable");await send("Profiler.setSamplingInterval",{interval:4000});await send("Profiler.start");
  const drivePath=require.resolve("./drive.cjs"),drive=require(drivePath);
  require.cache[drivePath].exports=async args=>{
    const {profile}=await send("Profiler.stop");await send("Profiler.disable");
    const samples=new Map(),nodes=new Map(profile.nodes.map(n=>[n.id,n]));
    profile.samples.forEach((id,i)=>{const name=nodes.get(id).callFrame.functionName||"(anonymous)";
      samples.set(name,(samples.get(name)||0)+profile.timeDeltas[i]);});
    console.log("PERF walk sample ms",JSON.stringify([...samples].sort((a,b)=>b[1]-a[1]).slice(0,20).map(([name,us])=>[name,Math.round(us/1000)])));
    for(const [i,s] of (await js("streetProbe.times")).entries()){
      if(s.frames<5)continue;
      console.log("PERF walk bin",i*2,Math.round(1000*s.frames/s.dt),"fps",
        "begin-to-present",(s.scene/s.frames).toFixed(1),"present",(s.flip/s.frames).toFixed(1),"callback lag",(s.lag/s.frames).toFixed(1),
        (s.top||[]).map(([name,ms])=>[name,+(ms/s.frames).toFixed(1)]));
    }
    const result=await drive(args);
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
};
