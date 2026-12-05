// Stage the keyboard driver a short distance before a real bend on the displayed GPS route.
module.exports=function maraJunction(map){
  const points=map.route.points,traffic=map.cars.concat(map.motos?.all||[],map.transit?.bus||[]);
  for(let i=2;i<points.length-2;i++){
    const a=points[i-1],b=points[i],c=points[i+1];
    const length=Math.hypot(b.x-a.x,b.z-a.z),next=Math.hypot(c.x-b.x,c.z-b.z);
    if(length<17||next<5)continue;
    const dx=(b.x-a.x)/length,dz=(b.z-a.z)/length;
    if(Math.abs(dx*(c.z-b.z)-dz*(c.x-b.x))<next*.5)continue;
    for(const range of [14,11,16])for(const lane of [2,3.6]){
      const x=b.x-range*dx+lane*dz,z=b.z-range*dz-lane*dx;
      const clear=traffic.every(v=>{
        const ahead=(v.x-x)*dx+(v.z-z)*dz,beside=(v.x-x)*dz-(v.z-z)*dx;
        return v===map.streetCar||Math.abs(beside)>2.8||ahead< -5||ahead>range+5;
      });
      if(clear)return {x,z,yaw:Math.atan2(dx,dz),corner:{x:b.x,z:b.z}};
    }
  }
  return null;
};
