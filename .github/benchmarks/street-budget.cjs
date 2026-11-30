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
  const drivePath=require.resolve("./drive.cjs"),drive=require(drivePath);
  require.cache[drivePath].exports=async args=>{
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
