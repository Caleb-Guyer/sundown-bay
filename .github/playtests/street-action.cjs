const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const sidewalk=require("./sidewalk.cjs");

function approachMeterCar(m,nextStep,prompt){
  const v=m.lost,hero=m.h,distance=p=>Math.hypot(p.x-hero.x,p.z-hero.z);
  const plan=m.door(v,false,hero);
  const named=prompt.includes("Enter "+(v.badge||"Marlin GT"));
  const closest=m.fleet.every(other=>other===v||distance(other)>distance(v));
  if(plan&&distance(v)<4&&closest&&(named||distance(v)<2.6))return {ready:true,keys:[]};
  // A passing vehicle may temporarily block one swing. Walk to the other side
  // if it is clear, or wait on the curb until a door becomes accessible.
  const sides=[-1,1].map(side=>({side,...BayDriving.world(v,side*2,0)})).sort((a,b)=>distance(a)-distance(b));
  const target=sides.find(p=>m.door(v,false,p,p.side));
  if(!target)return {ready:false,keys:[]};
  const next=nextStep(hero,target,.8,m.map),dx=next.x-hero.x,dz=next.z-hero.z,yaw=m.map.cameraYaw;
  const forward=dx*Math.sin(yaw)+dz*Math.cos(yaw),right=dx*Math.cos(yaw)-dz*Math.sin(yaw),threshold=Math.hypot(dx,dz)*.3;
  const keys=[];
  if(Math.abs(forward)>threshold)keys.push(forward>0?"KeyW":"KeyS");
  if(Math.abs(right)>threshold)keys.push(right>0?"KeyD":"KeyA");
  return {ready:false,keys};
}

