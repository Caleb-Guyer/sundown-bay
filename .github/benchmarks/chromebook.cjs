const assert=require("node:assert/strict");
const fs=require("node:fs");
const pilot=require("./ridge-pilot.cjs");
const frameWindows=require("./frame-windows.cjs");

module.exports=async function ridgeDrive({js,send,tap,waitFor,mode,asset}){
  assert.equal(mode,"street");
  console.log("PERF ridge environment",asset,await js("[innerWidth,innerHeight,navigator.hardwareConcurrency,navigator.deviceMemory,navigator.userAgent]"));
  await js(`window.ridgeQA={};
    const q=ridgeQA,houseStep=BayPalmLeague.House.prototype.step,traffic=BayLocals.animatePeople,follow=BayCamera.prototype.update;
    BayPalmLeague.House.prototype.step=function(dt,e){q.h=e.hero;q.floor=e.ground;q.car=e.driver();q.stand=e.stand;return houseStep.apply(this,arguments);};
    BayLocals.animatePeople=function(people,dt,car,cars){q.cars=cars;return traffic.apply(this,arguments);};
    BayCamera.prototype.update=function(){q.rig=this;return follow.apply(this,arguments);};
    const frame=BayFrameCheck.prototype.frame;
    BayFrameCheck.prototype.frame=function(t,p){
      if(this.run&&!q.started)q.started=t;
      if(this.run?.last!=null&&t>this.run.last&&this.run.ms+t-this.run.last>=60000){
        q.windows=(${frameWindows.toString()})([...this.run.samples,t-this.run.last]);
      }
      return frame.apply(this,arguments);
    };
    if(PerformanceObserver.supportedEntryTypes.includes("long-animation-frame"))new PerformanceObserver(list=>{
      for(const e of list.getEntries())if(q.started&&e.startTime<q.started+1900&&e.startTime+e.duration>q.started){
        const s=e.scripts.slice().sort((a,b)=>b.duration-a.duration)[0];
        (q.long??=[]).push({start:Math.round(e.startTime-q.started),ms:Math.round(e.duration),script:s?.sourceFunctionName,
          scriptMs:Math.round(s?.duration||0),render:e.renderStart?Math.round(e.startTime+e.duration-e.renderStart):0});
      }
    }).observe({type:"long-animation-frame"});true`);
  await waitFor("q.h&&q.cars&&q.rig");
  await js(`q.ride=q.cars.find(v=>v.garageKey==="coupe@149.00,-22.80");
    const start=BayCut.keys[1];Object.assign(q.ride,{x:start.x+2.5,z:start.z+8,yaw:0});BayDriving.settle(q.ride);
    Object.assign(q.h,q.stand(q.ride,-1));q.h.y=q.floor(q.h.x,q.h.z);q.rig.reset(q.h,0);true`);
  await tap("KeyE");await waitFor("q.car===q.ride",12000);
  await tap("KeyJ");await waitFor("!!document.querySelector('.atlas-county')");
  await js(`{const s=document.querySelector(".atlas-county");s.value="quarry-sheds";s.dispatchEvent(new Event("change"));}`);
  await tap("KeyJ");await waitFor("document.querySelector('#roadTurn').textContent.includes('Quarry Switchbacks')");
  const paused=!fs.existsSync(".github/benchmarks/continuous-drive");
  await js(`const route=id=>BayCut.routes.find(r=>r.id===id).points;
    const ridge=route("ridge"),mesa=route("mesa"),quarry=route("quarry");
    const line=BayCab.track([{x:q.ride.x,z:q.ride.z},...ridge.slice(1,9),...mesa.slice(1),...quarry.slice(1,5),{x:150,z:631}]);
    const target={x:150,z:631},pedals=new Set(),drive=(${pilot.toString()});
    Object.assign(q,{maxY:0,minY:Infinity,maxZ:q.car.z,minX:q.car.x,paints:0,turns:0,off:0,travel:0});
    let prev={x:q.car.x,z:q.car.z};
    function press(wanted){
      for(const code of [...pedals])if(!wanted.includes(code)){dispatchEvent(new KeyboardEvent("keyup",{code}));pedals.delete(code);}
      for(const code of wanted)if(!pedals.has(code)){dispatchEvent(new KeyboardEvent("keydown",{code}));pedals.add(code);}
    }
    const timer=new BayFrameCheck();
    function followRoad(t){
      if(q.stop||!q.car){press([]);return;}
      if(!q.paints)q.firstDelay=performance.now()-q.request;
      const canvas=document.querySelector("#streetRaster");
      const result=timer.frame(t,q.car,canvas.width,canvas.height);
      if(result){q.score=result;q.stop=true;press([]);return;}
      const v=q.car,ground=q.floor(v.x,v.z),keys=drive(v,line,target,true,[],false,{straight:12,curve:7.5,bend:2.7});
      q.maxY=Math.max(q.maxY,ground);q.minY=Math.min(q.minY,ground);q.maxZ=Math.max(q.maxZ,v.z);q.minX=Math.min(q.minX,v.x);
      q.travel+=Math.hypot(v.x-prev.x,v.z-prev.z);prev={x:v.x,z:v.z};q.paints++;
      if(keys.includes("KeyA")||keys.includes("KeyD"))q.turns++;
      if(v.z>548&&v.x<49&&/Turn around|County Line|Lantern Ridge Road|Quarry Switchbacks/.test(document.querySelector("#roadTurn").textContent))q.rerouted=true;
      if(v.z<414||BayCut.nearest(v.x,v.z).d>8)q.off++;
      press(keys.includes("park")?[]:keys);requestAnimationFrame(followRoad);
    }
    q.go=(paused)=>{
      q.request=performance.now();
      if(paused){for(const type of ["keydown","keyup"])dispatchEvent(new KeyboardEvent(type,{code:"Escape",key:"Escape"}));}
      if(!document.getElementById("panel").hidden)throw Error("The drive must start in free roam");
      timer.start("Street drive","Street CPU raster");requestAnimationFrame(followRoad);
    };true`);
  await new Promise(resolve=>setTimeout(resolve,1500));
  if(paused){await tap("Escape");await waitFor("!document.querySelector('#panel').hidden");}
  await new Promise(resolve=>setTimeout(resolve,1500));
  await js("q.go("+paused+");true");
  const result="q.score";
  try{await waitFor(result,100000);}
  finally{await js("q.stop=true;true");}
  const performance=await js(result),route=await js(`({distance:q.travel,low:q.minY,crest:q.maxY,z:q.maxZ,x:q.minX,steeringFrames:q.turns,frames:q.paints,offRoad:q.off,rolling:q.windows,position:[q.car.x,q.car.z],activeStreetRaster:!document.querySelector("#streetRaster").hidden,overhead:!document.querySelector("#overhead").hidden})`);
  console.log("PERF ridge minute",asset,JSON.stringify(performance));
  console.log("PERF ridge journey",JSON.stringify(route));
  console.log("PERF ridge opening",await js("JSON.stringify(q.long||[])"));
  console.log("PERF release comparison",JSON.stringify({paused,firstInputMs:await js("q.firstDelay"),fps:performance.fps,
    p95:performance.p95,weakest:route.rolling.rollingLow,firstWindow:route.rolling.worstStartMs,metres:performance.metres}));
  const {data}=await send("Page.captureScreenshot",{format:"jpeg",quality:83});
  fs.writeFileSync("ridge-drive.jpg",Buffer.from(data,"base64"));
  assert(performance.seconds>=60&&performance.metres>250&&route.crest-route.low>24&&route.steeringFrames>10&&route.offRoad<route.frames*.035);
  assert(!route.overhead&&route.activeStreetRaster&&await js("q.rerouted===true"));
  console.log("PERF ridge budget",performance.p95<=33.4&&route.rolling.rollingLow>=30?"met":"missed");
};
