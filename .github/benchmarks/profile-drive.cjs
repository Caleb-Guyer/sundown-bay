const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const replay=require("./drive-route.cjs");

module.exports=async api=>{
  const drive=replay(api);drive.catch(()=>{});
  const during=task=>Promise.race([task,drive.then(()=>{throw Error("Drive stopped before sample finished");})]);
  await during(api.waitFor("window.pair?.history?.at(-1)?.[0]>=6",65000));
  await api.send("Profiler.enable");
  await api.send("Profiler.start");
  await during(api.waitFor("pair.history.at(-1)[0]>=40",55000));
  const {profile}=await api.send("Profiler.stop");
  await api.send("Profiler.disable");
  fs.writeFileSync(path.join(process.env.RUNNER_TEMP,"overhead-drive.cpuprofile"),JSON.stringify(profile));
  const bundle=fs.readFileSync("sundown.js","utf8").split("\n"),files=[];
  for(let i=0;i<bundle.length;i++){
    const m=bundle[i].match(/^\/\* ([\w-]+\.js) \*\/$/);
    if(m)files.push({start:i+1,file:m[1]});
  }
  const nodes=new Map(profile.nodes.map(n=>[n.id,n])),own=new Map(),total=new Map(),parent=new Map();
  function label(id){
    const f=nodes.get(id).callFrame,file=files.findLast(v=>v.start<=f.lineNumber);
    return (f.functionName||"(anonymous)")+(f.url.includes("sundown.js")&&file?" "+file.file+":"+(1+f.lineNumber-file.start):"");
  }
  for(const n of nodes.values())for(const child of n.children||[])parent.set(child,n.id);
  for(let i=0;i<profile.samples.length;i++){
    const leaf=profile.samples[i],ms=profile.timeDeltas[i]/1000;
    own.set(leaf,(own.get(leaf)||0)+ms);
    for(let id=leaf;id;id=parent.get(id))total.set(id,(total.get(id)||0)+ms);
  }
  for(const [kind,table] of [["own",own],["tree",total]]){
    const combined=new Map();
    for(const [id,ms] of table){const k=label(id);combined.set(k,(combined.get(k)||0)+ms);}
    const top=[...combined].sort((a,b)=>b[1]-a[1]).slice(0,35);
    for(const [k,ms] of top)console.log("PERF profile",kind,ms.toFixed(1),k);
  }
  assert(profile.samples.length>1000);
  return drive;
};
