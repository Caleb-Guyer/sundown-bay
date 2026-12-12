const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const {checkFlight}=require("./airport.cjs");

module.exports=async function airportCar({js,send,key,tap,waitFor,mode,errors}){
  const saved='JSON.parse(localStorage.getItem("sundownBay.v1"))';
  const hint=text=>'document.querySelector("#context").textContent.includes('+JSON.stringify(text)+')';
  const quiet=async()=>assert.equal(await js("audioStarts+cursorRequests+(window.airportMediaStarts||0)"),0);
  async function wait(condition,timeout){
    try{await waitFor(condition,timeout);}catch(error){
      const state=await js(`(()=>{const q=window.parkQA||{};
        return {foot:q.hero&&[q.hero.x,q.hero.z],truck:q.truck&&[q.truck.x,q.truck.z,q.truck.speed],inCar:q.car?.badge,
          flight:q.flight&&[q.phase,q.flight.phase,q.flight.plane.x,q.flight.plane.y,q.flight.plane.z],
          panel:document.querySelector("#panel")?.dataset.screen,hint:document.querySelector("#context")?.textContent};})()`);
      throw Error(error.message+" "+JSON.stringify(state));
    }
  }
  async function launch(){
    await quiet();await js("window.oldAirportPage=true");await send("Page.reload");
    await wait("!window.oldAirportPage&&document.readyState==='complete'&&typeof BayMarlinField==='object'");
    await js(`window.parkQA={phase:"taxi",peak:0,held:[],advance:${checkFlight}};
      const q=parkQA;
      const air=BayPelicanAir.Line.prototype.step;
      BayPelicanAir.Line.prototype.step=function(dt,input,env){
        q.hero=env.hero;
        if(this.callsign==="Lark 12"){
          q.flight=this;
          if(q.takeoff&&this.manual){
            const next=this.plane.airborne&&this.plane.y>=2.8?[]:q.advance(q,this.plane);
            for(const code of q.held)if(!next.includes(code))dispatchEvent(new KeyboardEvent("keyup",{code}));
            for(const code of next)if(!q.held.includes(code))dispatchEvent(new KeyboardEvent("keydown",{code}));
            q.held=next;
          }
        }
        return air.apply(this,arguments);
      };
      const people=BayLocals.animatePeople;
      BayLocals.animatePeople=function(ps,dt,car,cars){
        q.car=car;q.truck??=cars.find(v=>v.clubBuild?.id==="mesa");
        const feet=arguments[9];
        q.still=feet===q.hero&&feet&&feet.x===q.lastX&&feet.z===q.lastZ?q.still+1:0;
        q.lastX=feet?.x;q.lastZ=feet?.z;
        return people.apply(this,arguments);
      };
      const map=window.drawBayMap;
      window.drawBayMap=function(ctx,s){if(s.mode==="radar"){q.target=s.target;q.guide=s.route;}return map.apply(this,arguments);};
      document.querySelector("#play").click();true`);
    await wait("q.hero&&q.truck&&q.still>=2");
    assert.equal(await js("document.querySelector('#world').hidden"),mode==="overhead");
  }
  async function click(label){
    const find='[...document.querySelectorAll("#panelBody button")].find(b=>b.textContent.includes('+JSON.stringify(label)+')&&!b.disabled)';
    await wait("!!("+find+")");await js(find+".click()");
  }
  async function hold(code,until){
    await key("keyDown",code);
    try{await wait(until,23000);}finally{await key("keyUp",code);}
  }

  // Only the starting wallet and the two long road transfers are staged. Portside
  // writes the actual registration and parts receipt. No save is touched afterward.
  await send("Page.addScriptToEvaluateOnNewDocument",{source:`{
    window.airportMediaStarts=0;
    HTMLMediaElement.prototype.play=function(){++airportMediaStarts;throw Error("Unexpected media playback");};
    if(!sessionStorage.getItem("airportCarStarted")){
      const progress=JSON.parse(localStorage.getItem("sundownBay.v1")||"{}");
      progress.wallet=1100;localStorage.setItem("sundownBay.v1",JSON.stringify(progress));
      sessionStorage.setItem("airportCarStarted","1");
    }
  }`});
  await launch();
  await js('Object.assign(q.hero,BayDriving.world(q.truck,-1.37,-.25),{yaw:q.truck.yaw});true');
  await tap("KeyE");await wait("q.car===q.truck");
  await js("Object.assign(q.truck,{x:-109,z:-17,yaw:0});BayDriving.settle(q.truck);true");
  await wait(hint("Portside Tire · Upgrades & paint"));await tap("KeyF");
  await click("Register vehicle");await click("Engine tune");await click("Twin ten-inch subwoofers");
  const title=saved+".motorBook.titles[q.truck.garageKey]";
  await wait("q.truck.upgrades.engine&&q.truck.upgrades.subwoofer&&"+title+".plate");
  const plate=await js(title+".plate");assert(plate);
  await click("Customs");
  const prior=await js(saved+".wallet");
  for(const name of ["GT wing","Track","Gold five","Low","Smoke","Sunset"])await click(name);
  await wait("!!document.querySelector('.trim-sheet .paint-buy:not(:disabled)')");
  assert.equal(await js(saved+".wallet"),prior);
  const trim='q.truck.customs?.wing===2&&q.truck.customs.kit===2&&q.truck.customs.rims===1&&q.truck.customs.ride===1&&q.truck.customs.tint===2&&q.truck.customs.livery===2';
  await click("Fit parts");
  await wait(trim);
  assert.equal(await js(saved+".wallet"),prior-535);
  const {data}=await send("Page.captureScreenshot",{format:"jpeg",quality:90});
  const dir=path.join(__dirname,"curb-wire-proof");fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,mode+"-customs.jpg"),Buffer.from(data,"base64"));
  await tap("Escape");
  await js("Object.assign(q.truck,{x:78.1,z:-216,yaw:Math.PI/2});BayDriving.settle(q.truck);true");
  await tap("KeyE");await wait("!q.car&&q.still>=2&&Math.abs("+title+".park.x-78.1)<.1");
  const spot=await js("({x:q.truck.x,z:q.truck.z})");
  // Board from the real stand. The shared pilot flies the taxi and takeoff using keys.
  await js('const g=BayMarlinField.landGates[0];Object.assign(q.hero,{x:g.x,z:g.z+2.15,y:.14,yaw:Math.PI/2});true');
  await wait(hint("Fly Lark"));const stand=await js("({x:q.hero.x,z:q.hero.z})");
  await tap("KeyE");await wait("q.flight?.manual");await tap("KeyF");await js("q.takeoff=true");
  await wait("q.flight.plane.airborne&&q.flight.plane.y>=2.8",90000);
  const altitude=await js("q.flight.plane.y");
  await launch();
  const returned=await js("({x:q.hero.x,z:q.hero.z})");
  assert(Math.hypot(returned.x-stand.x,returned.z-stand.z)<.25,JSON.stringify({returned,stand}));
  assert.deepEqual(await js("({x:q.truck.x,z:q.truck.z})"),spot);
  assert.equal(await js("BayStreetCars.plateFor(q.truck)"),plate);
  assert.equal(await js(title+".plate"),plate);assert(await js("q.truck.upgrades.engine&&q.truck.upgrades.subwoofer&&!q.car"));
  assert(await js(trim));console.log("PASS",mode,"Portside Customs kept six parts on the Mesa after takeoff and a page reload.");

  // Find this specific registration in J, then walk the few metres from the
  // boarding stripes to the driver's door. The saved stand faces along the apron.
  await tap("KeyJ");await wait("document.querySelector('#pause-tab-achievements')");
  await js('document.querySelector("#pause-tab-achievements").click()');await click(plate);
  await wait("q.target?.kind==='registered-car'&&q.target.key===q.truck.garageKey&&q.target.name.includes("+JSON.stringify(plate)+")");
  await wait("q.guide?.points?.length>=2&&q.guide.meters<30&&BayDriving.clearance(q.truck,q.guide.points.at(-1))>.24");
  await hold("KeyW","q.hero.x>=77.65");await wait("q.still>=2");
  assert(await js("Math.hypot(q.hero.x-q.truck.x,q.hero.z-q.truck.z)<2.6"));
  await tap("KeyE");await wait("q.car===q.truck&&q.target?.kind!=='registered-car'");
  await hold("KeyW","q.truck.speed>2&&q.truck.x>80");
  await quiet();assert.deepEqual(errors,[]);
  console.log("PASS",mode,"registered and tuned the Mesa at Portside, parked at Canal Municipal, taxied and took off in Lark 12. Reloaded airborne, located the same plated Mesa in J, walked to the door and drove it with both installed upgrades.",JSON.stringify({plate,spot,returned,reloadAltitude:altitude,audioStarts:0,pointerRequests:0}));
};
