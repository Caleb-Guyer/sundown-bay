const assert=require("node:assert/strict");

module.exports=async({js,tap,verify,boot,walkAt,quiet,snap,data,civic,mode})=>{
  // A pre-launch save made at the foot of the annex's last corridor.
  await boot(`{const s=${data};s.civic={bookings:3,room:{place:"island",x:65,z:32,yaw:0,step:3}};
    localStorage.setItem("sundownBay.v1",JSON.stringify(s));}`);
  await verify("q.r?.place==='island'&&q.r.step===3&&q.roomDraws>0");
  await walkAt("BayCivicLife.goal(q.r)");await tap("KeyF");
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
  const landed=await js("localStorage.getItem('sundownBay.v1')");
  const replay="Array.from("+open+".querySelectorAll('button')).find(b=>b.textContent.includes('Ride the crossing again'))";
  await verify(replay);await js(replay+".click()");await verify("q.boat?.annex&&q.trip.at>0&&!q.trip.rang");
  assert.equal(await js(civic+".landings"),1);
  console.log("PASS",mode,"old annex save, walk to the boat, passenger voyage through the bay, saved bell choice and position, mooring, ledger and replay.");
  await require("./island-soundings.cjs")({js,boot,verify,tap,quiet,snap,mode,landed,open,civic,data});
};
