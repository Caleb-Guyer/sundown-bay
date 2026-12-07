const assert=require("node:assert/strict");

module.exports=async function coachRelief({js,key,tap,waitFor:poll,mode,errors}){
  const waitFor=async(expr,timeout)=>{
    try{await poll(expr,timeout);}
    catch(error){
      console.error("Route 6 relief state",await js(`(()=>{
        const q=window.reliefQA,l=q?.line,b=l?.bus,p=l?.player,d=l?.driver;
        const text=id=>document.getElementById(id)?.textContent;
        return {phase:l?.phase,driver:d?.stage,injury:d?.down&&[!!d.down.dead,d.down.age,!!d.down.seatedIn],
          out:l?.operatorOut,passenger:p&&[p.role,p.stage],shift:!!l?.shift,position:b&&[b.x,b.z,b.speed,b.door],
          hud:[text("busCall"),text("busDetail"),text("context"),text("mode")],fatal:!document.querySelector("#fatalScreen").hidden,
          steps:q?.doorPath?.slice(-3)};
      })()`).catch(()=>null),errors?.slice(0,2));throw error;
    }
  };
  await js(`window.reliefQA={doorPath:[],handoff:false};const q=reliefQA;
    const update=BayCamera.prototype.update;
    BayCamera.prototype.update=function(){q.rig=this;return update.apply(this,arguments);};
    const step=BayTransit.Line.prototype.step;
    BayTransit.Line.prototype.step=function(dt,env){
      q.line=this;q.env=env;
      if(q.walk){
        const point=env.exit(this.bus,BayTransit.doors.front);
        if(point){const h=env.hero;q.rig.yaw=q.rig.wantedYaw=Math.atan2(point.x-h.x,point.z-h.z);}
      }
      const result=step.apply(this,arguments);
      if(q.track&&this.player){
        const p=BayDriving.local(this.bus,env.hero.x,env.hero.z);
        q.doorPath.push([this.player.stage,p.x,p.z,this.bus.door]);
      }
      return result;
    };true`);
  await waitFor("q.line&&q.rig&&q.env.hero");
  await js(`const l=q.line,b=l.bus,d=l.driver,h=q.env.hero,doors=BayTransit.doors;
    const save=()=>JSON.parse(localStorage.getItem("sundownBay.v1"));
    Object.assign(h,l.stop,{y:q.env.ground(l.stop.x,l.stop.z)});q.memory=JSON.stringify(l.memory);true`);
  await tap("KeyE");await waitFor('l.player?.role==="rider"&&l.player.stage==="ride"',40000);
  await waitFor('l.phase==="road"&&Math.hypot(b.x-l.stop.berth.x,b.z-l.stop.berth.z)>12&&q.env.exit(b,doors.front)&&q.env.exit(b,doors.rear)',95000);
  // Stage the off-duty operator at the game’s occupied-seat injury state. The
  // separate windshield fixture fires both actual shots from outside the coach.
  await js(`new BayStreetAction.Action().fall(d,b.yaw,true,{car:b,side:-1});b.downSeats={[-1]:d};
    BayDriving.settle(b);q.stopped=[b.x,b.z];q.track=true;true`);
  await waitFor('document.querySelector("#busCall").textContent==="Coach stopped"');
  await tap("KeyE");await waitFor("!l.aboard",24000);
  assert(await js(`q.doorPath.some(([stage,x,z,door])=>stage==="alight"&&x>.60&&Math.abs(z-doors.rear)<.64&&door>.94)`));
  assert(await js("Math.hypot(b.x-q.stopped[0],b.z-q.stopped[1])<.03&&JSON.stringify(l.memory)===q.memory"));
  await tap("KeyE");assert(!await js("l.aboard"),"rear door cannot take the wheel");
  await js("q.walk=true;true");await key("keyDown","KeyW");
  try{await waitFor("!!l.reliefDoor(q.env)",10000);}finally{await key("keyUp","KeyW");await js("q.walk=false;true");}
  await waitFor('document.querySelector("#context").textContent.includes("Take the wheel of Coach 608")');
  await tap("KeyE");await waitFor('l.shift?.emergency&&l.player?.role==="driver"');
  await waitFor('l.driving&&l.phase==="manual"&&b.door<.01',24000);
  assert(await js(`q.doorPath.some(([stage,x,z,door])=>stage==="board"&&x>.60&&Math.abs(z-doors.front)<.64&&door>.94)`));
  assert(await js('l.player.seat===BayTransit.driverSeat&&!b.downSeats?.[-1]&&d.seat!==BayTransit.driverSeat'));
  await key("keyDown","KeyW");
  try{await waitFor("b.speed>1.6&&Math.hypot(b.x-q.stopped[0],b.z-q.stopped[1])>1.4",10000);}
  finally{await key("keyUp","KeyW");}
  await tap("KeyE");assert(await js('l.driving&&l.phase==="manual"'));
  await key("keyDown","KeyS");
  try{await waitFor("Math.abs(b.speed)<.40",10000);}finally{await key("keyUp","KeyS");}
  await tap("KeyE");await waitFor("!l.aboard",20000);
  await js("d.down.age=d.down.duration-.2;true");
  await waitFor("d.down?.dead&&d.down.fall?.settled&&d.down.age>d.down.duration");
  await js("Object.assign(h,{x:-144,z:-216,y:q.env.ground(-144,-216)});q.rig.reset(h,0);true");
  await waitFor('!d.down&&d.seat===BayTransit.driverSeat&&d.stage==="ride"&&l.phase==="road"',85000);
  assert(await js("JSON.stringify(l.memory)===q.memory"));
  assert.equal(await js("audioStarts+cursorRequests"),0);
  console.log("PASS",mode,"Route 6 passenger exits through the rear door, walks to the front door, takes the wheel, drives, stops, and hands the same coach back to its recovered operator.");
};
