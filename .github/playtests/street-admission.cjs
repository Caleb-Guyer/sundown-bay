const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
function frameStreetBank(care){
  const v=care.service.v;
  if(!care.original()||!v.responseLights||care.sides.size>=2||Math.hypot(v.x-72,v.z-46)>28)return;
  const side=care.sides.has(1)?-1:1,sn=Math.sin(v.yaw),cs=Math.cos(v.yaw);
  const target={x:v.x+.83*side*cs,y:care.floor(v.x,v.z)+2.29,z:v.z-.83*side*sn};
  function score(x,z){
    const dx=x-v.x,dz=z-v.z,gap=Math.hypot(dx,dz),across=(dx*cs-dz*sn)*side,along=Math.abs(dx*sn+dz*cs);
    if(gap>24||across<3||!care.clear(x,z,v))return Infinity;
    const eye={x,y:care.floor(x,z)+1.65,z};
    const walls=care.rig.space?care.rig.space.near(x,z,gap+3):care.rig.obstacles;
    if(BayCamera.safeFraction(eye,target,walls)<.999)return Infinity;
    return Math.abs(across-7)+Math.abs(along-7)*.8;
  }
  // The casualty is on the north/south block at x=72. Both paved sidewalks
  // are outside live traffic. Walk to the opposite one to see the far bank.
  let best=null,rank=Infinity;
  for(const x of [62.4,81.6])for(const z of [33,37,41,45,49,53,57,61]){
    const grade=score(x,z);if(grade<rank){best={x,z};rank=grade;}
  }
  if(!best)return;
  if(care.framedSide!==side||score(care.hero.x,care.hero.z)>rank+5){
    care.at(care.hero,best.x,best.z);care.framedSide=side;
    care.rig.reset(care.hero,Math.atan2(target.x-care.hero.x,target.z-care.hero.z));return;
  }
  const yaw=Math.atan2(target.x-care.hero.x,target.z-care.hero.z);
  if(Math.cos(yaw-care.rig.yaw)<.94)care.rig.reset(care.hero,yaw);
}
function observeStreetLamps(care,Raster){
  const draw=Raster.prototype.draw,present=Raster.prototype.present;
  let before=null,pending=null;
  Raster.prototype.draw=function(name,x,y,z){
    const side=name==="rescue-four-flash1"?1:name==="rescue-four-flash-1"?-1:0,v=care.service?.v;
    if(!side||care.sides.has(side)||!v?.responseLights||!care.original()||!care.hero||this!==this.view?.streetRaster||
      !this.view.budgetStreet||this.view.roadLights||Math.hypot(v.x-x,v.z-z)>.2||
      Math.hypot(care.hero.x-x,care.hero.z-z)>=32)return draw.apply(this,arguments);
    if(before?.length!==this.pixels.length)before=new Uint32Array(this.pixels.length);
    before.set(this.pixels);
    const result=draw.apply(this,arguments),samples=[];
    for(let i=0;i<this.pixels.length;i++){
      const color=this.pixels[i],red=color&255;
      if(color!==before[i]&&red>48&&red>(color>>>8&255)*1.25&&red>(color>>>16&255)*1.25)samples.push(i,color);
    }
    if(samples.length)pending={raster:this,side,samples,place:{side,observer:[care.hero.x,care.hero.z],
      camera:[this.view.basis.camera.x,this.view.basis.camera.z],truck:[v.x,v.z],yaw:v.yaw}};
    return result;
  };
  Raster.prototype.present=function(){
    const result=present.apply(this,arguments);
    if(pending?.raster===this){
      const {samples,side,place}=pending;pending=null;
      for(let j=0;care.original()&&j<samples.length;j+=2)if(this.pixels[samples[j]]===samples[j+1]){
        (care.lampMarks??=[]).push(place);
        care.sides.add(side);care.nearLamps=true;care.lampProof="visible Street lamp banks";break;
      }
    }
    if(care.sides.size===2){Raster.prototype.draw=draw;Raster.prototype.present=present;}
    return result;
  };
}
function observeDispatch(care){
  if(!care.original()||care.receipt)return;
  const service=care.service,person=care.person,shots=care.shots,phase=service.phase;
  // The two banks can be seen on different legs of this very same call.
  // Keep photographing the crew while the truck is stopped between those legs.
  if(service.v.responseLights&&care.sides.size<2&&care.frames%12===0)care.frameBank?.(care);
  if(care.nearLamps&&care.sides.size===2&&!shots.lamps)shots.lamps=care.photo();
  const curb=["scene","rear","sceneRoll","toPatient"].includes(phase)&&person.down?.assigned;
  const lifted=phase==="toTruck"&&person.down?.inCare&&service.cot.occupied&&service.cot.patient.source===person&&service.cot.patient.name===person.name;
  const shot=curb?"curb":lifted?"lift":null;
  if(shot&&!shots[shot]){
    if(care.framing!==shot){
      care.frameCrew();care.framing=shot;care.readyFrame=care.frames+2;
    }else if(care.frames>=care.readyFrame)shots[shot]=care.photo();
  }
  const slip=service.saved.streetSlip;
  if(slip&&slip!==care.previousSlip&&service.recovering?.source===person&&slip.name===person.name){
    care.receipt={...slip};
  }
}
function rescuePhoto(){
  const byId=id=>document.getElementById(id);
  const surface=[byId("overhead"),byId("streetRaster"),byId("world")].find(c=>!c.hidden);
  const copy=document.createElement("canvas");copy.width=surface.width;copy.height=surface.height;
  const ctx=copy.getContext("2d");
  if(surface===byId("world"))ctx.drawImage(byId("sky"),0,0,copy.width,copy.height);
  ctx.drawImage(surface,0,0);
  return copy.toDataURL("image/jpeg",.88).split(",")[1];
}
module.exports=async function admission({js,send,tap,key,waitFor,errors,mode}){
  function saveShot(label,data){
    const dir=path.join(__dirname,"curb-wire-proof");fs.mkdirSync(dir,{recursive:true});
    fs.writeFileSync(path.join(dir,mode+"-record-"+label+".jpg"),Buffer.from(data,"base64"));
  }
  async function snap(label){
    const {data}=await send("Page.captureScreenshot",{format:"jpeg",quality:88});
    saveShot(label,data);
  }
  async function watch(label,condition,seconds){
    const start=Date.now();let next=start+15000;
    while(Date.now()-start<seconds*1000){
      if(await js("care.dispatch&&!care.original()&&!care.receipt"))throw Error("The original dispatch ended without a matching handoff. "+await js("care.status()"));
      if(await js(condition))return;
      if(Date.now()>=next){console.log("PERF rescue",mode,label,await js("care.status()"));next+=15000;}
      await new Promise(resolve=>setTimeout(resolve,250));
    }
    throw Error("Timed out watching "+label+" "+await js("care.status()"));
  }
  await js(`window.careQA={};const care=careQA;
    const green=BayOnGreen.Club.prototype.step;BayOnGreen.Club.prototype.step=function(){care.surf=this.sites[0].v;return green.apply(this,arguments);};
    const work=BayRescue.Service.prototype.step;BayRescue.Service.prototype.step=function(dt,env){
      care.service=this;care.hero=env.hero;care.floor=env.ground;care.clear=env.cotClear;return work.apply(this,arguments);};
    const people=BayLocals.animatePeople;BayLocals.animatePeople=function(list,dt,driver,fleet){care.people=list;care.fleet=fleet;return people.apply(this,arguments);};
    const update=BayCamera.prototype.update;BayCamera.prototype.update=function(){care.rig=this;return update.apply(this,arguments);};
    const clock=BayHours.Clock.prototype.step;BayHours.Clock.prototype.step=function(dt){
      if(!care.clock){care.clock=this;this.wake(1290);}return clock.call(this,dt);};
    const paint=BayRoadLights.Field.prototype.paint;care.sides=new Set();
    care.original=()=>!!care.dispatch&&care.service.call===care.dispatch&&care.dispatch.source===care.person;
    care.frameCrew=()=>{care.at(care.hero,66.5,43.5,1.23);care.rig.reset(care.hero);};
    care.photo=(${rescuePhoto.toString()});care.observe=(${observeDispatch.toString()});care.shots={};
    if(${JSON.stringify(mode)}==="street")care.frameBank=(${frameStreetBank.toString()});
    if(${JSON.stringify(mode)}==="street")(${observeStreetLamps.toString()})(care,BayStreetRaster);
    BayRoadLights.Field.prototype.paint=function(x,z,s,c,length,spread,rgb,gain,blocks){
      const v=care.service?.v;
      if(!v?.responseLights||!care.original()||spread!==.73||rgb[0]!==142||Math.hypot(v.x-x,v.z-z)>2.5||
        Math.hypot(v.x-care.hero.x,v.z-care.hero.z)>=32)return paint.apply(this,arguments);
      const col=Math.floor((x+3.5*s-this.left)*this.size/this.span),row=Math.floor((this.north-z-3.5*c)*this.size/this.span);
      const i=(row*this.size+col)*4,was=this.pixels[i];
      paint.apply(this,arguments);
      if(col>=0&&row>=0&&col<this.size&&row<this.size&&this.pixels[i]>was+16){
        care.sides.add(Math.sign(s*Math.cos(v.yaw)-c*Math.sin(v.yaw)));
        if(Math.hypot(v.x-care.hero.x,v.z-care.hero.z)<32)care.nearLamps=true;
        care.lampProof="ground-light pixels";
      }
    };
    care.at=(h,x,z,yaw=0)=>Object.assign(h,{x,z,y:care.floor(x,z),yaw});
    care.status=()=>JSON.stringify({phase:care.service.phase,age:Math.round(care.service.age),
      blocked:Math.round(care.service.blocked),cursor:Math.round(care.service.cursor),length:Math.round(care.service.line?.length),
      nearby:care.service.blocked>2?care.fleet.filter(v=>v!==care.service.v&&Math.hypot(v.x-care.service.v.x,v.z-care.service.v.z)<10).map(v=>[v.kind,Math.round(v.x),Math.round(v.z)]):[],
      xy:[care.service.v.x,care.service.v.z].map(Math.round),speed:Math.round(care.service.v.speed),frames:care.frames,sides:[...care.sides],banks:care.lampMarks,near:!!care.nearLamps,
      hero:[care.hero.x,care.hero.z].map(Math.round),name:care.person?.name,call:care.service.call.name,shots:Object.keys(care.shots),width:document.querySelector("#world").width,
      panel:document.querySelector("#panel").hidden?"":document.querySelector("#panel").dataset.screen});
    care.frames=0;function sample(){care.frames++;care.observe(care);requestAnimationFrame(sample);}requestAnimationFrame(sample);`);
  await waitFor("care.hero&&care.people?.length&&care.rig&&care.service");
  await js(`care.at(care.hero,72,40);care.rig.reset(care.hero);
    care.person=care.people.find(p=>p.name&&!p.onTour&&!p.palmManaged);care.at(care.person,72,46);care.person.wait=80;`);
  await tap("Digit1");await tap("Space");await waitFor("care.service.call.source===care.person");
  await js("care.dispatch=care.service.call;care.previousSlip=care.service.saved.streetSlip;void 0");
  const name=await js("care.person.name");await tap("Digit0");
  await js("care.at(care.hero,73.8,45.8)");await tap("KeyH");
  await waitFor("document.querySelector('#objectiveText').textContent.includes('Rescue 4')");
  await js("care.at(care.hero,62.4,43.2,1.48);care.rig.reset(care.hero)");
  try{
    await watch("original patient's admission","!!care.receipt",190);
    for(const label of ["lamps","curb","lift"]){
      const data=await js("care.shots."+label);assert(data,"Missing "+label+" on the original dispatch. "+await js("care.status()"));
      saveShot("rescue-"+label,data);
    }
    assert.deepEqual(await js("care.receipt"),await js("JSON.parse(localStorage.getItem('sundownBay.v1')).rescue.streetSlip"));
    console.log("PASS both Rescue 4 light banks near the player during its night response and the original patient's curb, occupied stretcher and receiving slip",mode,await js("({name:care.receipt.name,path:care.lampProof,banks:care.lampMarks||[]})"));
  }catch(err){
    console.log("Playtest state",await js("({phase:care.service.phase,age:care.service.age,blocked:care.service.blocked,xy:[care.service.v.x,care.service.v.z],cot:[care.service.cot.x,care.service.cot.z],call:care.service.call.name,issue:document.querySelector('#toast').innerText,errors:"+JSON.stringify(errors)+"})"));
    await snap("rescue-curb");throw err;
  }
  const record=await js("JSON.parse(localStorage.getItem('sundownBay.v1')).rescue.streetSlip");assert.equal(record.name,name);assert.equal(record.assisted,false);
  await js("care.at(care.hero,BayPalmClinic.site.desk.x,BayPalmClinic.site.desk.z);care.rig.reset(care.hero)");await tap("KeyF");
  await waitFor("document.querySelector('#panelBody').textContent.includes('The Laundry Line')");
  await js("Array.from(document.querySelectorAll('#panelBody button')).find(b=>b.textContent.includes('The Laundry Line')).click()");
  await waitFor("document.querySelector('#chapterTitle').textContent==='The Laundry Line'");
  await waitFor("document.querySelector('#chapterInsert').getAttribute('aria-label')?.includes('Marlin laundry claim')");
  const front=await js("document.querySelector('#chapterInsert').toDataURL()");
  await snap("linen-order");
  await waitFor("document.querySelector('#chapterInsert').getAttribute('aria-label')?.includes('pencilled message')");
  assert.notEqual(await js("document.querySelector('#chapterInsert').toDataURL()"),front);
  await snap("linen-reverse");await tap("Enter");
  await js("care.p=BayClinicLaundry.targets.call;care.at(care.hero,care.p.x-.54,care.p.z+.15);care.rig.reset(care.hero)");
  await waitFor("document.querySelector('#objectiveText').textContent.includes('Hold L')");
  await key("keyDown","KeyL");
  try{await waitFor("document.querySelector('#objectiveText').textContent.includes('Two rings')",15000);}
  finally{await key("keyUp","KeyL");}
  const order="JSON.parse(localStorage.getItem('sundownBay.v1')).rescue.laundry";
  await waitFor(order+".stage==='collect'");
  await js("care.p=BayClinicLaundry.targets.collect;care.at(care.hero,care.p.x-3.3,care.p.z);care.rig.reset(care.hero);care.surfBay={x:care.surf.x,z:care.surf.z};void Object.assign(care.surf,{x:151.6,z:-31})");
  await waitFor("document.querySelector('#context kbd')?.textContent==='F' && document.querySelector('#context').textContent.includes('Take the parcel from Romy  ·  E  Take SURF 13')");
  await snap("linen-curb");await tap("KeyF");
  await waitFor(order+".stage==='return'");await snap("linen-parcel");
  assert.equal(await js("care.surf.owner.phase"),"drive");await js("void Object.assign(care.surf,care.surfBay)");
  await send("Page.reload");await waitFor("!window.careQA&&document.readyState==='complete'&&typeof BayRescue==='object'");
  await js(`window.linenQA={};const old=BayRescue.Service.prototype.step;BayRescue.Service.prototype.step=function(dt,e){linenQA.h=e.hero;return old.apply(this,arguments);};
    document.querySelector('#play').click();`);
  await waitFor("linenQA.h&&document.querySelector('#objectiveTag').textContent.includes('The Laundry Line')");
  await js("Object.assign(linenQA.h,BayPalmClinic.site.desk)");await tap("KeyF");
  await waitFor("document.querySelector('#chapterTitle').textContent==='One shirt, one comb'");
  await waitFor("!document.querySelector('#chapterInsert').hidden&&document.querySelector('#chapterInsert').getAttribute('aria-label')?.endsWith('filed')");
  assert.equal(await js("document.querySelector('#chapterTitle').textContent"),"");
  assert.equal((await js(order)).patient,name);await snap("linen-received");await tap("Enter");
  assert.equal((await js(order)).stage,"filed");
  console.log("PASS rang the laundry from the Marlin cab phone, took Romy's parcel, resumed delivery after reload and signed the same patient's tag at Palm County",mode);
  const screen=id=>"document.querySelector('#panel').dataset.screen==='"+id+"'&&!document.querySelector('#panel').hidden";
  async function button(label){
    const pick="[...document.querySelectorAll('#panelBody button')].find(b=>!b.hidden&&b.textContent.includes("+JSON.stringify(label)+"))";
    await waitFor("!!"+pick);await js(pick+".click()");
  }
  async function light(wait){
    await tap("KeyL");await waitFor("document.querySelector('#panelBody canvas')?.getAttribute('aria-label')?.endsWith('exposing')");
    await new Promise(resolve=>setTimeout(resolve,wait));await tap("KeyL");
    await waitFor("document.querySelector('#panelBody canvas')?.getAttribute('aria-label')?.endsWith('washed')");
  }
  await tap("KeyF");await waitFor(screen("clinic-desk"));await button("A Spare Key");await waitFor(screen("key-lamp"));
  await tap("KeyA");await tap("KeyD");await light(3000);await snap("key-washed");
  await button("Carry it to Romy");await waitFor("!!"+order+".prints?.pocket");
  const carried=await js(order+".prints.pocket");assert.equal(carried.angle,2);assert.equal(carried.wrap,0);assert(carried.tone>=2);
  await tap("KeyF");await button("A Spare Key");await light(500);await button("Clip it in the waiting room");
  await waitFor("document.querySelector('#chapterTitle').textContent==='A Spare Key'");
  await waitFor("document.querySelector('#chapterInsert').getAttribute('aria-label')==="+JSON.stringify(name+"’s house key and peppermint wrapper · hung"));
  await snap("key-county");await tap("Enter");assert.equal((await js(order)).prints.pocket.id,carried.id);
  await send("Page.reload");await waitFor("!window.linenQA&&document.readyState==='complete'&&typeof BayRescue==='object'");
  assert.deepEqual(await js("BayRescue.read(JSON.parse(localStorage.getItem('sundownBay.v1')).rescue).streetSlip"),record);
  await js(`window.doorQA={};const racer=BayOnGreen.Club.prototype.step;
    BayOnGreen.Club.prototype.step=function(dt,t,v){doorQA.hatch=this.sites[0].v;doorQA.driver=v;return racer.apply(this,arguments);};
    const rescue=BayRescue.Service.prototype.step;BayRescue.Service.prototype.step=function(dt,e){doorQA.hero=e.hero;return rescue.apply(this,arguments);};
    document.querySelector('#play').click();`);
  await waitFor("doorQA.hatch&&doorQA.hero");
  assert.deepEqual(await js(order+".prints.pocket"),carried);
  await js("void Object.assign(doorQA.hero,BayKeyPrint.sites.laundry)");
  await waitFor("document.querySelector('#context').textContent.includes('Give Romy the blue print')");await tap("KeyF");
  await waitFor(screen("key-laundry"));await button("Clip up the print");
  await waitFor("document.querySelector('#chapterTitle').textContent==='A Spare Key'");
  await waitFor("document.querySelector('#chapterWho').textContent.includes('Romy')&&!document.querySelector('#chapterInsert').hidden&&document.querySelector('#chapterInsert').getAttribute('aria-label')?.endsWith('hung')");
  await snap("key-marlin");await tap("Enter");await waitFor("!document.querySelector('#hud').hidden");
  await tap("KeyF");await waitFor(screen("key-laundry"));assert.deepEqual(await js(order+".prints.laundry"),carried);
  assert.equal(await js(order+".prints.pocket"),null);await tap("Escape");
  console.log("PASS exposed two distinct signed key prints, hung one in the clinic, delivered the carried proof after reload, watched Romy receive it and revisited her print rack",mode);
  assert.equal(await js("doorQA.hatch.plate"),"SURF 13");
  assert(await js("BayDriving.clearance(doorQA.hatch,BayClinicLaundry.targets.collect)>4"));
  await js("Object.assign(doorQA.hatch,{x:151.6,z:-31});void Object.assign(doorQA.hero,{x:150.5,z:-30.6})");await tap("KeyE");
  await waitFor("doorQA.hatch.owner.phase==='out'");await snap("surf-door");
  await waitFor("doorQA.driver===doorQA.hatch&&doorQA.hatch.owner.displaced&&!doorQA.hatch.owner.ride",20000);
  const at=await js("doorQA.hatch.z");await key("keyDown","KeyW");
  try{await waitFor("doorQA.hatch.z>"+(at+1.5));}finally{await key("keyUp","KeyW");}
  console.log("PASS took Lena’s parked SURF 13 through the door, left her on the sidewalk and drove it",mode);
  assert.deepEqual(errors,[]);assert.equal(await js("audioStarts+cursorRequests"),0);
  console.log("PASS flagged Rescue 4, saw the ambulance and occupied stretcher, received the same named walker at the clinic and retained the street slip after reload",mode,name);
};
module.exports.observeStreetLamps=observeStreetLamps;
module.exports.frameStreetBank=frameStreetBank;
module.exports.observeDispatch=observeDispatch;
