// Use the course's real centreline with the same steering and traffic checks as the coast race pilot.
module.exports=function palmaRoad(track){
  return {track,sample(at,lane=0){
    const wrap=d=>(d%track.length+track.length)%track.length;
    const p=track.sample(wrap(at)),a=track.sample(wrap(at-1)),b=track.sample(wrap(at+1));
    p.yaw=Math.atan2(b.x-a.x,b.z-a.z);
    p.x+=Math.cos(p.yaw)*lane;p.z-=Math.sin(p.yaw)*lane;return p;
  }};
};
