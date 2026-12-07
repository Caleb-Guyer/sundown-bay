const assert=require("node:assert/strict");

function matchesClerkBody(entry,clerk){
  const key=entry[0],wanted="fallen/"+clerk.down.appearance.id;
  if(typeof key!=="string"||Math.hypot(entry[1]-clerk.x,entry[3]-clerk.z)>=.05)return false;
  const split=key.lastIndexOf("/");
  return key===wanted||key.slice(0,split)===wanted&&/^(moving-\d+|impact--?(1|0\.5))$/.test(key.slice(split+1));
}

module.exports=async function freightCounter({js,tap,verify,boot,quiet,snap,data,mode}){
  const side=mode==="street"?"west":"east",name=side==="west"?"Emi Soto":"Teo Barral";
  const expectedStyle=side==="west"?4:2;
  const row="[...document.querySelectorAll('#panelBody button')].find(b=>b.querySelector('strong')?.textContent==='Sign the waybill')";
  const board="document.querySelector('#panel[data-screen=port-belt]:not([hidden])')";
  const context="document.querySelector('#context').textContent";
  const heat="document.querySelector('#stars').getAttribute('aria-label')";
  const note=await js(`(()=>{
    const u=new BaySecondUnit.Unit(),s=BayPortSpur.${side};
    u.met=true;delete u.motors[u.lead];u.remember({...s.desk,yaw:Math.atan2(s.clerk.x-s.desk.x,s.clerk.z-s.desk.z)},null);
    u.save();return localStorage.getItem(BaySecondUnit.key);
  })()`);
  const observe=`{
    q.station=BayPortSpur.${side};q.clerk=q.station.clerk;
    q.moveTo=(x,z)=>Object.assign(q.h,{x,z,y:q.ground(x,z)});
    const camera=BayCamera.prototype.update;
    BayCamera.prototype.update=function(){q.look=this;return camera.apply(this,arguments);};
    const fall=BayStreetAction.Action.prototype.fall;
    BayStreetAction.Action.prototype.fall=function(p){
      const hit=fall.apply(this,arguments);if(hit&&p===q.clerk)q.shotAt=this.slot;return hit;
    };
    const opaque=BayView.prototype.drawOpaque,matchesClerkBody=(${matchesClerkBody.toString()});
    BayView.prototype.drawOpaque=function(entries){
      if(!q.bodySeen&&q.clerk.down?.appearance){
        q.bodySeen=entries.some(e=>matchesClerkBody(e,q.clerk));
      }
      return opaque.apply(this,arguments);
    };
    const map=window.drawBayMap;
    window.drawBayMap=function(ctx,state){
      if(state.mode==='street'&&!q.bodySeen&&q.clerk.down)
        q.bodySeen=state.peds.some(p=>p.down===q.clerk.down&&Math.hypot(p.x-q.clerk.x,p.z-q.clerk.z)<.05);
      return map.apply(this,arguments);
    };
  }`;
  try{
    await boot("localStorage.setItem('sundownBay.secondUnit.v1',"+JSON.stringify(note)+")",observe);
    await verify("q.h&&q.radar?.portSpur&&"+context+".includes('Crew board')");
    assert.equal(await js("q.clerk.name"),name);assert.equal(await js("q.clerk.style"),expectedStyle);
    const original=await js("({x:q.clerk.x,z:q.clerk.z,yaw:q.clerk.yaw})");
    await tap("KeyF");await verify(board+"&&"+row);await js("q.draft="+row);
    const wallet=await js(data+".wallet");assert(Number.isSafeInteger(wallet));
    await tap("Escape");await verify("document.querySelector('#panel').hidden&&!document.pointerLockElement");
    await verify("Math.cos((q.look?.yaw??q.radar.cameraYaw)-Math.atan2(q.clerk.x-q.h.x,q.clerk.z-q.h.z))>.985");
    await tap("Digit1");await tap("Space");await tap("Digit0");
    await verify("q.shotAt===1&&q.clerk.down?.dead&&q.bodySeen&&"+heat+"!=='No heat'");
    await verify("q.clerk.down&&!"+context+".includes('Crew board')");
    await tap("KeyF");assert(!(await js("!!"+board)));
    await js("q.draft.click()");assert(!(await js("q.radar.portSpur.trip")));
    if(await js("!document.querySelector('#panel').hidden"))await tap("Escape");
    await snap("freight-clerk-down");
    // The payroll pursuit fixture's quiet location lets the real search and
    // injury run independently, in either order, before returning to the desk.
    assert(Math.hypot(original.x+143,original.z-126)>135,"The quiet street must be outside the clerk's block");
    await js("q.moveTo(-143,126);true");
    await verify(heat+"==='No heat'",75000);await verify("!q.clerk.down",85000);
    await js("q.moveTo(q.station.desk.x,q.station.desk.z);true");
    await verify(context+".includes('Crew board')");
    assert.deepEqual(await js("({x:q.clerk.x,z:q.clerk.z,yaw:q.clerk.yaw})"),original);
    await tap("KeyF");await verify(board+"&&"+row);await snap("freight-clerk-back");
    await js(row+".click()");await verify("q.radar.portSpur.trip?.start===q.station&&document.querySelector('#panel').hidden");
    assert.equal(await js(data+".wallet"),wallet);await quiet();
    console.log("PASS",mode,name,"was hit through the player controls, kept the correct body, withheld the waybill until recovery, returned to the crew board and issued a new shift. Zero audio starts or cursor requests.");
  }catch(error){
    console.error("Freight desk state",await js(`({clerk:q.clerk?.name,down:q.clerk?.down?.age,shot:q.shotAt,body:q.bodySeen,heat:${heat},
      hero:q.h&&[q.h.x,q.h.z],hint:${context},phase:q.radar?.portSpur?.trip?.phase})`).catch(()=>null));
    throw error;
  }
};
module.exports.matchesClerkBody=matchesClerkBody;
