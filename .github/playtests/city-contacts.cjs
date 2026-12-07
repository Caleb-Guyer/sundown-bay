const assert = require("node:assert/strict");

// Position one existing traffic car on a short crossing beside the contact.
// The normal traffic, bumper and recovery updates handle the encounter.
function passContact(q, person) {
  const car = q.fleet.find(v => v.canalTraffic && !v.freightRun && v.path && !v.wrecked);
  if (!car) throw Error("No ambient Canal Road car");
  const saved = {...car};
  q.clearCrossing = () => {
    for (const k of Object.keys(car)) if (!Object.hasOwn(saved, k)) delete car[k];
    Object.assign(car, saved);
  };
  const yaw = Math.atan2(q.h.z-person.z, -(q.h.x-person.x));
  const ux = Math.sin(yaw), uz = Math.cos(yaw);
  // The car's passenger side passes the contact, away from the customer's seat.
  const offset = bayCarLayout(car.kind).track + .08;
  const x = person.x + uz*offset, z = person.z - ux*offset;
  const front = bayCarLayout(car.kind).halfLength + .20;
  Object.assign(car, {x:x-ux*front,z:z-uz*front,yaw,speed:17,wait:0,corner:1,
    path:[{x:x-ux*12,z:z-uz*12},{x:x+ux*12,z:z+uz*12}],finiteRoute:true,finiteYaw:yaw});
}

module.exports = async function checkContacts({js,key,tap,verify,boot,quiet,snap,mode,data}) {
  const panel = "document.querySelector('#panel[data-screen=sols-chair]:not([hidden])')";
  const cuts = "JSON.parse(localStorage.getItem('sundownBay.barber.v1')||'{}')";
  const haircut = 'BaySolsChair.service.current';
  const noHeat = "document.querySelector('#stars').getAttribute('aria-label')==='No heat'";
  await boot(`{const s=${data};s.wallet=120;s.civic={bookings:0};s.barberBook={rev:0,styles:{guest:0,frankie:0}};localStorage.setItem("sundownBay.v1",JSON.stringify(s));
    localStorage.removeItem("sundownBay.barber.v1");}`);
  await verify("q.h&&q.fleet");
  await js(`q.passContact=(${passContact.toString()});
    const look=BayCamera.prototype.update;BayCamera.prototype.update=function(){q.rig=this;return look.apply(this,arguments);};
    q.place=(p)=>Object.assign(q.h,{x:p.x,z:p.z,y:q.ground(p.x,p.z)});
    q.chairSide={x:BaySolsChair.chair.x-.75,z:BaySolsChair.chair.z+.18};
    q.place(q.chairSide);true`);
  if(mode==="street"){await verify("!!q.rig");await js("q.rig.reset(q.h,2.15);true");}
  const buy = "Array.from("+panel+".querySelectorAll('button')).find(b=>b.textContent.includes('Copper curls'))";
  async function startCut(){
    await verify("document.querySelector('#context').innerText.includes('Take the barber’s chair')");
    await tap("KeyF");await verify(panel);await verify(buy);await js(buy+".click()");await verify(haircut);
  }
  await startCut();
  const cuttingLine="document.querySelector('#speech:not([hidden]) strong')?.textContent==='Sol'&&document.querySelector('#speech span').textContent==='Chin up a finger. That’s it.'";
  await verify(haircut+".age>.95&&"+cuttingLine);
  await js("q.passContact(q,BaySolsChair.sol);true");
  try {await verify("BaySolsChair.sol.down&&!"+haircut,5000);}
  finally {await js("q.clearCrossing();true");}
  await verify(noHeat);await js("q.place(q.chairSide);true");
  await verify("document.querySelector('#context').innerText.includes('Chair closed')");
  assert.equal(await js(cuttingLine),false,"Sol's interrupted working line must clear as soon as his chair closes");
  await tap("KeyF");assert(!await js("!!"+panel));
  assert.equal(await js(data+".wallet"),120);assert.equal(await js(data+".barberBook.styles.guest"),0);
  await snap("chair-closed");
  await verify("BaySolsChair.sol.down?.dead&&BaySolsChair.sol.down.age>=33",85000);
  await tap("KeyF");assert(!await js("!!"+panel));await snap("chair-still-closed");
  await js("q.place({x:-143,z:126});true");await verify("!BaySolsChair.sol.down",75000);
  await js("q.place(q.chairSide);true");
  await startCut();await verify(haircut+".age>1.2");await snap("chair-working");
  await verify(cuts+".guest===2&&"+data+".wallet===100");
  await verify("!"+haircut);await boot();await verify("!!q.h");
  assert.equal(await js(cuts+".guest"),2);assert.equal(await js(data+".wallet"),100);
  await quiet();console.log("PASS",mode,"met Sol, interrupted a haircut with ambient traffic, found the shop closed, returned to his chair and paid $20 once. The cut survived reload.");

  const edition=mode==="street"?"print":"live",who=mode==="street"?"dalia":"mara";
  const record="JSON.parse(localStorage.getItem(BayPublicRecord.key))";
  await boot(`{const s=${data};s.edition="${edition}";localStorage.setItem("sundownBay.v1",JSON.stringify(s));
    localStorage.setItem("sundownBay.publicRecord.v1",JSON.stringify({intro:true,stage:"return",route:"${edition}",morning:{luis:"aboard",second:21604}}));}`);
  await verify("q.h&&q.fleet");
  await js(`q.gate=BayPublicRecord.spots.gate;q.place=p=>Object.assign(q.h,{x:p.x,z:p.z,y:q.ground(p.x,p.z)});
    q.place(q.gate);q.passContact=(${passContact.toString()});
    const bumper=BayStreetAction.Action.prototype.bumper;BayStreetAction.Action.prototype.bumper=function(){
      const hits=bumper.apply(this,arguments);if(hits)q.fallen=[...this.lastFalls];return hits;};true`);
  const film="document.querySelector('#chapterFilm')",line="document.querySelector('#chapterLine').textContent";
  await tap("KeyF");await verify("!"+film+".hidden&&"+line+".includes('sweep A / D')");
  await tap("Escape");await verify(film+".hidden");
  const point=who==="dalia"?"{x:q.gate.x+1.15,z:q.gate.z+1.44}":"{x:q.gate.x+1.12,z:q.gate.z-1.46}";
  const identity=who==="dalia"?"dalia-cruz":"mara";
  await js("q.passContact(q,"+point+");true");
  try {
    const hit="q.fallen?.find(p=>p.down?.appearance?.id==="+JSON.stringify(identity)+")";
    await verify(hit,5000);await js("q.witness="+hit+";true");
  }
  finally {await js("q.clearCrossing();true");}
  await verify(noHeat);await tap("KeyF");
  const note="document.querySelector('#panel[data-screen=gate-note]:not([hidden])')";
  await verify(note+"&&"+record+".gateNote==="+JSON.stringify(who));
  assert.equal(await js("document.querySelector('#panelTitle').textContent"),"Lot 14 timetable");
  assert.equal(await js(record+".stage"),"return");assert.equal(await js(record+".credit"),"");await snap("lot-note");
  await tap("Escape");await verify("!"+note);
  await js("q.place({x:84.17,z:-60.77});true");
  await verify("!q.witness.down",75000);
  await js("q.place(q.gate);true");await tap("KeyF");await verify("!"+film+".hidden&&"+line+".includes('sweep A / D')");
  await key("keyDown","Space");await key("keyDown","KeyD");
  try{await verify(line+".includes('Who gets the credit')");}
  finally{await key("keyUp","KeyD");await key("keyUp","Space");}
  await snap("lot-credit");await tap(mode==="street"?"Digit1":"Digit2");
  const credited=mode==="street"?"signed":"crew";
  await verify(record+".stage==='filed'&&"+record+".credit==="+JSON.stringify(credited));
  await verify(line+".includes('stub')");
  await boot();assert.equal(await js(record+".route"),edition);assert.equal(await js(record+".credit"),credited);
  await quiet();console.log("PASS",mode,who,"interrupted at Lot 14; read the unattended note, returned after recovery, made the rubbing and retained",credited,"credit after reload.");
  if(mode==="street")await checkMeli({js,tap,verify,boot,quiet,snap,data});
};

