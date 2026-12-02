/* Sol rolls his second chair onto the pavement under the striped pole. */
(() => {
  "use strict";
  const chair={x:86.84,z:-94.20,yaw:Math.PI/2};
  const sol={id:"sol-barber",name:"Sol",x:86.78,z:-94.88,yaw:.09,style:3,role:"local",
    skin:"#986b51",shirt:"#d0d6ca",pants:"#465254",hair:"#464342"};
  sol.colors=[sol.skin,sol.shirt,sol.pants];
  const legacyKey="sundownBay.barber.v1";
  function read(record){
    let styles=record?.styles;
    if(!styles)try{styles=JSON.parse(localStorage.getItem(legacyKey));}catch{}
    const cut=lead=>[1,2].includes(styles?.[lead])?styles[lead]:0;
    return {rev:Number.isSafeInteger(record?.rev)&&record.rev>=0?record.rev:0,styles:{guest:cut("guest"),frankie:cut("frankie")}};
  }
  const clamp=n=>Math.max(0,Math.min(1,n)),ease=n=>{const f=clamp(n);return f*f*(3-2*f);};
  const service={
    current:null,
    near(p){return Math.hypot(p.x-chair.x,p.z-chair.z)<2.45;},
    available(p){return this.near(p)&&!sol.down&&Math.hypot(sol.x-chair.x,sol.z-chair.z)<1.4;},
    begin(p,cut,lead){
      if(this.current||!this.available(p))return false;
      this.current={cut,lead,age:0,from:{x:p.x,z:p.z,yaw:p.yaw},settling:false};
      return true;
    },
    step(dt,p,m,ground){
      const visit=this.current;
      visit.age+=dt;
      const time=visit.age,arrival=ease(time/.7),departure=ease((time-2.9)/.7),amount=arrival*(1-departure);
      p.x=visit.from.x+(chair.x-visit.from.x)*amount;
      p.z=visit.from.z+(chair.z-visit.from.z)*amount;
      p.y=ground(p.x,p.z);
      const delta=chair.yaw-visit.from.yaw;
      p.yaw=visit.from.yaw+Math.atan2(Math.sin(delta),Math.cos(delta))*amount;
      const seated=ease((time-.24)/.55)*(1-departure);
      m.ride={sols:true,seat:seated,inner:seated,outer:seated,side:1,seatY:.58,floor:.08,passenger:true,steer:0,
        duck:0,latchDip:0,pull:0,reach:0,handle:[0,0,0]};
      m.vx=m.vz=0;m.step(dt,0,0);
      return time>=3.6;
    },
    end(m){this.current=null;if(m.ride?.sols)m.ride=null;}
  };
  function world(list,model,view,see,ground){
    if(!see(chair,60))return;
    model("sols/chair",g=>{
      const red="#824b45",trim="#bdc6bb",base="#586362";
      g.cyl(0,.07,0,.34,.32,.12,10,base);g.cyl(0,.28,0,.10,.08,.35,8,trim);
      g.box(0,.52,0,.58,.14,.55,red);g.box(0,.76,-.24,.55,.46,.12,red);
      for(const side of [-1,1]){g.box(side*.29,.63,0,.045,.22,.06,trim);g.box(side*.29,.73,.04,.08,.055,.36,base);}
      g.box(0,.20,.41,.36,.055,.18,base);g.box(0,.25,.29,.055,.14,.26,trim);
    });
    list.push(["sols/chair",chair.x,ground(chair.x,chair.z),chair.z,chair.yaw]);
    if(sol.down||!see(sol,55))return;
    const y=ground(sol.x,sol.z),visit=service.current;
    if(!visit){
      model("sols/barber",g=>buildBayPerson(g,...sol.colors,0,sol.role,0));
      list.push(["sols/barber",sol.x,y,sol.z,sol.yaw]);return;
    }
    if(!sol.mesh){sol.motion=new BayPlayerMotion();sol.mesh=new BayPlayerMesh(sol.colors,sol.role);view.add("sols/working",sol.mesh,true);}
    const t=visit.age,reach=ease((t-.45)/.42)*(1-ease((t-2.6)/.40)),snip=.5+.5*Math.sin(t*22);
    // Local coordinates face the chair. Both tools stay in the barber's hands.
    const right={x:.11+snip*.045,y:1.42+.09*Math.sin(t*4),z:.57,weight:reach};
    sol.motion.console={amount:reach*.21,left:{x:-.15,y:1.36,z:.53,weight:reach},right};
    sol.motion.step(Math.max(0,Math.min(.1,t-(sol.poseAt||0))),0,0);sol.poseAt=t;
    if(sol.mesh.update(sol.motion,true))view.updateAnimated("sols/working");
    list.push(["sols/working",sol.x,y,sol.z,sol.yaw]);
    if(reach>.75){
      const point=BayDriving.world(sol,right.x,right.z);
      model("sols/shears",g=>{
        g.box(-.027,0,.008,.025,.017,.10,"#b6c8c6");g.box(.023,.006,.025,.025,.017,.12,"#d5dad2");
        g.cyl(0,0,-.055,.03,.031,.021,6,"#393d3b");
      });
      list.push(["sols/shears",point.x,y+right.y,point.z,sol.yaw+snip*.3]);
    }
  }
  function mapChair(c,x,y,s){
    c.save();c.translate(x,y);c.rotate(chair.yaw);
    c.fillStyle="#5c6867";c.fillRect(-s*.18,-s*.51,s*.36,s*.15);
    c.fillStyle="#814a46";c.fillRect(-s*.29,-s*.27,s*.58,s*.55);
    c.fillStyle="#b8c1b9";for(const side of [-1,1])c.fillRect(side*s*.29-.04*s,-s*.19,.08*s,.4*s);
    c.fillStyle="#603c38";c.fillRect(-s*.27,s*.18,s*.54,s*.12);c.restore();
  }
  window.BaySolsChair={chair,sol,service,world,mapChair,read,legacyKey};
})();
