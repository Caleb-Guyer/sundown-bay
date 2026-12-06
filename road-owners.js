(() => {
  "use strict";
  const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const names=["Alma Ruiz","Frank Bell","Nadia Pike","Eli Torres"];
  class Owners{
    constructor(cars){
      this.people=[];
      for(const v of cars){
        if(!v.path||v.serviceCar||v.meetCar||v.recoveryOwner)continue;
        if(v.path.length===4){v.cityLanes=true;BayMotorCourt.roundLoop(v);}
        const id=v.id%4,p=BayMotorCourt.actor("road"+id,v,"drive");
        Object.assign(p,{name:names[id],car:v,route:v.path,seat:1});v.owner=p;this.people.push(p);
      }
    }
    yieldSeat(v,entry,env){
      const p=v.owner;if(!p||p.phase!=="drive"||(!v.path&&!v.greenId&&!v.mileCar&&!p.patrolDriver&&!v.streetClaim))return true;
      const side=entry.loan?-entry.side:entry.side;
      const out=env.door(v,true,p,side)||env.door(v,true,p,-side);
      if(!out)return false;
      p.side=out.side;p.seat=1;p.route=v.path;p.oldCorner=v.corner;p.ride=v;p.displaced=true;
      p.stand=env.sidewalk(v,p.side);p.spot={x:v.x,z:v.z};
      BayMotorCourt.phase(p,"out");entry.owner=p;v.path=null;v.indicator=0;return true;
    }
    exit(p,dt,env){
      const v=p.car;
      if(!BayMotorCourt.open(p,v,false,p.forcedExit?dt*2.05:dt,env))return;
      p.ride=null;if(p.forcedExit)p.ejected=.82;BayMotorCourt.phase(p,"walk");BayMotorCourt.walkTo(p,p.stand,v,env);
    }
    step(dt,env){
      for(const p of this.people){
        const v=p.car;
        if(p.down||p.phase==="drive"||p.stranded)continue;
        p.age+=dt;
        if(p.phase==="out"){
          if(!env.held(v))this.exit(p,dt,env);
        }else if(p.phase==="walk"){
          if(p.ejected)p.ejected=Math.max(0,p.ejected-dt);
          if(!BayMotorCourt.move(p,dt,env,p.ejected?3.5:2.55))continue;
          p.ejected=0;
          BayMotorCourt.phase(p,p.loan?"watch":"phone");p.yaw=Math.atan2(v.x-p.x,v.z-p.z);
        }else if(p.phase==="phone"||p.phase==="upset"||p.phase==="watch"){
          p.motion.step(dt,0,0);
          if(p.phase==="phone"&&p.age>5.5)BayMotorCourt.phase(p,"upset");
          if(v.streetClaim||p.patrolDriver||p.age<2||env.held(v)||(!v.greenId&&gap(v,p)>32)||(!p.loanMile&&!env.reclaimable(v))||!env.canRejoin(p))continue;
          if(p.loan&&gap(v,p.loan.home)>8)continue;
          if(v.greenId){
            p.walkRetry=(p.walkRetry||0)-dt;if(p.walkRetry>0)continue;
            p.walkRetry=1;
          }
          const dest=BayDriving.world(v,p.side*(bayCarLayout(v.kind).track+.75),-.2);
          if(!BayMotorCourt.walkTo(p,dest,v,env))continue;
          BayMotorCourt.phase(p,"return");
        }else if(p.phase==="return"){
          if(env.held(v)){BayMotorCourt.phase(p,p.loan?"watch":"upset");continue;}
          if(!BayMotorCourt.move(p,dt,env,1.75))continue;
          const access=env.door(v,false,p);
          if(!access){BayMotorCourt.phase(p,p.loan?"watch":"upset");continue;}
          p.path=access.points;p.side=access.side;BayMotorCourt.phase(p,"approach");
        }else if(p.phase==="approach"){
          if(!BayMotorCourt.move(p,dt,env,1.6))continue;
          BayMotorCourt.phase(p,"in");
        }else if(p.phase==="in"){
          if(!BayMotorCourt.open(p,v,true,dt,env))continue;
          env.rejoin(p);p.ride=v;p.displaced=false;p.loan=null;BayMotorCourt.phase(p,"drive");
        }
      }
    }
    nearby(hero){return this.people.find(p=>!p.down&&!p.stranded&&["upset","phone","watch"].includes(p.phase)&&gap(hero,p)<2.8);}
  }
  window.BayRoadOwners=Owners;
})();
