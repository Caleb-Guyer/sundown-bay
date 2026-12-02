// The same directional keys drive the local simulation and the headless browser.
function steer(position, target, yaw) {
  const dx=target.x-position.x,dz=target.z-position.z;
  const octant=(Math.round((Math.atan2(dx,dz)-yaw)/(Math.PI/4))%8+8)%8;
  return [["KeyW"],["KeyW","KeyD"],["KeyD"],["KeyS","KeyD"],
    ["KeyS"],["KeyS","KeyA"],["KeyA"],["KeyW","KeyA"]][octant];
}

function seed(storage,mode) {
  const lead=mode==="street"?"guest":"frankie";
  const unit={met:true,solo:true,lead};
  unit[lead]={x:150.8,z:27.5,yaw:0};
  unit[lead==="guest"?"frankie":"guest"]={x:79.2,z:8.4,yaw:0};
  storage.setItem("sundownBay.secondUnit.v1",JSON.stringify(unit));
  storage.setItem("sundownBay.publicRecord.v1",JSON.stringify({intro:true,stage:"meet"}));
  const save=JSON.parse(storage.getItem("sundownBay.v1")||"{}");
  save.wallet=310;
  save.civic={chapter:"parcel",houses:["flats"]};
  save.threads={rev:4,owned:["garnet"],wear:{guest:"garnet",frankie:"garnet"}};
  storage.setItem("sundownBay.v1",JSON.stringify(save));
  storage.setItem("sundownBay.camera",JSON.stringify({overhead:mode==="overhead"}));
  storage.setItem("sundownBay.audio","off");
}

module.exports={steer,seed};
