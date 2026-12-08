const assert=require("node:assert/strict");

const sharedCar='sharedFleet.vehicles.get("palma-grid/14")';

// The solo Motor Park test drives the Red Clay grid and follows these drivers
// back to their bays. Start this RTC test at the corresponding returning save.
async function seedAfterRace(host,send){
  const pit=await host.read("({park:BayMotorPark.pitBay(14),stand:BayMotorPark.pitStand(14),event:'clay',place:2})");
  return send("Page.addScriptToEvaluateOnNewDocument",{source:`{
    const save=JSON.parse(localStorage.getItem("sundownBay.v1")||"{}");
    save.pitBook={...save.pitBook,"palma-grid/14":${JSON.stringify(pit)}};
    localStorage.setItem("sundownBay.v1",JSON.stringify(save));
  }`});
}

async function observe(p){
  await p.read(`{
    window.palmaWatch={streetFrames:0,overheadFrames:0};
    const people=BayLocals.animatePeople;
    BayLocals.animatePeople=function(walkers,dt,driver,cars,space,clock,valid,rain,rail,foot){
      if(foot)palmaWatch.walker=foot;
      palmaWatch.driver=driver;
      return people.apply(this,arguments);
    };
    const street=BayView.prototype.drawStreetList;
    BayView.prototype.drawStreetList=function(items){
      const v=window.sharedFleet?.vehicles.get("palma-grid/14");
      if(v&&items.some(([model,x,y,z])=>model==="palma-grid/livery-hatch-14"&&Math.hypot(v.x-x,v.z-z)<.05))
        ++palmaWatch.streetFrames;
      return street.apply(this,arguments);
    };
    const overhead=BayCoastCupArt.mapCar;
    BayCoastCupArt.mapCar=function(ctx,v,x,y,s,n){
      const result=overhead.apply(this,arguments);
      if(n===14&&v===window.sharedFleet?.vehicles.get("palma-grid/14"))++palmaWatch.overheadFrames;
      return result;
    };
  }`);
}

async function borrow(host,wait){
  await observe(host);
  await wait(host,"window.palmaWatch?.walker&&BayPalmaPaddock.people.some(p=>p.number===14)");
  // Place the walker at the paddock. F and E do all the talking and boarding.
  await host.read(`{const ada=BayPalmaPaddock.people.find(p=>p.number===14);
    Object.assign(palmaWatch.walker,{x:ada.x+.35,z:ada.z+2.05,yaw:Math.atan2(-.35,-2.05)});}`);
  await wait(host,'document.querySelector("#context").innerText.includes("Talk to Ada")');
  await host.tap("KeyF");await wait(host,'document.querySelector("#speech:not([hidden]) strong")?.textContent==="Ada Ríos"');
  await host.read(`{const v=BayPalmaPaddock.people.find(p=>p.number===14).car;
    Object.assign(palmaWatch.walker,BayDriving.world(v,-1.9,0),{yaw:v.yaw});}`);
  await host.tap("KeyE");await wait(host,"palmaWatch.driver?.garageKey==='palma-grid/14'");
  // The bay slopes away from the timing hut. Hold the handbrake while the
  // host waits in the city for the three guests to dial the room code.
  await host.key("keyDown","Space");
  assert(await host.read("palmaWatch.driver.palmaBorrowed"));
}

