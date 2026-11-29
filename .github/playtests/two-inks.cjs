const assert=require("node:assert/strict");

module.exports=async({js,send,key,tap,waitFor,snap,mode})=>{
  const aboard=mode==="street",id=aboard?"north":"south";
  const context="document.querySelector('#context').textContent";
  const line="document.querySelector('#chapterLine').textContent";
  async function boot(reload=true){
    if(reload){
      await js("window.inkOldPage=true");await send("Page.reload");
      await waitFor("!window.inkOldPage&&document.readyState==='complete'&&!!window.BayTwoInks");
    }
    await js(`window.iq={};const step=BayRescue.Service.prototype.step,radar=window.drawBayMap,center=BayCamera.prototype.recenter;
      BayCamera.prototype.recenter=function(...a){iq.camera=this;return center.apply(this,a)};
      BayRescue.Service.prototype.step=function(dt,env){iq.hero=env.hero;return step.call(this,dt,env)};
      window.drawBayMap=function(c,s){if(s.mode==='radar')iq.radar=s;return radar(c,s)};
      iq.place=s=>Object.assign(iq.hero,{x:s.x-1.22,z:s.z});
      iq.wall=BayTwoInks.walls[${JSON.stringify(id)}];document.querySelector('#play').click()`);
  }
  async function pull(test){
    await key("keyDown","Space");try{await waitFor(line+".includes("+JSON.stringify(test)+")",20000);}
    finally{await key("keyUp","Space");}
  }
  // Work the original gate, including its historical choice, in this isolated profile.
  await boot(false);await waitFor(line+".includes('H rings Luz out now')",30000);
  if(aboard){
    await key("keyDown","Space");try{await waitFor(line+".includes('Luis is aboard. Release')",25000);}
    finally{await key("keyUp","Space");}
    await waitFor(line+".includes('Press H to ring')");
  }
  await tap("KeyH");await waitFor("JSON.parse(localStorage.getItem('sundownBay.publicRecord.v1')).morning");
  const historical=await js("JSON.parse(localStorage.getItem('sundownBay.publicRecord.v1')).morning");
  assert.equal(historical.luis,aboard?"aboard":"ashore");await tap("Enter");await waitFor("iq.hero");
  await js("iq.place(BayTwoInks.press)");
  try{await waitFor(context+".includes('Two Inks')");}catch(err){
    await snap("ink-stopped");throw Error(err.message+" "+await js("JSON.stringify({feet:[iq.hero.x,iq.hero.z],car:iq.radar?.streetCar?.plate,ctx:document.querySelector('#context').innerText,mode:document.querySelector('#mode').innerText,objective:document.querySelector('#objectiveText').innerText,scene:!document.querySelector('#chapterFilm').hidden})"));
  }
  await tap("KeyF");
  await waitFor(line+".includes('blue ink')");await pull("coral crosses");
  if(aboard){for(let i=0;i<4;i++)await tap("ArrowLeft");for(let i=0;i<3;i++)await tap("ArrowDown");}
  await snap("ink-register");await pull(aboard?"Clean register":"Double edge");await snap("ink-pulled");
  await tap("Enter");await waitFor("BayTwoInks.read().carried&&iq.radar?.target?.name===iq.wall.name");
  const carried=await js("BayTwoInks.read().carried");assert.equal(carried.second,historical.second);
  const expected=aboard?[0,0]:[8,-6];assert.deepEqual([carried.x,carried.y],expected);
  await boot();await waitFor("iq.hero&&iq.radar?.target?.name===iq.wall.name");
  await js("iq.place(iq.wall)");await waitFor(context+".includes('Paste up')");
  await tap("KeyF");await waitFor(line+".includes("+JSON.stringify(aboard?"Eighteen":"Seventeen")+")");
  assert.deepEqual(await js("BayTwoInks.read().posted[iq.wall.inkId]"),carried);
  assert.equal(await js("BayTwoInks.read().carried"),null);await snap("ink-posted");await tap("Escape");
  await boot();await waitFor("iq.hero");
  await js("Object.assign(iq.hero,{x:iq.wall.x-5.6,z:iq.wall.z+.8,yaw:Math.PI/2})");
  await tap("KeyX");await waitFor("iq.camera&&Math.sin(iq.camera.yaw)>.99");
  await snap("ink-pier");
  await key("keyDown","KeyW");
  try{await waitFor(context+".includes('Look at your crew print')");}finally{await key("keyUp","KeyW");}
  await tap("KeyF");await waitFor(line+".includes("+JSON.stringify(aboard?"Eighteen":"Seventeen")+")");await tap("Escape");
  assert.equal(await js("audioStarts+cursorRequests"),0);
  console.log("PASS Two Inks from Dalia’s "+historical.luis+" departure through two real ink pulls, pier directions, the saved rolled print, the installed edition and its reader after reload.");
};
