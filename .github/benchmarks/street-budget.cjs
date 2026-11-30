const fs=require("node:fs");
module.exports=async function streetBudget(controls){
  const {js,send,waitFor}=controls;
  await js(`window.streetProbe={calls:0,triangles:0,frames:0,cost:{},undo:[]};
    for(const key of ["begin","drawCityAndWater","drawOpaque"]){
      const original=BayView.prototype[key];
      streetProbe.undo.push(()=>BayView.prototype[key]=original);
      BayView.prototype[key]=function(...args){
        const start=performance.now();
        try{return original.apply(this,args);}finally{
          if(key==="begin"){streetProbe.view=this;streetProbe.frames++;}
          streetProbe.cost[key]=(streetProbe.cost[key]||0)+performance.now()-start;
        }
      };
    }
    for(const key of ["drawArrays","drawElements"]){
      const original=WebGLRenderingContext.prototype[key];
      streetProbe.undo.push(()=>WebGLRenderingContext.prototype[key]=original);
      WebGLRenderingContext.prototype[key]=function(...args){
        streetProbe.calls++;streetProbe.triangles+=(key==="drawArrays"?args[2]:args[1])/3;
        return original.apply(this,args);
      };
    }true`);
  await waitFor("streetProbe.frames>=24",30000);
  console.log("PERF Street submission",await js(`JSON.stringify({frames:streetProbe.frames,calls:streetProbe.calls/streetProbe.frames,
    triangles:streetProbe.triangles/streetProbe.frames,raster:!!streetProbe.view?.rasterActive,ms:Object.fromEntries(Object.entries(streetProbe.cost).map(([k,n])=>[k,n/streetProbe.frames]))})`));
  const shot=await send("Page.captureScreenshot",{format:"jpeg",quality:90});
  fs.writeFileSync("street-budget.jpg",Buffer.from(shot.data,"base64"));
  if(await js("!!streetProbe.view?.rasterActive")){
    // Isolate scene shading, canvas presentation and HUD compositing before timing live play.
    await js(`void (async()=>{
      const surface=document.getElementById("streetRaster"),hud=document.getElementById("hud"),game=document.getElementById("game");
      const raster=streetProbe.view.raster,present=raster.present,results={};
      try{
        for(const stage of ["normal","layered","no HUD","no present","hidden"]){
          surface.style.willChange=stage==="layered"?"transform":"";
          hud.style.willChange=stage==="layered"?"transform":"";
          hud.style.visibility=stage==="no HUD"?"hidden":"";
          raster.present=stage==="no present"?()=>{}:present;
          game.style.visibility=stage==="hidden"?"hidden":"";
          const start=performance.now();let frames=0;
          await new Promise(done=>requestAnimationFrame(function sample(t){frames++;if(t-start<1600)requestAnimationFrame(sample);else done();}));
          results[stage]=Math.round(frames*1000/(performance.now()-start)*10)/10;
        }
      }finally{surface.style.willChange=hud.style.willChange=hud.style.visibility=game.style.visibility="";raster.present=present;}
      streetProbe.presentation=results;
    })()`);
    await waitFor("!!streetProbe.presentation",20000);
    console.log("PERF Street presentation",JSON.stringify(await js("streetProbe.presentation")));
    await send("Profiler.enable");await send("Profiler.start");
    await js("streetProbe.frames=0;streetProbe.start=performance.now()");
    await waitFor("streetProbe.frames>=10&&performance.now()-streetProbe.start>2400");
    const {profile}=await send("Profiler.stop");await send("Profiler.disable");
    const samples=new Map(),nodes=new Map(profile.nodes.map(n=>[n.id,n]));
    profile.samples.forEach((id,i)=>{const name=nodes.get(id).callFrame.functionName||"(anonymous)";
      samples.set(name,(samples.get(name)||0)+profile.timeDeltas[i]);});
    console.log("PERF Street CPU profile",JSON.stringify([...samples].sort((a,b)=>b[1]-a[1]).slice(0,18).map(([name,us])=>[name,Math.round(us/1000)])));
  }
  // Remove timing instrumentation before the measured walk, drive and pursuit.
  await js("streetProbe.undo.forEach(restore=>restore())");
  await require("./street-route.cjs")(controls);
};
