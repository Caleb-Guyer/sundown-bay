const assert=require("node:assert/strict");
const observe="if(window.BayFriendWorld&&!window.worldObserved){window.worldObserved=true;const original=BayFriendWorld.World.prototype.tick;BayFriendWorld.World.prototype.tick=function(t){window.sharedFleet=this;return original.call(this,t);};}";
const car=id=>"sharedFleet.vehicles.get("+JSON.stringify(id)+")";
const distance=(value,p)=>"Math.hypot("+value+".x-("+p.x+"),"+value+".z-("+p.z+"))";
// Observe the trace that actually reaches the driver's Overhead renderer after the room relays the shot.
function observeRiderShot(riderId){
  const readEvent=sharedFleet.env.cityEvent,draw=BayStreetAction.map;
  let event=null;
  sharedFleet.env.cityEvent=function(who,e){
    if(who===riderId&&e[0]==="shot"&&!e[10]){
      event=e;sharedFleet.env.cityEvent=readEvent;
    }
    return readEvent.apply(this,arguments);
  };
  BayStreetAction.map=function(ctx,action){
    const result=draw.apply(this,arguments);
    const trace=event&&action.traces.find(t=>t.x===event[1]&&t.z===event[3]&&t.ex===event[4]&&t.ez===event[6]);
    if(trace){
      window.riderShot={trace:[trace.x,trace.y,trace.z,trace.ex,trace.ey,trace.ez],hit:event[8]};
      BayStreetAction.map=draw;
    }
    return result;
  };
}
// Run in the driver's browser against the real strip and the current traffic.
function stripApproach(vehicle,b,traffic){
  const mat=b.strip,body=bayCarLayout(vehicle.kind),front=Math.max(...body.axles);
  for(const edge of [b.side,-b.side])for(const forward of [1,-1]){
    const across=edge*(mat.halfWidth+body.track*.5),yaw=mat.yaw+(forward===1?0:Math.PI);
    const pose=along=>({...BayDriving.world(mat,across,forward*(along-front)),yaw,kind:vehicle.kind});
    const start=pose(-.86),end=pose(.12);
    if(traffic.some(v=>v!==vehicle&&(BayDriving.contact(start,v)||BayDriving.contact(end,v))))continue;
    return {start,side:-edge*forward,axle:front};
  }
  return null;
}
async function check({host,mover,spectator,wait,click,menu}){
  for(const p of [host,mover,spectator])await click(p,"Return to city");
  try{
    for(const p of [host,mover,spectator])await wait(p,'window.sharedFleet?.live&&s.local?.kind==="foot"&&!s.local.paused');
    // Two guests are about to board beside the default spawn. Watch from the
    // Ocean Drive sidewalk, clear of the curbside car's departure.
    await host.read(`{const step=BayRescue.Service.prototype.step;
      BayRescue.Service.prototype.step=function(dt,e){
        Object.assign(e.hero,{x:156.5,z:-27});
        BayRescue.Service.prototype.step=step;return step.apply(this,arguments);
      };}`);
    await wait(host,"Math.hypot(s.local.x-156.5,s.local.z+27)<.3");
    await wait(host,'[...sharedFleet.vehicles.values()].some(v=>v.path&&Math.abs(v.speed)>2)');
    const ambient=await host.read('(()=>{const [id,v]=[...sharedFleet.vehicles].find(([,v])=>v.path&&Math.abs(v.speed)>2);return {id,x:v.x,z:v.z,kind:v.kind};})()');
    for(const p of [mover,spectator]){
      const v=car(ambient.id);
      await wait(p,v+"?.kind==="+JSON.stringify(ambient.kind)+"&&"+distance(v,ambient)+">1.25");
    }
    const moverId=await mover.read("s.localId"),riderId=await spectator.read("s.localId");
    const feet=await Promise.all([mover,spectator].map(p=>p.read("({x:s.local.x,z:s.local.z})")));
    const motel="coupe@149.00,-22.80",first=car(motel);
    await host.read("(()=>{const v="+first+",p="+JSON.stringify(feet)+";if(p.some(q=>Math.hypot(v.x-q.x,v.z-q.z)>4.9)){BayDriving.settle(v);v.x=(p[0].x+p[1].x)*.5-1.7;v.z=(p[0].z+p[1].z)*.5+.5;}return true;})()");
    await wait(mover,distance(first,feet[0])+"<5.05");
    await mover.tap("KeyE");await wait(mover,'s.local?.seat==="driver"');
    const key=await mover.read("s.local.vehicleId"),v=car(key);
    await wait(spectator,"sharedFleet.occupant("+v+",'driver')==="+JSON.stringify(moverId));
    await spectator.tap("KeyE");await wait(spectator,'s.local?.seat==="passenger"');
    await wait(host,'s.peers.get('+JSON.stringify(riderId)+')?.vehicleId==='+JSON.stringify(key));
    async function selectDestination(p,id){
      await wait(p,'document.querySelector(".atlas-county")');
      return p.read('(()=>{const list=document.querySelector(".atlas-county");list.value='+JSON.stringify(id)+';list.dispatchEvent(new Event("change"));return list.selectedOptions[0].textContent;})()');
    }
    await spectator.tap("KeyM");const own=await selectDestination(spectator,"ridge-lookout");
    await mover.tap("KeyM");const stop=await selectDestination(mover,"quarry-sheds");
    const mapStatus='document.querySelector(".atlas-location [role=status]")?.textContent';
    await wait(spectator,mapStatus+"==="+JSON.stringify("Driver’s GPS · "+stop));
    const ask=`document.querySelector('button[aria-label="Suggest stop to driver"]')`;
    const accept=`document.querySelector('button[aria-label="Take passenger’s route"]')`;
    await spectator.read(ask+".click()");await wait(mover,accept+"?.textContent.includes("+JSON.stringify(own)+")");
    assert.equal(await mover.read(mapStatus),"Waypoint · "+stop,"Request requires the driver's choice");
    assert(!await host.read("sharedFleet.stopRequest"),"Request stayed with the occupied car");
    await mover.capture?.("meetup-passenger-stop.jpg");
    await mover.read(accept+".click()");await wait(spectator,mapStatus+"==="+JSON.stringify("Driver’s GPS · "+own));
    await mover.read(`document.querySelector('button[aria-label="Clear waypoint"]').click()`);
    await wait(spectator,mapStatus+"==="+JSON.stringify("Waypoint · "+own));
    await selectDestination(mover,"quarry-sheds");await mover.tap("KeyM");await spectator.tap("KeyM");
    await wait(spectator,'document.querySelector("#objectiveTag").textContent==="Driver’s GPS"&&document.querySelector("#objectiveText").textContent.includes('+JSON.stringify(stop)+')');
    assert(await spectator.read('document.querySelector("#firstControls").hidden&&document.querySelector("#context").textContent.includes("suggest a stop")'));
    const clear=async(first,second)=>spectator.read(`(()=>{
      const a=document.querySelector(${JSON.stringify(first)}).getBoundingClientRect();
      const b=document.querySelector(${JSON.stringify(second)}).getBoundingClientRect();
      return !a.width||!b.width||a.left>=b.right||a.right<=b.left||a.bottom<=b.top||a.top>=b.bottom;
    })()`);
    assert(await clear("#receiverCard","#objective"),"Passenger radio and route must stay legible");
    assert(await clear("#context",".vehicle"),"Exit hint must leave room for the speedometer");
    assert(await clear("#context",".radar"),"Exit hint must leave room for the minimap");
    await spectator.capture?.("meetup-passenger-gps.jpg");
    assert(!await host.read("sharedFleet.receivedRoute"),"Only the passenger adopts this GPS");
    const start=await mover.read("({x:"+v+".x,z:"+v+".z})");
    await mover.key("keyDown","KeyW");
    try{await wait(mover,distance(v,start)+">2.2");}finally{await mover.key("keyUp","KeyW");}
    await mover.key("keyDown","Space");
    try{
      for(const p of [spectator,host])await wait(p,distance(v,start)+">1.5&&Math.abs("+v+".speed)<3.6");
      await spectator.tap("KeyE");await wait(spectator,'s.local?.kind==="foot"&&!sharedFleet.seat()');
      await spectator.tap("KeyM");await wait(spectator,mapStatus+"==="+JSON.stringify("Waypoint · "+own));await spectator.tap("KeyM");
      console.log("PASS a passenger suggested a private stop, the driver accepted on the map, and the rider saw the new route, its removal and their original pin at the curb.");
    }finally{await mover.key("keyUp","Space");}
    // Bring a second parked car to the curb. Once both players have boarded
    // with E, stage their full-size cars on an empty road before the impact.
    const foot=await spectator.read("({x:s.local.x,z:s.local.z,yaw:s.local.yaw})");
    const vacancy=await mover.read("({x:"+v+".x,z:"+v+".z,yaw:"+v+".yaw})");
    await mover.key("keyDown","KeyW");
    try{await wait(spectator,distance(v,foot)+">9");}
    finally{await mover.key("keyUp","KeyW");}
    await mover.key("keyDown","Space");
    try{await wait(mover,"Math.abs("+v+".speed)<1");}finally{await mover.key("keyUp","Space");}
    const second=await host.read("(()=>{const [id,v]=[...sharedFleet.vehicles].find(([id,v])=>id!=="+JSON.stringify(key)+"&&v.kind==='hatch'&&!v.path&&!v.owner&&!v.serviceCar&&!v.stockId&&!v.meetCar&&!v.guestId&&!v.greenId);BayDriving.settle(v);Object.assign(v,"+JSON.stringify(vacancy)+");return id;})()");
    const other=car(second);await wait(spectator,distance(other,foot)+"<3.1");
    await spectator.tap("KeyE");
    try{await wait(spectator,'s.local?.vehicleId==='+JSON.stringify(second)+'&&s.local.seat==="driver"');}
    catch(error){
      const state=await spectator.read("({pose:s.local,lease:sharedFleet.seat()?.key,pending:sharedFleet.pending?.key,toast:document.querySelector('#toast')?.innerText,near:[...sharedFleet.vehicles].map(([id,v])=>[id,Math.hypot(v.x-s.local.x,v.z-s.local.z)]).sort((a,b)=>a[1]-b[1]).slice(0,4)})");
      throw Error(error.message+" at second driver's door "+JSON.stringify(state));
    }
    const line=await host.read("(()=>{const cars=[...sharedFleet.vehicles].filter(([k])=>!"+JSON.stringify([key,second])+".includes(k)).map(e=>e[1]);for(const x of [1.25,73.25,-70.75,145.25])for(let z=-124;z<112;z+=5){if(cars.every(v=>Math.abs(v.x-x)>4||v.z<z-6||v.z>z+31))return {x,z};}throw Error('Occupied collision fixture');})()");
    const stage=(vehicle,z)=>"(()=>{const v="+vehicle+";BayDriving.settle(v);Object.assign(v,{x:"+line.x+",z:"+z+",yaw:0});return true;})()";
    await spectator.read(stage(other,line.z+24));await mover.read(stage(v,line.z));
    await wait(host,distance(v,line)+"<.2&&"+distance(other,{x:line.x,z:line.z+24})+"<.2");
    await wait(mover,distance(other,{x:line.x,z:line.z+24})+"<.2");
    await mover.key("keyDown","KeyW");
    try{await wait(host,"sharedFleet.contacts.revision("+JSON.stringify(key)+")>0",45000);}
    finally{await mover.key("keyUp","KeyW");}
    for(const p of [mover,spectator,host]){
      await wait(p,v+".damage?.front>.1&&"+other+".damage?.rear>.1");
      await wait(p,other+".z>"+(line.z+24.1));
    }
    const damage=await host.read("["+v+".damage.front,"+other+".damage.rear]");
    // Stage the wanted signal at the guest's normal outgoing pose boundary.
    // The host must dispatch the real road and air units and send their motion
    // across RTC. The six-star gameplay suite covers earning the signal.
    for(const p of [host,mover,spectator])await p.read(`{const draw=window.drawBayMap;
      window.drawBayMap=function(ctx,state){if(state.mode==="radar")window.visibleBlocks=state.roadblocks;return draw.apply(this,arguments);};}`);
    await spectator.read("window.restoreWantedSend=s.send;s.send=function(m){return restoreWantedSend.call(this,m.t==='p'?{...m,wanted:5}:m);};true");
    try{
      for(const p of [mover,spectator])await wait(p,"[...sharedFleet.vehicles.keys()].some(id=>id.startsWith('unit:'))");
      const id=await host.read("[...sharedFleet.vehicles.keys()].find(id=>id.startsWith('unit:'))");
      await wait(host,"sharedFleet.env.response().some(row=>row[1]==='air')");
      for(const p of [mover,spectator])await wait(p,"sharedFleet.vehicles.has("+JSON.stringify(id)+")&&sharedFleet.env.response().some(row=>row[1]==='air')");
      const block="window.visibleBlocks?.find(b=>b.roomOwner==="+JSON.stringify(riderId)+")";
      for(const p of [host,mover,spectator])await wait(p,block+"?.strip",12000);
      const blockade=await host.read(block+".roomId");
      for(const p of [mover,spectator])assert.equal(await p.read(block+".roomId"),blockade);
      // Stage at rest, with one front wheel just short of a clear end of the mat.
      // W supplies all the motion across it. Local city traffic keeps running.
      await wait(mover,`(()=>{const car=${v},b=${block};
        if(!b?.strip||b.roomId!==${blockade})return false;
        if(car.flatSide||car.wrecked)throw Error("Strip test needs a running car with inflated tires");
        const p=(${stripApproach})(car,b,sharedFleet.env.fleet());if(!p)return false;
        BayDriving.settle(car);Object.assign(car,{x:p.start.x,z:p.start.z,yaw:p.start.yaw});
        window.stripRun=p;return true;})()`,6000);
      const approach=await mover.read("window.stripRun");
      await mover.key("keyDown","KeyW");
      try{
        await wait(mover,v+".flatSide==="+approach.side+"&&"+v+".flatAxle==="+approach.axle,7000);
      }catch(error){
        const result=await mover.read(`(()=>{const car=${v},b=${block};
          return {block:b?.roomId,strip:b?.strip,position:[car.x,car.z,car.yaw],speed:car.speed,
            tire:[car.flatSide,car.flatAxle],contacts:sharedFleet.env.fleet().filter(v=>v!==car&&BayDriving.contact(car,v)).map(v=>sharedFleet.key(v))};})()`);
        throw Error(error.message+" Strip approach "+JSON.stringify({approach,result}));
      }finally{await mover.key("keyUp","KeyW");}
      for(const p of [host,spectator])await wait(p,v+".flatSide==="+approach.side+"&&"+v+".flatAxle==="+approach.axle+"&&"+block+"?.roomId==="+blockade+"&&"+block+"?.strip",6000);
      console.log("PASS three drivers saw the same checkpoint on their minimaps. Another driver's tire went flat crossing its live strip.");
    }finally{await spectator.read("s.send=restoreWantedSend;true");}
    console.log("PASS real RTC traffic, both front doors, two human-driven cars collided, police and helicopter",JSON.stringify({ambient:ambient.id,key,second,damage,moverId,riderId}));
  }finally{for(const p of [host,mover,spectator])await menu(p);}
}
async function fourSeats(host,guests,{wait,click,menu}){
  const people=[host,...guests],wagon='sharedFleet.vehicles.get("marlin-crew-wagon")';
  await menu(host);
  for(const p of people){
    await click(p,"Mark the four-seat wagon");
    await wait(p,'!document.querySelector("#panel:not([hidden])")&&s.local?.kind==="foot"');
    await p.read(`{const previous=BayRescue.Service.prototype.step;
      BayRescue.Service.prototype.step=function(dt,e){window.crewWalker=e.hero;return previous.apply(this,arguments);};}`);
  }
  const seats=["driver","passenger","rear-left","rear-right"];
  for(const [i,p] of people.entries()){
    await wait(p,"window.crewWalker&&"+wagon);
    await p.read(`{const v=${wagon},spot=BayDriving.world(v,${i%2?1.85:-1.85},${i>1?-1.12:-.1});
      Object.assign(crewWalker,spot,{yaw:v.yaw});}`);
    await p.tap("KeyE");await wait(p,'s.local?.vehicleId==="marlin-crew-wagon"&&s.local.seat==='+JSON.stringify(seats[i]));
  }
  const ids=await Promise.all(people.map(p=>p.read("s.localId")));
  for(const p of people)await wait(p,JSON.stringify(seats)+".every((seat,i)=>sharedFleet.occupant("+wagon+",seat)==="+JSON.stringify(ids)+"[i])");
  await host.tap("KeyM");
  await wait(host,'document.querySelector(".atlas-county")');
  const stop=await host.read(`(()=>{const list=document.querySelector(".atlas-county");list.value="ridge-lookout";
    list.dispatchEvent(new Event("change"));return list.selectedOptions[0].textContent;})()`);
  await host.tap("KeyM");
  for(const p of guests)await wait(p,'document.querySelector("#objectiveTag").textContent==="Driver’s GPS"&&document.querySelector("#objectiveText").textContent.includes('+JSON.stringify(stop)+')');
  await guests[2].capture("meetup-four-seat-wagon.jpg");
  const start=await host.read("({x:"+wagon+".x,z:"+wagon+".z})");
  await host.key("keyDown","KeyW");
  try{await wait(host,distance(wagon,start)+">6");}finally{await host.key("keyUp","KeyW");}
  await host.key("keyDown","Space");
  try{for(const p of people)await wait(p,distance(wagon,start)+">4&&Math.abs("+wagon+".speed)<1");}
  finally{await host.key("keyUp","Space");}
  await guests[1].tap("KeyE");await wait(guests[1],'s.local?.kind==="foot"&&!s.local.seat');
  await wait(host,"!sharedFleet.occupant("+wagon+",'rear-left')&&sharedFleet.occupant("+wagon+",'rear-right')==="+JSON.stringify(ids[3]));
  console.log("PASS four room-code players marked the Marlin wagon, took four distinct seats with E, shared the driver's Lantern Ridge GPS, drove together and let one rear passenger out.");
  for(const p of people){
    if(await p.read("Boolean(s.local.seat)")){await p.tap("KeyE");await wait(p,'s.local?.kind==="foot"');}
    // The body becomes visible to friends while the exit animation is still
    // running. Wait for the player to have their own walking controls back.
    await wait(p,'document.querySelector("#mode").textContent==="On foot"&&!s.local.seat');
    if(p===guests[0]){
      await wait(p,"s.clubGuests().some(f=>f.id==='host')");await menu(p);
      await wait(p,"document.querySelector('ul[aria-label=\"Drivers in this room\"]')?.textContent.includes('Host · Hot Heels')");
      await click(p,"Route to Hot Heels");
      await wait(p,"document.querySelector('#objectiveText').textContent.includes('Hot Heels')");
    }
    await p.read(`{const open=BayHotHeels.open;
      BayHotHeels.open=function(){return window.crewClub=open.apply(this,arguments);};
      for(const [method,index] of [["map",4],["draw",7]]){
        const paint=BayHotHeels[method];BayHotHeels[method]=function(){
          const friends=arguments[index]||[];window.clubScene={view:method,ids:friends.map(f=>f.id),ball:friends.some(f=>f.roll?.phase==="roll"),ring:friends.some(f=>f.rings?.shot)};
          return paint.apply(this,arguments);};
      }
      Object.assign(crewWalker,BayHotHeels.door);}`);
    await wait(p,"Math.hypot(s.local.x-BayHotHeels.door.x,s.local.z-BayHotHeels.door.z)<1&&document.querySelector('#context').textContent.includes('Hot Heels')");
    await p.tap("KeyF");await wait(p,"s.local?.club");
  }
  const player=guests[1],watcher=guests[0],playerId=ids[2];
  await watcher.tap("Escape");await watcher.read('document.querySelector("#pause-tab-settings").click()');await click(watcher,"Camera view");await watcher.tap("Escape");
  await wait(watcher,"window.clubScene?.view==='draw'&&clubScene.ids.length===3");
  await wait(host,"window.clubScene?.view==='map'&&clubScene.ids.length===3");
  for(const [i,p] of people.entries()){
    await wait(p,"window.clubScene?.ids.length===3&&s.drawables().length===0");
    await p.read("Object.assign(crewClub,{x:"+[16.5,17.05,18,19.7][i]+",z:-.10,yaw:0});true");
  }
  await player.tap("KeyF");await wait(player,"s.local.club?.roll?.phase==='aim'");
  for(let i=0;i<3;i++)await player.tap("KeyD");
  const liveRoll="s.clubGuests().find(p=>p.id==="+JSON.stringify(playerId)+")?.roll";
  await wait(watcher,liveRoll+"?.aim===3");await watcher.tap("KeyF");
  assert(!await watcher.read("Boolean(crewClub.game)"),"A spectator cannot interrupt a friend's round");
  for(let i=0;i<5;i++){
    await wait(player,"crewClub.game?.phase==='aim'&&crewClub.game.balls==="+i+"&&Math.abs(1-crewClub.game.age%2)<.14");
    await player.tap("KeyF");
    await wait(watcher,"clubScene.ball&&"+liveRoll+"?.balls==="+i+"&&document.querySelector('#context').textContent.includes('Ball "+(i+1)+"/5')");
    if(i===0)await watcher.capture("meetup-hot-heels-at-the-rail.jpg");
  }
  await wait(player,"!crewClub.game&&crewClub.rollBest>0");
  const high=await player.read("crewClub.rollBest");
  await wait(watcher,"document.querySelector('#context').textContent.includes('best "+high+"')");
  await watcher.tap("KeyF");await wait(player,"document.querySelector('#context').textContent.includes('at the rail')");
  await watcher.tap("KeyE");
  for(const [i,p] of people.entries()){
    await p.read("Object.assign(crewClub,{x:"+[19.7,17.35,18,16.5][i]+",z:13.2,yaw:0});true");
  }
  await player.tap("KeyF");await wait(player,"s.local.club?.rings?.throws.length===0");
  await wait(watcher,"document.querySelector('#context').textContent.includes('Ring 1/5')");
  await watcher.tap("KeyF");assert(!await watcher.read("Boolean(crewClub.game)"));
  for(let i=0;i<5;i++){
    await wait(player,"crewClub.game?.throws.length==="+i+"&&!crewClub.game.shot&&crewClub.game.age>.73&&crewClub.game.age<.82");
    await player.tap("KeyF");
    if(i===0){
      await Promise.all([host,watcher,guests[2]].map(p=>wait(p,"clubScene.ring")));
      await watcher.capture("meetup-palma-rings.jpg");
    }
  }
  await wait(player,"!crewClub.game&&crewClub.ringBest>0");
  const ringBest=await player.read("crewClub.ringBest");
  await wait(watcher,"document.querySelector('#context').textContent.includes('best "+ringBest+"/15')");
  await watcher.tap("KeyF");await wait(player,"document.querySelector('#context').textContent.includes('at the line')");
  await watcher.tap("KeyE");
  for(const p of people){
    await p.read("Object.assign(crewClub,{x:0,z:-3.92});true");await p.tap("KeyF");
    await wait(p,"s.local?.kind==='foot'&&!s.local.club");
  }
  await wait(host,"s.drawables().length===3&&!s.clubGuests().length");
  console.log("PASS all four entered Hot Heels, watched the arcade and courtyard in both views, exchanged turns and returned to the street. Visiting scores",high,ringBest);
  const tumbler=guests[2],peer=JSON.stringify(await tumbler.read("s.localId"));
  await tumbler.tap("Digit5");
  await Promise.all([host,watcher].map(p=>wait(p,`s.drawable(undefined,${peer})?.tumble?.knees.length===2`)));
  await wait(tumbler,"s.local?.tumble?.settled");
  await tumbler.tap("Digit5");
  for(const p of [host,watcher])await wait(p,`s.drawable(undefined,${peer})?.kind==='foot'&&!s.peers.get(${peer}).tumble`);
  console.log("PASS a friend toppled outside the club, shared their joint pose with the other players, and stood back up with 5.");
}
// After every peaceful visit and both races, take the vacant motel wagon out for a separate drive.
async function passengerShot(host,driver,rider,wait){
  const id="marlin-crew-wagon",v=car(id);
  const road=await host.read(`(()=>{const car=${v},traffic=[...sharedFleet.vehicles.values()].filter(other=>other!==car);
    for(let z=-124;z<112;z+=5)if(traffic.every(t=>Math.abs(t.x-1.25)>4||t.z<z-7||t.z>z+24)){
      Object.assign(car,{x:1.25,z,yaw:0});BayDriving.settle(car);return {x:car.x,z:car.z};
    }throw Error("No clear approach for the shared wagon");
  })()`);
  for(const [p,side] of [[driver,-1],[rider,1]]){
    await wait(p,`s.local.kind==="foot"&&${distance(v,road)}<.2`);
    await p.read(`Object.assign(crewWalker,BayDriving.world(${v},${side*1.85},-.10),{yaw:${v}.yaw});true`);
    await p.tap("KeyE");await wait(p,`s.local?.vehicleId==="${id}"&&s.local?.seat==="${side<0?"driver":"passenger"}"`);
  }
  const driverId=await driver.read("s.localId"),riderId=await rider.read("s.localId");
  await driver.read(`(${observeRiderShot})(${JSON.stringify(riderId)});true`);
  await rider.tap("Tab");await wait(rider,'document.querySelector(".weapon-dial button")');
  await rider.tap("Digit1");
  const weaponHUD='document.querySelector("#streetWeapon:not([hidden])")?.textContent';
  await wait(rider,weaponHUD+"?.includes('8 / 8')");
  await rider.read(`{const fire=BayStreetAction.Action.prototype.fire;
    BayStreetAction.Action.prototype.fire=function(){const result=fire.apply(this,arguments);
      if(result&&this.slot===1){const t=this.traces.at(-1);window.firedTrace=[t.x,t.y,t.z,t.ex,t.ey,t.ez];BayStreetAction.Action.prototype.fire=fire;}
      return result;};}`);
  await driver.key("keyDown","KeyW");
  try{
    await wait(driver,distance(v,road)+">2.2");await rider.tap("KeyB");
  }finally{await driver.key("keyUp","KeyW");}
  await driver.key("keyDown","Space");
  try{
    await wait(rider,weaponHUD+"?.includes('7 / 8')&&window.firedTrace");
    await wait(driver,"window.riderShot");
    const fired=await rider.read("firedTrace"),seen=await driver.read("riderShot");
    assert(seen.trace.every((value,i)=>Math.abs(value-fired[i])<.05),"The driver sees the same start and end as the passenger");
    assert.notEqual(seen.hit,id,"The shot clears the occupied car");
    for(const p of [driver,rider,host]){
      assert.deepEqual(await p.read(`[sharedFleet.occupant(${v},"driver"),sharedFleet.occupant(${v},"passenger")]`),[driverId,riderId]);
    }
    await rider.tap("Digit0");await wait(rider,'document.querySelector("#streetWeapon").hidden');
    console.log("PASS a passenger opened the weapon wheel, fired a sidearm while the driver accelerated and holstered it. The driver rendered the same trace and kept the wheel.");
  }finally{await driver.key("keyUp","Space");}
}
async function shotgunCrash(host,driver,rider,wait,back){
  const v=car("marlin-crew-wagon");
  const approach={x:85,z:-221,yaw:0};
  if(await back.read('Boolean(s.local?.vehicleId)')){
    await back.read('BayDriving.settle(sharedFleet.vehicles.get(s.local.vehicleId));true');
    await back.tap("KeyE");
  }
  await wait(back,'s.local.kind==="foot"&&!s.local.seat&&document.querySelector("#mode").textContent==="On foot"');
  for(const p of [driver,rider]){
    await p.read(`window.shotgunCrash={};const previousFall=BayStreetAction.stepFall;
      BayStreetAction.stepFall=function(actor){
        const f=actor.down?.fall;
        if(actor===crewWalker&&f?.ejection&&!shotgunCrash.first){
          shotgunCrash.first=[actor.x,actor.z];
        }
        const result=previousFall.apply(this,arguments);
        if(actor===crewWalker&&f?.ejection){
          shotgunCrash.peak=Math.max(shotgunCrash.peak||0,f.lift);
          if(f.ejection.landed)shotgunCrash.landed=true;
        }
        return result;
      };true`);
  }
  await driver.read(`BayDriving.settle(${v});Object.assign(${v},${JSON.stringify(approach)});true`);
  for(const p of [host,rider,back])await wait(p,distance(v,approach)+"<.4");
  await back.read(`Object.assign(crewWalker,BayDriving.world(${v},-1.85,-1.12),{yaw:${v}.yaw});true`);
  await back.tap("KeyE");await wait(back,'s.local?.vehicleId==="marlin-crew-wagon"&&s.local.seat==="rear-left"');
  {
    await back.read(`window.benchPeak=0;const sample=BayCarAccess.benchPose;
      BayCarAccess.benchPose=function(car,side,id,now){
        const pose=sample.apply(this,arguments);
        if(pose&&side===-1&&car===${v}&&id===sharedFleet.occupant(car,"rear-left")){
          window.benchPeak=Math.max(benchPeak,Math.abs(pose.pitch));
        }
        return pose;
      };true`);
  }
  await driver.read(`Object.assign(${v},{speed:35,vx:0,vz:35});true`);
  await driver.key("keyDown","KeyW");
  try{
    await Promise.all([driver,rider].map(p=>wait(p,"window.shotgunCrash.peak>.65",10000)));
  }finally{await driver.key("keyUp","KeyW");}
  await rider.capture?.("meetup-shotgun-crash.jpg");
  await Promise.all([driver,rider].map(p=>wait(p,"shotgunCrash.landed",8000)));
  await wait(back,"benchPeak>.12",8000);
  assert.equal(await host.read(`${v}.rearImpact?.left===sharedFleet.occupant(${v},"rear-left")`),true);
  assert.equal(await back.read("s.local.seat"),"rear-left");
  await back.capture?.("meetup-rear-cabin.jpg");
  await wait(host,`${v}.windshieldBroken&&!sharedFleet.occupant(${v},"passenger")&&!sharedFleet.occupant(${v},"driver")`);
  const left=await driver.read("shotgunCrash.first"),right=await rider.read("shotgunCrash.first");
  assert(right[0]-left[0]>.45,"The friends leave through opposite sides of the same windshield");
  console.log("PASS a room-code friend riding shotgun went through the windshield and landed. The host recorded the rear-seat impact, the rear passenger saw the recoil and kept their seat.");
}
module.exports={observe,check,fourSeats,passengerShot,shotgunCrash};
