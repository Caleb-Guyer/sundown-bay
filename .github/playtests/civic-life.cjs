const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
module.exports=async({js,send,waitFor,tap,mode,errors})=>{
  const data='JSON.parse(localStorage.getItem("sundownBay.v1")||"{}")';
  const file=mode==="street",choice=file?"file":"broadcast";
  const caption="document.querySelector('.porch-caption p')?.textContent";
  const cardLabel=file?"rent card":"tuning dial";
  const quiet=async()=>assert.equal(await js("audioStarts+cursorRequests+(window.porchMediaStarts||0)"),0);
  const setup=await send("Page.addScriptToEvaluateOnNewDocument",{source:`
    window.porchMediaStarts=0;
    HTMLMediaElement.prototype.play=function(){window.porchMediaStarts++;return Promise.reject(Error("Unexpected media playback"));};
    if(!localStorage.getItem("civicQASeeded")){
      const s=JSON.parse(localStorage.getItem("sundownBay.v1")||"{}");s.wallet=860;
      localStorage.setItem("sundownBay.v1",JSON.stringify(s));localStorage.setItem("civicQASeeded","yes");
    }`});
  const begin=async()=>{
    await quiet();
    await js("window.leavingCivicPage=true");await send("Page.reload");
    await waitFor("!window.leavingCivicPage&&document.readyState==='complete'&&!!window.BayPorchVisit");
    await js(`window.civicQA={};const q=civicQA,service=BayRescue.Service.prototype.step;
      BayRescue.Service.prototype.step=function(dt,e){q.h=e.hero;q.ground=e.ground;return service.call(this,dt,e);};
      const brief=BayCivicLife.brief;BayCivicLife.brief=function(r){q.room=r;return brief(r);};
      const porch=window.BayPorchVisit;window.BayPorchVisit={...porch,begin(c){q.porch=porch.begin(c);return q.porch;}};
      const camera=BayCamera.prototype.update;BayCamera.prototype.update=function(){q.rig=this;return camera.apply(this,arguments);};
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
  async function photo(subject){
    const {data}=await send("Page.captureScreenshot",{format:"jpeg",quality:90});
    const dir=path.join(__dirname,"curb-wire-proof");fs.mkdirSync(dir,{recursive:true});
    fs.writeFileSync(path.join(dir,mode+"-pelican-"+choice+"-"+subject+".jpg"),Buffer.from(data,"base64"));
  }
  const key=(type,code)=>send("Input.dispatchKeyEvent",{type,code,key:code.slice(3).toLowerCase(),windowsVirtualKeyCode:code.charCodeAt(3)});
  async function align(field,target,tolerance,up,down){
    const position="civicQA.porch."+field;
    for(let i=0;i<5;i++){
      const delta=target-await js(position);if(Math.abs(delta)<=tolerance)return;
      const direction=Math.sign(delta),code=direction>0?up:down;
      const mark=target-direction*tolerance*.95;
      // Release through the game's key listener on the first painted guide mark.
      // A busy software renderer can advance past a whole pencil mark between CDP polls.
      await js(`(()=>{const cue=civicQA.alignCue={released:false};
        function watch(){
          if(civicQA.alignCue!==cue)return;
          if((${position}-(${JSON.stringify(mark)}))*${direction}<0){requestAnimationFrame(watch);return;}
          window.dispatchEvent(new KeyboardEvent("keyup",{code:${JSON.stringify(code)},key:${JSON.stringify(code.slice(3).toLowerCase())},bubbles:true}));
          cue.released=true;
        }
        requestAnimationFrame(watch);})()`);
      await key("keyDown",code);
      try{await waitFor("civicQA.alignCue?.released",25000);}
      finally{await key("keyUp",code);await js("civicQA.alignCue=null");}
    }
    assert(Math.abs(target-await js(position))<=tolerance,"Could not align "+field+" at "+target);
  }
  async function porchVisit(replay){
    const balance=await js(data+".wallet"),paid=await js(data+".paid");
    await js(`(()=>{const p=BayPelicanLanding.approach,board=BayPelicanLanding.site,h=civicQA.h;
      const streetPhoto=${file&&!replay};
      const x=p.x-(streetPhoto ? .4 : .85),z=p.z+(streetPhoto ? -1.2 : .35);
      const aimX=streetPhoto ? (p.x+board.x)/2 : board.x,aimZ=streetPhoto ? (p.z+board.z)/2 : board.z;
      Object.assign(h,{x,z,y:civicQA.ground(x,z),yaw:Math.atan2(aimX-x,aimZ-z)});
      civicQA.rig?.reset(h);civicQA.framed=false;
      requestAnimationFrame(()=>requestAnimationFrame(()=>civicQA.framed=true));})()`);
    await waitFor("document.querySelector('#context').textContent.includes('Inés Bell')");
    await waitFor("civicQA.framed");
    if(!replay)await photo("landing");
    await tap("KeyF");
    const open="document.querySelector('#panel[data-screen=pelican-porch]:not([hidden])')";
    await waitFor("!!"+open+"&&civicQA.porch?.choice==="+JSON.stringify(choice));
    assert((await js(open+".querySelector('canvas').getAttribute('aria-label')")).includes(cardLabel));
    assert.equal(await js("civicQA.porch.done"),false);
    const s="civicQA.porch",ready="BayPorchVisit.ready("+s+")";
    const targets=await js("BayPorchVisit.targets");
    if(file){
      await waitFor(s+".phase==='place'&&"+caption+".includes('pencil mark')");
      await align("position",targets.card,.055,"KeyD","KeyA");await waitFor(ready);await tap("KeyF");
      await waitFor(s+".phase==='level'&&"+s+".pinned&&"+caption+".includes('carpenter')");
      await align("tilt",targets.level,.06,"KeyW","KeyS");
    }else{
      await waitFor(s+".phase==='tune'&&"+caption+".includes('Eighty-eight')");
      await align("position",targets.radio,.034,"KeyD","KeyA");
    }
    await waitFor(ready);
    assert((await js("document.querySelector('.porch-controls span').textContent")).includes(file?"Fasten":"Listen"));
    await tap("KeyF");
    const first=file?"The landlord asked":"This is Inés, downstairs in 1B";
    await waitFor(s+".phase==='listen'&&"+caption+".includes("+JSON.stringify(first)+")");
    const last=file?"I signed it on my dad’s knee":"She’s washing the supper dishes";
    await waitFor(caption+".includes("+JSON.stringify(last)+")",65000);
    if(!replay)await photo("memory");
    await waitFor(s+".done&&"+data+".civic.porch==="+JSON.stringify(choice),65000);
    await tap("KeyF");await waitFor("!"+open);
    assert.equal(await js(data+".wallet"),balance);assert.equal(await js(data+".paid"),paid);
    await quiet();
  }
  try{
    await begin();await waitFor("!!civicQA.h");await visit("flats");await choose("Sixty-Day Notice");await film();
    await visit("store");
    await choose(file?"Take the cards to Palm Clinic":"Take them to Cine Luna");
    await visit(file?"file":"broadcast");await choose(file?"Enter the households":"Broadcast the interview");
    await visit("flats");await choose("Return the brass number");await film();
    assert.equal(await js(data+".wallet"),995);assert.equal(await js(data+".civic.choice"),file?"file":"broadcast");
    await porchVisit(false);
    await visit("flats");await choose("Buy the property");await waitFor('civicQA.room?.place==="flats"');
    assert.equal(await js(data+".wallet"),535);await begin();await waitFor('civicQA.room?.place==="flats"');
    await js('civicQA.room.yaw=0;true');await send("Input.dispatchKeyEvent",{type:"keyDown",code:"KeyW",key:"w",windowsVirtualKeyCode:87});
    try{await waitFor('civicQA.room.z>=19');}finally{await send("Input.dispatchKeyEvent",{type:"keyUp",code:"KeyW",key:"w",windowsVirtualKeyCode:87});}
    await tap("KeyF");await waitFor(data+".civic.room===null");await waitFor("!!civicQA.h");
    assert.equal(await js(data+".civic.porch"),choice);assert((await js(data+".civic.houses")).includes("flats"));
    await porchVisit(true);
    await visit("store");await choose("Garnet stage suit");await waitFor(data+".threads.wear.guest==='garnet'");
    assert.equal(await js(data+".wallet"),415);await tap("KeyJ");
    await js('document.querySelector("#pause-tab-story").click()');
    assert(await js('document.querySelector("#panelBody").innerText.includes("Sixty-Day Notice")'));
    assert(await js('document.querySelector("#panelBody").innerText.includes('+JSON.stringify(file?"county roll":"testimony")+')'));
    await quiet();assert.deepEqual(errors,[]);
    console.log("PASS Sixty-Day Notice "+(file?"county records":"radio")+" ending, two directed scenes, lasting deed, interior reload, walk out, wardrobe and journal in "+mode+".");
  }finally{await send("Page.removeScriptToEvaluateOnNewDocument",{identifier:setup.identifier});}
};
