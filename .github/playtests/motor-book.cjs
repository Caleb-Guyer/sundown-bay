const assert=require("node:assert/strict");
const {headOnApproach,recordEjections}=require("./windshield-drive.cjs");
module.exports=async({js,send,tap,waitFor,mode})=>{
  async function reloadAtTitle(){
    await js("window.leavingRegistryPage=true");
    await send("Page.reload");
    await waitFor('!window.leavingRegistryPage&&document.readyState==="complete"&&typeof BayMotorBook==="object"&&document.querySelector("#play")');
  }
  await send("Page.addScriptToEvaluateOnNewDocument",{source:`window.mediaStarts=0;
    HTMLMediaElement.prototype.play=function(){++window.mediaStarts;throw Error("Unexpected media playback");};`});
  const saved='JSON.parse(localStorage.getItem("sundownBay.v1"))';
  const quiet=async()=>assert.equal(await js("audioStarts+cursorRequests+mediaStarts"),0);
  const start=async()=>{
    await reloadAtTitle();
    await js(`window.registryQA={};const q=registryQA;
      const step=BayRescue.Service.prototype.step,people=BayLocals.animatePeople;
      const camera=BayCamera.prototype.update;
      BayCamera.prototype.update=function(){q.rig=this;return camera.apply(this,arguments);};
      BayRescue.Service.prototype.step=function(d,e){q.hero=e.hero;q.ground=e.ground;return step.apply(this,arguments);};
      BayLocals.animatePeople=function(ps,dt,car,cars){
        q.cars=cars;q.car=car;q.streetFeet=arguments[9];
        if(q.crashProof)(${recordEjections})(q);
        if(q.rollProof&&q.faro){
          const f=q.faro,m=q.rollProof;
          if(f.rollover)m.peak=Math.max(m.peak,Math.abs(f.rollover.angle));
          if(f.wrecked?.roof&&!m.hit)m.hit=[f.x,f.z];
        }
        const feet=q.streetFeet;
        q.stillFeet=feet&&feet.x===q.feetX&&feet.z===q.feetZ?q.stillFeet+1:0;
        q.feetX=feet?.x;q.feetZ=feet?.z;
        return people.apply(this,arguments);
      };
      const brief=BayCivicLife.brief;BayCivicLife.brief=function(r){q.room=r;return brief(r);};
      const map=window.drawBayMap;window.drawBayMap=function(ctx,s){
        const result=map.apply(this,arguments);
        if(s.mode==="radar"){
          q.target=s.target;
          q.returnDraws=q.key&&s.target?.kind==="registered-car"&&s.target.key===q.key?(q.returnDraws||0)+1:0;
        }
        return result;
      };
      document.querySelector("#play").click();true`);
    await waitFor("q.hero&&q.cars?.some(v=>v.clubBuild?.id==='mesa')");
    await js('q.truck=q.cars.find(v=>v.clubBuild?.id==="mesa");q.key=q.truck.garageKey;true');
    assert.equal(await js("document.querySelector('#world').hidden"),mode==="overhead");
  };
  const button=label=>'[...document.querySelectorAll("#panelBody button")].find(b=>b.textContent.includes('+JSON.stringify(label)+'))';
  const click=async name=>{await waitFor('!!('+button(name)+')&&!('+button(name)+').disabled');await js(button(name)+".click()");};
  const holdUntil=async(key,condition)=>{
    const input={code:"Key"+key,key:key.toLowerCase(),windowsVirtualKeyCode:key.charCodeAt(0)};
    await send("Input.dispatchKeyEvent",{...input,type:"keyDown"});
    try{await waitFor(condition,30000);}finally{await send("Input.dispatchKeyEvent",{...input,type:"keyUp"});}
  };
  await js('localStorage.setItem("sundownBay.v1",JSON.stringify({wallet:1200}));true');
  await start();
  await js('Object.assign(q.hero,BayDriving.world(q.truck,-1.37,-.25),{yaw:q.truck.yaw});true');
  const key=await js("q.key");
  assert.equal(typeof key,"string");assert(key.length>0,"Mesa has a persistent garage key");
  const truckKey=JSON.stringify(key);
  await tap("KeyE");await waitFor("q.car===q.truck",15000);
  await js("Object.assign(q.truck,{x:-109,z:-17,yaw:0});BayDriving.settle(q.truck);true");
  await waitFor("document.querySelector('#context').textContent.includes('Portside Tire · Upgrades & paint')");
  await tap("KeyF");await click("Register vehicle");await click("Twin ten-inch subwoofers");await click("Engine tune");
  assert(await js(saved+".upgrades[q.key].subwoofer"));assert.equal(await js(saved+".wallet"),745);
  await click("Respray");await click("Night Orchid");await js("document.querySelector('.paint-buy').click()");
  await waitFor("q.truck.color==='#9860a4'&&document.querySelector('#panel').hidden");
  await tap("KeyJ");await js("document.querySelector('#pause-tab-achievements').click()");
  await click("Claim $100");await waitFor(saved+".motorBook.claims.keys&&"+saved+".wallet===770");
  await js(`window.tracksReady=Promise.all(BayHotHeels.records.map(async record=>{
    const response=await fetch(record.file);if(!response.ok)throw Error(record.file+" "+response.status);
    const url=URL.createObjectURL(await response.blob());
    try{return await new Promise((resolve,reject)=>{
      const audio=document.createElement("audio");audio.muted=true;audio.preload="metadata";
      audio.onloadedmetadata=()=>resolve(audio.duration);audio.onerror=()=>reject(Error(record.file));
      audio.src=url;
    });}finally{URL.revokeObjectURL(url);}
  })).then(rows=>window.songLengths=rows);`);
  await waitFor("window.songLengths?.length===3");
  const lengths=await js("songLengths");
  assert(lengths.every(s=>Number.isFinite(s)&&s>60),"Recorded track durations in seconds: "+JSON.stringify(lengths));
  const plate=await js(saved+".motorBook.titles["+truckKey+"].plate");assert(plate);
  await tap("Escape");
  // Start at the shore end. The driver, dock collision, flooded title and escape all run normally.
  await js("Object.assign(q.truck,{x:202,z:5.3,yaw:Math.PI/2});BayDriving.settle(q.truck);true");
  await holdUntil("W",saved+".motorBook.titles[q.key].lost==='water'&&q.truck.wrecked&&!q.car");
  assert(await js("q.truck.x>=217.55"),"The Mesa reached the open end of the gangway");
  await quiet();await start();
  assert(await js("q.truck.wrecked&&q.truck.color==='#9860a4'&&q.truck.upgrades.subwoofer&&q.truck.upgrades.engine"));
  assert.equal(await js("BayStreetCars.plateFor(q.truck)"),plate);

  await js('q.home=BayCivicLife.sites.find(s=>s.id==="flats");Object.assign(q.hero,{x:q.home.x,z:q.home.z,y:q.ground(q.home.x,q.home.z)});true');
  await waitFor("document.querySelector('#context').innerText.includes(q.home.name)");
  await tap("KeyF");await click("Buy the property");
  await waitFor("q.room?.place==='flats'&&"+saved+".civic.houses.includes('flats')");
  assert.equal(await js(saved+".wallet"),310);
  await js("q.room.yaw=Math.atan2(15-q.room.x,15-q.room.z);true");
  await holdUntil("W","q.room.x>13.6&&BayCivicLife.brief(q.room).near&&BayCivicLife.brief(q.room).p.label==='Check your car keys'");
  await tap("KeyF");
  await waitFor('!!document.querySelector("#panel[data-screen=motor-keys]:not([hidden])")');
  assert(await js(button(plate)+".textContent.includes('Water recovery')"));
  await click(plate);
  await waitFor(saved+".civic.room===null&&!q.truck.wrecked");
  const seePickup=async()=>{
    try{await waitFor("q.returnDraws>=3&&q.target?.name?.includes("+JSON.stringify(plate)+")");}
    catch(e){throw Error(e.message+" "+JSON.stringify(await js("({radar:q.target,draws:q.returnDraws,car:[q.truck.x,q.truck.z],key:q.key,hero:[q.hero.x,q.hero.z],screen:document.querySelector('#panel').dataset.screen})")));}
    await tap("KeyM");await waitFor("document.querySelector('.atlas-location [role=status]')?.innerText.includes("+JSON.stringify(plate)+")");
    await tap("Escape");await waitFor("document.querySelector('#panel').hidden");
  };
  await seePickup();
  const spot=await js("({x:q.truck.x,z:q.truck.z,yaw:q.truck.yaw})");
  assert(await js("Math.hypot(q.truck.x-q.home.x,q.truck.z-q.home.z)<22&&Math.hypot(q.target.x-q.truck.x,q.target.z-q.truck.z)<.1"));
  assert.equal(await js(saved+".wallet"),310,"Registered recovery is included");
  await quiet();await start();
  assert.equal(await js(saved+".motorBook.titles["+truckKey+"].lost"),undefined);
  assert.deepEqual(await js("({x:q.truck.x,z:q.truck.z,yaw:q.truck.yaw})"),spot);
  assert(await js("q.truck.color==='#9860a4'&&q.truck.upgrades.subwoofer&&q.truck.upgrades.engine&&q.truck.integrity===100"));
  assert.equal(await js("BayStreetCars.plateFor(q.truck)"),plate);
  await seePickup();
  await js('Object.assign(q.hero,BayDriving.world(q.truck,-1.37,-.25),{yaw:q.truck.yaw});true');
  await tap("KeyE");await waitFor("q.car===q.truck&&q.returnDraws===0");await holdUntil("W","q.truck.speed>1");
  assert(await js(saved+".motorBook.claims.keys"));await quiet();
  console.log("PASS",mode,"registered, painted and tuned the Mesa, claimed the reward, drove it off the gangway, bought Pelican Flats, walked to its key hooks and recovered the same plated truck. Drove it after reload; three recordings decoded without playback.");
  await js("Object.assign(q.truck,{x:-109,z:-17,yaw:0});BayDriving.settle(q.truck);true");
  await waitFor("document.querySelector('#context').textContent.includes('Portside Tire · Upgrades & paint')");
  await tap("KeyF");await click("Club parking cards");
  for(const name of ["Riva Faro Rallye","Marisma Siete Touring","Caleta Salina 500"]){
    assert(await js(button(name)+".textContent.includes('Mark car')"),name+" can be marked at Portside");
  }
  await click("Riva Faro Rallye");
  const faro='q.cars.find(v=>v.clubBuild?.id==="faro")';
  await waitFor('document.querySelector("#panel").hidden&&q.target?.name==="Riva Faro Rallye"&&Math.hypot(q.target.x-'+faro+'.x,q.target.z-'+faro+'.z)<.2');
  await tap("KeyM");await waitFor('document.querySelector(".atlas-location [role=status]")?.textContent==="Waypoint · Riva Faro Rallye"');
  await tap("Escape");await waitFor('document.querySelector("#panel").hidden&&q.car===q.truck');
  // Nearby drivers stop reacting to the Mesa as soon as its door opens. Wait for the
  // walker simulation to see the player on foot, after the entire exit animation.
  await tap("KeyE");await waitFor("q.streetFeet===q.hero&&q.stillFeet>=2&&!q.car",15000);
  await js('q.faro='+faro+';const door=BayDriving.world(q.faro,-1.42,0);Object.assign(q.hero,door,{y:q.ground(door.x,door.z),yaw:q.faro.yaw});true');
  try{
    await waitFor('document.querySelector("#context").textContent.includes(q.faro.badge)');
    await tap("KeyE");await waitFor("q.car===q.faro",15000);
  }catch(error){
    throw Error(error.message+" "+JSON.stringify(await js('({hero:[q.hero.x,q.hero.z],faro:[q.faro.x,q.faro.z],ride:q.car?.badge,room:q.room?.place,hint:document.querySelector("#context").textContent})')));
  }
  await holdUntil("W","q.faro.speed>1");
  await quiet();
  console.log("PASS",mode,"all three Portside parking cards on a returning save, Faro's live radar and J-map destination, and getting out of the Mesa to enter and drive the parked club build.");
  // Stage a worn cab by its usual curb. The Faro is already occupied through E.
  await js(`q.cab=q.cars.find(v=>v.garageKey==="cab@77.20,19.00");
    Object.assign(q.cab,{x:77.2,z:19,yaw:Math.PI,integrity:1});BayDriving.settle(q.cab);
    Object.assign(q.faro,{x:76.55,z:26,yaw:Math.PI,vx:0,vz:-32,speed:32,yawRate:0});true`);
  await holdUntil("W","!!q.cab.wrecked");
  await holdUntil("S","Math.hypot(q.faro.vx,q.faro.vz)<1.1");
  await waitFor("q.cab.wrecked.age>.7");
  const wreck=await js("({panel:q.cab.wrecked.panel,fire:q.cab.wrecked.fire,travel:Math.hypot(q.cab.x-77.2,q.cab.z-19),stillDriving:q.car===q.faro})");
  assert(wreck.travel>.45&&wreck.stillDriving&&!wreck.fire&&!!wreck.panel,JSON.stringify(wreck));
  const fs=require("node:fs"),path=require("node:path"),dir=path.join(__dirname,"curb-wire-proof");
  const capture=async name=>{
    const {data}=await send("Page.captureScreenshot",{format:"jpeg",quality:90});
    fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,mode+"-home-"+name+".jpg"),Buffer.from(data,"base64"));
  };
  await capture("road-impact");
  await waitFor("!q.cab.impactSlide");await js("BayDriving.settle(q.faro);true");
  await tap("KeyE");await waitFor("q.streetFeet===q.hero&&!q.car",15000);
  await js(`const cab=q.cab,eye=BayDriving.world(cab,cab.wrecked.corner*2.2,cab.wrecked.panel==="rear"?-3.2:3.2);
    const yaw=Math.atan2(cab.x-eye.x,cab.z-eye.z);
    Object.assign(q.hero,eye,{y:q.ground(eye.x,eye.z),yaw});if(q.rig){q.rig.zoom=.8;q.rig.reset(q.hero,yaw);}
    q.stillFeet=0;true`);
  await waitFor("q.stillFeet>=3");await capture("road-wreck");
  await quiet();console.log("PASS",mode,"Faro struck a worn parked cab under throttle",wreck);
  await start();
  await js(`q.faro=q.cars.find(v=>v.clubBuild?.id==="faro");
    q.cab=q.cars.find(v=>v.garageKey==="cab@77.20,19.00");
    Object.assign(q.faro,{x:51,z:-229,yaw:Math.PI/2});BayDriving.settle(q.faro);
    Object.assign(q.cab,{x:104,z:-227.55,yaw:Math.PI/2});BayDriving.settle(q.cab);
    const entry=BayDriving.world(q.faro,-1.42,0);
    Object.assign(q.hero,entry,{y:q.ground(entry.x,entry.z),yaw:q.faro.yaw});
    q.rollProof={peak:0,hit:null};true`);
  await tap("KeyE");await waitFor("q.car===q.faro");
  // Drive from rest into the parked cab's rear quarter at Canal Municipal.
  await holdUntil("W","q.rollProof.peak>1.05");
  await capture("rolling");
  await waitFor("q.faro.wrecked?.inverted&&!q.faro.rollover&&!q.faro.impactSlide&&q.car===q.faro",20000);
  const rolled=await js(`({angle:q.rollProof.peak,roof:q.faro.wrecked.roof,
    slide:q.rollProof.hit?Math.hypot(q.faro.x-q.rollProof.hit[0],q.faro.z-q.rollProof.hit[1]):0,
    rest:[q.faro.x,q.faro.z,q.faro.yaw]})`);
  assert(rolled.angle>2.4&&rolled.roof>0&&rolled.slide>.25,JSON.stringify(rolled));
  await capture("roof-rest");
  await tap("KeyE");await waitFor("!q.car&&q.streetFeet===q.hero&&q.stillFeet>=2");
  assert.deepEqual(await js("[q.faro.x,q.faro.z,q.faro.yaw]"),rolled.rest);
  assert(await js("q.faro.wrecked.inverted&&BayDriving.clearance(q.faro,q.hero)>.28"));
  await quiet();console.log("PASS",mode,"roof strike, inverted slide, rest and window exit",rolled);
  // The previous scene crushed this same Faro. Start the head-on run with intact glass.
  await js('localStorage.setItem("sundownBay.v1",JSON.stringify({wallet:1200}));true');
  await start();
  await js(`q.faro=${faro};Object.assign(q.faro,{x:85,z:-229,yaw:Math.PI/2});BayDriving.settle(q.faro);
    const entry=BayDriving.world(q.faro,-1.42,0);
    Object.assign(q.hero,entry,{y:q.ground(entry.x,entry.z),yaw:q.faro.yaw});true`);
  await tap("KeyE");await waitFor("q.car===q.faro");
  await holdUntil("W","q.faro.speed>1");
  await js(`(${headOnApproach})(q);true`);
  try{
    await waitFor("q.crashProof.player.air&&q.crashProof.driver.air&&!q.car");
    await capture("windshield-flight");
    await waitFor("q.crashProof.player.landing&&q.crashProof.driver.landing");
  }catch(error){
    throw Error(error.message+" "+JSON.stringify(await js("({proof:q.crashProof,car:q.car?.badge,player:q.hero.down?.tumble,npc:q.oncoming.owner?.phase,panes:[q.faro.windshieldBroken,q.oncoming.windshieldBroken],positions:[q.faro.x,q.oncoming.x]})")));
  }
  const collision=await js("({proof:q.crashProof,broken:!!q.faro.windshieldBroken&&!!q.oncoming.windshieldBroken})");
  assert(collision.broken,"Both windshields opened");
  for(const [key,m] of Object.entries(collision.proof)){
    assert(m.peak>.65&&Math.hypot(m.landing[0]-m.start[0],m.landing[1]-m.start[1])>1.5,key+" "+JSON.stringify(m));
  }
  await capture("windshield-road");await quiet();
  console.log("PASS",mode,"two occupied cars collided head-on and both drivers flew through their windshields onto the runway",collision);
};
