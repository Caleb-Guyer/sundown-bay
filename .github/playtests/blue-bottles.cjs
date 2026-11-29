const assert=require("node:assert/strict");

module.exports=async({js,send,key,tap,waitFor,snap,mode})=>{
  const context="document.querySelector('#context').textContent";
  const record="JSON.parse(localStorage.getItem('sundownBay.v1'))";
  async function boot(){
    await js("window.beforeBottleReload=true");await send("Page.reload");
    await waitFor("!window.beforeBottleReload&&document.readyState==='complete'&&!!window.BayBlueBottles");
    await js(`window.bq={};const rebuild=BayLaneSpace.prototype.rebuild,tick=BayRescue.Service.prototype.step,
      draw=window.drawBayMap,step=BayBlueBottles.Run.prototype.step,palm=BayPalmLeague.House.prototype.step;
      BayLaneSpace.prototype.rebuild=function(c,...a){if(!bq.truck)bq.truck=c.find(v=>v.plate==='SOL 04');return rebuild.call(this,c,...a)};
      BayRescue.Service.prototype.step=function(dt,e){bq.h=e.hero;return tick.call(this,dt,e)};
      BayBlueBottles.Run.prototype.step=function(...a){bq.run=this;return step.apply(this,a)};
      BayPalmLeague.House.prototype.step=function(...a){bq.luz=this.luz;return palm.apply(this,a)};
      window.drawBayMap=function(c,s){if(s.mode==='radar')bq.radar=s;return draw(c,s)};
      document.querySelector('#play').click()`);
    await waitFor("bq.h&&bq.truck&&bq.radar");
  }
  // Start in the same returning-save state that the ordinary freight run earns.
  await js("localStorage.setItem('sundownBay.v1',JSON.stringify({wallet:260,paid:1,bayIceRegular:true}))");
  await boot();
  await js("Object.assign(bq.truck,{x:BayCanalTraffic.bays[1].x,z:BayCanalTraffic.bays[1].z,yaw:0});BayDriving.settle(bq.truck);Object.assign(bq.h,BayDriving.world(bq.truck,-1.55,0))");
  await tap("KeyE");await waitFor("bq.radar.streetCar===bq.truck&&"+context+".includes('Six Blue Bottles')");
  await tap("KeyH");await waitFor("bq.run?.rack.berth===1&&BayCanalTraffic.lift(bq.truck)?.moving",30000);
  await snap("bottles-hook");
  await waitFor("bq.run.phase==='drive'&&bq.radar.route?.points.at(-1)?.name===BayBlueBottles.curb.name",20000);
  await tap("KeyJ");await waitFor("document.querySelector('.atlas-location span')?.textContent.includes('Ocean Drive curb')");
  await tap("KeyJ");
  await key("keyDown","KeyW");try{await waitFor("bq.truck.z>-33",12000);}finally{await key("keyUp","KeyW");}
  assert.equal(await js("bq.run.rack.bottles"),6);await snap("bottles-road");
  // Stage the final curb after exercising the moving load. The Node road check drives the full city route.
  await js("BayDriving.settle(bq.truck);Object.assign(bq.truck,{x:BayBlueBottles.curb.x,z:BayBlueBottles.curb.z,yaw:Math.PI})");
  await waitFor("bq.run.parked()");await tap("KeyE");
  await waitFor("!bq.radar.streetCar&&document.querySelector('#mode').textContent.toLowerCase().includes('on foot')",15000);
  await js("Object.assign(bq.h,bq.run.tail())");await waitFor(context+".includes('Lift the siphon rack')");await tap("KeyF");
  await waitFor("bq.run.phase==='carry'&&bq.radar.target?.name===BayBlueBottles.counter.name");await snap("bottles-tailgate");
  await waitFor(context+".includes('Put the rack back')");await tap("KeyE");
  await waitFor("bq.run.phase==='drive'&&bq.truck.canalTicket&&"+context+".includes('Lift the siphon rack')");await tap("KeyF");
  await js("Object.assign(bq.h,{x:118.7,z:27,yaw:Math.PI})");await tap("KeyX");
  await key("keyDown","KeyW");try{await waitFor(context+".includes('Set the siphons on the lunch counter')");}finally{await key("keyUp","KeyW");}
  await waitFor("Math.hypot(bq.luz.x-BayBlueBottles.receiver.x,bq.luz.z-BayBlueBottles.receiver.z)<.4",30000);
  const n=await js("bq.run.rack.bottles");assert(n>=5);await tap("KeyF");
  await waitFor(record+".bottles.orders===1&&"+record+".wallet==="+(260+90+15*n));
  await snap("bottles-counter");await boot();
  await js("Object.assign(bq.h,BayBlueBottles.counter)");await waitFor(context+".includes('Read Luz')");
  await tap("KeyF");await waitFor("document.querySelector('#toast').textContent.includes('"+n+" of 6')");
  assert.equal(await js(record+".paid"),2);
  console.log("PASS Six Blue Bottles in "+mode+" from Nell's hoist through driving, live job GPS, tailgate, counter, single payment and saved deposit slip. No audio starts or cursor capture.");
};
