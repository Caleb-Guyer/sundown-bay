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
  // Remove timing instrumentation before the measured walk, drive and pursuit.
  await js("streetProbe.undo.forEach(restore=>restore())");
  await require("./street-route.cjs")(controls);
};
