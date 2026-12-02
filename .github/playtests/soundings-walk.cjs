// Choose keyboard input on the pier or at the camp. Vehicles and people keep moving.
module.exports=function walkKeys(walk,hero,map,people,now,nextStep){
  const goal=walk.route[walk.leg];
  if(!goal||!hero||!map)return [];
  const [x,z,radius]=goal;
  if(Math.hypot(x-hero.x,z-hero.z)<radius){walk.leg++;walk.aim=null;return [];}
  if(!walk.aim||now>=walk.replan||Math.hypot(walk.aim.x-hero.x,walk.aim.z-hero.z)<.35){
    const bodies=(people||[]).filter(p=>!p.down&&Math.abs(p.x-hero.x)<30&&Math.abs(p.z-hero.z)<30)
      .map(p=>({x:p.x,z:p.z,w:.15,d:.15}));
    const obstacles={solids:map.solids.concat(bodies),cars:map.cars};
    const ashore=(x,z)=>!!BayMarina.landing(x,z,.24)||BayCut.land(x,z,.24);
    walk.aim=nextStep(hero,{x,z},radius*.94,obstacles,ashore);
    walk.replan=now+220;
  }
  const dx=walk.aim.x-hero.x,dz=walk.aim.z-hero.z,d=Math.hypot(dx,dz),yaw=map.cameraYaw;
  const f=dx*Math.sin(yaw)+dz*Math.cos(yaw),s=dx*Math.cos(yaw)-dz*Math.sin(yaw),keys=[];
  if(Math.abs(f)>d*.3)keys.push(f>0?"KeyW":"KeyS");
  if(Math.abs(s)>d*.3)keys.push(s>0?"KeyD":"KeyA");
  return keys;
};
