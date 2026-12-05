const fs=require("node:fs");
const target=process.argv[2]||".github/benchmarks/street-route.cjs",src=fs.readFileSync(target,"utf8");
function replaceOnce(s,before,after){
  if(s.split(before).length!==2)throw Error("Missing unique profiling point: "+before);
  return s.replace(before,after);
}
let run=replaceOnce(src,"  // Stage a five-star dispatch",`  const clockOrigin=await js("performance.now()");
  await send("Profiler.enable");await send("Profiler.setSamplingInterval",{interval:2000});await send("Profiler.start");
  // Stage a five-star dispatch`);
run=replaceOnce(run,"    pair.stop=false;requestAnimationFrame(driver);","    walkTest.chaseStart=pursuit.start;pair.stop=false;requestAnimationFrame(driver);");
run=replaceOnce(run,'  const chase=await js("walkTest.chase");',`  const {profile}=await send("Profiler.stop");await send("Profiler.disable");
  const timing=await js("({start:walkTest.chaseStart,weak:walkTest.windows.pursuit.worstStartMs})");
  const nodes=new Map(profile.nodes.map(n=>[n.id,n])),parents=new Map();
  for(const n of profile.nodes)for(const child of n.children||[])parents.set(child,n.id);
  const weakStart=timing.start-clockOrigin+timing.weak;
  for(const [name,from,to] of [["all",0,Infinity],["weak",weakStart,weakStart+1000]]){
    const leaves=new Map(),branches=new Map();let at=0;
    for(let i=0;i<profile.samples.length;i++){
      const ms=profile.timeDeltas[i]/1000;at+=ms;
      if(at<from||at>=to)continue;
      let id=profile.samples[i],first=true;
      while(id!=null){
        const site=nodes.get(id).callFrame,fn=(site.functionName||"(anonymous)")+"@"+(site.lineNumber+1);
        if(first){leaves.set(fn,(leaves.get(fn)||0)+ms);first=false;}
        if(site.url.includes("sundown.js"))branches.set(fn,(branches.get(fn)||0)+ms);
        id=parents.get(id);
      }
    }
    const top=m=>Array.from(m).sort((a,b)=>b[1]-a[1]).slice(0,30).map(([k,v])=>[k,Math.round(v)]);
    console.log("PERF pursuit profile",name,JSON.stringify({leaf:top(leaves),inclusive:top(branches)}));
  }
  const chase=await js("walkTest.chase");`);
new (require("node:vm").Script)(run);
if(!process.argv.includes("--check"))fs.writeFileSync(target,run);
