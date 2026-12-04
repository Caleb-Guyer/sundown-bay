// Installed only on the Linux benchmark worker, before entering normal play.
module.exports=async function traceDrive(controls){
  await controls.js(`(()=>{
    let until=0,next=null;
    const timings=window.cityOpening={frames:[],models:[]};
    const start=BayFrameCheck.prototype.start,frame=BayFrameCheck.prototype.frame;
    BayFrameCheck.prototype.start=function(id){
      if(id==="Street drive")until=performance.now()+1700;
      return start.apply(this,arguments);
    };
    BayFrameCheck.prototype.frame=function(){
      if(until){
        if(performance.now()>until){until=0;next=null;}
        else{next={at:Math.round(performance.now()-until+1700),draw:0,city:0,begin:0,models:0,present:0};timings.frames.push(next);}
      }
      return frame.apply(this,arguments);
    };
    function measure(proto,name,field){
      const real=proto[name];
      proto[name]=function(){
        if(!next)return real.apply(this,arguments);
        const t=performance.now();
        try{return real.apply(this,arguments);}
        finally{
          const ms=performance.now()-t;next[field]+=ms;
          if(ms>1.7&&(field==="draw"||field==="models"))timings.models.push([next.at,field,arguments[0],Math.round(ms*10)/10]);
        }
      };
    }
    measure(BayView.prototype,"drawCityAndWater","city");measure(BayView.prototype,"begin","begin");
    measure(BayView.prototype,"draw","draw");measure(BayView.prototype,"add","models");
    measure(BayStreetRaster.prototype,"present","present");
  })()`);
  await require("./release-budget.cjs")(controls);
  const trace=await controls.js("cityOpening");
  console.log("PERF opening render",JSON.stringify(trace.frames.slice(0,12)));
  console.log("PERF slow draws",JSON.stringify(trace.models.sort((a,b)=>b[3]-a[3]).slice(0,18)));
};
