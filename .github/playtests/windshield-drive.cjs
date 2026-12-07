// Use a driver already in the traffic simulation. Only the approach is staged.
function headOnApproach(q){
  const v=q.cars.find(v=>v.path&&v.kind==="hatch"&&!v.owner&&!v.stockId&&!v.greenId&&!v.guestId&&!v.freightRun&&!v.wrecked);
  if(!v)throw Error("Could not find an occupied hatchback");
  const z=-229;
  const path=[{x:131,z},{x:65,z}];
  BayDriving.settle(v);
  Object.assign(v,{x:105,z,yaw:-Math.PI/2,path,corner:1,wait:0,pace:25,speed:25,vx:-25,vz:0});
  Object.assign(q.faro,{x:100,z,yaw:Math.PI/2,speed:32,vx:32,vz:0,yawRate:0});
  q.oncoming=v;
  q.crashProof={player:{},driver:{}};
}
function recordEjections(q){
  const record=(key,actor)=>{
    const f=actor?.down?.fall;
    if(!f?.ejection)return;
    const m=q.crashProof[key];
    if(!m.start)m.start=[actor.x,actor.z];
    if(!f.ejection.landed){
      m.air=true;
      m.peak=Math.max(m.peak||0,f.lift);
    }else if(!m.landing){
      m.landing=[actor.x,actor.z];
    }
  };
  record("player",q.hero);record("driver",q.oncoming.owner);
  if(q.guest)record("shotgun",q.guest);
}
module.exports={headOnApproach,recordEjections};
