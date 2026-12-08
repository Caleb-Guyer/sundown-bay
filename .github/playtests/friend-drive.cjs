const assert=require("node:assert/strict");

module.exports=async function({js,send,tap,site}){
  const {browserContextId}=await send("Target.createBrowserContext",{},"");
  const {targetId}=await send("Target.createTarget",{url:"about:blank",browserContextId},"");
  const {sessionId}=await send("Target.attachToTarget",{targetId,flatten:true},"");
  const guest=async expression=>{
    const r=await send("Runtime.evaluate",{expression,returnByValue:true},sessionId);
    if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
    return r.result.value;
  };
  const until=async(read,expression)=>{
    const deadline=Date.now()+35000;
    while(Date.now()<deadline){
      if(await read(expression))return;
      await new Promise(resolve=>setTimeout(resolve,100));
    }
    const state=await read(`(()=>{
      const f=window.driveObservation,p=f?.remote;
      return {panel:document.querySelector("#panel")?.dataset.screen,body:document.querySelector("#panelBody")?.innerText.slice(0,340),
        chapter:document.querySelector("#chapterLine")?.textContent,context:document.querySelector("#context")?.textContent,
        phase:f?.phase,role:f?.role,local:f?.local,remote:p&&[p.kind,p.x,p.z,p.clubBuild?.id,p.outfit,p.ward],meetup:f?.meetup,
        wardMesh:window.wardQA?.mesh,wardMap:window.wardQA?.dots,
        target:window.observedTarget&&[observedTarget.name,observedTarget.x,observedTarget.z]};
    })()`);
    throw Error("Waiting for "+expression+" "+JSON.stringify(state));
  };
  const button=label=>'[...document.querySelectorAll("#panelBody button")].find(b=>b.textContent.includes('+JSON.stringify(label)+'))';
  const click=async(read,label)=>{await until(read,button(label)+"!=null");await read(button(label)+".click()");};
  const settings=async(read,open)=>{
    await open();await until(read,'!!document.querySelector("#pause-tab-multiplayer")');
    await read('document.querySelector("#pause-tab-multiplayer").click()');
  };
  const observe=`(()=>{
    const proto=BayFriendDrive.Session.prototype,base=proto.tick;
    proto.tick=function(t,get){window.driveObservation=this;return base.call(this,t,window.courseCar?()=>window.courseCar:get);};
    const map=BayPauseMap.show;BayPauseMap.show=function(body,data,actions){
      window.mapObservation=data;
      return map.call(this,body,data,{...actions,route(pin){const route=actions.route(pin);window.drawnRoute=route;return route;}});
    };
    const radar=window.drawBayMap;window.drawBayMap=function(ctx,state){
      if(state.mode==="radar"){window.observedTarget=state.target;window.walkHeading=state.cameraYaw;}
      return radar.apply(this,arguments);
    };
    const step=BayRescue.Service.prototype.step;BayRescue.Service.prototype.step=function(dt,env){window.drivingHero=env.hero;return step.apply(this,arguments);};
    const people=BayLocals.animatePeople;BayLocals.animatePeople=function(ps,dt,car,cars){window.friendFleet=cars;return people.apply(this,arguments);};
    const bodywork=BayMotorBook.world;BayMotorBook.world=function(list,model,v){
      const count=list.length;const result=bodywork.apply(this,arguments);
      if(v.kind==="marea"&&v.clubBuild?.id==="nine"&&typeof v.paused==="boolean"&&Number.isFinite(v.at)){
        window.friendCupWing=list.slice(count).some(part=>part[0]==="club-build/nine");
      }
      return result;
    };
    const model=BayPursuit.armorModel;BayPursuit.armorModel=function(build,type,v){
      const key=model.apply(this,arguments);
      if(Number.isFinite(v?.at)&&typeof v.paused==="boolean")window.friendArmorMesh=key;
      return key;
    };
    const armorMap=BayPursuit.armorMap;BayPursuit.armorMap=function(ctx,v){
      if(Number.isFinite(v.at)&&typeof v.paused==="boolean")window.friendArmorSprite=v.countyArmor;
      return armorMap.apply(this,arguments);
    };
  })()`;
  const code='document.querySelector("#panelBody textarea[readonly]")?.value';
  const paste=(read,label,value)=>read("document.querySelector("+JSON.stringify('textarea[aria-label="'+label+'"]')+").value="+JSON.stringify(value));
  const guestTap=async(code,key,windowsVirtualKeyCode)=>{
    for(const type of ["keyDown","keyUp"])await send("Input.dispatchKeyEvent",{type,code,key,windowsVirtualKeyCode},sessionId);
  };
  // Native button activation in Chromium runs on the Enter keypress. DevTools creates
  // that event from the keyDown text. A key/code alone exercises script keydown handlers only.
  const activateButton=async(read,label,target)=>{
    const selector=button(label);
    await until(read,selector+"!=null");
    await send("Page.bringToFront",{},target);
    assert(await read("(()=>{const b="+selector+";b.focus();return document.hasFocus()&&document.activeElement===b;})()"),label+" should accept keyboard focus");
    const enter={code:"Enter",key:"Enter",windowsVirtualKeyCode:13};
    await send("Input.dispatchKeyEvent",{type:"keyDown",...enter,text:"\r",unmodifiedText:"\r"},target);
    await send("Input.dispatchKeyEvent",{type:"keyUp",...enter},target);
  };
  const guestMenu=()=>guestTap("KeyM","m",77);
  const book="JSON.parse(localStorage.getItem('sundownBay.publicRecord.v1')||'{}')";
  try{
    await send("Runtime.enable",{},sessionId);await send("Page.enable",{},sessionId);
    await send("Page.addScriptToEvaluateOnNewDocument",{source:`
      localStorage.setItem("sundownBay.audio","off");
      localStorage.setItem("sundownBay.camera",JSON.stringify({overhead:true}));
      window.unwantedInputs=0;
      for(const name of ["requestPointerLock","webkitRequestPointerLock","mozRequestPointerLock"])
        Element.prototype[name]=()=>{++window.unwantedInputs;throw Error("Cursor capture");};
      for(const name of ["AudioContext","webkitAudioContext"])if(window[name])window[name]=class{constructor(){++window.unwantedInputs;throw Error("Audio started");}};
      HTMLMediaElement.prototype.play=function(){++window.unwantedInputs;throw Error("Media playback");};
    `},sessionId);
    const seed=await send("Page.addScriptToEvaluateOnNewDocument",{source:`
      localStorage.setItem("sundownBay.publicRecord.v1",JSON.stringify({intro:true,stage:"meet"}));
      localStorage.setItem("sundownBay.v1",JSON.stringify({motorBook:{titles:{
        "cruiser@12.34,45.67":{name:"County Armored Carrier",plate:"BAY 718",park:{x:139,z:29,yaw:0}},
        "cruiser@14.75,39.16":{name:"Guard Saltpan Tank",plate:"BAY 490",park:{x:72,z:29,yaw:0}}
      }}}));
    `},sessionId);
    await send("Page.navigate",{url:site+"?guest="+Date.now()},sessionId);
    await until(guest,'document.readyState==="complete"&&typeof BayFriendDrive==="object"');
    await send("Page.removeScriptToEvaluateOnNewDocument",{identifier:seed.identifier},sessionId);
    await guest('document.querySelector("#play").click()');
    await until(guest,'!document.querySelector("#hud").hidden');
    await js(observe);await guest(observe);
    await settings(js,()=>tap("KeyJ"));await settings(guest,guestMenu);
    for(const read of [js,guest])await read('document.querySelector("#panelBody details").open=true');
    await click(js,"Host a drive");await until(js,code);await paste(guest,"Invitation from your friend",await js(code));
    await click(guest,"Join this drive");await until(guest,code);await paste(js,"Reply from your friend",await guest(code));
    await click(js,"Connect");await click(guest,"Return to city");await click(js,"Return to city");
    for(const read of [js,guest])await until(read,'window.driveObservation?.drawable()?.kind==="foot"&&!driveObservation.remote.paused');
    await send("Input.dispatchKeyEvent",{type:"keyDown",code:"KeyW",key:"w",windowsVirtualKeyCode:87});
    const start=await guest("driveObservation.remote.x+','+driveObservation.remote.z");
    try{await until(guest,"driveObservation.remote.x+','+driveObservation.remote.z!=="+JSON.stringify(start));}
    finally{await send("Input.dispatchKeyEvent",{type:"keyUp",code:"KeyW",key:"w",windowsVirtualKeyCode:87});}
    for(const read of [js,guest])await until(read,"window.drivingHero&&window.friendFleet?.some(v=>v.clubBuild?.id==='nine')");
    await js("window.cupLookout={x:drivingHero.x,z:drivingHero.z,yaw:drivingHero.yaw};const cup=friendFleet.find(v=>v.clubBuild?.id==='nine');Object.assign(drivingHero,{x:cup.x+2,z:cup.z-7,yaw:0})");
    await tap("KeyX");
    await guest("const cup=friendFleet.find(v=>v.clubBuild?.id==='nine');Object.assign(drivingHero,BayDriving.world(cup,-1.37,-.25),{yaw:cup.yaw})");
    await guestTap("KeyE","e",69);
    await until(js,"driveObservation.remote?.clubBuild?.id==='nine'&&driveObservation.remote?.color===BayMotorBook.fleet.find(v=>v.id==='nine').paint&&window.friendCupWing");
    await guestTap("KeyE","e",69);await until(js,"driveObservation.remote?.kind==='foot'");
    for(const [type,model] of [["carrier","guard/armored-carrier"],["tank","guard/saltpan-tank"]]){
      const named="friendFleet.find(v=>v.countyArmor==="+JSON.stringify(type)+")";
      await until(guest,named);
      const spot=await guest(`(()=>{const v=${named};Object.assign(drivingHero,BayDriving.world(v,-1.85,0),{yaw:v.yaw});return {x:v.x,z:v.z};})()`);
      await js(`Object.assign(drivingHero,{x:${spot.x}+2,z:${spot.z}-7,yaw:0});true`);await tap("KeyX");
      await guestTap("KeyE","e",69);
      await until(js,`driveObservation.remote?.countyArmor===${JSON.stringify(type)} && window.friendArmorMesh===${JSON.stringify(model)}`);
      // Echo the real driver's pose to exercise the other profile's overhead renderer.
      await js("window.courseCar={...driveObservation.remote,armor:driveObservation.remote.countyArmor,x:drivingHero.x,z:drivingHero.z};true");
      await until(guest,"window.friendArmorSprite==="+JSON.stringify(type));
      await js("delete window.courseCar");await guestTap("KeyE","e",69);
      await until(js,"driveObservation.remote?.kind==='foot'");
    }
    await js("Object.assign(drivingHero,cupLookout)");
    console.log("PASS guest entered the GT Cup and both registered county vehicles with E. Street drew the racing bodywork, the carrier and the tank. Overhead drew both armored hulls.");
    // Stage a reproducible pair of cars, then let the game's clocks, route, renderers and wire run the sprint.
    for(const read of [js,guest]){
      await read('window.courseCar={kind:"hatch",paint:2,x:BayFriendDrive.grid.x,z:BayFriendDrive.grid.z,y:0,yaw:0,paused:false};true');
      await until(read,'driveObservation.local.kind==="hatch"');
      assert(await read("driveObservation.markReady()"));
    }
    await until(js,'driveObservation.race?.state==="go"');
    await until(guest,'driveObservation.race?.state==="go"');
    for(let gate=0;gate<3;gate++){
      await guest('Object.assign(courseCar,BayFriendDrive.gates['+gate+']);true');
      await until(js,'driveObservation.race?.guest==='+String(gate+1));
    }
    await until(guest,'driveObservation.race?.state==="guest"');
    await settings(guest,guestMenu);await click(guest,"Leave drive");
    await until(js,'driveObservation.phase==="idle"&&!driveObservation.drawable()');
    assert.equal(await guest("unwantedInputs"),0);
    await js("delete window.courseCar");
    console.log("PASS two browser profiles exchanged codes, saw movement, raced through three gates, agreed on the winner and disconnected with zero audio starts or cursor requests.");
    await settings(js,()=>tap("KeyJ"));await click(js,"Create lobby");
    await until(js,'document.querySelector(".lobby-code")?.textContent.length===8');
    const url=await js('document.querySelector("textarea[aria-label=\'Invite link\']").value');
    assert.match(new URL(url).hash,/^#drive=[A-HJ-NP-Z2-9]{8}$/);
    await guest("window.leavingRacePage=true;localStorage.clear()");
    await send("Page.navigate",{url},sessionId);
    await until(guest,'!window.leavingRacePage&&location.href==='+JSON.stringify(url)+'&&document.readyState==="complete"&&typeof BayFriendDrive==="object"');
    assert.equal(await guest("!!"+book+".intro"),false);
    assert.equal(await guest('document.querySelectorAll("#intro button").length'),1);
    await guest(observe);await guest('document.querySelector("#play").click()');
    await click(guest,"Return to city");await click(js,"Return to city");
    for(const read of [js,guest])await until(read,'window.driveObservation?.phase==="connected"&&driveObservation.drawable()?.kind==="foot"&&!driveObservation.remote.paused');
    for(const read of [js,guest]){
      assert(await read(`Object.values(driveObservation.broker.connections).flat().some(c=>
        c.open&&c.peerConnection?.getConfiguration().certificates?.some(cert=>cert.expires>Date.now()))`),
        "Each connected browser must negotiate with its own prepared DTLS certificate");
    }
    assert.equal(await guest("!!"+book+".intro||!!"+book+".morning"),false,"Joining a friend must preserve the first departure");
    assert.equal(await guest('location.hash'),"");
    const pending=await guest("location.href")+'#drive='+(new URL(url).hash.slice(7)==="ABCDEFGH"?"JKLMNPQR":"ABCDEFGH");
    await send("Page.navigate",{url:pending},sessionId);
    await click(guest,"Keep current drive");
    assert.equal(await js('driveObservation.phase'),"connected");
    assert.equal(await guest('driveObservation.phase'),"connected");
    await require("./meetup.cjs")({js,guest,sessionId,send,tap,guestMenu,until,click});
    const personalRoute=await guest("({x:observedTarget.x,z:observedTarget.z,name:observedTarget.name})");
    const restored="window.observedTarget?.name==="+JSON.stringify(personalRoute.name);
    await settings(js,()=>tap("KeyJ"));await click(js,"Meet me here");
    const curb=await js("({x:drivingHero.x,z:drivingHero.z})");
    for(const read of [js,guest])await until(read,`driveObservation.meetup?.x===${curb.x}&&driveObservation.meetup?.z===${curb.z}`);
    await settings(guest,guestMenu);await click(guest,"Route to meetup");
    await until(guest,"window.observedTarget?.kind==='friend-meetup'");
    await click(js,"Cancel meetup");await click(js,"Return to city");await until(guest,restored);
    // The previous meetup ends in the middle of a live intersection. Start this
    // independent map-follow check on the open playing surface at Sol Beach.
    const startWalk=await js(`(()=>{
      const site=BayCourtPlaces.sites.find(p=>p.id==="sol"),center=BayCourtPlaces.worldPoint(site,0,4.7);
      const x=center.x-3*Math.sin(walkHeading),z=center.z-3*Math.cos(walkHeading);
      Object.assign(drivingHero,{x,y:center.y,z});return {x,z};
    })()`);
    await until(guest,`Math.hypot(driveObservation.remote.x-(${startWalk.x}),driveObservation.remote.z-(${startWalk.z}))<.8`);
    await settings(guest,guestMenu);await click(guest,"Mark friend on GPS");
    await until(guest,"window.observedTarget?.kind==='friend'");
    await guestMenu();await until(guest,'!!document.querySelector(".pause-canvas")');
    const friendMarker="mapObservation.marks.find(m=>m.type==='friend')?.pin";
    const mark=await guest("({x:("+friendMarker+").x,z:("+friendMarker+").z})");
    const forward={code:"KeyW",key:"w",windowsVirtualKeyCode:87};
    try{
      await send("Input.dispatchKeyEvent",{type:"keyDown",...forward});
      await until(js,`driveObservation.local?.kind==="foot"&&!driveObservation.local.paused&&Math.hypot(drivingHero.x-(${startWalk.x}),drivingHero.z-(${startWalk.z}))>5`);
      await until(guest,`Math.hypot((${friendMarker}).x-(${mark.x}),(${friendMarker}).z-(${mark.z}))>5`);
      await until(guest,`window.drawnRoute?.length&&Math.hypot(drawnRoute.at(-1).x-(${mark.x}),drawnRoute.at(-1).z-(${mark.z}))>5`);
    }finally{await send("Input.dispatchKeyEvent",{type:"keyUp",...forward});}
    await guestMenu();await settings(guest,guestMenu);await click(guest,"Stop following");await until(guest,restored);
    assert.deepEqual(await guest("({x:observedTarget.x,z:observedTarget.z,name:observedTarget.name})"),personalRoute);
    console.log("PASS the host shared its physical curb from the lobby. The guest followed its moving marker on the open map, then got the personal GPS route back.");
    await settings(guest,guestMenu);await click(guest,"Leave drive");
    await until(js,'driveObservation.phase==="lobby"&&!driveObservation.drawable()');assert.equal(await guest("unwantedInputs"),0);
    await guest('document.querySelector("#closePanel").click()');await guestMenu();
    await until(guest,'!!document.querySelector("#pause-tab-story")');await guest('document.querySelector("#pause-tab-story").click()');
    await click(guest,"Play the opening");await until(guest,"document.querySelector('#chapterLine').textContent.includes('H rings Luz out now')");
    await guestTap("KeyH","h",72);await until(guest,book+".morning?.luis==='ashore'");
    await guestTap("Enter","Enter",13);await until(guest,book+".intro===true");
    const departure=await guest(book+".morning");
    console.log("PASS a first-time guest opened the share link, joined immediately, kept the current drive on a second invitation and played the original ferry departure afterward.");

    await settings(js,()=>tap("KeyJ"));await click(js,"Cancel invitation");await click(js,"Create lobby");
    await until(js,'document.querySelector(".lobby-code")?.textContent.length===8');
    const freshCode=await js('document.querySelector(".lobby-code").textContent');
    assert.match(freshCode,/^[A-HJ-NP-Z2-9]{8}$/);assert.notEqual(freshCode,new URL(url).hash.slice(7));
    // Managed profiles can deny clipboard writes. Exercise the selected, keyboard-copyable field.
    await js('Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async()=>{throw Error("Test clipboard disabled");}}})');
    try{
      await activateButton(js,"Copy room code");
      await until(js,'document.activeElement?.getAttribute("aria-label")==="Room code to copy"');
      assert.equal(await js("document.activeElement.value.slice(document.activeElement.selectionStart,document.activeElement.selectionEnd)"),freshCode);
    }finally{await js("delete navigator.clipboard");}
    await guest("window.leavingRacePage=true");
    const outfitSeed=await send("Page.addScriptToEvaluateOnNewDocument",{source:`
      {const save=JSON.parse(localStorage.getItem("sundownBay.v1")||"{}"),threads=save.threads||{};
      save.threads={...threads,rev:(threads.rev||0)+1,owned:[...new Set([...(threads.owned||[]),"garnet"])],wear:{...threads.wear,guest:"garnet"}};
      localStorage.setItem("sundownBay.v1",JSON.stringify(save));}`},sessionId);
    await send("Page.navigate",{url:site+"?typed="+Date.now()},sessionId);
    await until(guest,'!window.leavingRacePage&&!location.hash&&document.readyState==="complete"&&typeof BayFriendDrive==="object"');
    await send("Page.removeScriptToEvaluateOnNewDocument",{identifier:outfitSeed.identifier},sessionId);
    await guest(observe);await guest('document.querySelector("#play").click()');
    await until(guest,'!document.querySelector("#hud").hidden');await settings(guest,guestMenu);
    const codeField='document.querySelector("textarea[aria-label=\'Lobby code\']")';
    assert.deepEqual(await guest(book+".morning"),departure);
    assert(await guest(button("Rejoin room "+new URL(url).hash.slice(7))+"!=null"),"A returning guest should see the last connected lobby without automatically joining it");
    await until(guest,codeField+'!=null');await guest(codeField+".focus()");
    await send("Input.insertText",{text:freshCode},sessionId);
    assert.equal(await guest(codeField+".value"),freshCode);await guestTap("Enter","Enter",13);
    await click(guest,"Return to city");await click(js,"Return to city");
    for(const read of [js,guest])await until(read,'driveObservation?.phase==="connected"&&driveObservation.drawable()?.kind==="foot"&&!driveObservation.remote.paused');
    const before=await js("driveObservation.remote.x+','+driveObservation.remote.z");
    const walk={code:"KeyW",key:"w",windowsVirtualKeyCode:87};
    try{
      await send("Input.dispatchKeyEvent",{type:"keyDown",...walk},sessionId);
      await until(js,"driveObservation.remote.x+','+driveObservation.remote.z!=="+JSON.stringify(before));
    }finally{await send("Input.dispatchKeyEvent",{type:"keyUp",...walk},sessionId);}
    await require("./friend-ward.cjs")({js,guest,send,sessionId,until,click,settings,guestMenu,guestTap,tap});
    await settings(guest,guestMenu);await click(guest,"Leave drive");
    await until(guest,'driveObservation.phase==="idle"&&!driveObservation.drawable()');
    await until(js,'driveObservation.phase==="lobby"&&!driveObservation.drawable()');
    assert.equal(await guest("unwantedInputs"),0);assert.equal(await js("audioStarts+cursorRequests"),0);
    assert.deepEqual(await guest(book+".morning"),departure);
    console.log("PASS a returning player entered the eight-character code, moved on the host screen and kept the saved departure. The host kept the empty room open.");
    await settings(js,()=>tap("KeyJ"));
    await until(js,'document.querySelector(".lobby-code")?.textContent==='+JSON.stringify(freshCode));
    await activateButton(guest,"Rejoin room "+freshCode,sessionId);
    for(const read of [js,guest])await until(read,'driveObservation.phase==="connected"');
    await click(guest,"Leave drive");
    await until(guest,'driveObservation.phase==="idle"');
    await until(js,'driveObservation.phase==="lobby"');await click(js,"Cancel invitation");await until(js,'driveObservation.phase==="idle"');
    assert.deepEqual(await guest(book+".morning"),departure);
    assert.equal(await guest("unwantedInputs"),0);assert.equal(await js("audioStarts+cursorRequests"),0);
    console.log("PASS keyboard room-code selection and guest rejoin while the host kept its private room, followed by explicit host closure.");
    const homeSave=await send("Page.addScriptToEvaluateOnNewDocument",{source:`
      const saved=JSON.parse(localStorage.getItem("sundownBay.v1")||"{}");
      saved.civic={...saved.civic,houses:["flats"],addresses:{guest:"flats"},room:{place:"flats",x:10,z:19.5,yaw:0,step:0}};
      localStorage.setItem("sundownBay.v1",JSON.stringify(saved));
    `},sessionId);
    await guest("window.leavingRacePage=true");
    await send("Page.navigate",{url:site+"?home="+Date.now()+"#drive="+freshCode},sessionId);
    await until(guest,'!window.leavingRacePage&&document.readyState==="complete"&&typeof BayFriendDrive==="object"');
    await send("Page.removeScriptToEvaluateOnNewDocument",{identifier:homeSave.identifier},sessionId);
    await guest(observe);await guest('document.querySelector("#play").click()');
    await until(guest,'document.querySelector("#panelBody [role=status]")?.textContent.includes("closed")');
    const savedRoom='JSON.parse(localStorage.getItem("sundownBay.v1")).civic.room';
    assert.deepEqual(await guest(savedRoom),{place:"flats",x:10,z:19.5,yaw:0,step:0});
    assert.deepEqual(await guest(book+".morning"),departure);
    await click(js,"Reopen room "+freshCode);await until(js,'document.querySelector(".lobby-code")?.textContent==='+JSON.stringify(freshCode));
    await click(guest,"Rejoin room "+freshCode);await click(guest,"Return to room");
    await until(js,'driveObservation.remote?.kind==="away"&&!driveObservation.drawable()');
    await guestTap("KeyF","f",70);
    await until(js,'driveObservation.remote?.kind==="foot"&&Math.hypot(driveObservation.remote.x-79.2,driveObservation.remote.z-11.4)<1');
    assert.equal(await guest(savedRoom),null);assert.deepEqual(await guest(book+".morning"),departure);
    assert.equal(await guest("unwantedInputs"),0);assert.equal(await js("audioStarts+cursorRequests"),0);
    console.log("PASS a returning guest kept their Pelican Flats room and position after an expired invite, rejoined indoors, then appeared at the actual street entrance after F.");
  }finally{await send("Target.disposeBrowserContext",{browserContextId},"");}
};
