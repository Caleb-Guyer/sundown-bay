/* Curbside approach and the continuous standing-to-seated pose, played both ways. */
(() => {
  "use strict";
  const {world,local}=BayDriving;
  const mix=(a,b,t)=>a+(b-a)*t;
  const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
  function outside(s,side){return {x:side*(s.hingeX+.43),z:s.back-.12};}
  function swinging(s,side,angle,x,z){
    const a=-side*angle,c=Math.cos(a),n=Math.sin(a),hx=side*s.hingeX;
    return {x:hx+(x-hx)*c+(z-s.hingeZ)*n,z:s.hingeZ-(x-hx)*n+(z-s.hingeZ)*c};
  }
  const doorSweeps=new WeakMap();
  function canOpen(s,side,clearLocal){
    const curb=outside(s,side);
    if(!clearLocal(curb.x,curb.z,.30)||!clearLocal(curb.x+side*.68,curb.z+.18,.30))return false;
    let sweeps=doorSweeps.get(s);
    if(!sweeps){sweeps={};doorSweeps.set(s,sweeps);}
    if(!sweeps[side]){
      const points=[];
      for(let i=0;i<=6;i++)for(const f of [.15,.55,1])
        points.push(swinging(s,side,i/6*1.13,side*s.hingeX,mix(s.hingeZ,s.back,f)));
      sweeps[side]=points;
    }
    for(const p of sweeps[side])if(!clearLocal(p.x,p.z,.13))return false;
    return true;
  }
  function pathLength(s,points,clearLocal){
    let length=0,depth=-Infinity;
    for(let j=1;j<points.length;j++){
      const a=points[j-1],b=points[j],d=Math.hypot(b.x-a.x,b.z-a.z),steps=Math.max(1,Math.ceil(d/.22));
      for(let i=0;i<=steps;i++){
        const x=mix(a.x,b.x,i/steps),z=mix(a.z,b.z,i/steps);
        if(!clearLocal(x,z,.28))return Infinity;
        const hull=Math.max(Math.abs(x)-s.track,Math.abs(z)-s.halfLength);
        if(hull<.20&&((j===1&&i===0)?false:hull<Math.min(.20,depth)-.001))return Infinity;
        depth=hull;
      }
      length+=d;
    }
    return length;
  }
  function plan(v,hero,exiting,clear,requiredSide=0,rear=false){
    const body=bayCarLayout(v.kind),s=rear?body.rearDoor:body,start=local(v,hero.x,hero.z);
    if(!s)return null;
    const cos=Math.cos(v.yaw),sin=Math.sin(v.yaw);
    const clearLocal=(x,z,r)=>clear(v.x+cos*x+sin*z,v.z-sin*x+cos*z,r);
    let best=null,cost=Infinity;
    for(const side of [-1,1]){
      if(requiredSide&&side!==requiredSide)continue;
      if(!canOpen(s,side,clearLocal))continue;
      const curb=outside(s,side);
      if(exiting)return {side,points:[]};
      const flank=s.track+.42,len=s.halfLength+.43,entrySide=start.x<0?-1:1;
      const penalty=side===1?.70:0;
      const direct=pathLength(s,[start,curb],clearLocal)+penalty;
      if(Number.isFinite(direct)){
        // No path around a bumper can shorten a clear straight walk to this door.
        if(direct<cost){cost=direct;best={side,points:[world(v,curb.x,curb.z)]};}
        continue;
      }
      const paths=[];
      for(const end of [-len,len]){
        const far={x:entrySide*flank,z:end},near={x:side*flank,z:end};
        paths.push([start,near,curb]);
        if(entrySide!==side)paths.push([start,far,near,curb]);
      }
      for(const path of paths){
        const d=pathLength(s,path,clearLocal)+penalty;
        if(d<cost){cost=d;best={side,points:path.slice(1).map(q=>world(v,q.x,q.z))};}
      }
    }
    return best;
  }
  function setDoor(v,side,angle,passenger,rear){
    if(rear){(v.rearDoors||={})[side]=angle;}
    else if(passenger)v.passengerDoor=angle;
    else{v.doorAngle=angle;v.doorSide=side;}
  }
  function pose(v,side,p,hero,m,ground,dt,passenger=false,rear=false){
    const layout=bayCarLayout(v.kind),s=rear?layout.rearDoor:layout,bodyY=ground(v.x,v.z,0)+.008;
    const r=m.ride||(m.ride={handle:[0,0,0]});
    r.side=side;r.seatY=s.seatY;r.floor=s.floorY;r.steer=v.steer;r.passenger=passenger;
    if(p===1){
      // Once the door latches, the occupant moves with the chassis.
      const x=(passenger?side:-1)*s.seatX,pt=world(v,x,s.seatZ);
      hero.x=pt.x;hero.z=pt.z;hero.y=bodyY;hero.yaw=v.yaw;
      setDoor(v,side,0,passenger,rear);
      r.seat=r.inner=r.outer=1;r.latchDip=r.duck=r.reach=r.pull=0;
      r.handle[0]=side*s.grabX-x;r.handle[1]=s.grabY;r.handle[2]=s.grabZ-s.seatZ;
      r.brace=passenger?smooth(.02,.09,v.pitch||0):0;
      r.sway=passenger?Math.max(-1,Math.min(1,(v.yawRate||0)*(v.speed||0)/12)):0;
      m.step(dt,0,0);return;
    }
    r.brace=r.sway=0;
    const curb=outside(s,side);
    const open=smooth(.13,.37,p)*(1-smooth(.585,.935,p)),door=1.13*open;
    const seat=smooth(.33,.79,p),across=side>0&&!passenger?smooth(.85,1,p):0;
    const latch=smooth(0,.10,p)*(1-smooth(.205,.35,p));
    const pull=smooth(.48,.635,p)*(1-smooth(.855,.955,p));
    const stepAside=Math.sin(door)*(1-.35*open)*(1-smooth(.35,.63,p));
    const outsideHandle=swinging(s,side,door,side*s.handleX,s.handleZ);
    const insideHandle=swinging(s,side,door,side*s.grabX,s.grabZ);
    let x=mix(curb.x,side*s.seatX,seat)+side*(s.hingeZ-s.handleZ)*stepAside;
    let z=mix(curb.z,s.seatZ,seat)+.20*stepAside;
    // The hips follow the moving handhold until the weight is on the seat.
    x=mix(x,outsideHandle.x+side*.32,latch);
    z=mix(z,outsideHandle.z-.24,latch);
    x=mix(x,insideHandle.x-side*.39,pull)-2*s.seatX*across;
    z=mix(z,insideHandle.z-.27,pull);
    const pt=world(v,x,z),twist=-side*.63*(1-smooth(.26,.75,p))+side*.64*smooth(.27,.48,p)*(1-smooth(.53,.82,p));
    hero.x=pt.x;hero.z=pt.z;hero.y=mix(ground(pt.x,pt.z,bodyY),bodyY,seat);
    hero.yaw=v.yaw+twist;
    setDoor(v,side,door,passenger,rear);
    r.seat=seat;
    r.latchDip=latch*Math.max(.06,.97-s.handleY);
    r.duck=latch*.84+
      smooth(.20,.46,p)*(1-smooth(.56,.86,p));
    r.inner=smooth(.29,.68,p);r.outer=smooth(.53,.88,p);
    r.reach=smooth(.006,.105,p)*(1-smooth(.215,.33,p));
    r.pull=pull;
    const inside=p>.425,handle=inside?insideHandle:outsideHandle;
    const c=Math.cos(twist),n=Math.sin(twist);
    r.handle[0]=(handle.x-x)*c-(handle.z-z)*n;
    r.handle[1]=bodyY+(inside?s.grabY:s.handleY)-hero.y;
    r.handle[2]=(handle.x-x)*n+(handle.z-z)*c;
    m.step(dt,0,0);
  }
  function walkPath(actor,motion,path,dt,ground,speed=2.85){
    const q=path[0];if(!q)return true;
    const dx=q.x-actor.x,dz=q.z-actor.z,len=Math.hypot(dx,dz),step=Math.min(len,dt*speed);
    const old=actor.yaw;
    if(len>.001){
      actor.x+=dx*step/len;actor.z+=dz*step/len;
      const turn=Math.atan2(dx,dz)-old;
      actor.yaw=old+Math.atan2(Math.sin(turn),Math.cos(turn))*-Math.expm1(-15*dt);
    }
    actor.y=ground(actor.x,actor.z,actor.y);motion.step(dt,step,dt?(actor.yaw-old)/dt:0);
    if(len<=step+.001)path.shift();return !path.length;
  }
  // A restrained occupant has a short hip excursion, a longer upper-body swing
  // and a later head/limb rebound. Sample the damped response in cabin space so
  // different render rates and late-arriving room snapshots give the same pose.
  function benchImpact(v,nx,nz,speed,left,right,now){
    const length=Math.hypot(nx,nz);
    if(speed<17||!(left||right)||length<.001||v.rearImpact&&now-v.rearImpact.at<180)return null;
    const sn=Math.sin(v.yaw),cs=Math.cos(v.yaw),force=Math.min(1.65,(speed-12)/18)/length;
    const x=Math.round((cs*nx-sn*nz)*force*100)/100,z=Math.round((sn*nx+cs*nz)*force*100)/100;
    return v.rearImpact={at:now,x,z,left:left||"",right:right||""};
  }
  const roofPose=Object.freeze({x:0,y:.045,z:0,pitch:.27,roll:0,head:.38,neck:0,arms:.5,side:0});
  function benchPose(v,side,who,now){
    if(!who)return null;
    const hit=v.rearImpact,roll=v.rollover;
    const age=hit&&who===(side<0?hit.left:hit.right)?Math.max(0,(now-hit.at)/1000):2;
    if(age>=1.8&&!roll)return v.wrecked?.inverted?roofPose:null;
    const wave=(rate,drag)=>age<1.8?Math.exp(-drag*age)*Math.sin(rate*age)*Math.min(1,(1.8-age)*5):0;
    const hx=age<1.8?hit.x:0,hz=age<1.8?hit.z:0;
    const angle=roll?.angle??(v.wrecked?.inverted?Math.PI:0),gravity=Math.sin(angle),inverted=(1-Math.cos(angle))*.5;
    const hip=wave(15,4.8),chest=wave(10,3.4),head=wave(8,2.9),limb=wave(8.8,2.7);
    const bound=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
    // Outside shoulder reaches its door first. The seat back and front seat
    // similarly limit rearward/forward travel; knees and hands can still fold.
    return {x:side*bound(side*(hx*hip+gravity*.35)*.12,-.15,.075),
      y:inverted*.045-Math.abs(hz*hip)*.038,z:bound(hz*hip*.15,-.075,.18),
      pitch:bound(hz*chest*1.2+inverted*.27,-.32,1.02),
      roll:-side*bound(side*(hx*chest+gravity*.62),-.72,.48),
      head:bound(hz*head*1.3+inverted*.38,-.45,1.13),
      neck:-side*bound(side*(hx*head+gravity*.74),-.78,.52),
      arms:bound(hz*limb+inverted*.5,-.76,1),side:bound(hx*limb+gravity*.42,-.85,.85)};
  }
  window.BayCarAccess={plan,pose,setDoor,outside,walkPath,benchImpact,benchPose};
})();