module.exports=async function streetAction({js,send,waitFor,key,tap,mode,errors}){
  async function snap(name){
    const {data}=await send("Page.captureScreenshot",{format:"jpeg",quality:88});
    const dir=path.join(__dirname,"curb-wire-proof");fs.mkdirSync(dir,{recursive:true});
    fs.writeFileSync(path.join(dir,mode+"-record-"+name+".jpg"),Buffer.from(data,"base64"));
  }
  const button=text=>"Array.from(document.querySelectorAll('#panelBody button')).find(b=>b.textContent.includes("+JSON.stringify(text)+")).click()";
  await js(`window.fightQA={};const q=fightQA;
    const foot=BaySoftSand.Beach.prototype.attend;BaySoftSand.Beach.prototype.attend=function(dt,t,h,f){q.h=h;q.floor=f;return foot.apply(this,arguments);};
    const cam=BayCamera.prototype.update;BayCamera.prototype.update=function(){q.rig=this;return cam.apply(this,arguments);};
    const walk=BayLocals.animatePeople;BayLocals.animatePeople=function(people,dt,driver,cars){q.people=people;q.cars=cars;q.car=driver;return walk.apply(this,arguments);};
    const payroll=BayPayroll.Ride.prototype.step;BayPayroll.Ride.prototype.step=function(){
      const result=payroll.apply(this,arguments);q.ride=this;
      if(this.stage==="enter"&&this.car.passengerDoor>.65)q.boardDoor=true;
      if(this.stage==="exit"&&this.car.passengerDoor>.65)q.exitDoor=true;
      return result;};
    const fire=BayStreetAction.Action.prototype.fire;BayStreetAction.Action.prototype.fire=function(){q.action=this;return fire.apply(this,arguments);};
    const map=BayStreetAction.map;BayStreetAction.map=function(c,a){if(a.marks.length)q.marksDrawn=true;return map.apply(this,arguments);};
    const world=BayView.prototype.draw;BayView.prototype.draw=function(name){if(name==="street-stain")q.marksDrawn=true;return world.apply(this,arguments);};
    q.at=(p,x,z)=>Object.assign(p,{x,z,y:q.floor(x,z)});`);
  await waitFor("fightQA.h&&fightQA.rig&&fightQA.cars?.length");
  if(mode==="street"){
    await js(`const beginFocus=BayView.prototype.begin;
      BayView.prototype.begin=function(camera,...rest){
        const value=beginFocus.call(this,camera,...rest);
        if(!rest[4])fightQA.focal=this.basis.f;
        return value;
      };
      fightQA.scopeVisible=()=>{
        const scope=document.getElementById("streetScope"),style=getComputedStyle(scope);
        return scope.getBoundingClientRect().width>0&&style.visibility==="visible"&&+style.opacity>0;
      };true`);
    const focus=async(name,{firstPerson=true,scope=false,ratio=1.62}={})=>{
      await waitFor("fightQA.focal>0&&!document.getElementById('streetSight').hidden");
      const before=await js("({f:fightQA.focal,zoom:fightQA.rig.zoom,x:Math.round(innerWidth/2),y:Math.round(innerHeight/2)})");
      const right=pressed=>send("Input.dispatchMouseEvent",{type:pressed?"mousePressed":"mouseReleased",x:before.x,y:before.y,button:"right",buttons:pressed?2:0,clickCount:1});
      const mark="document.querySelector('#streetSight.focused:not([hidden])')";
      const centered=`document.querySelector('#heldWeapon[data-focused="true"]')`;
      const released=`!(${centered})&&!fightQA.scopeVisible()`;
      assert(await js(released),"The centered view should be inactive before right-click");
      await right(true);
      try{
        await waitFor(`(${firstPerson?centered:mark})&&Math.abs(fightQA.focal/${before.f}-${ratio})<.03`);
        if(scope)await waitFor("fightQA.scopeVisible()");
        const check=await js(`({zoom:fightQA.rig.zoom,f:fightQA.focal,centered:!!(${centered}),scope:fightQA.scopeVisible()})`);
        assert(check.centered===firstPerson&&check.scope===scope&&check.zoom===before.zoom,JSON.stringify(check));
        if(!firstPerson){
          assert(await js(`(()=>{const el=${mark},r=el.getBoundingClientRect();
            return el.childElementCount===4&&r.left>0&&r.right<innerWidth&&r.top>0&&r.bottom<innerHeight;})()`),"Third-person crosshair should stay onscreen");
        }else if(scope){
          assert(await js(`(()=>{const el=document.getElementById("streetScope"),r=el.getBoundingClientRect();
            return !!el.querySelector("circle")&&r.width>innerHeight*.45&&Math.abs(r.width-r.height)<2&&
              Math.abs(r.left+r.right-innerWidth)<4&&Math.abs(r.top+r.bottom-innerHeight)<4;})()`),"The circular scope should be centered over the scene");
        }else{
          assert(await js(`(()=>{const c=${centered},r=c.getBoundingClientRect();
            if(!r.width||!r.height)return false;
            const x=Math.round((innerWidth/2-r.left)*c.width/r.width);
            if(x<2||x>c.width-3)return false;
            const pixels=c.getContext("2d").getImageData(x-2,0,5,c.height).data;
            for(let i=3;i<pixels.length;i+=4)if(pixels[i]>128)return true;
            return false;})()`),"First-person focus should paint the selected item across the center of the screen");
        }
        await snap("first-person-"+name);
        console.log("PASS Street focus",name,JSON.stringify({before:before.f,during:check.f}));
      }finally{await right(false);}
      await waitFor(`${released}&&!(${mark})&&Math.abs(fightQA.focal-${before.f})<.005`);
      assert.equal(await js("audioStarts+cursorRequests"),0);
    };
    const hidden="document.querySelector('#heldWeapon').hidden";
    const equipped=slot=>"!document.querySelector('#heldWeapon').hidden&&document.querySelector('#heldWeapon').dataset.slot==="+JSON.stringify(String(slot));
    await tap("Digit1");await waitFor("!document.querySelector('#streetWeapon').hidden");
    assert(await js(hidden),"Holding a sidearm in third person keeps the first-person layer hidden");
    await waitFor("document.querySelector('#streetWeapon').textContent.includes('right-click or 6')");
    assert(await js("document.querySelector('#firstControls').hidden"),"Movement tips should give way to the equipped controls");
    await snap("first-person-ready-third");
    await focus("focus-third",{firstPerson:false});
    await tap("KeyZ");
    const silhouettes=new Set();
    for(const [slot,name] of ["sidearm","scattergun","rifle","launcher"].entries()){
      if(slot===1){
        for(const type of ["keyDown","keyUp"])await send("Input.dispatchKeyEvent",{type,key:"Tab",code:"Tab",windowsVirtualKeyCode:9});
        await waitFor("!document.querySelector('#panel').hidden&&document.querySelector('#panel').dataset.screen==='weapon-wheel'");
      }
      if(slot>0)await tap("Digit"+(slot+1));
      await waitFor(equipped(slot+1));
      await focus(["focus","focus-2","scope","focus-4"][slot],{scope:slot===2,ratio:[1.62,1.4,2.4,1.62][slot]});
      await waitFor(`(()=>{const badge=document.querySelector('#heldAmmo'),w=BayStreetAction.weapons[${slot+1}];
        return badge.getBoundingClientRect().width>0&&badge.textContent.trim().startsWith(w.name)&&badge.textContent.includes(w.size+' / '+w.size);})()`);
      const ink=await js(`(()=>{
        const c=document.querySelector('#heldWeapon'),r=c.getBoundingClientRect();
        const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
        const rects=selector=>Array.from(document.querySelectorAll(selector))
          .filter(node=>getComputedStyle(node).visibility==="visible"&&node.getClientRects().length)
          .map(node=>node.getBoundingClientRect());
        const labels=rects('#heldAmmo,#streetWeapon,#firstControls'),controls=[...labels,...rects('#hud .shortcuts button,#mode,#speed,#context')];
        const covered=(x,y,boxes)=>boxes.some(b=>x>=b.left&&x<b.right&&y>=b.top&&y<b.bottom);
        let opaque=0,visible=0,uncovered=0,underLabel=0,outline=0;
        for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
          if(data[(y*c.width+x)*4+3]<128)continue;
          opaque++;outline=(Math.imul(outline,31)+y*c.width+x)|0;
          const sx=r.x+(x+.5)*r.width/c.width,sy=r.y+(y+.5)*r.height/c.height;
          if(sx>=0&&sx<innerWidth&&sy>=0&&sy<innerHeight){
            visible++;if(covered(sx,sy,labels))underLabel++;
            if(!covered(sx,sy,controls))uncovered++;
          }
        }
        return {opaque,visible,uncovered,underLabel,outline};
      })()`);
      await snap("first-person-"+name);
      assert(ink.visible>100&&ink.visible>ink.opaque*.6,"The "+name+" has visible artwork inside the viewport: "+JSON.stringify(ink));
      assert(ink.underLabel<ink.visible*.01&&ink.uncovered>ink.visible*.60,
        "The ammo badge and control hints leave the "+name+" and its grip visible: "+JSON.stringify(ink));
      silhouettes.add(ink.outline);
    }
    assert.equal(silhouettes.size,4,"The four first-person slots have different painted shapes");
    await tap("Digit0");await waitFor(hidden+"&&document.querySelector('#streetWeapon').hidden");
    await snap("first-person-holstered");
    await tap("Digit1");await waitFor(equipped(1));await tap("KeyZ");await waitFor(hidden);
    await tap("Digit0");await waitFor("document.querySelector('#streetWeapon').hidden");
    assert.equal(await js("audioStarts+cursorRequests"),0);
    console.log("PASS equipped all four distinct first-person models using Z, the weapon wheel and slot keys, then holstered and returned to third person.");
  }
  await js("fightQA.at(fightQA.h,153.8,-30.6)");
  await tap("KeyF");await waitFor("document.querySelector('#chapterTitle').textContent==='Last Collection'");
  await snap("collection-romy");await waitFor("!document.querySelector('#chapterInsert').hidden");
  assert(await js("document.querySelector('#chapterLine').textContent.includes('stamp')"));
  await snap("collection-envelope");await tap("Enter");
  await js("fightQA.at(fightQA.h,151,-27);fightQA.rig.reset(fightQA.h)");
  await tap("KeyE");await waitFor("fightQA.car?.kind==='coupe'",20000);
  await js("BayDriving.settle(fightQA.car);fightQA.at(fightQA.car,151,-13);fightQA.car.yaw=0");
  await waitFor("fightQA.ride?.stage==='enter'&&fightQA.car.passengerDoor>.2",30000);await snap("collection-boarding");
  await waitFor("document.querySelector('#chapterLine').textContent.includes('cake')",25000);assert(await js("q.boardDoor&&q.ride.seat===1"));await snap("collection-passenger");await tap("Enter");
  const port=mode==="street",route=port?"port":"luna",name=port?"Vic at the scales":"Marisol Vale";
  await tap(port?"Digit2":"Digit1");await waitFor("document.querySelector('#objectiveText').textContent.includes("+JSON.stringify(port?"Port Sol":"Cine Luna")+")");
  await js("q.at(q.car,-143,96);q.car.yaw=0;BayDriving.settle(q.car)");
  await key("keyDown","KeyW");
  try{await waitFor("q.ride.photoOffered&&document.querySelector('#context').textContent.includes('photograph')",24000);
    await tap("KeyN");await waitFor("JSON.parse(localStorage.getItem('sundownBay.v1')).collection.print===1");
  }finally{await key("keyUp","KeyW");}
  await js("q.at(q.car,-143,82);q.car.yaw=0;BayDriving.settle(q.car)");
  await key("keyDown","KeyW");
  try{await waitFor("q.ride.call?.phase==='ring'&&!document.querySelector('#julesPhone').hidden",20000);}
  finally{await key("keyUp","KeyW");}
  await tap("KeyG");await waitFor("q.ride.call?.phase==='ask'&&document.querySelector('#julesCaller').textContent.includes('speaker')");
  assert(await js("document.querySelector('#julesPhone').getBoundingClientRect().right<document.querySelector('#speech').getBoundingClientRect().left"),"Both routes remain readable under the driving subtitle");
  await snap("romy-calling");
  await tap("Digit1");assert.equal(await js("q.ride.call.said"),"luna");
  if(port)await tap("Digit2");
  await js(`q.at(q.car,72,84);q.car.yaw=0;BayDriving.settle(q.car);
    q.blocker=q.cars.find(v=>v!==q.car&&!v.path&&!v.serviceCar&&!v.meetCar&&!v.guestId&&['coupe','hatch','sedan'].includes(v.kind));
    if(!q.blocker)throw Error('No parked car for payroll collision');
    q.back={x:q.blocker.x,z:q.blocker.z,y:q.blocker.y,yaw:q.blocker.yaw};q.at(q.blocker,72,110);q.blocker.yaw=0;BayDriving.settle(q.blocker);true`);
  await key("keyDown","KeyW");
  try{await waitFor("q.ride.envelopes&&!document.querySelector('#wageEnvelopes').hidden",22000);}
  finally{await key("keyUp","KeyW");}
  await js("Object.assign(q.blocker,q.back);BayDriving.settle(q.blocker);q.at(q.car,-143,126);BayDriving.settle(q.car);true");
  await key("keyDown","KeyU");
  try{await waitFor("q.ride.envelopes.count===1");}
  finally{await key("keyUp","KeyU");}
  await snap("payroll-footwell");
  if(port){await key("keyDown","KeyU");try{await waitFor("q.ride.envelopes.count===2");}finally{await key("keyUp","KeyU");}}
  const gathered=await js("q.ride.envelopes.count");assert.equal(gathered,port?2:1);
  await js("q.at(q.car,-143,126);BayDriving.settle(q.car)");
  await waitFor("document.querySelector('#stars').getAttribute('aria-label')==='No heat'",75000);
  await js("q.at(q.car,"+(port?"-138,-73":"6,66")+");q.car.yaw=0;BayDriving.settle(q.car)");
  await waitFor("q.ride.stage==='exit'||q.ride.stage==='deliver'",30000);
  await waitFor("q.ride.stage==='receipt'",30000);assert(await js("q.exitDoor&&q.ride.receiver.name==="+JSON.stringify(name)));
  assert.equal(await js("document.querySelector('#chapterLine').textContent"),await js("BayPayroll.deliveryLine("+JSON.stringify(route)+","+gathered+")"));
  await snap("collection-handoff");
  await waitFor("document.querySelector('#chapterInsert').getAttribute('aria-label')?.startsWith('Jules’s phone')");
  assert.equal(await js("document.querySelector('#chapterLine').textContent"),await js("BayPayroll.lastWords({said:'luna',to:"+JSON.stringify(route)+"})"));
  await snap("romy-handset");await tap("Enter");
  assert.equal(await js("JSON.parse(localStorage.getItem('sundownBay.v1')).collection.last"),route);
  assert.equal(await js("JSON.parse(localStorage.getItem('sundownBay.v1')).collection.call.said"),"luna");
  console.log("PASS Romy called the moving payroll car, Jules answered, and her reply remembered the promised and delivered destinations",mode);
  console.log("PASS Jules walked in, opened both doors, carried the tin to "+name+" and completed "+route,mode);
  await js("q.at(q.car,-109,-17);q.car.yaw=0;BayDriving.settle(q.car);true");
  await waitFor("document.querySelector('#context').textContent.includes('Upgrades & paint')");await tap("KeyF");
  await waitFor("document.querySelector('#panelBody').textContent.includes('County-band scanner')");
  const balance=await js("JSON.parse(localStorage.getItem('sundownBay.v1')).wallet");
  await js(button("County-band scanner"));await waitFor("q.car.upgrades.scanner");
  assert.equal(await js("JSON.parse(localStorage.getItem('sundownBay.v1')).wallet"),balance-90);
  await tap("Escape");await tap("Backslash");
  await waitFor("!document.querySelector('#countyReceiver').hidden&&/Rescue 4|Cleo Moss/.test(document.querySelector('#countySource').textContent)");
  await snap("county-four");
  await tap("KeyF");await waitFor("document.querySelector('#panelBody').textContent.includes('Say Again, Four')");
  await js(button("Say Again, Four"));await waitFor("document.querySelector('#chapterTitle').textContent==='Say Again, Four'");
  await snap("county-loan");await tap("Enter");
  const book="JSON.parse(localStorage.getItem('sundownBay.v1')).countyRelay";
  async function sendTone(site,condition){
    await js("q.stop=BayCountyRelay.sites["+JSON.stringify(site)+"];q.at(q.car,q.stop.x,q.stop.z);BayDriving.settle(q.car);true");
    await waitFor("document.querySelector('#objectiveText').textContent.includes('Hold backslash')");
    await key("keyDown","Backslash");try{await waitFor(condition,18000);}finally{await key("keyUp","Backslash");}
  }
  await sendTone("luna",book+".next==='motel'");
  const rooftop=port?"market":"motel";await tap(port?"Digit2":"Digit1");
  await sendTone(rooftop,book+".cover==="+JSON.stringify(rooftop));
  assert.equal(await js("JSON.parse(localStorage.getItem('sundownBay.v1')).wallet"),balance-90+65);
  await waitFor("document.querySelector('#chapterLine').textContent.includes('signature')");
  await snap("county-signed");await tap("Enter");await tap("Backslash");
  await waitFor("document.querySelector('#countyWords').textContent.includes('relay ·')");
  assert.equal(await js("performance.getEntriesByType('resource').filter(r=>r.name.includes('county-audio.js')).length"),0);
  console.log("PASS Cleo's in-world work order, two curb signal checks, signed "+rooftop+" relay and live range, no muted voice download",mode);
  // Reload the parked car and step out before visiting the signed receipt on foot.
  await send("Page.reload");await waitFor("!window.fightQA&&document.readyState==='complete'&&typeof BayStreetAction==='object'");
  await js("document.querySelector('#play').click()");
  await js(`window.impactQA={};const q=impactQA;
    const scan=BayPursuit.prototype.observe;BayPursuit.prototype.observe=function(units){q.units=units;return scan.apply(this,arguments);};
    const rescue=BayRescue.Service.prototype.step;BayRescue.Service.prototype.step=function(dt,e){q.h=e.hero;q.floor=e.ground;return rescue.apply(this,arguments);};
    const cam=BayCamera.prototype.update;BayCamera.prototype.update=function(){q.rig=this;return cam.apply(this,arguments);};
    const walk=BayLocals.animatePeople;BayLocals.animatePeople=function(people,dt,driver,cars){q.people=people;q.car=driver;q.cars=cars;return walk.apply(this,arguments);};
    const map=BayStreetAction.map;BayStreetAction.map=function(c,a){if(a.marks.length)q.marksDrawn=true;return map.apply(this,arguments);};
    const world=BayStreetAction.world;BayStreetAction.world=function(a,items,...rest){const r=world.apply(this,arguments);if(items.some(o=>o[0]==='street-stain'))q.marksDrawn=true;return r;};
    q.at=(p,x,z)=>Object.assign(p,{x,z,y:q.floor(x,z)});`);
  await waitFor("impactQA.h&&impactQA.rig&&impactQA.cars?.length");
  if(await js("document.querySelector('#mode').textContent!=='On foot'")){
    await tap("KeyE");await waitFor("document.querySelector('#mode').textContent==='On foot'&&!q.car");
  }
  const clerk=await js("BayPayroll.stops["+JSON.stringify(route)+"]");
  await js("q.at(q.h,"+clerk.x+","+clerk.z+");q.rig.reset(q.h)");await tap("KeyF");
  await waitFor("document.querySelector('#panel').dataset.screen==='payroll-receipt'&&!document.querySelector('#panel').hidden");
  assert(await js("document.querySelector('#panelBody').textContent.includes('"+gathered+" of 3 back in the tin')"));
  console.log("PASS recovered "+gathered+" envelopes after a driving impact and kept the handoff on the signed counter copy",mode);
  await snap("collection-copy");
  await js(button("Under the Seat"));
  await waitFor("document.querySelector('#panel').hidden");
  await js(`q.slip=()=>JSON.parse(localStorage.getItem("sundownBay.v1")).collection.slips[0];
    q.rideCar=q.cars.find(v=>v.garageKey===q.slip().key);
    const curb=BayCarAccess.outside(bayCarLayout(q.rideCar.kind),1),side=BayDriving.world(q.rideCar,curb.x,curb.z);
    q.at(q.h,side.x,side.z);q.rig.reset(q.h);true`);
  await waitFor("document.querySelector('#context').textContent.includes('passenger footwell')");
  await tap("KeyN");
  for(let i=gathered;i<3;i++){
    await waitFor("document.querySelector('.seat-dial')&&q.rideCar.passengerDoor>.9");
    await js("q.dial=document.querySelector('.seat-dial');q.dial.value="+[103,277,404][i]+";q.dial.dispatchEvent(new Event('input'));true");
    await waitFor("document.querySelector('#panelBody .statline')?.textContent.includes("+JSON.stringify(["Tino Ramos","Neve Armas","Marisol Vale"][i])+")");
    if(i===gathered)await snap("under-seat");
    await key("keyDown","Space");try{await waitFor("q.slip().found&"+(1<<i));}finally{await key("keyUp","Space");}
    if(i===1){await tap("Escape");assert.equal(await js("q.rideCar.passengerDoor"),0);await tap("KeyN");}
  }
  await waitFor("document.querySelector('#panel').hidden&&q.rideCar.passengerDoor===0");
  const beforeDesk=await js("JSON.parse(localStorage.getItem('sundownBay.v1')).wallet");
  await js("Object.assign(q.h,BayMeterRunning.desk);q.rig.reset(q.h);true");
  await waitFor("document.querySelector('#context').textContent.includes('sealed pay')");
  await tap("KeyN");await waitFor("q.slip().filed");
  assert.equal(await js("JSON.parse(localStorage.getItem('sundownBay.v1')).wallet"),beforeDesk);
  if(port)assert.equal(await js("JSON.parse(localStorage.getItem('sundownBay.v1')).collection.carbon.mask"),4);
  await js("q.at(q.h,"+clerk.x+","+clerk.z+");q.rig.reset(q.h)");await tap("KeyF");
  await waitFor("document.querySelector('#panelBody').textContent.includes('Received at the Marlin night desk')");
  await snap("under-seat-receipt");
  console.log("PASS Under the Seat",mode,"found the original plate after reload, recovered the missing pay with the torch, and filed Bea's signed receipt");
  await js(button("Keep the Meter Running"));
  await waitFor("BayMeterRunning.read()?.stage==='search'");
  await js(`q.fare=q.cars.find(v=>v.garageKey===BayMeterRunning.read().car);
    const p=BayDriving.world(q.fare,6,9);q.at(q.h,p.x,p.z);q.rig.reset(q.h);true`);
  await waitFor("document.querySelector('#context').textContent.includes('Wave down')");
  await tap("KeyH");await waitFor("document.querySelector('#objectiveText').textContent.includes('Meet Neve')",55000);
  await js("Object.assign(q.h,BayMeterRunning.windowPoint(q.fare));q.rig.reset(q.h);true");
  await waitFor("document.querySelector('#context').textContent.includes('Talk to Neve')");await tap("KeyF");
  await waitFor("document.querySelector('#chapterLine').textContent.includes('Thirty-eight')",30000);
  await snap("neve-window");
  await waitFor("document.querySelector('#panel').dataset.screen==='fare-window'&&!document.querySelector('#panel').hidden",30000);
  await js(button(port?"Take it to the night desk":"Hand it to Neve"));
  if(port){
    await waitFor("BayMeterRunning.read().stage==='return'");
    await js("Object.assign(q.h,BayMeterRunning.desk);q.rig.reset(q.h);true");
    await waitFor("document.querySelector('#context').textContent.includes('with Bea')");await tap("KeyF");
  }
  await waitFor("!document.querySelector('#chapterInsert').hidden&&document.querySelector('#chapterInsert').getAttribute('aria-label')?.includes('Bay Cab trip sheet')",30000);
  await snap("neve-carbon");await tap("Enter");
  await js("Object.assign(q.h,BayMeterRunning.desk);q.rig.reset(q.h);true");await tap("KeyN");
  await waitFor("document.querySelector('#panel').dataset.screen==='fare-copy'&&!document.querySelector('#panel').hidden");
  assert.equal(await js("BayMeterRunning.read().stage"),port?"desk":"neve");
  await tap("Escape");console.log("PASS",mode,"moving payroll cab, curb stop, Neve's window scene and signed night desk copy",port?"desk":"window");
  console.log("PASS visited "+name+" and read the signed receipt after reloading",mode);
  await js("q.bea=q.people.find(p=>p.coffeeRegular);q.at(q.h,q.bea.x+.55,q.bea.z);q.rig.reset(q.h)");
  await waitFor("document.querySelector('#context').textContent.includes('Show Bea')");await tap("KeyF");
  await waitFor("document.querySelector('#panel').dataset.screen==='shift-print'");await snap("night-shift-front");
  await js(button("Turn the photograph"));await waitFor("document.querySelector('#panelBody canvas').getAttribute('aria-label').includes('dedication')");
  await js(button("Ask Bea"));await waitFor("JSON.parse(localStorage.getItem('sundownBay.v1')).collection.print===2&&document.querySelector('#panelBody canvas').getAttribute('aria-label').includes('Tino')");
  await snap("night-shift-caption");await tap("Escape");
  console.log("PASS took the night shift photograph from Jules while driving, brought it to Bea after reload and kept her signed caption",mode);
  await js(`q.at(q.h,72,40);q.h.yaw=0;q.rig.reset(q.h);q.p=q.people.find(p=>!p.name&&!p.palmManaged);q.at(q.p,72,46);q.p.wait=55;
    const shot=BayStreetAction.Action.prototype.fire;
    BayStreetAction.Action.prototype.fire=function(hero,...args){if(hero===q.h)q.playerAction=this;return shot.call(this,hero,...args);};`);
  await tap("Digit1");await waitFor("!document.querySelector('#streetWeapon').hidden");
  await tap("Space");await waitFor("!!impactQA.p.down&&impactQA.marksDrawn");
  assert(await js("document.querySelector('#streetWeapon').textContent.includes('7 / 8')"));
  await snap("street-impact");await tap("Digit2");
  await waitFor("q.playerAction?.slot===2&&q.playerAction.cool===0&&!q.playerAction.loading");
  await tap("Space");
  await waitFor("document.querySelector('#streetWeapon').textContent.includes('2 / 3')");await tap("Digit0");
  await js("q.parked=q.cars.find(c=>c.kind==='coupe'&&c.upgrades?.scanner);q.door=BayDriving.world(q.parked,-bayCarLayout(q.parked.kind).track-1,0);q.at(q.h,q.door.x,q.door.z);q.rig.reset(q.h);true");
  await tap("KeyE");await waitFor("impactQA.car===impactQA.parked",22000);
  assert(await js("q.car.upgrades.scanner"));await tap("Backslash");
  await waitFor("!document.querySelector('#countyReceiver').hidden&&!/Rescue 4|Cleo Moss/.test(document.querySelector('#countySource').textContent)");
  await snap("county-patrol");console.log("PASS spent job money on the coupe receiver, heard Rescue 4, reloaded and received the live pursuit",mode);
  await js(`const nearby=q.cars.concat(q.units||[]).filter(v=>v!==q.car&&Number.isFinite(v.x)&&Number.isFinite(v.z));
    let crossing,clearance=-1;
    for(const x of [72,-72,0,144])for(let z=-148;z<=148;z+=8){
      const gap=Math.min(...nearby.map(v=>Math.hypot(v.x-x,v.z-z)));
      if(gap>clearance){crossing=[x,z];clearance=gap;}
    }
    if(clearance<8)throw Error("No clear lane for the broadside drive; greatest clearance "+clearance);
    BayDriving.settle(q.car);q.at(q.car,...crossing);q.car.yaw=0;q.person=q.people.find(p=>p!==q.p&&!p.name&&!p.palmManaged&&!p.down);
    q.poses=new Set();const poseBody=BayStreetAction.poseBody;
    BayStreetAction.poseBody=function(rig,kind,side,brace,joints){
      if(joints&&joints===q.person.down?.fall?.joints)q.poses.add(Math.round(joints[0]*1000));
      return poseBody.apply(this,arguments);
    };
    const drive=BayDriving.step;BayDriving.step=function(v,dt,gas){
      if(v===q.car&&gas){Object.assign(v,{speed:14,vx:13,vz:4});q.sliding=true;BayDriving.step=drive;}
      return drive.apply(this,arguments);
    };
    const impact=BayStreetAction.Action.prototype.bumper;BayStreetAction.Action.prototype.bumper=function(v,people,ground){
      if(!q.placed&&q.sliding&&v===q.car&&v.speed>6){
        q.placed=true;
        if(!q.slide){
          q.person=people.find(p=>q.people.includes(p)&&p!==q.p&&!p.down&&!p.name&&!p.onTour&&!p.palmManaged&&!p.palmPassenger);
          q.at(q.person,v.x+.8,v.z+.1);
          q.slide={heading:v.yaw,travel:Math.atan2(v.vx,v.vz),
            contact:Math.atan2(v.vx+v.yawRate*(q.person.z-v.z),v.vz-v.yawRate*(q.person.x-v.x))};
        }
        else q.at(q.person,v.x,v.z+1.8);
      }
      const hits=impact.apply(this,arguments);
      if(v===q.car&&q.slide&&q.slide.launch===undefined&&hits&&this.lastFalls.includes(q.person))q.slide.launch=q.person.down.fall.yaw;
      return hits;
    };`);
  await key("keyDown","Space");await key("keyDown","KeyW");
  try{await waitFor("Number.isFinite(impactQA.slide?.launch)",15000);}finally{await key("keyUp","KeyW");await key("keyUp","Space");}
  const slide=await js("q.slide");assert(Math.cos(slide.travel-slide.heading)<.65&&Math.cos(slide.launch-slide.contact)>.999,JSON.stringify(slide));
  console.log("PASS broadside fall followed the sliding coupe",mode,slide);
  if(mode==="street")await waitFor("q.poses.size>=6");
  await snap("bumper-impact");assert.deepEqual(errors,[]);assert.equal(await js("audioStarts+cursorRequests"),0);
  console.log("PASS sidearm and scattergun by keyboard and free mouse, pedestrian falls, visible blood and a moving-car impact; muted and cursor-free",mode);
  const bookingHeat="Number.parseInt(document.querySelector('#stars').getAttribute('aria-label'))>=3";
  for(let i=0;i<3&&!await js(bookingHeat);i++){
    await js(`BayDriving.settle(q.car);q.at(q.car,72,38);q.car.yaw=0;
      q.person=q.people.find(p=>!p.name&&!p.down&&!p.palmManaged&&!p.onTour);q.placed=false;true`);
    await key("keyDown","KeyW");try{await waitFor("q.person.down&&q.placed",15000);}finally{await key("keyUp","KeyW");}
    await waitFor("document.querySelector('#stars').getAttribute('aria-label')!=='No heat'");
  }
  await waitFor(bookingHeat);
  const originalPlate=await js("BayStreetCars.plateFor(q.car)");
  // The existing wanted driver stays in the coupe. Start the road stop close to its responding units.
  await js(`q.at(q.car,148.8,32);q.car.yaw=0;BayDriving.settle(q.car);
    const slip=BayCabArt.meterSlip;BayCabArt.meterSlip=function(canvas){
      const result=slip.apply(this,arguments);q.voucherImage=canvas.toDataURL();
      requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>{q.checkedSlip=canvas.toDataURL()===q.voucherImage?"match":"changed";})));return result;
    };
    const move=BayPursuit.prototype.move,placed=new WeakSet();BayPursuit.prototype.move=function(v){
      if(!placed.has(v)){placed.add(v);Object.assign(v,{x:148.8,z:26.2,yaw:0,speed:0});}
      return move.apply(this,arguments);};true`);
  await waitFor("document.querySelector('#chapterTitle').textContent==='Last Fare on the Meter'",42000);
  await snap("meter-plate");await waitFor("!document.querySelector('#chapterInsert').hidden");
  assert(await js("document.querySelector('#chapterInsert').getAttribute('aria-label').includes('Ocean Drive')"));
  await waitFor("q.checkedSlip");assert.equal(await js("q.checkedSlip"),"match","Mina’s actual printed voucher stays visible");
  await snap("meter-slip");await tap("Enter");
  await send("Page.reload");await waitFor("!window.impactQA&&document.readyState==='complete'&&typeof BayCab==='object'");
  await js(`window.meterQA={};const m=meterQA;
    const lostKey=JSON.parse(localStorage.getItem('sundownBay.v1')).meterCopy.key;
    const paint=window.drawBayMap;window.drawBayMap=function(ctx,o){if(o.mode==="radar")m.map=o;return paint(ctx,o);};
    const svc=BayCab.Service.prototype.step;BayCab.Service.prototype.step=function(dt,e){m.service=this;m.h=e.hero;m.floor=e.ground;m.door=e.door;return svc.apply(this,arguments);};
    const crowd=BayLocals.animatePeople;BayLocals.animatePeople=function(list,dt,driver,fleet,signals,time){
      m.streetTime=time;
      m.people=list;m.car=driver;m.fleet=fleet;m.lost=fleet.find(v=>v.garageKey===lostKey);return crowd.apply(this,arguments);};
    document.querySelector('#play').click();true`);
  const progress="JSON.parse(localStorage.getItem('sundownBay.v1'))";
  await waitFor("document.querySelector('#mode').textContent==='County lockup'");
  assert.equal(await js(progress+".civic.bookings"),1);
  await require("./booking-lobby.cjs").release({js,waitFor,tap},snap);
  await waitFor("m.h&&m.lost");assert(await js("Math.hypot(m.lost.x-148.8,m.lost.z-32)<2"));
  assert(await js("Math.hypot(m.h.x-BayLockup.door.x,m.h.z-BayLockup.door.z)<1"));
  assert.equal(await js(progress+".meterCopy.spent"),false);
  await js("Object.assign(m.h,BayCab.stops.marlin.stand);true");await tap("KeyF");
  await waitFor("document.querySelector('#panelBody').textContent.includes('Use free ride')");
  await js(button("Use free ride"));await waitFor("m.service.booking?.stage==='ready'",70000);await tap("KeyE");
  await waitFor("m.service.booking?.stage==='ride'&&document.querySelector('#roadTurn').textContent.includes('Mina’s voucher')",18000);await snap("meter-ride");
  await waitFor("JSON.parse(localStorage.getItem('sundownBay.v1')).meterCopy.spent",90000);
  assert(await js("Math.hypot(m.h.x-m.lost.x,m.h.z-m.lost.z)<20"));
  await waitFor("m.map&&!m.service.booking");
  await js(`const pathToDoor=(${sidewalk}),approach=(${approachMeterCar});
    m.walkToCar=()=>approach(m,pathToDoor,document.querySelector('#context').textContent);true`);
  const walking=new Set(),end=Date.now()+22000;
  try{
    let ready=false;
    while(!ready&&Date.now()<end){
      const step=await js("m.walkToCar()");ready=step.ready;
      for(const k of walking)if(!step.keys.includes(k)){await key("keyUp",k);walking.delete(k);}
      for(const k of step.keys)if(!walking.has(k)){await key("keyDown",k);walking.add(k);}
      if(!ready)await new Promise(resolve=>setTimeout(resolve,75));
    }
    assert(ready,"Could not reach a clear door from Mina’s drop-off");
    await tap("KeyE");
    await waitFor("m.car===m.lost&&JSON.parse(localStorage.getItem('sundownBay.v1')).meterCopy.found",20000);
    assert.equal(await js("BayStreetCars.plateFor(m.car)"),originalPlate);
  }catch(error){
    console.error("Meter pickup",await js(`({player:[m.h.x,m.h.z],expected:[m.lost.x,m.lost.z],
      prompt:document.querySelector('#context').textContent,toast:document.querySelector('#toast').textContent,
      entered:m.car?.garageKey,door:!!m.door(m.lost,false,m.h),cab:m.service.booking?.stage})`));
    await snap("meter-curb-failure");throw error;
  }finally{for(const k of walking)await key("keyUp",k);}
  assert.equal(await js("audioStarts+cursorRequests"),0);assert.deepEqual(errors,[]);
  console.log("PASS Last Fare on the Meter: arrested in the coupe, reloaded into county booking, signed out, rode Cab 17 on Mina’s voucher and took back the same plate",mode);
  await tap("KeyH");
  await waitFor("document.querySelector('#speech').textContent.includes('There goes my free ride')",10000);
  assert(await js("Math.abs(m.service.vehicle.hornAt-m.lost.hornAt-.56)<.25"));
  await snap("meter-hello");assert.equal(await js("audioStarts+cursorRequests"),0);
  console.log("PASS Mina recognized the recovered plate on the street and answered the driver's horn",mode);
  await js(`m.ren=m.people.find(p=>p.name==='Ren');Object.assign(m.car,{x:148.65,z:32,yaw:0});BayDriving.settle(m.car);
    Object.assign(m.ren,{x:153.5,z:33,yaw:Math.PI,wait:90});true`);
  await tap("KeyN");await waitFor("localStorage.getItem('sundownBay.neighbors.guest.ren.met')==='1'");
  // An approaching fast car invites bystanders to film for Bay Wire. Sound the
  // horn just after passing Ren, in a lane with room to drive past him.
  await js(`m.car.z=64;m.clearPass=()=>{
    for(const [x,direction] of [[146.6,1],[141.5,-1]]){
      const z=m.ren.z+.7*direction;
      const traffic=m.fleet.some(v=>v!==m.car&&Math.abs(v.x-x)<2.4&&direction*(v.z-z)>-8&&direction*(v.z-z)<17);
      if(!traffic)return {x,z,yaw:direction>0?0:Math.PI,speed:13,vz:13*direction,vx:0};
    }
  };true`);
  await waitFor("m.clearPass()&&!m.ren.neighborPose&&!m.ren.neighborTalking&&!m.ren.curbAim&&!m.ren.flee&&!m.ren.down&&m.streetTime>=(m.ren.nextHornLook||0)");
  // Stage the car when the real CDP input reaches the page. Runner input
  // latency used to let moving traffic enter the chosen lane before the horn.
  await js(`window.addEventListener('keydown',function pass(event){
    if(event.code!=='KeyH')return;
    window.removeEventListener('keydown',pass,true);m.beforeRenHorn=m.car.hornAt;m.renPass=m.clearPass();
    if(m.renPass)Object.assign(m.car,m.renPass);
  },true);true`);
  await tap("KeyH");
  try{await waitFor("m.renPass&&m.car.hornAt!==m.beforeRenHorn&&m.ren.hornPose?.kind==='wave'&&m.ren.hornPose.age>.22",10000);}
  catch(error){throw Error(error.message+" · Ren pass "+JSON.stringify(await js(`({
    horn:m.car.hornAt,previous:m.beforeRenHorn,range:Math.hypot(m.car.x-m.ren.x,m.car.z-m.ren.z),
    lane:m.renPass?.x,speed:m.car.speed,filming:!!m.ren.curbAim,startled:!!m.ren.startle,fled:!!m.ren.flee,gesture:m.ren.neighborPose?.kind,
    nextHorn:m.ren.nextHornLook,streetTime:m.streetTime})`)));}
  await snap("horn-wave");
  assert.equal(await js("audioStarts+cursorRequests"),0);assert.deepEqual(errors,[]);
  console.log("PASS met Ren through the car window, drove on and received a recognition wave on the return pass",mode);
  const bouquet=mode==="street"?"marlin":"wheel",markOther=bouquet==="marlin"?"Digit2":"Digit1";
  await waitFor("m.service.florist?.phase==='wait'",95000);
  await js(`m.bea=m.service.florist;m.park=s=>{BayDriving.settle(m.car);Object.assign(m.car,{x:s.x,z:s.z,yaw:s.yaw});};
    m.park(m.bea.from);true`);
  try{
    // Jumping between curbs can reach Bea while the horn from Ren's wave is still sounding.
    await waitFor("m.streetTime-m.car.hornAt>=.67&&BayCab.stopped(m.car)&&m.service.nearbyFare(m.car)===m.bea&&m.door(m.car,false,m.bea,1)&&document.querySelector('#context').textContent.includes('anniversary flowers')");
    await tap("KeyH");
    await waitFor("m.bea.phase==='ride'&&document.querySelector('#objectiveTag').textContent.includes('Extra Chair')",25000);
  }catch(error){
    console.log("Bea pickup",await js(`({phase:m.bea.phase,curb:m.bea.from.id,down:!!m.bea.down,
      secondsSinceHorn:m.streetTime-m.car.hornAt,speed:m.car.speed,distance:Math.hypot(m.bea.x-m.car.x,m.bea.z-m.car.z),
      passengerDoorClear:!!m.door(m.car,false,m.bea,1),nearbyFare:m.service.nearbyFare(m.car)?.name,
      prompt:document.querySelector('#context').textContent,objective:document.querySelector('#objectiveTag').textContent})`));
    throw error;
  }
  await tap(markOther);await waitFor("m.bea.to.id==="+JSON.stringify(bouquet==="marlin"?"wheel":"marlin"));
  await js("m.park(BayCab.stops["+JSON.stringify(bouquet)+"]);true");
  await waitFor("document.querySelector('#chapterTitle').textContent==='The Extra Chair'&&!document.querySelector('#chapterFilm').hidden",30000);
  await snap("flower-seat");await waitFor("!document.querySelector('#chapterInsert').hidden");
  assert(await js("document.querySelector('#chapterInsert').getAttribute('aria-label').includes('anniversary flowers')"));
  await snap("flower-tag");await tap("Enter");
  await send("Page.reload");await waitFor("!window.meterQA&&document.readyState==='complete'&&typeof BayCab==='object'");
  await js(`window.giftQA={};const ga=giftQA;
    const step=BayCab.Service.prototype.step;BayCab.Service.prototype.step=function(dt,env){ga.h=env.hero;ga.cab=this;return step.apply(this,arguments);};
    const bandStep=BaySessions.Band.prototype.step;BaySessions.Band.prototype.step=function(){ga.band=this;return bandStep.apply(this,arguments);};
    const world=BayView.prototype.draw;BayView.prototype.draw=function(id){if(id==='anniversary-chair')ga.chair=true;return world.apply(this,arguments);};
    document.querySelector('#play').click();true`);
  await waitFor("ga.h&&ga.cab");assert.equal(await js("ga.cab.memory.bunch"),bouquet);
  if(await js("document.querySelector('#mode').textContent!=='On foot'")){
    await tap("KeyE");await waitFor("document.querySelector('#mode').textContent==='On foot'");
  }
  await js("const chair=BayCab.chairs[ga.cab.memory.bunch];Object.assign(ga.h,{x:chair.x,z:chair.z-.82,yaw:0});true");
  try{await waitFor("document.querySelector('#context').textContent.includes('flower card')");}
  catch(e){
    console.log("Flower visit",await js("({x:ga.h.x,z:ga.h.z,seat:ga.cab.memory.bunch,prompt:document.querySelector('#context').textContent,mode:document.querySelector('#mode').textContent,errors:"+JSON.stringify(errors)+"})"));
    await snap("flower-prompt");throw e;
  }
  await tap("KeyF");
  await waitFor("document.querySelector('#chapterTitle').textContent==='The other side'");
  await waitFor("!document.querySelector('#chapterInsert').hidden");
  assert(await js("document.querySelector('#chapterInsert').getAttribute('aria-label').includes("+JSON.stringify(bouquet==="marlin"?"pillow":"Otis")+")"));
  await snap("flower-reply");assert.equal(await js("audioStarts+cursorRequests"),0);assert.deepEqual(errors,[]);
  await tap("Enter");await waitFor("JSON.parse(localStorage.getItem('sundownBay.v1')).cab.waltz&&ga.band");
  await js("Object.assign(ga.h,ga.band.site.board);true");await tap("KeyF");
  await waitFor("document.querySelector('#panelBody').textContent.includes('The Wheel Keeps Time')");
  await js(button("The Wheel Keeps Time"));await waitFor("ga.band.take?.phase==='count'",30000);
  assert.equal(await js("ga.band.take.song.beats"),24);
  await js(`ga.nextBeat=0;function playWaltz(){const t=ga.band.take;if(!t||t.phase==='result')return;
    if(t.phase==='play')while(ga.nextBeat<t.notes.length&&t.notes[ga.nextBeat].at<=t.beat){
      const code=['KeyA','KeyS','KeyD'][t.notes[ga.nextBeat++].pad];
      for(const evt of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(evt,{code,bubbles:true,cancelable:true}));
    }requestAnimationFrame(playWaltz);
  }requestAnimationFrame(playWaltz);true`);
  await waitFor("ga.band.take?.beat>3");await snap("waltz-stage");
  await waitFor("ga.band.take?.phase==='result'",85000);await snap("waltz-cassette");
  const recording=await js("JSON.parse(localStorage.getItem('sundownBay.v1')).band.best['wheel-waltz']");
  assert(recording.score>=85&&recording.notes.length===await js("ga.band.take.song.pattern.length"));
  assert.equal(await js("audioStarts+cursorRequests"),0);assert.deepEqual(errors,[]);
  console.log("PASS played Bea’s eight-bar waltz on the Sound Shell kit and saved the cassette",mode,recording.score,recording.notes.length);
  console.log("PASS Mina handed over Bea's fare, the passenger took the unmarked "+bouquet+" curb and her handwritten answer survived reload",mode);
};
