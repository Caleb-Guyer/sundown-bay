const assert=require("node:assert/strict");
const {createHash}=require("node:crypto");
const fs=require("node:fs");
const path=require("node:path");
const {execFileSync}=require("node:child_process");

// Installed before the automatic walking, driving and pursuit traces start.
function observePresentation(){
  window.pairedFrames={};
  window.countPairedFrame=function(scenario){
    const view=window.streetProbe?.view;
    if(!view?.rasterDisplayed)throw Error("Measured frame did not display the Street raster");
    const fit=view.frameFit||1;
    const group=pairedFrames[scenario]??={};
    let state=group[fit];
    // Read layout once for each selected fit in this workload, outside the per-frame hot path.
    if(!state){
      const surface=document.getElementById("streetRaster"),parent=document.getElementById("sceneFrame");
      const box=surface.getBoundingClientRect(),ratio=Math.min(box.width/innerWidth,box.height/innerHeight);
      const fitted=ratio<.99;
      if(!(ratio>0)||!Number.isFinite(fit))throw Error("Street has no measurable display size");
      state=group[fit]={fit,fitted,frames:0,raster:[surface.width,surface.height],display:[box.width,box.height],
        viewport:[innerWidth,innerHeight],parentTransform:parent?getComputedStyle(parent).transform:"none"};
    }
    state.frames++;
  };
  const record=BayFrameCheck.prototype.frame;
  BayFrameCheck.prototype.frame=function(now){
    const run=this.run;
    if(run?.last!=null&&now>run.last)countPairedFrame(run.id);
    return record.apply(this,arguments);
  };
}

module.exports=async function pairedStreet(controls){
  const {send,js}=controls;
  const release=fs.realpathSync("baseline-release"),build=path.basename(release);
  assert(["baseline","candidate"].includes(build));
  const sha=execFileSync("git",["-C",release,"rev-parse","HEAD"],{encoding:"utf8"}).trim();
  console.log("PERF paired",build,"start",JSON.stringify({sha,asset:controls.asset}));
  await js("("+observePresentation+")();true");
  await require("./street-budget.cjs")(controls);
  const hash=data=>createHash("sha256").update(data).digest("hex");
  const {frameTree}=await send("Page.getResourceTree");
  const loaded=frameTree.frame.url;
  assert.equal(new URL(loaded).hostname,"127.0.0.1");
  async function resource(url){
    const {content,base64Encoded}=await send("Page.getResourceContent",{frameId:frameTree.frame.id,url});
    return Buffer.from(content,base64Encoded?"base64":"utf8");
  }
  const css=await js("document.querySelector('#game-style').textContent");
  assert.equal(css[0],"\n");
  const actual={"index.html":hash(await resource(loaded)),"style.css":hash(css.slice(1)),
    "sundown.js":hash(await resource(new URL(controls.asset,loaded).href))};
  for(const [name,digest] of Object.entries(actual))assert.equal(digest,hash(fs.readFileSync(path.join(release,name))),name);
  assert.equal(controls.asset,"sundown.js?v="+actual["sundown.js"].slice(0,16));
  console.log("PERF paired",build,"identity",JSON.stringify({sha,...actual}));
  const presentation=await js("pairedFrames");
  const quiet=await js("({audioContexts:audioStarts,mediaStarts:pairedMediaStarts,pointerRequests:cursorRequests})");
  assert.deepEqual(quiet,{audioContexts:0,mediaStarts:0,pointerRequests:0});
  console.log("PERF paired",build,"presentation",JSON.stringify(presentation));
  console.log("PERF paired",build,"quiet",JSON.stringify(quiet));
};
