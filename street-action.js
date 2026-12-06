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
      this.traces=[];this.marks=[];this.rockets=[];this.bursts=[];this.count=0;this.lastFalls=[];this.report=0;this.witness=0;}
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
      p.down={age:0,duration:lethal?32:12,dead:lethal};p.moving=false;p.startle=p.sprayPose=null;p.flee=null;
      this.lastFalls.push(p);this.count++;
      if(cabin){p.down.seatedIn=cabin.car;p.down.side=cabin.side;return true;}
      startFall(p.down,yaw,force,side,p.yaw);
      if(this.marks.length>=20)this.marks.shift();
      this.marks.push({x:p.x+.36*Math.sin(yaw),z:p.z+.36*Math.cos(yaw),yaw,life:19});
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
        if(!eligible(p))continue;
        if(cabin?.coachRiders&&p.stage==="ride"&&p.seat&&cabin.coachRiders.includes(p))continue;
        const dx=p.x-eye.x,dz=p.z-eye.z,d=dx*s+dz*c;
        const torso=(Number.isFinite(p.y)?p.y:ground(p.x,p.z))+1.13;
        if(d<.35||d>=limit||Math.abs(dx*c-dz*s)>.46+Math.min(.37,.021*d)||Math.abs(torso-eye.y-d*rise)>1)continue;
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
        if(hit&&this.fall(hit,a,!!(hit.streetPost||hit.patrolFoot||this.slot>=2)))hits++;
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
        if(Math.abs(v.x-p.x)>reach||Math.abs(v.z-p.z)>reach||!eligible(p))continue;
        const q=BayDriving.local(v,p.x,p.z);
        if(Math.abs(q.x)>body.track+.27||Math.abs(q.z)>body.halfLength+.18)continue;
        const feet=Number.isFinite(p.y)?p.y:ground(p.x,p.z);
        if(Math.abs(feet-ground(v.x,v.z))>1.15)continue;
        // In a fishtail the tail and the nose sweep in opposite directions.
        const x=vx+spin*(p.z-v.z),z=vz-spin*(p.x-v.x),speed=Math.hypot(x,z);
        if(speed>=5.6&&this.fall(p,Math.atan2(x,z),speed>=14,null,Math.min(7,speed*.32),q.x/body.track))hits++;
      }
      if(hits)this.scatter(people,v);return hits;
    }
  }
  function startFall(d,yaw,force,side=0,facing=yaw){
    const twist=Math.max(-1,Math.min(1,side));
    const kick=Math.min(9,1+force);
    const direction=Math.cos(facing-yaw)<0?-1:1;
    d.fall={yaw,direction,turnTo:yaw+(direction<0?Math.PI:0),turnLeft:.30,travel:force,lift:0,up:Math.max(0,force-1)*.78,pitch:0,spin:4+force*.42,
      roll:0,twist:twist*(1+force*.6),settled:false,
      joints:[0,0,0,0],rates:[kick*(.88-twist*.34),kick*(.88+twist*.34),kick*(.53+twist*.22),kick*(.53-twist*.22)]};
  }
  function stepFall(p,dt,clear,ground){
    const f=p.down.fall;if(!f||f.settled||p.down.seatedIn||p.down.inCare)return;
    for(let left=Math.min(dt,2);left>.00001&&!f.settled;){
      const h=Math.min(left,1/60);left-=h;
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
          f.yaw=bearing;f.travel=best;
          const run=best*h*(1-free),x=p.x+Math.sin(bearing)*run,z=p.z+Math.cos(bearing)*run;
          if(clear(x,z,.25)){p.x=x;p.z=z;}
        }
        // Keep airborne momentum in world space as the ground drops away.
        if(ground&&(p.x!==oldX||p.z!==oldZ))f.lift+=ground(oldX,oldZ)-ground(p.x,p.z);
      }
      f.lift+=(f.up-6*h)*h;f.up-=12*h;
      let impact=0;
      if(f.lift<=0){
        f.lift=0;
        if(f.up<-.9||ground&&f.travel>.8){
          // Rebound from the ground normal. A downhill landing carries along
          // the slope and an uphill landing sheds horizontal momentum.
          const sx=ground?(ground(p.x+.3,p.z)-ground(p.x-.3,p.z))/.6:0;
          const sz=ground?(ground(p.x,p.z+.3)-ground(p.x,p.z-.3))/.6:0;
          let vx=Math.sin(f.yaw)*f.travel,vz=Math.cos(f.yaw)*f.travel;
          const inward=Math.max(0,vx*sx+vz*sz-f.up);
          const impulse=(inward>.9?1.21:1)*inward/(1+sx*sx+sz*sz);
          impact=inward>.9?inward/Math.hypot(1,sx,sz):0;
          vx-=impulse*sx;vz-=impulse*sz;
          f.travel=Math.hypot(vx,vz);if(f.travel>.001)f.yaw=Math.atan2(vx,vz);
          f.up+=impulse;
        }else f.up=0;
      }
      for(let i=0;i<4;i++){
        const arm=i<2,angle=f.joints[i],limit=arm?1.05:.85;
        if(impact)f.rates[i]+=impact*(arm?-.36:.24);
        f.rates[i]+=((arm?1.45:.69)*f.spin-angle*(arm?35:47)-f.rates[i]*(f.lift>.02?3.6:9))*h;
        f.joints[i]=Math.min(limit,Math.max(-.14,angle+f.rates[i]*h));
        if(f.joints[i]===limit&&f.rates[i]>0||f.joints[i]===-.14&&f.rates[i]<0)f.rates[i]*=-.17;
      }
      // Keep the car's impulse through the arc. Clothing scrubs speed on contact with the ground.
      f.travel*=Math.exp(-(f.lift>.005?.24:6)*h);
      const flat=Math.PI/2,angle=f.pitch;
      // In flight the torso can carry past horizontal. Let the landing absorb the
      // overshoot over several frames, even on a slope or after a second bounce.
      const grounded=f.lift<.025,over=Math.max(0,angle-flat);
      f.spin+=(18*Math.cos(angle)-(grounded&&over?12:1.7)*f.spin-over*(grounded?75:14))*h;
      f.pitch+=f.spin*h;
      if(grounded&&angle<=flat&&f.pitch>=flat){f.pitch=flat;f.spin=f.spin>1?-f.spin*.21:0;}
      f.twist+=(-22*f.roll-5*f.twist)*h;f.roll+=f.twist*h;
        // The pivot fits at a wall long before the shoulders do. Let the body turn along it.
        if(Number.isFinite(p.yaw)&&f.pitch>.38){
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
      if(!f.lift&&!f.up&&f.travel<.045&&Math.abs(f.pitch-Math.PI/2)<.07&&Math.abs(f.spin)<.32&&Math.abs(f.roll)<.035&&Math.abs(f.twist)<.13){
        f.settled=true;f.pitch=Math.PI/2;f.roll=0;
      }
    }
  }
  function stepPerson(p,dt,valid,ground,fallStep=stepFall){
    if(p.down){
      const v=p.down;if(v.inCare||v.seatedIn)return true;
      v.age=v.assigned?Math.min(v.duration-1,v.age+dt):v.age+dt;fallStep(p,dt,valid,ground);
      if(v.age>=v.duration){p.down=null;p.wait=.9;}return true;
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
  function tilt(p){const d=p.down;return (d.fall?.direction||1)*(d.fall?.pitch??Math.min(1,d.age/.31)*1.49)*(1-rising(d));}
  function bodyMesh(g,look,kind,side=-1,brace=0){
    const rig=new BayPlayerMesh(look.colors,look.role),motion=new BayPlayerMotion();
    look.dress?.(rig);
    // Use this car's hip height and footwell without moving its actual doors.
    if(kind)BayCarAccess.pose({kind,x:0,z:0,yaw:0,steer:0},side,1,{},motion,()=>0,0,side===1);
    rig.update(motion,true);poseBody(rig,kind,side,brace);g.vertices=rig.vertices;
  }
  function poseBody(rig,kind,side,brace=0,joints=null,rise=0){
    const push=Math.sin(rise*Math.PI),reach=push*push;
    const at=rig.pivot;
    rig.pelvis.map(rig.chest.pivot,at);
    rig.chest.place(at,kind ? .74 : .08+push*.52,kind ? .14*side : .12+push*.15,kind ? -.27*side : .055-push*.14);
    if(rig.camera)rig.camera.m.set(rig.chest.m);
    rig.chest.map(rig.head.pivot,at);
    rig.head.place(at,kind ? .99 : .11,kind ? .24*side : .38,kind ? -.32*side : .17);
    for(const limb of rig.sides){
      if(!kind){
        const side=limb.side,bend=side<0?.23:.10,knee=joints?joints[side<0?2:3]:brace;
          const tuck=reach*(side<0?1.04:.65);
          rig.pelvis.map(limb.thigh.pivot,limb.hip);limb.thigh.place(limb.hip,-bend-.63*knee-tuck,0,side*(.11+.18*knee));
          limb.thigh.map(limb.shin.pivot,limb.knee);limb.shin.place(limb.knee,bend+.79*knee+tuck*.79,0,side*.12);
        limb.shin.map(limb.shoe.pivot,limb.ankle);limb.shoe.place(limb.ankle,bend+.24*knee,.08*side);
      }
      const shoulder=joints?joints[limb.side<0?0:1]:brace;
      const arm=kind ? -.56 : -.16-.62*shoulder-push*(limb.side<0?.87:.35),spread=limb.side*(kind ? .04 : .31+.78*shoulder+push*.22);
      rig.chest.map(limb.arm.pivot,limb.shoulder);
      limb.arm.place(limb.shoulder,arm,0,spread);
      limb.arm.map(limb.forearm.pivot,limb.elbow);
      limb.forearm.place(limb.elbow,arm-(limb.side<0 ? .38 : .15)-shoulder*.34,0,spread);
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
  window.BayStreetAction={paper,Action,weapons,levels,level,stepPerson,startFall,stepFall,standTime,rising,tilt,bodyMesh,poseBody,install,world,gun,map};
})();
