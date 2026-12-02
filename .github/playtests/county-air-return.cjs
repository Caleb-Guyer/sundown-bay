const assert=require("node:assert/strict");

module.exports=async function countyAirReturn({js,send,key,tap,waitFor}){
  const disk="JSON.parse(localStorage.getItem('sundownBay.v1'))";
  async function until(expression,timeout){
    try{await waitFor(expression,timeout);}catch(error){
      const state=await js(`(()=>{
        const q=window.airCustodyQA,p=q?.line?.plane;
        const crew=JSON.parse(localStorage.getItem("sundownBay.secondUnit.v1")||"{}");
        return {mode:document.querySelector("#mode")?.textContent,hint:document.querySelector("#context")?.textContent,
          stars:document.querySelector("#stars")?.getAttribute("aria-label"),phase:q?.line?.phase,
          aircraft:p&&[p.x,p.y,p.z,p.airborne],manual:q?.line?.manual,hero:q?.hero&&[q.hero.x,q.hero.z],
          ride:q?.car?.garageKey,onFoot:q?.car===null,overlap:q?.overlap,officerSees:q?.officer?.sees,
          units:q?.units?.map(v=>[v.countyArmor||v.role,Math.round(v.x),Math.round(v.z)]),
          savedRide:crew[crew.met&&crew.lead==="frankie"?"frankie":"guest"]?.ride};
      })()`);
      throw Error(error.message+"\nAir custody state "+JSON.stringify(state));
    }
  }
  const setup=await send("Page.addScriptToEvaluateOnNewDocument",{source:`{
    const exit={x:74.25,z:40,y:.04,yaw:0},berth={x:72,z:40,yaw:0};
    const key="sundownBay.secondUnit.v1",crew=JSON.parse(localStorage.getItem(key)||"{}");
    const lead=crew.met&&crew.lead==="frankie"?"frankie":"guest";
    crew[lead]={...exit,ride:""};if(!crew.met)crew.solo=true;
    localStorage.setItem(key,JSON.stringify(crew));localStorage.setItem("sundownBay.countyWarrant.v1","issued");
    const q=window.airCustodyQA={overlap:0};
    // Capture the real rental when the fleet is built, including on distant or culled cameras.
    Object.defineProperty(window,"BayMarlinField",{configurable:true,set(field){
      Object.defineProperty(window,"BayMarlinField",{writable:true,configurable:true,value:field});
      const ClubPlane=field.ClubPlane;
      field.ClubPlane=class extends ClubPlane{constructor(gate){
        super(gate);
        if(this.plane.rotor){q.line=this;this.parked={...this.home,berth,exit};Object.assign(this.plane,berth);}
      }};
    }});
  }`});
  await send("Page.reload");
  try{await until("!window.storedCarrier&&document.readyState==='complete'&&window.airCustodyQA?.line");}
  finally{await send("Page.removeScriptToEvaluateOnNewDocument",{identifier:setup.identifier});}
  const bookings=await js(disk+".civic.bookings");
  await js(`const q=airCustodyQA;
    const step=BayPelicanAir.Line.prototype.step;
    BayPelicanAir.Line.prototype.step=function(dt,input,env){q.hero=env.hero;return step.apply(this,arguments);};
    const people=BayLocals.animatePeople;
    BayLocals.animatePeople=function(ps,dt,car){q.car=car;return people.apply(this,arguments);};
    const watch=BayPursuit.prototype.observe;
    BayPursuit.prototype.observe=function(units,target,vx,vz,heat,dt){
      const result=watch.apply(this,arguments);q.units=units;
      if(q.officer){
        const plane=q.line.plane;
        const observed=q.line.aboard&&plane.airborne&&q.officer.sees&&Math.hypot(plane.x-q.officer.x,plane.z-q.officer.z)<8.4;
        if(observed)q.overlap+=dt;else if(!q.hovered)q.overlap=0;
        if(q.overlap>=5.7)q.hovered=true;
      }
      return result;
    };
    document.querySelector("#play").click();true`);
  await until("q.hero&&q.car===null&&document.querySelector('#context').textContent.includes('Fly Baywatch')");
  await tap("KeyE");await until("q.line.manual");
  await key("keyDown","Space");
  try{await until("q.line.plane.airborne&&q.line.plane.y>5.5");}finally{await key("keyUp","Space");}
  await until("q.units?.some(v=>v.countyArmor&&!v.footUnit&&!v.wrecked)");
  await js(`q.officer=q.units.find(v=>v.countyArmor&&!v.footUnit&&!v.wrecked);
    if(!q.officer)throw Error("No dispatched county armor on the landing block");
    const p=q.line.plane;BayDriving.settle(q.officer);
    Object.assign(q.officer,{role:"roadblock",remaining:0,x:p.x,z:p.z+3,yaw:Math.PI});true`);
  await until("q.hovered",20000);
  assert.equal(await js("document.querySelector('#stars').getAttribute('aria-label')"),"6 of 6 heat");
  assert.equal(await js(disk+".civic.bookings"),bookings);
  await key("keyDown","ShiftLeft");
  try{await until("!q.line.plane.airborne");}finally{await key("keyUp","ShiftLeft");}
  await until(disk+".civic.bookings==="+(bookings+1)+"&&!q.line.aboard&&q.line.phase==='dock'",20000);
  assert.equal(await js("localStorage.getItem('sundownBay.countyWarrant.v1')"),"");
  assert.equal(await js("audioStarts+cursorRequests"),0);
  console.log("PASS six-star helicopter hovered within sight above a dispatched armored unit for over 5.7 seconds, landed with the descent control and entered custody on the ground.");
};
