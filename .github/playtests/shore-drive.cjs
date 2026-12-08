const assert=require("node:assert/strict");

module.exports=async function shoreDrive({js,key,tap,waitFor,mode}){
  await js(`window.shoreQA={planks:0,furthest:0,swims:0,media:0,deckFrames:0};
    HTMLMediaElement.prototype.play=function(){shoreQA.media++;throw Error("Unexpected audio playback");};
    const service=BayRescue.Service.prototype.step,people=BayLocals.animatePeople;
    BayRescue.Service.prototype.step=function(dt,env){shoreQA.hero=env.hero;return service.apply(this,arguments);};
    BayLocals.animatePeople=function(ps,dt,driver,cars){shoreQA.driver=driver;shoreQA.cars=cars;return people.apply(this,arguments);};
    const drive=BayDriving.step,swim=BaySwimming.Swim.prototype.step,crossing=BayDrawbridge.Crossing.prototype.step;
    BayDrawbridge.Crossing.prototype.step=function(){shoreQA.bridge=this;return crossing.apply(this,arguments);};
    BayDriving.step=function(v){
      if(v===shoreQA.truck&&shoreQA.crossing&&BaySwimming.water(v.x,v.z)&&shoreQA.bridge.supportsRoad(v.x,v.z))shoreQA.deckFrames++;
      if(v===shoreQA.truck&&BayMarina.landing(v.x,v.z)===BayCut.dock){
        shoreQA.planks++;shoreQA.furthest=Math.max(shoreQA.furthest,v.x);
      }
      return drive.apply(this,arguments);
    };
    BaySwimming.Swim.prototype.step=function(dt,p,t,control,clear){
      if(!shoreQA.swims)shoreQA.first={x:p.x,z:p.z,open:clear(p.x,p.z,0)};
      shoreQA.swims++;return swim.apply(this,arguments);
    };true`);
  await waitFor("shoreQA.hero&&shoreQA.cars?.some(v=>v.clubBuild?.id==='mesa')");
  // Put a parked truck on the dry shore. The driver door, trip across the
  // planks, handoff and swimmer all use the ordinary game loop and controls.
  await js(`shoreQA.truck=shoreQA.cars.find(v=>v.clubBuild?.id==="mesa");
    Object.assign(shoreQA.truck,{x:BayCut.dock.footX-3,z:BayCut.dock.z,yaw:Math.PI/2,path:null});
    BayDriving.settle(shoreQA.truck);
    Object.assign(shoreQA.hero,BayDriving.world(shoreQA.truck,-1.37,-.25),{y:BayCut.height(shoreQA.truck.x,shoreQA.truck.z),yaw:shoreQA.truck.yaw});true`);
  await tap("KeyE");
  await waitFor("shoreQA.driver===shoreQA.truck",20000);
  // Run a straight crossing in opposite directions in the two view jobs.
  // Wait for an actual traffic opening, with the boat and gates still running.
  await js(`shoreQA.sign=${mode==="street"?1:-1};true`);
  await waitFor(`shoreQA.bridge?.phase==="road"&&shoreQA.cars.every(v=>{
    if(v===shoreQA.truck)return true;
    const p=BayDrawbridge.local(v.x,v.z);return Math.abs(p.s)>27||Math.abs(p.u-1.85*shoreQA.sign)>2.65;
  })`,90000);
  await js(`const start=BayDrawbridge.at(-12*shoreQA.sign,1.85*shoreQA.sign);
    Object.assign(shoreQA.truck,start,{yaw:BayDrawbridge.heading+(shoreQA.sign<0?Math.PI:0)});
    BayDriving.settle(shoreQA.truck);shoreQA.crossing=true;true`);
  await key("keyDown","KeyW");
  try{await waitFor("shoreQA.sign*BayDrawbridge.local(shoreQA.truck.x,shoreQA.truck.z).s>12",30000);}
  finally{await key("keyUp","KeyW");}
  assert(await js("shoreQA.deckFrames>2&&shoreQA.driver===shoreQA.truck&&!shoreQA.truck.wrecked&&!shoreQA.swims"),"The same truck and driver must reach the far bank above the creek");
  console.log("PASS",mode,"crossed the Salt Creek island drawbridge in the Mesa");
  await js(`shoreQA.crossing=false;
    Object.assign(shoreQA.truck,{x:BayCut.dock.footX-3,z:BayCut.dock.z,yaw:Math.PI/2});BayDriving.settle(shoreQA.truck);true`);
  await key("keyDown","KeyW");
  try{await waitFor("shoreQA.swims>=2&&shoreQA.truck.wrecked&&!shoreQA.driver",35000);}
  finally{await key("keyUp","KeyW");}
  const result=await js(`(()=>{const q=shoreQA,edge=BayCut.dock.x+BayCut.dock.headW/2;
    return {edge,last:q.furthest,car:q.truck.x,planks:q.planks,water:BaySwimming.water(q.first.x,q.first.z),
      deck:!!BayMarina.landing(q.first.x,q.first.z),open:q.first.open,quiet:audioStarts+cursorRequests+q.media};
  })()`);
  assert(result.planks>10&&result.last>=result.edge-4&&result.car>=result.edge,"Traverse Pelican Cut Landing: "+JSON.stringify(result));
  assert(result.water&&!result.deck&&result.open,"Swimmer must be in accessible water: "+JSON.stringify(result));
  assert.equal(result.quiet,0);
  console.log("PASS",mode,"boarded the Mesa, crossed Pelican Cut Landing and swam clear of the pier",result);
};
