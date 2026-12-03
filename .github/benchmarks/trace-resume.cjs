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
        await send("Profiler.enable");await send("Profiler.setSamplingInterval",{interval:500});await send("Profiler.start");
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
        const {profile}=await send("Profiler.stop");
        const marks=await js('performance.getEntriesByType("mark").filter(x=>x.name.includes("resume")||x.name==="end drive opening").map(x=>[x.name,x.startTime])');
        const sync=await js("performance.now()");
        // Both the profile and the page use the same monotonic clock with different origins.
        const cut=profile.endTime/1000-sync;
        const nodes=new Map(profile.nodes.map(n=>[n.id,n])),parents=new Map();
        for(const n of profile.nodes)for(const child of n.children||[])parents.set(child,n.id);
        for(const name of ["ordinary resume","measured resume"]){
          const marker=marks.find(m=>m[0]===name);
          if(!marker)continue;
          let time=profile.startTime/1000;const costs=new Map(),stacks=new Map();
          for(let i=0;i<profile.samples.length;i++){
            const delta=profile.timeDeltas[i]/1000;time+=delta;const offset=time-cut-marker[1];
            if(offset<0||offset>1300)continue;
            const frames=[];let id=profile.samples[i];
            while(id){
              const f=nodes.get(id).callFrame;
              if(f.url.includes("sundown.js"))frames.push((f.functionName||"<anonymous>")+"@"+f.lineNumber);
              id=parents.get(id);
            }
            if(!frames.length)continue;
            const root=frames.slice(0,6).join(" < ");
            costs.set(frames[0],(costs.get(frames[0])||0)+delta);stacks.set(root,(stacks.get(root)||0)+delta);
          }
          for(const [label,rows] of [["functions",costs],["stacks",stacks]])
            console.log("PERF opening samples",name,label,JSON.stringify([...rows].sort((a,b)=>b[1]-a[1]).slice(0,15).map(([s,t])=>[s,Math.round(t)])));
        }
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
