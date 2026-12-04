const assert=require("node:assert/strict");
const fs=require("node:fs");
const frameWindows=require("./frame-windows.cjs");

module.exports=async function lookoutWalk({js,send,tap,waitFor,mode,asset}){
  assert.equal(mode,"street");
  await js(`window.watchQA={};const q=watchQA,follow=BayCamera.prototype.update,walk=BayRooftops.Traversal.prototype.step;
    BayCamera.prototype.update=function(){q.rig=this;return follow.apply(this,arguments);};
    BayRooftops.Traversal.prototype.step=function(dt,hero){q.h=hero;q.roof=this;return walk.apply(this,arguments);};
    const sample=BayFrameCheck.prototype.frame;
    BayFrameCheck.prototype.frame=function(t){
      if(this.run&&!q.started)q.started=t;
      if(q.started&&t-q.started<1800){
        (q.opening??=[]).push({at:Math.round(t-q.started),delay:Math.round(performance.now()-t),work:q.cost||{}});
        q.cost={};
      }
      if(this.run?.last!=null&&t>this.run.last&&this.run.ms+t-this.run.last>=60000)
        q.windows=(${frameWindows.toString()})([...this.run.samples,t-this.run.last]);
      return sample.apply(this,arguments);
    };
    for(const [o,k] of [[BayNorthCounty,"world"],[BayNorthCounty,"floor"],[BayView.prototype,"begin"],[BayStreetRaster.prototype,"present"]]){
      const real=o[k];o[k]=function(...xs){
        if(!q.started||performance.now()-q.started>1900)return real.apply(this,xs);
        const t=performance.now();try{return real.apply(this,xs);}finally{
          const cost=q.cost??={};cost[k]=(cost[k]||0)+performance.now()-t;
        }
      };
    }
    if(PerformanceObserver.supportedEntryTypes.includes("long-animation-frame"))new PerformanceObserver(list=>{
      for(const e of list.getEntries())if(q.started&&e.startTime<q.started+1900&&e.startTime+e.duration>q.started){
        const heaviest=e.scripts.slice().sort((a,b)=>b.duration-a.duration)[0];
        (q.long??=[]).push({start:Math.round(e.startTime-q.started),ms:Math.round(e.duration),script:heaviest?.sourceFunctionName,
          scriptMs:Math.round(heaviest?.duration||0),allScriptsMs:Math.round(e.scripts.reduce((n,s)=>n+s.duration,0)),
          blockingMs:Math.round(e.blockingDuration),render:e.renderStart?Math.round(e.startTime+e.duration-e.renderStart):0});
      }
    }).observe({type:"long-animation-frame"});true`);
  await waitFor("q.h&&q.rig&&q.roof");
  await js(`const lot=BayNorthCounty.pullOffs[1][3];Object.assign(q.h,lot,{y:BayNorthCounty.floor(lot.x,lot.z),yaw:0});q.rig.reset(q.h,0);true`);
  await tap("Escape");await waitFor("!document.querySelector('#panel').hidden");
  await js(`const controls=new Set(),l=BayRidgeWatch.ladder,approach=[[47.6,953.3],[l.x,l.z]],deck=[[51,955.4],[53.3,956.9],[53.8,957.2],[50.6,956.9],[l.topX,l.z]],back=[[47.5,953.3],[40,950.3]];
    Object.assign(q,{stage:"approach",i:0,climbs:0,returns:0,frames:0,turns:0,travel:0,minY:q.h.y,maxY:q.h.y});
    let previous={x:q.h.x,z:q.h.z};
    function key(type,code){dispatchEvent(new KeyboardEvent(type,{code}));}
    function hold(code){
      for(const k of controls)if(k!==code){key("keyup",k);controls.delete(k);}
      if(code&&!controls.has(code)){key("keydown",code);controls.add(code);}
    }
    function phase(next){hold(null);q.stage=next;q.i=0;}
    function pace(points,next){
      const [x,z]=points[q.i],dx=x-q.h.x,dz=z-q.h.z;
      if(Math.hypot(dx,dz)<.38){hold(null);q.turns++;if(++q.i===points.length)phase(next);return;}
      q.rig.yaw=q.rig.wantedYaw=Math.atan2(dx,dz);hold("KeyW");
    }
    function act(){
      if(q.stop){hold(null);return;}
      q.frames++;q.travel+=Math.hypot(q.h.x-previous.x,q.h.z-previous.z);previous={x:q.h.x,z:q.h.z};
      q.minY=Math.min(q.minY,q.h.y);q.maxY=Math.max(q.maxY,q.h.y);
      if(q.stage==="approach")pace(approach,"mount");
      else if(q.stage==="deck")pace(deck,"descend");
      else if(q.stage==="back")pace(back,"approach");
      else if(q.stage==="mount"||q.stage==="descend"){
        if(q.roof.ladderAt(q.h)){key("keydown","KeyF");key("keyup","KeyF");
          if(q.roof.action?.kind==="ladder")phase(q.stage==="mount"?"up":"down");}
      }else if(q.stage==="up"){
        if(q.roof.level==="lookout"){q.climbs++;phase("deck");}else hold("KeyW");
      }else if(q.stage==="down"){
        if(!q.roof.raised){q.returns++;phase("back");}else hold("KeyS");
      }
      requestAnimationFrame(act);
    }q.act=act;true`);
  // Install the keyboard driver while paused. Its setup must not occupy the
  // first second of play. The clock still includes every frame from resuming.
  await js("Array.from(document.querySelectorAll('#panelBody button')).find(b=>b.innerText.includes('One-minute frame check')).click();requestAnimationFrame(q.act);true");
  const result="JSON.parse(localStorage.getItem('sundownBay.frameCheck.v1')||'{}')['Street walk']";
  try{await waitFor(result,100000);}catch(error){
    console.log("PERF incomplete lookout walk",await js("({stage:q.stage,climbs:q.climbs,returns:q.returns,travel:q.travel,position:[q.h.x,q.h.y,q.h.z],level:q.roof.level,action:q.roof.action?.kind,mode:document.querySelector('#mode').textContent,panel:document.querySelector('#panel').hidden})"));
    throw error;
  }finally{await js("q.stop=true;true");}
  const timing=await js(result),path=await js("({stage:q.stage,climbs:q.climbs,returns:q.returns,distance:q.travel,turns:q.turns,rise:q.maxY-q.minY,rolling:q.windows,street:!document.querySelector('#streetRaster').hidden,overhead:!document.querySelector('#overhead').hidden})");
  console.log("PERF lookout minute",asset,JSON.stringify(timing));
  console.log("PERF lookout path",JSON.stringify(path));
  console.log("PERF lookout opening",await js("JSON.stringify(q.opening.filter((p,i,a)=>i<3||i&&p.at-a[i-1].at>42).slice(0,12))"));
  console.log("PERF lookout long frames",await js("JSON.stringify(q.long||[])"));
  const {data}=await send("Page.captureScreenshot",{format:"jpeg",quality:86});fs.writeFileSync("lookout-walk.jpg",Buffer.from(data,"base64"));
  assert(timing.seconds>=60&&path.climbs>=1&&path.returns>=1&&path.rise>6&&path.distance>35&&path.turns>=10&&path.street&&!path.overhead);
  assert(timing.p95<=33.4&&path.rolling.rollingLow>=30,"Missed the Street frame-time budget");
};
