/* Short-lived street action. Only nearby people and recent marks need simulation. */
(() => {
  "use strict";
  const weapons=[null,{name:"Sidearm",size:8,range:38,cycle:.25,reload:1.1,damage:34,angles:[0]},
    {name:"Scattergun",size:3,range:19,cycle:.68,reload:1.55,damage:52,angles:[0,-.085,.085]},
    {name:"Sniper rifle",size:4,range:138,cycle:.94,reload:1.8,damage:70,angles:[0]},
    {name:"RPG",size:1,range:92,cycle:1.15,reload:2.9,damage:160,angles:[0]}];
  const levels=[0,3,8,16,27,39,60];
  function level(points){let n=0;while(n<6&&points>=levels[n+1])n++;return n;}
  const eligible=p=>!p.onTour&&!p.palmManaged&&!p.palmPassenger&&!p.down;
  class Action {
    constructor(){this.slot=0;this.rounds=weapons.map(w=>w?.size||0);this.cool=0;this.loading=0;this.flash=0;
      this.traces=[];this.marks=[];this.rockets=[];this.bursts=[];this.count=0;this.lastFalls=[];this.report=0;this.witness=0;
      this.bumperTouches=new WeakMap();}
    equip(slot){if(this.slot===slot||!Number.isInteger(slot)||slot<0||slot>=weapons.length)return;this.slot=slot;this.loading=slot&&!this.rounds[slot]?weapons[slot].reload:0;this.flash=0;}
    tick(dt){
      this.cool=Math.max(0,this.cool-dt);this.flash=Math.max(0,this.flash-dt);
      this.report=Math.max(0,this.report-dt);this.witness=Math.max(0,this.witness-dt);
      if(this.loading){this.loading=Math.max(0,this.loading-dt);if(!this.loading&&this.slot)this.rounds[this.slot]=weapons[this.slot].size;}
      for(const list of [this.traces,this.marks,this.bursts]){
        for(let i=list.length-1;i>=0;i--)if((list[i].life-=dt)<=0)list.splice(i,1);
      }
    }
    fall(p,yaw,lethal=false,cabin=null,force=1.6,side=Math.sin((p.yaw||0)-yaw)){
      if(cabin?p.down:!eligible(p))return false;
      p.down={age:0,duration:lethal?32:12,dead:lethal,origin:{x:p.x,z:p.z}};p.moving=false;p.startle=p.sprayPose=null;p.flee=null;
      this.lastFalls.push(p);this.count++;
      if(cabin){p.down.seatedIn=cabin.car;p.down.side=cabin.side;return true;}
      startFall(p.down,yaw,force,side,p.yaw);
      if(this.marks.length>=20)this.marks.shift();
      this.marks.push({x:p.x+.36*Math.sin(yaw),z:p.z+.36*Math.cos(yaw),yaw,life:19});
      return true;
    }
    impulse(p,yaw,force,side=0,lethal=false){
      const d=p.down;
      if(!d||d.assigned||!kickFall(p,yaw,force,side))return false;
      if(lethal&&!d.dead){d.dead=true;d.age=0;d.duration=32;}
      else if(!d.dead)d.age=Math.min(d.age,d.duration-standTime-1.5);
      return true;
    }
    scatter(people,origin){
      for(const p of people){
        if(!eligible(p)||p.streetPost||p.patrolFoot||Math.hypot(p.x-origin.x,p.z-origin.z)>16)continue;
        p.flee={yaw:Math.atan2(p.x-origin.x,p.z-origin.z),left:1.8};
      }
    }
    trace(hero,yaw,people,cars,obstacles,ground,rise=0,cabin=null,emptyDistance=Infinity,w=weapons[this.slot]){
      if(!w)return null;
      const s=Math.sin(yaw),c=Math.cos(yaw),eye={x:hero.x,y:hero.y+1.2,z:hero.z};
      const reach=w.range/Math.hypot(1,rise);
      const end={x:eye.x+s*reach,y:eye.y+rise*reach,z:eye.z+c*reach};
      let wall=reach*BayCamera.safeFraction(eye,end,obstacles);
      if(rise<0&&w===weapons[4]){
        for(let d=1;d<wall;d+=1){if(eye.y+rise*d<=ground(eye.x+s*d,eye.z+c*d)+.12){wall=d;break;}}
      }
      let limit=wall,hit=null,vehicle=null,layer="body",seat=null;
      for(const v of cars){
        const dx=v.x-eye.x,dz=v.z-eye.z,d=dx*s+dz*c;
        const hull=v.streetHull,extent=hull?.reach||3;
        if(d<=0||d-extent>limit||Math.abs(dx*c-dz*s)>extent)continue;
        const base=hull?(v.y||0):cabin?cabin.ground(v):ground(v.x,v.z);
        const mid=base+(hull?hull.lift:.85);
        if(Math.abs(mid-eye.y-d*rise)>(hull?.height||1.25))continue;
        // Clip against the vehicle silhouette using its own heading.
        const aboveDeck=hull&&v.kind==="patrol"&&eye.y+d*rise>base+.98;
        const q=BayDriving.local(v,eye.x,eye.z),b=yaw-v.yaw,body=aboveDeck?{track:.79,halfLength:1.16}:hull||bayCarLayout(v.kind);
        let near=0,far=wall;
        for(const [pos,dir,half] of [[q.x,Math.sin(b),body.track+.12],[q.z,Math.cos(b),body.halfLength]]){
          if(Math.abs(dir)<.00001){if(Math.abs(pos)>half){far=-1;break;}}
          else{const t=(-half-pos)/dir,u=(half-pos)/dir;near=Math.max(near,Math.min(t,u));far=Math.min(far,Math.max(t,u));}
        }
        if(near>far||near>limit)continue;
        let at=near,material="body",person=null;
        const coach=cabin?.coach===v;
        if((!hull||coach)&&!v.wrecked&&cabin){
          const pose=coach?v:cabin.pose(v),pane=BayVehicleGlass.ray(pose,eye,yaw,rise,base,far);
          if(pane){
            at=pane.distance;material=pane.layer;
            if(material==="opening"){
              at=far;material="body";
              for(const occupant of coach?cabin.coachRiders:[-1,1]){
                if(coach&&(occupant.stage!=="ride"||!occupant.seat))continue;
                const side=coach?(occupant===cabin.coachRiders[0]?-1:occupant.id):occupant;
                const actor=coach?occupant:v.downSeats?.[side]||cabin.actor(v,side);
                if(!actor)continue;
                const t=BayVehicleGlass.seatRay(pose,side,eye,yaw,rise,base,at,coach?actor.seat:null);
                if(t==null||t<pane.distance-.03||t>at)continue;
                at=t;material="seat";person={car:v,side,actor};
              }
            }
          }
        }
        if(at<=limit){limit=at;vehicle=v;layer=material;seat=person;}
      }
      for(const p of people){
        const down=p.down,fall=down?.fall;
        if(down?(!fall||down.seatedIn||down.inCare||down.assigned):!eligible(p))continue;
        if(cabin?.coachRiders&&p.stage==="ride"&&p.seat&&cabin.coachRiders.includes(p))continue;
        const reach=fall?fall.direction*Math.sin(fall.pitch)*.72:0;
        const dx=p.x+reach*Math.sin(p.yaw||0)-eye.x,dz=p.z+reach*Math.cos(p.yaw||0)-eye.z,d=dx*s+dz*c;
        const upright=fall?Math.abs(Math.cos(fall.pitch)):1;
        const torso=(Number.isFinite(p.y)?p.y:ground(p.x,p.z))+(fall?.lift||0)+.29+.84*upright;
        const halfHeight=fall ? .32+.60*upright : 1;
        if(d<.35||d>=limit||Math.abs(dx*c-dz*s)>.46+Math.min(.37,.021*d)||Math.abs(torso-eye.y-d*rise)>halfHeight)continue;
        hit=p;limit=d;
      }
      if(!hit&&!vehicle&&wall===reach)limit=Math.min(limit,emptyDistance);
      return {hit,vehicle,layer,seat,x:eye.x+s*limit,y:eye.y+rise*limit,z:eye.z+c*limit};
    }
    fire(hero,yaw,people,cars,obstacles,ground,rise=0,cabin=null){
      const w=weapons[this.slot];if(!w||this.cool||this.loading)return null;
      this.lastFalls.length=0;
      this.cool=w.cycle;this.flash=.16;this.rounds[this.slot]--;
      if(!this.rounds[this.slot])this.loading=w.reload;
      let hits=0;const vehicles=[],panes=[],seats=[],rays=[];
      for(const offset of w.angles){
        const a=yaw+offset,ray=this.trace(hero,a,people,cars,obstacles,ground,rise,cabin);
        const {hit,vehicle,layer,seat}=ray;
        rays.push(ray);
        if(this.slot===4){
          this.launch({x:hero.x,y:hero.y+1.2,z:hero.z},ray,a,vehicle);continue;
        }
        if(hit?.down)this.impulse(hit,a,this.slot===3?4:2.5,Math.sin(a-(hit.yaw||0)),true);
        else if(hit&&this.fall(hit,a,!!(hit.streetPost||hit.patrolFoot||this.slot>=2)))hits++;
        if(!hit&&vehicle){
          if(layer==="glass"){if(!panes.includes(vehicle))panes.push(vehicle);}
          else if(layer==="seat"){if(!seat.actor.down&&!seats.some(s=>s.actor===seat.actor))seats.push(seat);}
          else if(!vehicles.includes(vehicle))vehicles.push(vehicle);
        }
        this.traces.push({x:hero.x+Math.sin(a)*.55,z:hero.z+Math.cos(a)*.55,y:hero.y+1.2,ex:ray.x,ez:ray.z,ey:ray.y,yaw:a,life:.15});
      }
      this.scatter(people,hero);return {hits,vehicles,panes,seats,rays};
    }
    launch(start,end,yaw,vehicle,guard=false){
      const distance=Math.hypot(end.x-start.x,end.y-start.y,end.z-start.z);
      this.rockets.push({start,end:{x:end.x,y:end.y,z:end.z},yaw,vehicle,guard,progress:0,duration:Math.max(.09,distance/56)});
    }
    advanceRockets(dt,impact){
      for(let i=this.rockets.length-1;i>=0;i--){
        const r=this.rockets[i];r.progress=Math.min(1,r.progress+dt/r.duration);
        if(r.progress<1)continue;
        this.rockets.splice(i,1);this.bursts.push({...r.end,life:.45});impact(r);
      }
    }
    movingBumper(v,motion=v?.impactSlide,threshold=5.6){
      if(!v||v.jumpFlight)return false;
      const speed=Math.abs(v.speed||0);
      if(speed>=threshold)return true;
      const spin=Math.abs(motion?.spin??motion?.yawRate??0);
      if(!spin)return false;
      const body=bayCarLayout(v.kind);
      return speed+spin*Math.hypot(body.halfLength+.18,body.track+.27)>=threshold;
    }
    bumper(v,people,ground,motion=v?.impactSlide){
      if(!this.movingBumper(v,motion))return 0;
      this.lastFalls.length=0;
      const body=bayCarLayout(v.kind),reach=body.halfLength+1;let hits=0;
      const moving=motion&&(motion.vx||motion.vz),spin=motion?.spin??motion?.yawRate??0;
      const vx=moving?motion.vx:Math.sin(v.yaw)*v.speed,vz=moving?motion.vz:Math.cos(v.yaw)*v.speed;
      for(const p of people){
        if(Math.abs(v.x-p.x)>reach||Math.abs(v.z-p.z)>reach)continue;
        const d=p.down;
        if(d?(!d.fall||d.seatedIn||d.inCare||d.assigned):!eligible(p))continue;
        if(d?.fall?.ejection?.vehicle===v&&!d.fall.ejection.landed)continue;
        const q=BayDriving.local(v,p.x,p.z);
        if(Math.abs(q.x)>body.track+.27||Math.abs(q.z)>body.halfLength+.18)continue;
        const feet=Number.isFinite(p.y)?p.y:ground(p.x,p.z);
        if(Math.abs(feet+(d?.fall.lift||0)-ground(v.x,v.z))>1.15)continue;
        // In a fishtail the tail and the nose sweep in opposite directions.
        const x=vx+spin*(p.z-v.z),z=vz-spin*(p.x-v.x),speed=Math.hypot(x,z);
        if(speed<5.6)continue;
        const yaw=Math.atan2(x,z),force=Math.min(10,speed*.32),side=q.x/body.track;
        if(d){
          // A bumper carries a loose body once on contact. Passing over it for
          // several frames must not count as several launches (or new victims).
          const last=this.bumperTouches.get(d);
          if(!last||last.v!==v||d.age-last.age>.4){
            this.impulse(p,yaw,force,side,speed>=14);
          }
          if(last){last.v=v;last.age=d.age;}else this.bumperTouches.set(d,{v,age:d.age});
        }else if(this.fall(p,yaw,speed>=14,null,force,side))hits++;
        if(!d&&p.down)this.bumperTouches.set(p.down,{v,age:p.down.age});
      }
      if(hits)this.scatter(people,v);return hits;
    }
  }
  const bounded=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  function startFall(d,yaw,force,side=0,facing=yaw,options={}){
    const twist=Math.max(-1,Math.min(1,side));
    const kick=Math.min(9,1+force);
    const direction=Math.cos(facing-yaw)<0?-1:1;
    d.fall={yaw,direction,turnTo:yaw+(direction<0?Math.PI:0),turnLeft:.30,travel:force,lift:Math.max(0,options.lift||0),
      up:options.up??Math.max(0,force-1)*.78,pitch:0,spin:bounded(options.spin??(4+force*.42),-12,12),
      roll:0,twist:twist*(1+force*.6),restPitch:null,settled:false,revision:0,
      joints:[0,0,0,0],rates:[kick*(.88-twist*.34),kick*(.88+twist*.34),kick*(.53+twist*.22),kick*(.53-twist*.22)],
      elbows:[0,0],knees:[0,0],endRates:[kick*.43,kick*.31,-kick*.26,-kick*.18],
      headPitch:0,headRate:-kick*.15,chestTwist:0,chestRate:twist*kick*.48,gradeAlong:0,gradeAcross:0};
    return d.fall;
  }
  function kickFall(p,yaw,force,side=0){
    const f=p.down?.fall;
    if(!f||p.down.seatedIn||p.down.inCare||!(force>0))return false;
    const vx=Math.sin(f.yaw)*f.travel+Math.sin(yaw)*force,vz=Math.cos(f.yaw)*f.travel+Math.cos(yaw)*force;
    f.travel=Math.min(15,Math.hypot(vx,vz));f.yaw=Math.atan2(vx,vz);
    f.settled=false;f.restPitch=null;f.turnLeft=0;f.revision++;
    f.passedMomentum=false;f.struckBody=null;
    f.up=Math.min(9,Math.max(0,f.up)+force*.75);
    const turn=Math.cos((p.yaw??yaw)-yaw)*f.direction;
    f.spin=bounded(f.spin+force*.8*turn,-12,12);
    f.twist=bounded(f.twist+bounded(side,-1,1)*force*.8,-8,8);
    f.headRate-=force*turn*.32;
    return true;
  }
  // Shoulders/hips carry the first impulse. Wrists, shins and the head
  // lag behind their parent, then catch up or rebound at the joint limit.
  function stepLimbs(f,h,impact,spinChange){
    const landed=f.lift<.025,gravity=Math.sin(f.pitch)*f.direction;
    const sideLoad=Math.sin(f.roll)+f.twist*.13;
    const pitch=f.pitch*f.direction,torsoHeight=Math.cos(pitch),torsoForward=Math.sin(pitch);
    for(let i=0;i<4;i++){
      const arm=i<2,j=i%2,side=j?1:-1;
      const joint=f.joints[i],rate=f.rates[i],end=arm?f.elbows:f.knees;
      const landing=impact*bounded(1+side*sideLoad,.25,1.75);
      const drive=(arm?1.25:.58)*f.spin+gravity*(arm?2:-1)+side*f.twist*.8;
      f.rates[i]+=((drive-joint*(arm?23:31)-rate*(landed?9:2.5))*h)
        -spinChange*(arm?.16:.09)+landing*(arm?-.48:.34);
      const upper=arm?1.45:1.24,lower=arm?-.26:-.33;
      f.joints[i]=bounded(joint+f.rates[i]*h,lower,upper);
      if((f.joints[i]===upper&&f.rates[i]>0)||(f.joints[i]===lower&&f.rates[i]<0))f.rates[i]*=-.24;
      f.endRates[i]+=(rate-f.rates[i])*(arm?.64:-.55)+landing*(arm?.38:.32)
        +(gravity*(arm?1.6:1.1)-end[j]*(arm?21:29)-f.endRates[i]*(landed?8:2.4))*h;
      if(f.lift<.22){
        // Two-link contact proxy from the dressed rig's shoulder/hip. A hand
        // catching the pavement folds the elbow before the opposite hand lands.
        const bend=side<0?.23:.1;
        const upperAngle=pitch+(arm?-.16-.62*f.joints[i]:-bend-.63*f.joints[i]);
        const lowerAngle=arm?upperAngle-(side<0?.38:.15)-.34*f.joints[i]-end[j]:pitch+bend+.79*f.joints[i]+end[j];
        const upperLen=arm?.23:.42,lowerLen=arm?.19:.38;
        const su=Math.sin(upperAngle),cu=Math.cos(upperAngle),sl=Math.sin(lowerAngle),cl=Math.cos(lowerAngle);
        const grade=f.gradeAlong,pelvis=f.lift+.18+.77*Math.abs(torsoHeight);
        const socket=pelvis+(arm?.44:0)*(torsoHeight-grade*torsoForward)+side*(arm?.21:.10)*(Math.sin(f.roll)-f.gradeAcross);
        const gap=socket-upperLen*(cu-grade*su)-lowerLen*(cl-grade*sl)-(arm?.055:.11);
        if(gap<0){
          const distal=lowerLen*(sl+grade*cl);
          const upperLever=upperLen*(su+grade*cu)*(arm?-.62:-.63)+distal*(arm?-.96:.79);
          const endLever=distal*(arm?-1:1);
          const inward=f.rates[i]*upperLever+f.endRates[i]*endLever;
          const impulse=Math.min(7,Math.max(0,-gap*10-inward)/(.055+upperLever*upperLever+endLever*endLever));
          f.rates[i]+=impulse*upperLever;f.endRates[i]+=impulse*endLever;
        }
      }
      const endMax=arm?1.38:1.25,endMin=arm?-.22:-.14;
      end[j]=bounded(end[j]+f.endRates[i]*h,endMin,endMax);
      if((end[j]===endMax&&f.endRates[i]>0)||(end[j]===endMin&&f.endRates[i]<0))f.endRates[i]*=-.20;
    }
    f.headRate+=(-28*f.headPitch-(landed?9:3)*f.headRate)*h-.36*spinChange-impact*.13;
    f.headPitch=bounded(f.headPitch+f.headRate*h,-.52,.48);
    f.chestRate+=(1.8*f.twist-24*f.chestTwist-(landed?8:3)*f.chestRate)*h+sideLoad*impact*.25;
    f.chestTwist=bounded(f.chestTwist+f.chestRate*h,-.48,.48);
  }
  // Measure the grade of the surface under the body. Across a roof edge one
  // probe can be on the pavement a storey below; that drop is not a ramp.
  function supportGrade(before,at,after){
    const back=at-before,front=after-at;
    const onBack=Math.abs(back)<.32,onFront=Math.abs(front)<.32;
    if((onBack&&onFront)||Math.abs(back-front)<.08)return (back+front)/.6;
    if(onBack)return back/.3;
    return onFront?front/.3:0;
  }
  function stepFall(p,dt,clear,ground){
    const f=p.down.fall;if(!(dt>0)||!f||f.settled||p.down.seatedIn||p.down.inCare)return;
    f.revision++;
    for(let left=Math.min(dt,2);left>.00001&&!f.settled;){
      const h=Math.min(left,1/60);left-=h;
      const oldSpin=f.spin;let wallHit=0,floorHere;
      if(f.turnLeft>0&&Number.isFinite(p.yaw)){
        const delta=f.turnTo-p.yaw;
        p.yaw+=Math.atan2(Math.sin(delta),Math.cos(delta))*Math.min(1,h/f.turnLeft);
        f.turnLeft=Math.max(0,f.turnLeft-h);
      }
      const dx=Math.sin(f.yaw)*f.travel*h,dz=Math.cos(f.yaw)*f.travel*h;
      if(f.travel>.02){
        const oldX=p.x,oldZ=p.z;
        if(clear(p.x+dx,p.z+dz,.25)){p.x+=dx;p.z+=dz;}
        else{
          // Find the point of contact, then carry only the velocity along the wall.
          // The two short sweeps also work on diagonals and rounded corners.
          let free=0,blocked=1;
          for(let j=0;j<6;j++){
            const t=(free+blocked)/2;
            if(clear(oldX+dx*t,oldZ+dz*t,.25))free=t;else blocked=t;
          }
          p.x=oldX+dx*free;p.z=oldZ+dz*free;
          const reach=Math.max(.08,f.travel*h);
          const fits=a=>clear(p.x+Math.sin(a)*reach,p.z+Math.cos(a)*reach,.25);
          let best=0,bearing=f.yaw;
          for(const side of [-1,1]){
            let lo=0,hi=Math.PI/2;
            if(!fits(f.yaw+side*hi))continue;
            for(let j=0;j<6;j++){
              const mid=(lo+hi)/2;
              if(fits(f.yaw+side*mid))hi=mid;else lo=mid;
            }
            const speed=f.travel*Math.cos(hi)*.88;
            if(speed>best){best=speed;bearing=f.yaw+side*hi;}
          }
          const before=f.travel;
          wallHit=Math.sqrt(Math.max(0,before*before-(best/.88)**2));
          if(wallHit>6.2){
            // Keep the glancing component and bounce a little along the normal.
            const along=best/.88,reverse=.24;
            const vx=Math.sin(bearing)*(best+reverse*along)-reverse*Math.sin(f.yaw)*before;
            const vz=Math.cos(bearing)*(best+reverse*along)-reverse*Math.cos(f.yaw)*before;
            f.yaw=Math.atan2(vx,vz);f.travel=Math.hypot(vx,vz);
          }else{f.yaw=bearing;f.travel=best;}
          if(wallHit>.7){
            f.spin*=.78;f.twist=bounded(f.twist+wallHit*Math.sin(bearing-f.turnTo)*.52,-8,8);
          }
          const run=f.travel*h*(1-free),x=p.x+Math.sin(f.yaw)*run,z=p.z+Math.cos(f.yaw)*run;
          if(clear(x,z,.25)){p.x=x;p.z=z;}
        }
        // Keep airborne momentum in world space as the ground drops away.
        if(ground&&(p.x!==oldX||p.z!==oldZ)){
          floorHere=ground(p.x,p.z);f.lift+=ground(oldX,oldZ)-floorHere;
        }
      }
      f.lift+=(f.up-6*h)*h;f.up-=12*h;
      let impact=0;
      if(f.lift<=0){
        f.lift=0;
        if(f.ejection)f.ejection.landed=true;
        if(f.up<-.9||ground&&f.travel>.8){
          // Rebound from the ground normal. A downhill landing carries along
          // the slope and an uphill landing sheds horizontal momentum.
          const at=floorHere??(ground?ground(p.x,p.z):0);
          const sx=ground?supportGrade(ground(p.x-.3,p.z),at,ground(p.x+.3,p.z)):0;
          const sz=ground?supportGrade(ground(p.x,p.z-.3),at,ground(p.x,p.z+.3)):0;
          const sin=Math.sin(p.yaw??f.yaw),cos=Math.cos(p.yaw??f.yaw);
          f.gradeAlong=bounded(sx*sin+sz*cos,-1,1);f.gradeAcross=bounded(sx*cos-sz*sin,-1,1);
          let vx=Math.sin(f.yaw)*f.travel,vz=Math.cos(f.yaw)*f.travel;
          const inward=Math.max(0,vx*sx+vz*sz-f.up);
          const impulse=(inward>.9?1+Math.min(.32,.15+inward*.019):1)*inward/(1+sx*sx+sz*sz);
          impact=inward>.9?inward/Math.hypot(1,sx,sz):0;
          vx-=impulse*sx;vz-=impulse*sz;
          f.travel=Math.hypot(vx,vz);if(f.travel>.001)f.yaw=Math.atan2(vx,vz);
          f.up+=impulse;
        }else f.up=0;
      }
      // An airborne torso has no hinge holding it horizontal. At touchdown,
      // catch the next broad side according to its momentum (front or back).
      f.travel*=Math.exp(-(f.lift>.005?.24:6)*h);
      const grounded=f.lift<.025&&f.up<.65;
      if(grounded){
        if(f.restPitch===null)f.restPitch=Math.PI*(.5+Math.floor((f.pitch+f.spin*.10)/Math.PI));
        f.spin+=((f.restPitch-f.pitch)*38-9*f.spin)*h;
        f.twist+=(-20*f.roll-7*f.twist)*h;
      }else{
        f.restPitch=null;
        f.spin*=Math.exp(-.34*h);f.twist*=Math.exp(-.84*h);
      }
      f.pitch+=f.spin*h;f.roll+=f.twist*h;
      stepLimbs(f,h,Math.max(impact,wallHit),f.spin-oldSpin);
        // The pivot fits at a wall long before the shoulders do. Let the body turn along it.
        if(Number.isFinite(p.yaw)&&Math.abs(Math.sin(f.pitch))>.36){
          const reach=f.direction*1.59*Math.sin(f.pitch);
          const fits=yaw=>{
            const x=Math.sin(yaw)*reach,z=Math.cos(yaw)*reach;
            return clear(p.x+x,p.z+z,.20)&&clear(p.x+x*.54,p.z+z*.54,.23);
          };
          if(!fits(p.yaw)){
            f.turnLeft=0;
            const side=f.wallSide||(f.roll<0?-1:1);
            for(let n=1;n<=8;n++){
              const offset=n*Math.PI/8;
              const turn=fits(p.yaw+side*offset)?side:fits(p.yaw-side*offset)?-side:0;
              if(turn){f.wallSide=turn;p.yaw+=turn*Math.min(offset,h*7.8);break;}
            }
          }
        }
      if(!f.lift&&!f.up&&f.travel<.045&&f.restPitch!==null&&Math.abs(f.pitch-f.restPitch)<.022&&Math.abs(f.spin)<.25&&Math.abs(f.roll)<.03&&Math.abs(f.twist)<.13){
        f.settled=true;f.pitch=f.restPitch;f.spin=f.twist=f.roll=0;
      }
    }
  }
  function stepPerson(p,dt,valid,ground,fallStep=stepFall,canReturn){
    if(p.down){
      const v=p.down;if(v.inCare||v.seatedIn)return true;
      v.age=v.assigned?Math.min(v.duration-1,v.age+dt):v.age+dt;fallStep(p,dt,valid,ground);
      if(v.age>=v.duration&&(!v.dead||canReturn?.(p))){p.down=null;p.wait=.9;}return true;
    }
    if(!p.flee)return false;
    const f=p.flee,step=dt*3.8,x=p.x+Math.sin(f.yaw)*step,z=p.z+Math.cos(f.yaw)*step;
    if(valid(x,z,.28)){p.x=x;p.z=z;}else f.yaw+=p.side*Math.PI*.43;
    p.yaw=f.yaw;p.phase+=dt*9;p.moving=true;p.gesture=1;
    if((f.left-=dt)<=0)p.flee=null;return true;
  }
  const standTime=1.3;
  function rising(d){
    if(!d||d.dead||d.reason||d.assigned||d.inCare||d.seatedIn)return 0;
    const t=Math.min(1,Math.max(0,1-(d.duration-d.age)/standTime));
    return t*t*(3-2*t);
  }
  function tilt(p){
    const d=p.down,angle=(d.fall?.direction||1)*(d.fall?.pitch??Math.min(1,d.age/.31)*1.49),rise=rising(d);
    // Once the shoulders land, stand from this side without unwinding completed somersaults.
    return rise?Math.atan2(Math.sin(angle),Math.cos(angle))*(1-rise):angle;
  }
  function bodyMesh(g,look,kind,side=-1,brace=0){
    const rig=new BayPlayerMesh(look.colors,look.role,look.haircut),motion=new BayPlayerMotion();
    look.dress?.(rig);
    // Use this car's hip height and footwell without moving its actual doors.
    if(kind)BayCarAccess.pose({kind,x:0,z:0,yaw:0,steer:0},side,1,{},motion,()=>0,0,side===1);
    const reach=Math.abs(brace),follow=reach*.42;
    const joints=brace>0?[reach,follow,follow,reach]:brace<0?[follow,reach,reach,follow]:null;
    rig.update(motion,true);poseBody(rig,kind,side,0,joints);g.vertices=rig.vertices;
  }
  function poseBody(rig,kind,side,brace=0,joints=null,rise=0,fall=null,pitch=0,roll=0){
    const push=Math.sin(rise*Math.PI),reach=push*push,loose=1-rise;
    const at=rig.pivot;
    if(!kind&&fall){
      // A body in flight spins around the hips. Blend back to a foot pivot for the get-up.
      const air=Math.min(1,(fall.lift||0)/.50),radius=.96*air*air*(3-2*air);
      at[0]=radius*Math.sin(roll);
      at[1]=.957+radius*(Math.cos(pitch)*Math.cos(roll)-1);
      at[2]=-radius*Math.sin(pitch)*Math.cos(roll);
      rig.pelvis.place(at);
    }
    rig.pelvis.map(rig.chest.pivot,at);
    const twist=(fall?.chestTwist||0)*loose,nod=(fall?.headPitch||0)*loose;
    rig.chest.place(at,kind ? .74 : .08+push*.52,kind ? .14*side : .12+push*.15+twist,kind ? -.27*side : .055-push*.14);
    if(rig.camera)rig.camera.m.set(rig.chest.m);
    rig.chest.map(rig.head.pivot,at);
    rig.head.place(at,kind ? .99 : .11+nod,kind ? .24*side : .38+twist*.63,kind ? -.32*side : .17);
    for(const limb of rig.sides){
      const i=limb.side<0?0:1;
      if(!kind){
        const side=limb.side,bend=side<0?.23:.10,hipSwing=joints?joints[2+i]*loose:brace;
        const tuck=reach*(side<0?1.04:.65),lower=bend+.79*hipSwing+tuck*.79+(fall?.knees?.[i]||0)*loose;
        rig.pelvis.map(limb.thigh.pivot,limb.hip);limb.thigh.place(limb.hip,-bend-.63*hipSwing-tuck,0,side*(.11+.18*hipSwing));
        limb.thigh.map(limb.shin.pivot,limb.knee);limb.shin.place(limb.knee,lower,0,side*.12);
        limb.shin.map(limb.shoe.pivot,limb.ankle);limb.shoe.place(limb.ankle,lower*.60,.08*side);
      }
      const shoulder=joints?joints[i]*loose:brace,elbow=(fall?.elbows?.[i]||0)*loose;
      const arm=kind ? -.56 : -.16-.62*shoulder-push*(limb.side<0?.87:.35),spread=limb.side*(kind ? .04 : .31+.78*shoulder+push*.22);
      rig.chest.map(limb.arm.pivot,limb.shoulder);
      limb.arm.place(limb.shoulder,arm,0,spread);
      limb.arm.map(limb.forearm.pivot,limb.elbow);
      limb.forearm.place(limb.elbow,arm-(limb.side<0 ? .38 : .15)-shoulder*.34-elbow,0,spread);
    }
    rig.skin();
  }
  function install(model,disc){
    disc("street-stain",.50,.31,"#92363b");
    model("street-spots",g=>{for(const [x,z,r] of [[.38,.19,.13],[-.27,.31,.11],[.12,.47,.075],[.57,.32,.07]]){
      g.cyl(x,.01,z,r,r,.012,7,"#a33b42");
    }});
    model("street-flash",g=>g.box(0,0,0,.12,.12,.29,"#fff2a2"));
    model("street-streak",g=>g.box(0,0,0,.034,.04,.72,"#ffd69a"));
    model("street-rocket",g=>{g.box(0,0,0,.12,.12,.65,"#bcaa76");g.box(0,0,-.38,.09,.09,.29,"#ffe3a0");});
    model("street-flare",g=>{g.cyl(0,.26,0,.50,.22,.54,7,"#ffb454");g.cyl(.32,.37,.05,.25,.055,.63,6,"#f3d290");});
    for(const [i,length] of [[1,.29],[2,.57],[3,.91],[4,.85]])model("street-prop-"+i,g=>{
      if(i===4){g.box(0,.04,.22,.15,.15,.75,"#6c7560");g.box(0,-.075,.12,.066,.17,.075,"#494e42");g.box(0,.04,.62,.20,.20,.19,"#8c9275");return;}
      g.box(0,.015,length*.28,.078,.095,length,"#43515a");g.box(0,-.065,-.034,.078,.13,.092,"#614839");
      g.box(0,.071,length*.67,.055,.022,.044,"#bcc8b9");
      if(i===2)g.box(0,-.036,.17,.096,.057,.18,"#91664a");
      if(i===3){g.box(0,.117,.15,.071,.072,.21,"#35444c");g.box(0,-.024,-.15,.10,.14,.27,"#807261");}
    });
  }
  function world(a,list,ground,see){
    for(const r of a.rockets){const p=r.progress,s=r.start,e=r.end;
      list.push(["street-rocket",s.x+(e.x-s.x)*p,s.y+(e.y-s.y)*p,s.z+(e.z-s.z)*p,r.yaw]);}
    for(const b of a.bursts)if(see(b,100))for(let i=0;i<5;i++){
      const u=1-b.life/.45,yaw=i*2.4;list.push(["street-flare",b.x+Math.sin(yaw)*u*2,b.y+u*(1+i*.26),b.z+Math.cos(yaw)*u*2,yaw]);
    }
    for(const p of a.marks)if(see(p,50)){
      const y=ground(p.x,p.z)+.082;
      list.push(["street-stain",p.x,y,p.z,p.yaw],["street-spots",p.x,y,p.z,p.yaw]);
    }
    for(const p of a.traces){
      const t=.22+.68*(1-p.life/.15);
      list.push(["street-streak",p.x+(p.ex-p.x)*t,p.y+((p.ey??p.y)-p.y)*t,p.z+(p.ez-p.z)*t,p.yaw,Math.atan2((p.ey??p.y)-p.y,Math.hypot(p.ex-p.x,p.ez-p.z))]);
    }
  }
  function gun(list,a,h){
    const q=BayDriving.world(h,.22,.44),y=h.y+1.22+a.flash*.26;
    list.push(["street-prop-"+a.slot,q.x,y,q.z,h.yaw]);
    if(a.flash){const m=BayDriving.world(h,.22,a.slot===2?.99:.76);list.push(["street-flash",m.x,y,m.z,h.yaw]);}
  }
  function map(c,a,px,py,s){
    for(const b of a.bursts){c.strokeStyle="#f6ae61";c.lineWidth=Math.max(1,s*.25);c.beginPath();c.arc(px(b.x),py(b.z),Math.max(2,s*(1+4*(1-b.life/.45))),0,Math.PI*2);c.stroke();}
    for(const r of a.rockets){const p=r.progress;c.fillStyle="#ffcc88";c.fillRect(px(r.start.x+(r.end.x-r.start.x)*p)-2,py(r.start.z+(r.end.z-r.start.z)*p)-2,4,4);}
    for(const p of a.marks){
      const x=px(p.x),y=py(p.z);c.fillStyle="#983b40";c.beginPath();c.ellipse(x,y,.59*s,.32*s,p.yaw,0,Math.PI*2);c.fill();
      for(const [dx,dz,r] of [[.42,.21,.14],[-.31,.31,.105],[.12,.47,.07]]){c.beginPath();c.arc(x+dx*s,y+dz*s,r*s,0,Math.PI*2);c.fill();}
    }
    c.strokeStyle="#ffe19e";c.lineWidth=Math.max(1,.064*s);
    for(const p of a.traces){c.beginPath();c.moveTo(px(p.x),py(p.z));c.lineTo(px(p.ex),py(p.ez));c.stroke();}
  }
  function paper(canvas,id){
    canvas.width=760;canvas.height=420;
    const c=canvas.getContext("2d"),port=id==="portReceipt",receipt=id!=="payEnvelope";
    c.fillStyle=port?"#25353a":"#414f4c";c.fillRect(0,0,760,420);c.save();
    c.translate(380,210);c.rotate(port?.037:-.043);
    c.shadowColor="#13292a";c.shadowBlur=18;c.shadowOffsetY=9;c.fillStyle=port?"#c1c9b9":"#ebcf9c";c.fillRect(-263,-147,526,294);c.shadowBlur=0;c.shadowOffsetY=0;
    c.strokeStyle="#a09478";c.lineWidth=1;for(let y=-37;y<110;y+=32){c.beginPath();c.moveTo(-236,y);c.lineTo(237,y);c.stroke();}
    c.fillStyle="#283c3a";c.font="bold 17px monospace";c.fillText(port?"PORT SOL   /   SCALE HOUSE":"MARLIN MOTOR COURT     PAY OFFICE",-230,-106);
    c.font="bold 32px Georgia";c.fillText(port?"Mixed metal":receipt?"Wages collected":"Night shift payroll",-230,-62);
    c.font="18px monospace";const lines=port?["One biscuit tin, sealed","Contents sold as received","Bearer paid in cash"]:receipt?["Marisol Vale       received","Ella Cruz          received","T. Robles          received"]:["M. Vale     laundry      42 hrs","E. Cruz     desk         38 hrs","T. Robles   kitchen      46 hrs"];
    lines.forEach((line,i)=>c.fillText(line,-227,-13+i*32));
    c.translate(155,100);c.rotate(-.14);c.strokeStyle=c.fillStyle=port?"#5c5850":"#a64d3c";c.lineWidth=2;c.strokeRect(-68,-22,136,35);
    c.textAlign="center";c.font="bold 18px monospace";c.fillText(port?"WEIGHED":receipt?"RECEIVED":"FRIDAY",0,1);c.restore();
  }
  // Local 240 x 160 painted cels. The four props use the materials of their
  // street models, seen from over the wrist instead of from the side.
  function facet(art,color,...points){art.push([color,points]);}
  function tube(art,start,end,far,near,metal,cap){
    // The near ring faces the viewer. Eight facets keep a round silhouette at
    // ordinary HUD sizes without gradients or bitmap assets.
    const dx=end[0]-start[0],dy=end[1]-start[1],length=Math.hypot(dx,dy),ax=dx/length,ay=dy/length;
    function ring(center,r){
      return Array.from({length:8},(_,i)=>{
        const t=(i-.5)*Math.PI/4,across=r*Math.cos(t),deep=r*.53*Math.sin(t);
        return [center[0]-ay*across+ax*deep,center[1]+ax*across+ay*deep];
      });
    }
    const a=ring(start,far),b=ring(end,near);
    for(let i=0;i<8;i++){
      const j=(i+1)%8;
      facet(art,metal[i],...a[i],...a[j],...b[j],...b[i]);
    }
    facet(art,cap,...b.flat());
  }
  const blued=["#27373f","#2d4149","#52656a","#a1b0a5","#809195","#566b71","#374b52","#25363d"];
  const olive=["#3d483e","#556450","#768066","#afb18b","#929b79","#737f65","#53614d","#3f4e40"];
  const handBack=[],handFront=[],forearm=[],support=[],supportTips=[];
  // Clothing extends past the frame so recoil and running never reveal a
  // squared-off cuff floating above the bottom of the canvas.
  facet(forearm,"skin",133,116,146,110,160,118,187,138,224,159,221,181,185,181,155,149,134,135);
  facet(forearm,"skinShade",133,124,145,126,166,146,191,160,208,174,179,174,151,148,134,135);
  facet(forearm,"skinLight",150,116,158,119,177,134,169,134);
  facet(forearm,"cloth",163,143,176,128,194,139,248,163,251,181,190,188,161,153);
  facet(forearm,"clothShade",161,150,170,146,194,157,224,167,249,168,248,187,176,185);
  facet(forearm,"clothLight",163,143,176,127,182,131,168,147);
  facet(forearm,"clothFold",183,136,198,142,186,141,177,139);
  facet(handBack,"skinShade",120,98,127,93,143,97,153,108,158,118,150,129,136,132,122,116);
  facet(handFront,"skin",148,125,139,128,129,122,127,115,122,112,120,105,114,102,115,97,121,94,132,98,137,104,144,104,151,111,156,118);
  facet(handFront,"skinLight",115,97,120,94,129,97,137,103,131,104,124,100,118,101);
  facet(handFront,"skinShade",123,110,129,110,133,115,140,119,136,120,128,116);
  facet(handFront,"skinShade",132,122,137,123,144,126,139,129,132,125);
  // The support hand wraps underneath the longer props. A few knuckles
  // overlap their near side; the sleeve and palm stay behind the body.
  facet(support,"cloth",22,177,37,139,54,120,68,128,66,144,55,170,53,186);
  facet(support,"clothShade",23,176,42,149,54,142,66,134,65,145,53,175);
  facet(support,"skin",47,126,57,108,69,92,79,77,89,72,98,75,101,81,97,88,83,93,78,104,65,132,57,137);
  facet(support,"skinShade",58,130,71,108,77,92,94,82,99,81,97,88,84,95,76,112,66,132,58,137);
  facet(support,"clothLight",44,126,51,121,64,129,65,136,59,139,51,133);
  facet(supportTips,"skin",82,81,79,76,82,72,87,72,93,77,94,81,91,84,87,82);
  facet(supportTips,"skinLight",81,75,83,72,87,72,91,75,88,77,85,75);
  facet(supportTips,"skinShade",90,82,95,79,99,81,99,85,94,87);

  const sidearm=[],scatter=[],sniper=[],launcher=[];
  facet(sidearm,"#453b35",117,86,136,86,141,101,136,124,127,126,120,119,125,103,118,100);
  facet(sidearm,"#785b49",127,102,138,95,139,103,134,121,127,124,123,119);
  facet(sidearm,"#26383e",81,53,91,49,140,80,146,86,144,96,132,102,84,64);
  facet(sidearm,"#53666a",81,54,89,54,137,86,133,95,85,63);
  facet(sidearm,"#8c9b98",81,53,88,49,94,49,145,82,136,87);
  facet(sidearm,"#45575d",88,51,94,50,140,80,135,82);
  facet(sidearm,"#36464d",136,87,145,82,146,91,139,97,133,95);
  facet(sidearm,"#b5bfb0",85,51,87,47,90,47,93,50,90,52);
  facet(sidearm,"#27363c",129,80,131,75,134,74,138,77,138,80,140,79,142,77,146,79,145,84,138,87);
  facet(sidearm,"#78878a",119,76,122,78,120,84,117,82);
  facet(sidearm,"#78878a",125,80,128,82,126,88,123,86);
  facet(sidearm,"#292e2d",106,85,110,87,111,94,119,100,127,97,126,101,118,105,106,96);

  tube(scatter,[38,28],[126,87],3.3,6.7,blued,"#43555b");
  facet(scatter,"#415057",49,33,50,29,52,29,54,34);
  facet(scatter,"#594338",65,54,74,50,109,73,110,82,98,88,66,63);
  facet(scatter,"#a87550",66,54,72,52,103,72,101,80,96,82,66,62);
  facet(scatter,"#cc9365",69,54,74,52,105,72,101,74);
  for(let i=0;i<4;i++)facet(scatter,"#74533e",75+5*i,62+3.4*i,77+5*i,62+3.4*i,75+5*i,67+3.4*i,73+5*i,66+3.4*i);
  facet(scatter,"#3a484a",97,70,108,66,141,89,145,99,131,108,99,84);
  facet(scatter,"#8b9791",96,70,105,65,112,68,145,91,135,97);
  facet(scatter,"#57696a",97,71,135,97,132,103,99,82);
  facet(scatter,"#344248",135,97,145,91,146,99,137,104,130,105);
  facet(scatter,"#8a664b",132,100,144,96,157,104,181,113,199,118,201,137,188,147,165,136,151,119,137,117,131,122,124,116);
  facet(scatter,"#58483b",130,117,136,109,151,111,171,132,199,136,189,146,165,136,151,121,138,117,130,123);
  facet(scatter,"#bd8960",145,99,153,101,165,108,180,113,189,116,181,118,166,112);
  facet(scatter,"#354442",186,116,198,118,201,121,202,137,189,147,185,145,195,134,195,122);

  tube(sniper,[26,19],[112,77],2.7,4.7,blued,"#4e6165");
  tube(sniper,[27,20],[39,28],4.1,4.5,blued,"#56676a");
  facet(sniper,"#62594d",58,46,68,45,122,79,135,86,158,95,178,98,203,104,208,123,197,143,178,138,157,120,143,109,132,114,125,119,117,111,118,97,90,80,61,57);
  facet(sniper,"#8a7d65",59,48,67,46,121,81,137,91,156,97,180,101,196,107,191,113,166,107,142,100,125,95,95,80,65,58);
  facet(sniper,"#ab9b7b",62,47,69,45,121,78,138,88,134,92,118,84);
  facet(sniper,"#524d43",146,106,161,109,183,122,201,123,197,141,179,136,157,118);
  facet(sniper,"#364447",194,103,204,104,209,121,198,143,192,143,200,126,200,112);
  facet(sniper,"#35484d",88,60,99,56,136,79,144,86,139,91,128,92,91,68);
  facet(sniper,"#82918b",93,58,100,56,137,80,132,84);
  facet(sniper,"#354044",91,54,101,58,99,65,92,62);
  facet(sniper,"#354044",115,68,126,72,125,80,116,74);
  tube(sniper,[80,36],[91,43],7.3,7.9,blued,"#455658");
  tube(sniper,[90,43],[121,63],4.6,5.8,blued,"#35474c");
  tube(sniper,[116,61],[130,70],7.1,9.4,blued,"#26383e");
  facet(sniper,"#437476",126,74,128,68,134,65,136,69,134,74,129,77);
  facet(sniper,"#a7cabb",129,70,132,67,135,67,133,69);

  // Painted depot olive, a pale inventory band, and the slung shoulder pad
  // distinguish the launcher even in the low-contrast evening light.
  facet(launcher,"#3e483d",106,81,119,81,119,96,114,108,105,105,108,94);
  facet(launcher,"#685b47",125,94,137,93,141,101,135,119,125,118,124,111);
  tube(launcher,[40,29],[57,40],8.8,10.2,olive,"#65715e");
  tube(launcher,[53,37],[159,108],7.4,16.4,olive,"#546050");
  tube(launcher,[66,46],[70,49],8.8,9.1,blued,"#667065");
  tube(launcher,[85,58],[89.5,61],10.4,10.8,["#887347","#a98d56","#c5aa72","#e6cd96","#d0b981","#b6a16d","#9c895b","#85774f"],"#897b57");
  tube(launcher,[123,84],[144,99],14,15.1,["#3e4236","#515746","#646b54","#858971","#767d65","#626953","#4f5545","#464d40"],"#4a5547");
  tube(launcher,[156,106],[173,118],16,17.8,olive,"#424b40");
  tube(launcher,[172,117.5],[176,120],16.8,17.4,blued,"#35403a");
  facet(launcher,"#8b9273",93,62,92,52,94,49,104,56,103,58,96,54,97,64);
  facet(launcher,"#58634e",93,62,95,61,97,65,95,66);
  const heldArt=[null,sidearm,scatter,sniper,launcher],heldMuzzles=[null,[87,52],[38,28],[26,19],[40,29]];
  // Reverse-angle cels, painted once per pose. The sleeves continue off
  // the lower edge, with the same skin and outfit as the relaxed pose.
  const raisedArt=[null,[],[],[],[]];
  function pair(art,color,...points){
    facet(art,color,...points);
    facet(art,color,...points.map((v,i)=>i%2?v:240-v));
  }
  function raisedArms(art,reach){
    pair(art,"skinShade",95,78,108,77,122,92,122,116,102,141,68,134);
    pair(art,"skin",96,73,108,82,112,108,98,134,65,138,77,105);
    pair(art,"skinLight",96,74,100,84,86,105,74,116,78,102);
    pair(art,"clothShade",74,110,103,131,92,176,16,176);
    pair(art,"cloth",73,110,93,124,68,174,15,174);
    pair(art,"clothLight",72,109,99,127,96,133,67,114);
    pair(art,"clothFold",61,127,78,129,84,141);
    if(reach){
      facet(art,"skinShade",53,131,85,63,95,53,107,55,110,78,81,133);
      facet(art,"skin",54,128,78,74,92,55,100,54,86,98,73,133);
      facet(art,"skinLight",83,67,90,56,99,53,99,58,89,62);
      facet(art,"cloth",28,172,56,116,81,125,65,173);
      facet(art,"clothLight",56,114,82,122,80,128,53,119);
    }
  }
  {
    const a=raisedArt[1];
    raisedArms(a,false);
    facet(a,"#493b31",104,58,136,58,134,110,126,120,108,115);
    facet(a,"#26373b",104,54,136,54,137,79,132,89,107,89,102,76);
    facet(a,"skinShade",95,62,106,59,113,69,124,80,136,85,143,105,129,116,108,110,89,92,89,77);
    facet(a,"skin",90,74,93,63,103,58,108,60,108,69,102,74,110,81,126,88,141,84,149,100,135,114,111,107,92,94);
    facet(a,"skinLight",91,71,95,62,104,58,109,61,100,66,98,72);
    facet(a,"skinShade",139,55,147,61,151,81,144,99,123,101,105,90,100,73);
    facet(a,"skin",137,55,145,61,150,75,147,83,145,91,131,98,119,92,109,84,106,72);
    facet(a,"skinLight",137,55,145,60,150,75,141,68,135,67);
    facet(a,"#1a272f",111,30,129,30,139,51,138,74,133,80,107,80,102,74,101,51);
    facet(a,"#82949a",111,31,129,31,137,52,103,52);
    facet(a,"#475961",114,32,126,32,131,53,109,53);
    facet(a,"#3b5058",102,52,138,52,134,59,107,59);
    facet(a,"#354650",107,59,133,59,133,73,129,76,111,76,107,72);
    facet(a,"#192b33",111,62,129,62,130,70,127,73,113,73,110,70);
    facet(a,"#647578",112,63,128,63,126,65,114,65);
    pair(a,"#112127",102,47,103,35,106,32,114,32,115,41,120,41,120,50,106,50);
    pair(a,"#62777d",102,36,106,32,114,32,114,35);
    pair(a,"#fff0c0",106,37,110,37,110,40,106,40);
    facet(a,"#142329",117,34,118,25,122,25,123,34);
    facet(a,"#88ffe1",119,26,121,26,121,29,119,29);
  }
  {
    const a=raisedArt[2];
    raisedArms(a,true);
    pair(a,"#4c342b",107,40,84,87,72,167,120,172,120,40);
    pair(a,"#a36441",106,45,88,83,81,139,101,121,117,53);
    pair(a,"#db9c63",105,46,89,83,93,84,108,51);
    for(let i=0;i<5;i++)pair(a,"#6d402e",96-i,77+i*6,88-i,82+i*6,88-i,85+i*6,96-i,81+i*6);
    pair(a,"#27373c",114,30,100,54,88,142,95,171,120,171,120,30);
    pair(a,"#687c81",114,31,102,54,94,123,103,115,116,31);
    pair(a,"#a8b3a6",114,31,103,54,102,63,114,36);
    facet(a,"#46585c",116,30,124,30,135,116,127,126,110,126,105,116);
    facet(a,"#1a292c",118,31,122,31,126,102,114,102);
    for(let i=0;i<6;i++)facet(a,"#61757a",116,43+i*8,124,43+i*8,124,45+i*8,116,45+i*8);
    facet(a,"#1b2d35",102,108,138,108,145,129,137,145,103,145,95,129);
    facet(a,"#394950",104,111,136,111,140,128,132,137,108,137,100,128);
    facet(a,"#855638",86,145,100,134,140,134,154,145,171,177,69,177);
    facet(a,"#b0764e",85,146,99,137,126,137,93,148,77,172);
    facet(a,"#1a282d",116,32,117,26,120,24,123,26,124,32);
    facet(a,"#ffb353",118,27,120,25,122,27,120,29);
  }
  {
    const a=raisedArt[3];raisedArms(a,true);
    facet(a,"#75614b",94,62,146,62,155,170,85,170);
    pair(a,"#39484c",103,47,91,89,97,124,120,131,120,44);
    pair(a,"#1a292f",103,22,112,13,120,13,120,88,103,83,90,60,90,39);
    pair(a,"#618589",109,29,120,23,120,76,101,65,98,46);
  }
  {
    const a=raisedArt[4];raisedArms(a,true);
    pair(a,"#334033",99,51,77,81,60,169,120,169,120,51);
    pair(a,"#708061",101,54,92,81,78,165,120,169,120,54);
    pair(a,"#abb28b",99,53,98,63,89,98,83,99);
    pair(a,"#3b483e",92,66,80,80,75,100,96,86,120,82,120,70);
    pair(a,"#c7b075",82,107,69,121,68,130,90,113,120,108,120,98);
    pair(a,"#24332e",91,141,68,154,57,170,120,170,120,133);
    pair(a,"#1b2c2e",104,33,94,36,94,46,103,59,120,59,120,49,107,49);
    pair(a,"#88907a",97,37,100,36,105,50,120,50,120,54,102,53);
    pair(a,"#1c2d32",97,10,106,2,120,2,120,6,108,6,101,12,101,34,109,43,120,43,120,47,105,47,97,37);
    pair(a,"#9ca78a",98,10,106,2,120,2,120,4,107,4);
    pair(a,"#ecbc68",103,26,112,26,112,28,103,28);
    facet(a,"#263135",117,27,120,23,123,27,120,31);
    facet(a,"#ffb653",118,27,120,25,122,27,120,29);
  }
  const flashArt=[];
  facet(flashArt,"#ffc67b",-2,2,-14,-5,-8,-5,-18,-17,-5,-9,-5,-15,1,-4,5,-7,4,0);
  facet(flashArt,"#fff0be",-2,1,-8,-4,-5,-4,-11,-11,-2,-6,0,-9,2,-3,4,-3);
  let heldPalette=null;
  function tint(color,amount){
    const value=parseInt(color.slice(1),16),end=amount<0?22:255,mix=Math.abs(amount);
    const channel=shift=>Math.round(((value>>shift)&255)*(1-mix)+end*mix);
    return "rgb("+channel(16)+","+channel(8)+","+channel(0)+")";
  }
  function paintFacets(c,art,palette){
    for(const [ink,poly] of art){
      c.fillStyle=ink[0]==="#"?ink:palette[ink];c.beginPath();c.moveTo(poly[0],poly[1]);
      for(let j=2;j<poly.length;j+=2)c.lineTo(poly[j],poly[j+1]);
      c.closePath();c.fill();
    }
  }
  function drawHeldWeapon(c,width,height,slot,style={}){
    const art=heldArt[slot];if(!art||width<=0||height<=0)return;
    const skin=style.skin||"#ab744f",shirt=style.shirt||"#388488";
    if(!heldPalette||heldPalette.skin!==skin||heldPalette.cloth!==shirt){
      heldPalette={skin,skinShade:tint(skin,-.22),skinLight:tint(skin,.22),
        cloth:shirt,clothShade:tint(shirt,-.26),clothLight:tint(shirt,.18),clothFold:tint(shirt,-.12)};
    }
    const kick=Math.min(1,Math.max(0,(style.flash||0)/.16))**2;
    const lower=Math.sin(Math.PI*Math.min(1,Math.max(0,(style.loading||0)/weapons[slot].reload)));
    const amount=Math.min(1,Math.max(0,style.amount||0)),stride=style.stride||0;
    c.save();c.scale(width/240,height/160);
    if(style.side<0){c.translate(240,0);c.scale(-1,1);}
    const lift=style.raise||0;
    if(lift>=.36){
      // The near end catches up with the far end as the hands swing in.
      const turn=(1-lift)/.64;
      c.translate(0,turn*56+lower*38-kick*4);
      c.transform(1,0,turn*.32,1,-turn*23,0);
      paintFacets(c,raisedArt[slot],heldPalette);
      if(kick>.11){c.translate(120,27);paintFacets(c,flashArt,heldPalette);}
      c.restore();return;
    }
    if(lift)c.translate(-lift*5,lift*46);
    c.translate(145+Math.sin(stride)*amount*2.5+kick*2,124+Math.cos(stride*2)*amount*1.6+lower*21-kick*2);
    c.rotate(kick*(slot===1?.085:.055)-lower*.13);c.translate(-145,-124);
    paintFacets(c,forearm,heldPalette);paintFacets(c,handBack,heldPalette);
    if(slot!==1)paintFacets(c,support,heldPalette);
    paintFacets(c,art,heldPalette);
    if(slot!==1)paintFacets(c,supportTips,heldPalette);
    paintFacets(c,handFront,heldPalette);
    if(kick>.11){
      c.translate(...heldMuzzles[slot]);paintFacets(c,flashArt,heldPalette);
    }
    c.restore();
  }
  window.BayStreetAction={paper,Action,weapons,levels,level,stepPerson,startFall,kickFall,stepFall,standTime,rising,tilt,bodyMesh,poseBody,install,world,gun,map,drawHeldWeapon};
})();
