const assert=require("node:assert/strict");
const drive=require("./drive.cjs");

module.exports=async function traceLaunch(controls){
  const {send,js}=controls;
  const trace=globalThis.launchTrace={events:[],complete:false};
  const observed=async expr=>{
    if(!expr.includes("One-minute frame check"))return js(expr);
    await send("Tracing.start",{
      traceConfig:{recordMode:"recordUntilFull",traceBufferSizeInKb:32768,
        includedCategories:["toplevel","v8","cc","gpu","viz","blink.user_timing","devtools.timeline"]},
      transferMode:"ReportEvents"
    },"");
    return js('performance.mark("bay-drive-resume");'+expr);
  };
  const result=await drive({...controls,js:observed});
  await send("Tracing.end",{},"");
  for(let i=0;i<200&&!trace.complete;i++)await new Promise(r=>setTimeout(r,50));
  assert(trace.complete,"Launch trace must finish");
  const events=trace.events,mark=events.find(e=>e.name==="bay-drive-resume");
  assert(mark,"Missing drive launch");
  const names=new Map(),processes=new Map(),groups=new Map(),start=mark.ts,end=start+1500000;
  for(const e of events){
    const key=e.pid+"/"+e.tid;
    if(e.name==="process_name")processes.set(e.pid,e.args.name);
    if(e.name==="thread_name")names.set(key,e.args.name);
    if(e.ph!=="X"||e.ts+e.dur<start||e.ts>end)continue;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(e);
  }
  console.log("PERF drive launch trace",JSON.stringify({events:events.length,renderer:mark.pid}));
  for(const [key,items] of groups){
    const longest=items.slice().sort((a,b)=>b.dur-a.dur).slice(0,6);
    if(longest[0].dur<15000)continue;
    const label=processes.get(items[0].pid)+"/"+names.get(key);
    const spans=longest.map(e=>[e.name,Math.round((e.ts-start)/1000),Math.round(e.dur/1000),Math.round((e.tdur||0)/1000),e.args?.src_func||e.args?.task?.posted_from?.function_name||""]);
    console.log("PERF drive launch thread",label,JSON.stringify(spans));
    const categories=new Map();
    for(const e of items){
      if(e.name==="RunTask"||e.name==="ThreadControllerImpl::RunTask")continue;
      const us=Math.min(end,e.ts+e.dur)-Math.max(start,e.ts);
      categories.set(e.name,(categories.get(e.name)||0)+us);
    }
    console.log("PERF drive launch work",label,JSON.stringify([...categories].sort((a,b)=>b[1]-a[1]).slice(0,12).map(([name,us])=>[name,Math.round(us/1000)])));
  }
  return result;
};
