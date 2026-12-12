/* A distance-driven gait shared by the street model and the overhead player. */
(() => {
  "use strict";
  const tau=Math.PI*2;
  const jumpTakeoff=.055,jumpFlight=.67,jumpArc=3.76;
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const blend=(a,b,t)=>a+(b-a)*t;
  const damp=(a,b,rate,dt)=>blend(a,b,-Math.expm1(-rate*dt));
  function smooth(lo,hi,x){
    const t=clamp((x-lo)/(hi-lo),0,1);
    return t*t*(3-2*t);
  }

  class PlayerMotion {
    constructor(){
      this.feet=[{restZ:.055},{restZ:-.042}];this.revision=0;this.reset();
    }
    reset(){
      this.vx=0;this.vz=0;this.phase=.20;this.weight=0;this.run=0;
      this.jumpTime=-1;this.jumpBuffer=0;this.lift=0;this.liftSpeed=0;this.airPose=0;this.crouch=0;this.lead=1;
      this.stumble=0;this.stumblePose=0;this.ride=null;this.handTarget=null;this.console=null;
      this.turn=0;this.time=0;this.step(0,0,0);
    }
    jump(){
      if(this.jumpTime>=0){this.jumpBuffer=.14;return;}
      this.jumpTime=0;this.jumpBuffer=0;this.liftSpeed=jumpArc/jumpFlight;
      this.lead=this.feet[0].z>this.feet[1].z?-1:1;
    }
    clipRail(){this.stumble=.65;this.vx*=.48;this.vz*=.48;}
    jumpStep(dt){
      this.stumble=Math.max(0,this.stumble-dt);
      if(this.stumble){
        const remaining=this.stumble/.65;
        this.stumblePose=Math.sin(Math.PI*(1-remaining))*remaining;
      }else this.stumblePose=0;
      this.lift=0;this.liftSpeed=0;this.airPose=0;this.crouch=0;
      if(this.jumpTime<0)return;
      this.jumpTime+=dt;this.jumpBuffer=Math.max(0,this.jumpBuffer-dt);
      const landing=.155;
      if(this.jumpTime<jumpTakeoff){this.crouch=smooth(0,jumpTakeoff,this.jumpTime);this.liftSpeed=jumpArc/jumpFlight;return;}
      const u=(this.jumpTime-jumpTakeoff)/jumpFlight;
      if(u<1){
        this.lift=jumpArc*u*(1-u);
        this.liftSpeed=jumpArc*(1-2*u)/jumpFlight;
        this.airPose=Math.sin(Math.PI*u);
        this.crouch=1-smooth(0,.17,u)+.38*smooth(.86,1,u);
      }else{
        const land=(this.jumpTime-jumpTakeoff-jumpFlight)/landing;
        this.crouch=(.38+.62*smooth(0,.29,land))*(1-smooth(.29,1,land));
        if(land>=1){this.jumpTime=-1;if(this.jumpBuffer>0)this.jump();}
      }
    }
    step(dt,distance,turnRate){
      const speed=dt>0?distance/dt:0;
      this.jumpStep(dt);
      this.time+=dt;
      // Seated riders and standing locals still breathe, turn and reach.
      // With both feet planted, their contact points are independent of stride.
      if(distance===0&&this.weight===0&&this.run===0&&this.turn===0&&this.airPose===0){
        this.poseFeet();return;
      }
      this.weight=damp(this.weight,smooth(0,2.7,speed),16,dt);
      this.run=damp(this.run,smooth(3.65,7.1,speed),9,dt);
      this.turn=damp(this.turn,clamp(turnRate/5,-1,1)*this.weight,8,dt);
      const stride=2.38+1.42*this.run;
      this.phase=(this.phase+distance/stride*(1-this.airPose))%1;
      this.poseFeet();
    }
    poseFeet(){
      const stride=2.38+1.42*this.run;
      this.sampleFoot(this.feet[0],this.phase,stride);
      this.sampleFoot(this.feet[1],(this.phase+.5)%1,stride);
      if(this.ballSwing){
        const f=this.feet[1],s=this.ballSwing;f.z+=s;f.y+=Math.abs(s)*.45;f.pitch-=s*.66;
      }
      this.revision++;
    }
    sampleFoot(foot,t,stride){
      const w=this.weight,run=this.run;
      if(w===0&&this.airPose===0){
        foot.phase=t;foot.z=foot.restZ;foot.pitch=foot.lift=0;foot.y=.016+.153;return;
      }
      const stance=blend(.39,.255,run);
      const reach=stride*stance*.5;
      const heel=-.20+.055*run,toe=.40+.34*run;
      let z,lift=0,pitch;
      if(t<stance){
        // Root travel cancels this backward motion while the foot is planted.
        const u=t/stance;
        z=reach-stride*t;
        pitch=heel*(1-smooth(0,.32,u))+toe*smooth(.45,1,u);
      }else{
        const u=(t-stance)/(1-stance);
        // Match the stance velocity at both ends of the recovery arc.
        z=blend(-reach,reach,u*u*(3-2*u))-stride*(1-stance)*u*(1-u)*(1-2*u);
        const arc=Math.sin(Math.PI*u);
        lift=(.145+.245*run)*arc*arc*(1.25-.48*u);
        pitch=blend(toe,heel,smooth(.10,.86,u))+.22*run*arc*arc;
      }
      foot.phase=t;foot.z=blend(foot.restZ,z,w);foot.pitch=pitch*w;foot.lift=lift*w;
      if(this.airPose>0){
        const lead=(foot===this.feet[0]?-1:1)===this.lead;
        foot.z=blend(foot.z,lead?.31:-.25,this.airPose);
        foot.lift=blend(foot.lift,lead?.28:.19,this.airPose);
        foot.pitch=blend(foot.pitch,lead?-.08:.53,this.airPose);
      }
      const sn=Math.sin(foot.pitch),cs=Math.cos(foot.pitch);
      // Roll first on the heel, then on the toe, keeping the sole on the pavement.
      foot.y=.016+.153*cs+Math.max(-.090*sn,.169*sn)+foot.lift;
    }
  }

  const point=(x=0,y=0,z=0)=>[x,y,z];
  const hipY=.967,ankleY=.169;
  class Bone {
    constructor(pivot,tip){
      this.pivot=pivot;this.m=new Float32Array(12);
      if(tip){
        const x=tip[0]-pivot[0],y=tip[1]-pivot[1],z=tip[2]-pivot[2];
        this.length=Math.hypot(x,y,z);this.axis=point(x/this.length,y/this.length,z/this.length);
      }
    }
    anchor(at){
      const m=this.m,[x,y,z]=this.pivot;
      m[3]=at[0]-m[0]*x-m[1]*y-m[2]*z;
      m[7]=at[1]-m[4]*x-m[5]*y-m[6]*z;
      m[11]=at[2]-m[8]*x-m[9]*y-m[10]*z;
    }
    place(at,pitch=0,yaw=0,roll=0){
      const a=Math.cos(pitch),b=Math.sin(pitch),c=Math.cos(yaw),d=Math.sin(yaw),e=Math.cos(roll),f=Math.sin(roll),m=this.m;
      m[0]=c*e;m[1]=-c*f*a+d*b;m[2]=c*f*b+d*a;
      m[4]=f;m[5]=e*a;m[6]=-e*b;
      m[8]=-d*e;m[9]=d*f*a+c*b;m[10]=-d*f*b+c*a;
      this.anchor(at);
    }
    aim(from,to){
      const dx=to[0]-from[0],dy=to[1]-from[1],dz=to[2]-from[2],length=Math.hypot(dx,dy,dz);
      const x=dx/length,y=dy/length,z=dz/length,[a,b,c]=this.axis;
      const vx=b*z-c*y,vy=c*x-a*z,vz=a*y-b*x;
      const dot=a*x+b*y+c*z,inv=1/Math.max(.0001,1+dot),stretch=length/this.length-1,m=this.m;
      // Shortest rotation from the original segment to the solved joint direction.
      m[0]=dot+vx*vx*inv+stretch*x*a;m[1]=vx*vy*inv-vz+stretch*x*b;m[2]=vx*vz*inv+vy+stretch*x*c;
      m[4]=vy*vx*inv+vz+stretch*y*a;m[5]=dot+vy*vy*inv+stretch*y*b;m[6]=vy*vz*inv-vx+stretch*y*c;
      m[8]=vz*vx*inv-vy+stretch*z*a;m[9]=vz*vy*inv+vx+stretch*z*b;m[10]=dot+vz*vz*inv+stretch*z*c;
      this.anchor(from);
    }
    map(p,out){
      const m=this.m,[x,y,z]=p;
      out[0]=m[0]*x+m[1]*y+m[2]*z+m[3];
      out[1]=m[4]*x+m[5]*y+m[6]*z+m[7];
      out[2]=m[8]*x+m[9]*y+m[10]*z+m[11];
      return out;
    }
  }

  function makeSide(side){
    const hip=point(side*.101,hipY,0),knee=point(side*.109,.55,.014),ankle=point(side*.111,ankleY,0);
    const shoulder=point(side*.204,1.410,-.004),elbow=point(side*.249,1.185,0),hand=point(side*.235,1.004,.039);
    return {side,thigh:new Bone(hip,knee),shin:new Bone(knee,ankle),shoe:new Bone(ankle),
      arm:new Bone(shoulder,elbow),forearm:new Bone(elbow,hand),handPivot:hand,hand:point(),
      hip:point(),knee:point(),ankle:point(),shoulder:point(),elbow:point()};
  }
  function articulateLeg(limb,foot,weight,ride,lateral=0){
    const a=limb.hip,b=limb.ankle,k=limb.knee;
    b[0]=limb.side*(.111-.014*weight)+lateral;b[1]=foot.y;b[2]=foot.z;
    let pitch=foot.pitch;
    if(ride){
      const tuck=limb.side===ride.side?ride.outer:ride.inner,over=Math.sin(Math.PI*tuck);
      b[0]+=ride.side*(limb.side===ride.side?.35:.12)*over;
      b[1]=blend(b[1],ride.floor+.175,tuck)+.23*over;
      b[2]=blend(b[2],limb.side===1?.46:.38,tuck)+.055*over;
      if(ride.bench){b[0]+=ride.bench.side*.045;b[1]+=.07*Math.abs(ride.bench.arms);b[2]+=.07*ride.bench.arms;}
      pitch=blend(pitch,-.13,tuck)-.16*over;
    }
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],distance=Math.hypot(x,y,z);
    const ux=x/distance,uy=y/distance,uz=z/distance,upper=limb.thigh.length,lower=limb.shin.length;
    const along=(upper*upper-lower*lower+distance*distance)/(2*distance);
    // Bend the knee forward in the plane containing the hip, ankle and direction of travel.
    const across=Math.sqrt(Math.max(0,upper*upper-along*along))/Math.sqrt(Math.max(.0001,1-uz*uz));
    k[0]=a[0]+ux*along-across*ux*uz;
    k[1]=a[1]+uy*along-across*uy*uz;
    k[2]=a[2]+uz*along+across*(1-uz*uz);
    limb.thigh.aim(a,k);limb.shin.aim(k,b);limb.shoe.place(b,pitch,limb.side*.065*(1-weight));
  }
  function reachFor(limb,x,y,z,weight){
    if(weight<=0)return;
    const a=limb.shoulder,k=limb.elbow,b=limb.hand;limb.forearm.map(limb.handPivot,b);
    const dx=blend(b[0],x,weight)-a[0],dy=blend(b[1],y,weight)-a[1],dz=blend(b[2],z,weight)-a[2];
    const n=Math.max(.001,Math.hypot(dx,dy,dz)),ux=dx/n,uy=dy/n,uz=dz/n;
    const upper=limb.arm.length,lower=limb.forearm.length,d=clamp(n,.055,upper+lower-.001);
    b[0]=a[0]+ux*d;b[1]=a[1]+uy*d;b[2]=a[2]+uz*d;
    const mid=(upper*upper-lower*lower+d*d)/(2*d),bend=Math.sqrt(Math.max(0,upper*upper-mid*mid));
    const px=limb.side*.66,py=-.72,pz=-.38,dot=px*ux+py*uy+pz*uz;
    const ex=px-dot*ux,ey=py-dot*uy,ez=pz-dot*uz,f=bend/(Math.hypot(ex,ey,ez)||1);
    k[0]=a[0]+ux*mid+ex*f;k[1]=a[1]+uy*mid+ey*f;k[2]=a[2]+uz*mid+ez*f;
    limb.arm.aim(a,k);limb.forearm.aim(k,b);
  }
  function bind(a,b,t){
    if(t>=1)return {a:b.m,b:b.m,t:0};
    return {a:a.m,b:b.m,t};
  }

  // Triangle corners often share a joint and position but have different face
  // colours. Transform that point once, then copy only XYZ to the other corners.
  function skinPlan(rest,bindings){
    const bones=new Map(),groups=new Map(),unique=[],copies=[];
    const boneId=m=>{if(!bones.has(m))bones.set(m,bones.size);return bones.get(m);};
    const words=new Uint32Array(rest.buffer,rest.byteOffset,rest.length);
    let capacity=1;
    while(capacity<bindings.length*2)capacity*=2;
    const mask=capacity-1,slots=new Uint32Array(capacity),groupIds=new Uint32Array(bindings.length);
    let lastA,lastB,lastWeight,group;
    for(let i=0;i<bindings.length;i++){
      const {a,b,t}=bindings[i],p=i*6;
      if(a!==lastA||b!==lastB||t!==lastWeight){
        lastA=a;lastB=b;lastWeight=t;
        const joint=boneId(a)+"/"+(t?boneId(b):0)+"/"+t;
        group=groups.get(joint);
        if(!group){group={a,b,t,id:groups.size,points:[]};groups.set(joint,group);}
      }
      // Paint seams share joint transforms when all three Float32 position
      // words and the joint group match. Check collisions before reusing one.
      let hash=Math.imul(2166136261^group.id,16777619);
      for(let axis=0;axis<3;axis++)hash=Math.imul(hash^words[p+axis],16777619);
      let slot=(hash^(hash>>>16))&mask;
      while(slots[slot]){
        const other=slots[slot]-1,q=other*6;
        if(groupIds[other]===group.id&&words[p]===words[q]&&words[p+1]===words[q+1]&&words[p+2]===words[q+2]){
          copies.push(p,q);break;
        }
        slot=(slot+1)&mask;
      }
      if(!slots[slot]){
        slots[slot]=i+1;groupIds[i]=group.id;
        group.points.push(i);
      }
    }
    const runs=[];
    for(const group of groups.values()){
      for(const i of group.points)unique.push(i);
      runs.push({a:group.a,b:group.b,t:group.t,end:unique.length});
    }
    return {rest,bindings,count:bindings.length,unique:new Uint32Array(unique),runs,copies:new Uint32Array(copies),matrix:new Float64Array(12)};
  }

  class PlayerMesh {
    static skeleton(){return new PlayerMesh(null);}
    constructor(colors,role="driver",haircut=0){
      this.pelvis=new Bone(point(0,hipY,0));this.chest=new Bone(point(0,1.0,0));this.head=new Bone(point(0,1.515,0));
      this.sides=[makeSide(-1),makeSide(1)];this.pivot=point();
      if(role==="photographer"){this.camera=new Bone(point(-.036,1.18,.151));this.eyePoint=point();}
      this.bindings=[];this.lastRevision=-1;
      if(colors===null){this.rest=this.vertices=new Float32Array(0);return;}
      this.haircut=haircut===1||haircut===2?haircut:0;
      this.buildBody((mesh,mark)=>buildBayPerson(mesh,...colors,0,role,0,mark,null,this.haircut));
    }
    buildBody(build){
      const mesh=new BayMesh(),parts=[];
      build(mesh,(part,side,start=mesh.vertices.length)=>parts.push({part,side,first:start/6}));
      this.bindings=[];this.lastRevision=-1;
      this.rest=new Float32Array(mesh.vertices);this.vertices=this.rest.slice();
      for(let j=0;j<parts.length;j++){
        const part=parts[j],end=parts[j+1]?.first??this.rest.length/6;
        const limb=this.sides[part.side===1?1:0];
        for(let i=part.first;i<end;i++)this.bindings.push(this.binding(part.part,limb,this.rest[i*6+1]));
      }
    }
    binding(part,limb,y){
      if(part==="rangefinder"&&this.camera)return bind(this.camera,this.camera,0);
      if(part==="held")return bind(limb.forearm,limb.forearm,0);
      if(part==="leg"){
        if(y<.24)return bind(limb.shoe,limb.shin,smooth(.148,.213,y));
        if(y<.66)return bind(limb.shin,limb.thigh,smooth(.50,.60,y));
        return bind(limb.thigh,this.pelvis,smooth(.90,.982,y));
      }
      if(part==="arm"){
        if(y<1.30)return bind(limb.forearm,limb.arm,smooth(1.145,1.225,y));
        return bind(limb.arm,this.chest,smooth(1.362,1.435,y));
      }
      if(part==="head")return bind(this.head,this.head,0);
      if(y>1.43)return bind(this.chest,this.head,smooth(1.43,1.54,y));
      return bind(this.pelvis,this.chest,smooth(.958,1.32,y));
    }
    update(motion,deferSkin=false){
      if(this.lastRevision===motion.revision)return false;
      this.lastRevision=motion.revision;
      const w=motion.weight,run=motion.run,t=motion.phase*tau,ride=motion.ride;
      const breath=Math.sin(motion.time*1.68),swing=Math.cos(t+.12),roll=Math.sin(t+.40)*w;
      const reach=this.sides[0].thigh.length+this.sides[0].shin.length-.004;
      let height=hipY-.010-w*(.083+.01*run)+w*(.019+.033*run)*Math.sin(2*t-.70);
      const desk=motion.console?.amount||0;
      for(const f of motion.feet)height=Math.min(height,f.y+Math.sqrt(Math.max(.001,reach*reach-f.z*f.z))-.003*w);
      height-=.145*motion.crouch+.095*motion.stumblePose+.082*desk;
      if(ride)height=blend(height,ride.seatY+.029,ride.seat)-ride.duck*.18-ride.latchDip;
      const hipYaw=swing*w*(.065+.046*run),hipRoll=.027*roll-motion.turn*.037;
      const at=this.pivot;
      at[0]=.024*roll+.009*Math.sin(motion.time*.79)*(1-w)+.36*desk*(motion.console?.shift||0);at[1]=height;at[2]=.25*desk;
      const bench=ride?.bench;
      if(bench){at[0]+=bench.x;at[1]+=bench.y;at[2]+=bench.z;}
      this.pelvis.place(at,.018*w,hipYaw,hipRoll);
      this.pelvis.map(this.chest.pivot,at);at[1]+=.004*breath*(1-w);
      const chestYaw=-swing*w*(.085+.115*run);
      const pitch=.016+(.079+.18*run)*w+.009*breath*(1-w)+motion.crouch*.22+motion.stumblePose*.46;
      const lift=ride?.windowLift||0,brace=ride?.brace||0,sway=ride?.sway||0;
      const cabinPitch=ride?ride.duck*.61+ride.seat*.055+brace*.18:.78*desk;
      this.chest.place(at,pitch+cabinPitch+(bench?.pitch||0),chestYaw+lift*.65,-hipRoll*.48-motion.turn*.105+(ride?ride.side*(.18*ride.duck-.24*ride.pull):0)+sway*.13+(bench?.roll||0));
      this.chest.map(this.head.pivot,at);
      const lensYaw=1.44+(ride?.windowPan||0),lensPitch=-(ride?.windowTilt||0);
      this.head.place(at,.015+.034*w+.014*Math.sin(2*t-.55)*w+cabinPitch*.50+lift*lensPitch+(bench?.head||0),chestYaw*.18+lift*lensYaw,-motion.turn*.036+sway*.07+(bench?.neck||0));
      if(this.camera){
        this.camera.m.set(this.chest.m);
        if(lift>.001){
          this.chest.map(this.camera.pivot,at);this.head.map([.032,1.625,.155],this.eyePoint);
          for(let i=0;i<3;i++)at[i]=blend(at[i],this.eyePoint[i],lift);
          this.camera.place(at,blend(pitch+cabinPitch,lensPitch,lift),lift*lensYaw,sway*.06);
        }
      }
      for(let i=0;i<2;i++){
        const limb=this.sides[i],foot=motion.feet[i],side=limb.side;
        this.pelvis.map(limb.thigh.pivot,limb.hip);articulateLeg(limb,foot,w,ride);
        this.chest.map(limb.arm.pivot,limb.shoulder);
        const pump=Math.cos(foot.phase*tau+.19)*w;
        const upperPitch=blend(pump*(.46+.51*run)-.02+.012*breath*(1-w),
          side===motion.lead?.62:-.94,motion.airPose)+.32*motion.crouch-.40*motion.stumblePose;
        const outward=side*(.032+w*(.035+.088*run)+.23*motion.airPose+.42*motion.stumblePose);
        limb.arm.place(limb.shoulder,upperPitch,chestYaw*.47,outward);
        limb.arm.map(limb.forearm.pivot,limb.elbow);
        limb.forearm.place(limb.elbow,upperPitch-.11-w*(.41+.80*run),chestYaw*.58,outward*.55);
        if(ride){
          const hand=side===ride.side?ride.pull:ride.reach;
          const grip=ride.seat*(1-hand),turn=ride.steer*.85;
          if(bench)reachFor(limb,side*.13+bench.side*.13,ride.seatY+.18+Math.abs(bench.arms)*.25,.19+bench.arms*(side===ride.side?.24:.19),grip);
          else if(ride.passenger)reachFor(limb,side*.12,ride.seatY+.18,.19,grip);
          else reachFor(limb,side*.105*Math.cos(turn),ride.seatY+.41-side*.105*Math.sin(turn),.32,grip);
          if(hand>0)reachFor(limb,...ride.handle,hand);
          if(ride.passenger&&brace>0)reachFor(limb,side*.21,ride.seatY+.34,.35,brace*.88);
          if(this.camera&&lift>.001){
            this.camera.map([-.036+side*.084,1.177,.15],this.eyePoint);
            reachFor(limb,...this.eyePoint,lift);
          }
          const arm=ride.windowArm||ride.coverArm;
          if(ride.passenger&&arm&&side===(arm.side??1))reachFor(limb,arm.x,arm.y,arm.z,arm.weight);
        }else if(motion.console){
          const hand=side<0?motion.console.left:motion.console.right;
          reachFor(limb,hand.x,hand.y,hand.z,hand.weight);
        }else if(side===1&&motion.canopy>0&&!motion.handTarget){
          reachFor(limb,.24,1.26,.19,motion.canopy);
        }else if(side===1&&motion.handTarget){
          const h=motion.handTarget;reachFor(limb,h.x,h.y,h.z,h.weight);
        }
      }
      // A gesture or sports pose can change the joints again before this
      // character is drawn. Transform the clothing once at the final pose.
      if(deferSkin)this.skinPending=true;else this.skin();
      return true;
    }
    twoStep(shift,bob){
      // Face the floor camera. The outside shoe taps sideways while the other stays planted.
      const at=this.pivot;
      at[0]=shift*.105;at[1]=hipY-.035-.052*bob;at[2]=0;
      this.pelvis.place(at,.025,shift*.14,-shift*.055);
      this.pelvis.map(this.chest.pivot,at);this.chest.place(at,.045,-shift*.19,shift*.057);
      this.chest.map(this.head.pivot,at);this.head.place(at,.035+bob*.045,-shift*.085);
      for(const limb of this.sides){
        const tap=Math.max(0,limb.side*shift);
        this.pelvis.map(limb.thigh.pivot,limb.hip);
        articulateLeg(limb,{y:ankleY+.15*tap,z:.07*tap,pitch:.13*tap},0,null,limb.side*.28*tap);
        this.chest.map(limb.arm.pivot,limb.shoulder);
        limb.arm.place(limb.shoulder,-.18,0,.23*limb.side);
        limb.arm.map(limb.forearm.pivot,limb.elbow);limb.forearm.place(limb.elbow,-.78);
        reachFor(limb,limb.side*(.32+.13*tap),1.15+.19*(1-tap)*bob,.22,1);
      }
      this.lastRevision=-1;this.skin();
    }
    startle(r){
      const guard=r.guard,air=r.air,bend=r.bend,at=this.pivot;
      at[0]=.042*r.lead*(air+bend*.45);at[1]=hipY-.22*bend-.10*air;at[2]=-.035*guard;
      this.pelvis.place(at,.09*bend,-.09*r.lead*guard,.046*r.lead*air);
      this.pelvis.map(this.chest.pivot,at);
      this.chest.place(at,-.24*guard+.30*bend,.14*r.lead*guard,-.085*r.lead*guard);
      if(this.camera)this.camera.m.set(this.chest.m);
      this.chest.map(this.head.pivot,at);this.head.place(at,.08*guard,.20*r.lead*guard);
      for(const limb of this.sides){
        const lead=limb.side===r.lead,side=limb.side;
        this.pelvis.map(limb.thigh.pivot,limb.hip);
        const foot={y:ankleY+air*(lead?.20:.09),z:air*(lead?.19:-.18)+guard*(lead?.058:-.06),pitch:air*(lead?.20:.46)};
        articulateLeg(limb,foot,0,null);
        this.chest.map(limb.arm.pivot,limb.shoulder);
        limb.arm.place(limb.shoulder,-.06,0,.04*side);limb.arm.map(limb.forearm.pivot,limb.elbow);
        limb.forearm.place(limb.elbow,-.14);
        reachFor(limb,side*(lead?.29:.42),limb.shoulder[1]+(lead?.14:-.035),lead?.23:.255,guard);
      }
      this.skin();
    }
    skinPlan(){
      const src=this.rest;
      let plan=this.skinMap;
      if(plan?.rest!==src||plan.bindings!==this.bindings||plan.count!==this.bindings.length)plan=this.skinMap=skinPlan(src,this.bindings);
      return plan;
    }
    skin(){
      this.skinPending=false;
      const dst=this.vertices,src=this.rest;
      if(!this.bindings.length)return;
      const plan=this.skinPlan();
      let k=0;
      for(const {a,b,t,end} of plan.runs){
        // Vertices with the same two joints and weight share one affine transform.
        let m=t===1?b:a;
        if(t&&t!==1){
          m=plan.matrix;
          for(let n=0;n<12;n++)m[n]=blend(a[n],b[n],t);
        }
        const xx=m[0],xy=m[1],xz=m[2],tx=m[3],yx=m[4],yy=m[5],yz=m[6],ty=m[7],zx=m[8],zy=m[9],zz=m[10],tz=m[11];
        for(;k<end;k++){
          const j=plan.unique[k]*6,x=src[j],y=src[j+1],z=src[j+2];
          dst[j]=xx*x+xy*y+xz*z+tx;dst[j+1]=yx*x+yy*y+yz*z+ty;dst[j+2]=zx*x+zy*y+zz*z+tz;
        }
      }
      const pairs=plan.copies;
      for(let k=0;k<pairs.length;k+=2){
        const to=pairs[k],from=pairs[k+1];dst[to]=dst[from];dst[to+1]=dst[from+1];dst[to+2]=dst[from+2];
      }
    }
  }
  window.BayPlayerMotion=PlayerMotion;
  window.BayPlayerMesh=PlayerMesh;
})();
