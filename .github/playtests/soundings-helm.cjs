// The pilot only chooses player keys. The game's outboard moves and stops the boat.
module.exports=function soundingKeys(v,target,arrival){
  const dx=target.x-v.x,dz=target.z-v.z,range=Math.hypot(dx,dz);
  if(range<arrival){
    if(v.speed>.35)return ["KeyS"];
    return ["KeyF"];
  }
  const bearing=Math.atan2(dx,dz);
  const error=Math.atan2(Math.sin(bearing-v.yaw),Math.cos(bearing-v.yaw));
  const aim=error-v.yawRate*.37,keys=[];
  if(Math.abs(aim)>.055)keys.push(aim>0?"KeyD":"KeyA");
  const cornerSpeed=Math.max(3.4,13*Math.max(0,Math.cos(error)));
  const stopSpeed=Math.sqrt(9*Math.max(1,range-arrival+.65));
  const wanted=Math.min(cornerSpeed,stopSpeed);
  if(v.speed<wanted-.35)keys.push("KeyW");
  else if(v.speed>wanted+.65)keys.push("KeyS");
  return keys;
};
