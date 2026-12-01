const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

// A short check flight from the club stand onto runway 09. All movement uses pilot keys.
function checkFlight(state,p){
  const keys=[],steer=yaw=>{
    const error=Math.atan2(Math.sin(yaw-p.yaw),Math.cos(yaw-p.yaw))-.26*p.yawRate;
    if(Math.abs(error)>.035)keys.push(error>0?"KeyD":"KeyA");
    return Math.abs(error)<.10;
  };
  if(state.phase==="taxi"){
    const lined=steer(Math.atan2(79-p.x,-229-p.z));
    if(lined||p.speed>1){if(p.throttle<.22)keys.push("KeyW");}
    if(p.z<=-226.9)state.phase="lineup";
  }else if(state.phase==="lineup"){
    if(p.speed>1||p.throttle>.015)keys.push("KeyS");
    if(steer(Math.PI/2)&&Math.abs(p.speed)<1.1)state.phase="takeoff";
  }else if(state.phase==="takeoff"){
    steer(Math.PI/2);keys.push("KeyW","Space");
    if(p.airborne){state.peak=Math.max(state.peak,p.y);if(p.y>=2.8)state.phase="landing";}
  }else if(state.phase==="landing"){
    steer(Math.PI/2);state.peak=Math.max(state.peak,p.y);
    if(p.y>1.15)keys.push("ShiftLeft");else if(p.vy>-.42)keys.push("ShiftLeft");
    if(p.throttle>.42)keys.push("KeyS");
    if(!p.airborne&&p.lastGrade!=null){state.grade=p.lastGrade;state.touch={x:p.x,z:p.z};state.phase="stop";}
  }else if(state.phase==="stop"){
    if(p.speed>.65||p.throttle>.01)keys.push("KeyS");else state.phase="done";
  }
  return keys;
}
module.exports=async function airport({js,send,waitFor,tap,errors,mode}){
  assert.equal(mode,"street");
  await js(`window.airportQA={phase:"taxi",peak:0,held:[],advance:${checkFlight}};
    const testFlight=window.airportQA;
    const originalStep=BayPelicanAir.Line.prototype.step;
    BayPelicanAir.Line.prototype.step=function(dt,controls,env){
      testFlight.hero=env.hero;
      if(this.plane.wheels){
        testFlight.line=this;
        if(testFlight.run&&this.manual){
          const next=testFlight.advance(testFlight,this.plane);
          for(const key of testFlight.held)if(!next.includes(key))window.dispatchEvent(new KeyboardEvent("keyup",{code:key,bubbles:true}));
          for(const key of next)if(!testFlight.held.includes(key))window.dispatchEvent(new KeyboardEvent("keydown",{code:key,bubbles:true}));
          testFlight.held=next;
        }
      }
      return originalStep.apply(this,arguments);
    };true`);
  await waitFor("airportQA.hero");
  await js(`const gate=BayMarlinField.landGates[0];Object.assign(airportQA.hero,{x:gate.x,z:gate.z+2.15,y:.14,yaw:Math.PI/2});true`);
  await waitFor("document.querySelector('#context').textContent.includes('Fly Lark') || document.body.innerText.includes('Fly Lark')");
  await tap("KeyE");await waitFor("airportQA.line?.manual",30000);
  assert.equal(await js("airportQA.line.callsign"),"Lark 12");
  const {data}=await send("Page.captureScreenshot",{format:"jpeg",quality:85});
  const directory=path.join(__dirname,"curb-wire-proof");fs.mkdirSync(directory,{recursive:true});
  fs.writeFileSync(path.join(directory,"street-canal-airport.jpg"),Buffer.from(data,"base64"));
  await tap("KeyF");await js("airportQA.run=true");
  try{await waitFor("airportQA.phase==='done' || airportQA.line.phase==='rescue'",100000);}
  catch(error){throw Error(error.message+" "+await js("JSON.stringify([airportQA.phase,airportQA.line.phase,airportQA.line.plane])"));}
  const result=await js(`({phase:airportQA.phase,peak:airportQA.peak,touch:airportQA.touch,grade:airportQA.grade,
    speed:airportQA.line.plane.speed,muted:audioStarts===0,cursor:cursorRequests})`);
  assert.equal(result.phase,"done",JSON.stringify(result));assert(result.peak>=2.8&&result.grade>=50);
  assert(result.touch.x>20&&result.touch.x<174&&Math.abs(result.touch.z+229)<7);
  assert(Math.abs(result.speed)<1);assert(result.muted);assert.equal(result.cursor,0);assert.deepEqual(errors,[]);
  console.log("PASS Canal Municipal · boarded Lark 12, taxied to runway 09, took off, landed and stopped.",JSON.stringify(result));
};
module.exports.checkFlight=checkFlight;
