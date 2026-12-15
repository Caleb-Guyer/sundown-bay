const assert=require("node:assert/strict");
const {randomBytes,createHash}=require("node:crypto");
const fs=require("node:fs"),path=require("node:path");
const sharedWorld=require("./friend-world-rooms.cjs");
const palma=require("./friend-palma.cjs");

// Nine isolated storage profiles on the CI host. All room discovery and traffic use
// production PeerJS signaling and distinct real WebRTC channels. Only the test's
// public directory ID changes, keeping the room away from real players.
module.exports=async function friendRooms({js,send,tap,site}){
  const directory="sb-test-rooms-"+randomBytes(8).toString("hex"),contexts=[];
  const attach=`BayFriendDirectory.id=${JSON.stringify(directory)};
    for(const name of ["browse","lobby","rename","tick"]){
      const fn=BayFriendDrive.Session.prototype[name];
      BayFriendDrive.Session.prototype[name]=function(...args){window.s=this;return fn.apply(this,args);};
    }${sharedWorld.observe};true`;
  function keyEvent(type,code){
    const key=code.startsWith("Key")?code.slice(3).toLowerCase():code.startsWith("Digit")?code.slice(5):code==="Space"?" ":code;
    const windowsVirtualKeyCode=key.length===1?key.toUpperCase().charCodeAt(0):({Tab:9,Escape:27,Enter:13})[code];
    return {type,code,key,windowsVirtualKeyCode};
  }
  const host={read:js,key:async(type,code)=>send("Input.dispatchKeyEvent",keyEvent(type,code)),tap};
  const people=[host],sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  async function wait(p,condition,ms=35000){
    const end=Date.now()+ms;while(Date.now()<end){if(await p.read("Boolean("+condition+")"))return;await sleep(110);}
    const state=await p.read(`({phase:window.s?.phase,message:window.s?.message,role:window.s?.role,room:window.s?.roomName,
      count:window.s?.names?.size,seen:window.s?.peers?.size,listed:window.s?.directory?.listed,
      pose:s?.local,mode:document.querySelector("#mode")?.textContent,hint:document.querySelector("#context")?.textContent,
      panel:document.querySelector("#panel:not([hidden]) #panelBody")?.innerText.slice(0,400)})`);
    throw Error("Room condition "+condition+" "+JSON.stringify(state));
  }
  const button=text=>'[...document.querySelectorAll("#panelBody button")].find(b=>b.textContent.includes('+JSON.stringify(text)+')&&!b.disabled)';
  const openSection=ref=>`{const section=(${ref}).closest("details");if(section&&!section.open)section.querySelector("summary").click();}`;
  async function click(p,text){const b=button(text);await wait(p,b);await p.read(openSection(b)+b+".click()");}
  async function field(p,label,value){
    const selector=JSON.stringify('textarea[aria-label="'+label+'"]');
    const input="document.querySelector("+selector+")";await p.read(openSection(input)+input+".value="+JSON.stringify(value));
  }
  async function menu(p){
    await p.tap("KeyJ");await wait(p,'document.querySelector("#pause-tab-multiplayer")');
    await p.read('document.querySelector("#pause-tab-multiplayer").click()');
  }
  async function makeGuest(n,trustedDance=false){
    const save={wallet:800+n,paid:n};
    if(trustedDance)save.lastDance={trusted:true};
    const {browserContextId}=await send("Target.createBrowserContext",{},"");contexts.push(browserContextId);
    const {targetId}=await send("Target.createTarget",{url:"about:blank",browserContextId},"");
    const {sessionId}=await send("Target.attachToTarget",{targetId,flatten:true},"");
    const p={read:async expression=>{
      const r=await send("Runtime.evaluate",{expression,returnByValue:true},sessionId);
      if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
      return r.result.value;
    },key:async(type,code)=>send("Input.dispatchKeyEvent",keyEvent(type,code),sessionId)};
    p.tap=async code=>{await p.key("keyDown",code);await p.key("keyUp",code);};
    p.capture=async name=>{
      const {data}=await send("Page.captureScreenshot",{format:"jpeg",quality:90},sessionId);
      const dir=path.join(__dirname,"curb-wire-proof");fs.mkdirSync(dir,{recursive:true});
      fs.writeFileSync(path.join(dir,name),Buffer.from(data,"base64"));
    };
    await send("Page.enable",{},sessionId);await send("Runtime.enable",{},sessionId);
    await send("Emulation.setDeviceMetricsOverride",{width:560,height:360,deviceScaleFactor:1,mobile:false},sessionId);
    await send("Page.addScriptToEvaluateOnNewDocument",{source:`
      localStorage.setItem("sundownBay.audio","off");localStorage.setItem("sundownBay.camera",JSON.stringify({overhead:true}));
      if(!sessionStorage.getItem("privateSave")){
        localStorage.setItem("sundownBay.v1",JSON.stringify(${JSON.stringify(save)}));
        localStorage.setItem("sundownBay.publicRecord.v1",JSON.stringify({intro:true,stage:"meet"}));
        if(${n===8})localStorage.setItem("sundownBay.recentDrive.v1",JSON.stringify({code:"SEAS2222",role:"guest",at:Date.now()}));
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
    if(process.argv.includes("--last-dance-room")){
      const guest=await makeGuest(1,true);
      await click(host,"Create lobby");await wait(host,'s.phase==="lobby"&&!s.publicRoom');
      await field(guest,"Lobby code",await js("s.lobbyId"));await click(guest,"Join lobby");
      for(const p of [host,guest]){await settled(p,2);await click(p,"Return to city");}
      await require("./last-dance-room.cjs")(host,guest,wait);
      assert.equal(await guest.read("unwanted"),0);assert.equal(await js("audioStarts+cursorRequests"),0);
      return;
    }
    const waiting=await makeGuest(1);
    await wait(waiting,'s.phase==="idle"&&s.rows?.length===0');
    await click(host,"Quickplay");await wait(host,'s.phase==="lobby"&&s.directory?.listed',50000);
    const code=await js("s.lobbyId");assert.match(code,/^[A-HJ-NP-Z2-9]{8}$/);
    await wait(waiting,'s.rows?.some(r=>r.code==='+JSON.stringify(code)+')',30000);
    await field(host,"Room name","Canal night shift");await click(host,"Rename room");
    for(let i=1;i<=8;i++){
      const p=i===1?waiting:await makeGuest(i);
      if(i===1||i===2||i===8){
        if(i!==1)await click(p,"Browse public rooms");
        await wait(p,'s.rows?.some(r=>r.name==="Canal night shift"&&r.code==='+JSON.stringify(code)+')');
        if(i===1){
          await wait(p,button("Canal night shift · 1/8"));
          await p.capture("meetup-public-directory.jpg");
          console.log("PASS the already-open public room list discovered the first host and updated its name without refreshing");
        }
        if(i===1)await click(p,"Quickplay");
        if(i===2)await click(p,"Canal night shift · 2/8");
      }
      if(i>2){await field(p,"Lobby code",code);await click(p,"Join lobby");}
      if(i===8){
        await wait(p,'s.phase==="idle"&&s.message.includes("eight")');
        assert.equal(await p.read('JSON.parse(localStorage.getItem("sundownBay.recentDrive.v1")).code'),"SEAS2222");
        break;
      }
      await settled(p,i+1);await settled(host,i+1);
      assert.equal(await p.read("s.localId"),"guest"+i);
      await wait(host,'s.names.get("guest'+i+'")==="Player '+i+'"');
      if(i===1){
        await host.read('s.broker.disconnect();true');
        await wait(host,'s.phase==="connected"&&s.broker.open&&s.directory?.listed',35000);
        await settled(p,2);
        console.log("PASS a host signaling disconnect kept the guest online and restored public discovery under the original code");
      }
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
    await sharedWorld.check({host,mover,spectator,wait,click,menu});
    const roomEdit='document.querySelector(\'textarea[aria-label="Room name"]\')';
    await field(host,"Room name","Dawn patrol");await js(roomEdit+".focus();"+roomEdit+".setSelectionRange(2,5);true");
    await field(people[4],"Driver name","Canal crew");await click(people[4],"Save driver name");
    await wait(host,'s.names.get("guest4")==="Canal crew"');
    assert.deepEqual(await js("["+roomEdit+".value,"+roomEdit+"===document.activeElement,"+roomEdit+".selectionStart,"+roomEdit+".selectionEnd]"),["Dawn patrol",true,2,5]);
    await click(host,"Rename room");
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
    const pitSeed=await palma.seedAfterRace(host,send);
    await js("window.priorRoomsPage=true");await send("Page.reload");
    await wait(host,'!window.priorRoomsPage&&document.readyState==="complete"&&typeof BayFriendDirectory==="object"');
    await send("Page.removeScriptToEvaluateOnNewDocument",{identifier:pitSeed.identifier});
    await js(attach);await js('document.querySelector("#play").click()');await menu(host);
    await click(host,"Reopen room "+code);await wait(host,'s.directory?.listed&&s.roomName==="Dawn patrol"');
    await click(joiner,"Browse public rooms");await wait(joiner,'s.rows?.some(r=>r.name==="Dawn patrol"&&r.count===1&&r.code==='+JSON.stringify(code)+')');
    await click(host,"Cancel invitation");assert.equal(await js("audioStarts+cursorRequests"),0);
    await click(host,"Create lobby");await wait(host,'s.phase==="lobby"&&!s.publicRoom');
    const privateCode=await host.read("s.lobbyId"),crew=people.slice(1,4);
    for(let i=0;i<crew.length;i++){
      await field(crew[i],"Lobby code",privateCode);await click(crew[i],"Join lobby");await settled(host,i+2);
    }
    for(const p of crew)await settled(p,4);
    // Start in an invite-only room and keep the four real data channels
    // alive through a visibility change, job invite and return to free roam.
    await click(host,"Make public");
    for(const p of [host,...crew])await wait(p,'s.publicRoom&&s.names.size===4');
    await click(host,"Make invite-only");
    for(const p of [host,...crew])await wait(p,'!s.publicRoom&&s.names.size===4');
    assert.equal(await host.read("s.lobbyId"),privateCode);
    await click(host,"Offer Paper Route");
    for(const p of crew)await click(p,"Join Paper Route");
    await wait(host,'document.querySelector(".crew-board")?.innerText.includes("Player 3")');
    await wait(host,'document.querySelector(".crew-board")?.innerText.includes("Player 2")');
    await wait(host,button("Start Paper Route"));
    await host.read('document.querySelector(".pause-view").scrollTop=0');
    const dir=path.join(__dirname,"curb-wire-proof");fs.mkdirSync(dir,{recursive:true});
    const roomShot=await send("Page.captureScreenshot",{format:"jpeg",quality:90});
    fs.writeFileSync(path.join(dir,"meetup-crew.jpg"),Buffer.from(roomShot.data,"base64"));
    await click(host,"Start Paper Route");
    for(const p of crew)await click(p,"Back to crew job");
    const stops=new Set();
    for(const p of [host,...crew]){
      await wait(p,'document.getElementById("objectiveTag").textContent.includes("Paper Route")&&!s.local.paused');
      stops.add(await p.read('document.getElementById("objectiveText").textContent.split(" · ")[0]'));
    }
    assert.equal(stops.size,4,"The four drivers must receive individual routes");
    await menu(host);await click(host,"Cancel crew job");
    for(const p of crew){await wait(p,'!document.querySelector("#objectiveTag").textContent.includes("Paper Route")||document.getElementById("objective").hidden');await menu(p);}
    for(const p of [host,...crew])await settled(p,4);
    console.log("PASS four drivers kept the code and connections through privacy changes, joined Paper Route, received distinct GPS stops and returned to free roam.");
    for(const p of crew)await click(p,"Leave drive");
    await wait(host,'s.phase==="lobby"&&s.names.size===1&&s.links.size===0');
    assert.equal(await host.read("s.lobbyId"),privateCode);
    await click(host,"Return to city");
    await palma.borrow(host,wait);
    for(const p of crew)await click(p,"Rejoin room "+privateCode);
    for(const p of [host,...crew])await settled(p,4);
    await palma.check(host,crew[0],crew[1],{wait,click,menu});
    await sharedWorld.fourSeats(host,crew,{wait,click,menu});
    await require("./friend-circuit.cjs")(host,crew[0],crew[1],{wait,click});
    await sharedWorld.passengerShot(host,crew[2],crew[1],wait);
    await sharedWorld.shotgunCrash(host,crew[2],crew[1],wait,crew[0]);
    for(const p of crew)assert.equal(await p.read("unwanted"),0);
    await menu(host);await click(host,"Leave drive");
    for(const p of crew)await wait(p,'s.phase==="idle"&&!s.peers.size');
    assert.equal(await js("audioStarts+cursorRequests"),0);
    console.log("PASS three friends left an invite-only room, then rejoined its original code while the host was in free roam. Closing it at the host disconnected all guests.");
    await require("./friend-road-people.cjs")(people.slice(4,7),{wait,click,field,settled,menu});
    console.log("PASS eight named players shared seven real WebRTC guest links. Public discovery, quickplay, copied code, host rename, guest movement, refusing a ninth without losing its previous invite, slot reuse and independent saves all passed. The host reloaded and reopened its named public room under the same code. Zero audio starts and cursor requests.");
  }finally{for(const browserContextId of contexts)await send("Target.disposeBrowserContext",{browserContextId},"");}
};

// Runs on separate GitHub VMs in the preview workflow. Both sides derive the same
// ephemeral public directory, and discover the actual randomly generated game code there.
module.exports.cross=async function cross({js,tap,send}){
  const side=process.argv.at(-1);assert(["host","guest"].includes(side));assert(/^\d+$/.test(process.env.GITHUB_RUN_ID));
  const directory="sb-test-cross-"+process.env.GITHUB_RUN_ID+"-"+process.env.GITHUB_RUN_ATTEMPT;
  const code=Array.from(createHash("sha256").update(directory).digest().subarray(0,8),n=>"ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[n%32]).join("");
  await js(`BayFriendDirectory.id=${JSON.stringify(directory)};
    window.linkQA=[];window.peerQA=[];
    function inspect(ch,way){
      const record={way,label:ch.label,who:ch.peer,notice:ch.metadata?.t,ice:[],received:[],candidates:[]};linkQA.push(record);
      const watch=setInterval(async()=>{
        const pc=ch.peerConnection;if(!pc)return;
        const state=pc.iceConnectionState;if(record.ice.at(-1)!==state)record.ice.push(state);
        try{const all=[...(await pc.getStats()).values()];
          for(const r of all)if(r.type==="local-candidate"||r.type==="remote-candidate"){
            const key=[r.type,r.candidateType,r.protocol].join("/");if(!record.candidates.includes(key))record.candidates.push(key);
          }
        }catch{}
      },650);
      ch.on("close",()=>{clearInterval(watch);record.closed=true;});
      ch.on("error",e=>{record.error=e.type||e.message;});
      ch.on("data",m=>{const type=typeof m==="string"?JSON.parse(m).t:m.t;if(!record.received.includes(type))record.received.push(type);});
    }
    let wrappedPeer;Object.defineProperty(window,"Peer",{configurable:true,get:()=>wrappedPeer,set:P=>{
      wrappedPeer=class extends P{constructor(...args){
        if(${process.argv.includes("--discover-rooms")}&&args[0]===BayFriendDirectory.id){
          // This test's directory can receive signaling offers but has no viable ICE candidates.
          args[1]={...args[1],config:{...args[1].config,iceTransportPolicy:"relay",iceServers:[]}};
        }
        super(...args);const p={asked:args[0],opened:false,errors:[]};
        peerQA.push(p);this.on("open",id=>{p.opened=true;});this.on("error",e=>{p.errors.push(e.type);});this.on("connection",ch=>inspect(ch,"in"));}
        connect(...args){const ch=super.connect(...args);inspect(ch,"out");return ch;}};}});
    for(const k of ["browse","lobby","tick"]){const f=BayFriendDrive.Session.prototype[k];
      BayFriendDrive.Session.prototype[k]=function(...args){window.sessionQA=this;return f.apply(this,args);};}
    const read=BayFriendDrive.Session.prototype.receive;window.travelQA=new Map();
    BayFriendDrive.Session.prototype.receive=function(...args){
      const result=read.apply(this,args);
      for(const [id,p] of this.peers){if(p.kind!=="foot")continue;
        let start=travelQA.get(id);if(!start){start={x:p.x,z:p.z,metres:0};travelQA.set(id,start);}
        start.metres=Math.max(start.metres,Math.hypot(start.x-p.x,start.z-p.z));}
      return result;
    };true`);
  const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  async function wait(expr,ms=35000){
    const end=Date.now()+ms;
    while(Date.now()<end){if(await js("Boolean("+expr+")"))return;await pause(120);}
    throw Error("Cross-run "+side+" waiting for "+expr+" "+await js(`JSON.stringify({phase:window.sessionQA?.phase,
      status:window.sessionQA?.message,listed:window.sessionQA?.directory?.listed,members:[...(window.sessionQA?.names||[])],
      travel:[...travelQA],screen:document.querySelector("#panelBody")?.innerText.slice(0,270)})`));
  }
  const choice=t=>'[...document.querySelectorAll("#panelBody button")].find(b=>!b.disabled&&b.textContent.includes('+JSON.stringify(t)+'))';
  async function click(label){const sel=choice(label);await wait(sel);await js(sel+".click()");}
  async function name(label,value,button){
    await js('document.querySelector('+JSON.stringify('textarea[aria-label="'+label+'"]')+').value='+JSON.stringify(value));await click(button);
  }
  async function open(){await tap("KeyJ");await wait('document.querySelector("#pause-tab-multiplayer")');await js('document.querySelector("#pause-tab-multiplayer").click()');}
  async function move(){
    await click("Return to city");
    const w={code:"KeyW",key:"w",windowsVirtualKeyCode:87};
    await send("Input.dispatchKeyEvent",{type:"keyDown",...w});try{await pause(1400);}finally{await send("Input.dispatchKeyEvent",{type:"keyUp",...w});}
    await open();
  }
  async function stats(){
    await js(`const link=Object.values(sessionQA.broker.connections).flat().find(c=>c.label==="sundown-drive-v1"&&c.open);
      link.peerConnection.getStats().then(rows=>{
        const stats=[...rows.values()],id=stats.find(r=>r.type==="transport")?.selectedCandidatePairId;
        const pair=rows.get(id)||stats.find(r=>r.type==="candidate-pair"&&r.state==="succeeded"&&r.nominated);
        window.iceQA={service:sessionQA.broker.options.host,state:link.peerConnection.connectionState,
          protocol:rows.get(pair?.localCandidateId)?.protocol,local:rows.get(pair?.localCandidateId)?.candidateType,
          remote:rows.get(pair?.remoteCandidateId)?.candidateType};
      });true`);
    await wait("window.iceQA?.state==='connected'");const result=await js("iceQA");
    assert.equal(result.service,"0.peerjs.com");return result;
  }
  if(side==="host")await js(`localStorage.setItem("sundownBay.recentDrive.v1",JSON.stringify({code:${JSON.stringify(code)},role:"host",at:Date.now()}));
    localStorage.setItem("sundownBay.hostRoom.v2",JSON.stringify({code:${JSON.stringify(code)},public:true,name:"Cross-run signal check"}));true`);
  await open();
  await name("Driver name",side==="host"?"Cross-run host":"Cross-run guest","Save driver name");
  try{
    if(process.argv.includes("--discover-rooms")){
      if(side==="host"){
        await click("Reopen room "+code);await wait("sessionQA.directory?.listed",50000);
        console.log("PASS public host published its room",code);
        const end=Date.now()+130000;
        while(Date.now()<end&&!await js('linkQA.some(c=>c.label==="sundown-drive-v1"&&c.received.includes("hello"))'))await pause(500);
        await pause(2500);
      }else{
        const row=choice("Cross-run signal check · 1/8 · "+code);
        await wait(row,100000);
        assert(await js('linkQA.some(c=>c.way==="in"&&c.label==="sundown-rooms-v1-notice"&&c.notice==="rooms")'),
          "The guest must receive the public list as a signaling reply while the index data channel is blocked");
        console.log("PASS a physically separate runner saw the host's name and code in the open public Multiplayer tab",code);
        await js(row+".click()");
        await wait('sessionQA.names.get("host")==="Cross-run host"||sessionQA.lastFailedLobby==='+JSON.stringify(code),40000);
        if(await js('sessionQA.names.get("host")==="Cross-run host"')){
          console.log("PASS the separate runner also joined the public room",JSON.stringify(await stats()));
        }else{
          console.log("NETWORK public room was visible; gameplay link to the other VM did not open.",await js("sessionQA.message"));
        }
      }
      assert.equal(await js("audioStarts+cursorRequests"),0);
      return;
    }
    if(side==="host"){
      await click("Reopen room "+code);await wait("sessionQA.directory?.listed",50000);
      await wait('sessionQA.names.get("guest1")==="Cross-run guest"',150000);
      const network=await stats();
      await wait('travelQA.get("guest1")?.metres>1.1',80000);await move();
      await name("Room name","Motion confirmed","Rename room");
      await wait('sessionQA.names.get("guest1")==="Motion received"',65000);
      console.log("PASS cross-run host and guest physical movement through the public PeerJS service",JSON.stringify(network));
      await click("Leave drive");
    }else{
      let row;const end=Date.now()+63000;
      while(!row&&Date.now()<end){
        await click("Browse public rooms");await wait('sessionQA.phase==="idle"',20000);
        row=await js('sessionQA.rows?.find(r=>r.name==="Cross-run signal check")');
        if(!row)await pause(1200);
      }
      if(row)await click("Cross-run signal check");
      else{
        console.log("PERF cross-run directory status",await js("sessionQA.message"),directory);
        await js('document.querySelector("textarea[aria-label=\'Lobby code\']").value='+JSON.stringify(code));await click("Join lobby");
      }
      await wait('sessionQA.phase==="connected"&&sessionQA.names.get("host")==="Cross-run host"',45000);
      const network=await stats();await move();await wait('travelQA.get("host")?.metres>1.1',80000);
      await wait('sessionQA.roomName==="Motion confirmed"');await name("Driver name","Motion received","Save driver name");
      await wait('sessionQA.phase==="idle"');console.log("PASS cross-run data channel, movement from a physically separate runner and host closure",JSON.stringify(network));
      assert(row,"Direct code worked; the public directory must also return the room");
    }
    assert.equal(await js("audioStarts+cursorRequests"),0);
  }finally{
    console.log("PERF cross-run signaling",side,directory,JSON.stringify(await js("peerQA.slice(-8)")));
    for(const link of await js("linkQA.slice(-8)"))console.log("PERF cross-run transport",side,JSON.stringify(link));
    await js('window.sessionQA?.close();true');
  }
};
