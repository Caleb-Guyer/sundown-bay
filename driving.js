/* Single-track handling for the player's car. Distances are metres and time is seconds. */
(() => {
  "use strict";
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const damp=(a,b,k,dt)=>a+(b-a)*-Math.expm1(-k*dt);
  const cars={
    pumper:{name:"Seabird Pumper · Engine 7",top:29.5,power:10.6,brake:17.9,grip:14.1,balance:.46,steer:.63,response:6.4,roll:.103},
    caleta:{name:"Caleta Spider",top:36.5,power:13.9,brake:18.3,grip:14.1,balance:.485,steer:.71,response:9.3,roll:.061},
    solena:{name:"Solena 64",top:34.0,power:12.4,brake:15.7,grip:12.4,balance:.44,steer:.67,response:6.0,roll:.103},
    estate:{name:"Marisma Estate",top:30.4,power:11.2,brake:16.1,grip:13.7,balance:.47,steer:.67,response:7.2,roll:.110},
    stepside:{name:"Cortez Stepside",top:28.6,power:12.0,brake:15.2,grip:12.3,balance:.405,steer:.65,response:6.6,roll:.127},
    cayo:{name:"Cayo 72",top:39,power:15.6,brake:16.7,grip:13,balance:.455,steer:.62,response:6.6,roll:.097},
    marea:{name:"Marea S",top:45,power:16.4,brake:21,grip:16.6,balance:.54,steer:.64,response:9.8,roll:.051},
    ambulance:{name:"Bay Rescue 4",top:32,power:10.2,brake:18.4,grip:13.0,balance:.46,steer:.69,response:6.2,roll:.13},
    wrecker:{name:"Portside Wrecker",top:24,power:8.6,brake:17.3,grip:13.1,balance:.47,steer:.69,response:6.0,roll:.115},
    coupe:{name:"Marlin GT",top:38,power:13.8,brake:18.6,grip:14.6,balance:.49,steer:.65,response:8.3,roll:.073},
    hatch:{name:"Riva Hatch",top:30,power:11.5,brake:17.6,grip:14,balance:.47,steer:.69,response:10,roll:.086},
    cab:{name:"Bay Cab",top:28,power:10.3,brake:17,grip:13,balance:.46,steer:.66,response:7.1,roll:.102},
    van:{name:"Pelican Panelvan",top:24,power:8.1,brake:14.6,grip:11.7,balance:.45,steer:.60,response:5.4,roll:.15},
    cruiser:{name:"Bay Patrol",top:33,power:12.2,brake:18.3,grip:14.1,balance:.48,steer:.65,response:7.8,roll:.092}
  };
  const shiftAt=[.25,.46,.68,.86],pull=[1,.82,.68,.56,.46];
  const gearEnd=[.286,.50,.725,.914,1.065];
  const roadBoxes=new Set(["coupe","hatch","cab","van","caleta","cayo","marea","stepside","estate","solena"]);
  const powerBand=rpm=>rpm>=5150&&rpm<=6130;
  function engineRpm(v,gear=v.gear){
    const spec=v.handling||cars[v.kind]||cars.coupe;
    const roadSpeed=Math.abs((v.vx||0)*Math.sin(v.yaw)+(v.vz||0)*Math.cos(v.yaw));
    const fifth=gear===5?1+.18*clamp((roadSpeed/spec.top-.70)/.30,0,1):1;
    const wheelRatio=roadSpeed/(spec.top*fifth*(v.upgrades?.engine?1.18:1)*gearEnd[clamp(gear||1,1,5)-1]);
    return clamp(850+Math.max(wheelRatio*5330,(v.burn||0)*5050)+(v.throttle||0)*350,850,6970);
  }
  function selectGear(v,dir){
    if(!v.manual||v.reversing||v.shift>0||v.gateTime>0)return null;
    const from=v.gear,to=from+dir;
    if(to<1||to>5)return null;
    if(dir<0&&engineRpm(v,to)>6570)return "overrev";
    const rpm=Math.round(engineRpm(v)),clean=dir>0&&powerBand(rpm);
    v.gear=to;v.shift=clean?.12:.22;v.gateTime=.38;v.gateFrom=from;
    return {from,to,rpm};
  }
  const rearDrive=new Set(["coupe","caleta","cayo","solena","stepside","cab","cruiser"]);
  function tireState(v){
    const heat=v.rubberHeat||0;return heat<.42?"cold":heat<=1?"ready":"hot";
  }
  function cool(v,dt){
    if(v.rubberHeat>0)v.rubberHeat=Math.max(0,v.rubberHeat-(.039+.0038*Math.abs(v.speed||0))*dt);
  }
  function settle(v){
    Object.assign(v,{speed:0,vx:0,vz:0,steer:0,yawRate:0,throttle:0,brakes:0,handbrake:0,
      reverseWait:0,reversing:false,gear:1,shift:0,wheelSpin:v.wheelSpin||0,burn:0,rearSpin:0,lean:0,rollRate:0,pitch:0,pitchRate:0,slip:0});
    v.gateTime=0;v.gateFrom=1;
    v.chalkTurn=null;
    v.impactSlide=null;v.rollover=null;v.findLane=false;
  }
  function signedSpeed(v){
    const forward=v.vx*Math.sin(v.yaw)+v.vz*Math.cos(v.yaw);
    v.speed=(Math.sign(Math.abs(forward)>.02?forward:v.speed)||1)*Math.hypot(v.vx,v.vz);
  }
  function spring(v,value,velocity,goal,hz,dt){
    // Exact critically damped spring for a constant target over this step.
    const offset=v[value]-goal,b=v[velocity]+hz*offset,e=Math.exp(-hz*dt);
    v[value]=goal+(offset+b*dt)*e;v[velocity]=(v[velocity]-hz*b*dt)*e;
  }
  function step(v,dt,gas,back,steerInput,hand,surface,tuned=v.upgrades?.engine,parking=false,grade=0){
    if(dt<=0)return;
    if(v.gateTime>0)v.gateTime=Math.max(0,v.gateTime-dt);
    const spec=v.handling||cars[v.kind],shape=v.footprint||bayCarLayout(v.kind),sn=Math.sin(v.yaw),cs=Math.cos(v.yaw);
    const forward=v.vx*sn+v.vz*cs,lateral=v.vx*cs-v.vz*sn,speed=Math.hypot(v.vx,v.vz);
    const d=v.damage,engine=Math.max(0,((d?.front||0)-.19)/.81)*.49,load=v.towLoad?1:v.trailerLoad||0;
    const boost=v.factoryTurbo||v.upgrades?.turbo?clamp((forward-8)/10,0,1):0;
    const stretch=1+.18*clamp((forward-spec.top*.70)/(spec.top*.30),0,1);
    const gain=(tuned?1.18:1)*(1+boost*.30)*(1-engine)*(1-load*.30),top=spec.top*stretch*(tuned?1.18:1)*(1+boost*.20)*(1-engine*.87)*(1-load*.24)*(.55+.45*surface),ratio=Math.max(0,forward)/top;
    // The front brakes hold the contact patches while engine torque spins the rear axle.
    // Above walking pace the same two pedals brake normally before the tires can break loose.
    const spin=gas&&back&&!hand&&!parking&&!load&&!v.flatSide&&!v.jumpFlight&&
      surface>.65&&rearDrive.has(v.kind)&&(!v.manual||v.gear===1)&&speed<(v.burn>.2?4.4:1.35);
    v.burn=damp(v.burn||0,spin?1:0,spin?3.8:5.5,dt);
    if(spin){
      const heating=(tuned ? .21 : .185)*(v.upgrades?.tires ? .88 : 1);
      v.rubberHeat=Math.min(1.55,(v.rubberHeat||0)+dt*v.burn*heating);
      v.reversing=false;v.reverseWait=0;v.gear=1;v.shift=0;
      v.brakes=damp(v.brakes,.91,13,dt);v.throttle=damp(v.throttle,1,8,dt);v.handbrake=damp(v.handbrake,0,14,dt);
      v.steer=damp(v.steer,spec.steer*steerInput,spec.response,dt);
      const traction=(v.upgrades?.tires?1.11:1)*surface;
      const spinRate=(1.58+spec.power*.035)*gain/Math.sqrt(traction);
      const rate=damp(v.yawRate,v.steer/spec.steer*spinRate*v.burn,3.8,dt);
      const newYaw=v.yaw+(rate+v.yawRate)*.5*dt,front=shape.axles[1];
      const inside=v.steer/spec.steer*shape.track*.91;
      const creep=Math.abs(v.steer)*.58*v.burn;
      // Integrate around the loaded front axle. Walls and vehicles still resolve this motion in drive().
      const ns=Math.sin(newYaw),nc=Math.cos(newYaw);
      v.vx=((sn-ns)*front+(cs-nc)*inside)/dt+ns*creep;
      v.vz=((cs-nc)*front+(ns-sn)*inside)/dt+nc*creep;
      v.yaw=newYaw;v.yawRate=rate;signedSpeed(v);
      v.slip=v.burn;v.wheelSpin=(v.wheelSpin+creep/shape.wheel*dt)%(Math.PI*2);
      v.rearSpin=((v.rearSpin||0)+v.burn*(16+spec.power*.45)*dt/shape.wheel)%(Math.PI*2);
      spring(v,"pitch","pitchRate",.013*v.burn,11,dt);spring(v,"lean","rollRate",-rate*.011,8,dt);
      return;
    }
    cool(v,dt);
    // A sideways slide can cross zero longitudinal speed while the car is still moving fast.
    // Only select reverse after the whole car has stopped under the brake pedal.
    if(parking||(gas&&forward>=-.18))v.reversing=false;
    if(back&&!gas&&!parking&&!v.reversing&&speed<.16){
      v.reverseWait+=dt;if(v.reverseWait>=.26)v.reversing=true;
    }else v.reverseWait=0;
    const reverse=v.reversing&&back&&!gas&&!parking;
    if(reverse&&v.manual)v.gear=1;
    const brake=parking||(back&&!reverse)||(gas&&forward<-.18);
    v.brakes=damp(v.brakes,brake?1:0,brake?18:12,dt);
    v.handbrake=damp(v.handbrake,hand&&!parking?1:0,hand?16:7,dt);
    v.throttle=damp(v.throttle,(gas||reverse)&&!brake?1:0,gas||reverse?11:16,dt);
    v.shift=Math.max(0,v.shift-dt);
    if(!v.shift&&!v.manual){
      if(v.gear<5&&ratio>shiftAt[v.gear-1]){v.gear++;v.shift=.115;}
      else if(v.gear>1&&ratio<shiftAt[v.gear-2]-.085){v.gear--;v.shift=.085;}
    }
    const flat=v.flatSide?(v.flatLoad=damp(v.flatLoad||0,1,4.2,dt)):0;
    const flatSide=(v.flatSide||0)*flat;
    const maxWheel=spec.steer/(1+.038*speed+.00047*speed*speed);
    const target=clamp(steerInput+flatSide*.105,-1,1)*maxWheel*(1+.22*v.handbrake);
    v.steer=damp(v.steer,target,steerInput?(Math.sign(target*v.steer)<0?spec.response*1.65:spec.response):10.5,dt);
    const rearArm=-shape.axles[0],frontArm=shape.axles[1],wheelbase=rearArm+frontArm;
    const rearDamage=Math.max(0,(d?.rear||0)-.25);
    const dryGrip=spec.grip*surface*(1-.12*flat),weightShift=.045*v.brakes-.02*v.throttle;
    const water=v.waterLoad,planing=clamp((speed-5)/18,0,1)*(v.upgrades?.tires ? .67 : 1);
    const frontGrip=dryGrip*(spec.balance+weightShift)*(v.hydraulic?.grip(true)??1)*(1-.44*planing*(water?.front||0));
    const driftLoad=(v.clubBuild?.drift||0)*v.throttle*clamp((speed-5)/9,0,1)*Math.min(1,Math.abs(v.steer)*3+v.handbrake);
    const rearGrip=dryGrip*(1-spec.balance-weightShift)*(1-.76*v.handbrake)*(1-.43*v.burn)*(1-.28*driftLoad)*(v.hydraulic?.grip(false)??1)*(1-.38*planing*(water?.rear||0));
    const turnSin=Math.sin(v.steer),turnCos=Math.cos(v.steer);
    const frontSlip=(lateral+frontArm*v.yawRate)*turnCos-forward*turnSin;
    const rearSlip=lateral-rearArm*v.yawRate;
    const tireGain=v.upgrades?.tires?1+.25*surface*(1-flat):1;
    const frontForce=-frontGrip*Math.tanh(frontSlip*5.2/frontGrip)*tireGain;
    const rearForce=-rearGrip*Math.tanh(rearSlip*(7.0-3.9*v.handbrake)/rearGrip)*tireGain*(1-rearDamage*.15);
    const sideForce=frontForce*turnCos+rearForce;
    const inertia=.27*wheelbase*wheelbase;
    const waterTorque=(water?.pull||0)*planing*Math.sign(forward)*.86;
    const torque=(frontArm*frontForce*turnCos-rearArm*rearForce)/inertia+waterTorque;
    const fastStability=clamp((speed-22)/18,0,1)*(1-v.handbrake)*(v.clubBuild?.drift?.12:.58);
    let nextYawRate=(v.yawRate+torque*dt)*Math.exp(-(.84-.46*v.handbrake+fastStability)*dt);
    const low=clamp(1-speed/4.5,0,1);
    nextYawRate=damp(nextYawRate,forward*Math.tan(v.steer)/wheelbase,low*10,dt);
    nextYawRate=clamp(nextYawRate,-2.35,2.35);
    // Warm rubber bites on the first car lengths. An overheated tire spins away some of the launch.
    const temperature=v.rubberHeat||0,warm=clamp(temperature/.42,0,1),greasy=clamp((temperature-.98)/.42,0,1);
    const launchGrip=1+(warm*.13-greasy*.43)*clamp(1-Math.max(0,forward)/15,0,1)*surface;
    const rpm=v.manual?engineRpm(v):0;
    const clutch=v.manual?clamp((6660-rpm)/430,0,1)*
      (v.gear===1?.96+.10*clamp((rpm-1600)/2700,0,1):.36+.70*clamp((rpm-1100)/2900,0,1)):1;
    const shove=v.reversing?-6.4*(1-.17*load)*(1-clamp(-forward/7,0,1)):spec.power*gain*pull[v.gear-1]*launchGrip*clutch*
      (v.shift>0?.39:1)*clamp((1.06-ratio)*5,0,1);
    const soft=v.sandSoft||0;
    const downhill=-9.81*grade/(1+grade*grade);
    const engineDrag=gas||reverse?0:.63*(grade?Math.min(1,speed/2):1);
    const drag=.36+.00092*forward*forward+engineDrag+soft*(1.1+.14*speed)+
      (1-surface)*2.5+v.handbrake*4.3+v.brakes*spec.brake*(1-.23*load)+flat*(.7+.045*speed)+
      ((water?.front||0)+(water?.rear||0))*Math.min(speed*.072,1.4);
    let along=forward+((brake?0:shove*v.throttle*(1-soft*(v.reversing?.22:.54)))+downhill-frontForce*turnSin)*dt;
    along=Math.sign(along)*Math.max(0,Math.abs(along)-drag*dt);
    const sideways=lateral+sideForce*dt;
    v.vx=sn*along+cs*sideways;v.vz=cs*along-sn*sideways;
    v.yaw+=(v.yawRate+nextYawRate)*.5*dt;v.yawRate=nextYawRate;signedSpeed(v);
    if(Math.hypot(v.vx,v.vz)<(brake?.16:.09)&&(brake||hand||(!gas&&!back&&Math.abs(downhill)<=drag))){v.speed=v.vx=v.vz=v.yawRate=0;}
    const longAccel=clamp((along-forward)/dt-(v.speed?downhill:0),-22,17);
    const ride=v.customs?.ride,travel=ride===1?.7:ride===2?1.19:1,rate=ride===1?1.28:ride===2?.83:1;
    spring(v,"pitch","pitchRate",clamp(-longAccel*.0051,-.068,.105)*travel,10*rate,dt);
    spring(v,"lean","rollRate",clamp(sideForce/12,-1.3,1.3)*spec.roll*travel-flatSide*.052,8.4*rate,dt);
    const slipSpeed=Math.abs(rearSlip)+v.handbrake*Math.abs(forward)*.27;
    v.slip=damp(v.slip,Math.max(v.burn,clamp((slipSpeed-1.2)/4.5,0,1)*clamp((speed-3)/5,0,1)),9,dt);
    if(v.burn>.01)v.rearSpin=(v.rearSpin+v.burn*45*dt)%(Math.PI*2);
    v.wheelSpin=(v.wheelSpin+(along/shape.wheel+soft*v.throttle*5.1*(v.reversing?-1:1))*dt)%(Math.PI*2);
  }
  function world(v,x,z){
    const c=Math.cos(v.yaw),s=Math.sin(v.yaw);return {x:v.x+c*x+s*z,z:v.z-s*x+c*z};
  }
  function local(v,x,z){
    const c=Math.cos(v.yaw),s=Math.sin(v.yaw),dx=x-v.x,dz=z-v.z;return {x:c*dx-s*dz,z:s*dx+c*dz};
  }
  // Sweep each wheel's contact patch between physics poses, including when reversing.
  function tireOnStrip(v,oldX,oldZ,oldYaw,strip){
    const shape=bayCarLayout(v.kind),old={x:oldX,z:oldZ,yaw:oldYaw};
    let hit=null,first=Infinity,nearest=Infinity;
    for(const axle of shape.axles)for(const side of [-1,1]){
      const wheel=side*(shape.track-.085),a=world(old,wheel,axle),b=world(v,wheel,axle);
      const start=local(strip,a.x,a.z),end=local(strip,b.x,b.z);
      let enter=0,exit=1;
      for(const [k,r] of [["x",strip.halfWidth+.11],["z",.36]]){
        const delta=end[k]-start[k];
        if(Math.abs(delta)<.00001){if(Math.abs(start[k])>r){exit=-1;break;}}
        else{
          const lo=(-r-start[k])/delta,hi=(r-start[k])/delta;
          enter=Math.max(enter,Math.min(lo,hi));exit=Math.min(exit,Math.max(lo,hi));
        }
      }
      const offset=Math.abs(start.x+(end.x-start.x)*enter);
      if(enter<=exit&&(enter<first-.000001||(Math.abs(enter-first)<=.000001&&offset<nearest))){
        hit={side,axle};first=enter;nearest=offset;
      }
    }
    return hit;
  }
  function clearance(v,p){
    const s=v.footprint||bayCarLayout(v.kind),q=local(v,p.x,p.z),x=Math.abs(q.x)-s.track,z=Math.abs(q.z)-s.halfLength;
    return Math.hypot(Math.max(0,x),Math.max(0,z))+Math.min(0,Math.max(x,z));
  }
  function contact(a,b){
    const sa=a.footprint||bayCarLayout(a.kind),sb=b.footprint||bayCarLayout(b.kind);
    const dx=a.x-b.x,dz=a.z-b.z,reach=sa.halfLength+sb.halfLength+.85;
    if(Math.abs(dx)>reach||Math.abs(dz)>reach)return null;
    const ca=Math.cos(a.yaw),saYaw=Math.sin(a.yaw),cb=Math.cos(b.yaw),sbYaw=Math.sin(b.yaw);
    const widthA=sa.track-.08,lengthA=sa.halfLength-.11,widthB=sb.track-.08,lengthB=sb.halfLength-.11;
    // Each rectangle's two axes share the same absolute sine and cosine of the relative heading.
    // Retain the actual squared basis lengths and the original side/end tie order.
    const parallel=Math.abs(ca*cb+saYaw*sbYaw),across=Math.abs(ca*sbYaw-saYaw*cb);
    const normA=ca*ca+saYaw*saYaw,normB=cb*cb+sbYaw*sbYaw;
    const sideA=dx*ca-dz*saYaw;
    let depth=widthA*normA+(widthB*parallel+lengthB*across)-Math.abs(sideA);
    if(depth<=0)return null;
    let nx=ca,nz=-saYaw,side=sideA;
    const endA=dx*saYaw+dz*ca,alongA=lengthA*normA+(widthB*across+lengthB*parallel)-Math.abs(endA);
    if(alongA<=0)return null;
    if(alongA<depth){depth=alongA;nx=saYaw;nz=ca;side=endA;}
    const sideB=dx*cb-dz*sbYaw,acrossB=(widthA*parallel+lengthA*across)+widthB*normB-Math.abs(sideB);
    if(acrossB<=0)return null;
    if(acrossB<depth){depth=acrossB;nx=cb;nz=-sbYaw;side=sideB;}
    const endB=dx*sbYaw+dz*cb,alongB=(widthA*across+lengthA*parallel)+lengthB*normB-Math.abs(endB);
    if(alongB<=0)return null;
    if(alongB<depth){depth=alongB;nx=sbYaw;nz=cb;side=endB;}
    const sign=side<0?-1:1;return {nx:nx*sign,nz:nz*sign,depth};
  }
  function entryContact(a,b,hit,fromX,fromZ){
    // At speed a corner can enter through the end of a bumper, then finish
    // the frame with less overlap at its side. Resolve the face crossed last
    // on the way into this overlap, before either bumper is pushed apart.
    const sa=a.footprint||bayCarLayout(a.kind),sb=b.footprint||bayCarLayout(b.kind);
    const ca=Math.cos(a.yaw),fa=Math.sin(a.yaw),cb=Math.cos(b.yaw),fb=Math.sin(b.yaw);
    const along=Math.abs(ca*cb+fa*fb),across=Math.abs(ca*fb-fa*cb);
    const aw=sa.track-.08,al=sa.halfLength-.11,bw=sb.track-.08,bl=sb.halfLength-.11;
    let entry=-1;
    function face(nx,nz,limit){
      const start=(fromX-b.x)*nx+(fromZ-b.z)*nz;
      if(Math.abs(start)<=limit)return;
      const end=(a.x-b.x)*nx+(a.z-b.z)*nz,sign=Math.sign(start);
      const time=(start-sign*limit)/(start-end);
      if(time<=entry||time>1)return;
      hit.nx=sign*nx;hit.nz=sign*nz;hit.depth=Math.max(0,limit-sign*end);entry=time;
    }
    face(ca,-fa,aw+bw*along+bl*across);face(fa,ca,al+bw*across+bl*along);
    face(cb,-fb,bw+aw*along+al*across);face(fb,cb,bl+aw*across+al*along);
  }
  const tonnes={hatch:.96,caleta:1.02,coupe:1.38,cab:1.66,cruiser:1.84,van:2.27,stepside:1.9,
    estate:1.53,solena:1.8,cayo:1.57,marea:1.46,wrecker:4.65,ambulance:4.2,pumper:11.3};
  function bumper(v,nx,nz,direction){
    const s=v.footprint||bayCarLayout(v.kind),side=s.track-.08,end=s.halfLength-.11;
    const c=Math.cos(v.yaw),f=Math.sin(v.yaw),across=nx*c-nz*f,along=nx*f+nz*c;
    // Project only the contacting face (or corner) onto the tangent. Two flat
    // bumpers meet halfway along their shared span, even on a partial overlap.
    const tx=nz,tz=-nx,center=v.x*tx+v.z*tz;
    let mid=center,span=0;
    for(const [normal,tangent,r] of [[across,c*tx-f*tz,side],[along,f*tx+c*tz,end]]){
      if(Math.abs(normal)<.035)span+=Math.abs(tangent)*r;
      else mid+=direction*Math.sign(normal)*tangent*r;
    }
    return {center,mid,span,inertia:(side*side+end*end)/3};
  }
  function rock(v,dx,dz){
    const sn=Math.sin(v.yaw),cs=Math.cos(v.yaw);
    v.pitchRate=clamp((v.pitchRate||0)-.23*(dx*sn+dz*cs),-2.6,2.6);
    v.rollRate=clamp((v.rollRate||0)+.21*(dx*cs-dz*sn),-2.3,2.3);
  }
  function exchangeImpact(a,b,hit){
    const {nx,nz}=hit,aa=bumper(a,nx,nz,-1),bb=bumper(b,nx,nz,1);
    const lo=Math.max(aa.mid-aa.span,bb.mid-bb.span),hi=Math.min(aa.mid+aa.span,bb.mid+bb.span);
    const at=(lo+hi)*.5,armA=aa.center-at,armB=bb.center-at;
    const invA=1/(tonnes[a.kind]||1.6),invB=1/(tonnes[b.kind]||1.6);
    const pace=b.path?b.speed:0,prev=b.impactSlide;
    const bx=prev?.vx??Math.sin(b.yaw)*pace,bz=prev?.vz??Math.cos(b.yaw)*pace,spin=prev?.spin||0;
    const closing=(bx-a.vx)*nx+(bz-a.vz)*nz+spin*armB-a.yawRate*armA;
    if(closing<=.08)return;
    const impulse=1.08*closing/(invA*(1+armA*armA/aa.inertia)+invB*(1+armB*armB/bb.inertia));
    a.vx+=impulse*invA*nx;a.vz+=impulse*invA*nz;
    rock(a,impulse*invA*nx,impulse*invA*nz);
    a.yawRate=clamp(a.yawRate+impulse*invA*armA/aa.inertia,-2.65,2.65);
    const delta=impulse*invB;
    const s=prev||(b.impactSlide={tires:null});
    s.vx=bx-delta*nx;s.vz=bz-delta*nz;s.spin=clamp(spin-delta*armB/bb.inertia,-2.65,2.65);
    rock(b,-delta*nx,-delta*nz);b.brakes=b.path?1:0;b.speed=Math.hypot(s.vx,s.vz);
    return closing;
  }
  function slideStep(v,dt,wet,clear){
    const s=v.impactSlide,sn=Math.sin(v.yaw),cs=Math.cos(v.yaw);
    const vx=s.vx,vz=s.vz,lateral=vx*cs-vz*sn,along=vx*sn+vz*cs;
    const grip=(1-.31*wet)*dt,slow=(n,k)=>Math.sign(n)*Math.max(0,Math.abs(n)-k*grip);
    const roll=slow(along,v.path?6.4:8.1),scrub=slow(lateral,8.9);
    s.vx=sn*roll+cs*scrub;s.vz=cs*roll-sn*scrub;
    const spin=slow(s.spin,2.3),yaw=v.yaw+(s.spin+spin)*.5*dt;
    const x=v.x+(vx+s.vx)*.5*dt,z=v.z+(vz+s.vz)*.5*dt;
    const free=clear(v,x,z,yaw);
    // A severe contact can replace the slide with a new impact or wreck.
    if(s!==v.impactSlide||v.wrecked)return;
    if(free){
      v.x=x;v.z=z;v.yaw=yaw;s.spin=spin;
      v.wheelSpin=(v.wheelSpin+roll*dt/bayCarLayout(v.kind).wheel)%(Math.PI*2);
    }else{s.vx=s.vz=s.spin=0;}
    v.speed=Math.hypot(s.vx,s.vz);v.brakes=v.path?1:0;
    spring(v,"lean","rollRate",0,8.4,dt);spring(v,"pitch","pitchRate",0,10,dt);
    if(v.speed<.12&&Math.abs(s.spin)<.04&&Math.abs(v.lean)+Math.abs(v.pitch)<.009){
      v.impactSlide=null;v.speed=v.lean=v.pitch=v.rollRate=v.pitchRate=0;
      v.wait=v.path ? .85 : 0;v.findLane=!!v.path;
    }
  }
  function roofSupport(v){
    const glass=bayCarLayout(v.kind).glass;
    const top=Math.max(glass[5]+.07,v.kind==="pumper"?2.82:v.kind==="ambulance"?2.63:0);
    return top-(top-glass[4])*.48*(v.wrecked?.roof||0);
  }
  function tripSpeed(v,x,z,speed,other){
    if(speed<20||!cars[v.kind]||v.countyArmor==="tank"||v.wrecked?.inverted||v.rollover)return 0;
    const n=Math.hypot(x,z);if(n<.001)return 0;
    const s=bayCarLayout(v.kind),cross=(x*Math.cos(v.yaw)-z*Math.sin(v.yaw))/n;
    // Broadside hits trip the wheels. An end hit must catch the outer quarter;
    // bumpers which meet across their centres only exchange forward momentum.
    let lever=cross;
    if(other&&Math.abs(cross)<.7){
      const edge=local(v,other.x,other.z).x/s.track;
      if(Math.abs(edge)>1.06){
        const corner=Math.sign(edge)*clamp((Math.abs(edge)-1.06)*2.45,0,.92);
        if(Math.abs(corner)>Math.abs(lever))lever=corner;
      }
    }
    const threshold=18.6+2.7*s.track/roofSupport(v)+Math.sqrt(tonnes[v.kind]||1.6)*1.35;
    const excess=speed*Math.abs(lever)-threshold;
    return excess>=0?-Math.sign(lever)*Math.min(8.9,3.7+.15*excess):0;
  }
  function windshieldLoss(v,x,z,closing,vx,vz,afterX,afterZ,other){
    if(closing<30||!cars[v.kind]||v.wrecked||v.rollover||v.countyArmor)return 0;
    const sn=Math.sin(v.yaw),cs=Math.cos(v.yaw),normal=Math.hypot(x,z);
    const forward=vx*sn+vz*cs,loss=(vx-afterX)*sn+(vz-afterZ)*cs;
    // Test this cabin's own change in forward motion. A rear-ended driver
    // gains velocity and a glancing blow leaves most of it intact.
    if(normal<.001||x*sn+z*cs<.82*normal||forward<7||forward<Math.abs(vx*cs-vz*sn)*1.5||loss<22.5)return 0;
    return tripSpeed(v,x,z,closing,other)?0:loss;
  }
  function beginRoll(v,omega,height=0){
    const s=bayCarLayout(v.kind);
    v.rollover={angle:0,height,omega,vy:.48+s.track*Math.abs(omega)*.91};
    v.jumpFlight=null;
    v.lean=v.pitch=v.rollRate=v.pitchRate=0;
    v.impactSlide??={vx:v.vx||0,vz:v.vz||0,spin:v.yawRate||0};
  }
  function rollStep(v,h){
    const r=v.rollover,s=bayCarLayout(v.kind);
    const pivot=s.glass[4]*.62,inertia=(s.track*s.track+(.5*s.glass[5])**2)*.44;
    let center=r.height+pivot*Math.cos(r.angle);
    r.vy-=9.81*h;center+=r.vy*h;
    if(r.settling){
      // After the roof rail catches, the collapsing pillars absorb the last
      // turn. Rock onto the bearing face while gravity finishes the bounce.
      const target=Math.round(r.angle/Math.PI)*Math.PI,offset=r.angle-target;
      const rate=7,b=r.omega+rate*offset,decay=Math.exp(-rate*h);
      r.angle=target+(offset+b*h)*decay;r.omega=(r.omega-rate*b*h)*decay;
    }else r.angle+=r.omega*h;
    const sin=Math.sin(r.angle),cos=Math.cos(r.angle),tilt=Math.abs(sin);
    // Three bearing points form a rounded cross-section: tyres, door sill and
    // roof rail. The lowest corner supplies the normal impulse and its torque.
    const roof=roofSupport(v),sill=s.glass[4]*.72;
    let y=0,w=s.track*.89,minimum=-tilt*w-cos*pivot;
    const lower=cos*(sill-pivot)-tilt*s.track*1.06;
    if(lower<minimum){minimum=lower;y=sill;w=s.track*1.06;}
    const upper=cos*(roof-pivot)-tilt*s.glass[7];
    if(upper<minimum){minimum=upper;y=roof;w=s.glass[7];}
    const touching=center+minimum<=.001;
    if(touching){
      const arm=-(Math.sign(sin)||Math.sign(r.omega))*w*cos-(y-pivot)*sin;
      const normal=r.vy+arm*r.omega;
      if(normal<0){
        const rebound=normal< -1.6?1.14:1;
        if(r.settling)r.vy-=normal*rebound;
        else{
          const impulse=-normal*rebound/(1+arm*arm/inertia);
          r.vy+=impulse;r.omega+=arm*impulse/inertia;
        }
        if(y===roof&&cos<-.2){
          if(!v.wrecked.roof||normal< -3)v.wrecked.roof=normal< -3?1:Math.max(.5,v.wrecked.roof||0);
          if(normal< -1.6)r.omega*=.65;
          if(Math.abs(r.omega)<2.3&&Math.abs(r.vy)<2)r.settling=true;
        }
      }
      center=Math.max(center,-minimum);
      r.omega*=Math.exp(-1.35*h);
      if(Math.abs(r.omega)<.63&&Math.abs(r.vy)<.78)r.settling=true;
      const restAngle=Math.round(r.angle/Math.PI)*Math.PI;
      if(Math.abs(r.angle-restAngle)<.018&&Math.abs(r.omega)<.3&&Math.abs(r.vy)<.45){
        v.wrecked.inverted=cos<0;
        if(cos<0)v.wrecked.roof=Math.max(.5,v.wrecked.roof||0);
        v.rollover=null;return true;
      }
    }
    r.height=center-pivot*cos;return touching;
  }
  function disableCar(v,impact,panel){
    const sn=Math.sin(v.yaw),cs=Math.cos(v.yaw),side=impact?impact.x*cs-impact.z*sn:0;
    const end=impact?impact.x*sn+impact.z*cs:0;
    if(Math.max(Math.abs(side),Math.abs(end))>.001)
      panel=Math.abs(side)>Math.abs(end)?(side<0?"left":"right"):(end<0?"rear":"front");
    panel=panel||"front";
    const point=Number.isFinite(impact?.cornerX)&&Number.isFinite(impact?.cornerZ)?local(v,impact.cornerX,impact.cornerZ):null;
    const flank=panel==="left"||panel==="right",offset=flank?(point?.z??end):(point?.x??side);
    const slide=v.impactSlide,travel=v.speed||0;
    const hasVelocity=Math.abs(v.vx||0)+Math.abs(v.vz||0)>.001;
    const vx=slide?.vx??(hasVelocity?v.vx||0:sn*travel),vz=slide?.vz??(hasVelocity?v.vz||0:cs*travel);
    const spin=slide?.spin??(v.yawRate||0);
    const lean=v.lean||0,pitch=v.pitch||0,rollRate=v.rollRate||0,pitchRate=v.pitchRate||0;
    settle(v);
    Object.assign(v,{vx,vz,yawRate:spin,lean,pitch,rollRate,pitchRate,speed:Math.hypot(vx,vz),path:null,sees:false});
    v.wrecked={age:0,panel,corner:offset<0?-1:1,fire:impact?.fire??!impact};
    if(impact?.wallSpeed||impact?.blast){
      const norm=Math.hypot(impact.x,impact.z)||1;
      const jolt=impact.blast?impact.blast/(tonnes[v.kind]||1.6):impact.wallSpeed;
      const dx=-impact.x/norm*jolt,dz=-impact.z/norm*jolt;
      rock(v,dx,dz);
      if(impact.blast){v.vx+=dx;v.vz+=dz;v.speed=Math.hypot(v.vx,v.vz);}
    }
    if(v.speed>.01||Math.abs(spin)+Math.abs(lean)+Math.abs(pitch)+Math.abs(v.rollRate)+Math.abs(v.pitchRate)>.01)
      v.impactSlide={vx:v.vx,vz:v.vz,spin};
    if(impact?.rollSpeed)beginRoll(v,impact.rollSpeed,impact.height);
  }
  function wreckStep(v,dt,wet,clear){
    const s=v.impactSlide;
    if(!s||dt<=0)return;
    // Sweep at most a third of a metre per test, including the rotating bumpers.
    const reach=(v.footprint||bayCarLayout(v.kind)).halfLength;
    const count=Math.max(1,Math.ceil(dt*Math.max(v.rollover?120:0,(Math.hypot(s.vx,s.vz)+Math.abs(s.spin)*reach)/.34)));
    const step=dt/count,grip=step*(1-.27*wet);
    const brake=(n,k)=>Math.sign(n)*Math.max(0,Math.abs(n)-k*grip);
    for(let i=0;i<count;i++){
      const sn=Math.sin(v.yaw),cs=Math.cos(v.yaw);
      const tumbling=!!v.rollover,touching=tumbling&&rollStep(v,step);
      const drag=tumbling?(touching?6.7:.35):v.wrecked.inverted?6.7:0;
      const roll=brake(s.vx*sn+s.vz*cs,drag||4.9),scrub=brake(s.vx*cs-s.vz*sn,drag||8.2);
      const vx=sn*roll+cs*scrub,vz=cs*roll-sn*scrub,spin=brake(s.spin,tumbling&&!touching?.12:1.35);
      const x=v.x+(s.vx+vx)*.5*step,z=v.z+(s.vz+vz)*.5*step,yaw=v.yaw+(s.spin+spin)*.5*step;
      s.vx=v.vx=vx;s.vz=v.vz=vz;s.spin=v.yawRate=spin;
      if(clear(v,x,z,yaw,true,step)){v.x=x;v.z=z;v.yaw=yaw;}
      else{
        // The full sweep can transfer an impulse to another vehicle. Test the
        // remaining motion without reapplying that contact during separation.
        const dx=s.vx*step,dz=s.vz*step;
        if(dx&&clear(v,v.x+dx,v.z,v.yaw,false,step))v.x+=dx;else s.vx*=-.13;
        if(dz&&clear(v,v.x,v.z+dz,v.yaw,false,step))v.z+=dz;else s.vz*=-.13;
        const turn=v.yaw+s.spin*step;
        if(clear(v,v.x,v.z,turn,false,step))v.yaw=turn;else s.spin*=-.13;
      }
      v.wheelSpin=(v.wheelSpin+roll*step/bayCarLayout(v.kind).wheel)%(Math.PI*2);
    }
    v.vx=s.vx;v.vz=s.vz;v.yawRate=s.spin;v.speed=Math.hypot(s.vx,s.vz);
    spring(v,"lean","rollRate",0,8.4,dt);spring(v,"pitch","pitchRate",0,10,dt);
    if(!v.rollover&&v.speed<.12&&Math.abs(s.spin)<.04&&Math.abs(v.lean)+Math.abs(v.pitch)+Math.abs(v.rollRate)+Math.abs(v.pitchRate)<.025){
      settle(v);return true;
    }
  }
  window.BayDriving={cars,roadBoxes,powerBand,engineRpm,selectGear,rearDrive,tireState,cool,settle,step,signedSpeed,world,local,tireOnStrip,clearance,contact,entryContact,exchangeImpact,slideStep,disableCar,wreckStep,tripSpeed,windshieldLoss,beginRoll,roofSupport};
})();
