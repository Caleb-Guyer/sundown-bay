const fs=require("node:fs");
const vm=require("node:vm");
function amend(path,changes){
  let source=fs.readFileSync(path,"utf8");
  for(const [before,after] of changes){
    if(source.split(before).length!==2)throw Error("Missing unique trace point in "+path+": "+before);
    source=source.replace(before,()=>after);
  }
  new vm.Script(source);fs.writeFileSync(path,source);
}
function summarize(events){
  const mark=events.find(e=>e.name==="drive-resume");
  if(!mark)throw Error("Missing resume timing mark");
  const names=new Map(),processes=new Map();
  for(const e of events)if(e.ph==="M"){
    if(e.name==="thread_name")names.set(e.pid+"/"+e.tid,e.args.name);
    if(e.name==="process_name")processes.set(e.pid,e.args.name);
  }
  const instants=events.filter(e=>e.name==="drive-refresh").map(e=>e.ts).sort((a,b)=>a-b);
  const gaps=instants.map((t,i)=>[i?instants[i-1]:mark.ts,t]).sort((a,b)=>(b[1]-b[0])-(a[1]-a[0]));
  const round=n=>Math.round(n/100)/10;
  for(const [label,from,to] of [["second",mark.ts,mark.ts+1e6],["gap",...gaps[0]]]){
    console.log("PERF trace window",label,JSON.stringify({startMs:round(from-mark.ts),durationMs:round(to-from),refreshes:instants.filter(t=>t>=from&&t<to).length}));
    const groups=new Map();
    for(const e of events){
      if(e.ph!=="X"||!e.dur||e.ts>=to||e.ts+e.dur<=from)continue;
      const thread=e.pid+"/"+e.tid,ms=(Math.min(to,e.ts+e.dur)-Math.max(from,e.ts))/1000;
      let group=groups.get(thread);if(!group){group={totals:new Map(),tasks:[]};groups.set(thread,group);}
      const detail=e.args?.src_func||e.args?.data?.functionName||e.args?.task?.posted_from?.function_name;
      const name=e.name+(detail?" "+detail:"");
      group.totals.set(name,(group.totals.get(name)||0)+ms);
      if(ms>=7)group.tasks.push([name,round(e.ts-mark.ts),Math.round(ms),e.tdur==null?null:round(e.tdur)]);
    }
    for(const [thread,group] of groups){
      const totals=[...group.totals].sort((a,b)=>b[1]-a[1]);
      if(totals[0][1]<8)continue;
      console.log("PERF trace thread",label,processes.get(+thread.split("/")[0]),names.get(thread),JSON.stringify({
        totals:totals.slice(0,8).map(([k,v])=>[k,Math.round(v)]),tasks:group.tasks.sort((a,b)=>b[2]-a[2]).slice(0,6)}));
    }
  }
}
amend(".github/playtests/live.cjs",[
  ["const pending = new Map(), errors = [];",`const pending = new Map(), errors = [],openingEvents=[];
    let completeTrace;global.finishOpeningTrace=new Promise(done=>{completeTrace=done;});`],
  ["pending.get(message.id)?.(message);",`if(message.method==="Tracing.dataCollected")for(const e of message.params.value)openingEvents.push(e);
    if(message.method==="Tracing.tracingComplete")completeTrace(openingEvents);
    pending.get(message.id)?.(message);`]
]);
amend(".github/benchmarks/drive.cjs",[
  ["module.exports=async({js,tap,waitFor,mode})=>{","module.exports=async({js,send,tap,waitFor,mode})=>{"],
  ['await js("pair.start=[v.x,v.z];true");',`await send("Tracing.start",{categories:"-*,toplevel,devtools.timeline,blink.user_timing,cc,gpu,viz,v8,disabled-by-default-v8.gc",transferMode:"ReportEvents"},"");
    await js("pair.start=[v.x,v.z];true");`],
  ['await js("Array.from(document.querySelectorAll',`await js("performance.mark('drive-resume');const until=performance.now()+2250;requestAnimationFrame(function observe(){performance.mark('drive-refresh');if(performance.now()<until)requestAnimationFrame(observe);});Array.from(document.querySelectorAll`],
  ['const row="JSON.parse',`await new Promise(done=>setTimeout(done,2400));await send("Tracing.end",{},"");
    (${summarize.toString()})(await global.finishOpeningTrace);
    const row="JSON.parse`]
]);
