const fs=require("node:fs");
const assert=require("node:assert/strict");
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));

module.exports=async function traceResume(controls){
  const {send,js,tap}=controls;
  const measured=new Error("Both driving transitions measured");
  if(fs.existsSync(".github/benchmarks/hud-layer")){
    await js(`(()=>{const style=document.createElement("style");style.textContent=".budget-street #hud{will-change:transform}";document.head.append(style);})()`);
  }
  const drivePath=require.resolve("./drive.cjs"),drive=require(drivePath);
  require.cache[drivePath].exports=async args=>{
    let recording=false,ordinary=false;
    const pause=async code=>{
      if(code==="Escape"&&!recording){
        recording=true;
        await send("Tracing.start",{categories:"toplevel,devtools.timeline,blink.user_timing,gpu,cc,viz,blink,skia,disabled-by-default-skia,disabled-by-default-gpu.service",transferMode:"ReturnAsStream"});
        await js(`(()=>{window.resumeGaps=[];let lastResumeFrame=0;
          const latest=new Map();
          window.resumeSurfaces=[];
          function recordFrame(t){
            const ids=["tireHaze","driverGlass","rain","maraFinder","context","speech","toast","speed","tireCall","targetTag","objective"];
            for(const id of ids){const el=document.getElementById(id),v=el.hidden?"hidden":el.tagName==="CANVAS"?el.width+"x"+el.height:el.textContent.slice(0,55);
              if(latest.get(id)!==v){resumeSurfaces.push([Math.round(t),id,v]);latest.set(id,v);}}
          }
          function resumeFrame(t){const gap=t-lastResumeFrame;if(lastResumeFrame&&gap>70){
            const name="gap "+Math.round(gap)+" at "+Math.round(t);
            performance.mark(name);resumeGaps.push([name,t-gap,t]);}
            recordFrame(t);lastResumeFrame=t;requestAnimationFrame(resumeFrame);}requestAnimationFrame(resumeFrame);
          performance.mark("ordinary pause");})()`);
        await tap(code);
        await delay(500);
        await js('performance.mark("ordinary resume");true');await tap(code);
        await controls.waitFor("document.getElementById('panel').hidden");
        await send("Input.dispatchKeyEvent",{type:"keyDown",code:"KeyW",key:"w",windowsVirtualKeyCode:87});
        await delay(1800);
        await send("Input.dispatchKeyEvent",{type:"keyUp",code:"KeyW",key:"w",windowsVirtualKeyCode:87});
        ordinary=true;
        await js('performance.mark("measured pause");true');
      }
      return tap(code);
    };
    const evaluate=async exp=>{
      if(ordinary&&exp.includes("One-minute frame check")){
        ordinary=false;await js('performance.mark("measured resume");true');
      }
      return js(exp);
    };
    const wait=async(exp,timeout)=>{
      if(recording&&exp.includes("pair.lost||Boolean")){
        await delay(2200);
        await js('performance.mark("end drive opening");true');
        await send("Tracing.end");
        for(let i=0;!global.traceStream&&i<250;i++)await delay(40);
        assert(global.traceStream);
        const out=fs.openSync("resume-trace.json","w");
        try{let chunk;do{
          chunk=await send("IO.read",{handle:global.traceStream});
          fs.writeSync(out,Buffer.from(chunk.data,chunk.base64Encoded?"base64":"utf8"));
        }while(!chunk.eof);}finally{fs.closeSync(out);await send("IO.close",{handle:global.traceStream});}
        console.log("PERF opening gaps",JSON.stringify(await js("resumeGaps")));
        for(const row of await js("resumeSurfaces.slice(-90)"))console.log("PERF drive surface",JSON.stringify(row));
        throw measured;
      }
      return controls.waitFor(exp,timeout);
    };
    return drive({...args,js:evaluate,tap:pause,waitFor:wait});
  };
  try{await require("./street-measure.cjs")(controls);}catch(error){if(error!==measured)throw error;}
};
