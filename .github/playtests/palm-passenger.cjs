const assert=require("node:assert/strict");
const {headOnApproach}=require("./windshield-drive.cjs");

module.exports=async function palmPassenger({js,waitFor,tap,send}){
  const crash=process.argv.includes("--shotgun-crash");
  await js(`window.palmQA={};const q=palmQA;
    const house=BayPalmLeague.House.prototype.step;
    BayPalmLeague.House.prototype.step=function(dt,e){q.house=this;q.hero=e.hero;q.ground=e.ground;q.car=e.driver();q.stand=e.stand;return house.apply(this,arguments);};
    const actors=BayLocals.animatePeople;BayLocals.animatePeople=function(p,dt,c,cars){q.cars=cars;return actors.apply(this,arguments);};
    const update=BayCamera.prototype.update;BayCamera.prototype.update=function(){q.rig=this;return update.apply(this,arguments);};
    const fire=BayStreetAction.Action.prototype.fire;BayStreetAction.Action.prototype.fire=function(){q.action=this;return fire.apply(this,arguments);};true`);
  await waitFor("q.house&&q.rig&&q.cars?.length&&q.hero");
  async function choose(label){
    const button=`Array.from(document.querySelectorAll("#panelBody button")).find(b=>b.textContent.includes(${JSON.stringify(label)}))`;
    await waitFor(button);await js(button+".click();true");
  }
  await js(`q.at=(who,point)=>Object.assign(who,point,{y:q.ground(point.x,point.z)});
    q.at(q.hero,q.house.site.breaker);q.rig.reset(q.hero,0);true`);
  await tap("KeyF");await choose("Read the house card");await choose("Val · Cine Luna");
  await waitFor('q.house.visit?.a.id==="val"');
  await js(`q.guest=q.house.visit.a;q.v=${crash?'q.cars.find(v=>v.clubBuild?.id==="faro")':'q.cars[0]'};q.block=q.cars.find(v=>v!==q.v&&!v.path&&!v.serviceCar);
    const person=q.house.outdoor(q.guest),x=Math.round(person.x/72)*72,z=Math.round(person.z/72)*72;
    const alongZ=Math.abs(person.x-x)<Math.abs(person.z-z);
    const stop=alongZ?{x:x+Math.sign(person.x-x)*5.05,z:person.z,yaw:person.x>x?0:Math.PI}:
      {x:person.x,z:z+Math.sign(person.z-z)*5.05,yaw:person.z>z?-Math.PI/2:Math.PI/2};
    Object.assign(q.v,stop);BayDriving.settle(q.v);q.at(q.hero,q.stand(q.v,-1));true`);
  await tap("KeyE");await waitFor('q.car===q.v&&q.guest.state==="ride"&&q.guest.seat===1',30000);
  if(crash){
    await js(`q.faro=q.v;const stepFall=BayStreetAction.stepFall;
      BayStreetAction.stepFall=function(p){
        const f=p.down?.fall;
        if(f?.ejection&&(p===q.hero||p===q.guest)){
          const name=p===q.hero?"driver":"shotgun",m=q[name]??={};
          m.start??=[p.x,p.z];m.peak=Math.max(m.peak||0,f.lift);
          if(f.ejection.landed)m.landing??=[p.x,p.z];
        }
        return stepFall.apply(this,arguments);
      };
      (${headOnApproach})(q);true`);
    await waitFor("q.shotgun?.peak>.65&&q.driver?.peak>.65");
    const {data}=await send("Page.captureScreenshot",{format:"jpeg",quality:90});
    const fs=require("node:fs"),path=require("node:path"),dir=path.join(__dirname,"curb-wire-proof");
    fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,"street-windshield-shotgun.jpg"),Buffer.from(data,"base64"));
    await waitFor("q.shotgun.landing&&q.driver.landing");
    const outcome=await js(`({driver:q.driver,rider:q.shotgun,id:q.guest.down?.appearance?.id,
      empty:!q.house.seatedPassenger(q.v),broken:!!q.v.windshieldBroken})`);
    assert(outcome.empty&&outcome.broken&&outcome.id==="palm-val",JSON.stringify(outcome));
    assert(outcome.driver.start[1]-outcome.rider.start[1]>.45&&outcome.rider.landing[0]-outcome.rider.start[0]>2,JSON.stringify(outcome));
    console.log("PASS Val boarded the Faro at Cine Luna and landed outside the right side of its windshield",outcome);return;
  }
  // Park alongside another vehicle so Val must wait for her door when the player gets out.
  await js(`Object.assign(q.v,{x:80,z:-220,yaw:0});BayDriving.settle(q.v);
    Object.assign(q.block,BayDriving.world(q.v,2.1,0),{yaw:0});BayDriving.settle(q.block);true`);
  await tap("KeyE");await waitFor('!q.car&&document.querySelector("#mode").textContent.toLowerCase().includes("on foot")');
  await js(`const layout=bayCarLayout(q.v.kind),seat=BayDriving.world(q.v,layout.seatX,layout.seatZ),yaw=q.v.yaw+Math.PI;
    q.at(q.hero,BayDriving.world(q.v,layout.seatX,4.1));q.hero.yaw=yaw;q.rig.reset(q.hero,yaw);q.rig.manualAim=true;
    q.rig.elevation=q.rig.wantedElevation=.35+(q.hero.y+1.2-q.ground(q.v.x,q.v.z)-.008-layout.seatY-.67)/Math.hypot(seat.x-q.hero.x,seat.z-q.hero.z)/.82;true`);
  await tap("Digit1");await waitFor('!document.querySelector("#streetWeapon").hidden');
  await tap("Space");await waitFor("q.v.windshieldBroken");assert.equal(await js("!!q.guest.down"),false);
  await waitFor("q.action&&!q.action.cool");await tap("Space");
  await waitFor('q.v.downSeats?.[1]===q.guest&&q.guest.down?.appearance?.id==="palm-val"&&!q.house.visit');
  assert.equal(await js("q.house.available(q.guest)"),false);
  await tap("Digit0");await js("q.guest.down.age=q.guest.down.duration-.25;true");
  await waitFor("q.guest.down?.dead&&q.guest.down.age>q.guest.down.duration&&q.v.downSeats[1]===q.guest");
  await js("q.at(q.hero,{x:-144,z:216});q.rig.reset(q.hero,0);true");
  await waitFor('!q.guest.down&&!q.v.downSeats?.[1]&&q.house.available(q.guest)',60000);
  assert.equal(await js('JSON.parse(localStorage.getItem("sundownBay.v1")).palm.card.val.rides'),0);
  console.log("PASS Val boarded at Cine Luna, waited at a blocked passenger door, retained her appearance after the glass broke and returned to the league with no unearned ride credit.");
};
