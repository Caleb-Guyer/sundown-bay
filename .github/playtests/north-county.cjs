const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const driftPilot=require("./drift-pilot.cjs");

module.exports=async function northCounty({js,send,waitFor,tap,key,mode}){
  await js(`window.countyQA={};const q=countyQA;
    const house=BayPalmLeague.House.prototype.step;BayPalmLeague.House.prototype.step=function(dt,e){q.h=e.hero;q.floor=e.ground;q.car=e.driver();q.stand=e.stand;return house.apply(this,arguments);};
    const traffic=BayLocals.animatePeople;BayLocals.animatePeople=function(people,dt,car,cars){q.cars=cars;return traffic.apply(this,arguments);};
    const cam=BayCamera.prototype.update;BayCamera.prototype.update=function(){q.rig=this;return cam.apply(this,arguments);};
    const brief=BayCivicLife.brief;BayCivicLife.brief=function(r){q.room=r;return brief.apply(this,arguments);};
    q.at=(p,x,z,yaw=0)=>Object.assign(p,{x,z,y:q.floor(x,z),yaw});true`);
  await waitFor("q.h&&q.rig&&q.cars");
  const folder=path.join(__dirname,"curb-wire-proof");fs.mkdirSync(folder,{recursive:true});
  async function photo(name){const {data}=await send("Page.captureScreenshot",{format:"jpeg",quality:85});fs.writeFileSync(path.join(folder,mode+"-county-"+name+".jpg"),Buffer.from(data,"base64"));}
  await js("q.at(q.h,-94.60,62.2,Math.PI);q.rig.reset(q.h,Math.PI);true");
  async function walkTo(x,z){
    await js(`q.rig.reset(q.h,Math.atan2(${x}-q.h.x,${z}-q.h.z));true`);
    await key("keyDown","KeyW");
    try{await waitFor(`Math.hypot(q.h.x-(${x}),q.h.z-(${z}))<.37`,8000);}
    finally{await key("keyUp","KeyW");}
  }
  await walkTo(-94.60,58.57);await walkTo(-102.2,58.57);
  await js("q.rig.reset(q.h,Math.PI);true");
  await key("keyDown","KeyW");
  try{await waitFor('q.h.y>3.85&&document.querySelector("#context").textContent.includes("upstairs")',14000);}
  finally{await key("keyUp","KeyW");}
  await tap("KeyF");await waitFor('q.room?.stairs&&q.room.place==="ward"');await photo("ward");
  await js("q.room.yaw=Math.atan2(23.8-q.room.x,5-q.room.z);true");await key("keyDown","KeyW");
  try{await waitFor('document.querySelector("#context").textContent.includes("Visit Odessa")',9000);}
  finally{await key("keyUp","KeyW");}
  await tap("KeyF");await waitFor('document.querySelector("#speech:not([hidden]) strong")?.textContent.includes("Odessa")');
  async function bedsideWalk(x,z){
    await js(`q.room.yaw=Math.atan2(${x}-q.room.x,${z}-q.room.z);true`);
    await key("keyDown","KeyW");
    try{await waitFor(`Math.hypot(q.room.x-${x},q.room.z-${z})<.24`,7000);}
    finally{await key("keyUp","KeyW");}
  }
  await bedsideWalk(24.35,6.55);await bedsideWalk(25.95,6.55);
  await tap("KeyF");await waitFor("q.room.callBay===1");await photo("call-light");
  await waitFor('q.room.callBay!==1&&document.querySelector("#speech:not([hidden]) strong")?.textContent==="Nurse Noemí"',60000);
  await photo("bedside");await bedsideWalk(24.35,6.55);
  await js("q.room.yaw=Math.atan2(25-q.room.x,10-q.room.z);true");await key("keyDown","KeyW");
  try{await waitFor('Math.hypot(q.room.x-25,q.room.z-10)<1.5&&BayCivicLife.brief(q.room).p.stairs',9000);}
  finally{await key("keyUp","KeyW");}
  await tap("KeyF");await waitFor('q.h.y>3.5&&document.querySelector("#mode").textContent.toLowerCase().includes("foot")');
  await tap("KeyM");const selector='document.querySelector(\'select[aria-label="Route to a county destination"]\')';
  await waitFor(selector);
  await js(`const choices=${selector};choices.value="quarry-sheds";choices.dispatchEvent(new Event("change"));true`);
  await waitFor('document.querySelector(".atlas-location").textContent.includes("Old Quarry")');await photo("ridge-map");await tap("KeyM");
  // The long drive from Lantern Key is covered by the in-memory road pilot. Start at this parking card in the browser.
  await js(`q.drift=q.cars.find(v=>v.clubBuild?.id==="switch");const spot=q.stand(q.drift,-1);
    q.at(q.h,spot.x,spot.z,q.drift.yaw);q.rig.reset(q.h,q.drift.yaw);true`);
  await tap("KeyE");await waitFor("q.car===q.drift",16000);
  await waitFor('document.querySelector("#context").textContent.includes("Chalk on the Cut")');
  await photo("old-quarry");
  await js(`q.drive=(${driftPilot.toString()})(false);q.inputs=new Set();
    q.hold=next=>{
      for(const code of [...q.inputs])if(!next.includes(code)){window.dispatchEvent(new KeyboardEvent("keyup",{code,bubbles:true}));q.inputs.delete(code);}
      for(const code of next)if(!q.inputs.has(code)){window.dispatchEvent(new KeyboardEvent("keydown",{code,bubbles:true}));q.inputs.add(code);}
    };
    const score=BayDriftCard.score;BayDriftCard.score=function(run,v,dt){
      q.card=run;const result=score(run,v,dt);q.hold(result==="finish"?[]:q.drive(v,run));return result;
    };true`);
  await tap("KeyN");
  try{
    await waitFor('q.card?.points>0',60000);await photo("chalk-corner");
    await waitFor('JSON.parse(localStorage.getItem("sundownBay.v1"))?.driftCards?.hill?.points>0',90000);
  }catch(e){throw Error(e.message+" "+JSON.stringify(await js("({at:[q.drift.x,q.drift.z],speed:q.drift.speed,gate:q.card?.i,clock:q.card?.time,points:q.card?.points,text:document.querySelector('#objectiveText').textContent})")));}
  finally{await js("q.hold([]);true");}
  await photo("chalk-finish");
  await key("keyDown","Space");try{await waitFor("Math.abs(q.drift.speed)<.8",12000);}finally{await key("keyUp","Space");}
  await tap("KeyE");await waitFor('!q.car&&document.querySelector("#mode").textContent.toLowerCase().includes("foot")');
  await js(`const timing=BayDriftCard.board;q.at(q.h,timing.x,timing.z-3.4,0);q.rig.reset(q.h,0);true`);
  await walkTo(152,640.1);await tap("KeyF");await waitFor("document.querySelector('.quarry-slip')?.width===480");
  const cb='Array.from(document.querySelectorAll("#panelBody button")).find(b=>b.innerText.includes("Call Lena"))';
  await js(cb+".click()");
  await waitFor('document.querySelector("#panelBody [aria-live=polite]")?.innerText.includes("crusher")');
  const slip=await js('JSON.parse(localStorage.getItem("sundownBay.v1")).quarrySlip');
  assert.equal(slip.card.corners.length,2);assert.equal(slip.card.points,slip.card.corners[0]+slip.card.corners[1]);
  await photo("timing-slip");
  const button=text=>'Array.from(document.querySelectorAll("#panelBody button")).find(b=>b.innerText.includes('+JSON.stringify(text)+'))';
  await js(button("Take the carbon to Ocean Drive")+".click()");await waitFor('document.querySelector("#panel").hidden');
  const palm=await js('BayOnGreen.routes.find(r=>r.id==="ocean").post');
  await js(`q.at(q.h,${palm.x},${palm.z}-3.4,0);q.rig.reset(q.h,0);true`);
  await walkTo(palm.x,palm.z-.65);await tap("KeyF");await waitFor(button("Leave your quarry carbon"));
  await js(button("Leave your quarry carbon")+".click()");
  await waitFor('JSON.parse(localStorage.getItem("sundownBay.v1")).palmQuarryCopy?.number===1');
  await waitFor('document.querySelector(".quarry-slip")?.width===480');await photo("palm-carbon");
  await js(button("Run the quarry car against Lena")+".click()");await waitFor('document.querySelector("#panel").hidden');
  await js("q.at(q.h,151.95,50.9,0);q.rig.reset(q.h,0);true");await photo("palm-clock-case");
  // The road trip is driven in the local input harness. At the starting light
  // use the same car that actually earned this browser's two corner scores.
  await js(`const door=q.stand(q.drift,-1);q.at(q.h,door.x,door.z,q.drift.yaw);q.rig.reset(q.h,q.drift.yaw);true`);
  await waitFor('Math.hypot(q.h.x-q.drift.x,q.h.z-q.drift.z)<3&&document.querySelector("#mode").textContent==="On foot"');
  await tap("KeyE");
  try{await waitFor('q.car===q.drift&&document.querySelector("#mode").textContent.includes("Caleta")',16000);}
  catch(error){throw Error(error.message+" "+JSON.stringify(await js('({driver:[q.h.x,q.h.z],car:[q.drift.x,q.drift.z,q.drift.speed,q.drift.wrecked],mode:document.querySelector("#mode").textContent,prompt:document.querySelector("#context").innerText})')));}
  await js(`q.leftCar={x:q.drift.x,z:q.drift.z,yaw:q.drift.yaw};
    q.gridSpace=()=>{const r=BayOnGreen.route("ocean");
      for(const z of [-16,-20.6,-18.5,-13,-11])for(const x of [3.1,5.4,1.2]){
        const p=BayOnGreen.roadPoint(r,x,z);
        if(q.cars.every(v=>v===q.drift||Math.hypot(v.x-p.x,v.z-p.z)>16||!BayDriving.contact({...q.drift,...p},v)))return p;
      }
    };true`);
  await waitFor("!!(q.start=q.gridSpace())",45000);
  await js("q.at(q.drift,q.start.x,q.start.z,0);BayDriving.settle(q.drift);q.rig.reset(q.drift,0);true");
  await waitFor('document.querySelector("#speech").innerText.includes("slip 1")',15000);
  await tap("KeyH");await waitFor('document.querySelector("#speech").innerText.includes("crosswalk")');
  await photo("palm-grid");
  // End the grid fixture in the same accessible parking spot used to board.
  // The independent boat visit starts on foot, clear of the waiting traffic.
  await js("q.at(q.drift,q.leftCar.x,q.leftCar.z,q.leftCar.yaw);BayDriving.settle(q.drift);q.rig.reset(q.drift,q.leftCar.yaw);true");
  await waitFor('document.querySelector("#toast").innerText.includes("Run called off")');
  await tap("KeyE");await waitFor('!q.car&&document.querySelector("#mode").textContent.toLowerCase().includes("foot")',15000);
  await tap("KeyM");await waitFor(selector);
  await js(`const countyMenu=${selector};countyMenu.value="alcatraz";countyMenu.dispatchEvent(new Event("change"));true`);
  await waitFor('document.querySelector(".atlas-location").textContent.includes("Alcatraz")');
  await tap("KeyM");
  await js("q.at(q.h,241.7,-124.73,0);q.rig.reset(q.h,0);true");
  await waitFor('document.querySelector("#roadTurn").textContent.includes("Needle")');
  await tap("KeyE");await waitFor('document.querySelector("#mode").textContent.includes("Needle")');
  await waitFor('document.querySelector("#roadTurn").textContent.includes("channel")');
  await key("keyDown","KeyW");try{await waitFor('Number(document.querySelector("#speed .gear")?.nextSibling?.textContent)>8',10000);}finally{await key("keyUp","KeyW");}
  await photo("island-channel");await tap("KeyM");await waitFor(selector);await photo("bay-chart");
  assert.equal(await js("audioStarts+cursorRequests"),0);
  console.log("PASS",mode,"walked the hospital staircase, greeted an upstairs patient, drove the Switchback at Old Quarry and followed the Alcatraz chart at the helm of the Needle.");
};
