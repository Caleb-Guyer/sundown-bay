/* Portside's timing cards follow the car's motion across the ground. */
(() => {
  "use strict";
  const board={x:148,z:640.55,name:"Old Quarry timing board"};
  const street={id:"port",name:"Three Corners",host:"Portside Tire",limit:90,base:150,radius:16,
    gates:[{x:-144,z:0,name:"Freight corner"},{x:-144,z:72,name:"North gate"},{x:-72,z:72,name:"Foundry turn"}]};
  const hill={id:"hill",name:"Chalk on the Cut",host:"Lena Ríos",limit:80,base:170,radius:13,
    gates:[{x:100,z:654,name:"Scales bend"},{x:180,z:703,name:"Crusher elbow"},{x:112,z:739,name:"Weighbridge line",finish:true}]};
  const courses=[street,hill];
  function better(a,b){return !b||a.points>b.points||a.points===b.points&&a.time<b.time;}
  function read(raw){
    const cards={};
    for(const {id} of courses){
      const r=raw?.[id];
      if(r&&Number.isSafeInteger(r.points)&&r.points>0&&r.points<=9999&&Number.isFinite(r.time)&&r.time>0&&r.time<=90&&typeof r.car==="string"){
        cards[id]={points:r.points,time:r.time,car:r.car.slice(0,80),lead:r.lead==="romy"?"romy":"jules"};
      }
    }
    return cards;
  }
  function score(run,v,dt){
    const gate=run.gates[run.i],range=Math.hypot(v.x-gate.x,v.z-gate.z);
    if(gate.finish)return range<6&&Math.hypot(v.vx,v.vz)>2?"finish":"";
    if(range>run.course.radius){
      if(!run.inside)return "";
      const points=run.qualified?Math.max(1,Math.round(run.pointsThisTurn)):0;
      run.inside=run.qualified=false;run.slide=run.pointsThisTurn=run.scoredMeters=0;
      if(!points)return "miss";
      run.points+=points;run.lastTurn=points;return "signed";
    }
    run.inside=true;
    const sine=Math.sin(v.yaw),cosine=Math.cos(v.yaw);
    const along=v.vx*sine+v.vz*cosine,across=Math.abs(v.vx*cosine-v.vz*sine);
    const angle=Math.atan2(across,Math.max(.01,along));
    if(along>4.5&&angle>.12&&angle<1.24&&v.slip>.18){
      run.slide+=dt;
      const speed=Math.hypot(along,across),meters=Math.min(speed*dt,Math.max(0,2*run.course.radius-run.scoredMeters));
      run.scoredMeters+=meters;
      run.pointsThisTurn+=meters*(across/speed)*(10+Math.min(18,along))*(1-range/run.course.radius*.5);
      if(run.slide>=.32)run.qualified=true;
    }else if(!run.qualified){run.slide=run.pointsThisTurn=run.scoredMeters=0;}
    return "";
  }
  window.BayDriftCard={board,street,hill,courses,read,better,score};
})();
