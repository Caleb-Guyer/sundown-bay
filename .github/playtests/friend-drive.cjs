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
        phase:f?.phase,role:f?.role,local:f?.local,remote:p&&[p.kind,p.x,p.z,p.clubBuild?.id],meetup:f?.meetup,
        target:window.observedTarget&&[observedTarget.name,observedTarget.x,observedTarget.z]};
    })()`);
    throw Error("Waiting for "+expression+" "+JSON.stringify(state));
  };
  const button=label=>'[...document.querySelectorAll("#panelBody button")].find(b=>b.textContent.includes('+JSON.stringify(label)+'))';
  const click=async(read,label)=>{await until(read,button(label)+"!=null");await read(button(label)+".click()");};
  const settings=async(read,open)=>{
    await open();await until(read,'!!document.querySelector("#pause-tab-settings")');
    await read('document.querySelector("#pause-tab-settings").click()');await click(read,"Play with a friend");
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
  const guestMenu=()=>guestTap("KeyJ","j",74);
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
    const seed=await send("Page.addScriptToEvaluateOnNewDocument",{source:`localStorage.setItem("sundownBay.publicRecord.v1",JSON.stringify({intro:true,stage:"meet"}));`},sessionId);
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
    await js("Object.assign(drivingHero,cupLookout)");
    console.log("PASS guest entered the GT Cup with E; the Street host received its exact paint and rendered the No. 9 racing bodywork.");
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
    await settings(guest,guestMenu);await click(guest,"Leave drive");
    await until(js,'driveObservation.phase==="idle"');assert.equal(await guest("unwantedInputs"),0);
    await guest('document.querySelector("#closePanel").click()');await guestMenu();
    await until(guest,'!!document.querySelector("#pause-tab-story")');await guest('document.querySelector("#pause-tab-story").click()');
    await click(guest,"Play the opening");await until(guest,"document.querySelector('#chapterLine').textContent.includes('H rings Luz out now')");
    await guestTap("KeyH","h",72);await until(guest,book+".morning?.luis==='ashore'");
    await guestTap("Enter","Enter",13);await until(guest,book+".intro===true");
    const departure=await guest(book+".morning");
    console.log("PASS a first-time guest opened the share link, joined immediately, kept the current drive on a second invitation and played the original ferry departure afterward.");

    await settings(js,()=>tap("KeyJ"));await click(js,"Create lobby");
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
    await send("Page.navigate",{url:site+"?typed="+Date.now()},sessionId);
    await until(guest,'!window.leavingRacePage&&!location.hash&&document.readyState==="complete"&&typeof BayFriendDrive==="object"');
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
    await settings(guest,guestMenu);await click(guest,"Leave drive");
    for(const read of [js,guest])await until(read,'driveObservation.phase==="idle"&&!driveObservation.drawable()');
    assert.equal(await guest("unwantedInputs"),0);assert.equal(await js("audioStarts+cursorRequests"),0);
    assert.deepEqual(await guest(book+".morning"),departure);
    console.log("PASS a returning player entered the eight-character code, saw guest movement on the host, kept the saved departure and disconnected both muted profiles.");
    await settings(js,()=>tap("KeyJ"));await click(js,"Reopen room "+freshCode);
    await until(js,'document.querySelector(".lobby-code")?.textContent==='+JSON.stringify(freshCode));
    await activateButton(guest,"Rejoin room "+freshCode,sessionId);
    for(const read of [js,guest])await until(read,'driveObservation.phase==="connected"');
    await click(guest,"Leave drive");
    for(const read of [js,guest])await until(read,'driveObservation.phase==="idle"');
    assert.deepEqual(await guest(book+".morning"),departure);
    assert.equal(await guest("unwantedInputs"),0);assert.equal(await js("audioStarts+cursorRequests"),0);
    console.log("PASS keyboard room-code selection, host reopening its code and one-key guest rejoin in two muted profiles.");
  }finally{await send("Target.disposeBrowserContext",{browserContextId},"");}
};
