const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

module.exports=async function windshield({js,send,waitFor,tap,errors,mode}){
  await js(`window.glassQA={};const q=glassQA;
    const attend=BaySoftSand.Beach.prototype.attend;
    BaySoftSand.Beach.prototype.attend=function(dt,t,h,ground){q.hero=h;q.ground=ground;return attend.apply(this,arguments);};
    const camera=BayCamera.prototype.update;
    BayCamera.prototype.update=function(){q.rig=this;return camera.apply(this,arguments);};
    const fire=BayStreetAction.Action.prototype.fire;
    BayStreetAction.Action.prototype.fire=function(){q.action=this;return fire.apply(this,arguments);};
    const locals=BayLocals.animatePeople;
    BayLocals.animatePeople=function(people,dt,car,cars){q.car=car;q.cars=cars;return locals.apply(this,arguments);};
    true`);
  await waitFor("q.hero&&q.cars&&q.rig");
  await js(`q.v=q.cars.find(v=>v.kind==="hatch"&&v.path&&v.owner?.phase==="drive");
    if(!q.v)throw Error("Expected occupied city hatchback");
    q.owner=q.v.owner;
    Object.assign(q.v,{x:72,z:47,yaw:Math.PI,wait:90});BayDriving.settle(q.v);
    const x=q.v.x+bayCarLayout(q.v.kind).seatX;
    Object.assign(q.hero,{x,z:43,y:q.ground(x,43),yaw:0});q.rig.changeZoom(-.32);q.rig.reset(q.hero,0);true`);
  async function snap(label){
    const folder=path.join(__dirname,"curb-wire-proof");fs.mkdirSync(folder,{recursive:true});
    const {data}=await send("Page.captureScreenshot",{format:"jpeg",quality:91});
    fs.writeFileSync(path.join(folder,mode+"-windshield-"+label+".jpg"),Buffer.from(data,"base64"));
  }
  await tap("Digit1");await waitFor("!document.querySelector('#streetWeapon').hidden");await snap("occupied");
  await tap("Space");await waitFor("q.v.windshieldBroken===true");assert(!await js("!!q.owner.down"));
  await waitFor("document.querySelector('#streetWeapon').textContent.includes('7 / 8')");
  await waitFor("q.action&&!q.action.cool");
  await tap("Space");await waitFor("q.v.downSeats?.[-1]===q.owner && q.owner.down?.dead");
  await snap("slumped");
  await tap("Digit0");
  await js(`const door=BayDriving.world(q.v,-1.65,-.2);Object.assign(q.hero,door,{y:q.ground(door.x,door.z)});q.rig.reset(q.hero,q.v.yaw);true`);
  await tap("KeyE");await waitFor("q.car===q.v&&!q.v.downSeats?.[-1]",20000);
  assert(await js("q.owner.down?.dead&&!q.owner.down.seatedIn"));
  assert.equal(await js("audioStarts+cursorRequests"),0);assert.deepEqual(errors,[]);
  console.log("PASS Front glass stopped the first shot, the same driver slumped after the second, and the driver seat cleared for the player. Muted throughout.");
};

module.exports.response=async function({js,waitFor,tap,errors}){
  await js(`window.responseQA={seconds:0};const q=responseQA;
    const beatStep=BayOceanBeat.Round.prototype.step;
    BayOceanBeat.Round.prototype.step=function(dt){q.beat=this;q.seconds+=dt;return beatStep.apply(this,arguments);};
    const attend=BaySoftSand.Beach.prototype.attend;
    BaySoftSand.Beach.prototype.attend=function(dt,t,h,f){q.hero=h;q.floor=f;return attend.apply(this,arguments);};
    const update=BayCamera.prototype.update;
    BayCamera.prototype.update=function(){q.rig=this;return update.apply(this,arguments);};true`);
  await waitFor("q.hero&&q.rig&&q.beat");
  await js(`const place=(p,x,z)=>Object.assign(p,{x,z,y:q.floor(x,z),yaw:0});
    place(q.hero,72,40);place(q.beat.actor,72,34);q.rig.reset(q.hero,0);
    q.beat.phase="post";q.beat.seat=0;q.beat.time=65;true`);
  await tap("Digit1");await waitFor("!document.querySelector('#streetWeapon').hidden");
  const idle=await js("q.seconds");await waitFor("q.seconds>"+(idle+1.6));
  assert(await js("document.querySelector('#healthReadout').hidden&&!q.beat.actor.responseAim"));
  await tap("Space");await waitFor("q.beat.actor.responseAim");
  assert(await js("document.querySelector('#healthReadout').hidden"),"warning precedes damage");
  await waitFor("!document.querySelector('#healthReadout').hidden");
  const health=await js("document.querySelector('#healthReadout').textContent");
  assert(Number(health.match(/\d+/)?.[0])<100);
  await tap("Digit0");await waitFor("!q.beat.actor.responseAim");
  const lower=await js("q.seconds");await waitFor("q.seconds>"+(lower+2.8));
  assert.equal(await js("document.querySelector('#healthReadout').textContent"),health);
  assert.equal(await js("audioStarts+cursorRequests"),0);assert.deepEqual(errors,[]);
  console.log("PASS Officer gave a warning, returned fire, damaged the player and lowered the weapon when the player holstered.");
};
