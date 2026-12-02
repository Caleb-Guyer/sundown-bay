const assert=require("node:assert/strict");
module.exports=async({js,send,waitFor,tap,mode,errors})=>{
  const data='JSON.parse(localStorage.getItem("sundownBay.v1")||"{}")';
  const setup=await send("Page.addScriptToEvaluateOnNewDocument",{source:`
    if(!localStorage.getItem("civicQASeeded")){
      const s=JSON.parse(localStorage.getItem("sundownBay.v1")||"{}");s.wallet=860;
      localStorage.setItem("sundownBay.v1",JSON.stringify(s));localStorage.setItem("civicQASeeded","yes");
    }`});
  const begin=async()=>{
    await js("window.leavingCivicPage=true");await send("Page.reload");
    await waitFor("!window.leavingCivicPage&&document.readyState==='complete'&&!!window.BayCivicLife");
    await js(`window.civicQA={};const q=civicQA,service=BayRescue.Service.prototype.step;
      BayRescue.Service.prototype.step=function(dt,e){q.h=e.hero;q.ground=e.ground;return service.call(this,dt,e);};
      const brief=BayCivicLife.brief;BayCivicLife.brief=function(r){q.room=r;return brief(r);};
      document.querySelector('#play').click();true`);
    await waitFor("!document.querySelector('#hud').hidden");
  };
  const choose=async label=>{
    const sel='[...document.querySelectorAll("#panelBody button")].find(b=>b.querySelector("strong")?.textContent==='+JSON.stringify(label)+')';
    await waitFor('!!('+sel+')');await js(sel+".click()");
  };
  const visit=async id=>{
    const pos='BayCivicStory.pin(null,'+JSON.stringify(id)+',BayPalmClinic.site.door,BayCab.cinema)';
    await js('(()=>{const p='+pos+';Object.assign(civicQA.h,{x:p.x,z:p.z,y:civicQA.ground(p.x,p.z)});})()');
    await waitFor('document.querySelector("#context").innerText.includes(('+pos+').name)');await tap("KeyF");
    await waitFor('document.querySelector("#panel").dataset.screen==="civic-'+id+'"&&!document.querySelector("#panel").hidden');
  };
  const film=async()=>{
    await waitFor('!document.querySelector("#chapterFilm").hidden');await tap("ArrowRight");
    await waitFor('!document.querySelector("#chapterInsert").hidden');await tap("Enter");
    await waitFor('document.querySelector("#chapterFilm").hidden');
  };
  try{
    await begin();await waitFor("!!civicQA.h");await visit("flats");await choose("Sixty-Day Notice");await film();
    await visit("store");
    const file=mode==="street";await choose(file?"Take the cards to Palm Clinic":"Take them to Cine Luna");
    await visit(file?"file":"broadcast");await choose(file?"Enter the households":"Broadcast the interview");
    await visit("flats");await choose("Return the brass number");await film();
    assert.equal(await js(data+".wallet"),995);assert.equal(await js(data+".civic.choice"),file?"file":"broadcast");
    await visit("flats");await choose("Buy the property");await waitFor('civicQA.room?.place==="flats"');
    assert.equal(await js(data+".wallet"),535);await begin();await waitFor('civicQA.room?.place==="flats"');
    await js('civicQA.room.yaw=0;true');await send("Input.dispatchKeyEvent",{type:"keyDown",code:"KeyW",key:"w",windowsVirtualKeyCode:87});
    try{await waitFor('civicQA.room.z>=19');}finally{await send("Input.dispatchKeyEvent",{type:"keyUp",code:"KeyW",key:"w",windowsVirtualKeyCode:87});}
    await tap("KeyF");await waitFor(data+".civic.room===null");await waitFor("!!civicQA.h");
    await visit("store");await choose("Garnet stage suit");await waitFor(data+".threads.wear.guest==='garnet'");
    assert.equal(await js(data+".wallet"),415);await tap("KeyJ");
    await js('document.querySelector("#pause-tab-story").click()');
    assert(await js('document.querySelector("#panelBody").innerText.includes("Sixty-Day Notice")'));
    assert(await js('document.querySelector("#panelBody").innerText.includes('+JSON.stringify(file?"county roll":"testimony")+')'));
    assert.equal(await js("audioStarts+cursorRequests"),0);assert.deepEqual(errors,[]);
    console.log("PASS Sixty-Day Notice "+(file?"county records":"radio")+" ending, two directed scenes, lasting deed, interior reload, walk out, wardrobe and journal in "+mode+".");
  }finally{await send("Page.removeScriptToEvaluateOnNewDocument",{identifier:setup.identifier});}
};
