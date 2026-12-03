function observe() {
  const totals=window.actorPlanTiming={staged:false,opening:[],world:[],game:[]};
  const request=window.requestAnimationFrame;
  let tick,trackedTick,opening,driving=false,worldAt,gameAt,raster;
  window.requestAnimationFrame=function(fn){
    if(fn.name!=="tick")return request.call(window,fn);
    if(!tick){
      tick=fn;
      trackedTick=function(stamp){
        if(!totals.staged||totals.opening.length>=8)return tick(stamp);
        const start=performance.now();opening={plans:0,skinMs:0,registered:0};
        try{return tick(stamp);} finally {
          opening.tickMs=performance.now()-start;totals.opening.push(opening);opening=null;
        }
      };
    }
    return request.call(window,trackedTick);
  };
  const plans=BayPlayerMesh.prototype.skinPlan;
  BayPlayerMesh.prototype.skinPlan=function(){
    const old=this.skinMap;
    if(!opening||old?.rest===this.rest&&old.bindings===this.bindings&&old.count===this.bindings.length)
      return plans.apply(this,arguments);
    const start=performance.now(),result=plans.apply(this,arguments);
    opening.plans++;opening.skinMs+=performance.now()-start;return result;
  };
  const frame=BayFrameCheck.prototype.frame,add=BayView.prototype.add;
  BayFrameCheck.prototype.frame=function(...args){
    driving=this.run?.id==="Street drive";
    if(driving){gameAt=performance.now();worldAt=null;if(opening)opening.checked=true;}
    return frame.apply(this,args);
  };
  BayView.prototype.add=function(){if(opening)opening.registered++;return add.apply(this,arguments);};
  const begin=BayView.prototype.begin,present=BayStreetRaster.prototype.present;
  BayView.prototype.begin=function(...args){
    const t = (driving||opening) && performance.now(),result=begin.apply(this,args);
    if((driving||opening)&&this.rasterActive&&this.rasterDisplayed){
      worldAt=t; raster=this.streetRaster;if(opening)opening.worldStart=t;
    }
    return result;
  };
  BayStreetRaster.prototype.present=function(){
    const result=present.apply(this,arguments);
    if(this===raster && (driving||opening)){
      const now=performance.now();
      if(opening&&opening.worldStart!=null){opening.worldMs=now-opening.worldStart;delete opening.worldStart;}
      if(driving&&worldAt!=null){totals.world.push(now-worldAt);totals.game.push(now-gameAt);driving=false;}
    }
    return result;
  };
}
async function install(js){await js("("+observe.toString()+")();true");}
async function read(js){
  const totals=await js("actorPlanTiming");
  const stats=a=>{
    a.sort((x,y)=>x-y);
    if(a.length<1200)throw Error("Too few measured driving frames");
    return {frames:a.length,mean:a.reduce((n,v)=>n+v,0)/a.length,median:a[Math.ceil(.5*a.length)-1],p95:a[Math.ceil(.95*a.length)-1]};
  };
  const opening=totals.opening.filter(row=>row.worldMs!=null);
  if(!opening.length||!opening.some(row=>row.checked)||!opening.some(row=>row.plans))throw Error("Did not observe the onset of the drive");
  return {opening,world:stats(totals.world),game:stats(totals.game)};
}
module.exports={install,read};
