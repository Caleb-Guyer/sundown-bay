/* Diagnostic harness for one replay. The public game bytes stay intact. */
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const tmp=process.env.RUNNER_TEMP;
function install(){
  const replace=(file,from,to)=>{
    const original=fs.readFileSync(file,"utf8");assert.equal(original.split(from).length,2,from);
    fs.writeFileSync(file,original.replace(from,()=>to));
  };
  const driver=path.join(__dirname,"drive.cjs"),live=path.join(__dirname,"../playtests/live.cjs");
  replace(live,"pending.get(message.id)?.(message);","globalThis.oceanTraceEvent?.(message);\n      pending.get(message.id)?.(message);");
  replace(driver,"async({js,tap,waitFor,mode})","async({js,send,tap,waitFor,mode})");
  replace(driver,'await tap("Enter");','const trace=await require("./ocean-trace.cjs").arm(js,send);await tap("Enter");');
  replace(driver,'pair.start=[v.x,v.z];',"performance.mark('bay-drive-staged');pair.start=[v.x,v.z];");
  replace(driver,"function driver(t){const map=pair.map;", "function driver(t){const pilotStart=performance.now(),map=pair.map;");
  replace(driver,"      pair.driverFrame=requestAnimationFrame(driver);","      if(oceanTrace.last&&!oceanTrace.done)oceanTrace.last.pilot=performance.now()-pilotStart;\n      pair.driverFrame=requestAnimationFrame(driver);");
  replace(driver,'const lost=await js("pair.lost||null");','await trace.result;const lost=await js("pair.lost||null");');
}
async function arm(js,send){
  const browser=(method,params={})=>send(method,params,"",30000);
  const root=path.join(tmp,"ocean-raw.json.gz"),framesFile=path.join(tmp,"ocean-frames.json");
  let complete,finish,rejectFinish,stopped=false;
  const completed=new Promise(resolve=>complete=resolve),result=new Promise((resolve,reject)=>{finish=resolve;rejectFinish=reject;});
  result.catch(()=>{});
  await send("Runtime.addBinding",{name:"oceanTraceComplete"});
  await js(`(()=>{
    const q=window.oceanTrace={rows:[],done:false,changes:[]},frame=BayFrameCheck.prototype.frame,present=BayStreetRaster.prototype.present;
    const view=streetProbe.view;
    const mark=name=>performance.mark("bay-drive-"+name);
    const key=e=>{if(e.code==="Enter"||e.code==="Escape")mark(e.code);};
    addEventListener("keydown",key,true);
    const start=BayFrameCheck.prototype.start;
    BayFrameCheck.prototype.start=function(...args){if(!q.done)mark("requested");return start.apply(this,args);};
    const begin=BayStreetRaster.prototype.begin;
    BayStreetRaster.prototype.begin=function(...args){
      if(q.done)return begin.apply(this,args);
      const oldImage=this.image,oldDepth=this.depth,r=begin.apply(this,args);
      if(this===view.streetRaster&&(oldImage!==this.image||oldDepth!==this.depth)){
        const m=mark("allocation");q.changes.push([m.startTime,this.width,this.height,oldImage!==this.image,oldDepth!==this.depth]);
      }
      return r;
    };
    let models=view.models.size,raster=view.streetRaster;
    const basis=()=>[view.models.size,view.streetRaster?.width,view.streetRaster?.height,view.frameFit];
    q.initial=basis();
    BayFrameCheck.prototype.frame=function(now,p){
      if(this.run?.id==="Street drive"&&!q.done){
        if(!q.rows.length){q.mark=mark("diag-start").startTime;}
        if(now-(q.rows[0]?.raf??now)>=4000){mark("diag-end");q.done=true;removeEventListener("keydown",key,true);q.final=basis();oceanTraceComplete("end");}
        else{
          const row={raf:now,callback:performance.now(),x:p.x,z:p.z};
          if(models!==view.models.size||raster!==view.streetRaster){
            q.changes.push([row.callback,"models/surface",...basis(),raster!==view.streetRaster]);models=view.models.size;raster=view.streetRaster;
          }
          q.rows.push(row);q.last=row;
        }
      }
      return frame.apply(this,arguments);
    };
    BayStreetRaster.prototype.present=function(){
      const row=q.done?null:q.last,start=row&&performance.now();const r=present.apply(this,arguments);
      if(row){row.after=performance.now();row.upload=row.after-start;}return r;
    };
  })()`);
  async function stop(){
    if(stopped)return;stopped=true;
    try{
      await browser("Tracing.end");
      const stream=await Promise.race([completed,new Promise((_,reject)=>{const t=setTimeout(()=>reject(Error("Trace stream timeout")),20000);t.unref();})]);
      const fd=fs.openSync(root,"w"),limit=32*1024*1024;let size=0;
      try{for(;;){
        const chunk=await browser("IO.read",{handle:stream,size:262144}),bytes=Buffer.from(chunk.data,chunk.base64Encoded?"base64":"utf8");
        size+=bytes.length;assert(size<=limit,"Trace exceeds the compressed size budget");fs.writeSync(fd,bytes);if(chunk.eof)break;
      }}finally{fs.closeSync(fd);await browser("IO.close",{handle:stream});}
      const samples=await js("({mark:oceanTrace.mark,done:oceanTrace.done,rows:oceanTrace.rows,changes:oceanTrace.changes,initial:oceanTrace.initial,final:oceanTrace.final})");
      assert(samples.done&&samples.rows.length>30,"Did not capture a complete four-second drive");
      fs.writeFileSync(framesFile,JSON.stringify(samples));console.log("TRACE collected",samples.rows.length,"frames and",size,"compressed bytes");finish();
    }catch(error){rejectFinish(error);}
  }
  globalThis.oceanTraceEvent=msg=>{
    if(msg.method==="Tracing.tracingComplete")complete(msg.params.stream);
    if(msg.method==="Runtime.bindingCalled"&&msg.params.name==="oceanTraceComplete")void stop();
  };
  await browser("Tracing.start",{transferMode:"ReturnAsStream",streamCompression:"gzip",traceConfig:{
    recordMode:"recordUntilFull",traceBufferSizeInKb:65536,includedCategories:["toplevel","devtools.timeline","disabled-by-default-devtools.timeline","blink.user_timing","cc","viz","gpu","gpu.service","renderer.scheduler","v8","v8.execute","v8.compile","disabled-by-default-v8.gc","ipc","mojom","sequence_manager"]
  }});
  const timeout=setTimeout(()=>void stop(),18000);timeout.unref();
  return {result};
}
if(require.main===module&&process.argv.includes("--install"))install();
module.exports={arm};