async function checkMeli({js,tap,verify,boot,quiet,snap,data}){
  const loose=data+".pockets.entries.meli",wallet=data+".wallet";
  const panel="document.querySelector('#panel[data-screen=pocket-find]:not([hidden])')";
  await boot(`{const s=${data};s.wallet=100;s.pockets={rev:0,entries:{}};localStorage.setItem("sundownBay.v1",JSON.stringify(s));}`);
  async function findMeli(){
    await js(`const scan=BayNeighbors.Block.prototype.step;BayNeighbors.Block.prototype.step=function(){
      q.locals=this;return scan.apply(this,arguments);};
      q.place=p=>Object.assign(q.h,{x:p.x,z:p.z,y:q.ground(p.x,p.z)});
      q.approach=()=>{const m=q.locals.byId("meli");q.place({x:m.x-.72,z:m.z});};true`);
    await verify("q.h&&q.locals?.byId('meli')");await js("q.approach();true");
  }
  async function give(code,phase,balance){
    await js("q.approach();true");await tap("KeyN");await verify("q.locals.chat?.p.neighbor.id==='meli'");await tap(code);
    await verify(loose+".phase==="+JSON.stringify(phase)+"&&"+wallet+"==="+balance);
  }
  await findMeli();await tap("KeyN");await verify(loose+"?.phase==='ground'");
  await js("q.place("+loose+");true");await tap("KeyF");
  await verify(panel+"&&"+loose+".phase==='held'&&"+loose+".lead==='guest'");
  assert((await js(panel+".querySelector('canvas').getAttribute('aria-label')")).includes("Two sisters at the tape"));
  await snap("meli-photo");await tap("Escape");await verify("!"+panel);
  // Both outcomes begin with the same wallet that the player actually picked up.
  await js("sessionStorage.setItem('playtest-held-wallet',localStorage.getItem('sundownBay.v1'));true");
  await give("Digit1","whole",100);
  await boot();assert.equal(await js(loose+".phase"),"whole");
  await boot("localStorage.setItem('sundownBay.v1',sessionStorage.getItem('playtest-held-wallet'));");
  await findMeli();await give("Digit2","short",118);await boot();await findMeli();
  await give("Digit1","whole",100);await boot();
  assert.equal(await js(wallet),100);assert.equal(await js(loose+".phase"),"whole");await quiet();
  console.log("PASS Street: Meli dropped her wallet. Picked it up, inspected her finish-line photo, returned it full, and on the alternate save returned the photo, kept $18 and repaid the shortage.");
}

module.exports.passContact = passContact;
