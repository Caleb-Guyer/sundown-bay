const assert=require("node:assert/strict");

// Two private browser profiles, one PeerJS room and two separate wallets.
// Stage the trip between landmarks. Actions in the club, boarding the coupe,
// cueing the performer and collecting the fare all go through the live game.
module.exports=async function lastDanceRoom(driver,escort,wait){
  const car="sharedFleet.vehicles.get(BayLastDanceStreet.key)";
  const state="(sharedFleet.host?sharedFleet.env.lastDanceSnapshot():sharedFleet.lastDance.current)";
  const money='(JSON.parse(localStorage.getItem("sundownBay.v1")||"{}").wallet||0)';
  const observe=`{
    const service=BayRescue.Service.prototype.step,occupants=BayHotHeels.occupants;
    BayRescue.Service.prototype.step=function(dt,e){window.danceHero=e.hero;return service.apply(this,arguments);};
    BayHotHeels.occupants=function(room){window.danceClub=room;return occupants.apply(this,arguments);};
  }`;
  for(const p of [driver,escort]){await p.read(observe);await wait(p,"window.danceHero&&sharedFleet.live&&!s.local.paused");}
  const guest=await escort.read("s.localId");
  const wallets=await Promise.all([driver,escort].map(p=>p.read(money)));
  await escort.read("Object.assign(danceHero,BayHotHeels.door);true");
  await escort.tap("KeyF");await wait(escort,"window.danceClub&&s.local.club");
  await escort.read("Object.assign(danceClub,BayLastDanceCast.rail);true");
  await wait(escort,'danceClub.lastDanceStage==="encore"&&document.querySelector("#context").textContent.includes("Take Nessa’s keys")',50000);
  await escort.tap("KeyF");
  await wait(driver,state+"?.starter==="+JSON.stringify(guest));
  await wait(escort,state+'?.phase==="pickup"');
  await driver.read("Object.assign(danceHero,BayDriving.world("+car+",-1.75,-.1),{yaw:"+car+".yaw});true");
  await driver.tap("KeyE");await wait(driver,'s.local?.seat==="driver"&&s.local?.vehicleId===BayLastDanceStreet.key');
  // Stage outside the bay, then drive in short pulses and brake. Polling two
  // browser profiles while holding the accelerator can overshoot the curb.
  const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  await driver.read(`{const v=${car},p=BayLastDanceStreet.front;Object.assign(v,{x:p.x,z:p.z-4.7,yaw:p.yaw});BayDriving.settle(v);}`);
  await driver.key("keyDown","Space");
  try{
    const positions=[];
    let target=0;
    for(let attempt=0;attempt<16;attempt++){
      const stopped=await driver.read(`(()=>{const v=${car},p=BayLastDanceStreet.front,r=${state};
        return {z:v.z-p.z,x:v.x-p.x,speed:v.speed,yaw:v.yaw,ready:r?.ready};})()`);
      positions.push(stopped);
      if(stopped.ready==="front")break;
      if(Math.abs(stopped.z-target)<.4)target=target<1?2:-2;
      const code=stopped.z<target?"KeyW":"KeyS";
      await driver.key("keyUp","Space");await driver.key("keyDown",code);
      try{await sleep(340);}finally{await driver.key("keyUp",code);await driver.key("keyDown","Space");}
      await wait(driver,`Math.hypot(${car}.vx,${car}.vz)<.5`,8000);
      // The fare samples clearance after the vehicle physics tick.
      await sleep(170);
    }
    console.log("Getaway curb approaches",positions);
    await wait(driver,state+'?.ready==="front"');
    await wait(escort,state+'?.ready==="front"&&'+state+'.driver==="host"');
    await escort.read("Object.assign(danceClub,BayLastDanceCast.front);true");
    await wait(driver,"s.peers.get("+JSON.stringify(guest)+")?.club?.z<-3");
    await wait(escort,'document.querySelector("#context").textContent.includes("Give Nessa the signal")');
    await escort.tap("KeyF");
    await wait(driver,state+'?.phase==="getaway"&&!!'+state+'.bike');
    await wait(escort,state+'?.phase==="getaway"&&'+state+'.escort==='+JSON.stringify(guest)+"&&!!"+state+".bike");
    await escort.capture?.("last-dance-friends.jpg");
    await wait(driver,state+".photo",27000);
    await wait(escort,state+".photo");
    const plate=await driver.read(state+".carLook.plate");
    assert(plate);assert.equal(await escort.read(state+".carLook.plate"),plate);
    await driver.read(`{const v=${car};BayDriving.settle(v);Object.assign(v,BayLastDanceStreet.drop);}`);
    await Promise.all([driver,escort].map((p,i)=>wait(p,money+">"+wallets[i])));
    const totals=await Promise.all([driver,escort].map(p=>p.read(money)));
    assert.deepEqual(totals.map((v,i)=>v-wallets[i]),[180,180],"Both partners receive the single photographed fare");
  }catch(error){
    const details=`(()=>{const v=${car},r=${state};return {phase:r?.phase,ready:r?.ready,driver:r?.driver,seat:s.local?.seat,
      x:v?.x,z:v?.z,yaw:v?.yaw,speed:v?.speed,context:document.querySelector("#context")?.textContent};})()`;
    for(const [label,p] of [["driver",driver],["escort",escort]])console.error("Last Dance "+label,await p.read(details).catch(()=>null));
    throw error;
  }finally{await driver.key("keyUp","Space");}
  console.log("PASS a guest watched the curtain call and cued Nessa inside while the host drove the blue coupe to the front curb. Both browsers saw the camera bike and its shot, then received the same one-time photographed fare.");
};
