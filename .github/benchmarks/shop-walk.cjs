const assert=require("node:assert/strict");
const frameWindows=require("./frame-windows.cjs");

module.exports=async function shopWalk({js,tap,waitFor,mode,asset}){
  assert.equal(mode,"street");
  await js(`window.shopTiming={stalls:[],longFrames:[]};const q=shopTiming,follow=BayCamera.prototype.update,sample=BayFrameCheck.prototype.frame;
    function keepLongest(list,record){list.push(record);list.sort((a,b)=>b.ms-a.ms);if(list.length>5)list.pop();}
    BayCamera.prototype.update=function(cam,subject){q.h=subject;q.rig=this;return follow.apply(this,arguments);};
    const begin=BayView.prototype.begin,present=BayStreetRaster.prototype.present;
    BayView.prototype.begin=function(){q.worldAt=performance.now();const result=begin.apply(this,arguments);
      if(this.rasterActive&&this.rasterDisplayed)q.surface=this.streetRaster;return result;};
    BayStreetRaster.prototype.present=function(){const result=present.apply(this,arguments);
      if(this===q.surface)q.presentAt=performance.now();return result;};
    if(PerformanceObserver.supportedEntryTypes.includes("long-animation-frame"))new PerformanceObserver(list=>{
      for(const e of list.getEntries())if(q.start&&e.startTime>=q.start&&e.startTime-q.start<60000){
        const longest=e.scripts.reduce((a,b)=>!a||b.duration>a.duration?b:a,null);
        keepLongest(q.longFrames,{at:Math.round(e.startTime-q.start),ms:Math.round(e.duration),script:longest?.sourceFunctionName,
          scriptMs:Math.round(longest?.duration||0),renderTail:e.renderStart?Math.round(e.startTime+e.duration-e.renderStart):null});
      }
    }).observe({type:"long-animation-frame"});
    BayFrameCheck.prototype.frame=function(t){const r=this.run;
      const now=performance.now();
      if(r&&!q.start)q.start=t;
      if(r?.last!=null&&t-r.last>40&&q.presentAt>=q.tickAt){
        keepLongest(q.stalls,{at:Math.round(r.ms),ms:Math.round(t-r.last),x:+q.h.x.toFixed(2),z:+q.h.z.toFixed(2),
          indoors:BaySolsChair.inside(q.h),yaw:+q.rig.yaw.toFixed(2),gameToPresent:Math.round(q.presentAt-q.tickAt),
          rendering:Math.round(q.presentAt-q.worldAt),afterPresent:Math.round(now-q.presentAt),betweenCallbacks:Math.round(now-q.tickAt)});
      }
      q.tickAt=now;
      if(r?.last!=null&&r.ms+t-r.last>=60000)q.rolling=(${frameWindows.toString()})([...r.samples,t-r.last]);
      return sample.apply(this,arguments);};true`);
  await waitFor("q.h&&q.rig");
  await js("Object.assign(q.h,{x:84.25,y:0,z:-94.2,yaw:Math.PI/2});q.rig.reset(q.h,Math.PI/2);true");
  await tap("Escape");await waitFor("!document.querySelector('#panel').hidden");
  await js(`const track=[BaySolsChair.cameraMark,{x:84.25,z:-94.2}];let goal=0,walking=false;
    q.cuts=q.exits=q.frames=0;
    function step(t){
      if(q.stop){if(walking)dispatchEvent(new KeyboardEvent("keyup",{code:"KeyW"}));return;}
      if(document.querySelector("#panel").hidden){
        const p=q.h,dst=track[goal],dx=dst.x-p.x,dz=dst.z-p.z,at=Math.hypot(dx,dz)<.21;
        q.frames++;if(at){if(goal)q.exits++;else q.cuts++;goal=1-goal;}
        const bearing=Math.atan2(dx,dz),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
        const turn=wrap(bearing-q.rig.wantedYaw);
        q.rig.orbit(Math.max(-29,Math.min(29,turn/.00325)),0,t/1000);
        const move=!at&&Math.abs(wrap(bearing-q.rig.yaw))<.065;
        if(move!==walking){dispatchEvent(new KeyboardEvent(move?"keydown":"keyup",{code:"KeyW"}));walking=move;}
      }
      requestAnimationFrame(step);
    }requestAnimationFrame(step);true`);
  await js("Array.from(document.querySelectorAll('#panelBody button')).find(b=>b.innerText.includes('One-minute frame check')).click()");
  const result="JSON.parse(localStorage.getItem('sundownBay.frameCheck.v1')||'{}')['Street walk']";
  try{await waitFor(result,100000);}finally{await js("q.stop=true;true");}
  const row=await js(result),path=await js("({entries:q.cuts,exits:q.exits,rolling:q.rolling,street:!document.querySelector('#streetRaster').hidden})");
  console.log("PERF shop walk",asset,JSON.stringify(row));console.log("PERF shop route",JSON.stringify(path));
  console.log("PERF shop frame timings",JSON.stringify(await js("({stalls:q.stalls,longFrames:q.longFrames})")));
  assert(row.seconds>=60&&row.metres>=35&&path.entries>=3&&path.exits>=3&&path.street);
  assert(row.p95<=33.4&&path.rolling.rollingLow>=30,"Shop walk missed the Street budget");
};
