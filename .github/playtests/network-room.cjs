// Four independent Linux network namespaces, each with its own copy of Chrome.
// Files under the private job directory carry the spoken code and test barriers.
// Player positions and game state travel over the game's regular RTC channels.
const assert=require("node:assert/strict");
const fs=require("node:fs/promises");
const path=require("node:path");
const {observe}=require("./friend-world-rooms.cjs");
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
module.exports=async function networkRoom({js,key,tap}){
  const side=Number(process.env.BAY_LAN_SIDE),mode=process.env.BAY_LAN_MODE,dir=process.env.BAY_LAN_DIR;
  assert(side>=0&&side<=3&&["direct","relay"].includes(mode)&&dir);
  const flag=name=>path.join(dir,name);
  async function mark(name,value="ok"){await fs.writeFile(flag(name+".tmp"),String(value));await fs.rename(flag(name+".tmp"),flag(name));}
  async function readMark(name,ms=105000){
    const end=Date.now()+ms;while(Date.now()<end){try{return await fs.readFile(flag(name),"utf8");}catch(e){if(e.code!=="ENOENT")throw e;}await sleep(120);}
    throw Error("Player "+side+" timed out at "+name);
  }
  async function wait(expr,ms=30000){
    const end=Date.now()+ms;while(Date.now()<end){if(await js("Boolean("+expr+")"))return;await sleep(110);}
    throw Error("Player "+side+" waiting for "+expr+" "+JSON.stringify(await js("({phase:window.s?.phase,status:window.s?.message,local:window.s?.local,roster:[...(window.s?.names||[])],peers:[...(window.s?.peers||[])].map(([id,p])=>[id,p.kind,p.seat]),panel:document.querySelector('#panelBody')?.innerText.slice(0,180)})")));
  }
  const button=name=>'[...document.querySelectorAll("#panelBody button")].find(b=>!b.disabled&&b.textContent.includes('+JSON.stringify(name)+'))';
  async function click(name){const expr=button(name);await wait(expr);await js(expr+".click()");}
  async function field(label,value){await js('document.querySelector('+JSON.stringify('textarea[aria-label="'+label+'"]')+').value='+JSON.stringify(value));}
  async function panel(){await tap("KeyJ");await wait('document.querySelector("#pause-tab-settings")');await js('document.querySelector("#pause-tab-settings").click()');await click("Play with a friend");}
  async function roomTitle(name){await field("Room name",name);await click("Rename room");}
  async function join(code){await field("Lobby code",code);await click("Join lobby");await wait('s.phase==="connected"&&s.isShared&&s.names.get("host")==="Driver 0"');}
  async function selected(){
    await js("window.routePairs=null;Promise.all(Object.values(s.broker.connections).flat().filter(c=>c.open&&c.label==='sundown-drive-v1').map(async c=>{const rows=await c.peerConnection.getStats(),all=[...rows.values()],id=all.find(r=>r.type==='transport')?.selectedCandidatePairId,pair=rows.get(id)||all.find(r=>r.type==='candidate-pair'&&r.state==='succeeded'&&r.nominated),local=rows.get(pair?.localCandidateId),remote=rows.get(pair?.remoteCandidateId);return {local:local?.candidateType,remote:remote?.candidateType,protocol:local?.protocol};})).then(r=>window.routePairs=r);true");
    await wait("window.routePairs?.length==="+(side?1:3));
    const pairs=await js("routePairs");for(const p of pairs){
      assert(p.local&&p.remote,JSON.stringify(p));
      if(mode==="relay")assert(p.local==="relay"||p.remote==="relay",JSON.stringify(p));
      else assert(p.local!=="relay"&&p.remote!=="relay",JSON.stringify(p));
    }
    assert.equal(await js("s.broker.options.host"),"0.peerjs.com");
    console.log("PASS selected "+mode+" WebRTC pairs for network "+side,JSON.stringify(pairs));
  }
  await js('BayFriendDirectory.id='+JSON.stringify("sb-network-"+mode+"-"+process.env.GITHUB_RUN_ID+"-"+process.env.GITHUB_RUN_ATTEMPT)+';'+observe+';for(const name of ["tick","lobby","browse","rename"]){const fn=BayFriendDrive.Session.prototype[name];BayFriendDrive.Session.prototype[name]=function(...a){window.s=this;return fn.apply(this,a);};}true');
  if(mode==="relay"){
    const server={urls:"turn:10.203.5.2:3478",username:"room-test",credential:process.env.BAY_LAN_TURN};assert(server.credential);
    // Replace only the vendor ICE server list with this job's private TURN.
    // Chrome still gathers ordinary direct candidates and negotiates normally.
    await js('let P;Object.defineProperty(window,"Peer",{configurable:true,get:()=>P,set:v=>{P=v;window.peerjs.util.defaultConfig.iceServers='+JSON.stringify([server])+';}});true');
  }
  await panel();await field("Driver name","Driver "+side);await click("Save driver name");
  try{
    if(!side){
      await click("Create lobby");await wait('s.phase==="lobby"');await roomTitle("Back lot");await mark("private-code",await js("s.lobbyId"));
      await wait("s.names.size===4",90000);await roomTitle("Back lot, closing");
      for(const i of [1,2,3])await readMark("private-saw-"+i);
      await wait('s.phase==="lobby"&&s.names.size===1&&s.links.size===0');
      const original=await readMark("private-code");assert.equal(await js("s.lobbyId"),original);
      await click("Return to city");await mark("private-open");
      await wait('s.names.size===4');await selected();await panel();await click("Leave drive");
      await click("Create public room");await wait("s.directory?.listed",45000);await roomTitle("Portside after work");await mark("public-code",await js("s.lobbyId"));
      await wait("s.names.size===4",95000);
      const edit='document.querySelector(\'textarea[aria-label="Room name"]\')';
      await js(edit+'.focus();'+edit+'.value="Last ferry";'+edit+'.setSelectionRange(2,6);true');
      await mark("editing-name");await wait('s.names.get("guest3")==="Quay driver"');
      assert.deepEqual(await js('['+edit+'.value,'+edit+'===document.activeElement,'+edit+'.selectionStart,'+edit+'.selectionEnd]'),["Last ferry",true,2,6]);
      await click("Rename room");await wait('s.roomName==="Last ferry"');
    }else{
      const code=await readMark("private-code");if(side>1)await readMark("private-joined-"+(side-1));
      if(side===1){await click("Browse public rooms");await wait('s.phase==="idle"&&Array.isArray(s.rows)');assert(!(await js("s.rows.length")));}
      await join(code);await wait('s.localId==="guest'+side+'"');await mark("private-joined-"+side);
      await wait('s.roomName==="Back lot, closing"');await click("Leave drive");await wait('s.phase==="idle"');
      await mark("private-saw-"+side);await readMark("private-open");
      await click("Rejoin room "+code);await wait('s.phase==="connected"&&s.roomName==="Back lot, closing"');
      await wait('s.phase==="idle"');
      const pub=await readMark("public-code");if(side>1)await readMark("public-joined-"+(side-1));
      await click("Browse public rooms");await wait("s.rows?.some(r=>r.code==="+JSON.stringify(pub)+'&&r.name==="Portside after work")');
      await join(pub);await wait('s.localId==="guest'+side+'"');await mark("public-joined-"+side);
      if(side===3){await readMark("editing-name");await field("Driver name","Quay driver");await click("Save driver name");}
      await wait('s.roomName==="Last ferry"');
    }
    await wait("s.names.size===4");await selected();await click("Return to city");await wait('sharedFleet.live&&s.local?.kind==="foot"&&!s.local.paused');
    await mark("ready-"+side);
    const v='sharedFleet.vehicles.get("coupe@149.00,-22.80")';
    if(!side){
      for(const i of [1,2,3])await readMark("ready-"+i);
      await wait('s.peers.get("guest1")?.kind==="foot"&&s.peers.get("guest2")?.kind==="foot"');
      await js("(()=>{const v="+v+",p=[s.peers.get('guest1'),s.peers.get('guest2')];if(p.some(q=>Math.hypot(q.x-v.x,q.z-v.z)>4.9)){BayDriving.settle(v);v.x=(p[0].x+p[1].x)/2-1.7;v.z=(p[0].z+p[1].z)/2+.5;}return true;})()");
      await mark("ready-to-board");
    }
    await readMark("ready-to-board");
    if(side===1){
      await wait('Math.hypot(s.local.x-'+v+'.x,s.local.z-'+v+'.z)<5.05');await tap("KeyE");await wait('s.local?.seat==="driver"');
    }
    if(side===2){
      await wait('sharedFleet.occupant('+v+',"driver")==="guest1"');await tap("KeyE");await wait('s.local?.seat==="passenger"');
    }
    await wait('sharedFleet.occupant('+v+',"driver")==="guest1"&&sharedFleet.occupant('+v+',"passenger")==="guest2"');
    if(side===1||side===2){
      await tap("KeyJ");await wait('document.querySelector(".atlas-county")');
      const place=side===1?"quarry-sheds":"ridge-lookout";
      await js(`(()=>{const menu=document.querySelector(".atlas-county");menu.value=${JSON.stringify(place)};menu.dispatchEvent(new Event("change"));return true;})()`);
      const route='document.querySelector(".atlas-location [role=status]")?.textContent';
      if(side===2){
        await wait(route+'?.includes("Driver’s GPS · Old Quarry")');
        const suggest=`document.querySelector('button[aria-label="Suggest stop to driver"]')`;
        await wait(suggest);await js(suggest+'.click()');
        await wait(route+'?.includes("Driver’s GPS · Lantern Ridge")');
        await mark("rider-got-route");
      }else{
        const accept=`document.querySelector('button[aria-label="Take passenger’s route"]')`;
        await wait(accept+'?.textContent.includes("Lantern Ridge")');
        assert((await js(route)).includes("Waypoint · Old Quarry"));
        await js(accept+'.click()');await readMark("rider-got-route");
      }
      await tap("KeyJ");await wait('document.querySelector("#panel").hidden');
    }else{
      await readMark("rider-got-route");
      assert(!await js('sharedFleet.receivedRoute||sharedFleet.stopRequest'),"Only the occupied front seats get directions");
    }
    const start=await js("({x:"+v+".x,z:"+v+".z})"),distance="Math.hypot("+v+".x-"+JSON.stringify(start.x)+","+v+".z-("+JSON.stringify(start.z)+"))";
    await mark("in-car-"+side);
    if(side===1){
      for(const i of [0,2,3])await readMark("in-car-"+i);
      await key("keyDown","KeyW");try{await wait(distance+">4");}finally{await key("keyUp","KeyW");}
      await key("keyDown","Space");try{await wait("Math.abs("+v+".speed)<2");}finally{await key("keyUp","Space");}
    }
    await wait(distance+">2");await mark("ride-seen-"+side);
    if(side===3){
      for(const i of [0,1,2])await readMark("ride-seen-"+i);
      await js('window.originalSend=s.send;s.send=function(p){return originalSend.call(this,p.t==="p"?{...p,wanted:5}:p);};true');
    }
    await wait("[...sharedFleet.vehicles.keys()].some(id=>id.startsWith('unit:'))&&sharedFleet.env.response().some(r=>r[1]==='air')",45000);
    const ids=await js("[...sharedFleet.vehicles.keys()].filter(id=>id.startsWith('unit:')).sort()");
    if(!side)await mark("first-police",ids[0]);const unit=await readMark("first-police");
    await wait("sharedFleet.vehicles.has("+JSON.stringify(unit)+")");assert.equal(await js("audioStarts+cursorRequests"),0);await mark("done-"+side);
    if(!side){for(const i of [1,2,3])await readMark("done-"+i);await panel();await click("Leave drive");}
    else{await wait('s.phase==="idle"');}
    console.log("PASS "+mode+" four network stacks, typed private and public rooms, rejoin, rename, roster, passenger suggested a stop and received the accepted route, shared car, common patrol "+unit+" and helicopter. Muted.");
  }finally{await js('window.s?.close();true');}
};
