const assert=require("node:assert/strict");
function stageDrive(map,v){
  const place=BayCoastCup.sample(38,1.7),gridCar={kind:v.kind,...place};
  const traffic=map.cars.concat(map.motos?.all||[],map.transit?.bus||[]);
  if(traffic.some(c=>c!==v&&Math.abs(c.x-place.x)<8&&Math.abs(c.z-place.z)<10&&BayDriving.contact(gridCar,c)))return false;
  Object.assign(v,{x:place.x,z:place.z,yaw:place.yaw});BayDriving.settle(v);
  return true;
}
module.exports=async({js,tap,waitFor,mode,send})=>{
  await js(`const driveKeys=(${require("../playtests/coast-driver.cjs").toString()});window.pair={};
    const draw=drawBayMap;window.drawBayMap=function(c,s){if(s.mode==='radar')pair.map=s;return draw(c,s);};
    // The radar omits people. Observe the live street roster already used by
    // bumper physics so the keyboard driver can yield at occupied crossings.
    const bumper=BayStreetAction.Action.prototype.bumper;
    BayStreetAction.Action.prototype.bumper=function(v,people,ground,motion){
      pair.walkers=people;pair.ground=ground;
      const hits=bumper.call(this,v,people,ground,motion);
      if(hits&&v===pair.map?.streetCar&&pair.incidents?.length<8)pair.incidents.push({
        x:v.x,z:v.z,people:this.lastFalls.map(p=>[p.id||p.role||"walker",p.y??ground(p.x,p.z)])});
      return hits;
    };
    const step=BayRescue.Service.prototype.step;BayRescue.Service.prototype.step=function(dt,e){pair.hero=e.hero;return step.apply(this,arguments);};true`);
  await waitFor("Boolean(pair.hero&&pair.map)");
  await js("Object.assign(pair.hero,BayExposure.pickup);true");await waitFor("document.querySelector('#context').innerText.includes('Last Exposure')");await tap("KeyF");
  await waitFor("pair.map.story?.phase==='pickup'");await js("Object.assign(pair.hero,{x:147.6,z:-22.6});true");await tap("KeyE");
  await waitFor("pair.map.story?.progress===1&&!document.getElementById('chapterFilm').hidden",35000);await tap("Enter");
  await waitFor("document.getElementById('chapterFilm').hidden&&Boolean(pair.map.streetCar)");
  await js(`const v=pair.map.streetCar,stageDrive=(${stageDrive.toString()});true`);
  await waitFor("stageDrive(pair.map,v)",20000);
  await js("pair.start=[v.x,v.z];true");
  await tap("Escape");
  await waitFor("!document.getElementById('panel').hidden");
  // Install the keyboard driver while paused. The first playable frame still
  // counts, including scene changes, input handling and presentation.
  await js(`const memory={cruise:true},held=new Set();pair.blocks=new Set();pair.history=[];pair.incidents=[];
    let driveStart=null,nextSnapshot=0,lastWanted=0;
    function releaseDriveKeys(){
      for(const code of held)dispatchEvent(new KeyboardEvent('keyup',{code}));
      held.clear();
    }
    function driver(t){const map=pair.map;
      if(pair.stop){releaseDriveKeys();return;}
      if(driveStart===null){
        if(!document.getElementById("panel").hidden){pair.driverFrame=requestAnimationFrame(driver);return;}
        driveStart=t;
      }
      if(map.streetCar!==v){
        releaseDriveKeys();
        const text=id=>document.getElementById(id)?.textContent?.trim();
        pair.lost={seconds:Math.round((t-driveStart)/1000),x:v.x,z:v.z,kind:v.kind,
          replacement:map.streetCar?.kind||null,wrecked:!!v.wrecked,inWater:!!map.swim,
          mode:text('mode'),message:text('toast'),fatal:!document.getElementById('fatalScreen').hidden&&text('fatalCause'),
          history:pair.history,incidents:pair.incidents};return;
      }
      if(t>=nextSnapshot){
        nextSnapshot=t+1000;
        const wanted=window.walkTest?.beat?.wanted(),seconds=Math.round((t-driveStart)/1000);
        pair.history.push([seconds,Math.round(v.x),Math.round(v.z),Math.round(v.speed),wanted]);
        if(wanted>lastWanted&&pair.incidents.length<8)pair.incidents.push({seconds,wanted,x:v.x,z:v.z,message:document.getElementById('toast').textContent});
        lastWanted=wanted;
        if(pair.history.length>8)pair.history.shift();
      }
      pair.blocks.add(Math.floor(v.x/36)+','+Math.floor(v.z/36));
      const want=new Set(driveKeys({...map,peds:pair.walkers,ground:pair.ground,coastCup:{phase:'race',clock:t/1000}},memory));
      for(const k of held)if(!want.has(k)){dispatchEvent(new KeyboardEvent('keyup',{code:k}));held.delete(k);}
      for(const k of want)if(!held.has(k)){dispatchEvent(new KeyboardEvent('keydown',{code:k}));held.add(k);}
      pair.driverFrame=requestAnimationFrame(driver);
    }pair.driverFrame=requestAnimationFrame(driver);true`);
  const sampleCPU=process.argv.includes("--sample-cpu");
  await js(`const main=drawBayMap,prevFrame=BayFrameCheck.prototype.frame;
    const stage=document.createElement('canvas'),g=stage.getContext("2d",{alpha:false,willReadFrequently:true});
    pair.timing=[];pair.mapMs=0;
    window.drawBayMap=function(c,s){
      if(s.mode!=="street")return main(c,s);
      const start=performance.now();
      if(${process.argv.includes("--compact")})s.scale*=1.65;
      if(${process.argv.includes("--staged")}){
        if(stage.width!==c.canvas.width||stage.height!==c.canvas.height){stage.width=c.canvas.width;stage.height=c.canvas.height}
        main(g,s);c.drawImage(stage,0,0);
      }else main(c,s);
      pair.mapMs=performance.now()-start;
    };
    BayFrameCheck.prototype.frame=function(t,p,w,h,begin){
      const r=this.run;
      if(r?.drawEnd&&r.last!==null){
        const b=pair.timing[Math.floor(r.ms/5000)]??=[0,0,0,0,0,0,0,0,0];
        b[0]++;b[1]+=t-r.last;b[2]+=r.drawEnd-r.tickStart;b[3]+=pair.mapMs;b[4]+=begin-r.drawEnd;b[5]=Math.max(b[5],pair.mapMs);b[6]=w;b[7]=p.x;b[8]=p.z;
      }
      return prevFrame.apply(this,arguments);
    };true`);
  if(sampleCPU){
    await send("Profiler.enable");
    await send("Profiler.setSamplingInterval",{interval:800});
    await send("Profiler.start");
  }
  await require("../playtests/frame-check.cjs")({js,waitFor});
  await waitFor("document.getElementById('panel').hidden");
  const row="JSON.parse(localStorage.getItem('sundownBay.frameCheck.v1')||'{}')["+JSON.stringify(mode==="street"?"Street drive":"Overhead drive")+"]";
  try{await waitFor("pair.lost||Boolean("+row+")",100000);}finally{await js("pair.stop=true;cancelAnimationFrame(pair.driverFrame);releaseDriveKeys();true");}
  if(sampleCPU){
    const {profile:p}=await send("Profiler.stop");
    const byId=new Map(p.nodes.map(n=>[n.id,n])),own=new Map(),total=new Map(),stacks=new Map();
    for(const n of p.nodes)for(const kid of n.children||[])byId.get(kid).parent=n;
    for(let i=0;i<p.samples.length;i++){
      let node=byId.get(p.samples[i]),names=[];
      while(node){
        const f=node.callFrame,name=(f.functionName||"_")+"@"+(f.lineNumber+1);
        if(!names.length)own.set(name,(own.get(name)||0)+1);
        total.set(name,(total.get(name)||0)+1);
        names.push(name);node=node.parent;
      }
      const group=names.slice(0,5).join("/");
      stacks.set(group,(stacks.get(group)||0)+1);
    }
    for(const [tag,values] of Object.entries({total,own,stacks})){
      console.log("CPU sample",tag,p.samples.length,JSON.stringify([...values].sort((a,b)=>b[1]-a[1]).slice(0,48)));
    }
  }
  console.log("PERF segment breakdown",JSON.stringify(await js("pair.timing.map(b=>b.map((x,i)=>+(i>0&&i<5?x/b[0]:x).toFixed(1)))")));
  const lost=await js("pair.lost||null");
  assert(!lost,"Driver lost the benchmark car: "+JSON.stringify(lost));const sample=await js(row),blocks=await js("pair.blocks.size");
  assert(sample.seconds>=60&&sample.metres>120&&blocks>=4);return {...sample,blocks};
};
module.exports.stageDrive=stageDrive;
