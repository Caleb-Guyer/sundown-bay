module.exports=async function startTimeline(send){
  const trace=globalThis.walkTrace={events:[],complete:false};
  await send("Tracing.start",{traceConfig:{recordMode:"recordUntilFull",traceBufferSizeInKb:32768,
    includedCategories:["toplevel","v8","cc","gpu","viz","blink.user_timing","devtools.timeline"]},transferMode:"ReportEvents"},"");
  return async()=>{
    await new Promise(resolve=>setTimeout(resolve,1300));
    await send("Tracing.end",{},"");
    for(let i=0;i<200&&!trace.complete;i++)await new Promise(resolve=>setTimeout(resolve,25));
    const mark=trace.events.find(e=>e.name==="walk-start");
    if(!mark||!trace.complete)throw Error("Incomplete opening trace");
    const stop=mark.ts+1e6,names=new Map(),groups=new Map();
    for(const e of trace.events){
      const key=e.pid+"/"+e.tid;
      if(e.name==="thread_name")names.set(key,e.args.name);
      if(e.ph!=="X"||e.ts+e.dur<mark.ts||e.ts>stop)continue;
      if(!groups.has(key))groups.set(key,[]);groups.get(key).push(e);
    }
    for(const [thread,events] of groups){
      const long=events.filter(e=>e.dur>=15000&&!["RunTask","ThreadControllerImpl::RunTask"].includes(e.name)).sort((a,b)=>b.dur-a.dur);
      if(!long.length)continue;
      console.log("PERF opening thread",names.get(thread)||thread,JSON.stringify(long.slice(0,8).map(e=>[e.name,Math.round((e.ts-mark.ts)/1000),Math.round(e.dur/1000),Math.round((e.tdur||0)/1000)])));
    }
  };
};
