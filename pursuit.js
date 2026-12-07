/* Bay Patrol shares sightings by radio and drives the same street grid as traffic. */
(() => {
  "use strict";
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const distance=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const point=(x,z)=>({x,z});

  class FootUnit {
    constructor(v,side){
      this.v=v;this.side=side;this.seat=1;this.phase="exit";this.route=[];this.planIn=0;this.goal=null;
      this.actor=BayPursuit.crew(v);Object.assign(this.actor,{x:v.x,y:0,z:v.z,yaw:v.yaw});
      BayDriving.settle(v);v.brakes=1;v.block=null;v.footUnit=this;
    }
    step(dt,target,follow,e){
      const a=this.actor,v=this.v;
      if(this.phase==="exit"||this.phase==="enter"){
        const boarding=this.phase==="enter";
        this.seat=clamp(this.seat+(boarding?1:-1)*dt/1.32,0,1);
        BayCarAccess.pose(v,this.side,this.seat,a,a.motion,e.ground,dt);
        if(boarding&&this.seat===1){
          delete v.footUnit;v.doorAngle=0;v.planIn=0;v.path=[];v.backing=0;v.brakes=0;return true;
        }
        if(this.seat===0){a.motion.ride=null;this.phase="follow";}
        return false;
      }
      const next=follow?"follow":"return";
      if(next!==this.phase){this.phase=next;this.goal=null;this.route=[];this.planIn=0;}
      if(follow&&a.responseAim){a.motion.step(dt,0,0);return false;}
      if(!follow){
        const door=BayCarAccess.outside(bayCarLayout(v.kind),this.side);
        target=BayDriving.world(v,door.x,door.z);
      }
      const gap=distance(a,target);
      if(gap<(follow?1.12:.13)){
        this.route=[];this.goal=null;this.planIn=0;
        if(follow){a.yaw+=wrap(Math.atan2(target.x-a.x,target.z-a.z)-a.yaw)*-Math.expm1(-11*dt);a.motion.step(dt,0,0);}
        else this.phase="enter";
        return false;
      }
      this.planIn-=dt;
      if(this.planIn<=0&&(!this.goal||distance(target,this.goal)>.8||!this.route.length)){
        this.planIn=.62;this.goal=point(target.x,target.z);this.route=e.path(a,target,v)||[];
      }
      if(!this.route.length){a.motion.step(dt,0,0);return false;}
      // Moving traffic may have crossed a route since it was planned.
      const q=this.route[0],len=distance(a,q)||1,speed=follow?4.65:3.4,f=Math.min(1,speed*dt/len);
      if(!e.clear(a.x+(q.x-a.x)*f,a.z+(q.z-a.z)*f)){this.route=[];a.motion.step(dt,0,0);return false;}
      BayCarAccess.walkPath(a,a.motion,this.route,dt,e.ground,speed);return false;
    }
  }

  const carrierHinge={x:.82,z:1.1};
  function countyPaint(tank,v){return v?.color&&v.color!=="#293e52"?v.color:tank?"#747b60":"#4d6261";}
  function carrierDoor(g,side,ox,oz,hull){
    const box=(x,y,z,w,h,d,color)=>g.box(ox+side*x,y,oz+z,w,h,d,color);
    box(0,1.47,-.56,.085,.57,1.09,hull);
    box(0,1.84,-.99,.085,.22,.24,hull);box(0,1.84,-.12,.085,.22,.20,hull);
    box(0,1.96,-.55,.085,.09,1.09,hull);
    box(0,1.83,-.56,.027,.17,.66,"#2c4041");
    box(.058,1.51,-.89,.065,.055,.18,"#b5b4a3");
    box(.15,1.78,-.09,.27,.053,.055,"#404b48");
    box(.29,1.82,-.10,.13,.252,.105,hull);
    box(.29,1.82,-.159,.098,.204,.014,"#b5c9c6");
  }
  class BayPursuit {
    static armorModel(model,type,v,split=false){
      const tank=type==="tank",hull=countyPaint(tank,v),painted=hull!==countyPaint(tank);
      const key=(tank?"guard/saltpan-tank":"guard/armored-carrier")+(painted?"/"+hull:"")+(!tank&&v?.windshieldBroken?"/glass-out":"")+(!tank&&split?"/body":"");
      model(key,g=>{
        const trim=tank?"#98947a":"#748888";
        g.box(0,.77,0,1.82,.73,4.25,hull);g.box(0,1.15,-.12,1.62,.23,3.74,trim);
        if(tank){
          for(const side of [-1,1]){
            g.box(side*.88,.37,0,.38,.57,4.02,"#3b4240");
            for(let i=-3;i<=3;i++)g.box(side*1.08,.34,i*.52,.08,.27,.33,i%2?"#76765f":"#686a55");
          }
          g.cyl(0,1.43,.04,.73,.65,.45,8,hull);g.box(0,1.55,1.12,.19,.19,1.66,"#545e4c");
          g.cyl(.18,1.72,-.14,.25,.25,.08,8,"#52594d");
        }else{
          g.box(0,1.63,-.87,1.62,.74,1.71,hull);
          g.box(0,1.26,.66,1.62,.16,1.41,hull);g.box(0,1.98,.68,1.63,.085,1.42,hull);
          g.box(0,1.48,1.38,1.61,.35,.08,hull);
          if(!v?.windshieldBroken)g.box(0,1.80,1.40,1.32,.23,.043,"#465a59");
          for(const side of [-1,1]){
            for(const z of [-1.32,1.32])g.box(side*.91,.40,z,.29,.70,.66,"#333c3e");
            for(const z of [-1.05,-.47])g.box(side*.819,1.77,z,.024,.18,.36,"#253b40");
            g.box(side*.766,1.80,1.29,.078,.4,.19,hull);
            if(!split)carrierDoor(g,side,side*carrierHinge.x,carrierHinge.z,hull);
          }
          g.box(0,2.04,.71,.69,.095,.20,"#566771");g.box(-.19,2.10,.72,.25,.07,.16,"#83acbf");
        }
        for(const side of [-1,1]){g.box(side*.65,.87,2.14,.21,.12,.04,"#e7dba8");g.box(side*.72,.80,-2.14,.18,.11,.05,"#ac6357");}
      });return key;
    }
    static armorRig(list,model,v,ground,point){
      const open=v.countyArmor!=="tank"&&((v.doorAngle||0)>.002||(v.passengerDoor||0)>.002);
      list.push([this.armorModel(model,v.countyArmor,v,open),v.x,ground,v.z,v.yaw,v.pitch||0,v.lean||0]);
      if(!open)return;
      const hull=countyPaint(false,v);
      for(const side of [-1,1]){
        const key="guard/carrier-door/"+side+"/"+hull;
        model(key,g=>carrierDoor(g,side,0,0,hull));
        const hinge=point(v,side*carrierHinge.x,0,carrierHinge.z,ground);
        const angle=Math.max(side===v.doorSide?v.doorAngle||0:0,side===1?v.passengerDoor||0:0);
        list.push([key,hinge.x,hinge.y,hinge.z,...BayDoorGeometry.doorPose(v,-side*angle)]);
      }
    }
    static armorMap(ctx,v,x,y,scale){
      const tank=v.countyArmor==="tank";ctx.save();ctx.translate(x,y);ctx.rotate(v.yaw);ctx.scale(scale,scale);
      ctx.fillStyle=tank?"#41493c":"#26393c";ctx.fillRect(-1.08,-2.14,2.16,4.28);
      ctx.fillStyle=countyPaint(tank,v);ctx.fillRect(-.82,-1.87,1.64,3.74);
      ctx.fillStyle=tank?"#636b51":"#364c51";ctx.fillRect(-.62,-.84,1.24,tank?1.36:.38);
      if(tank)ctx.fillRect(-.10,-2.22,.20,1.80);
      else{
        if(v.windshieldBroken){ctx.fillStyle="#273334";ctx.fillRect(-.59,-1.42,1.18,.19);}
        for(const side of [-1,1]){
          const a=Math.max(side===v.doorSide?v.doorAngle||0:0,side===1?v.passengerDoor||0:0);
          ctx.save();ctx.translate(side*carrierHinge.x,-carrierHinge.z);ctx.rotate(-side*a);
          ctx.fillStyle=countyPaint(false,v);ctx.fillRect(-.055,0,.11,1.09);
          ctx.fillStyle="#a5b9b4";ctx.fillRect(Math.min(0,side*.34),.04,.34,.10);ctx.restore();
        }
      }
      ctx.restore();
    }
    static crew(v){
      return v.cabinOfficer??={x:v.x,y:0,z:v.z,yaw:v.yaw,motion:new BayPlayerMotion(),patrolFoot:true};
    }
    static ground(p){
      if(p.z>177&&BayCut.area(p))return BayCut.height(p.x,p.z);
      if(p.x>395&&BayNorthCounty.islandLand(p.x,p.z))return BayNorthCounty.islandFloor(p.x,p.z);
      return 0;
    }
    static sightFraction(a,b,cover){
      const clipped=BayCamera.safeFraction(a,b,cover);
      return a.z<414&&b.z<414?clipped:BayNorthCounty.sightFraction(a,b,clipped);
    }
    constructor(roads,solids){
      this.roads=roads;
      this.cover=solids.filter(o=>o.top>1.3&&o.w>1.4&&o.d>1.4);
      this.reset();
    }
    reset(){
      this.lastSeen=null;this.unseen=0;this.searching=false;this.sighted=false;
      this.foot=null;this.footDelay=0;
      this.scanIn=0;this.reinforceIn=0;this.closestUnit=Infinity;
    }
    report(p,vx,vz,afloat=false){
      this.lastSeen={x:p.x,z:p.z,yaw:p.yaw,vx,vz,afloat};
      this.unseen=0;this.searching=false;
    }
    searchTime(heat){return 5.6+heat*1.05;}
    canSee(v,p,heat){
      const dx=p.x-v.x,dz=p.z-v.z,d=Math.hypot(dx,dz);
      if(d>(this.searching?38+heat*3:76+heat*4))return false;
      if(d>15&&dx*Math.sin(v.yaw)+dz*Math.cos(v.yaw)<d*(this.searching?.63:-.18))return false;
      if(d>27&&!BayCut.area(v)&&!BayCut.area(p)){
        const a=this.road(v),b=this.road(p);
        if(a.vertical!==b.vertical&&distance(p,b)<10){
          const approach=a.vertical?Math.abs(v.z-b.z):Math.abs(v.x-b.x);
          const depth=b.vertical?Math.abs(p.z-a.z):Math.abs(p.x-a.x);
          if(approach>11&&depth>14)return false;
        }
      }
      return BayPursuit.sightFraction({x:v.x,y:1.46+Math.max(v.y||0,BayPursuit.ground(v)),z:v.z},
        {x:p.x,y:1.3+Math.max(p.y||0,BayPursuit.ground(p)),z:p.z},this.cover)>=1;
    }
    observe(units,p,vx,vz,heat,dt,radioSight=false,afloat=false,submerged=false){
      this.scanIn-=dt;
      if(this.scanIn<=0){
        this.scanIn+=.12;
        this.sighted=radioSight;
        for(const v of units){
          const eye=v.footUnit?.actor||v;
          if(eye.down||v.wrecked||v.driverEjected||v.downSeats?.[-1]){v.sees=false;continue;}
          const visible=!submerged&&this.canSee(eye,p,heat);
          v.spotTime=visible?(v.spotTime||0)+.12:0;
          v.sees=visible&&(!this.searching||v.spotTime>=.36||distance(eye,p)<12);
          if(v.sees)this.sighted=true;
        }
        if(this.sighted)this.report(p,vx,vz,afloat);
      }
      if(!this.sighted)this.unseen+=dt;
      this.searching=this.unseen>=1.05;
      this.reinforceIn=Math.max(0,this.reinforceIn-dt);
    }
    stepFoot(v,dt,p,onFoot,e){
      if(v===this.foot?.v){
        if(this.foot.actor.down)return true;
        const follow=onFoot&&distance(this.foot.actor,v)<40&&distance(v,this.lastSeen)<36;
        if(this.foot.step(dt,v.sees?p:this.lastSeen,follow,e)){this.foot=null;this.footDelay=1.8;}
        return true;
      }
      if(this.foot||this.footDelay>0||!onFoot||!v.sees||v.beatCar||v.role==="roadblock"||distance(v,p)>14)return false;
      if(v.speed>1){
        v.speed=Math.max(0,v.speed-15*dt);v.brakes=1;
        const x=v.x+Math.sin(v.yaw)*v.speed*dt,z=v.z+Math.cos(v.yaw)*v.speed*dt;
        if(e.coast(v,x,z,v.yaw)){v.x=x;v.z=z;}else v.speed=0;
        return true;
      }
      const plan=e.door(v);
      if(!plan){this.footDelay=.65;return false;}
      this.foot=new FootUnit(v,plan.side);
      e.call();return true;
    }
    nearest(value){
      return this.roads.reduce((best,n)=>Math.abs(n-value)<Math.abs(best-value)?n:best);
    }
    road(p){
      if(BayCut.area(p)){
        const n=BayCut.nearest(p.x,p.z);return {x:n.x,z:n.z,vertical:Math.abs(n.segment.dz)>Math.abs(n.segment.dx),county:true};
      }
      if(BayCityEdge.vicinity(p.x,p.z)){
        const n=BayCityEdge.closest(p);return {x:n.x,z:n.z,vertical:Math.abs(n.s.dz)>Math.abs(n.s.dx)};
      }
      const x=this.nearest(p.x),z=this.nearest(p.z);
      return Math.abs(p.x-x)<Math.abs(p.z-z)?{x,z:clamp(p.z,-178,178),vertical:true}:
        {x:clamp(p.x,-179,148),z,vertical:false};
    }
    ends(r){
      const n=r.vertical?r.z:r.x,axis=this.roads;
      const a=axis.filter(v=>v<=n).pop()??axis[0],b=axis.find(v=>v>=n)??axis[axis.length-1];
      return (a===b?[a]:[a,b]).map(v=>r.vertical?point(r.x,v):point(v,r.z));
    }
    route(unit,target,turnAroundCost=0){
      const leaving=BayCut.area(unit),arriving=BayCut.area(target);
      const outer=(!leaving&&BayCityEdge.vicinity(unit.x,unit.z))||(!arriving&&BayCityEdge.vicinity(target.x,target.z));
      if(outer){
        const gate=BayCityEdge.north[4];
        if(leaving)return BayCut.route(unit,gate).concat(BayCityEdge.route(gate,target));
        if(arriving)return BayCityEdge.route(unit,gate).concat(BayCut.route(gate,target));
        return BayCityEdge.route(unit,target);
      }
      if(!leaving&&!arriving)return this.cityRoute(unit,target,turnAroundCost);
      if(leaving&&arriving)return BayCut.route(unit,target);
      const gate=BayCut.gate;
      return leaving?BayCut.route(unit,gate).concat(this.cityRoute({...gate,yaw:Math.PI},target)):
        this.cityRoute(unit,gate,turnAroundCost).concat(BayCut.route(gate,target));
    }
    cityRoute(unit,target,turnAroundCost=0){
      const start=this.road(unit),end=this.road(target);
      let best=[],cost=Infinity;
      const consider=points=>{
        const path=[];let total=0,prior=unit,heading=unit.yaw;
        for(const p of points){
          const d=distance(prior,p);if(d<.13)continue;
          if(!path.length||turnAroundCost){
            const next=Math.atan2(p.x-prior.x,p.z-prior.z),alignment=Math.cos(next-heading);
            if(!path.length)total+=(1-alignment)*3;
            // A forward approach followed by doubling back is still a U-turn.
            if(alignment<-.65)total+=turnAroundCost;
            heading=next;
          }
          total+=d;path.push(p);prior=p;
        }
        if(total<cost){cost=total;best=path;}
      };
      const final=distance(target,end)<6?target:end;
      // Hold the current lane; revising a route should never snap a car to the centreline.
      if((start.x===end.x&&this.roads.includes(start.x))||(start.z===end.z&&this.roads.includes(start.z)))consider([final]);
      for(const a of this.ends(start))for(const b of this.ends(end)){
        consider([a,point(a.x,b.z),b,final]);
        if(a.x!==b.x&&a.z!==b.z)consider([a,point(b.x,a.z),b,final]);
      }
      return best;
    }
    direction(k){
      const pace=Math.hypot(k.vx,k.vz);
      const dx=pace>3?k.vx:Math.sin(k.yaw),dz=pace>3?k.vz:Math.cos(k.yaw);
      return Math.abs(dz)>=Math.abs(dx)?point(0,Math.sign(dz)||1):point(Math.sign(dx)||1,0);
    }
    crossing(k,unit){
      if(BayCut.area(k))return null;
      const pace=Math.hypot(k.vx,k.vz);
      if(pace<4.2)return null;
      const dir=this.direction(k),vertical=!!dir.z,along=vertical?k.z:k.x,sign=dir.z||dir.x;
      const line=this.nearest(vertical?k.x:k.z);
      if(Math.abs((vertical?k.x:k.z)-line)>10)return null;
      const ahead=this.roads.map(n=>({n,d:(n-along)*sign})).filter(a=>a.d>7&&a.d<137).sort((a,b)=>a.d-b.d);
      for(const a of ahead){
        const j={x:vertical?line:a.n,z:vertical?a.n:line,dir};
        const travel=unit?(Math.abs(unit.x-j.x)+Math.abs(unit.z-j.z))/Math.max(15,unit.speed*.45+12):2.35;
        if(travel<a.d/pace+.60)return j;
      }
      return null;
    }
    blockPlan(v,j,k){
      const vertical=!!j.dir.z;
      let side=Math.sign(vertical?v.x-j.x:v.z-j.z);
      if(!side)side=(vertical?j.x:j.z)>0?-1:1;
      const cross=vertical?point(side,0):point(0,side);
      // Cross the player's travel lane broadside, leaving the opposite lane open.
      const lane=clamp((k.x-j.x)*cross.x+(k.z-j.z)*cross.z,-4,4);
      const entry=point(j.x+cross.x*18,j.z+cross.z*18);
      const stop=point(j.x+cross.x*lane-j.dir.x*1.4,j.z+cross.z*lane-j.dir.z*1.4);
      return {j,entry,stop,entering:true,held:0,age:0};
    }
    spawn(k,slot,clear){
      const dir=this.direction(k),road=this.road(k),crossing=slot===1?this.crossing(k):null;
      const options=[];
      if(BayCut.area(k)){
        const county=BayCut.routes.flatMap(r=>r.points).map(p=>({...p,face:road,gap:distance(k,p)}));
        options.push(...county.filter(p=>p.gap>37&&p.gap<120).sort((a,b)=>Math.abs(a.gap-53-slot*13)-Math.abs(b.gap-53-slot*13)));
      }
      if(crossing){
        const side=(dir.z?crossing.x:crossing.z)>0?-1:1;
        for(const s of [side,-side])for(const d of [31,43,56]){
          options.push({x:crossing.x+dir.z*s*d,z:crossing.z+dir.x*s*d,face:crossing});
        }
      }
      const lane=point(dir.z*1.1,-dir.x*1.1);
      if(!slot)for(const d of [43,54,64]){
        options.push({x:road.x-dir.x*d+lane.x,z:road.z-dir.z*d+lane.z,face:road});
      }
      const nodes=[];
      for(const x of this.roads)for(const z of this.roads){
        const p=point(x,z),d=distance(k,p),behind=(x-k.x)*dir.x+(z-k.z)*dir.z;
        if(d>35&&d<162)nodes.push({...p,face:road,score:Math.abs(d-(slot?76:52))+(slot?0:Math.max(0,behind)*.55)});
      }
      options.push(...nodes.sort((a,b)=>a.score-b.score));
      for(const p of options){
        if(distance(p,k)<30||distance(this.road(p),p)>3.8)continue;
        const yaw=Math.atan2(p.face.x-p.x,p.face.z-p.z);
        if(clear(p.x,p.z,yaw))return {kind:"cruiser",x:p.x,z:p.z,yaw,speed:8,role:slot===1?"cutoff":"tail",
          path:[],planIn:0,block:null,searchStep:0,brakes:0,lean:0,sees:false};
      }
      return null;
    }
    searchGoal(v,k){
      if(v.searchGoal&&distance(v,v.searchGoal)>4)return v.searchGoal;
      if(BayCut.area(k)){
        const nearest=BayCut.nearest(k.x,k.z),points=nearest.route.points,index=points.indexOf(nearest.segment.a);
        const delta=[1,-1,2,-2][(v.searchStep+++(v.role==="cutoff"?1:0))%4];
        return v.searchGoal=points[clamp(index+delta,0,points.length-1)];
      }
      const dir=this.direction(k);
      if(!v.searchStep){
        v.searchStep=1;
        return v.searchGoal=this.road(point(k.x+dir.x*(v.role==="cutoff"?23:12),k.z+dir.z*(v.role==="cutoff"?23:12)));
      }
      // Sweep adjoining blocks from the last radio call, independently of the hidden player.
      const x=this.nearest(k.x),z=this.nearest(k.z);
      const choices=[point(x+72,z),point(x,z+72),point(x-72,z),point(x,z-72)]
        .filter(p=>this.roads.includes(p.x)&&this.roads.includes(p.z));
      return v.searchGoal=choices[((v.searchStep++-1)+(v.role==="cutoff"?2:0))%choices.length];
    }
    target(v,k,searching,dt){
      if(searching){v.block=null;return this.searchGoal(v,k);}
      v.searchStep=0;v.searchGoal=null;
      if(v.role==="cutoff"){
        if(v.block){
          const b=v.block,d=b.j.dir;
          b.age+=dt;
          const passed=(k.x-b.j.x)*d.x+(k.z-b.j.z)*d.z;
          if(distance(v,b.stop)<2.2)b.held+=dt;
          const along=k.vx*d.x+k.vz*d.z,side=Math.abs(k.vx*d.z-k.vz*d.x);
          if(passed>7||b.held>2.7||b.age>8||along< -3||side>Math.max(6,along*1.4)){
            v.lastBlock=b.j;v.block=null;
          }
        }
        if(!v.block){
          const j=this.crossing(k,v);
          if(j&&(!v.lastBlock||distance(j,v.lastBlock)>1)&&distance(v,j)<115)v.block=this.blockPlan(v,j,k);
        }
        if(v.block){
          const b=v.block;if(distance(v,b.entry)<4)b.entering=false;
          return b.entering?b.entry:b.stop;
        }
      }
      const t=.45;return this.road(point(k.x+k.vx*t,k.z+k.vz*t));
    }
    trafficBearing(v,aim,dt,clear){
      const dx=aim.x-v.x,dz=aim.z-v.z,gap=Math.hypot(dx,dz),bearing=Math.atan2(dx,dz);
      if(BayCut.area(v)||BayCut.area(aim))return bearing;
      if(gap<7||v.block&&!v.block.entering||Math.abs(wrap(bearing-v.yaw))>.66)return bearing;
      const vertical=Math.abs(dz)>Math.abs(dx),line=this.nearest(vertical?v.x:v.z);
      const sign=Math.sign(vertical?dz:dx),across=vertical?v.x:v.z,along=vertical?v.z:v.x;
      if(Math.abs(across-line)>5.7||Math.abs((vertical?aim.x:aim.z)-line)>5)return bearing;
      const look=Math.min(gap,5.7+v.speed*.26);
      const laneOpen=offset=>{
        for(const step of [3.1,look]){
          const at=along+step*sign;
          if(!(vertical?clear(v,line+offset,at,bearing):clear(v,at,line+offset,bearing)))return false;
        }
        return true;
      };
      v.laneTime=Math.max(0,(v.laneTime||0)-dt);
      v.trafficIn=(v.trafficIn||0)-dt;
      if(v.trafficIn<=0){
        v.trafficIn=.17;
        if(!laneOpen(0)||(!v.laneTime&&!laneOpen(across-line))){
          const preferred=v.laneTime?v.lane:(vertical?sign:-sign)*3.65;
          for(const lane of [preferred,-preferred])if(laneOpen(lane)){v.lane=lane;v.laneTime=1.05;break;}
        }
      }
      if(!v.laneTime)return bearing;
      const lateral=line+v.lane-across;
      return vertical?Math.atan2(lateral,look*sign):Math.atan2(look*sign,lateral);
    }
    move(v,heat,dt,clear,k=this.lastSeen,onContact=null){
      const goal=this.target(v,k,this.searching,dt),range=distance(v,goal);
      if(v.backing>0){
        const x=v.x-Math.sin(v.yaw)*3.7*dt,z=v.z-Math.cos(v.yaw)*3.7*dt;
        if(clear(v,x,z,v.yaw)){v.x=x;v.z=z;v.backing-=dt;}else v.backing=0;
        v.speed=0;v.brakes=1;return;
      }
      v.planIn=(v.planIn||0)-dt;
      if(!v.destination||v.wasSearching!==this.searching||
        (v.planIn<=0&&distance(v.destination,goal)>2.3)){
        v.path=this.route(v,goal);v.destination=point(goal.x,goal.z);v.planIn=.42;v.wasSearching=this.searching;
      }
      const path=v.path,corner=Math.min(5.5,2.5+v.speed*.13);
      while(path.length>1&&distance(v,path[0])<corner)path.shift();
      const aim=path[0]||goal,dx=aim.x-v.x,dz=aim.z-v.z,gap=Math.hypot(dx,dz);
      const error=gap>.16?wrap(this.trafficBearing(v,aim,dt,clear)-v.yaw):0;
      const cap=v.countyArmor==="tank"?15:v.countyArmor==="carrier"?22:this.searching?10.5:(v.block?25:21)+heat*1.7;
      const brakingRoom=range-.65+(v.block?.entering?15:0);
      const pace=Math.min(cap,cap/(1+Math.abs(error)*1.15),Math.sqrt(2*11*Math.max(0,brakingRoom)));
      const old=v.speed;v.speed+=clamp(pace-v.speed,-19*dt,(this.searching?5.5:9)*dt);
      const turn=clamp(error,-dt*(1.75+5/(2+v.speed)),dt*(1.75+5/(2+v.speed)));
      const yaw=v.yaw+turn;
      const step=Math.min(v.speed*dt,gap);
      const x=v.x+Math.sin(yaw)*step,z=v.z+Math.cos(yaw)*step;
      let blocked=false;
      if(clear(v,x,z,yaw)){v.x=x;v.z=z;v.yaw=yaw;}
      else{
        // A bumper can leave room to pull forward before there is room to turn.
        const sx=v.x+Math.sin(v.yaw)*step,sz=v.z+Math.cos(v.yaw)*step;
        if(step&&clear(v,sx,sz,v.yaw)){v.x=sx;v.z=sz;}
        else{
          if(step&&onContact)onContact(v,x,z,yaw);
          if(clear(v,v.x,v.z,yaw))v.yaw=yaw;v.speed=Math.max(0,v.speed-28*dt);blocked=true;
        }
      }
      v.stuck=blocked&&pace>2.5?(v.stuck||0)+dt:0;
      if(v.stuck>.55&&range>8){v.backing=.85;v.stuck=0;v.trafficIn=0;}
      v.lean=(v.lean||0)+(clamp(turn/dt*v.speed*.004,-.09,.09)-(v.lean||0))*-Math.expm1(-7*dt);
      v.brakes+=(Number(pace<old-.4||v.speed<.9)-v.brakes)*-Math.expm1(-12*dt);
    }
  }
  // A receiver samples the same sightings and calls that move the units. A busy
  // channel reads the newest report once it clears, never a queue of old locations.
  class DispatchReceiver {
    constructor(){this.car=null;this.until=0;this.pursuit=false;this.call=null;}
    tune(car){
      if(car===this.car)return;
      this.car=car;this.until=0;this.pursuit=false;this.block=null;this.air=null;
      this.call=null;this.stage="";this.last=null;this.searching=false;this.district="";
    }
    transmit(now,source,text,clips){this.until=now+4.3;return this.last={source,text,clips,until:now+4.8};}
    patrol(now,heat,chase,backup,place,description,repeat){
      if(!heat){
        if(!this.pursuit)return null;
        this.pursuit=false;this.block=this.air=null;this.call=null;
        return this.transmit(now,"Bay Dispatch","All units, close the "+(this.district||"street")+" call. Back on the board.",["clear",this.district]);
      }
      if(this.pursuit&&now<this.until&&!repeat)return null;
      const where=chase.lastSeen?place(chase.lastSeen):"",lost=!!chase.searching,block=backup.roadblock;
      const sighting=tag=>{
        const digits=description.match(/plate ending (\d{1,3})$/)?.[1];
        return digits?[tag,where,"plate",...digits]:[tag,where];
      };
      if(!this.pursuit){
        this.pursuit=true;this.district=where;this.searching=lost;this.identified=chase.sighted&&!lost;this.air=this.block=null;
        const line=lost?"Last report from "+where+". Waiting for another call.":chase.sighted?
          "Unit Two, I read "+description+" in "+where+".":"Road units, pick up the call"+(where?" in "+where:"")+".";
        return this.transmit(now,"Bay Dispatch",line,lost?["last",where]:chase.sighted?sighting("visual"):["wait",where]);
      }
      if(lost!==this.searching){
        this.searching=lost;if(!lost)this.identified=true;if(where)this.district=where;
        return this.transmit(now,"Unit Two",lost?"Lost it. My last sighting was "+this.district+".":"Got it again. "+description+". "+this.district+".",lost?["lost",this.district]:sighting("again"));
      }
      if(chase.sighted&&!lost&&!this.identified){
        this.identified=true;this.district=where;return this.transmit(now,"Unit Two","Have a visual. "+description+" in "+where+".",sighting("visual"));
      }
      if(backup.air&&backup.air!==this.air){this.air=backup.air;return this.transmit(now,"Air One","Air One overhead. Ground, I have your channel.",["air"]);}
      if(block&&block.clearedAt===undefined&&(block!==this.block||!!block.strip!==this.strip)){
        this.block=block;this.strip=!!block.strip;return this.transmit(now,"Road Unit",
          (block.strip?"Strip crew is in position":"Both cruisers are in position")+" in "+place(block)+".",[block.strip?"strip":"block",place(block)]);
      }
      if(chase.sighted&&where&&where!==this.district){this.district=where;return this.transmit(now,"Unit Two","Passing through "+where+". Still with "+description+".",["passing",where]);}
      return repeat?this.transmit(now,this.last.source,this.last.text,this.last.clips):null;
    }
    ambulance(now,service,repeat){
      if(!repeat&&now<this.until)return null;
      const call=service.call;if(!call)return null;
      const phase=service.phase,stage=phase==="ready"?"ready":phase==="outbound"?"out":phase==="rest"||phase==="handoff"?"home":service.cot.occupied?"loaded":"curb";
      if(!repeat&&this.call===call&&this.stage===stage)return null;
      this.call=call;this.stage=stage;
      const line=stage==="ready"?"Four, your next pickup is "+call.place+".":stage==="out"?"Four is rolling to "+call.place+".":
        stage==="home"?"Four at Palm County Clinic. Receiving has the call.":stage==="loaded"?"One aboard. Tell receiving we're coming in.":"Four on scene at "+call.place+". Crew is at the curb.";
      return this.transmit(now,stage==="ready"?"Cleo Moss · Dispatch":"Rescue 4",line,stage==="loaded"||stage==="home"?[stage]:[stage,call.place]);
    }
  }
  window.BayDispatchReceiver=DispatchReceiver;
  window.BayPursuit=BayPursuit;
})();
