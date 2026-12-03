"use strict";

// Inputs for an actual timed run. The game owns the car, clock, gates and score.
module.exports=function driftPilot(street){
  const line=(street?[[-131,2.5],[-144,0],[-141.5,22],[-141.5,58],[-144,72],[-125,69.5],[-92,69.5],[-72,72],[-69.5,93]]:
    [[139,632],[119,638],[100,654],[114,670],[159,682],[180,703],[163,723],[112,739]]).map(([x,z])=>({x,z}));
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  let i=0;
  return (car,run)=>{
    const gate=run.gates[run.i],gap=distance(car,gate);
    while(i<line.length-1&&distance(car,line[i])<(distance(line[i],gate)<1&&!gate.finish?(street?13:8.8):4.7))i++;
    const goal=line[i],heading=Math.atan2(goal.x-car.x,goal.z-car.z)-car.yaw;
    const error=Math.atan2(Math.sin(heading),Math.cos(heading)),turn=error-car.yawRate*.29;
    const inputs=[];
    if(Math.abs(turn)>.045)inputs.push(turn>0?"KeyD":"KeyA");
    const corner=!gate.finish&&gap<14,speed=corner?12.8:Math.max(7,14-5*Math.abs(error));
    if(car.speed<speed+.2)inputs.push("KeyW");else if(car.speed>speed+.7)inputs.push("KeyS");
    if(corner&&Math.abs(error)>.23&&car.speed>5.3)inputs.push("Space");
    return inputs;
  };
};
