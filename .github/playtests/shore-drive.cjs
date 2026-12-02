const assert=require("node:assert/strict");

module.exports=async function shoreDrive({js,key,tap,waitFor,mode}){
  await js(`window.shoreQA={planks:0,furthest:0,swims:0,media:0};
    HTMLMediaElement.prototype.play=function(){shoreQA.media++;throw Error("Unexpected audio playback");};
    const service=BayRescue.Service.prototype.step,people=BayLocals.animatePeople;
    BayRescue.Service.prototype.step=function(dt,env){shoreQA.hero=env.hero;return service.apply(this,arguments);};
    BayLocals.animatePeople=function(ps,dt,driver,cars){shoreQA.driver=driver;shoreQA.cars=cars;return people.apply(this,arguments);};
    const drive=BayDriving.step,swim=BaySwimming.Swim.prototype.step;
    BayDriving.step=function(v){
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
