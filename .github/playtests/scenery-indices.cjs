module.exports=function sceneryIndexProof(view,draws,q,compare){
  const gl=view.gl,oldScale=view.scale,sampling=q.samples,one=new Uint8Array(4);
  const times=[[],[]],counts=[],runs=[],models=draws.map(([name])=>view.models.get(name));
  const walls=view.streetWalls,colorMask=gl.getParameter(gl.COLOR_WRITEMASK);
  const toggle=enabled=>{for(const model of models)model.worldSections=!!enabled;};
  const submit=(enabled,pass,cityDepth)=>()=>{
    // Isolated scenery has no wall to hide it. For the on-street pass, put
    // the identical city in depth without inflating the number of scenery pixels.
    view.streetWalls=null;
    if(cityDepth){
      q.samples=false;gl.colorMask(false,false,false,false);
      try{view.draw("city");}finally{gl.colorMask(...colorMask);}
      view.streetWalls=walls;
    }
    toggle(enabled);q.samples=true;
    const v=q.vertices||0,r=(q.ranges||0)+(q.calls||0);
    gl.finish();const t=performance.now();
    for(const args of draws)view.draw(...args);
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,one);
    if(pass)times[enabled].push(performance.now()-t);
    counts[enabled]=q.vertices-v;runs[enabled]=(q.ranges||0)+(q.calls||0)-r;
    q.samples=false;
  };
  try{
    view.scale=.64;
    for(let i=0;i<models.length;i++)if(!models[i].distanceReady)view.prepareDistanceMesh(models[i],view.cpu.get(draws[i][0]));
    const isolated=compare(view,[],submit(0,false,false),submit(1,false,false),true);
    let pixels;
    for(let i=0;i<7;i++)pixels=compare(view,[],submit(i%2,i,true),submit(1-i%2,i,true),true);
    const {x,y,z,yaw,pitch}=view.basis.camera;
    return {draws:draws.map(a=>a[0]),camera:{x,y,z,yaw,pitch,aspect:view.basis.aspect},counts,runs,
      timedMs:times.map(a=>a.sort((x,y)=>x-y)[a.length>>1]),walls:walls?.length||0,isolated,pixels};
  }finally{toggle(true);view.streetWalls=walls;gl.colorMask(...colorMask);view.scale=oldScale;q.samples=sampling;view.bound=null;}
};
