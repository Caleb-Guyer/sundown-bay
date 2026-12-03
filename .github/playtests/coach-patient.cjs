const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");

module.exports=async function coachPatient({js,send,key,tap,waitFor,mode,errors}){
  const read=code=>js("(()=>{const q=window.coachCare;"+code+"})()");
  const check=(expr,ms=20000)=>waitFor("(()=>{const q=window.coachCare;return "+expr+"})()",ms);
  const hold=async(code,condition,ms)=>{
    await key("keyDown",code);
    try{await check(condition,ms);}finally{await key("keyUp",code);}
  };
  async function snap(label){
    const {data}=await send("Page.captureScreenshot",{format:"jpeg",quality:86});
    const directory=path.join(__dirname,"curb-wire-proof");fs.mkdirSync(directory,{recursive:true});
    fs.writeFileSync(path.join(directory,mode+"-coach-patient-"+label+".jpg"),Buffer.from(data,"base64"));
  }
  function install(){
    return js(`(()=>{const q=window.coachCare={media:0};
      HTMLMediaElement.prototype.play=function(){q.media++;throw Error("Unexpected audio playback");};
      const care=BayRescue.Service.prototype.step;BayRescue.Service.prototype.step=function(dt,env){
        q.s=this;q.env=env;q.h=env.hero;
        const result=care.apply(this,arguments);
        if(q.line&&this.cot.occupied&&this.cot.patient?.source===q.line.driver)q.lifted=this.cot.patient.look.id;
        return result;};
      const line=BayTransit.Line.prototype.step;BayTransit.Line.prototype.step=function(dt){
        q.line=this;q.b=this.bus;q.p=this.driver;
        if(q.p.down?.seatedIn===this.bus&&!q.p.down.dead)q.injuredInSeat=true;
        return line.apply(this,arguments);};
      const walk=BayLocals.animatePeople;BayLocals.animatePeople=function(people,dt,driver,cars){
        q.car=driver;q.cars=cars;return walk.apply(this,arguments);};
      const camera=BayCamera.prototype.update;BayCamera.prototype.update=function(){q.rig=this;return camera.apply(this,arguments);};
      q.at=(obj,x,z)=>Object.assign(obj,{x,z,y:q.env.ground(x,z)});
      q.face=p=>q.rig?.reset(q.h,Math.atan2(p.x-q.h.x,p.z-q.h.z));
      q.saved=()=>JSON.parse(localStorage.getItem("sundownBay.v1")).rescue;
      return true;})()`);
  }
  try{
    await install();await check("q.p?.id==='marta'&&q.h&&q.cars?.length");
    await read(`if(q.line.phase!=="dwell"||q.line.current!==0)throw Error("Expected Route 6 at the Marlin");
      q.coupe=q.cars.find(v=>v.kind==="coupe"&&v.garageKey&&!v.path);
      const start=BayDriving.world(q.b,-.10,28);
      q.at(q.coupe,start.x,start.z);q.coupe.yaw=q.b.yaw+Math.PI;BayDriving.settle(q.coupe);
      const outer=BayCarAccess.outside(bayCarLayout(q.coupe.kind),-1),door=BayDriving.world(q.coupe,outer.x,outer.z);
      q.at(q.h,door.x,door.z);q.h.yaw=q.coupe.yaw;q.face(q.coupe);return true;`);
    await tap("KeyE");await check("q.car===q.coupe");
    await hold("KeyW","q.injuredInSeat",12000);
    await check("q.p.down?.assigned&&q.p.stage==='care'&&!q.p.down.seatedIn&&q.b.speed===0");
    assert.equal(await read("return q.p.down.appearance.id"),"route-six/marta");
    assert(await read("return BayDriving.clearance(q.b,q.p)>.4"));
    await hold("KeyS","Math.hypot(q.coupe.x-q.b.x,q.coupe.z-q.b.z)>23",16000);
    await hold("Space","Math.abs(q.coupe.speed)<.5",9000);
    await tap("KeyE");await check("!q.car&&document.querySelector('#mode').textContent==='On foot'");
    await read("q.at(q.h,q.p.x+.8,q.p.z);q.face(q.p);return true");
    await tap("KeyH");await check("document.querySelector('#objectiveText').textContent.includes('Rescue 4')");
    await read("q.at(q.h,q.p.x-3,q.p.z+3);q.face(q.p);return true");await snap("curb");
    // Skip the long urban drives. The last street approach, docking, loading,
    // clinic handoff and discharge each run on the ordinary simulation clock.
    async function approach(leg){
      await check("q.s.call.source===q.p&&q.s.phase==="+JSON.stringify(leg),90000);
      await read(`const s=q.s,l=s.line;
        if(!s.manual&&l.length-s.cursor>34){
          for(let left=24;left<=32;left+=2){
            const at=l.length-left,pose={...l.sample(at),kind:s.v.kind};
            if(!q.env.carClear(s.v,pose))continue;
            s.cursor=at;s.detour=s.search=null;s.blocked=s.retryIn=s.lateral=0;
            Object.assign(s.v,pose);BayDriving.settle(s.v);break;
          }
        }
        return true;`);
    }
    await approach("outbound");await approach("return");
    assert.equal(await read("return q.lifted"),"route-six/marta");
    await check("q.s.recovering?.source===q.p&&q.saved().care?.some(r=>r.stage==='bed'&&r.name===q.p.name)",120000);
    assert.equal(await read("return q.saved().streetSlip.name"),"Marta Leal");
    assert.equal(await js("audioStarts+cursorRequests+coachCare.media"),0);
    await send("Page.reload");await waitFor("!window.coachCare&&document.readyState==='complete'&&!!window.BayTransit");
    await install();await js("document.querySelector('#play').click()");
    await check("q.p?.stage==='care'&&q.s.recovering?.source===q.p&&q.p.down.atClinic&&q.h");
    assert.deepEqual(await read("return q.s.recovering.palette"),await read("return q.p.down.appearance.colors"));
    await read("const a=q.s.recovering;q.at(q.h,a.x+.5,a.z);q.face(a);return true");
    await tap("KeyF");await check("document.querySelector('#speech:not([hidden]) strong')?.textContent===q.p.name");
    await snap("receiving");
    await read("q.at(q.h,61,30);return true");
    await check("!q.p.down&&q.p.stage==='ride'&&q.p.seat===BayTransit.driverSeat&&!(q.saved().care||[]).some(r=>r.name===q.p.name)",100000);
    assert.equal(await js("audioStarts+cursorRequests+coachCare.media"),0);assert.deepEqual(errors,[]);
    console.log("PASS",mode,"E and W produced a survivable impact, S cleared the coach, H tracked Marta's ambulance, and F reached Marta in receiving after reload. Her seat reopened after discharge. Zero audio starts or cursor requests.");
  }catch(error){
    console.log("Route 6 patient state",await read(`return q&&{phase:q.s?.phase,patient:q.p?.name,crew:q.p?.stage,injured:q.injuredInSeat,
      care:q.saved?.(),road:q.line?.phase,car:q.car&&[q.car.x,q.car.z,q.car.speed],context:document.querySelector("#context")?.innerText,
      objective:document.querySelector("#objectiveText")?.innerText}`));
    await snap("failure");throw error;
  }
};
