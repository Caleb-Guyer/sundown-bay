const assert=require("node:assert/strict");
const {randomBytes}=require("node:crypto");

// Nine isolated storage profiles on the CI host. All room discovery and traffic use
// production PeerJS signaling and distinct real WebRTC channels. Only the test's
// public directory ID changes, keeping the room away from real players.
module.exports=async function friendRooms({js,send,tap,site}){
  const directory="sb-test-rooms-"+randomBytes(8).toString("hex"),contexts=[];
  const attach=`BayFriendDirectory.id=${JSON.stringify(directory)};
    for(const name of ["browse","lobby","rename","tick"]){
      const fn=BayFriendDrive.Session.prototype[name];
      BayFriendDrive.Session.prototype[name]=function(...args){window.s=this;return fn.apply(this,args);};
    }true`;
  const host={read:js,key:async(type,code)=>send("Input.dispatchKeyEvent",{type,code,key:code.slice(3).toLowerCase(),windowsVirtualKeyCode:code.charCodeAt(3)}),tap};
  const people=[host],sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  async function wait(p,condition,ms=35000){
    const end=Date.now()+ms;while(Date.now()<end){if(await p.read("Boolean("+condition+")"))return;await sleep(110);}
    const state=await p.read(`({phase:window.s?.phase,message:window.s?.message,role:window.s?.role,room:window.s?.roomName,
      count:window.s?.names?.size,seen:window.s?.peers?.size,listed:window.s?.directory?.listed,
      panel:document.querySelector("#panelBody")?.innerText.slice(0,400)})`);
    throw Error("Room condition "+condition+" "+JSON.stringify(state));
  }
  const button=text=>'[...document.querySelectorAll("#panelBody button")].find(b=>b.textContent.includes('+JSON.stringify(text)+')&&!b.disabled)';
  async function click(p,text){const b=button(text);await wait(p,b);await p.read(b+".click()");}
  async function field(p,label,value){
    const selector=JSON.stringify('textarea[aria-label="'+label+'"]');
    await p.read("document.querySelector("+selector+").value="+JSON.stringify(value));
  }
  async function menu(p){
    await p.tap("KeyJ");await wait(p,'document.querySelector("#pause-tab-settings")');
    await p.read('document.querySelector("#pause-tab-settings").click()');await click(p,"Play with a friend");
  }
  async function makeGuest(n){
    const {browserContextId}=await send("Target.createBrowserContext",{},"");contexts.push(browserContextId);
    const {targetId}=await send("Target.createTarget",{url:"about:blank",browserContextId},"");
    const {sessionId}=await send("Target.attachToTarget",{targetId,flatten:true},"");
    const p={read:async expression=>{
      const r=await send("Runtime.evaluate",{expression,returnByValue:true},sessionId);
      if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
      return r.result.value;
    },key:async(type,code)=>send("Input.dispatchKeyEvent",{type,code,key:code.slice(3).toLowerCase(),windowsVirtualKeyCode:code.charCodeAt(3)},sessionId)};
    p.tap=async code=>{await p.key("keyDown",code);await p.key("keyUp",code);};
    await send("Page.enable",{},sessionId);await send("Runtime.enable",{},sessionId);
    await send("Emulation.setDeviceMetricsOverride",{width:560,height:360,deviceScaleFactor:1,mobile:false},sessionId);
    await send("Page.addScriptToEvaluateOnNewDocument",{source:`
      localStorage.setItem("sundownBay.audio","off");localStorage.setItem("sundownBay.camera",JSON.stringify({overhead:true}));
      if(!sessionStorage.getItem("privateSave")){
        localStorage.setItem("sundownBay.v1",JSON.stringify({wallet:${800+n},paid:${n}}));
        localStorage.setItem("sundownBay.publicRecord.v1",JSON.stringify({intro:true,stage:"meet"}));
        sessionStorage.setItem("privateSave","1");
      }
      window.unwanted=0;for(const k of ["requestPointerLock","webkitRequestPointerLock","mozRequestPointerLock"]){
        Element.prototype[k]=()=>{++unwanted;throw Error("Unexpected pointer lock");};
      }
      HTMLMediaElement.prototype.play=function(){++unwanted;throw Error("Unexpected playback");};
      for(const k of ["AudioContext","webkitAudioContext"])if(window[k])window[k]=class{constructor(){++unwanted;throw Error("Unexpected audio");}};
    `},sessionId);
    await send("Page.navigate",{url:site+"?room-check="+n},sessionId);
    await wait(p,"document.readyState==='complete'&&typeof BayFriendDirectory==='object'");
    await p.read(attach);await p.read('document.querySelector("#play").click()');await wait(p,'!document.querySelector("#hud").hidden');
    await menu(p);await field(p,"Driver name","Player "+n);await click(p,"Save driver name");people.push(p);return p;
  }
  const settled=(p,n)=>wait(p,`window.s?.phase==="connected"&&s.names.size===${n}&&s.isShared`);
  try{
    await js(attach);await menu(host);await field(host,"Driver name","Airport crew");await click(host,"Save driver name");
    await click(host,"Quickplay");await wait(host,'s.phase==="lobby"&&s.directory?.listed',50000);
    await field(host,"Room name","Canal night shift");await click(host,"Rename room");
    const code=await js("s.lobbyId");assert.match(code,/^[A-HJ-NP-Z2-9]{8}$/);
    for(let i=1;i<=8;i++){
      const p=await makeGuest(i);
      if(i===1||i===2||i===8){
        await click(p,"Browse public rooms");
        await wait(p,'s.rows?.some(r=>r.name==="Canal night shift"&&r.code==='+JSON.stringify(code)+')');
        if(i===1)await click(p,"Quickplay");
        if(i===2)await click(p,"Canal night shift · 2/8");
      }
      if(i>2){await field(p,"Lobby code",code);await click(p,"Join lobby");}
      if(i===8){
        await wait(p,'s.phase==="idle"&&s.message.includes("eight")');
        break;
      }
      await settled(p,i+1);await settled(host,i+1);
      assert.equal(await p.read("s.localId"),"guest"+i);
      await wait(host,'s.names.get("guest'+i+'")==="Player '+i+'"');
    }
    for(const p of people.slice(0,8))await settled(p,8);
    assert.equal(await js("s.broker.connections&&Object.values(s.broker.connections).flat().filter(c=>c.label==='sundown-drive-v1'&&c.peerConnection?.connectionState==='connected').length"),7);
    const mover=people[3],spectator=people[7];
    await click(mover,"Return to city");await wait(spectator,'s.peers.get("guest3")?.kind==="foot"&&!s.peers.get("guest3").paused');
    const start=await spectator.read('({x:s.peers.get("guest3").x,z:s.peers.get("guest3").z})');
    await mover.key("keyDown","KeyW");
    try{await wait(spectator,`Math.hypot(s.peers.get("guest3").x-${start.x},s.peers.get("guest3").z-(${start.z}))>1.1`);}
    finally{await mover.key("keyUp","KeyW");}
    await menu(mover);
    await field(host,"Room name","Dawn patrol");await click(host,"Rename room");
    for(const p of people.slice(1,8))await wait(p,'s.roomName==="Dawn patrol"');
    const joiner=people[8];await click(people[2],"Leave drive");
    await settled(host,7);await settled(spectator,7);await field(joiner,"Lobby code",code);await click(joiner,"Join lobby");
    await settled(joiner,8);assert.equal(await joiner.read("s.localId"),"guest2");
    await wait(spectator,'s.names.get("guest2")==="Player 8"');await click(host,"Leave drive");
    for(const [i,p] of people.slice(1).entries()){
      await wait(p,'s.phase==="idle"&&!s.peers.size');assert.equal(await p.read("unwanted"),0);
      assert.deepEqual(await p.read('(()=>{const f=JSON.parse(localStorage.getItem("sundownBay.v1"));return [f.wallet,f.paid,JSON.parse(localStorage.getItem("sundownBay.publicRecord.v1")).stage];})()'),
        [801+i,i+1,"meet"]);
    }
    assert.equal(await js("audioStarts+cursorRequests"),0);
    console.log("PASS eight named players shared seven real WebRTC guest links. Public discovery, quickplay, copied code, host rename, third-guest movement on the seventh guest, full-room refusal, slot reuse and independent returning saves all passed. Zero audio starts and cursor requests.");
  }finally{for(const browserContextId of contexts)await send("Target.disposeBrowserContext",{browserContextId},"");}
};
