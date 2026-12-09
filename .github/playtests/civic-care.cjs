const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");

function roomPath(rows,from,to){
  const cell=n=>Math.floor(n/5+.5);
  const queue=[[cell(from.x),cell(from.z),-1]],seen=new Set([queue[0].slice(0,2).join(",")]);
  for(let i=0;i<queue.length;i++){
    const [x,z]=queue[i];
    if(x===cell(to.x)&&z===cell(to.z)){
      const points=[];
      for(let j=i;j>=0;j=queue[j][2])points.push({x:queue[j][0]*5,z:queue[j][1]*5});
      points.reverse();points.push({x:to.x,z:to.z});return points;
    }
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const nx=x+dx,nz=z+dz,id=nx+","+nz;
      if(rows[nz]?.[nx]!=="."||seen.has(id))continue;
      queue.push([nx,nz,i]);seen.add(id);
    }
  }
  throw Error("No walkable route to "+JSON.stringify(to));
}

module.exports=async function care({js,send,tap,key,waitFor,mode,annex,housing,stereo,shop,freightCounter,deadAir}){
  const data='JSON.parse(localStorage.getItem("sundownBay.v1")||"{}")',civic=data+".civic";
  const setup=await send("Page.addScriptToEvaluateOnNewDocument",{source:`window.careMediaStarts=0;
    HTMLMediaElement.prototype.play=function(){careMediaStarts++;throw Error("Unexpected media playback");};`});
  const quiet=async()=>assert.equal(await js("audioStarts+cursorRequests+(window.careMediaStarts||0)"),0);
  async function verify(condition,timeout){
    try{await waitFor(condition,timeout);}
    catch(error){
      const status=await js(`(()=>{const r=window.q?.r,c=${civic},a=window.q?.chase;
        return {room:r&&[r.place,r.x,r.z,r.step,r.carry,r.boarded],civic:c,hero:window.q?.h&&[q.h.x,q.h.z],
          clinic:window.q?.desk&&[q.desk.book.phase,q.desk.book.visitor,q.desk.book.seated,q.desk.visitor.x,q.desk.visitor.z],
          intakeSaved:${data}.clinicIntake?.phase,focus:document.activeElement?.textContent?.slice(0,100),deskInput:window.q?.deskInput,
          officer:a?.foot?.phase,approached:window.q?.officerReached,stars:document.querySelector("#stars")?.getAttribute("aria-label"),
          objective:document.querySelector("#objective:not([hidden])")?.innerText,context:document.querySelector("#context:not([hidden])")?.innerText,
          dialog:document.querySelector("#panel:not([hidden])")?.innerText.slice(0,580)};})()`);
      throw Error(error.message+"\n"+JSON.stringify(status));
    }
  }
  async function boot(seed="",observe=""){
    await quiet();
    const patch=seed&&await send("Page.addScriptToEvaluateOnNewDocument",{source:seed});
    await js("window.leavingCarePage=true");await send("Page.reload");
    await waitFor("!window.leavingCarePage&&document.readyState==='complete'&&!!window.BayCivicLife");
    if(patch)await send("Page.removeScriptToEvaluateOnNewDocument",{identifier:patch.identifier});
    await js(`window.q={blink:0,firstBlink:[],roomDraws:0};
      const service=BayRescue.Service.prototype.step;BayRescue.Service.prototype.step=function(dt,e){q.h=e.hero;q.ground=e.ground;return service.apply(this,arguments);};
      const lanes=BayLaneSpace.prototype.rebuild;BayLaneSpace.prototype.rebuild=function(cars){q.fleet=cars;return lanes.apply(this,arguments);};
      const brief=BayCivicLife.brief;BayCivicLife.brief=function(r){q.r=r;return brief(r);};
      const blink=BayCivicLife.blink;BayCivicLife.blink=function(age){q.blink=blink(age);q.firstBlink.push([age,q.blink]);return q.blink;};
      const painter=${JSON.stringify(mode==="street"?"draw":"map")},paint=BayCivicLife[painter];
      BayCivicLife[painter]=function(){q.roomDraws++;const result=paint.apply(this,arguments);
        q.paintedRoom=arguments[painter==="draw"?2:1];return result;};
      const radar=window.drawBayMap;window.drawBayMap=function(ctx,s){if(s.mode==="radar"){q.radar=s;q.boat=s.marina?.player;}return radar.apply(this,arguments);};
      const sail=BayAnnexLaunch.step;BayAnnexLaunch.step=function(trip,boat){q.trip=trip;return sail.apply(this,arguments);};
      const current=BayHighWater.step;BayHighWater.step=function(board,dt,steer){
        q.board=board;const event=current.apply(this,arguments);if(event==="eddy")q.eddies=(q.eddies||0)+1;return event;};
      const patrol=BayPursuit.prototype.observe;BayPursuit.prototype.observe=function(units){q.chase=this;q.units=units;return patrol.apply(this,arguments);};
      ${observe}
      document.querySelector("#play").click();true`);
    await verify("!document.querySelector('#hud').hidden");
  }
  async function snap(label,frame){
    const data=frame?frame.slice("data:image/jpeg;base64,".length):(await send("Page.captureScreenshot",{format:"jpeg",quality:87})).data;
    const dir=path.join(__dirname,"curb-wire-proof");fs.mkdirSync(dir,{recursive:true});
    fs.writeFileSync(path.join(dir,mode+(housing?"-home-":"-care-")+label+".jpg"),Buffer.from(data,"base64"));
  }
  async function walk(to){
    const room=await js("({x:q.r.x,z:q.r.z,rows:BayCivicLife.plans[q.r.place].plan})");
    const route=roomPath(room.rows,room,to);
    // CDP holds the real movement key; steering aims at each successive tile.
    await key("keyDown","ShiftLeft");
    try{
      for(const p of route){
        const x=JSON.stringify(p.x),z=JSON.stringify(p.z);
        const at="Math.hypot(q.r.x-("+x+"),q.r.z-("+z+"))<.48";
        if(await js(at))continue;
        await js("q.r.yaw=Math.atan2("+x+"-q.r.x,"+z+"-q.r.z)");
        await key("keyDown","KeyW");try{await verify(at,12000);}finally{await key("keyUp","KeyW");}
      }
    }finally{await key("keyUp","ShiftLeft");}
  }
  const walkAt=async expr=>walk(await js("(({x,z})=>({x,z}))("+expr+")"));
  const useAt=async expr=>{await walkAt(expr);await tap("KeyF");};
  async function useCustodyStop(){
    const [x,z,label]=await js("BayCivicLife.plans[q.r.place].stops[q.r.step]");
    await walk({x:x*5,z:z*5});
    await verify("document.querySelector('#context:not([hidden])')?.textContent.includes("+JSON.stringify(label)+")");
    await tap("KeyF");
  }
  async function triage(){
    const hint=text=>"document.querySelector('#context:not([hidden])')?.textContent.includes("+JSON.stringify(text)+")";
    // The ward's public exit is directly across the threshold from Cleo's desk.
    await verify("q.h&&q.rig");
    await verify("Math.hypot(q.h.x-BayPalmClinic.site.door.x,q.h.z-BayPalmClinic.site.door.z)<2");
    async function walkToward(x,z,arrived="Math.hypot(dx,dz)<.23"){
      const steer=`(()=>{const dx=${x}-q.h.x,dz=${z}-q.h.z;
        q.rig.yaw=q.rig.wantedYaw=Math.atan2(dx,dz);return ${arrived};})()`;
      await js(steer);
      await key("keyDown","KeyW");
      try{await verify(steer,10000);}finally{await key("keyUp","KeyW");}
    }
    await walkToward(-94.60,58.00);
    await verify(hint("Talk to Cleo"));await snap("reception");
    assert.equal(await js("/take a car|punch/i.test(document.querySelector('#firstControls:not([hidden])')?.textContent||'')"),false);
    assert.equal(await js("/step out onto Marquee/i.test(document.querySelector('#toast:not([hidden])')?.textContent||'')"),false);
    await tap("KeyF");
    const frontDesk="document.querySelector('#panel[data-screen=clinic-desk]:not([hidden])')";
    const checkIn="[...document.querySelectorAll('#panelBody button')].find(b=>b.textContent.includes('Check in for a follow-up'))";
    await verify(frontDesk+"&&"+checkIn+"?.getClientRects().length");
    assert(await js("/Take the next call|Wait for the next shift|Release your place/.test(document.querySelector('#panelBody').textContent)"));
    await snap("check-in");
    // Use the desk's real focus order and activate its visible sign-in control.
    for(let i=0;i<20&&await js("document.activeElement!=="+checkIn);i++){
      for(const type of ["keyDown","keyUp"])await send("Input.dispatchKeyEvent",{type,key:"Tab",code:"Tab",windowsVirtualKeyCode:9});
    }
    assert(await js("document.activeElement==="+checkIn),"Follow-up registration is keyboard-accessible");
    await js(`q.deskInput=[];for(const event of ["keypress","click"])document.activeElement.addEventListener(event,e=>q.deskInput.push([e.type,e.key,e.isTrusted]),{once:true});true`);
    const enter={key:"Enter",code:"Enter",windowsVirtualKeyCode:13};
    // Chromium dispatches the native button's activating keypress from the Enter text.
    await send("Input.dispatchKeyEvent",{type:"keyDown",...enter,text:"\r",unmodifiedText:"\r"});
    await send("Input.dispatchKeyEvent",{type:"keyUp",...enter});
    await verify("document.querySelector('#panel').hidden");
    const approach=await js("BayPalmClinic.site.waitApproach");
    await walkToward(-96.90,57.77);
    await walkToward(approach.x,approach.z,hint("Sit in the waiting room"));
    await verify(hint("Sit in the waiting room"));await tap("KeyF");
    const waiting="Math.hypot(q.h.x-BayPalmClinic.site.waitSeat.x,q.h.z-BayPalmClinic.site.waitSeat.z)<.15";
    await verify(waiting+"&&"+hint("Stand up"));await snap("waiting-room");
    await tap("Escape");await verify("document.activeElement.matches('.resume-game')");
    await verify("document.querySelector('.pause-place-meta').textContent.includes('Waiting room')");
    await snap("waiting-pause");await tap("Escape");await verify("document.querySelector('#panel').hidden&&"+waiting);
    await verify(waiting+"&&"+hint("Your turn"),45000);await snap("waiting-call");
    assert(await js("q.sawAlmaAtOra"),"Alma left the waiting-room bench and reached Ora before our turn");
    await tap("KeyF");await verify("!("+waiting+")");
    await walkToward(-96.90,57.77);await walkToward(-94.60,58.00);
    await walkToward(-92.23,57.76);await walkToward(-92.23,52.21);
    // Follow the whole stripe. Ora's across-the-room directions also mention her name.
    await walkToward(-97.08,52.05);
    await verify("document.querySelector('#context:not([hidden]) kbd')?.textContent==='F'&&"+hint("Speak to Ora"));
    await tap("KeyF");
    await verify(hint("Walk around the glass"));
    for(const [x,z] of [[-91.67,52.31],[-91.67,48.9],[-93.05,48.15],[-93.05,46.90],[-95.55,46.90]])await walkToward(x,z);
    await walkToward(-95.55,46.05,hint("Sit in the blue triage chair"));
    await verify(hint("Sit in the blue triage chair"));await tap("KeyF");
    const seated="Math.hypot(q.h.x-BayPalmClinic.site.triageChair.x,q.h.z-BayPalmClinic.site.triageChair.z)<.12";
    await verify(seated+"&&"+hint("Hand Ora your discharge copy"),30000);
    assert.equal(await js(civic+".followups.guest.stage"),"issued");
    await snap("followup-chair");await tap("KeyF");
    await verify("q.copyFrames>1&&q.copyTime>.65",10000);await snap("followup-clipboard");
    await verify(seated+"&&"+hint("Check complete · Stand up"),30000);await snap("triage");
    assert.equal(await js(civic+".followups.guest.stage"),"reviewed");
    await tap("Escape");await verify("document.activeElement.matches('.resume-game')");
    assert.equal(await js("document.querySelector('.pause-location h3')?.textContent"),"Palm County Clinic");
    assert((await js("document.querySelector('.pause-place-meta').textContent")).includes("Walk-in triage"));
    assert.equal(await js("!!document.querySelector('#performance-tools, #start-frame-check')||/frame check|percentile|diagnostics/i.test(document.querySelector('#pause-view').innerText)"),false);
    await snap("triage-pause");await tap("Escape");await verify("document.querySelector('#panel').hidden&&"+hint("Check complete · Stand up"));
    await tap("KeyF");await verify("Math.hypot(q.h.x-BayPalmClinic.site.triage.x,q.h.z-BayPalmClinic.site.triage.z)<.2&&!"+hint("Stand up"));
    for(const [x,z] of [[-95.55,46.90],[-93.05,46.90],[-93.05,48.15],[-91.67,48.90],[-91.67,52.31],[-92.23,57.76],[-94.60,58.00]])await walkToward(x,z);
    await verify(hint("Talk to Cleo"));await tap("KeyF");
    const readCopy="[...document.querySelectorAll('#panelBody button')].find(b=>b.textContent.includes('Read your discharge copy'))";
    await verify(readCopy);await js(readCopy+".click()");
    await verify("document.querySelector('#panel:not([hidden]) .discharge-copy')?.innerText.includes('Seen by Ora Bell')");
    await snap("discharge-signed");await tap("Escape");
  }
  async function ward(){
    await boot(`{const s=${data};s.threads={rev:4,owned:["garnet","canary"],wear:{guest:"garnet",frankie:"canary"}};
      localStorage.setItem("sundownBay.v1",JSON.stringify(s));}`);
    await verify("q.h&&q.fleet");
    const moving="q.fleet.find(v=>v.canalTraffic&&!v.freightRun&&v.speed>8.9&&Math.hypot(v.path[v.corner].x-v.x,v.path[v.corner].z-v.z)>14)";
    await verify(moving,45000);
    await js(`{const car=${moving},p=BayDriving.world(car,0,bayCarLayout(car.kind).halfLength+.56);
      Object.assign(q.h,p,{y:q.ground(p.x,p.z),yaw:car.yaw+Math.PI});}`);
    await verify("!document.querySelector('#fatalScreen').hidden&&document.querySelector('#fatalCause').textContent.includes('traffic')");
    const admission=await js(civic+".followups.guest");
    assert.equal(admission.stage,"ward");assert(admission.cause&&admission.place&&admission.id);
    await verify("q.r?.place==='ward'&&q.roomDraws>0&&q.r.age>2",20000);
    assert(await js("q.firstBlink.some(([age,opacity])=>age<.7&&opacity>.3)&&q.firstBlink.some(([age,opacity])=>age>1.85&&opacity<.1)"));
    assert.equal(await js(data+".threads.wear.guest"),"clinicgown");
    assert.equal(await js(civic+".effects.guest"),"garnet");
    await verify("document.querySelector('#arrivalCard').hidden");
    assert.equal(await js("/Back on foot|Parked on/i.test(document.querySelector('#toast:not([hidden])')?.innerText||'')"),false);
    await snap("ward");
    await tap("Escape");
    await send("Emulation.setDeviceMetricsOverride",{width:1024,height:576,deviceScaleFactor:1,mobile:false});
    await verify("document.querySelector('.resume-game')&&document.querySelector('#pause-view').getBoundingClientRect().width>=innerWidth*.96");
    await verify("document.querySelector('#sceneFrame').getBoundingClientRect().width>=innerWidth*.98&&document.activeElement.matches('.resume-game')");
    assert.equal(await js("document.querySelector('#closePanel').getClientRects().length"),0);
    assert.equal(await js("document.querySelector('.pause-location h3')?.textContent"),"Palm County Clinic");
    assert((await js("document.querySelector('.pause-place-meta').textContent")).includes("Recovery ward"));
    assert.equal(await js("!!document.querySelector('#performance-tools, #start-frame-check, .settings-performance-link, .pause-replays')"),false);
    assert.equal(await js("/frame check|percentile|diagnostics/i.test(document.querySelector('#pause-view').innerText)"),false);
    assert(await js("document.querySelector('.pause-tabs').getBoundingClientRect().top>=innerHeight*.72"));
    const bounds=selector=>"document.querySelector("+JSON.stringify(selector)+").getBoundingClientRect().toJSON()";
    const onscreen=r=>r.top>=0&&r.left>=0&&r.bottom<=576&&r.right<=1024&&r.height>0&&r.width>0;
    const settingsTab=await js(bounds("#pause-tab-settings"));
    assert(onscreen(settingsTab)&&onscreen(await js(bounds(".resume-game"))));
    await snap("ward-pause");
    await require("./pause-shell.cjs")({js,tap,send,verify,snap});
    await js("document.querySelector('#pause-tab-settings').click()");
    await verify("document.querySelector('#performance-tools')&&!document.querySelector('#performance-tools').open");
    const after=await js(bounds("#pause-tab-settings"));
    for(const side of ["top","left","width","height"])assert(Math.abs(after[side]-settingsTab[side])<1.5,"Settings tab moved on "+side);
    assert(onscreen(await js(bounds("#performance-tools > summary"))),"The collapsed Performance control is visible at 1024 × 576");
    await js("document.querySelector('#performance-tools > summary').click()");
    await verify("document.querySelector('#performance-tools').open&&document.querySelector('#start-frame-check').disabled");
    await snap("ward-settings");
    await js("document.querySelector('#pause-tab-pause').click();document.querySelector('.resume-game').click()");
    await send("Emulation.clearDeviceMetricsOverride");
    await verify("document.querySelector('#panel').hidden");
    await walk({x:24.2,z:5.8});
    await js("q.r.yaw=Math.atan2(25.95-q.r.x,4.34-q.r.z)");
    const caption="document.querySelector('#speech:not([hidden])')?.innerText";
    await verify(caption+"?.includes('Want me to pull the blind')",100000);
    await verify(caption+"?.includes('My sister waves from the bus stop')",12000);
    await snap("ward-rounds");
    await walk({x:10,z:20});await verify("q.r.doors[0]>.8");
    await js("q.r.yaw=0");await key("keyDown","KeyW");
    try{await verify(civic+".room===null");}finally{await key("keyUp","KeyW");}
    await verify(civic+".room===null&&"+data+".threads.wear.guest==='clinicgown'");
    const admitted=await js(civic+".discharges");
    await boot("",`const update=BayCamera.prototype.update;BayCamera.prototype.update=function(){q.rig=this;BayCamera.prototype.update=update;return update.apply(this,arguments);};
      const method=${JSON.stringify(mode==="street"?"world":"copyMap")},clinicFrame=BayPalmClinic[method];
      q.copyFrames=0;BayPalmClinic[method]=function(...args){
        const state=method==="world"?args[6]:args[1]?.clinicExam,result=clinicFrame.apply(this,args);
        if(state?.phase==="reading"&&state.clipboard){q.copyFrames++;q.copyTime=state.time;}
        return result;
      };
      const desk=BayClinicIntake.Desk.prototype.step;
      BayClinicIntake.Desk.prototype.step=function(){
        q.desk=this;const result=desk.apply(this,arguments);
        if(this.book.visitor==='withOra'){
          const v=this.visitor,s=BayPalmClinic.site;
          q.sawAlmaAtOra||=Math.hypot(v.x-s.waitVisitor.x,v.z-s.waitVisitor.z)>3&&Math.hypot(v.x-s.nurse.x,v.z-s.nurse.z)<2.5;
        }
        return result;
      };`);
    await verify("!!q.h");
    await js("Object.assign(q.h,{x:-90.9,z:60.75,y:q.ground(-90.9,60.75)})");
    await tap("KeyF");
    await verify("q.r?.place==='ward'&&q.r.age>=2.05");
    await walk({x:15,z:10});await js("q.r.yaw=1.40");await snap("ward-desk");await tap("KeyF");
    const bag="document.querySelector('#panel[data-screen=ward-effects]:not([hidden])')";
    await verify("!!"+bag);await snap("property");
    const button="Array.from("+bag+".querySelectorAll('button')).find(b=>b.textContent.includes('Change into'))";
    assert((await js(button+".textContent")).includes("Garnet"));
    await js(button+".click()");await verify(data+".threads.wear.guest==='garnet'&&!"+civic+".effects.guest");
    await tap("KeyF");await verify(bag);
    const buttons="[...document.querySelectorAll('#panelBody button')]";
    const discharge=buttons+".find(b=>b.textContent.includes('Take your discharge copy'))";
    await verify(discharge);await js(discharge+".click()");
    const paper="document.querySelector('#panel:not([hidden]) .discharge-copy')";
    await verify(paper+"?.innerText.includes("+JSON.stringify(admission.place)+")&&"+civic+".followups.guest.stage==='issued'");
    await snap("discharge-copy");await tap("Escape");await verify("document.querySelector('#panel').hidden");
    await walk({x:10,z:20});await tap("KeyF");await verify(civic+".room===null");
    await triage();
    const signed=await js(civic+".followups.guest");
    assert.equal(signed.id,admission.id);assert.equal(signed.stage,"reviewed");
    assert(Number.isFinite(signed.reviewMinute));assert.equal(await js(civic+".followups.frankie||null"),null);
    assert.equal(await js(data+".threads.wear.frankie"),"canary");assert.equal(await js(civic+".discharges"),admitted);
    await quiet();console.log("PASS",mode,"ward admission, bedside rounds, discharge and property, keyboard check-in at Cleo's counter, Alma's turn at Ora, waiting-room Pause and the completed exam.");
  }
  async function county(){
    await boot(`{const s=${data};s.civic={...s.civic,bookings:1,room:null};s.wallet=400;
      s.releaseCopy={kind:"release",number:1,stars:3,fine:65,street:"Ocean Drive",minute:420,day:1};
      localStorage.setItem("sundownBay.v1",JSON.stringify(s));localStorage.setItem("sundownBay.countyWarrant.v1","issued");}`);
    const priorAdmissions=await js(civic+".discharges");
    // Meet the patrol inside Portside Tire's open service bay, off the traffic
    // lanes. Only observe the dismount and approach; custody still runs normally.
    await verify(`(()=>{const v=q.units?.find(v=>!v.beatCar&&!v.footUnit&&v.role!=="roadblock");
      if(!q.h||!v)return false;
      BayDriving.settle(v);Object.assign(v,{x:-109,z:-14,yaw:0});
      Object.assign(q.h,{x:-111,z:-18,y:q.ground(-111,-18)});
      const step=BayPursuit.prototype.stepFoot;
      BayPursuit.prototype.stepFoot=function(){const result=step.apply(this,arguments),f=this.foot;
        if(f?.v===v&&f.phase==="follow"&&Math.hypot(f.actor.x-q.h.x,f.actor.z-q.h.z)<1.7)q.officerReached=true;
        return result;};return true;})()`,30000);
    await verify(civic+".bookings===2&&q.r?.place==='county'&&q.roomDraws>0",65000);
    assert(await js("q.officerReached"));assert.equal(await js(civic+".discharges"),priorAdmissions);
    assert.equal(await js(data+".wallet"),335);
    await useAt("BayCountyVisits.cue(q.r)");await verify("q.r.call.stage===1&&q.r.step===0");
    await walk({x:14.2,z:5});
    await verify("document.querySelector('#context:not([hidden])')?.textContent.includes('Serve a wall ball')");
    await tap("KeyF");
    await verify("q.r.ball&&q.r.yardTime-q.r.ball.at>=1.0&&q.r.yardTime-q.r.ball.at<1.62",6000);
    await tap("KeyF");await verify("q.r.ball?.hits===1&&"+civic+".yard.wallBest>=1&&q.r.call.stage===1");
    await snap("county-wall-ball");
    for(let step=0;step<3;step++){
      await useCustodyStop();await verify("q.r.step==="+(step+1)+"&&q.r.call.stage===1");
      if(step===0){
        await boot();
        await verify("q.r?.place==='county'&&q.r.step===1&&q.r.call.stage===1&&"+civic+".yard.wallBest>=1");
        await verify("BayCivicLife.goal(q.r).label===BayCivicLife.plans.county.stops[1][2]");
      }
    }
    const first=mode==="street"?0:1,second=1-first;
    for(const i of [first,second]){
      const cargo=i===0?"tin":"roll";
      await useAt("BayFloodWatch.bags["+i+"]");await verify("q.r.carry==="+JSON.stringify(cargo));
      if(i===first){
        await useAt("BayFloodWatch.riders["+second+"]");assert.equal(await js("q.r.carry"),cargo);
      }
      await useAt("BayFloodWatch.riders["+i+"]");
      await verify("q.r.boarded&"+(1<<i));await verify("!q.r.carry");
      const passenger="BayFloodWatch.actors(q.r).find(p=>p.id==="+JSON.stringify(cargo)+")";
      await verify(passenger+".boardTime>0&&"+passenger+".boardTime<2.65");
      if(i===second&&mode==="street"){
        await js("q.r.yaw=Math.atan2(BayFloodWatch.coach.x-q.r.x,BayFloodWatch.coach.z-q.r.z)");
        await verify(passenger+".boardTime>1.0&&document.querySelector('#objective').hidden&&!document.querySelector('#speech').hidden");await snap("coach");
      }
      await verify(passenger+".aboard");
      if(i===first){await boot();await verify("q.r?.place==='county'&&q.r.step===3&&q.r.boarded==="+(1<<i));}
    }
    await verify("q.r.step===4");
    if(mode==="overhead"){await verify("document.querySelector('#speech').hidden&&!document.querySelector('#objective').hidden");await snap("coach");}
    const stop=mode==="street"?"clinic":"marlin";
    await useAt("BayFloodWatch.signs."+stop);
    const atCurb="q.h&&Math.hypot(q.h.x-BayFloodWatch.curbs."+stop+".x,q.h.z-BayFloodWatch.curbs."+stop+".z)<1.0";
    await verify(civic+".room===null&&"+civic+".floodStop==="+JSON.stringify(stop)+"&&"+atCurb);
    await boot();await verify(atCurb+"&&document.querySelector('#context:not([hidden])')?.textContent.includes('Flood Watch')");
    await tap("KeyF");await verify(civic+".floodVisit");await snap("curb");
    assert.equal(await js(civic+".bookings"),2);
    await quiet();console.log("PASS",mode,"second booking, morning count, wall-ball return, Ada's route after reload, both passengers and their luggage, relief coach to",stop,"and the reunion after returning.");
  }
  async function highWater(){
    await boot(`{const s=${data};s.civic={bookings:2,room:{place:"county",step:2,x:25,z:25,yaw:0}};
      localStorage.setItem("sundownBay.v1",JSON.stringify(s));}`);
    await verify("q.r?.place==='county'&&q.r.step===2");
    await useAt("BayHighWater.board");await verify("q.board?.z>0");
    await key("keyDown","KeyD");
    try{await verify("q.eddies===1",22000);}finally{await key("keyUp","KeyD");}
    assert.equal(await js("q.board.passed"),0);
    async function through(gate){
      let held="",last;
      const until=Date.now()+25000;
      try{
        do{
          last=await js("({x:q.board.x,passed:q.board.passed,target:BayHighWater.gates["+gate+"].x})");
          if(last.passed>gate)return;
          const delta=last.target-last.x,next=Math.abs(delta)<.36?"":delta<0?"KeyA":"KeyD";
          if(next!==held){if(held)await key("keyUp",held);if(next)await key("keyDown",next);held=next;}
          await new Promise(resolve=>setTimeout(resolve,100));
        }while(Date.now()<until);
        throw Error("Steering at float "+gate+" "+JSON.stringify(last));
      }finally{if(held)await key("keyUp",held);}
    }
    await through(0);assert.equal(await js("q.eddies"),1);
    await verify(civic+".room.float.passed===1");await snap("high-water");
    await boot();await verify("q.board?.passed===1&&q.board.z>=BayHighWater.gates[0].z");
    assert(await js("Number.isFinite(q.board.lean)"));
    await key("keyDown","KeyD");
    try{await verify("q.board.lean>.35");await snap("high-water-resumed");}finally{await key("keyUp","KeyD");}
    await through(1);await through(2);await verify("q.board.z===BayHighWater.end");
    assert.equal(await js("q.eddies||0"),0);await tap("KeyF");
    await verify(civic+".room===null&&"+civic+".floodEscape&&!!q.h");
    assert(await js("Math.hypot(q.h.x-BayDrawbridge.iceStep.x,q.h.z-BayDrawbridge.iceStep.z)<1"));
    await boot();await verify("q.h&&"+civic+".floodEscape");
    assert(await js("Math.hypot(q.h.x-BayDrawbridge.iceStep.x,q.h.z-BayDrawbridge.iceStep.z)<1"));
    await quiet();console.log("PASS",mode,"second-booking flood escape, missed float, steering through three gates, mid-run reload and saved landing.");
  }
  try{
    if(process.argv.includes("--last-dance-solo"))await require("./last-dance-solo.cjs")({js,key,tap,verify,boot,quiet,snap});
    else if(process.argv.includes("--revue"))await require("./revue.cjs")({js,key,tap,send,verify,boot,quiet,snap,mode});
    else if(annex)await require("./annex-launch.cjs")({js,send,tap,verify,boot,walkAt,useCustodyStop,quiet,snap,data,civic,mode});
    else if(freightCounter)await require("./freight-counter.cjs")({js,tap,verify,boot,quiet,snap,data,mode});
    else if(deadAir)await require("./dead-air.cjs")({js,key,tap,verify,boot,quiet,snap,data,mode});
    else if(shop)await require("./turnstile-shop.cjs")({js,key,tap,verify,boot,quiet,snap,data,civic,mode});
    else if(housing)await require("./homes.cjs")({js,key,tap,verify,boot,quiet,snap,data,civic,mode,stereo});
    else{
      await ward();
      await require("./county-visitors.cjs")({js,key,tap,verify,boot,walk,quiet,snap,data,civic,mode});
      await county();await highWater();
      await require("./city-contacts.cjs")({js,key,tap,verify,boot,quiet,snap,mode,data});
    }
  }finally{await send("Page.removeScriptToEvaluateOnNewDocument",{identifier:setup.identifier});}
};
