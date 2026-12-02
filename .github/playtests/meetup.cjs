const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

module.exports=async function({js,guest,sessionId,send,tap,guestMenu,until,click}){
  const host={read:js,menu:()=>tap("KeyJ")},visitor={read:guest,menu:guestMenu,id:sessionId};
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
  await openMap(visitor);const own=await mark(visitor,72,72);
  await openMap(host);const shared=await mark(host,0,0);
  assert(Math.hypot(own.x-shared.x,own.z-shared.z)>55);
  await click(js,"Share meetup");
  await until(guest,'[...document.querySelectorAll("#panelBody button")].some(b=>!b.hidden&&b.textContent.includes("Route to meetup"))');
  assert(await guest(samePin("mapObservation.pin",own)),"An unopened invitation must leave the guest's route alone");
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
  console.log("PASS guest kept a personal pin while the open map received an invitation, routed to the host's pin, met on the street, then regained the previous radar destination.");
};
