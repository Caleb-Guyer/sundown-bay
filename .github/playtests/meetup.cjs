const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

module.exports=async function({js,guest,sessionId,send,tap,guestMenu,until,click}){
  const host={read:js,menu:()=>tap("KeyM")},visitor={read:guest,menu:guestMenu,id:sessionId};
  const players=[host,visitor];
  const status='document.querySelector(".atlas-location [role=status]")?.textContent';
  const map='.pause-canvas';
  const panelOpen="!document.querySelector('#panel').hidden";
  async function openMap(player){
    if(await player.read(panelOpen))await player.read("document.querySelector('#closePanel').click()");
    await player.menu();await until(player.read,'!!document.querySelector(".pause-canvas")');
  }
  async function mark(player,wx,wz){
    const {read,id}=player;
    const [x,y]=await read(`(()=>{
      const r=document.querySelector("${map}").getBoundingClientRect(),s=Math.min(r.width/555,r.height/425);
      const p=mapObservation.position,center=p.z>198||p.x>265?p:{x:45,z:6};
      return [r.left+r.width/2+(${wx}-center.x)*s,r.top+r.height/2-(${wz}-center.z)*s];
    })()`);
    for(const type of ["mousePressed","mouseReleased"]){
      await send("Input.dispatchMouseEvent",{type,x,y,button:"left",buttons:type==="mousePressed"?1:0,clickCount:1},id);
    }
    await until(read,"!!mapObservation.pin && !document.querySelector('[aria-label=\"Clear waypoint\"]').hidden");
    return read("({x:mapObservation.pin.x,z:mapObservation.pin.z,name:mapObservation.pin.name})");
  }
  const samePin=(expr,p)=>`${expr} && Math.hypot(${expr}.x-(${JSON.stringify(p.x)}),${expr}.z-(${JSON.stringify(p.z)}))<1`;
  async function screenshot(id,label){
    const {data}=await send("Page.captureScreenshot",{format:"jpeg",quality:86},id);
    const dir=path.join(__dirname,"curb-wire-proof");fs.mkdirSync(dir,{recursive:true});
    fs.writeFileSync(path.join(dir,"meetup-"+label+".jpg"),Buffer.from(data,"base64"));
  }
  const legendVisible='!!document.querySelector(".atlas-key.meetup:not([hidden])")';
  async function checkControls(read){
    const controls=await read(`(()=>{
      const rect=s=>document.querySelector(s).getBoundingClientRect();
      const compass=rect(".atlas-north"),jobs=rect(".atlas-tools"),key=rect(".atlas-legend");
      const separate=(a,b)=>a.right+3<=b.left||a.left>=b.right+3||a.bottom+3<=b.top||a.top>=b.bottom+3;
      return [compass.width>0&&jobs.width>0&&key.width>0,separate(compass,jobs),separate(jobs,key),separate(compass,key)];
    })()`);
    assert(controls.every(Boolean),"Compass, job toggle and legend must remain visible and separated");
  }
  await openMap(visitor);const own=await mark(visitor,72,72);
  await openMap(host);const shared=await mark(host,0,0);
  assert.equal(own.name,"Biscayne Street & Marquee Street");assert.equal(shared.name,"Luna Boulevard & Tideway");
  assert.equal(await guest(legendVisible),false);
  await checkControls(guest);
  await click(js,"Share meetup");
  await until(guest,'[...document.querySelectorAll("#panelBody button")].some(b=>!b.hidden&&b.textContent.includes("Route to meetup"))');
  assert(await guest(samePin("mapObservation.pin",own)),"An unopened invitation must leave the guest's route alone");
  assert.equal(await guest(legendVisible),true);
  assert.equal(await guest('getComputedStyle(document.querySelector(".atlas-key.meetup i")).borderTopColor'),"rgb(99, 196, 255)");
  assert(await guest('!!document.querySelector("button[aria-label=\'Replace meetup\']:not([hidden])")'));
  assert((await guest(status)).includes(own.name));
  assert((await guest("document.querySelector('.atlas-meetup').textContent")).includes(shared.name));
  // Check the same in-flight invitation on a narrow screen, then restore the
  // normal remote profile to capture the actual Chromebook-size map.
  try{
    await send("Emulation.setDeviceMetricsOverride",{width:360,height:640,deviceScaleFactor:1,mobile:false},sessionId);
    await until(guest,"innerWidth===360");await checkControls(guest);
  }finally{await send("Emulation.clearDeviceMetricsOverride",{},sessionId);}
  await until(guest,"innerWidth>650");await checkControls(guest);
  await screenshot(sessionId,"offered");
  await click(guest,"Route to meetup");
  await until(guest,samePin("mapObservation.pin",shared));
  await until(guest,samePin("window.drawnRoute?.at(-1)",shared));
  assert.equal(await guest("mapObservation.pin.kind"),"friend-meetup");
  assert((await guest(status)).includes(shared.name));
  await screenshot(sessionId,"accepted");
  for(const player of players)await player.menu();
  await until(guest,samePin("window.observedTarget",shared));
  for(const player of players)await until(player.read,"!!window.drivingHero&&driveObservation.local?.paused===false");
  // Stage the long trips separately. The final approach is ordinary walking
  // input in the guest browser and crosses the data channel to the host.
  await js(`Object.assign(drivingHero,{x:${shared.x},z:${shared.z}});true`);
  await until(guest,samePin("driveObservation.remote",shared));
  assert(await js("!!driveObservation.meetup"),"The first arrival waits for their friend");
  await guest(`Object.assign(drivingHero,{x:${shared.x}-10*Math.sin(walkHeading),z:${shared.z}-10*Math.cos(walkHeading)});true`);
  await until(js,`Math.abs(Math.hypot(driveObservation.remote.x-(${shared.x}),driveObservation.remote.z-(${shared.z}))-10)<.3`);
  const forward={code:"KeyW",key:"w",windowsVirtualKeyCode:87};
  try{
    await send("Input.dispatchKeyEvent",{type:"keyDown",...forward},sessionId);
    for(const player of players)await until(player.read,"driveObservation.phase==='connected'&&!driveObservation.meetup");
  }finally{await send("Input.dispatchKeyEvent",{type:"keyUp",...forward},sessionId);}
  await until(guest,samePin("window.observedTarget",own));
  await openMap(visitor);assert.equal(await guest(legendVisible),false);await visitor.menu();
  console.log("PASS guest kept a personal pin while the open map received an invitation, routed to the host's pin, met on the street, then regained the previous radar destination.");
};
