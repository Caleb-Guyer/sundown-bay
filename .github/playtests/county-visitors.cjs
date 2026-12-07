const assert=require("node:assert/strict");
const booking=require("./booking-lobby.cjs");
const observeWardCamera=require("./ward-camera.cjs");

module.exports=async function countyVisitors({js,key,tap,verify,boot,walk,quiet,snap,data,civic,mode}){
  // Resume a delivered Rescue 4 case and follow the patient from the public entrance.
  const seed=`{const s=${data};s.rescue={...s.rescue,last:"dani",next:1,
    count:{...s.rescue?.count,dani:1},best:{...s.rescue?.best,dani:88},
    ward:{rev:4,beds:[null,null],next:0,intake:"dani",leg:7}};
    localStorage.setItem("sundownBay.v1",JSON.stringify(s));}`;
  const cameras=`const viewUpdate=BayCamera.prototype.update;BayCamera.prototype.update=function(){
    q.rig=this;return viewUpdate.apply(this,arguments);};`;
  const cameraProbe=phase=>mode==="street"?`(${observeWardCamera})(${JSON.stringify(phase)});`:"";
  async function reviewLanding(phase,shot){
    if(mode==="street"){
      await verify("q.wardCamera.frames.length===12");
      const frames=await js("q.wardCamera.frames");await snap(shot);
      await js("q.wardCamera.phase=null");
      const first=frames[0].ms,report=frames.map(f=>[f.ms-first,f.colors,Math.round(100*f.dominant)]);
      console.log("Ward landing",phase,"frames [ms, colors, top three colors %]",JSON.stringify(report));
      if(frames[0].placeholder){
        console.log("Ward landing",phase,"DOM placeholder [colors, top three colors %]",
          JSON.stringify(frames.filter(f=>f.placeholder).map(f=>[f.placeholder.colors,Math.round(100*f.placeholder.dominant)])));
        const displayed=frames.at(-1).placeholder;
        assert(displayed.colors>=8&&displayed.dominant<.92,"The visible canvas should present the stair landing");
      }
      const blocked=frames.find(f=>f.colors<8||f.dominant>=.92);
      if(blocked)await snap(shot+"-first-blocked",await js("q.wardCamera.blockedImage"));
      assert(!blocked,phase+" lost its view of the stairwell: "+JSON.stringify(blocked));
      if(phase==="end"&&frames.some(frame=>frame.raster))assert(frames.some(frame=>frame.endWall?.every(band=>band.seen>=5&&band.hits>=band.seen*.45)),
        "The rendered upper, middle and lower panels must meet the solid end wall");
      if(phase==="return"&&frames.some(frame=>frame.raster)&&await js("!!BayCountyVisits.landingWestWall")){
        assert(frames.some(frame=>frame.westWall?.every(band=>band.seen>=5&&band.hits>=band.seen*.45)),
          "Exiting Ward 2 should reveal the enclosed west wall and its high windows at the landing");
      }
      if(phase==="door"){
        const seen=frames.findIndex(f=>f.facingDoor&&f.signInFrame&&f.signContrast>36);
        assert(seen>=0&&seen<=4&&frames[seen].ms-first<=200,"Looking east should promptly frame the WARD 2 lettering. Frames [facing door, entire sign visible, contrast]: "+
          JSON.stringify(frames.map(f=>[f.facingDoor,f.signInFrame,Math.round(f.signContrast)])));
        assert(frames.slice(seen).every(f=>f.facingDoor&&f.signInFrame&&f.signContrast>36),
          "The lettering should stay legible across the sign once framed: "+frames.map(f=>f.signContrast));
        console.log("Ward landing WARD 2 in view after",frames[seen].ms-first,"ms; minimum lettering contrast",
          Math.min(...frames.slice(seen).map(f=>f.signContrast)));
      }
    }else await snap(shot);
  }
  const {forwardUntil,walkOutside}=require("./clinic-stairs.cjs")({js,key,waitFor:verify});
  const sideDoor={x:-99.60,z:58.17};
  async function crossSideDoor(toReceiving){
    await walkOutside(sideDoor.x,sideDoor.z);
    const z=await js("q.h.z");
    assert(Math.abs(z-sideDoor.z)<.17,"Walk through the middle of the side doorway; crossed at z="+z);
    await walkOutside(toReceiving?-94.60:-100.35,sideDoor.z);
    assert.equal(await js("BayPalmClinic.receiving(q.h)"),toReceiving);
    assert(await js("q.h.y<.4&&"+civic+".room===null"),"The side door should stay on the clinic ground floor");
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
  await walkOutside(-94.60,sideDoor.z);
  await crossSideDoor(false);
  await walkOutside(-100.35,58.58);
  await walkOutside(-102.2,58.58);
  await verify("q.firstPatient.z-q.patient.z>3&&q.patient.y-q.firstPatient.y>.65",20000);
  await snap("west-stair-transfer");
  await verify(data+".rescue.ward.beds[0]==='dani'&&"+data+".rescue.ward.intake===null",30000);
  await walkOutside(-102.2,52.5);
  assert(await js("q.h.y>1.6&&q.h.y<2.7"),"Climbing the west stair must pass halfway between floors");
  await walkOutside(-102.2,44.9);
  assert(await js("q.h.y>3.85&&!("+civic+".room)"),"The top landing must be walkable before reaching the ward door");
  const landing=await js("({x:q.h.x,z:q.h.z})");
  await boot("",cameras+cameraProbe("reload"));
  await verify(`q.h&&q.rig&&!q.r&&q.h.y>3.85&&Math.hypot(q.h.x-(${landing.x}),q.h.z-(${landing.z}))<.42`);
  await reviewLanding("reload","west-stair-reload");
  if(mode==="street"&&await js("!!BayCountyVisits.landingEndWall")){
    await js("q.rig.yaw=q.rig.wantedYaw=Math.PI;q.wardCamera.frames=[];q.wardCamera.phase='end';");
    await reviewLanding("end","west-stair-end-wall");
  }
  // Approach the front of the landing with normal input, then jump at the wall.
  await js(`{q.rig.yaw=q.rig.wantedYaw=Math.PI;
    const probe=q.railTest={time:0,minZ:q.h.z,minY:q.h.y,peakLift:0};
    const previous=BayRescue.Service.prototype.step;
    BayRescue.Service.prototype.step=function(dt,e){
      probe.time+=dt;
      probe.minZ=Math.min(probe.minZ,e.hero.z);
      probe.minY=Math.min(probe.minY,e.hero.y);
      probe.peakLift=Math.max(probe.peakLift,e.motion.lift);
      return previous.apply(this,arguments);
    };
    q.endRailTest=()=>{BayRescue.Service.prototype.step=previous;};}`);
  await key("keyDown","KeyW");
  try{
    await verify("q.h.z<44.15&&q.railTest.time>1");
    await tap("Space");
    await verify("q.railTest.peakLift>.35");
    await verify("q.railTest.time>2.8");
  }finally{
    await key("keyUp","KeyW");
    await js("q.endRailTest()");
  }
  const rail=await js("q.railTest");
  assert(rail.minZ>43.14&&rail.minZ<43.92&&rail.minY>3.9,"The visitor should reach the landing edge and stay upstairs: "+JSON.stringify(rail));
  await snap("west-stair-wall");
  await walkOutside(-102.2,44.9);
  await js("q.rig.yaw=q.rig.wantedYaw=Math.PI/2;if(q.wardCamera){q.wardCamera.frames=[];q.wardCamera.phase='door';}");
  await reviewLanding("door","west-stair-door");
  if(await js("!!BayCountyVisits.mapWardDoor")){
    await tap("Digit1");
    await forwardUntil("q.h.x>BayCountyVisits.wardDoor.x-.54&&document.querySelector('#context').textContent.includes('Holster to enter Ward 2')");
    assert(await js("!("+civic+".room)&&q.h.y>3.9&&q.h.x<=BayCountyVisits.wardDoor.x-.39"),"The closed door should stop an equipped visitor upstairs");
    await tap("Digit0");
  }
  await forwardUntil(civic+".room?.place==='ward'");
  await verify("q.r?.stairs&&q.r.place==='ward'&&q.paintedRoom===q.r");
  assert(await js("q.r.x>23&&Math.abs(q.r.z-10)<1"),"Visitors should enter by the upstairs doorway");

  const bedside="BayCivicLife.brief(q.r).p.patient?.name==='Dani Vela'";
  await js("q.r.yaw=Math.atan2(23.8-q.r.x,5-q.r.z)");
  await key("keyDown","KeyW");
  try{await verify(bedside,10000);}finally{await key("keyUp","KeyW");}
  const speaks="!document.querySelector('#speech').hidden&&document.querySelector('#speech strong').textContent==='Dani Vela'&&document.querySelector('#speech span').textContent.includes('skating')";
  await tap("KeyF");await verify(speaks);await snap("dani-ward");
  await boot("",cameras+cameraProbe(null));
  await verify("q.r?.stairs&&q.r.place==='ward'&&"+bedside);
  await tap("KeyF");await verify(speaks);
  await js("q.r.yaw=Math.atan2(24.35-q.r.x,14.8-q.r.z)");
  await forwardUntil("BayCivicLife.brief(q.r).p.patient?.bed?.id==='court'");
  const secondPatient=await js("BayCivicLife.brief(q.r).p.patient.name");
  await tap("KeyF");
  await verify("!document.querySelector('#speech').hidden&&document.querySelector('#speech strong').textContent==="+JSON.stringify(secondPatient));
  await js("q.r.yaw=Math.atan2(24.35-q.r.x,10-q.r.z)");
  await forwardUntil("q.r.z<10.3");
  await walk({x:25,z:10});await js("q.r.yaw=Math.PI/2");
  if(mode==="street")await js("q.wardCamera.phase='return'");
  await forwardUntil(civic+".room===null&&q.h?.y>3.85");
  await verify("q.rig&&Math.abs(q.h.z-44.9)<1");
  await reviewLanding("return","west-stair-return");
  await walkOutside(-102.2,44.9);
  await walkOutside(-102.2,52.5);
  assert(await js("q.h.y>1.6&&q.h.y<2.7&&"+civic+".room===null"),"Walking downstairs should keep the visitor on the steps");
  await snap("west-stair-descent");
  await walkOutside(-102.2,58.5);
  assert(await js("q.h.y<.45"),"Descending from Ward 2 should reach the clinic ground floor");
  await walkOutside(-102.2,60.62);
  await walkOutside(-94.6,60.62);

  // Reopen an old fall save with the visitor's shoulder inside the clinic wall below the landing.
  await boot(`{const key="sundownBay.secondUnit.v1",save=JSON.parse(localStorage.getItem(key));
    save[save.lead]={x:-100.04,z:44.8,yaw:Math.PI,ride:"",underWard:true};
    localStorage.setItem(key,JSON.stringify(save));}`,cameras);
  await verify("q.h&&q.rig&&q.h.y<.3&&Math.hypot(q.h.x+100.04,q.h.z-44.8)<3");
  await walkOutside(-102.2,44.8);
  await walkOutside(-102.2,41.7);
  assert(await js("q.h.y<.3&&!("+civic+".room)"),"A returning visitor can walk out underneath the landing");
  // The protected side of the flight has a separate public passage on the ground floor.
  await walkOutside(-100.35,41.7);
  for(const z of [44.8,53.05,sideDoor.z]){
    await walkOutside(-100.35,z);
    assert(await js("q.h.y<.3&&!("+civic+".room)"),"Walking below the landing and beside the stairs must stay on the pavement");
  }
  await crossSideDoor(true);
  console.log("PASS",mode,"walked the center of the ground-floor side door from Receiving to the stairs and back from the passage beneath Ward 2.");
  await walkOutside(-94.60,60.62);
  await walkOutside(-102.2,60.62);
  await walkOutside(-102.2,58.5);
  await walkOutside(-102.2,44.9);
  assert(await js("q.h.y>3.9"),"The visitor from the old fall save can get back upstairs");
  await walkOutside(-102.2,58.5);

  // Start just after impact with two adjoining walls. Only forward walking input moves the visitor out.
  for(const [x,z,dz] of [[-99.28,40.01,1],[-99.28,54.38,-1]]){
    await js(`Object.assign(q.h,{x:${x},z:${z},y:.16});q.rig.reset(q.h,Math.atan2(1,${dz}));true`);
    await walkOutside(x+1.25,z+dz*1.25);
    assert(await js("q.h.y<.3&&!("+civic+".room)"),"Walk out of the corner on the ground floor");
  }
  console.log("PASS",mode,"walked clear of both two-wall fall contacts at the clinic.");

  // Approach the public jail door as a civilian. No booking should be created.
  const bookings=await js(civic+".bookings");
  const jail=await js("({x:BayNorthCounty.jail.x,z:BayNorthCounty.jail.z})");
  await js(`Object.assign(q.h,{x:${jail.x+15},z:${jail.z-5},y:q.ground(${jail.x+15},${jail.z-5}),yaw:Math.atan2(-15,5)});q.rig.reset(q.h,q.h.yaw);true`);
  await verify("Math.abs(q.rig.yaw-Math.atan2(-15,5))<.2&&!document.querySelector('#district').textContent.includes('Clinic')");
  await snap("county-jail-front");
  // Start the walk on the jail-side sidewalk so random cross traffic cannot interrupt it.
  await js(`Object.assign(q.h,{x:${jail.x},z:${jail.z-6},y:q.ground(${jail.x},${jail.z-6})});true`);
  await walkOutside(jail.x,jail.z);
  await verify("document.querySelector('#context').textContent.includes(BayNorthCounty.jail.name)&&document.querySelector('#district').textContent==='County Jail'");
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
  await quiet();console.log("PASS",mode,"walked the west stair, jumped at the upper landing, visited both patient rooms, reloaded at Dani's bed, returned upstairs from an old fall save and collected a county prison route from the public jail lobby.");
};
