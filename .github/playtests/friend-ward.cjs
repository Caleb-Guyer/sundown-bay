const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");

module.exports=async function visitWard({js,guest,send,sessionId,until,click,settings,guestMenu,guestTap,tap}){
  const host={read:js,tap},visitor={read:guest,session:sessionId,tap:code=>guestTap(code,code.slice(3).toLowerCase(),code.charCodeAt(3))};
  const people=[host,visitor];
  const records=`(()=>{const c=JSON.parse(localStorage.getItem("sundownBay.v1")||"{}").civic||{};
    return [c.bookings||0,c.discharges||0,c.followups||{},c.effects||{}]})()`;
  const before=await Promise.all(people.map(p=>p.read(records)));
  const observe=`{window.wardQA={};
    const update=BayCamera.prototype.update;BayCamera.prototype.update=function(){wardQA.rig=this;return update.apply(this,arguments)};
    const brief=BayCivicLife.brief;BayCivicLife.brief=function(r){if(r.place==="ward")wardQA.room=r;return brief(r)};
    const mesh=BayView.prototype.draw;BayView.prototype.draw=function(key,x,y,z){
      if(wardQA.room&&typeof key==="string"&&key.startsWith("friend/body/"))wardQA.mesh={x,z,key};
      return mesh.apply(this,arguments);
    };
    const map=BayRecoveryWard.map;BayRecoveryWard.map=function(ctx,r,visitors){
      wardQA.dots=(visitors||[]).map(v=>[v.id,v.x,v.z]);return map.apply(this,arguments);
    };
  }`;
  for(const p of people){
    await p.read(observe);await until(p.read,"!!wardQA.rig&&!!window.drivingHero");
  }
  async function forward(p,condition){
    const w={code:"KeyW",key:"w",windowsVirtualKeyCode:87};
    await send("Input.dispatchKeyEvent",{type:"keyDown",...w},p.session);
    try{await until(p.read,condition);}
    finally{await send("Input.dispatchKeyEvent",{type:"keyUp",...w},p.session);}
  }
  async function walk(p,x,z,indoors){
    const actor=indoors?"wardQA.room":"drivingHero";
    await p.read(`{const goal=wardQA.goal={arrived:false};(function steer(){
      if(wardQA.goal!==goal)return;
      const actor=${actor},dx=${x}-actor.x,dz=${z}-actor.z,yaw=Math.atan2(dx,dz);
      if(Math.hypot(dx,dz)<.16)goal.arrived=true;
      if(${indoors})actor.yaw=yaw;else wardQA.rig.yaw=wardQA.rig.wantedYaw=yaw;
      requestAnimationFrame(steer);
    })()}`);
    try{if(!await p.read("wardQA.goal.arrived"))await forward(p,"wardQA.goal.arrived");}
    finally{await p.read("wardQA.goal=null");}
  }
  async function enter(p){
    await p.read("Object.assign(drivingHero,{x:-102.2,z:58.5,y:.16,yaw:Math.PI});wardQA.rig.reset(drivingHero,Math.PI);true");
    await walk(p,-102.2,44.9,false);await p.read("wardQA.rig.yaw=wardQA.rig.wantedYaw=Math.PI/2");
    await forward(p,"!!driveObservation.local?.ward&&!!wardQA.room");
    await walk(p,24.35,10,true);
  }
  await enter(host);
  await until(guest,"driveObservation.wardGuests().length===1&&!driveObservation.drawable()");
  await settings(guest,guestMenu);
  await guest('[...document.querySelectorAll("#panelBody summary")].find(s=>s.textContent==="Meetups and racing").parentElement.open=true');
  await click(guest,"Route to Ward 2");
  await until(guest,"window.observedTarget?.ward&&Math.hypot(observedTarget.x-BayCountyVisits.stairs.x,observedTarget.z-BayCountyVisits.stairs.z)<.1");
  await enter(visitor);
  await walk(host,24.35,8.65,true);await js("wardQA.room.yaw=Math.PI");
  await walk(visitor,24.35,5.15,true);await guest("wardQA.room.yaw=0");
  await until(guest,'driveObservation.local?.outfit==="garnet"');
  await until(js,'driveObservation.wardGuests().some(p=>p.outfit==="garnet"&&Math.abs(p.z-5.15)<.5)');
  await until(js,'Math.abs(wardQA.mesh?.z-5.15)<.5');
  await until(guest,'wardQA.dots?.some(p=>p[0]==="host"&&Math.abs(p[2]-8.65)<.5)');
  await visitor.tap("KeyF");
  await until(guest,'!document.querySelector("#speech").hidden&&!!document.querySelector("#speech strong").textContent');
  const dir=path.join(__dirname,"curb-wire-proof");fs.mkdirSync(dir,{recursive:true});
  for(const [p,name] of [[host,"street"],[visitor,"overhead"]]){
    const {data}=await send("Page.captureScreenshot",{format:"jpeg",quality:90},p.session);
    fs.writeFileSync(path.join(dir,"meetup-ward-"+name+".jpg"),Buffer.from(data,"base64"));
  }
  await walk(visitor,24.35,10,true);await guest("wardQA.room.yaw=Math.PI/2");
  await forward(visitor,"driveObservation.local?.kind==='foot'&&drivingHero.y>3.8");
  await until(js,"driveObservation.wardGuests().length===0&&driveObservation.drawable()?.kind==='foot'&&!!driveObservation.local.ward");
  await walk(host,24.35,14.8,true);await walk(host,15,15,true);await walk(host,10,15,true);await walk(host,10,20,true);
  await host.tap("KeyF");
  await until(guest,"driveObservation.wardGuests().length===0&&driveObservation.drawable()?.kind==='foot'");
  assert.deepEqual(await Promise.all(people.map(p=>p.read(records))),before);
  console.log("PASS friends walked upstairs, found Ward 2 from the multiplayer roster, saw one another in Street and Overhead, visited a patient and used separate doors with their own hospital records.");
};
