const assert=require("node:assert/strict");
const booking=require("./booking-lobby.cjs");

module.exports=async function countyVisitors({js,key,tap,verify,boot,walk,quiet,snap,data,civic,mode}){
  // Resume a delivered Rescue 4 case and follow the patient from the public entrance.
  const seed=`{const s=${data};s.rescue={...s.rescue,last:"dani",next:1,
    count:{...s.rescue?.count,dani:1},best:{...s.rescue?.best,dani:88},
    ward:{rev:4,beds:[null,null],next:0,intake:"dani",leg:7}};
    localStorage.setItem("sundownBay.v1",JSON.stringify(s));}`;
  const cameras=`const viewUpdate=BayCamera.prototype.update;BayCamera.prototype.update=function(){
    q.rig=this;return viewUpdate.apply(this,arguments);};`;
  async function forwardUntil(condition){
    await key("keyDown","KeyW");
    try{await verify(condition,15000);}finally{await key("keyUp","KeyW");}
  }
  async function walkOutside(x,z){
    // Steer on rendered frames so a slow screenshot runner cannot skip a turn between polls.
    await js(`{const goal=q.stairWalk={reached:false};(function steer(){
      if(q.stairWalk!==goal)return;
      const dx=${x}-q.h.x,dz=${z}-q.h.z;
      q.rig.yaw=q.rig.wantedYaw=Math.atan2(dx,dz);
      if(Math.hypot(dx,dz)<.23)goal.reached=true;
      requestAnimationFrame(steer);
    })();}`);
    try{if(!await js("q.stairWalk.reached"))await forwardUntil("q.stairWalk.reached");}
    finally{await js("q.stairWalk=null");}
  }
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
  await js("Object.assign(q.h,{x:-94.6,z:60.62,y:q.ground(-94.6,60.62),yaw:-Math.PI/2});q.rig.reset(q.h,-Math.PI/2);true");
  await walkOutside(-102.2,60.62);
  await walkOutside(-102.2,58.58);
  await verify("q.firstPatient.z-q.patient.z>3&&q.patient.y-q.firstPatient.y>.65",20000);
  await snap("west-stair-transfer");
  await verify(data+".rescue.ward.beds[0]==='dani'&&"+data+".rescue.ward.intake===null",30000);
  await walkOutside(-102.2,52.5);
  assert(await js("q.h.y>1.6&&q.h.y<2.7"),"Climbing the west stair must pass halfway between floors");
  await walkOutside(-102.2,44.9);
  assert(await js("q.h.y>3.85&&!("+civic+".room)"),"The top landing must be walkable before reaching the ward door");
  const landing=await js("({x:q.h.x,z:q.h.z})");
  await boot("",cameras);
  await verify(`q.h&&q.rig&&!q.r&&q.h.y>3.85&&Math.hypot(q.h.x-(${landing.x}),q.h.z-(${landing.z}))<.42`);
  await js("q.rig.yaw=q.rig.wantedYaw=Math.PI/2");
  await snap("west-stair-door");
  await forwardUntil(civic+".room?.place==='ward'");
  await verify("q.r?.stairs&&q.r.place==='ward'&&q.paintedRoom===q.r");
  assert(await js("q.r.x>23&&Math.abs(q.r.z-10)<1"),"Visitors should enter by the upstairs doorway");

  const bedside="BayCivicLife.brief(q.r).p.patient?.name==='Dani Vela'";
  await js("q.r.yaw=Math.atan2(23.8-q.r.x,5-q.r.z)");
  await key("keyDown","KeyW");
  try{await verify(bedside,10000);}finally{await key("keyUp","KeyW");}
  const speaks="!document.querySelector('#speech').hidden&&document.querySelector('#speech strong').textContent==='Dani Vela'&&document.querySelector('#speech span').textContent.includes('skating')";
  await tap("KeyF");await verify(speaks);await snap("dani-ward");
  await boot("",cameras);
  await verify("q.r?.stairs&&q.r.place==='ward'&&"+bedside);
  await tap("KeyF");await verify(speaks);
  await walk({x:25,z:10});await js("q.r.yaw=Math.PI/2");
  await forwardUntil(civic+".room===null&&q.h?.y>3.85");
  await verify("q.rig&&Math.abs(q.h.z-44.9)<1");
  await walkOutside(-102.2,44.9);
  await walkOutside(-102.2,52.5);
  assert(await js("q.h.y>1.6&&q.h.y<2.7&&"+civic+".room===null"),"Walking downstairs should keep the visitor on the steps");
  await snap("west-stair-descent");
  await walkOutside(-102.2,58.5);
  assert(await js("q.h.y<.45"),"Descending from Ward 2 should reach the clinic ground floor");
  await walkOutside(-102.2,60.62);
  await walkOutside(-94.6,60.62);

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
  await quiet();console.log("PASS",mode,"walked from the foot of the west stair through the Ward 2 door, visited Dani, reloaded, walked back downstairs and collected a county prison route from the public jail lobby.");
};
