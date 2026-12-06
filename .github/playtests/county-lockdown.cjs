const assert=require("node:assert/strict");
module.exports=async function countyLockdown({js,tap,send,key,waitFor,mode}){
  const tab=async()=>{
    for(const type of ["keyDown","keyUp"])await send("Input.dispatchKeyEvent",{type,key:"Tab",code:"Tab",windowsVirtualKeyCode:9});
  };
  // The companion and warrant visits start independently with the same saved player.
  const originalSave=await js("Object.entries(localStorage)");
  await require("./partner-drive.cjs")({js,tap,send,waitFor,mode,afterBoarding:async()=>{
    await require("./companion-cover.cjs")({js,tap,waitFor,tab,mode});
  }});
  const restore=await send("Page.addScriptToEvaluateOnNewDocument",{source:`localStorage.clear();for(const [key,value] of ${JSON.stringify(originalSave)})localStorage.setItem(key,value);`});
  await send("Page.reload");await waitFor("!window.crew&&document.readyState==='complete'&&typeof BayStreetAction==='object'");
  await send("Page.removeScriptToEvaluateOnNewDocument",{identifier:restore.identifier});
  await js("document.querySelector('#play').click()");
  // The starting curb can put an obstacle five metres in front of the player.
  // One slow display frame can then contain the entire flight. Use the open beach.
  await js(`window.lockdownTest={moved:false,burst:false};const q=lockdownTest;
    const attend=BaySoftSand.Beach.prototype.attend;BaySoftSand.Beach.prototype.attend=function(dt,t,h,floor){
      q.hero=h;q.floor=floor;return attend.apply(this,arguments);};
    const camera=BayCamera.prototype.update;BayCamera.prototype.update=function(){q.camera=this;return camera.apply(this,arguments);};
    const advance=BayStreetAction.Action.prototype.advanceRockets;
    BayStreetAction.Action.prototype.advanceRockets=function(dt,impact){
      q.duration=this.rockets[0]?.duration;q.frame=dt;
      const result=advance.call(this,dt,r=>{q.burst=true;return impact(r);});
      if(this.rockets.some(r=>r.progress>0&&r.progress<1))q.moved=true;
      return result;
    };true`);
  await waitFor("lockdownTest.hero&&lockdownTest.camera");
  await js("Object.assign(q.hero,{x:184,z:68,y:q.floor(184,68),yaw:Math.PI/2});q.camera.reset(q.hero,Math.PI/2);true");
  await tab();await waitFor("document.querySelector('#panel[data-screen=weapon-wheel] .weapon-dial button:last-child')");
  assert.equal(await js("document.querySelectorAll('.weapon-dial button').length"),5);
  await js("document.querySelectorAll('.weapon-dial button')[3].click()");
  await waitFor("document.querySelector('#streetWeapon').textContent.includes('Sniper rifle')");
  await tab();await tap("Digit4");await waitFor("document.querySelector('#streetWeapon').textContent.includes('RPG')");
  await tap("Space");
  try{await waitFor("lockdownTest.moved&&lockdownTest.burst");}catch(e){
    throw Error(e.message+"\n"+JSON.stringify(await js("({moved:q.moved,burst:q.burst,duration:q.duration,dt:q.frame,weapon:document.querySelector('#streetWeapon').textContent})")));
  }
  // Resume a saved countywide warrant. The in-memory street suite earns it through incidents.
  await js("localStorage.setItem('sundownBay.countyWarrant.v1','issued')");
  const funds=await send("Page.addScriptToEvaluateOnNewDocument",{source:`{
    const s=JSON.parse(localStorage.getItem("sundownBay.v1")||"{}");s.wallet=500;
    s.releaseCopy={kind:"release",number:1,stars:2,street:"Ocean Drive",fine:65,minute:420,day:1};
    localStorage.setItem("sundownBay.v1",JSON.stringify(s));}`});
  await send("Page.reload");await waitFor("!window.lockdownTest&&document.readyState==='complete'&&typeof BayPursuit==='function'");
  await send("Page.removeScriptToEvaluateOnNewDocument",{identifier:funds.identifier});
  await js(`window.lockdownTest={units:new Set()};const oldMove=BayPursuit.prototype.move;
    BayPursuit.prototype.move=function(v,heat,dt){
      if(heat===6&&v.countyArmor)lockdownTest.units.add(v.countyArmor);
      return oldMove.apply(this,arguments);
    };document.querySelector('#play').click();true`);
  await waitFor("document.querySelector('#stars').getAttribute('aria-label')==='6 of 6 heat'&&lockdownTest.units.has('tank')",35000);
  await require("./carrier-title.cjs")({js,tap,send,waitFor,mode});
  if(mode==="street")await require("./county-air-return.cjs")({js,send,key,tap,waitFor});
  assert.equal(await js("audioStarts+cursorRequests"),0);
  console.log("PASS "+mode+" weapon wheel, scoped rifle, moving rocket and impact, saved six-star warrant and dispatched tank, muted and cursor-free.");
};
