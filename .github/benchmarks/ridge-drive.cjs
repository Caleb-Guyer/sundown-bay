const assert=require("node:assert/strict");
function stageDrive(map,v){
  const ridge=BayCut.routes.find(r=>r.id==="ridge"),quarry=BayCut.routes.find(r=>r.id==="quarry");
  pair.line=BayCab.track(ridge.points.slice(0,5).concat(quarry.points.slice(1)));
  pair.goal=quarry.points.at(-1);pair.crest=0;
  const place=pair.line.sample(8),gridCar={kind:v.kind,...place};
  const traffic=map.cars.concat(map.motos?.all||[],map.transit?.bus||[]);
  if(traffic.some(c=>c!==v&&Math.abs(c.x-place.x)<8&&Math.abs(c.z-place.z)<10&&BayDriving.contact(gridCar,c)))return false;
  Object.assign(v,{x:place.x,z:place.z,yaw:place.yaw});BayDriving.settle(v);
  return true;
}
module.exports=async({js,tap,waitFor,mode})=>{
  await js(`const ridgeKeys=(${require("./ridge-input.cjs").toString()}),driveKeys=(${require("../playtests/coast-driver.cjs").toString()});window.pair={};
    const draw=drawBayMap;window.drawBayMap=function(c,s){if(s.mode==='radar')pair.map=s;return draw(c,s);};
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
  await js(`const memory={cruise:true},held=new Set();pair.blocks=new Set();pair.history=[];
    let driveStart=null,nextSnapshot=0;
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
          history:pair.history};return;
      }
      if(t>=nextSnapshot){
        nextSnapshot=t+1000;
        pair.history.push([Math.round((t-driveStart)/1000),Math.round(v.x),Math.round(v.z),Math.round(v.speed),window.walkTest?.beat?.wanted()]);
        if(pair.history.length>8)pair.history.shift();
      }
      pair.blocks.add(Math.floor(v.x/36)+','+Math.floor(v.z/36));
      if(memory.cruise)pair.crest=Math.max(pair.crest,BayCut.height(v.x,v.z));
      const want=new Set(memory.cruise?ridgeKeys(v,pair.line,pair.goal,false,map.cars,false,{straight:11,curve:7.5,bend:2.7}):
        driveKeys({...map,coastCup:{phase:'race',clock:t/1000}},memory));
      for(const k of held)if(!want.has(k)){dispatchEvent(new KeyboardEvent('keyup',{code:k}));held.delete(k);}
      for(const k of want)if(!held.has(k)){dispatchEvent(new KeyboardEvent('keydown',{code:k}));held.add(k);}
      pair.driverFrame=requestAnimationFrame(driver);
    }pair.driverFrame=requestAnimationFrame(driver);true`);
  await js("Array.from(document.querySelectorAll('#panelBody button')).find(b=>b.innerText.includes('One-minute frame check')).click()");
  await waitFor("document.getElementById('panel').hidden");
  const row="JSON.parse(localStorage.getItem('sundownBay.frameCheck.v1')||'{}')["+JSON.stringify(mode==="street"?"Street drive":"Overhead drive")+"]";
  try{await waitFor("pair.lost||Boolean("+row+")",100000);}finally{await js("pair.stop=true;cancelAnimationFrame(pair.driverFrame);releaseDriveKeys();true");}
  const lost=await js("pair.lost||null");
  assert(!lost,"Driver lost the benchmark car: "+JSON.stringify(lost));const sample=await js(row),blocks=await js("pair.blocks.size");
  const crest=await js("pair.crest");
  console.log("PERF Lantern Ridge drive",JSON.stringify({...sample,blocks,crest}));
  assert(sample.seconds>=60&&sample.metres>240&&blocks>=7&&crest>20);return {...sample,blocks};
};
module.exports.stageDrive=stageDrive;
