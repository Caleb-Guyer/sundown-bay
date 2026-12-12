/* A county relief crew can attend a wreck without borrowing either job vehicle.
   One local scene, no permanent fleet additions and no saved or claimed cars. */
(() => {
  "use strict";
  const units=[
    {kind:"ambulance",paint:"#dfe6dd",delay:0,hold:16,colors:["#af7859","#3c8384","#304952"],cap:"#226463"},
    {kind:"cruiser",paint:"#293e52",delay:1.5,hold:22,colors:["#845b47","#52696b","#39474f"],cap:"#344659"},
    {kind:"pumper",paint:"#b94435",delay:2.8,hold:18,colors:["#c08d66","#766042","#424e52"],cap:"#e2ae4a"}
  ];
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const smooth=n=>{n=clamp(n,0,1);return n*n*(3-2*n);};
  const wrap=n=>Math.atan2(Math.sin(n),Math.cos(n));
  const outside=(a,b,r)=>Math.abs(a.x-b.x)>r||Math.abs(a.z-b.z)>r;

  // Follow the survey line through bends. Save the location on it once, only at dispatch.
  function street(p,axes){
    const ridge=BayCut.area(p),n=ridge?BayCut.nearest(p.x,p.z):BayCityEdge.closest(p);
    if(!n||n.d>15)return null;
    const segment=n.segment||n.s,vertical=Math.abs(segment.dz)>Math.abs(segment.dx);
    let points,from,width,grid=false;
    if(ridge||segment.canal||segment.name){
      points=ridge?n.route.points:segment.canal?BayCityEdge.points:[segment.a,segment.b];
      from=points.indexOf(segment.a);width=ridge?n.route.halfWidth:5.6;
    }else{
      grid=true;width=7;from=0;
      points=vertical?[{x:n.x,z:-161},{x:n.x,z:178}]:[{x:-179,z:n.z},{x:148,z:n.z}];
    }
    const markers=[0];
    for(let i=1;i<points.length;i++)markers.push(markers[i-1]+gap(points[i-1],points[i]));
    const origin=markers[from]+gap(points[from],n);
    function point(at){
      const m=clamp(origin+at,0,markers.at(-1));
      let j=1;while(j<points.length-1&&markers[j]<m)j++;
      const a=points[j-1],b=points[j],f=(m-markers[j-1])/(markers[j]-markers[j-1]);
      return {x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f};
    }
    function pose(dir,at,offset){
      const u=at*dir,a=point(u-2.7),b=point(u+2.7),mid=point(u);
      const yaw=Math.atan2((b.x-a.x)*dir,(b.z-a.z)*dir);
      return {x:mid.x+offset*Math.cos(yaw),z:mid.z-offset*Math.sin(yaw),yaw};
    }
    return {pose,left:Math.max(0,origin-4),right:Math.max(0,markers.at(-1)-origin-4),
      curb:width-1.33,lane:Math.min(1.8,width*.34),
      junction:q=>grid&&axes.some(a=>Math.abs(a-(vertical?q.z:q.x))<10.8)};
  }

  const born=(line,i,dir,goal)=>{
    const u=units[i],kind=u.kind;
    return {id:-300-i,index:i,kind,color:u.paint,footprint:bayCarLayout(kind),serviceCar:true,
      ...line.pose(dir,goal,line.curb),dir,goal,offset:line.lane,
      from:Math.max(goal-85,-(dir>0?line.left:line.right)),
      to:Math.min(90,dir>0?line.right:line.left),clock:-2,
      speed:0,vx:0,vz:0,blocked:0,wait:0,pitch:0,lean:0,scan:0,near:[]};
  };
  const finished=100;
  class Response {
    constructor(env){this.env=env;this.fleet=[];this.crew=[];this.level=0;this.cool=0;this.call=null;}
    hit(v,impact,other){
      if(this.call||this.cool>0||!Number.isFinite(impact)||impact<17||v.jumpFlight||v.wrecked)return false;
      const x=Math.round(v.x*10)/10,z=Math.round(v.z*10)/10;
      const line=street({x,z},this.env.axes);if(!line)return false;
      const call={x,z,id:Math.floor(Math.random()*1e9)+1,age:0,line,units:[]};
      const count=impact>=23||other?.wrecked?.fire?3:2;
      for(let i=0;i<count;i++){
        const side=(i===1?-1:1)*(line.left>42?1:-1);
        let chosen;
        for(const dir of [side,-side]){
          const reach=dir>0?line.left:line.right;
          for(let back=6;back<=Math.min(45,reach-17);back+=3){
            const w=born(line,i,dir,-back);
            if(line.junction(w)||call.units.some(q=>gap(q,w)<8.9))continue;
            if(!this.env.fitsCar(w,w.x,w.z,w.yaw)||this.env.cars.some(q=>!outside(q,w,8)&&gap(q,w)<6.2))continue;
            chosen=w;break;
          }
          if(chosen)break;
        }
        if(!chosen)break;
        chosen.at=chosen.from;call.units.push(chosen);
      }
      if(!call.units.length)return false;
      this.call=call;this.env.send(this.packet());return true;
    }
    // A single report plus periodic room snapshots. Peers rebuild the route from
    // the same map. Never import a model name, arbitrary mesh or world transform.
    packet(){
      const c=this.call;if(!c)return null;
      const data=[c.id,c.x,c.z,c.units.length,c.age];
      for(const v of c.units)data.push(v.dir,v.goal,v.at,v.offset,v.clock);
      return data;
    }
    receive(data,host=false){
      if(!Array.isArray(data)||data.length>20||!data.every(Number.isFinite))return false;
      const [id,x,z,count,age]=data;
      if(!Number.isInteger(id)||id<1||id>1e9||Math.abs(x)>350||z< -260||z>1265||
          ![1,2,3].includes(count)||data.length!==5+5*count||age<0||age>=75||id===this.lastId)return false;
      if(!host&&age!==0)return false;
      const old=this.call?.id===id?this.call:null;
      if(!old&&this.call&&!host)return false;
      if(old&&(old.x!==x||old.z!==z||old.units.length!==count||age<=(old.syncedAt??0)))return false;
      const line=old?.line||street({x,z},this.env.axes);if(!line)return false;
      const incoming=[];
      for(let i=0;i<count;i++){
        const [dir,goal,at,offset,clock]=data.slice(5+5*i);
        if(Math.abs(dir)!==1||goal< -60||goal> -3||offset< -line.curb||offset>line.curb||
          !(clock===-2||clock===-1||clock===finished||clock>=0&&clock<=75))return false;
        const v=old?.units[i]||born(line,i,dir,goal);
        if(v.dir!==dir||goal<v.from||at<v.from-.01||at>v.to+.01)return false;
        incoming.push({v,goal,at,offset,clock});
      }
      const c=this.call=old||{id,x,z,line,units:incoming.map(q=>q.v)};
      c.syncedAt=c.age=age;this.fleet.length=this.crew.length=0;
      for(const {v,goal,at,offset,clock} of incoming){
        const starting=v.clock===-2;
        Object.assign(v,{goal,at,offset,clock});
        if(clock===-2||clock===finished)continue;
        if(starting||clock>=0&&clock<units[v.index].hold)v.speed=clock<0?13:0;
        Object.assign(v,line.pose(v.dir,at,offset));this.fleet.push(v);
      }
      return true;
    }
    yielding(v,ux,uz,remaining,offset,time){
      for(const q of this.fleet){
        if(outside(v,q,49)||!q.responseLights||q.speed<1.1)continue;
        const lane=BayRescue.yieldTo(q,"reliefYield",v,ux,uz,remaining,offset,time);
        if(lane)return lane;
      }
      return null;
    }
    // Only moving units inspect traffic. Reuse the local list between scans.
    scan(v,dt,player){
      if((v.scan-=dt)>0)return;
      v.scan=.12;v.near.length=0;
      for(const cars of [this.env.cars,this.env.patrol,this.fleet])for(const q of cars)
        if(q!==v&&!outside(q,v,21))v.near.push(q);
      if(!this.env.cars.includes(player)&&!outside(v,player,16))v.near.push(player);
    }
    clear(v,p){
      if(!this.env.fitsCar(v,p.x,p.z,p.yaw))return false;
      p.footprint=v.footprint;
      for(const q of v.near){
        if(outside(p,q,10))continue;
        if(q.footprint||q.kind&&BayDriving.cars[q.kind]){
          if(BayDriving.contact(p,q))return false;
        }else if(BayDriving.clearance(p,q)<.53)return false;
      }
      return true;
    }
    start(v,line){
      for(let a=v.from;a<v.goal-11;a+=4){
        const q=line.pose(v.dir,a,line.lane);Object.assign(v,q);
        if(!this.env.fitsCar(v,q.x,q.z,q.yaw))continue;
        if(this.env.cars.some(p=>!outside(q,p,8)&&gap(q,p)<7)||this.fleet.some(p=>gap(q,p)<11))continue;
        v.at=a;v.clock=-1;v.speed=13;v.fade=0;this.fleet.push(v);return;
      }
    }
    move(v,dt,player){
      const l=this.call.line,inbound=v.clock<0,reverse=!inbound&&v.to<24;
      const sign=reverse?-1:1,limit=inbound?v.goal:reverse?v.from:v.to,left=Math.abs(limit-v.at);
      if(left<.015){
        v.speed=v.vx=v.vz=0;v.blocked=0;v.clock=inbound?0:finished;return;
      }
      this.scan(v,dt,player);
      if(v.adjusting>0){
        v.adjusting-=dt;
        const offset=v.offset+clamp(v.gap-v.offset,-dt*1.8,dt*1.8);
        const at=clamp(v.at-dt*1.25*sign,v.from,v.to);
        const q=l.pose(v.dir,at,offset);
        q.yaw=v.yaw+wrap(q.yaw-v.yaw)*Math.min(1,dt*2);
        if(this.clear(v,q))Object.assign(v,q,{offset,at,reversing:at<v.at});
        return;
      }
      const bend=Math.abs(wrap(l.pose(v.dir,v.at+sign*8,0).yaw-v.yaw));
      const top=reverse?6:bend>.36?8.4:inbound?16.8:12.6;
      const desired=inbound?Math.min(top,Math.sqrt(13*left)):top;
      v.brakes=desired<Math.abs(v.speed)-.1||v.wait>0?1:0;
      const speed=v.wait>0?0:Math.min(desired,Math.abs(v.speed)+dt*5.2);
      v.wait=Math.max(0,v.wait-dt);v.reversing=reverse;
      const at=v.at+sign*Math.min(left,speed*dt),amount=smooth(1-Math.abs(at-v.goal)/14);
      let aim=l.lane+(l.curb-l.lane)*amount;
      // Let a stopped car keep its space at the curb. Ease around it when clear.
      const probe=v.at+sign*Math.min(left,Math.max(4.3,speed*.54));
      const clearLane=side=>this.clear(v,l.pose(v.dir,probe,side))&&this.clear(v,l.pose(v.dir,at,side))&&
        this.clear(v,l.pose(v.dir,(at+probe)*.5,side));
      if(!clearLane(aim)){
        for(const side of [v.offset,l.lane,0,-l.lane,l.curb,-l.curb])if(clearLane(side)){aim=side;break;}
      }
      const adjust=(target)=>{
        const shift=clamp(target-v.offset,-dt*3.25,dt*3.25);
        const q=l.pose(v.dir,at,v.offset+shift);
        const steer=sign*Math.atan2(shift,Math.max(.02,Math.abs(at-v.at)));
        q.yaw=v.yaw+wrap(q.yaw+clamp(steer,-.24,.24)-v.yaw)*Math.min(1,dt*9);
        q.offset=v.offset+shift;
        return this.clear(v,q)?q:null;
      };
      // Check the *steered* footprint too. A fire engine swings its back end
      // toward parked cars even as the front wheels turn to the clear lane.
      let next=adjust(aim)||adjust(v.offset)||adjust(0)||adjust(-l.lane)||adjust(l.curb);
      if(!next){
        const straight=l.pose(v.dir,at,v.offset);straight.yaw=v.yaw;
        if(this.clear(v,straight)){straight.offset=v.offset;next=straight;}
      }
      if(!next){
        v.blocked+=dt;v.speed=v.vx=v.vz=0;v.brakes=1;
        // A stopped vehicle can occupy both the shoulder and part of a narrow
        // lane. After yielding, ease sideways only toward a verified free gap.
        if(v.blocked>.5&&clearLane(aim)){v.gap=aim;v.adjusting=1.5;v.blocked=0;}
        if(inbound&&v.blocked>1.8&&left<10&&v.offset>l.lane&&!l.junction(v)){
          v.goal=v.at;v.clock=0;v.blocked=0;
        }
        return;
      }
      v.blocked=0;v.vx=(next.x-v.x)/dt;v.vz=(next.z-v.z)/dt;
      Object.assign(v,next,{at,speed:speed*sign});
      v.fade=inbound?Math.min(1,(v.fade??1)+dt*1.4):smooth(left/11);
    }
    work(v,i){
      const u=units[i],time=Math.min(v.clock,u.hold-v.clock);
      v.passengerDoor=v.worker?.down?0:Math.sin(Math.PI*clamp(time,0,1))*1.08;
      v.workerOut=time>.5;v.pumpWorking=i===2&&time>3.25;
      if(!v.workerOut)return;
      const a=v.worker??={colors:u.colors,cap:u.cap,role:"local",style:i,streetPost:true};
      if(a.down)return;
      const progress=clamp((time-.94)/2.15,0,1),direction=v.clock>u.hold/2?-1:1;
      const walk=progress<1,along=v.footprint.seatZ+(v.footprint.halfLength+.85-v.footprint.seatZ)*progress;
      Object.assign(a,BayDriving.world(v,v.footprint.track+.54,along));
      a.y=this.env.footLevel(a.x,a.z);a.yaw=walk?v.yaw+(direction===1?0:Math.PI):Math.atan2(this.call.x-a.x,this.call.z-a.z);
      a.phase=walk?1+Math.floor(progress*10)%6:0;
      a.gesture=walk?0:i===1?4:i===0?2:1;
      a.skin=u.colors[0];a.shirt=u.colors[1];
      this.crew.push(a);
      if(!walk){
        const kit=BayDriving.world(v,.68,v.footprint.halfLength+.84);
        v.kit={...kit,y:this.env.footLevel(kit.x,kit.z)};
      }else v.kit=null;
    }
    step(dt,player){
      if(!this.call){if(this.cool>0)this.cool-=dt;return;}
      if(!(dt>0))return;
      const c=this.call;c.age+=dt;this.level=0;this.crew.length=0;
      if(c.age>=75||c.units.every(v=>v.clock===finished)){
        this.lastId=c.id;this.call=null;this.cool=6;this.fleet.length=0;return;
      }
      const far=outside(player,c,187);
      for(let i=0;i<c.units.length;i++){
        const v=c.units[i],u=units[i];
        if(v.clock===finished)continue;
        if(v.clock===-2){
          if(c.age<u.delay||c.age<(v.next||0))continue;
          this.start(v,c.line);v.next=c.age+.45;
          if(v.clock===-2)continue;
        }
        v.responseLights=v.clock<u.hold;v.role=i===1&&v.responseLights?"traffic":null;
        if(v.clock<0||v.clock>=u.hold){
          // Keep distant rooms advancing at low cost so returning friends see the same call.
          if(far){
            v.deferred=(v.deferred||0)+dt;if(v.deferred<.14)continue;
          }
          this.move(v,v.deferred||dt,player);v.deferred=0;
          if(v.clock===finished){this.fleet.splice(this.fleet.indexOf(v),1);continue;}
          if(!far&&v.clock<0)this.level=Math.max(this.level,clamp(1-gap(player,v)/96,0,1)*.8);
        }else{
          v.clock+=dt;v.brakes=1;v.fade=1;
          if(!far)this.work(v,i);
        }
        if(far||v.clock<0||v.clock>=u.hold){v.workerOut=v.pumpWorking=false;v.passengerDoor=0;v.kit=null;}
      }
    }
    map(cars,peds){
      for(const v of this.fleet)cars.push(v);
      for(const a of this.crew)if(!a.down)peds.push(a);
    }
    world(list,model,see,t){
      for(const v of this.fleet){
        if(!see(v,135))continue;
        const i=v.index,ground=this.env.roadLevel(v.x,v.z)+.01,b=this.env.roadBody(v);
        v.model??=this.env.carSkin(v.kind,v.color);
        const open=v.passengerDoor>.01&&see(v,38);
        if(open)this.env.addRig(list,b,ground);
        else list.push([v.model,b.x,ground,b.z,b.yaw,b.pitch,b.lean,0,v,0,v.fade??1]);
        if(see(v,60)){
          if(v.damage)BayBodyworkArt.world(list,model,b,ground,t);
          const seat=v.footprint;
          for(const side of [-1,1]){
            if(side===1&&(v.workerOut||v.worker?.down))continue;
            const key="relief/crew-seat/"+i;
            model(key,g=>driver(g,units[i]));
            const q=BayAmbulanceArt.point(b,side*seat.seatX,seat.seatY,seat.seatZ,ground);
            list.push([key,q.x,q.y,q.z,b.yaw,b.pitch,b.lean]);
          }
          if(v.kit&&v.workerOut&&!v.worker.down){
            const key="relief/kit/"+i;model(key,g=>equipment(g,i));
            list.push([key,v.kit.x,v.kit.y,v.kit.z,v.yaw,b.pitch,b.lean]);
          }
        }
        if(v.responseLights&&see(v,108)){
          if(i===0)BayAmbulanceArt.world(list,b,ground,t,open);
          if(i===1)list.push([BayRoadLights.signalSide(v,t)<0?"flash-red":"flash-blue",v.x,ground+.02,v.z,v.yaw,b.pitch,b.lean]);
          if(i===2)BayEngineSevenArt.beacons(list,model,b,ground,t);
        }
      }
      for(const a of this.crew)if(!a.down&&see(a,55)){
        const key="relief/crew/"+a.style+"/"+a.phase;
        model(key,g=>uniform(g,a,units[a.style]));
        list.push([key,a.x,a.y,a.z,a.yaw]);
      }
    }
  }
  function driver(g,u){
    const [skin,shirt,trousers]=u.colors;
    g.box(0,.10,-.025,.32,.16,.23,trousers);
    g.box(0,.34,-.014,.36,.36,.22,shirt);
    g.box(0,.65,.014,.19,.22,.18,skin);
    g.box(0,.758,.018,.20,.074,.24,u.cap);
    for(const side of [-1,1])g.box(side*.183,.32,.124,.081,.087,.28,shirt);
  }
  function uniform(g,a,u){
    buildBayPerson(g,...u.colors,a.phase?(a.phase-1)*Math.PI/3:0,"local",a.gesture);
    const tape=a.style===1?"#d9bd76":"#e5ebbd";
    for(const k of [-1,1]){
      g.box(k*.097,1.25,.123,.036,.35,.017,tape);
      g.box(k*.097,1.25,-.121,.036,.35,.016,tape);
    }
    g.box(0,1.14,0,.363,.031,.263,tape);
    g.box(-.156,1.365,.124,.055,.105,.046,"#263945");
    g.cyl(0,1.739,-.006,.12,.097,.085,8,u.cap);
    g.box(0,1.74,.102,.19,.015,.121,u.cap);
  }
  function equipment(g,i){
    if(i===1){
      g.box(0,.02,0,.36,.04,.36,"#3c3d3d");
      g.cyl(0,.26,0,.136,.042,.45,7,"#fb7932");
      g.cyl(0,.32,0,.091,.074,.08,7,"#fff2da");
    }else if(i===0){
      g.box(0,.115,0,.44,.23,.26,"#9b413c");
      g.box(0,.256,0,.18,.046,.061,"#383c3e");
      g.box(0,.24,0,.447,.028,.27,"#bd5840");
      for(const k of [-1,1]){
        g.box(0,.125,.131*k,.145,.043,.009,"#f6f0df");
        g.box(0,.125,.131*k,.043,.14,.009,"#f6f0df");
      }
    }else{
      g.cyl(0,.229,0,.093,.093,.454,8,"#b7342d");
      g.cyl(0,.464,0,.09,.034,.063,8,"#bf382b");
      g.box(.05,.51,0,.15,.041,.048,"#3f4340");
      g.cyl(0,.257,0,.095,.095,.112,8,"#f1dca6");
    }
  }
  window.BayCrashResponse=Response;
})();
