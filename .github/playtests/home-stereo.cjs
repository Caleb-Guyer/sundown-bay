const assert=require("node:assert/strict");

module.exports=async function homeStereo({js,key,tap,verify,boot,quiet,snap,data,mode,
  lead,other,home,location,inside,leave,door,panel,pressLabel,useAt,empty}){
  const spot=location(home),room=JSON.stringify(home),shelf=data+".homeTapes["+room+"]";
  const letter=shelf+".letter",partner=lead==="guest"?"Frankie":"the Marlin driver";
  const setFeet=async source=>js(`{const p=${source};Object.assign(q.h,{x:p.x,z:p.z,y:q.ground(p.x,p.z),yaw:p.yaw||0});}`);
  async function atDeck(){
    await useAt(await js("BayHomeRooms.deck("+room+")"),"KeyG");await verify(panel("home-deck"));
  }
  async function enter(){
    await door(home);await pressLabel("Go inside");await inside(home);
  }
  async function switchTo(next){
    await tap("KeyY");
    await verify("q.radar?.player.lead==="+JSON.stringify(next)+" && !/Second Unit|Pulling over/.test(document.querySelector('#context').innerText)");
  }
  const playing="!document.querySelector('#objective').hidden&&document.querySelector('#objectiveTag').textContent==='Dead Air'";
  await boot(`{const s=${data};s.wallet=1200;
    localStorage.setItem('sundownBay.v1',JSON.stringify(s));
    localStorage.setItem('sundownBay.secondUnit.v1',JSON.stringify({met:true,lead:${JSON.stringify(lead)},
      guest:{x:151,z:-27,yaw:0},frankie:{x:140,z:-26,yaw:0}}));}`);
  await verify("q.h&&q.radar?.player.lead==="+JSON.stringify(lead));
  await door(home);await pressLabel("Buy the property");await inside(home);await leave(home);

  await setFeet("({x:7.1,z:65.05})");
  await verify("/Nia.*master tape/i.test(document.querySelector('#context').innerText)");
  await tap("KeyF");await verify(playing+"&&/DJ/.test(document.querySelector('#objectiveText').textContent)");
  await setFeet(spot);await verify("/Unlock/.test(document.querySelector('#context').innerText)");
  await tap("KeyF");await inside(home);await boot();await inside(home);
  assert.equal(await js(data+".deadAir.rev%2"),1);
  await atDeck();await pressLabel("Maple Leaf Rag");await verify(empty+"&&"+shelf+".side===2");
  await atDeck();await pressLabel("Leave a cassette for "+partner);await verify(letter+"?.stage==='left'");
  await leave(home);await verify(playing+"&&/pier/i.test(q.radar?.target?.name||'')");
  const wallet=await js(data+".wallet");
  await setFeet("({x:140.1,z:139.04})");await verify(data+".wallet==="+(wallet+185)+"&&!("+playing+")");

  await switchTo(other);await enter();await atDeck();await snap("cassette-letter");
  await pressLabel("Take the cassette");await verify(letter+"?.stage==='pocket'");await leave(home);
  // Stage a parked coupe on the airport straight. The door, cassette controls,
  // acceleration, 55 metres of travel and stop all run through the game's inputs.
  await verify("q.fleet?.some(v=>v.garageKey==='coupe@149.00,-22.80')");
  await js(`{const v=q.tapeCar=q.fleet.find(v=>v.garageKey==='coupe@149.00,-22.80');
    Object.assign(v,{x:39,z:-230,yaw:Math.PI/2,path:null,used:true});BayDriving.settle(v);
    const p=BayDriving.world(v,-1.5,-.2);Object.assign(q.h,p,{y:q.ground(p.x,p.z),yaw:v.yaw});}`);
  await tap("KeyE");await verify("q.radar?.player.driving && !q.tapeCar.doorAngle");
  await key("keyDown","KeyR",8);await key("keyUp","KeyR",8);
  await verify(letter+"?.loaded?.key===q.tapeCar.garageKey&&q.tapeCar.recordIndex===2");
  await key("keyDown","KeyW");
  try{await verify(letter+"?.stage==='heard'",25000);}finally{await key("keyUp","KeyW");}
  assert(await js("q.tapeCar.x>93"));
  await key("keyDown","Space");
  try{await verify("Math.abs(q.tapeCar.speed)<.25",10000);}finally{await key("keyUp","Space");}
  await tap("KeyE");await verify("q.radar && !q.radar.streetCar");
  await enter();await atDeck();await pressLabel("Write on the sleeve");await verify(letter+"?.stage==='returned'");
  await leave(home);await switchTo(lead);await enter();await atDeck();
  await verify(panel("home-deck")+".innerText.includes("+JSON.stringify(other==="frankie"?"past the cinema":"Marlin piano")+")");
  await snap("cassette-return");await pressLabel("Keep the note");await verify(letter+"===null&&"+shelf+".kept?.side===2");
  await boot();await inside(home);assert.equal(await js(shelf+".kept.by"),other);
  await quiet();console.log("PASS",mode,"both drivers exchanged the recorded rag, took a 55-metre drive and kept the returned sleeve. Dead Air survived a stop and reload at home. Zero audio starts and pointer requests.");
};
