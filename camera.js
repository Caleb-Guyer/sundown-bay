/* Orbit and chase camera, sharing one continuous rig when entering or leaving a car. */
(() => {
  "use strict";
  const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
  const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
  const smooth=(a,b,rate,dt)=>a+(b-a)*-Math.expm1(-rate*dt);
  const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
  const overhang=v=>Math.max(0,(v?.footprint?.halfLength||0)-2);
  const chaseBoom=(v,blend,pace)=>4.55+blend*(2.25+pace*1.35+overhang(v)*2.55);
  // Sweep a small near-plane volume along the boom, including its height under awnings.
  function safeFraction(start,end,obstacles) {
    const dx=end.x-start.x,dy=end.y-start.y,dz=end.z-start.z;
    const len=Math.hypot(dx,dy,dz);
    if(len<.001)return 1;
    let limit=1;
    for(const o of obstacles){
      let entry=0,exit=limit;
      const pad=.23;
      const wx=o.w*.5+pad,wz=o.d*.5+pad;
      if(Math.min(start.x,end.x)>o.x+wx||Math.max(start.x,end.x)<o.x-wx||
         Math.min(start.z,end.z)>o.z+wz||Math.max(start.z,end.z)<o.z-wz)continue;
      const slab=(origin,dir,lo,hi)=>{
        if(Math.abs(dir)<.00001)return origin>lo&&origin<hi;
        let a=(lo-origin)/dir,b=(hi-origin)/dir;if(a>b)[a,b]=[b,a];
        entry=Math.max(entry,a);exit=Math.min(exit,b);return entry<=exit;
      };
      if(slab(start.x,dx,o.x-wx,o.x+wx)&&slab(start.z,dz,o.z-wz,o.z+wz)&&
         slab(start.y,dy,(o.bottom??0)-pad,(o.top??65)+pad)){
        // The pivot can brush a narrow pole. Let the camera leave its expanded hull.
        if(entry===0&&exit<.10)continue;
        limit=Math.min(limit,Math.max(0,entry-.07/len));
      }
    }
    return limit;
  }
  class BayCamera {
    constructor(obstacles,staticCity=false) {
      this.obstacles=obstacles;
      this.space=staticCity?new BayStreetSpace(obstacles,20):null;
      this.zoom=1;this.assist=false;this.sensitivity=1;
      this.reset({x:151,z:-27,yaw:0});
    }
    reset(subject,yaw=subject.yaw) {
      this.anchor={x:subject.x,z:subject.z};this.jumpLift=this.stuntAngle=0;
      this.subjectX=subject.x;this.subjectZ=subject.z;
      const long=overhang(subject)>0;
      this.yaw=this.wantedYaw=yaw;this.elevation=this.wantedElevation=long?.34:.255;
      this.distance=(long?chaseBoom(subject,1,0):4.6)*this.zoom;this.safeDistance=this.distance;
      this.lastLook=-20;this.manualAim=false;this.lastCarYaw=null;this.carBlend=long?1:0;this.lookBack=0;
      this.reversing=0;this.behindCar=false;this.hideActor=false;this.diving=false;
      this.waterTail=this.immersion=0;
    }
    orbit(dx,dy,time) {
      if(Math.abs(dx)+Math.abs(dy)<.02)return;
      this.wantedYaw+=clamp(dx,-240,240)*.00325*this.sensitivity;
      this.wantedElevation=clamp(this.wantedElevation+clamp(dy,-180,180)*.0027*this.sensitivity,this.diving?-.65:-.13,1.03);
      this.lastLook=time;this.manualAim=true;
    }
    changeZoom(amount){this.zoom=clamp(this.zoom+amount,.68,1.65);}
    // Both views cross the waterline at the same time as the surface and
    // underwater render passes switch, including the shallower return trip.
    waterline(swim,dt){
      const depth=swim.exit?0:swim.depth||0;
      this.immersion=this.diving?1:clamp(depth/BaySwimming.diveDepth,Math.max(0,this.immersion-2.15*dt),1);
      return this.diving?1-ease((depth-BaySwimming.diveDepth)/.75):ease(this.immersion);
    }
    swimEye(subject,swim,dt){
      const edge=this.waterline(swim,dt);
      if(this.diving)return (subject.y+.13)*(1-edge)-.006*edge;
      const exit=swim.exit,stand=exit?ease(exit.type==="launch"?1-exit.f:exit.f):swim.stand;
      const feet=exit?subject.y:swim.standY;
      const surface=Math.max(.08,subject.y+.31-.1*swim.stroke);
      const eye=surface+(.065-surface)*edge;
      return eye+(feet+1.57-eye)*stand;
    }
    recenter(heading,time){this.wantedYaw=this.yaw+wrap(heading-this.yaw);this.wantedElevation=.255;this.lastLook=time-.8;this.manualAim=false;}
    update(out,subject,vehicle,dt,time,options={}) {
      const speed=vehicle?Math.abs(vehicle.speed):0, pace=clamp(speed/31,0,1);
      // Allow a seat handoff and over twice the current travel in one frame.
      // A relocation beyond that belongs to a different patch of street.
      const maxTravel=12+2*Math.max(10,speed||0)*dt;
      const dx=subject.x-this.subjectX,dz=subject.z-this.subjectZ;
      const relocated=dx*dx+dz*dz>maxTravel*maxTravel;
      this.subjectX=subject.x;this.subjectZ=subject.z;
      const swim=options.swim;
      this.diving=!!swim?.underwater;
      if(!this.diving)this.wantedElevation=Math.max(-.13,this.wantedElevation);
      this.carBlend=smooth(this.carBlend,options.seat??(vehicle?1:0),5.2,dt);
      const b=this.carBlend;
      if(vehicle){
        const changed=this.lastCarYaw===null;
        const turn=changed?0:wrap(vehicle.yaw-this.lastCarYaw);this.lastCarYaw=vehicle.yaw;
        this.reversing=vehicle.speed< -2.7?Math.min(1,this.reversing+dt):0;
        if(this.reversing>.65)this.behindCar=true;
        if(vehicle.speed>2.4)this.behindCar=false;
        // A keyboard-only drive follows the road. After a look, hold that bearing until X.
        if(!vehicle.wrecked&&options.seat===undefined&&(this.assist||!this.manualAim)&&time-this.lastLook>2.15&&(speed>2.4||changed)){
          const direction=vehicle.yaw+(this.behindCar?Math.PI:0);
          this.wantedYaw+=turn*.34;
          this.wantedYaw+=wrap(direction-this.wantedYaw)*-Math.expm1(-(this.behindCar?1.75:2.35)*dt);
        }
      }else{this.lastCarYaw=null;this.reversing=0;this.behindCar=false;}
      this.yaw+=wrap(this.wantedYaw-this.yaw)*-Math.expm1(-28*dt);
      this.elevation=smooth(this.elevation,this.wantedElevation,24,dt);
      this.lookBack=smooth(this.lookBack,options.rear?Math.PI:0,12,dt);
      const stuntTarget=!this.manualAim&&vehicle?.oneWheel?Math.min(.43,vehicle.oneWheel.angle*.645):0;
      this.stuntAngle=stuntTarget||this.stuntAngle>.0001?smooth(this.stuntAngle,stuntTarget,4.5,dt):0;
      const heading=this.yaw+this.lookBack+this.stuntAngle,sn=Math.sin(heading),cs=Math.cos(heading);
      const anchor=this.anchor;
      if(relocated){anchor.x=subject.x;anchor.z=subject.z;}
      else{anchor.x=smooth(anchor.x,subject.x,17,dt);anchor.z=smooth(anchor.z,subject.z,17,dt);}
      // Keep a lagged anchor on the subject's side when it rounds a corner.
      this.jumpLift=smooth(this.jumpLift,vehicle?0:(options.lift||0)*.39,12,dt);
      const roll=vehicle?.rollover;
      // Keep the horizon level, tracking the rising centre of the body rather
      // than the chassis origin that swings over the roof when it overturns.
      const rise=roll?Math.max(0,roll.height+(Math.cos(roll.angle)-1)*bayCarLayout(vehicle.kind).glass[5]*.5):0;
      const ground=options.ground||0;
      let pivotY=ground+rise+(options.skate ? .84 : options.court?1.59:1.26)+(.10+.43*overhang(vehicle))*b+this.jumpLift;
      let aimLift=.27+b*.24,minHeight=ground+.46,waterline=0;
      // Keep the boom on the chest as its reference changes from feet to water.
      // Allow the last bit of vertical travel to settle after the handoff.
      if(swim){
        const exit=swim.exit,stand=exit?ease(exit.type==="launch"?1-exit.f:exit.f):swim.stand||0;
        const feet=exit?subject.y:swim.standY??ground;
        pivotY=subject.y+.15+stand*(feet+1.26-subject.y-.15);
        aimLift*=stand;
        minHeight=.4+stand*(feet+.06);
        this.waterTail=.4;
        waterline=this.waterline(swim,dt);
      }else if(this.waterTail>0){
        this.waterTail=Math.max(0,this.waterTail-dt);this.immersion=0;
      }
      if(this.waterTail>0&&!relocated&&anchor.y!=null){
        pivotY=smooth(anchor.y,pivotY,13,dt);
        aimLift=smooth(anchor.aimLift,aimLift,13,dt);
      }
      anchor.y=pivotY;anchor.aimLift=aimLift;
      const realPivot={x:subject.x,y:pivotY,z:subject.z};
      const anchorEye={x:anchor.x,y:pivotY,z:anchor.z};
      const nearby=(a,b)=>this.space?this.space.near(a.x,a.z,Math.max(Math.abs(a.x-b.x),Math.abs(a.z-b.z))+.24):this.obstacles;
      const free=safeFraction(realPivot,anchorEye,nearby(realPivot,anchorEye));
      const pivot={x:subject.x+(anchor.x-subject.x)*free,y:pivotY,z:subject.z+(anchor.z-subject.z)*free};
      this.distance=smooth(this.distance,(options.indoor?2.45:swim?(this.diving?3.35:4.25):options.flight?12.2+pace*2.8:options.skate?4.2+Math.min(1.3,speed*.11):options.court?5.35:chaseBoom(vehicle,b,pace))*this.zoom,6.5,dt);
      const shoulder=.47*(1-b),radius=this.distance,flat=Math.cos(this.elevation)*radius;
      const xOff=-sn*flat+cs*shoulder,zOff=-cs*flat-sn*shoulder;
      const yOff=Math.sin(this.elevation)*radius+.20*b;
      const eyeLevel=(x,z,y)=>{
        const height=this.diving?clamp(y,Math.min(-.17,BaySwimming.floor(x,z)+.29),-.15):Math.max(minHeight,y,options.terrain?options.terrain(x,z)+.46:-Infinity);
        return waterline?height+((this.diving?-.006:.065)-height)*waterline:height;
      };
      const ideal={x:pivot.x+xOff,z:pivot.z+zOff};
      ideal.y=eyeLevel(ideal.x,ideal.z,pivot.y+yOff);
      let clearance=safeFraction(pivot,ideal,nearby(pivot,ideal))*radius;
      if(this.diving||waterline){
        // Start retracting before the camera goes under. Interpolate the
        // crossing between samples instead of jumping a fifth of the boom.
        let previous=BaySwimming.floor(pivot.x,pivot.z);
        for(let i=1;i<=5;i++){
          const part=i*.2,bed=BaySwimming.floor(pivot.x+xOff*part,pivot.z+zOff*part);
          if(bed>-.54){
            const hit=part-.2+(previous<-.54?.2*(-.54-previous)/(bed-previous):0);
            clearance=Math.min(clearance,radius*(1-(1-Math.max(.05,hit))*(this.diving?1:waterline)));
            break;
          }
          previous=bed;
        }
      }
      this.safeDistance=relocated||clearance<this.safeDistance?clearance:smooth(this.safeDistance,clearance,5.6,dt);
      const ratio=clamp(this.safeDistance/radius,0,1);
      const lift=(1-clamp(this.safeDistance/(vehicle?3.8:2.1),0,1))*(vehicle?2.65:.72);
      const eye={x:pivot.x+xOff*ratio,z:pivot.z+zOff*ratio};
      eye.y=eyeLevel(eye.x,eye.z,pivot.y+yOff*ratio+lift);
      const safe=safeFraction(pivot,eye,nearby(pivot,eye));
      out.x=pivot.x+(eye.x-pivot.x)*safe;out.y=pivot.y+(eye.y-pivot.y)*safe;out.z=pivot.z+(eye.z-pivot.z)*safe;
      if(safe<1&&(swim||options.terrain))out.y=eyeLevel(out.x,out.z,out.y);
      const lead=b*(.70+pace*2.25), ahead=.38+lead;
      const aimX=pivot.x+sn*ahead+cs*shoulder*.75,aimZ=pivot.z+cs*ahead-sn*shoulder*.75;
      // On the tight ward landing the boom lifts over the player's shoulder as it retracts.
      // Carry that lift into the aim so a wall behind the player doesn't pitch the view at their shoes.
      const aimY=pivot.y+aimLift+(options.enclosedLanding?lift*.75:0);
      out.yaw=Math.atan2(aimX-out.x,aimZ-out.z);
      out.pitch=Math.atan2(aimY-out.y,Math.max(.15,Math.hypot(aimX-out.x,aimZ-out.z)));
      out.focal=options.court?1.19:1.56-b*(.04+.145*pace);
      this.hideActor=vehicle ? Math.hypot(out.x-subject.x,out.z-subject.z)<1.55&&out.y-ground<(vehicle.kind==="van"?2.9:1.85)
                             : Math.hypot(out.x-subject.x,out.z-subject.z)<.53&&out.y-ground<2.18;
    }
  }
  // The tripod stays on its mark while the driver passes it. Cut on travel,
  // a turn, or a blocked sightline so waiting at a light holds the same shot.
  class Roadside {
    constructor(rig){this.rig=rig;this.stop();}
    stop(){this.vehicle=null;this.mark=null;this.shot=0;this.retry=0;}
    start(v){this.stop();this.vehicle=v;}
    clear(p,q){
      const reach=Math.max(Math.abs(p.x-q.x),Math.abs(p.z-q.z))+.3;
      const obstacles=this.rig.space?this.rig.space.near(p.x,p.z,reach):this.rig.obstacles;
      return safeFraction(p,q,obstacles)===1;
    }
    frame(v,ground,dt){
      if(v!==this.vehicle||!v)return null;
      const y=ground(v.x,v.z),p={x:v.x,y:y+1,z:v.z};
      const direction=v.speed< -1?-1:1,heading=v.yaw+(direction<0?Math.PI:0);
      const sn=Math.sin(heading),cs=Math.cos(heading);
      let m=this.mark;
      if(m){
        const forward=(m.x-v.x)*m.sn+(m.z-v.z)*m.cs;
        if(forward< -9||Math.hypot(m.x-v.x,m.z-v.z)>36||
           Math.abs(v.speed)>2&&Math.abs(wrap(heading-m.heading))>.93||!this.clear(p,m)){
          this.mark=m=null;
        }
      }
      if(!m){
        this.retry=Math.max(0,this.retry-dt);if(this.retry>0)return null;
        const side=this.shot%2?-1:1,high=this.shot%2===1;
        for(const [ahead,offset,lift] of [[high?14:18,side*(high?9:7),high?4.8:1.75],
          [15,-side*7,2.7],[8,side*6,3.8],[6,-side*5,4.4]]){
          const x=v.x+sn*ahead+cs*offset,z=v.z+cs*ahead-sn*offset;
          const q={x,y:Math.max(y,ground(x,z))+lift,z,heading,sn,cs};
          if(!this.clear(p,q))continue;
          this.mark=m=q;this.shot++;break;
        }
        if(!m){this.retry=.25;return null;}
      }
      const lead=Math.min(2.6,Math.abs(v.speed)*.11);
      const cx=v.x+sn*lead,cz=v.z+cs*lead,range=Math.hypot(cx-m.x,cz-m.z);
      return {x:m.x,y:m.y,z:m.z,yaw:Math.atan2(cx-m.x,cz-m.z),
        pitch:Math.atan2(p.y-m.y,range),focal:clamp(1.23+range*.038,1.45,2.25),
        cx,cz,span:clamp(15+range*.49,18,32)};
    }
  }
  BayCamera.Roadside=Roadside;
  BayCamera.safeFraction=safeFraction;
  window.BayCamera=BayCamera;
})();
