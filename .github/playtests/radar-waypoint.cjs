const assert=require("node:assert/strict");

// Continue in the Stepside after its freight delivery. Stage only the approach;
// ordinary driving input takes the truck through the turn it was meant to make.
module.exports=async({js,send,tap,waitFor,snap})=>{
  // Pick a clear approach in the current traffic phase. The test is about missing a turn,
  // so a truck already waiting at the light should not become the test driver's lead car.
  const avenue=await js(`(()=>{
    const room=x=>Math.min(...qa.traffic.filter(v=>v!==qa.spare).map(v=>
      Math.hypot(v.x-x-2.5,v.z-Math.min(97,Math.max(48,v.z)))));
    const x=[0,-72,72].sort((a,b)=>room(b)-room(a))[0];
    BayDriving.settle(qa.spare);Object.assign(qa.spare,{x:x+2.5,z:50,yaw:0});qa.radar=null;return x;
  })()`);
  await waitFor("qa.radar?.streetCar===qa.spare");
  await tap("KeyJ");await waitFor("document.querySelector('.pause-canvas')");
  const [x,y]=await js(`(()=>{const r=document.querySelector('.pause-canvas').getBoundingClientRect(),s=Math.min(r.width/555,r.height/425);return [r.left+r.width/2+(${avenue+42}-45)*s,r.top+r.height/2-(72-6)*s]})()`);
  for(const type of ["mousePressed","mouseReleased"])
    await send("Input.dispatchMouseEvent",{type,x,y,button:"left",buttons:type==="mousePressed"?1:0,clickCount:1});
  await waitFor("!document.querySelector('.atlas-location button').hidden");
  await tap("KeyJ");await waitFor("qa.radar?.route?.waypoint&&qa.radar.route.maneuver?.kind==='right'&&qa.purple()>24");
  const pin=await js("qa.radar.route.points.at(-1)");
  assert(Math.abs(pin.x-(avenue+42))<1&&Math.abs(pin.z-72)<1,JSON.stringify(pin));
  await snap("radar-planned-turn");
  await js(`qa.holdLane=setInterval(()=>{
    const v=qa.spare,yaw=Math.atan2(${avenue+2.5}-v.x,9),error=Math.atan2(Math.sin(yaw-v.yaw),Math.cos(yaw-v.yaw))-.22*v.yawRate;
    const input=v.speed<11?['KeyW']:[];
    if(Math.abs(error)>.055)input.push(error>0?'KeyD':'KeyA');
    qa.write(input);
  },45)`);
  try{
    await waitFor("qa.spare.z>83&&qa.radar.route?.maneuver?.kind==='back'",20000);
  }catch(error){
    await snap("radar-turn-stalled");
    throw Error(error.message+" "+await js("JSON.stringify({x:qa.spare.x,z:qa.spare.z,speed:qa.spare.speed,yaw:qa.spare.yaw,turn:qa.radar?.route?.turn,stars:document.querySelector('#stars').getAttribute('aria-label'),context:document.querySelector('#context').innerText})"));
  }finally{await js("clearInterval(qa.holdLane);qa.write([])");}
  assert.deepEqual(await js("qa.radar.route.points.at(-1)"),pin);
  assert(await js("qa.radar.route.points[0].z>78&&qa.purple()>24"));
  await snap("radar-missed-turn");
  await tap("KeyJ");await waitFor("!document.querySelector('.atlas-location button')?.hidden && !!document.querySelector('.atlas-location button')");
  await js("document.querySelector('.atlas-location button').click()");await tap("KeyJ");
  await waitFor("!qa.radar.route&&qa.purple()===0");
  await require("./last-light.cjs")({js,tap,waitFor,snap});
  await js("BayDriving.settle(qa.spare);Object.assign(qa.spare,{x:BayCanalTraffic.bays[1].x,z:BayCanalTraffic.bays[1].z,yaw:0})");
  await waitFor("document.querySelector('#context').textContent.includes('Ask Nell for the next load')");
  await tap("KeyF");
  await waitFor("qa.guidesTo(0)&&qa.radar.route.points[1].z>qa.spare.z&&qa.radar.route.points.some(p=>p.z>=-21)&&qa.purple()>24");
  const paid=await js("qa.wallet()");
  await tap("KeyJ");await waitFor("document.querySelector('.atlas-location span')?.textContent==='Sol Freight loading bay'");
  await waitFor("qa.purple(document.querySelector('.pause-canvas'))>24");await snap("canal-player-next-load");await tap("KeyJ");
  await js("qa.write(['KeyW'])");
  try{
    await waitFor("qa.spare.z>BayCanalTraffic.bays[1].z+3&&qa.guidesTo(0)",12000);
  }finally{await js("qa.write([])");}
  assert.equal(await js("qa.wallet()"),paid);
  assert.equal(await js("audioStarts+cursorRequests"),0);
  console.log("PASS clicked a J-map waypoint, saw the purple driving route, drove past Marquee Street, saw the corrected route to the same pin and cleared the radar from J.");
  console.log("PASS Nell remembered the delivery and issued the next load at Bay Ice. Drove out on the new Sol Freight route after seeing it on both maps.");
};
