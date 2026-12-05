const assert=require("node:assert/strict");
const booking=require("./booking-lobby.cjs");

module.exports=async function countyVisitors({js,key,tap,verify,boot,walk,quiet,snap,data,civic,mode}){
  // Resume a delivered Rescue 4 case at the foot of the real west staircase.
  const seed=`{const s=${data};s.rescue={...s.rescue,last:"dani",next:1,
    count:{...s.rescue?.count,dani:1},best:{...s.rescue?.best,dani:88},
    ward:{rev:4,beds:[null,null],next:0,intake:"dani",leg:7}};
    localStorage.setItem("sundownBay.v1",JSON.stringify(s));}`;
  const cameras=`const viewUpdate=BayCamera.prototype.update;BayCamera.prototype.update=function(){
    q.rig=this;return viewUpdate.apply(this,arguments);};`;
  await boot(seed,cameras+`const careStep=BayRescue.Service.prototype.step;
    BayRescue.Service.prototype.step=function(){
      const result=careStep.apply(this,arguments),patient=this.wardTransfer;
      if(patient?.wardCase==="dani"){
        if(!q.firstPatient)q.firstPatient={z:patient.z,y:patient.y};
        q.patient=patient;
      }
      return result;
    };`);
  await verify("q.h&&q.rig&&q.patient");
  await js("Object.assign(q.h,{x:-102.2,z:58.58,y:q.ground(-102.2,58.58),yaw:Math.PI});q.rig.reset(q.h,Math.PI);true");
  await verify("q.firstPatient.z-q.patient.z>3&&q.patient.y-q.firstPatient.y>.65",20000);
  await snap("west-stair-transfer");
  await verify(data+".rescue.ward.beds[0]==='dani'&&"+data+".rescue.ward.intake===null",30000);
  await key("keyDown","KeyW");
  try{await verify("q.h.y>3.85&&document.querySelector('#context').textContent.includes('upstairs')",15000);}
  finally{await key("keyUp","KeyW");}
  await tap("KeyF");
  await verify("q.r?.stairs&&q.r.place==='ward'&&q.roomDraws>0");

  const bedside="BayCivicLife.brief(q.r).p.patient?.name==='Dani Vela'";
  await js("q.r.yaw=Math.atan2(23.8-q.r.x,5-q.r.z)");
  await key("keyDown","KeyW");
  try{await verify(bedside,10000);}finally{await key("keyUp","KeyW");}
  const speaks="!document.querySelector('#speech').hidden&&document.querySelector('#speech strong').textContent==='Dani Vela'&&document.querySelector('#speech span').textContent.includes('skating')";
  await tap("KeyF");await verify(speaks);await snap("dani-ward");
  await boot();
  await verify("q.r?.stairs&&q.r.place==='ward'&&"+bedside);
  await tap("KeyF");await verify(speaks);
  await walk({x:25,z:10});await tap("KeyF");await verify(civic+".room===null&&q.h?.y>3.5");

  // Approach the public jail door as a civilian. No booking should be created.
  const bookings=await js(civic+".bookings");
  await js("const jail=BayNorthCounty.jail;Object.assign(q.h,{x:jail.x,z:jail.z,y:q.ground(jail.x,jail.z)});true");
  await verify("document.querySelector('#context').textContent.includes(BayNorthCounty.jail.name)");
  await tap("KeyF");await verify(civic+".room?.visiting===true");
  const controls={js,waitFor:verify,tap};
  await booking.observe(controls);await booking.walk(controls,[[-1.4,4.4]]);await tap("KeyF");
  await verify("document.querySelector('#panel:not([hidden])')?.dataset.screen==='booking-desk'");
  const listings=await js(`[BayNorthCounty.prison,BayNorthCounty.island].map(site=>
    Array.from(document.querySelectorAll('#panelBody button')).find(b=>b.innerText.includes(site.name))?.innerText||"")`);
  assert.match(listings[0],/Wall-ball court/i);
  assert.match(listings[1],/Gallery dominoes/i);
  await snap("visitors-window");
  await js("Array.from(document.querySelectorAll('#panelBody button')).find(b=>b.textContent.includes(BayNorthCounty.prison.name)).click()");
  await verify("document.querySelector('#panel').hidden");
  await booking.walk(controls,[[4,5.5]]);await tap("KeyF");
  await verify(civic+".room===null&&"+civic+".nav?.id===BayNorthCounty.prison.id&&q.h&&Math.hypot(q.h.x-BayLockup.door.x,q.h.z-BayLockup.door.z)<1");
  assert.equal(await js(civic+".bookings"),bookings);
  await quiet();console.log("PASS",mode,"followed Dani upstairs, visited her after reload and collected a county prison route from the public jail lobby.");
};
