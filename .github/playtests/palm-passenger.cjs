const assert=require("node:assert/strict");

module.exports=async function palmPassenger({js,waitFor,tap}){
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
  await js(`q.guest=q.house.visit.a;q.v=q.cars[0];q.block=q.cars.find(v=>v!==q.v&&!v.path&&!v.serviceCar);
    const person=q.house.outdoor(q.guest),x=Math.round(person.x/72)*72,z=Math.round(person.z/72)*72;
    const alongZ=Math.abs(person.x-x)<Math.abs(person.z-z);
    const stop=alongZ?{x:x+Math.sign(person.x-x)*5.05,z:person.z,yaw:person.x>x?0:Math.PI}:
      {x:person.x,z:z+Math.sign(person.z-z)*5.05,yaw:person.z>z?-Math.PI/2:Math.PI/2};
    Object.assign(q.v,stop);BayDriving.settle(q.v);q.at(q.hero,q.stand(q.v,-1));true`);
  await tap("KeyE");await waitFor('q.car===q.v&&q.guest.state==="ride"&&q.guest.seat===1',30000);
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
