const assert=require("node:assert/strict");
const coastKeys=require("./coast-driver.cjs");

// The recorded route follows pavement through the five posted intersections.
// Extend past the last flag so the pilot keeps rolling through the finish line.
function mileRoad(){
  const coordinates=[[1,-50],[1,-8],[1.4,-4.3],[2.8,-2.6],[6.3,-1.52],[18,-1.52],[65,0],[70,.6],[72.2,2],[73.2,5],
    [73.2,65],[73.8,68.8],[76.3,70.4],[83,70.8],[133,72.5],[139,73.1],[142,74.4],
    [143.8,77.5],[144.4,83],[143,132],[143,146],[143,153]];
  const track=BayCab.track(coordinates.map(([x,z])=>({x,z})));
  const gates=BayMotorPark.byId("neon").points.map(p=>track.closest(p).at);
  return {track,gates,sample(at,lane=0){
    const p=track.sample(at);
    p.x+=Math.cos(p.yaw)*lane;p.z-=Math.sin(p.yaw)*lane;return p;
  }};
}

function mileInputs(map,pilot,road,keyboard){
  const clock=map.coastCup.clock;
  const v=map.streetCar,gate=map.coastCup.gate,flag=road.gates[gate];
  if(Number.isFinite(flag)){
    const at=road.track.closest(v).at;
    if(at>flag+4)pilot.missed=gate;
    if(pilot.missed===gate){
      if(at>flag-6){
        // Back up the same road until we can cross the missed gate forwards.
        const target=road.sample(at-5),heading=Math.atan2(v.x-target.x,v.z-target.z);
        const turn=Math.sin(heading-v.yaw);
        return ["KeyS",turn>.1?"KeyA":turn<-.1?"KeyD":""].filter(Boolean);
      }
      pilot.missed=null;
    }
  }
  // If the lead car has stopped at the intersection, use the race pilot's
  // passing manoeuvre until we're clear, then resume normal following distance.
  if(clock>(pilot.anchor?.clock??clock)+2&&Math.abs(map.streetCar.speed)<.95)pilot.passUntil=clock+4.5;
  pilot.yieldToWalkers=true;
  pilot.cruise=!(clock<pilot.passUntil);
  return keyboard(map,pilot,road);
}

