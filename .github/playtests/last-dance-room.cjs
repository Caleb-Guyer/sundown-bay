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
  const book='JSON.parse(localStorage.getItem("sundownBay.v1")).lastDance';
  assert(await escort.read(book+".trusted"),"Only the returning guest brings Nessa’s trust into this room");
  async function takeKeys(session){
    const previous=await driver.read(state+"?.id??null");
    if(!await escort.read("!!s.local.club")){
      await escort.read("Object.assign(danceHero,BayHotHeels.door);true");
      await escort.tap("KeyF");await wait(escort,"window.danceClub&&s.local.club");
    }
    await escort.read("Object.assign(danceClub,BayLastDanceCast.rail);true");
    await wait(escort,'danceClub.lastDanceStage==="encore"&&danceClub.actors[1].keyOffer&&Math.abs(danceClub.actors[1].z-1.72)<.18',50000);
    await wait(driver,"s.peers.get("+JSON.stringify(guest)+")?.club?.trustedDance");
    await escort.tap(session?"KeyF":"KeyG");
    for(const p of [driver,escort])await wait(p,state+"?.starter==="+JSON.stringify(guest)+"&&"+state+".phase==='pickup'&&"+
      state+".id!=="+JSON.stringify(previous)+"&&!!"+state+".session==="+session);
    await driver.read("Object.assign(danceHero,BayDriving.world("+car+",-1.75,-.1),{yaw:"+car+".yaw});true");
    await driver.tap("KeyE");await wait(driver,'s.local?.seat==="driver"&&s.local?.vehicleId===BayLastDanceStreet.key');
  }
  // Stage outside the bay, then drive in short pulses and brake. Polling two
  // browser profiles while holding the accelerator can overshoot the curb.
  const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  async function parkAndCue(){
    await driver.read(`{const v=${car},p=BayLastDanceStreet.front;Object.assign(v,{x:p.x,z:p.z-4.7,yaw:p.yaw});BayDriving.settle(v);}`);
    await driver.key("keyDown","Space");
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
    await Promise.all([driver,escort].map(p=>wait(p,state+'?.phase==="getaway"&&'+state+'.escort==='+JSON.stringify(guest))));
  }
  async function fare(delta,from){
    await Promise.all([driver,escort].map((p,i)=>wait(p,money+"==="+(from[i]+delta))));
    const id=await driver.read(state+".id");
    for(const p of [driver,escort])assert.equal(await p.read(book+".receipts.filter(r=>r==="+JSON.stringify(id)+").length"),1);
  }
  const wallets=await Promise.all([driver,escort].map(p=>p.read(money)));
  try{
    await takeKeys(false);await parkAndCue();
    for(const p of [driver,escort])await wait(p,"!!"+state+".bike");
    await escort.capture?.("last-dance-friends.jpg");
    await wait(driver,state+".photo",27000);
    await wait(escort,state+".photo");
    const plate=await driver.read(state+".carLook.plate");
    assert(plate);assert.equal(await escort.read(state+".carLook.plate"),plate);
    await driver.read(`{const v=${car};BayDriving.settle(v);Object.assign(v,BayLastDanceStreet.drop);}`);
    await fare(180,wallets);
    await driver.key("keyUp","Space");await driver.tap("KeyE");await wait(driver,'s.local?.kind==="foot"&&!s.local.seat');
    const before=await Promise.all([driver,escort].map(p=>p.read(money)));
    await takeKeys(true);await parkAndCue();
    await escort.tap("KeyF");await wait(escort,'s.local?.kind==="foot"&&!s.local.club');
    await escort.read("Object.assign(danceHero,BayDriving.world("+car+",1.85,-.1),{yaw:"+car+".yaw});true");
    await escort.tap("KeyE");await wait(escort,'s.local?.seat==="passenger"&&s.local?.vehicleId===BayLastDanceStreet.key');
    await wait(driver,'sharedFleet.occupant('+car+',"passenger")==='+JSON.stringify(guest));
    await driver.read(`{const v=${car};Object.assign(v,BayLastDanceStreet.sessionDrop);BayDriving.settle(v);}`);
    for(const p of [driver,escort])await wait(p,state+'.phase==="handoff"&&'+state+'.pay===0');
    await escort.tap("KeyE");await wait(escort,'s.local?.kind==="foot"&&!s.local.seat');
    await escort.read("Object.assign(danceHero,{x:BayLastDanceStreet.sessionDesk.x,z:BayLastDanceStreet.sessionDesk.z});true");
    await wait(driver,'s.peers.get('+JSON.stringify(guest)+')?.kind==="foot"&&Math.hypot(s.peers.get('+JSON.stringify(guest)+').x-BayLastDanceStreet.sessionDesk.x,s.peers.get('+JSON.stringify(guest)+').z-BayLastDanceStreet.sessionDesk.z)<1.5');
    await wait(escort,'BayLastDanceCast.sessionAtMic('+state+',true)&&document.querySelector("#context:not([hidden])")?.textContent.includes("F")');
    await escort.capture?.("last-dance-friends-sol-fm.jpg");
    await escort.tap("KeyF");await fare(650,before);
    assert(await driver.read(state+'.session&&'+state+'.phase==="won"'));
  }catch(error){
    const details=`(()=>{const v=${car},r=${state};return {phase:r?.phase,ready:r?.ready,driver:r?.driver,seat:s.local?.seat,
      x:v?.x,z:v?.z,yaw:v?.yaw,speed:v?.speed,context:document.querySelector("#context")?.textContent};})()`;
    for(const [label,p] of [["driver",driver],["escort",escort]])console.error("Last Dance "+label,await p.read(details).catch(()=>null));
    throw error;
  }finally{await driver.key("keyUp","Space");}
  console.log("PASS a returning guest chose both fares at the rail, signaled Nessa inside and then rode shotgun to Sol FM. Each browser received the original $180 photo fare and a separate $650 receipt after the guest delivered at the microphone.");
};
