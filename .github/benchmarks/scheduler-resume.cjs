const assert=require("node:assert/strict");
const fs=require("node:fs");
const {spawn}=require("node:child_process");
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));

module.exports=async function schedulerResume(controls){
  const {send,js,tap,waitFor}=controls;
  const measured=new Error("Ordinary resume complete");
  const drivePath=require.resolve("./drive.cjs"),drive=require(drivePath);
  require.cache[drivePath].exports=args=>drive({...args,tap:async code=>{
    if(code!=="Escape")return tap(code);
    const {processInfo}=await send("SystemInfo.getProcessInfo",{},"");
    const chrome=processInfo.filter(p=>["gpu","renderer","browser"].includes(p.type.toLowerCase()));
    const sampler=spawn("python3",["baseline-release/.github/benchmarks/sample-scheduler.py",JSON.stringify(chrome)],{stdio:["pipe","pipe","inherit"]});
    const ended=new Promise((resolve,reject)=>{sampler.on("error",reject);sampler.once("close",resolve);});
    try{
      await new Promise((resolve,reject)=>{sampler.stdout.once("data",resolve);sampler.once("exit",()=>reject(Error("Sampler failed to start")));});
      await send("Tracing.start",{categories:"toplevel,devtools.timeline,blink.user_timing,gpu,cc,viz,disabled-by-default-gpu.service",transferMode:"ReturnAsStream"});
      const alignment=[];
      async function mark(name){
        const before=Number(process.hrtime.bigint()/1000n);
        await js("performance.mark("+JSON.stringify(name)+");true");
        alignment.push({name,before,after:Number(process.hrtime.bigint()/1000n)});
      }
      await mark("clock-start");
      await tap("Escape");
      await waitFor("document.activeElement.matches('.resume-game')");
      await js(`window.frameSeries=[];function record(t){frameSeries.push({t,now:performance.now()});requestAnimationFrame(record);}
        requestAnimationFrame(record);
        addEventListener('keydown',function resumed(e){if(e.code!=='Escape')return;
          removeEventListener('keydown',resumed,true);performance.mark('resume-input');},true);true`);
      await sleep(550);
      await mark("ordinary-resume");
      await tap("Escape");
      await waitFor("document.getElementById('panel').hidden");
      const at=await js("[v.x,v.z]");
      await send("Input.dispatchKeyEvent",{type:"keyDown",code:"KeyW",key:"w",windowsVirtualKeyCode:87});
      try{await sleep(3200);}finally{await send("Input.dispatchKeyEvent",{type:"keyUp",code:"KeyW",key:"w",windowsVirtualKeyCode:87});}
      await mark("clock-end");
      const capture=await js(`({series:frameSeries,mark:performance.getEntriesByName('resume-input')[0].startTime,
        moved:Math.hypot(v.x-${at[0]},v.z-${at[1]}),audio:audioStarts,locks:cursorRequests,
        fit:getComputedStyle(document.getElementById('game')).getPropertyValue('--street-fit'),
        raster:!document.getElementById('streetRaster').hidden,paused:!document.getElementById('panel').hidden})`);
      assert(capture.moved>2&&capture.raster&&!capture.paused&&!capture.audio&&!capture.locks);
      fs.writeFileSync("alignment.json",JSON.stringify({alignment,capture,chrome}));
      await send("Tracing.end");
      for(let i=0;!global.traceStream&&i<250;i++)await sleep(40);
      assert(global.traceStream);
      const out=fs.openSync("resume-trace.json","w");
      try{let chunk;do{
        chunk=await send("IO.read",{handle:global.traceStream});
        fs.writeSync(out,Buffer.from(chunk.data,chunk.base64Encoded?"base64":"utf8"));
      }while(!chunk.eof);}finally{fs.closeSync(out);await send("IO.close",{handle:global.traceStream});}
    }finally{sampler.stdin.end();assert.equal(await ended,0);}
    throw measured;
  }});
  try{await require("./street-route.cjs")(controls);}catch(error){if(error!==measured)throw error;}
};
