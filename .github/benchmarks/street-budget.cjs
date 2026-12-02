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
          probe.previousWork=end-probe.tickStart;probe.previousWorld=end-probe.worldStart;probe.previousUpload=end-before;
        }
      }
    };
    BayFrameCheck.prototype.frame=function(...args){
      const run=this.run;
      if(run&&run.framesAtStart==null){
        run.framesAtStart=probe.painted;run.rainAtStart=probe.rainFrames;run.stalls=[];
        run.previousStamp=args[0];probe.previousWork=probe.previousWorld=probe.previousUpload=0;
      }
      probe.timed=!!run;
      if(run){
        probe.tickStart=performance.now();
        const gap=args[0]-run.previousStamp;run.previousStamp=args[0];
        if(gap>50&&(run.stalls.length<5||gap>run.stalls.at(-1).gapMs)){
          run.stalls.push({atMs:Math.round(run.ms),gapMs:Math.round(gap),x:Math.round(args[1].x),z:Math.round(args[1].z),
            previousGameToPresentMs:Math.round(probe.previousWork),previousWorldMs:Math.round(probe.previousWorld),
            previousUploadMs:Math.round(probe.previousUpload),display:probe.view?.frameFit||1});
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
  for(const id of ["Street walk","Street drive"]){
    const r=rows[id];
    assert(r&&r.painted>=r.measured-1&&r.coverage>.10,"Each measured frame must show a newly drawn Street scene: "+id);
  }
  assert(rows["Street walk"].rain>rows["Street walk"].measured*.2,"Walk through the evening shower");
};
