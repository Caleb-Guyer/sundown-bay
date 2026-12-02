const assert=require("node:assert/strict");
module.exports=async({js,send,tap,waitFor,mode})=>{
  async function reloadAtTitle(){
    await js("window.leavingRegistryPage=true");
    await send("Page.reload");
    await waitFor('!window.leavingRegistryPage&&document.readyState==="complete"&&typeof BayMotorBook==="object"&&document.querySelector("#play")');
  }
  await send("Page.addScriptToEvaluateOnNewDocument",{source:`window.mediaStarts=0;
    HTMLMediaElement.prototype.play=function(){++window.mediaStarts;throw Error("Unexpected media playback");};`});
  await js('localStorage.setItem("sundownBay.v1",JSON.stringify({wallet:800}));true');
  await reloadAtTitle();
  await js(`window.registryQA={};const q=registryQA;
    const step=BayRescue.Service.prototype.step,people=BayLocals.animatePeople;
    BayRescue.Service.prototype.step=function(d,e){q.hero=e.hero;return step.apply(this,arguments);};
    BayLocals.animatePeople=function(ps,dt,car,cars){q.cars=cars;q.car=car;return people.apply(this,arguments);};
    document.querySelector("#play").click();true`);
  await waitFor("q.hero&&q.cars?.some(v=>v.clubBuild?.id==='mesa')");
  await js(`q.truck=q.cars.find(v=>v.clubBuild?.id==="mesa");q.key=q.truck.garageKey;
    Object.assign(q.hero,BayDriving.world(q.truck,-1.37,-.25),{yaw:q.truck.yaw});true`);
  const key=await js("q.key");
  assert.equal(typeof key,"string");assert(key.length>0,"Mesa has a persistent garage key");
  const truckKey=JSON.stringify(key);
  await tap("KeyE");await waitFor("q.car===q.truck",15000);
  await js("Object.assign(q.truck,{x:-109,z:-17,yaw:0});BayDriving.settle(q.truck);true");
  await waitFor("document.querySelector('#context').textContent.includes('Portside Tire · Upgrades & paint')");
  await tap("KeyF");const button=label=>'[...document.querySelectorAll("#panelBody button")].find(b=>b.textContent.includes('+JSON.stringify(label)+'))';
  const click=async name=>{await waitFor(button(name)+"!=null");await js(button(name)+".click()");};
  await click("Register vehicle");await click("Twin ten-inch subwoofers");
  const saved='JSON.parse(localStorage.getItem("sundownBay.v1"))';
  assert(await js(saved+".upgrades[q.key].subwoofer"));assert.equal(await js(saved+".wallet"),595);
  await tap("Escape");await tap("KeyJ");await js("document.querySelector('#pause-tab-achievements').click()");
  await click("Claim $100");assert.equal(await js(saved+".wallet"),695);assert(await js(saved+".motorBook.claims.keys"));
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
  assert.equal(await js("audioStarts+cursorRequests+mediaStarts"),0);
  await reloadAtTitle();
  assert.equal(await js(saved+".wallet"),695);assert(await js(saved+".motorBook.claims.keys"));
  assert(await js(saved+".motorBook.titles["+truckKey+"].plate"));assert(await js(saved+".upgrades["+truckKey+"].subwoofer"));
  console.log("PASS",mode,"registered Mesa, installed its stereo, claimed one reward, retained purchases on reload and decoded three recordings with playback muted.");
};
