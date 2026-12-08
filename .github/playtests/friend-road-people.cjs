const assert=require("node:assert/strict");

// Run in a new room so the hospital visit cannot change a later race or crew seat.
module.exports=async function roadPeople([host,driver,rider],{wait,click,field,settled,menu}){
  await click(host,"Create lobby");
  await wait(host,'s.phase==="lobby"&&!s.publicRoom');
  const code=await host.read("s.lobbyId");
  for(const [i,p] of [driver,rider].entries()){
    await field(p,"Lobby code",code);await click(p,"Join lobby");await settled(host,i+2);
  }
  const people=[host,driver,rider],wagon='sharedFleet.vehicles.get("marlin-crew-wagon")';
  for(const p of people){
    await settled(p,3);await click(p,"Return to city");
    await p.read(`{const step=BayRescue.Service.prototype.step,cam=BayCamera.prototype.update;
      BayRescue.Service.prototype.step=function(dt,e){window.roadWalker=e.hero;return step.apply(this,arguments);};
      BayCamera.prototype.update=function(){window.roadCamera=this;return cam.apply(this,arguments);};}`);
    await wait(p,`window.roadWalker&&window.roadCamera&&sharedFleet.live&&${wagon}&&!s.local.paused`);
  }
  const peer=JSON.stringify(await rider.read("s.localId"));
  for(const p of [host,driver])await p.read(`{const receive=s.receive;s.receive=function(){
    const result=receive.apply(this,arguments);
    if(this.drawable(undefined,${peer})?.tumble?.knees.length===2)window.sawRoadTumble=true;
    return result;
  };}`);
  await host.read(`Object.assign(${wagon},{x:70,z:-229,yaw:Math.PI/2});BayDriving.settle(${wagon});
    Object.assign(roadWalker,{x:89,z:-225});true`);
  for(const [p,side] of [[driver,-1],[rider,1]]){
    await wait(p,`Math.hypot(${wagon}.x-70,${wagon}.z+229)<.2`);
    await p.read(`Object.assign(roadWalker,BayDriving.world(${wagon},${side}*1.85,-.1),{yaw:${wagon}.yaw});true`);
    await p.tap("KeyE");
    await wait(p,`s.local.vehicleId==="marlin-crew-wagon"&&s.local.seat==="${side<0?"driver":"passenger"}"`);
  }
  await driver.key("keyDown","KeyW");
  try{
    await wait(rider,`${wagon}.speed>6&&${wagon}.speed<18`);
    await rider.tap("KeyE");await wait(rider,'roadWalker.down?.tumble==="bailout"&&!sharedFleet.seat()');
  }finally{await driver.key("keyUp","KeyW");}
  await driver.key("keyDown","Space");
  try{
    await Promise.all([host,driver].map(p=>wait(p,'window.sawRoadTumble')));
    await wait(driver,`Math.abs(${wagon}.speed)<.3&&s.local.seat==="driver"`);
    await wait(rider,'!roadWalker.down&&s.local.kind==="foot"&&!s.local.tumble');
    await wait(host,`!s.peers.get(${peer})?.tumble&&!sharedFleet.occupant(${wagon},"passenger")`);
  }finally{await driver.key("keyUp","Space");}
  console.log("PASS the passenger jumped with E, tumbled on the road, and stood back up while their friend kept the wheel. Both peers received the fall.");

  // Only stage the approach. The guest's W input drives the actual car at another
  // guest walking east down the runway, with the host four metres beside the lane.
  await driver.read(`BayDriving.settle(${wagon});Object.assign(${wagon},{x:64,z:-229,yaw:Math.PI/2});true`);
  await rider.read("Object.assign(roadWalker,{x:89,z:-229});roadCamera.reset(roadWalker,Math.PI/2);true");
  for(const p of [host,driver]){
    await wait(p,`Math.hypot(s.peers.get(${peer}).x-89,s.peers.get(${peer}).z+229)<.4&&!s.peers.get(${peer}).tumble`);
    await p.read("window.sawRoadTumble=false;true");
  }
  const admitted='Object.values(JSON.parse(localStorage.getItem("sundownBay.v1")||"{}").civic?.followups||{}).find(f=>f.cause==="Struck by traffic")';
  const before=await rider.read(`(${admitted})?.id||0`),plate=await driver.read(`BayStreetCars.plateFor(${wagon})`);
  assert(plate,"The wagon must have a plate");
  await rider.key("keyDown","KeyW");
  try{
    await wait(rider,"roadWalker.x>89.65&&Math.abs(roadWalker.z+229)<.45");
    await driver.key("keyDown","KeyW");
    try{
      await wait(rider,`(${admitted})?.id>${before}&&(${admitted}).plate===${JSON.stringify(plate)}`,20000);
      await Promise.all([host,driver].map(p=>wait(p,'window.sawRoadTumble')));
    }finally{await driver.key("keyUp","KeyW");}
  }finally{await rider.key("keyUp","KeyW");}
  await wait(rider,'s.local?.ward',18000);
  assert(await host.read('s.local.kind==="foot"&&!roadWalker.down&&!s.local.ward'));
  for(const p of people)assert.equal(await p.read("unwanted"),0);
  console.log("PASS the moving wagon hit the walking guest, both peers saw the ragdoll, and the clinic recorded the vehicle plate. The bystander stayed on foot.");
  await menu(host);await click(host,"Leave drive");
  for(const p of [driver,rider])await wait(p,'s.phase==="idle"&&!s.peers.size');
};
