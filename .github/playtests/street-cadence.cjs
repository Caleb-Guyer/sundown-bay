const assert=require("node:assert/strict");

// Cap the real game callback without manufacturing timestamps. Rendering, input, and timeouts still use
// Chromium's wall clock. Other animation callbacks (including the keyboard driver) retain the native rate.
function install(){
  const native=requestAnimationFrame.bind(window);
  const q=window.cadence={period:0,last:0,record:false,rows:[],painted:0};
  q.fit=()=>Number(document.getElementById("game").style.getPropertyValue("--street-fit"))||1;
  window.requestAnimationFrame=function(callback){
    if(callback.name!=="tick")return native(callback);
    return native(function due(stamp){
      if(q.period&&q.last&&stamp-q.last<q.period-.75)return native(due);
      const interval=stamp-q.last;q.last=stamp;
      const start=performance.now(),before=q.painted;
      callback(stamp);
      if(q.record){
        const p=q.map?.streetCar||q.hero;
        q.rows.push([interval,performance.now()-start,q.fit(),q.painted-before,p?.x,p?.z,q.rig?.yaw]);
      }
    });
  };
}
function metrics(rows){
  const intervals=rows.map(r=>r[0]).sort((a,b)=>a-b),sum=intervals.reduce((a,b)=>a+b,0);
  const percentile=(p)=>intervals[Math.ceil(intervals.length*p)-1];
  let metres=0,turn=0;
  for(let i=1;i<rows.length;i++){
    metres+=Math.hypot(rows[i][4]-rows[i-1][4],rows[i][5]-rows[i-1][5]);
    const yaw=rows[i][6]-rows[i-1][6];turn+=Math.abs(Math.atan2(Math.sin(yaw),Math.cos(yaw)));
  }
  return {seconds:sum/1000,frames:rows.length,fps:rows.length*1000/sum,medianMs:percentile(.5),p95Ms:percentile(.95),
    slow:intervals.filter(t=>t>35.7).length,worstMs:intervals.at(-1),minFit:Math.min(...rows.map(r=>r[2])),
    firstFit:rows[0][2],lastFit:rows.at(-1)[2],meanGameMs:rows.reduce((s,r)=>s+r[1],0)/rows.length,
    painted:rows.filter(r=>r[3]>0).length,metres,turn};
}
module.exports=async function streetCadence({js,send,key,tap,waitFor}){
  const q="window.cadence";
  const quiet=async()=>assert.deepEqual(await js("[audioStarts,cursorRequests]"),[0,0]);
  async function begin(period){
    await js(`cadence.record=false;cadence.rows=[];cadence.period=${period};cadence.record=true;true`);
  }
  async function finish(label){
    const rows=await js("cadence.record=false;cadence.rows.slice(1)");
    assert(rows.length>=30,label+" needs at least 30 gameplay frames");
    const result=metrics(rows);console.log("PERF live Street cadence",label,JSON.stringify(result));
    assert(result.painted>=result.frames*.90,"Street must actually paint while its cadence is measured");
    await quiet();return result;
  }
  await js(`{
    const present=BayStreetRaster.prototype.present;
    BayStreetRaster.prototype.present=function(){cadence.painted++;return present.apply(this,arguments);};
    const rescue=BayRescue.Service.prototype.step;
    BayRescue.Service.prototype.step=function(dt,e){cadence.hero=e.hero;return rescue.apply(this,arguments);};
    const update=BayCamera.prototype.update;
    BayCamera.prototype.update=function(){cadence.rig=this;return update.apply(this,arguments);};
    const map=window.drawBayMap;
    window.drawBayMap=function(c,state){if(state.mode==="radar")cadence.map=state;return map(c,state);};
    document.getElementById("play").click();
  }`);
  await waitFor(q+".painted>50&&cadence.map&&cadence.rig&&cadence.hero&&cadence.last>0");
  assert.deepEqual(await js("[navigator.hardwareConcurrency,navigator.deviceMemory]"),[2,4]);
  await js("Object.assign(cadence.hero,{x:162.8,z:-42});cadence.rig.reset(cadence.hero,0);true");
  // Settle ordinary Street initialization and scene uploads before measuring the cap.
  await waitFor("cadence.painted>210&&cadence.fit()===1",95000);
  await begin(1000/30);await key("keyDown","KeyW");
  try{
    await key("keyDown","KeyQ");await waitFor("cadence.rows.length>=24");
    await key("keyUp","KeyQ");await waitFor("cadence.rows.length>=70");
  }finally{await key("keyUp","KeyQ");await key("keyUp","KeyW");}
  await waitFor("cadence.rows.length>=390",35000);
  const stableRows=await js("cadence.rows.slice(1)");
  const stable=await finish("30 Hz browser callback cap");
  assert(stable.metres>1&&stable.turn>.45,"W and Q must move and turn the live camera");
  // Judge the actual clock. A saturated runner can miss its native repaint even under a cap.
  let verified=0;
  for(let i=0;i+180<=stableRows.length;i+=30){
    const window=metrics(stableRows.slice(i,i+180));
    if(window.medianMs<32||window.medianMs>34.5||window.slow>3||window.worstMs>76)continue;
    assert.equal(window.minFit,1,"A measured six seconds of steady 30 Hz must retain full-size Street");
    verified++;
  }
  assert(verified>0,"Runner failed to sustain any six-second 30 Hz sample: "+JSON.stringify(stable));
  await js("cadence.period=0;true");

  // Use the campaign pickup and an occupied traffic-checked grid, as in the minute driving benchmark.
  await js("Object.assign(cadence.hero,BayExposure.pickup);true");
  await waitFor("document.querySelector('#context').innerText.includes('Last Exposure')");await tap("KeyF");
  await waitFor("cadence.map.story?.phase==='pickup'");await js("Object.assign(cadence.hero,{x:147.6,z:-22.6});true");await tap("KeyE");
  await waitFor("cadence.map.story?.progress===1&&!document.getElementById('chapterFilm').hidden",35000);await tap("Enter");
  await waitFor("document.getElementById('chapterFilm').hidden&&cadence.map.streetCar");
  const stage=require("../benchmarks/drive.cjs").stageDrive;
  await waitFor("("+stage.toString()+")(cadence.map,cadence.map.streetCar)",25000);
  await waitFor("cadence.fit()===1",95000);
  await js(`{
    const car=cadence.map.streetCar,drive=(${require("./coast-driver.cjs")}),memory={cruise:true},keys=new Set();
    function steer(t){
      const running=cadence.steering&&cadence.map.streetCar===car;
      const want=new Set(running?drive({...cadence.map,coastCup:{phase:"race",clock:t/1000}},memory):[]);
      for(const key of keys)if(!want.has(key)){dispatchEvent(new KeyboardEvent("keyup",{code:key}));keys.delete(key);}
      for(const key of want)if(!keys.has(key)){dispatchEvent(new KeyboardEvent("keydown",{code:key}));keys.add(key);}
      if(running)requestAnimationFrame(steer);
    }
    cadence.steering=true;requestAnimationFrame(steer);
  }`);
  let reduced=false,moved=0;
  try{
    for(const [label,throttle,cap] of [["real CPU throttle 8x",8,0],["real CPU throttle 16x",16,0],["controlled 18 Hz callback cap",1,1000/18]]){
      // The cap is a separately reported functional fallback on hosts where CPU throttling alone stays smooth.
      await begin(cap);await send("Emulation.setCPUThrottlingRate",{rate:throttle});
      await waitFor("cadence.rows.length>38&&cadence.rows.reduce((s,r)=>s+r[0],0)>7500",40000);
      const sample=await finish(label);moved+=sample.metres;
      if(sample.minFit<1){
        assert(sample.slow>=3,label+" must produce real missed frame deadlines before shrinking");
        reduced=true;break;
      }
    }
  }finally{
    await send("Emulation.setCPUThrottlingRate",{rate:1});
    await js("cadence.period=0;cadence.record=false;cadence.steering=false;true");
  }
  assert(reduced&&moved>2,"A driven Street scene must move, miss deadlines and reduce its display fit");
  assert(await js("Boolean(cadence.map.streetCar)&&!document.getElementById('streetRaster').hidden"));
  await quiet();console.log("PASS full size at measured steady 30 Hz, smaller picture under sustained slow gameplay, zero audio starts and pointer requests.");
};
module.exports.install=install;