async function marqueeMile({js,key,tap,verify,snap,mode}){
  const saved="JSON.parse(localStorage.getItem('sundownBay.v1'))";
  const initial=await js(saved+".marqueeFinish?.at||0");
  await js(`{const p=BayMotorPark.mile.playerGrid;
    Object.assign(q.parkCar,p);BayDriving.settle(q.parkCar);
    const step=BayMotorPark.Run.prototype.step;
    BayMotorPark.Run.prototype.step=function(){if(this.event.id==="neon")q.mile=this;return step.apply(this,arguments);};
    const road=(${mileRoad})();const pilot={cruise:true},keyboard=(${coastKeys}),choose=(${mileInputs});
    const lanes=BayLaneSpace.prototype.rebuild;
    BayLaneSpace.prototype.rebuild=function(cars,walkers){q.mileWalkers=walkers;return lanes.apply(this,arguments);};
    q.mileKeys=()=>choose({...q.radar,streetCar:q.parkCar,cars:q.fleet,peds:q.mileWalkers,ground:q.ground,
      coastCup:{phase:"race",clock:q.mile.time,gate:q.mile.gate}},pilot,road,keyboard);
  }`);
  await verify("q.driver===q.parkCar&&document.querySelector('#context').innerText.includes('Marquee Mile')");
  await tap("KeyH");await verify("q.mile?.mileRival?.v?.garageKey==='marquee-mile/paz'&&document.querySelector('#objectiveTag').textContent==='Marquee Mile'");
  await verify("q.mileWalkers?.length&&!document.querySelector('#motorPosition').hidden&&document.querySelector('#motorPosition').textContent.endsWith(' / 2')");
  await snap("marquee-mile-grid");
  const held=new Set(),deadline=Date.now()+155000,gates=new Set();let fieldShot,photoError,latest;
  try{
    while(Date.now()<deadline){
      const step=await js(`({gate:q.mile.gate,done:q.mile.finish!==null,keys:q.mile.time<0?[]:q.mileKeys(),active:document.querySelector('#objectiveTag').textContent,
        elapsed:q.mile.time,rival:q.mile.mileRival.at,player:q.mile.progress,x:q.parkCar.x,z:q.parkCar.z,speed:q.parkCar.speed,
        rivalVisible:document.querySelector('#roadTurn').textContent.includes('Paz Luján')})`);
      latest=step;gates.add(step.gate);
      if(step.done)break;
      if(step.active!=="Marquee Mile"){
        const reason=await js(`({wanted:document.querySelector('#stars').getAttribute('aria-label'),
          driving:q.driver===q.parkCar,wrecked:!!q.parkCar.wrecked,notice:document.querySelector('#toast').innerText})`);
        assert.fail("Race ended early: "+JSON.stringify({...step,...reason}));
      }
      for(const code of held)if(!step.keys.includes(code)){await key("keyUp",code);held.delete(code);}
      for(const code of step.keys)if(!held.has(code)){await key("keyDown",code);held.add(code);}
      // Capture the race HUD while continuing to update the wheel through the turn.
      if(step.gate>=3&&step.rivalVisible&&!fieldShot)fieldShot=snap("marquee-mile-field").catch(error=>{photoError=error;});
      await new Promise(resolve=>setTimeout(resolve,65));
    }
  }finally{for(const code of held)await key("keyUp",code);await fieldShot;}
  if(!latest?.done){
    await snap("marquee-mile-stalled");
    const traffic=await js("q.fleet.filter(v=>Math.hypot(v.x-q.parkCar.x,v.z-q.parkCar.z)<15).map(v=>[v.garageKey,v.x,v.z,v.speed])");
    assert.fail("Marquee Mile timed out "+JSON.stringify({latest,gates:[...gates],traffic}));
  }
  assert(gates.size>=5,"Player must pass each Marquee street gate: "+[...gates]);
  if(photoError)throw photoError;
  assert(fieldShot,"The race HUD should display Paz Luján during the second half of Marquee Mile");
  await verify(saved+".marqueeFinish?.at>"+initial+"&&document.querySelector('#motorPosition').hidden");
  const receipt=await js(saved+".marqueeFinish");
  assert.equal(receipt.total,2);assert([1,2].includes(receipt.place)&&receipt.seconds>0);
  // Clear the stripe and leave the Marlin stopped for the next free-roam exit.
  await key("keyDown","KeyW");
  try{await verify("q.parkCar.z>142.5",8000);}finally{await key("keyUp","KeyW");}
  await key("keyDown","Space");
  try{await verify("Math.abs(q.parkCar.speed)<.32",9000);}finally{await key("keyUp","Space");}
  try{
    await verify("q.mile.mileRival.finish>0&&q.mile.mileRival.v?.plate==='REEL 35'",65000);
  }catch(error){
    const finishScene=await js(`(()=>{
      const r=q.mile.mileRival,v=r.v;
      const nearby=q.fleet.filter(other=>other!==v&&Math.hypot(other.x-v.x,other.z-v.z)<12);
      return {gate:r.gate,cursor:r.cursor,finish:r.finish,parked:r.parked,retired:r.retired,
        seconds:r.clock,room:r.room,lane:r.lane,position:[v.x,v.z],speed:v.speed,plate:v.plate,
        player:[q.parkCar.x,q.parkCar.z],nearby:nearby.map(other=>[other.plate,other.x,other.z,other.speed])};
    })()`);
    console.error("Paz at the finish timeout",JSON.stringify(finishScene));
    await snap("marquee-rival-finish-timeout");
    throw error;
  }
  await tap("KeyJ");await js("document.querySelector('#pause-tab-motors').click()");
  await verify("[...document.querySelectorAll('#pause-view button')].some(b=>b.textContent.includes('Marquee Mile')&&b.textContent.includes('Last finish')&&b.textContent.includes("+JSON.stringify(receipt.seconds.toFixed(2))+"))");
  await snap("marquee-mile-receipt");await tap("Escape");await verify("document.querySelector('#panel').hidden");
  console.log("PASS",mode,"Marquee Mile by keyboard from H to the Pier Road finish. Paz and the player's classified finish are on the motor card.",receipt);
}
module.exports=marqueeMile;
module.exports.road=mileRoad;
module.exports.inputs=mileInputs;
