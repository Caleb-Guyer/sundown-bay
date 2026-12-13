const assert=require("node:assert/strict");

module.exports=async function chromebook({js,send,tap,waitFor,mode,asset}){
  const view=mode==="street"?"Street":"Overhead";
  console.log("PERF constrained browser",asset,await js("[innerWidth,innerHeight,navigator.hardwareConcurrency,navigator.deviceMemory]"));
  if(mode==="overhead"){
    await waitFor("BayPlanArt.shell.size>=15&&BayPlanArt.wash.size>=7&&BayPlanArt.camera[1]?.naturalWidth>0");
    assert.deepEqual(await js("[navigator.hardwareConcurrency,navigator.deviceMemory]"),[2,4]);
  }
  await js(`window.walkTest={windows:{}};
    const frameWindows=(${require("./frame-windows.cjs").toString()});
    const recordFrame=BayFrameCheck.prototype.frame;
    BayFrameCheck.prototype.frame=function(now){
      const run=this.run;
      if(run?.last!=null && now>run.last && run.ms+(now-run.last)>=60000){
        const intervals=[...run.samples,now-run.last];
        walkTest.windows[run.id]=frameWindows(intervals);
      }
      return recordFrame.apply(this,arguments);
    };
    const beatStep=BayOceanBeat.Round.prototype.step;
    BayOceanBeat.Round.prototype.step=function(dt,e){walkTest.beat=e;return beatStep.apply(this,arguments);};
    const rescueStep=BayRescue.Service.prototype.step;
    BayRescue.Service.prototype.step=function(dt,e){walkTest.hero=e.hero;return rescueStep.apply(this,arguments);};
    const follow=BayCamera.prototype.update;
    BayCamera.prototype.update=function(){walkTest.rig=this;return follow.apply(this,arguments);};true`);
  await waitFor("Boolean(walkTest.hero&&walkTest.beat&&walkTest.rig)");
  // Start beside the Marlin. Only movement keys move the walker during timing.
  await js("Object.assign(walkTest.hero,{x:162.8,z:-42});walkTest.rig.reset(walkTest.hero);true");
  if(process.argv[2]==="automatic"){
    await send("Profiler.enable");await send("Profiler.start");
    await js(`(async()=>{
      const game=document.getElementById("game"),paint=drawBayMap,rows=[];
      const methods=new Map(),expensive=new Map(),prototypes=[CanvasRenderingContext2D.prototype,OffscreenCanvasRenderingContext2D.prototype];
      for(const proto of prototypes){
        const source=proto.drawImage;methods.set(proto,source);
        proto.drawImage=function(image,...args){
          const start=performance.now();try{return source.call(this,image,...args);}finally{
            const cost=performance.now()-start;
            if(cost>=1){const key=[image.width,image.height,...new Error().stack.split("\\n").slice(2,5)].join(" ");
              expensive.set(key,(expensive.get(key)||0)+cost);}
          }
        };
      }
      for(const stage of ["street","skip paint","hide layers"]){
        let mapMs=0,frames=0;
        window.drawBayMap=(ctx,state)=>{
          if(stage!=="street")return;
          const start=performance.now();try{return paint(ctx,state);}finally{mapMs+=performance.now()-start;}
        };
        game.style.visibility=stage==="hide layers"?"hidden":"";
        const start=performance.now();
        await new Promise(done=>requestAnimationFrame(function sample(t){
          frames++;if(t-start>1800)done();else requestAnimationFrame(sample);
        }));
        const ms=performance.now()-start;rows.push({stage,hz:frames*1000/ms,paintMs:mapMs/frames});
      }
      for(const [proto,source] of methods)proto.drawImage=source;
      game.style.visibility="";window.drawBayMap=paint;walkTest.diagnosis=rows;
      walkTest.images=[...expensive].sort((a,b)=>b[1]-a[1]).slice(0,6);
    })();true`);
    await waitFor("Boolean(walkTest.diagnosis)",30000);
    console.log("PERF software map diagnosis",JSON.stringify(await js("walkTest.diagnosis")));
    console.log("PERF software map images",JSON.stringify(await js("walkTest.images")));
    const {profile}=await send("Profiler.stop");
    const nodes=new Map(profile.nodes.map(n=>[n.id,n])),cost=new Map();
    profile.samples.forEach((id,i)=>cost.set(id,(cost.get(id)||0)+profile.timeDeltas[i]));
    const hot=[...cost].sort((a,b)=>b[1]-a[1]).slice(0,20).map(([id,us])=>{
      const f=nodes.get(id).callFrame;return [f.functionName,f.lineNumber+1,Math.round(us/1000)];
    });
    console.log("PERF software map CPU",JSON.stringify(hot));
  }
  await tap("Escape");
  await require("../playtests/frame-check.cjs")({js,waitFor});
  await waitFor("document.getElementById('panel').hidden");
  await js(`const walkKeys=new Set();walkTest.last=0;walkTest.bearing=1;
    function pavement(t){
      const q=walkTest,p=q.hero;
      if(!q.last)q.last=t;
      const dt=Math.min(.15,(t-q.last)/1000);q.last=t;
      q.rig.orbit(130*dt*Math.cos(t/3600),0,t/1000);
      if(p.z>25)q.bearing=-1;if(p.z< -43)q.bearing=1;
      const dx=Math.max(-1,Math.min(1,(162.8-p.x)*.65)),dz=q.bearing,h=q.rig.yaw;
      const f=dx*Math.sin(h)+dz*Math.cos(h),s=dx*Math.cos(h)-dz*Math.sin(h),wanted=new Set();
      if(!q.stop&&Math.abs(f)>.36)wanted.add(f>0?"KeyW":"KeyS");
      if(!q.stop&&Math.abs(s)>.36)wanted.add(s>0?"KeyD":"KeyA");
      for(const code of walkKeys)if(!wanted.has(code)){dispatchEvent(new KeyboardEvent("keyup",{code}));walkKeys.delete(code);}
      for(const code of wanted)if(!walkKeys.has(code)){dispatchEvent(new KeyboardEvent("keydown",{code}));walkKeys.add(code);}
      if(!q.stop)requestAnimationFrame(pavement);
    }requestAnimationFrame(pavement);true`);
  const result=id=>"JSON.parse(localStorage.getItem('sundownBay.frameCheck.v1')||'{}')["+JSON.stringify(id)+"]";
  let walk;
  try{await waitFor("Boolean("+result(view+" walk")+")",105000);walk=await js(result(view+" walk"));}
  finally{await js("walkTest.stop=true");}
  console.log("PERF constrained walk",asset,JSON.stringify(walk));
  const drive=await require("./drive.cjs")({js,send,tap,waitFor,mode});
  console.log("PERF constrained drive",asset,JSON.stringify(drive));

  // Stage a five-star dispatch, then leave the police and vehicle physics live.
  // Measure only while the player is driving and wanted. A bust ends the sample.
  await js(`const report=walkTest.beat,lead=report.driver();
    const others=pair.map.cars.concat(pair.map.transit?.bus||[],pair.map.motos?.all||[]).filter(c=>c!==lead);
    let launch;
    for(const at of [38,98,156,218,272,344,423,510]){
      const p=BayCoastCup.sample(at,1.7);
      if(others.every(c=>{const s=BayDriving.local(p,c.x,c.z);return Math.abs(s.x)>3||s.z< -6||s.z>21;})){launch=p;break;}
    }
    if(!launch)throw Error("No open start for the pursuit");
    Object.assign(lead,{x:launch.x,z:launch.z,yaw:launch.yaw});BayDriving.settle(lead);
    Object.assign(lead,{speed:15,vx:15*Math.sin(lead.yaw),vz:15*Math.cos(lead.yaw)});
    for(const name of Object.keys(memory))delete memory[name];memory.cruise=false;
    for(let i=0;i<5;i++)report.call();
    if(report.wanted()!==5)throw Error("Five-star dispatch failed");
    const pursuit={times:[],air:0,units:0,start:performance.now(),last:null,metres:0};
    pair.stop=false;requestAnimationFrame(driver);
    function chaseFrame(t){
      const car=report.driver(),r=pair.map;
      const active=car&&report.wanted()>0&&document.getElementById("chapterFilm").hidden;
      if(active&&pursuit.last!==null){
        pursuit.times.push(t-pursuit.last);pursuit.metres+=Math.hypot(car.x-pursuit.x,car.z-pursuit.z);
        if(r.air)pursuit.air++;pursuit.units=Math.max(pursuit.units,(r.cars||[]).filter(v=>v.kind==="cruiser").length);
      }
      if(car){pursuit.x=car.x;pursuit.z=car.z;}pursuit.last=t;
      if(active&&t-pursuit.start<60000){requestAnimationFrame(chaseFrame);return;}
      pair.stop=true;
      const samples=pursuit.times,ms=samples.reduce((a,b)=>a+b,0),buckets=new Uint32Array(Math.floor(ms/1000));
      let elapsed=0;for(const frame of samples){elapsed+=frame;const i=Math.ceil(elapsed/1000)-1;if(i>=0&&i<buckets.length)buckets[i]++;}
      walkTest.windows.pursuit=frameWindows(samples);
      samples.sort((a,b)=>a-b);walkTest.chase={seconds:ms/1000,frames:samples.length,fps:1000*samples.length/ms,
        median:samples[Math.ceil(.5*samples.length)-1],p95:samples[Math.ceil(.95*samples.length)-1],
        slowestSecond:buckets.length?Math.min(...buckets):null,metres:pursuit.metres,airFrames:pursuit.air,patrol:pursuit.units};
    }requestAnimationFrame(chaseFrame);true`);
  await waitFor("Boolean(walkTest.chase)",100000);
  const chase=await js("walkTest.chase");
  console.log("PERF constrained pursuit",asset,JSON.stringify(chase));
  assert(walk.seconds>=60&&walk.metres>=30,"Walk must cover the street");
  assert(chase.seconds>5&&chase.frames>20&&chase.metres>20&&chase.airFrames>0&&chase.patrol>0,"A moving five-star sample is required");
  const scenarios={walk,drive,chase};
  const windows=await js("walkTest.windows");
  const rolling={walk:windows[view+" walk"],drive:windows[view+" drive"],chase:windows.pursuit};
  for(const [name,s] of Object.entries(scenarios)){
    const w=rolling[name];
    assert(w && w.rollingLow<=s.slowestSecond && w.p99>=s.p95,"Frame windows must cover the same "+name+" sample");
    console.log("PERF rolling second",asset,name,JSON.stringify(w));
  }
  const misses=Object.entries(scenarios).filter(([name,s])=>s.fps<30||rolling[name].rollingLow<30||s.p95>33.45).map(([name])=>name);
  console.log("PERF 30 FPS budget",misses.length?"missed in "+misses.join(", "):"met in all measured scenarios");
  if(process.argv[2]==="automatic"||mode==="overhead"&&process.argv.includes("--baseline"))
    assert.deepEqual(misses,[],view+" two-thread camera must sustain 30 FPS");
};
