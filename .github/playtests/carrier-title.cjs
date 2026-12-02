const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");

module.exports=async({js,tap,send,waitFor,mode})=>{
  const save="JSON.parse(localStorage.getItem('sundownBay.v1'))";
  await js(`window.carrierQA={};const c=carrierQA;
    const look=BayCamera.prototype.update;BayCamera.prototype.update=function(){c.camera=this;return look.apply(this,arguments);};
    const step=BayRescue.Service.prototype.step;BayRescue.Service.prototype.step=function(d,e){
      c.hero=e.hero;c.floor=e.ground;return step.apply(this,arguments);};
    const people=BayLocals.animatePeople;BayLocals.animatePeople=function(ps,dt,car,cars){
      c.car=car;c.fleet=cars;return people.apply(this,arguments);};
    const watch=BayPursuit.prototype.observe;BayPursuit.prototype.observe=function(units){
      c.units=units;return watch.apply(this,arguments);};
    const rig=BayPursuit.armorRig;BayPursuit.armorRig=function(list,model,v){
      const start=list.length,result=rig.apply(this,arguments);
      if(v.takenUnit==="carrier"&&v.doorAngle>.16)c.streetDoor=list.slice(start).some(row=>row[0].startsWith("guard/carrier-door/-1/"));
      return result;};
    const map=BayPursuit.armorMap;BayPursuit.armorMap=function(ctx,v){
      const result=map.apply(this,arguments);
      if(v.takenUnit==="carrier"&&v.doorAngle>.16)c.mapDoor=true;return result;};
    c.byDoor=v=>{const p=BayDriving.world(v,-1.85,0);Object.assign(c.hero,p,{yaw:v.yaw,y:c.floor(p.x,p.z)});};true`);
  await waitFor("c.hero&&c.camera&&c.fleet&&c.units?.some(v=>v.countyArmor==='carrier'&&!v.wrecked)",35000);
  await js(`c.unit=c.units.find(v=>v.countyArmor==="carrier"&&!v.wrecked);BayDriving.settle(c.unit);
    Object.assign(c.unit,{x:72.42,z:39.27,yaw:0});c.byDoor(c.unit);c.camera.reset(c.hero,1.18);true`);
  await tap("KeyE");await waitFor(mode==="street"?"c.streetDoor":"c.mapDoor");
  const dir=path.join(__dirname,"curb-wire-proof");fs.mkdirSync(dir,{recursive:true});
  const frame=await send("Page.captureScreenshot",{format:"jpeg",quality:88});
  fs.writeFileSync(path.join(dir,mode+"-county-carrier.jpg"),Buffer.from(frame.data,"base64"));
  await waitFor("c.car?.takenUnit==='carrier'&&c.car.doorAngle<.05");
  await js(`c.mine=c.car;c.key=c.mine.garageKey;c.plate=BayStreetCars.plateFor(c.mine);
    const officer=c.units.find(v=>v.role!=="roadblock"&&!v.beatCar&&!v.footUnit&&!v.wrecked);
    Object.assign(officer,{x:c.mine.x,z:c.mine.z-6.4,yaw:0,speed:0});true`);
  await waitFor("document.querySelector('#mode').textContent==='County lockup'",60000);
  const w={key:"w",code:"KeyW",windowsVirtualKeyCode:87};
  await send("Input.dispatchKeyEvent",{...w,type:"keyDown"});
  try{await waitFor("document.querySelector('#context').textContent.includes('Sign the release')");}
  finally{await send("Input.dispatchKeyEvent",{...w,type:"keyUp"});}
  await tap("KeyF");await waitFor(save+".civic.room===null&&document.querySelector('#mode').textContent!=='County lockup'");
  await js("c.byDoor(c.mine);true");await tap("KeyE");await waitFor("c.car===c.mine&&c.mine.doorAngle<.05");
  await js("Object.assign(c.mine,{x:-109,z:-17,yaw:0});BayDriving.settle(c.mine);true");
  await waitFor("document.querySelector('#context').textContent.includes('Upgrades & paint')");await tap("KeyF");
  const register="Array.from(document.querySelectorAll('#panelBody button')).find(b=>b.textContent.includes('Register vehicle'))";
  await waitFor(register+"&&!"+register+".disabled");const balance=await js(save+".wallet");
  await js(register+".click()");await waitFor(save+".motorBook.titles[c.key]?.unit==='carrier'");
  assert.equal(await js(save+".wallet"),balance-60);
  const key=await js("c.key"),plate=await js("c.plate");
  await tap("Escape");await js("Object.assign(c.mine,{x:139,z:29,yaw:0});BayDriving.settle(c.mine);true");
  await tap("KeyE");await waitFor("!c.car&&c.mine.doorAngle<.05");
  await send("Page.reload");await waitFor("!window.carrierQA&&document.readyState==='complete'&&!!window.BayMotorBook");
  await js(`window.storedCarrier=null;const rebuild=BayLaneSpace.prototype.rebuild;BayLaneSpace.prototype.rebuild=function(cars){
    storedCarrier=cars.filter(v=>v.garageKey===${JSON.stringify(key)});return rebuild.apply(this,arguments);};
    document.querySelector('#play').click();true`);
  await waitFor("storedCarrier?.length===1&&storedCarrier[0].takenUnit==='carrier'");
  assert(await js("storedCarrier[0].countyArmor==='carrier'&&BayStreetCars.plateFor(storedCarrier[0])==="+JSON.stringify(plate)));
  assert.equal(await js(save+".motorBook.titles["+JSON.stringify(key)+"].name"),"County Armored Carrier");
  assert.equal(await js("audioStarts+cursorRequests"),0);
  console.log("PASS",mode,"opened the armored carrier door, took a real dispatched unit, surrendered, registered the same carrier for $60 and restored its armor, model name and plate after reload.");
};
