const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

// The measured game is the unchanged release bundle. These wrappers observe the
// production rAF and Canvas 2D entry points in the instrumented drive only.
function installPhases(){
  const raf=requestAnimationFrame.bind(window),draw=drawBayMap,get=document.getElementById.bind(document);
  const rows=window.phaseRows=[];let row;
  window.requestAnimationFrame=function(fn){
    if(fn.name!=="tick")return raf(fn);
    return raf(stamp=>{
      const sec=pair.history?.at(-1)?.[0];
      if(!(sec>=15&&sec<25||sec>=27&&sec<47))return fn(stamp);
      const v=pair.map.streetCar;
      row={sec,stamp,start:performance.now(),x:v.x,z:v.z,world:0,radar:0,canvas:0,calls:0};
      try{return fn(stamp);}finally{row.end=performance.now();rows.push(row);row=null;}
    });
  };
  document.getElementById=function(id){
    if(row&&id==="maraFinder"&&!row.world)row.world=performance.now();
    return get(id);
  };
  window.drawBayMap=function(ctx,state){
    if(!row)return draw.apply(this,arguments);
    const t=performance.now(),result=draw.apply(this,arguments),ms=performance.now()-t;
    if(ctx.canvas.id==="overhead"){row.canvas+=ms;row.calls++;}
    else if(state.mode==="radar")row.radar+=ms;
    return result;
  };
}
function stats(values){
  values.sort((a,b)=>a-b);
  const at=p=>+values[Math.max(0,Math.ceil(p*values.length)-1)].toFixed(2);
  return {mean:+(values.reduce((a,b)=>a+b,0)/values.length).toFixed(2),p50:at(.5),p95:at(.95),max:at(1)};
}
function reportFrames(rows){
  for(const from of [15,30,34,37]){
    const to={15:25,30:42,34:37,37:40}[from];
    const group=rows.filter(r=>r.sec>=from&&r.sec<to);assert(group.length>15);
    assert(group.every(r=>r.calls===1&&r.world>=r.start&&r.end>=r.world));
    const bin={tick:[],simHud:[],canvas:[],radar:[],otherRender:[],interval:[],outside:[]};
    group.forEach((r,i)=>{
      bin.tick.push(r.end-r.start);bin.simHud.push(r.world-r.start-r.radar);
      bin.canvas.push(r.canvas);bin.radar.push(r.radar);bin.otherRender.push(r.end-r.world-r.canvas);
      if(i){bin.interval.push(r.stamp-group[i-1].stamp);bin.outside.push(r.start-group[i-1].end);}
    });
    console.log("PERF intersection phases",from,to,group.length,"xz",group[0].x.toFixed(1),group[0].z.toFixed(1),JSON.stringify(Object.fromEntries(Object.entries(bin).map(([k,v])=>[k,stats(v)]))));
  }
}
function labels(){
  const files=[],lines=fs.readFileSync("sundown.js","utf8").split("\n");
  for(let i=0;i<lines.length;i++){const m=lines[i].match(/^\/\* ([\w-]+\.js) \*\/$/);if(m)files.push({start:i+1,file:m[1]});}
  return frame=>{
    const f=frame.url?.includes("sundown.js")&&files.findLast(p=>p.start<=frame.lineNumber);
    return (frame.functionName||"(anonymous)")+(f?" "+f.file+":"+(1+frame.lineNumber-f.start):"");
  };
}
function reportSamples(profile,kind){
  const label=labels(),table=new Map(),slices=new Map(),nodes=new Map(),parents=new Map();
  function tree(n,parent){
    nodes.set(n.id,n);if(parent!=null)parents.set(n.id,parent);
    for(const sub of n.children||[])tree(sub,n.id);
  }
  if(kind==="heap")tree(profile.head,null);
  else for(const n of profile.nodes){nodes.set(n.id,n);for(const id of n.children||[])parents.set(id,n.id);}
  let all=0;
  function note(id,size){
    const stack=[];for(let k=id;k!=null&&nodes.has(k);k=parents.get(k))stack.push(label(nodes.get(k).callFrame));
    const f=stack[0],names=stack.join(" > ");
    const slice=f==="(program)"||f==="(idle)"||f==="(garbage collector)"?f:
      /drawBayMap |renderWorld /.test(names)?(/drawBayMap /.test(names)?"map paint":"other render"):
      /tick /.test(names)?"simulation/HUD":/driver|driveKeys/.test(names)?"test driver":"other";
    const key=stack.slice(0,3).join(" <- ");table.set(key,(table.get(key)||0)+size);
    slices.set(slice,(slices.get(slice)||0)+size);all+=size;
  }
  if(kind==="cpu"){
    profile.samples.forEach((id,i)=>note(id,profile.timeDeltas[i]/1000));
  }else{for(const sample of profile.samples)note(sample.nodeId,sample.size/1024);}
  const ranked=t=>[...t].sort((a,b)=>b[1]-a[1]);
  console.log("PERF intersection",kind,kind==="cpu"?"ms":"sampled KiB",Math.round(all),profile.samples.length,"samples");
  console.log("PERF intersection groups",kind,JSON.stringify(Object.fromEntries(ranked(slices).map(([k,v])=>[k,Math.round(v)]))));
  for(const [k,v] of ranked(table).slice(0,24))console.log("PERF intersection stack",kind,Math.round(v),k);
}
module.exports=async function profileDrive(api,route){
  const {js,send,waitFor}=api,kind=process.env.SUNDOWN_HOTSPOT;
  const drive=route(api);drive.catch(()=>{});
  const wait=sec=>Promise.race([waitFor("window.pair?.history?.at(-1)?.[0]>="+sec,85000),
    drive.then(()=>{throw Error("Drive ended before the profiling window");})]);
  await wait(kind==="phases"?10:27);
  if(kind==="phases")await js("("+installPhases.toString()+")()");
  else if(kind==="cpu"){await send("Profiler.enable");await send("Profiler.setSamplingInterval",{interval:1000});}
  else{assert.equal(kind,"heap");await send("HeapProfiler.enable");}
  await wait(30);const start=await js("pair.history.at(-1)");
  if(kind==="cpu")await send("Profiler.start");
  if(kind==="heap")await send("HeapProfiler.startSampling",{samplingInterval:32768,includeObjectsCollectedByMajorGC:true,includeObjectsCollectedByMinorGC:true});
  await wait(kind==="phases"?47:42);let result;
  if(kind==="cpu"){result=(await send("Profiler.stop")).profile;await send("Profiler.disable");}
  if(kind==="heap"){result=(await send("HeapProfiler.stopSampling")).profile;await send("HeapProfiler.disable");}
  if(kind==="phases")result=await js("phaseRows");
  console.log("PERF sampled route",kind,JSON.stringify(start),JSON.stringify(await js("pair.history.at(-1)")));
  fs.writeFileSync(path.join(process.env.RUNNER_TEMP,"intersection-"+kind+".json"),JSON.stringify(result));
  if(kind==="phases")reportFrames(result);else reportSamples(result,kind);
  return drive;
};