async function check(host,rider,watcher,{wait,click,menu}){
  async function changeCamera(p){
    await p.tap("Escape");await wait(p,'document.querySelector("#pause-tab-settings")');
    await p.read('document.querySelector("#pause-tab-settings").click()');
    await click(p,"Camera view");await p.tap("Escape");
  }
  for(const p of [rider,watcher]){
    await observe(p);await click(p,"Return to city");
    await wait(p,'s.peers.get("host")?.seat==="driver"&&s.peers.get("host").vehicleId==="palma-grid/14"');
    await wait(p,"sharedFleet.spawned.has('palma-grid/14')&&palmaWatch.walker&&"+sharedCar+"?.palmaNumber===14");
    assert.deepEqual(await p.read(`((v)=>[v.kind,v.color,v.palmaTeam])(${sharedCar})`),["hatch","#42afa5",14]);
    assert(!await p.read("JSON.parse(localStorage.getItem('sundownBay.v1'))?.pitBook?.['palma-grid/14']"));
  }
  await changeCamera(watcher);await wait(watcher,'!document.querySelector("#world").hidden');
  // The timing shelter is west of the active bays. A fixed observer can watch
  // both the drive and the empty hatch without standing on the pit apron.
  const faceHatch=`{const v=${sharedCar},p=palmaWatch.walker;p.yaw=Math.atan2(v.x-p.x,v.z-p.z);}`;
  const timingShelter=(p,x)=>p.read(`Object.assign(palmaWatch.walker,{x:${x},z:680.3,y:BayNorthCounty.floor(${x},680.3)});`+faceHatch);
  await timingShelter(watcher,66);await watcher.tap("KeyZ");
  await watcher.tap("KeyX");
  await wait(watcher,"JSON.parse(localStorage.getItem('sundownBay.camera')).foot===true");
  await rider.read(`{const v=${sharedCar};Object.assign(palmaWatch.walker,BayDriving.world(v,1.85,-.1),{yaw:v.yaw});}`);
  await wait(watcher,"palmaWatch.streetFrames>0");await wait(rider,"palmaWatch.overheadFrames>0");
  await rider.tap("KeyE");await wait(rider,'s.local?.vehicleId==="palma-grid/14"&&s.local.seat==="passenger"');
  const seatedFrame=await rider.read("palmaWatch.overheadFrames");
  await wait(rider,"s.local.seat==='passenger'&&palmaWatch.overheadFrames>"+seatedFrame);
  const riderId=await rider.read("s.localId");
  for(const p of [host,watcher])await wait(p,`sharedFleet.occupant(${sharedCar},"passenger")===${JSON.stringify(riderId)}`);
  const start=await host.read(`({x:${sharedCar}.x,z:${sharedCar}.z})`);
  const moved=`Math.hypot(${sharedCar}.x-(${start.x}),${sharedCar}.z-(${start.z}))>2`;
  await host.key("keyUp","Space");
  await host.key("keyDown","KeyW");
  try{await wait(host,moved);}finally{await host.key("keyUp","KeyW");}
  await host.key("keyDown","Space");
  try{
    for(const p of [host,rider,watcher])await wait(p,moved+"&&Math.abs("+sharedCar+".speed)<.3");
    await watcher.read(faceHatch);await watcher.tap("KeyX");
    const parkedFrame=await watcher.read("palmaWatch.streetFrames");
    await wait(watcher,"palmaWatch.streetFrames>"+(parkedFrame+2));
    await rider.capture("meetup-palma-number-overhead.jpg");await watcher.capture("meetup-palma-number-street.jpg");
    await rider.tap("KeyE");await wait(rider,'s.local.kind==="foot"&&document.querySelector("#mode").textContent==="On foot"');
    await timingShelter(rider,64);
    await host.tap("KeyE");await wait(host,'s.local.kind==="foot"&&document.querySelector("#mode").textContent==="On foot"');
  }finally{await host.key("keyUp","Space");}
  for(const [p,view] of [[rider,"overheadFrames"],[watcher,"streetFrames"]]){
    await wait(p,`!sharedFleet.occupant(${sharedCar},"driver")&&!sharedFleet.occupant(${sharedCar},"passenger")`);
    const before=await p.read("palmaWatch."+view);
    await wait(p,"palmaWatch."+view+">"+before+"&&"+sharedCar+".palmaNumber===14");
  }
  await watcher.tap("KeyZ");await changeCamera(watcher);
  for(const p of [rider,watcher])await menu(p);
  console.log("PASS Ada loaned her Red Clay hatch before the guests rejoined. Both cameras drew number 14 on the replicated chassis; E boarded a passenger, W moved both players and the number stayed on the empty car.");
}

module.exports={seedAfterRace,borrow,check};
