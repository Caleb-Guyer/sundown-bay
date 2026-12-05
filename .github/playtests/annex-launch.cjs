const assert=require("node:assert/strict");

module.exports=async({js,tap,verify,boot,walkAt,useCustodyStop,quiet,snap,data,civic,mode})=>{
  // A pre-launch save made at the foot of the annex's last corridor.
  await boot(`{const s=${data};s.civic={bookings:3,room:{place:"island",x:65,z:32,yaw:0,step:3}};
    localStorage.setItem("sundownBay.v1",JSON.stringify(s));}`);
  await verify("q.r?.place==='island'&&q.r.step===3&&q.roomDraws>0");
  await walkAt("BayCivicLife.goal(q.r)");await tap("KeyF");
  await verify("q.trip?.at>1&&q.boat?.annex&&q.radar.aboard&&"+civic+".room===null");
  // Start a second visit in the cell, with the regular third-booking cast call active.
  await boot(`{const s=${data};s.civic={bookings:3,room:{place:"island",x:5,z:5,yaw:0,step:0,call:{stage:0,bill:0}}};
    localStorage.setItem("sundownBay.v1",JSON.stringify(s));}`);
  await verify("q.r?.place==='island'&&q.r.call?.stage===0&&q.roomDraws>0");
  await walkAt("BayCountyVisits.cue(q.r)");await tap("KeyF");await verify("q.r.call.stage===1&&q.r.step===0");
  await walkAt("({x:12,z:5})");
  await verify("document.querySelector('#context:not([hidden])')?.textContent.includes('Sit in on dominoes')");
  await tap("KeyF");await verify("q.r.tiles?.hand.length===3");
  await snap("annex-dominoes");
  for(let remaining=3;remaining>0;remaining--){
    const {hand,slot,open}=await js("q.r.tiles");
    const match=hand.findIndex(tile=>tile.includes(open));assert(match>=0,"The open pip needs a matching tile");
    const turns=(match-slot+hand.length)%hand.length;
    for(let n=0;n<turns;n++)await tap("KeyD");
    await tap("KeyF");
    await verify(remaining===1?"!q.r.tiles&&"+civic+".yard.dominoes===1":"q.r.tiles?.hand.length==="+(remaining-1));
    if(remaining===3){
      await tap("KeyA");await verify("q.r.tiles.slot===1&&q.r.tiles.laid.length===2");
      const board="(({hand,open,slot,laid})=>({hand,open,slot,laid}))(q.r.tiles)";
      const beforeReload=await js(board);
      await boot();await verify("q.r?.place==='island'&&q.r.tiles?.hand.length===2&&q.r.call.stage===1");
      assert.deepEqual(await js(board),beforeReload,"The open pip, both tiles, selected tile and laid chain survive reloading");
      await verify("document.querySelector('#context:not([hidden])')?.textContent.includes('F lay '+q.r.tiles.hand[q.r.tiles.slot].join(' | '))");
    }
  }
  for(let step=0;step<4;step++){
    await useCustodyStop();
    if(step<3)await verify("q.r.step==="+(step+1)+"&&q.r.call.stage===1");
    if(step===0){
      await boot();await verify("q.r?.place==='island'&&q.r.step===1&&q.r.call.stage===1&&"+civic+".yard.dominoes===1");
      await verify("BayCivicLife.goal(q.r).label===BayCivicLife.plans.island.stops[1][2]");
    }
  }
  await verify("q.trip?.at>1&&q.boat?.annex&&q.radar.aboard&&"+civic+".room===null");
  const initial=await js("({x:q.boat.x,z:q.boat.z})");
  await tap("KeyE");assert.equal(await js(civic+".landings"),0);
  await verify("q.trip.at>8&&q.boat.wake.length>2",30000);
  const dist=await js("Math.hypot(q.boat.x-"+initial.x+",q.boat.z-"+initial.z+")");
  assert(dist>15,"Ferry must cross open water before the channel bell");
  await verify("BayAnnexLaunch.phase(q.trip)==='bell'&&q.radar.target?.name===BayAnnexLaunch.bell.name");
  if(mode==="street")await tap("KeyH");
  else await verify("BayAnnexLaunch.phase(q.trip)==='in'",25000);
  const rang=mode==="street";
  await verify(civic+".launch.rang==="+rang+"&&"+civic+".launch.at>8");await snap("annex-bay");
  const before=await js(civic+".launch.at");await boot();
  await verify("q.boat?.annex&&q.trip.at>="+before+"&&q.trip.rang==="+rang);
  await verify("BayAnnexLaunch.phase(q.trip)==='land'&&q.radar.target?.name===BayAnnexLaunch.berth.name",60000);
  assert(await js("Math.hypot(q.boat.x-BayAnnexLaunch.berth.x,q.boat.z-BayAnnexLaunch.berth.z)<.01"));
  await tap("KeyE");await verify(civic+".landings===1&&"+civic+".launch===null&&!!q.h");
  assert.equal(await js(civic+".lastBell"),rang);
  assert(await js("Math.hypot(q.h.x-BayAnnexLaunch.post.x,q.h.z-BayAnnexLaunch.post.z)<2"));
  await tap("KeyF");const open="document.querySelector('#panel[data-screen=annex-book]:not([hidden])')";
  await verify(open);
  assert((await js(open+".innerText")).includes(rang?"Red Six answered":"No answer entered"));
  await snap("annex-book");await quiet();
  await boot();await verify("!!q.h&&document.querySelector('#context').textContent.includes('island sailing book')");
  await tap("KeyF");await verify(open);
  const replay="Array.from("+open+".querySelectorAll('button')).find(b=>b.textContent.includes('Ride the crossing again'))";
  await verify(replay);await js(replay+".click()");await verify("q.boat?.annex&&q.trip.at>0&&!q.trip.rang");
  assert.equal(await js(civic+".landings"),1);
  console.log("PASS",mode,"legacy last-corridor boarding, inmate morning count, domino win after reloading mid-hand, Dalia's ledger after reload, passenger crossing, saved bell choice, mooring, landing book and replay.");
  await verify("BayAnnexLaunch.phase(q.trip)==='land'",70000);
  await tap("KeyE");await verify(civic+".landings===2&&"+civic+".launch===null&&q.h&&!q.radar.aboard");
  await require("./island-soundings.cjs")({js,boot,verify,tap,quiet,snap,mode,open,civic,data});
};
