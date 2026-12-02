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
    throw Error("Waiting for "+expression+"; panel says "+await read("document.querySelector('#panelBody')?.innerText"));
  };
  const button=label=>'[...document.querySelectorAll("#panelBody button")].find(b=>b.textContent.includes('+JSON.stringify(label)+'))';
  const click=async(read,label)=>{await until(read,button(label)+"!=null");await read(button(label)+".click()");};
  const settings=async(read,open)=>{
    await open();await until(read,'!!document.querySelector("#pause-tab-settings")');
    await read('document.querySelector("#pause-tab-settings").click()');await click(read,"Play with a friend");
  };
  const observe='(()=>{const proto=BayFriendDrive.Session.prototype,base=proto.tick;proto.tick=function(t,get){window.driveObservation=this;return base.call(this,t,window.courseCar?()=>window.courseCar:get);};})()';
  const code='document.querySelector("#panelBody textarea[readonly]")?.value';
  const paste=(read,value)=>read('[...document.querySelectorAll("#panelBody textarea:not([readonly])")].find(box=>box.maxLength!==8).value='+JSON.stringify(value));
  try{
    await send("Runtime.enable",{},sessionId);await send("Page.enable",{},sessionId);
    await send("Page.addScriptToEvaluateOnNewDocument",{source:`
      localStorage.setItem("sundownBay.audio","off");
      localStorage.setItem("sundownBay.camera",JSON.stringify({overhead:true}));
      localStorage.setItem("sundownBay.publicRecord.v1",JSON.stringify({intro:true,stage:"meet"}));
      window.unwantedInputs=0;
      for(const name of ["requestPointerLock","webkitRequestPointerLock","mozRequestPointerLock"])
        Element.prototype[name]=()=>{++window.unwantedInputs;throw Error("Cursor capture");};
      for(const name of ["AudioContext","webkitAudioContext"])if(window[name])window[name]=class{constructor(){++window.unwantedInputs;throw Error("Audio started");}};
      HTMLMediaElement.prototype.play=function(){++window.unwantedInputs;throw Error("Media playback");};
    `},sessionId);
    await send("Page.navigate",{url:site+"?guest="+Date.now()},sessionId);
    await until(guest,'document.readyState==="complete"&&typeof BayFriendDrive==="object"');
    await guest('document.querySelector("#play").click()');
    await until(guest,'!document.querySelector("#hud").hidden');
    await js(observe);await guest(observe);
    const guestMenu=async()=>{
      for(const type of ["keyDown","keyUp"])await send("Input.dispatchKeyEvent",{type,code:"KeyJ",key:"j",windowsVirtualKeyCode:74},sessionId);
    };
    await settings(js,()=>tap("KeyJ"));await settings(guest,guestMenu);
    for(const read of [js,guest])await read('document.querySelector("#panelBody details").open=true');
    await click(js,"Host a drive");await until(js,code);await paste(guest,await js(code));
    await click(guest,"Join this drive");await until(guest,code);await paste(js,await guest(code));
    await click(js,"Connect");await click(guest,"Return to city");await click(js,"Return to city");
    for(const read of [js,guest])await until(read,'window.driveObservation?.drawable()?.kind==="foot"&&!driveObservation.remote.paused');
    await send("Input.dispatchKeyEvent",{type:"keyDown",code:"KeyW",key:"w",windowsVirtualKeyCode:87});
    const start=await guest("driveObservation.remote.x+','+driveObservation.remote.z");
    try{await until(guest,"driveObservation.remote.x+','+driveObservation.remote.z!=="+JSON.stringify(start));}
    finally{await send("Input.dispatchKeyEvent",{type:"keyUp",code:"KeyW",key:"w",windowsVirtualKeyCode:87});}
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
    await guest("window.leavingRacePage=true");
    await send("Page.navigate",{url},sessionId);
    await until(guest,'!window.leavingRacePage&&location.href==='+JSON.stringify(url)+'&&document.readyState==="complete"&&typeof BayFriendDrive==="object"');
    await guest(observe);await guest('document.querySelector("#play").click()');
    await click(guest,"Return to city");await click(js,"Return to city");
    for(const read of [js,guest])await until(read,'window.driveObservation?.phase==="connected"&&driveObservation.drawable()?.kind==="foot"&&!driveObservation.remote.paused');
    await settings(guest,guestMenu);await click(guest,"Leave drive");
    await until(js,'driveObservation.phase==="idle"');assert.equal(await guest("unwantedInputs"),0);
    console.log("PASS one shared lobby link joined the two actual browsers after Play.");

    await settings(js,()=>tap("KeyJ"));await click(js,"Create lobby");
    await until(js,'document.querySelector(".lobby-code")?.textContent.length===8');
    const freshCode=await js('document.querySelector(".lobby-code").textContent');
    assert.match(freshCode,/^[A-HJ-NP-Z2-9]{8}$/);assert.notEqual(freshCode,new URL(url).hash.slice(7));
    await guest("window.leavingRacePage=true");
    await send("Page.navigate",{url:site+"?typed="+Date.now()},sessionId);
    await until(guest,'!window.leavingRacePage&&!location.hash&&document.readyState==="complete"&&typeof BayFriendDrive==="object"');
    await guest(observe);await guest('document.querySelector("#play").click()');
    await until(guest,'!document.querySelector("#hud").hidden');await settings(guest,guestMenu);
    const codeField='document.querySelector("textarea[aria-label=\'Lobby code\']")';
    await until(guest,codeField+'?.maxLength===8');await guest(codeField+".focus()");
    await send("Input.insertText",{text:freshCode},sessionId);
    assert.equal(await guest(codeField+".value"),freshCode);await click(guest,"Join lobby");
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
    console.log("PASS typed a fresh eight-character code through Join lobby, saw the guest walk on the host, then disconnected both muted profiles.");
  }finally{await send("Target.disposeBrowserContext",{browserContextId},"");}
};
