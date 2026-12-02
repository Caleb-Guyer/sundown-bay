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
  const {js,waitFor,mode}=api;assert.equal(mode,"overhead");
  const drive=replay(api);drive.catch(()=>{});
  await Promise.race([waitFor("window.pair?.history?.at(-1)?.[0]>=8",65000),drive.then(()=>{throw Error("Drive ended before trace");})]);
  await js("("+instrument.toString()+")()");
  await js("overheadTrace.on=true");
  await waitFor("overheadTrace.done",25000);
  const rows=await js("overheadTrace.rows");
  fs.writeFileSync(path.join(process.env.RUNNER_TEMP,"overhead-frames.json"),JSON.stringify(rows));
  assert(rows.length>85&&rows.every(r=>r.draws===1&&r.sceneCount===1&&r.world>=r.start&&r.end>=r.world));
  console.log("12-second trace",rows.length,"complete game ticks");
  return await drive;
};
