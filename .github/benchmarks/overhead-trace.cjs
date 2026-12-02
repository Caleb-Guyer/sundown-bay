const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");

function instrument(){
  const data=window.overheadTrace={rows:[],on:false,done:false};
  const raf=requestAnimationFrame.bind(window),get=document.getElementById.bind(document),draw=drawBayMap;
  let row=null,first=null;
  window.requestAnimationFrame=function(fn){
    if(fn.name!=="tick")return raf(fn);
    return raf(function(stamp){
      if(!data.on||data.done)return fn(stamp);
      if(first===null){first=stamp;performance.mark("overhead-drive-start");}
      if(stamp-first>=12000){data.done=true;performance.mark("overhead-drive-end");return fn(stamp);}
      const v=pair.map.streetCar;
      row={raf:stamp,start:performance.now(),radar:0,draw:0,sceneCount:0,draws:0,x:v.x,z:v.z};
      try{return fn(stamp);}finally{row.end=performance.now();data.rows.push(row);row=null;}
    });
  };
  // The release's renderWorld always enters paintWindowFinder first. Its unique
  // lookup is a read-only boundary, before camera setup or any world painting.
  document.getElementById=function(id){
    if(row&&id==="maraFinder"){row.world=performance.now();row.sceneCount++;}
    return get(id);
  };
  window.drawBayMap=function(ctx,state){
    if(!row)return draw.apply(this,arguments);
    const start=performance.now(),result=draw.apply(this,arguments),cost=performance.now()-start;
    if(ctx.canvas.id==="overhead"){row.draw+=cost;row.draws++;row.width=ctx.canvas.width;row.height=ctx.canvas.height;}
    else if(state.mode==="radar")row.radar+=cost;
    return result;
  };
}

module.exports=async function runTrace(api,replay){
  const {js,send,waitFor,mode}=api;assert.equal(mode,"overhead");
  const drive=replay(api);drive.catch(()=>{});
  await Promise.race([waitFor("window.pair?.history?.at(-1)?.[0]>=8",65000),drive.then(()=>{throw Error("Drive ended before trace");})]);
  await js("("+instrument.toString()+")()");
  let ready;
  const complete=new Promise(resolve=>{ready=resolve;});
  globalThis.overheadTraceEvent=msg=>{if(msg.method==="Tracing.tracingComplete")ready(msg.params.stream);};
  const browser=(method,params={})=>send(method,params,"",30000);
  await browser("Tracing.start",{transferMode:"ReturnAsStream",streamCompression:"gzip",traceConfig:{
    recordMode:"recordUntilFull",traceBufferSizeInKb:49152,
    includedCategories:["toplevel","devtools.timeline","blink.user_timing","cc","viz","gpu","renderer.scheduler"]}});
  await js("overheadTrace.on=true");
  await waitFor("overheadTrace.done",25000);
  await browser("Tracing.end");
  const stream=await Promise.race([complete,new Promise((_,reject)=>{const t=setTimeout(()=>reject(Error("Trace stream timeout")),20000);t.unref();})]);
  const dir=process.env.RUNNER_TEMP,fd=fs.openSync(path.join(dir,"overhead-trace.json.gz"),"w");let size=0;
  try{for(;;){
    const v=await browser("IO.read",{handle:stream,size:262144}),buf=Buffer.from(v.data,v.base64Encoded?"base64":"utf8");
    size+=buf.length;assert(size<32*1024*1024);fs.writeSync(fd,buf);if(v.eof)break;
  }}finally{fs.closeSync(fd);await browser("IO.close",{handle:stream});}
  const rows=await js("overheadTrace.rows");
  fs.writeFileSync(path.join(dir,"overhead-frames.json"),JSON.stringify(rows));
  assert(rows.length>85&&rows.every(r=>r.draws===1&&r.sceneCount===1&&r.world>=r.start&&r.end>=r.world));
  console.log("12-second trace",rows.length,"complete game ticks",size,"compressed bytes");
  return await drive;
};
