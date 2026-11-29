/* Nell's returnable soda siphons. The truck, the tailgate and the Palm lunch counter
   are three different places to put the same rack. */
(() => {
  "use strict";
  const job={id:"blue-bottles",name:"Six Blue Bottles",by:"Nell Corso"};
  const curb={x:139.05,z:30.15,name:"Palm Diner · Ocean Drive curb"};
  const counter={x:118.7,z:23.64,name:"Palm Diner · lunch counter"};
  const shelf={x:118.7,z:22.39,y:1.18,yaw:Math.PI};
  const receiver={x:118.75,z:20.81};
  const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  function read(raw){
    const orders=Number.isSafeInteger(raw?.orders)&&raw.orders>0?raw.orders:0;
    return {orders,last:orders&&Number.isInteger(raw.last)?clamp(raw.last,0,6):0,
      best:orders&&Number.isSafeInteger(raw.best)&&raw.best>0?raw.best:0};
  }
  class Run{
    constructor(spare){
      this.spare=spare;this.truck=null;this.phase="load";this.seconds=0;this.previous=null;
      this.entry=BayCanalTraffic.entryLane(BayCanalTraffic.yards[1],1);
      this.exit=BayCanalTraffic.exitLane(BayCanalTraffic.yards[1]);
      this.exitDriver={...this.exit.at(-1),yaw:0};
      this.stress=0;this.cooldown=0;
      this.rack={bottles:6,sway:0,pitch:0,loadHere:true,berth:-1,dwell:0,loaded:false};
    }
    tail(){return {...BayDriving.world(this.truck,0,-2.85),name:"Stepside tailgate"};}
    parked(){return this.truck&&gap(this.truck,curb)<9&&Math.abs(this.truck.speed)<.8;}
    atTail(hero){return this.parked()&&gap(hero,this.tail())<=2.35;}
    target(driver){
      if(this.phase==="carry")return counter;
      if(this.truck?driver!==this.truck:!BayCanalTraffic.pickup(driver)){
        if(!driver&&this.phase==="drive"&&this.parked())return this.tail();
        const v=this.truck||this.spare;return {x:v.x,z:v.z,name:"Nell’s bottle truck"};
      }
      return this.phase==="load"?BayCanalTraffic.bays[1]:curb;
    }
    step(dt,driver,busy){
      const r=this.rack;
      if(this.phase==="load"){
        if(!driver||(this.truck?driver!==this.truck:!BayCanalTraffic.pickup(driver))||
          !BayCanalTraffic.linedUp(driver,1)||Math.abs(driver.speed)>=.65){
          r.berth=-1;r.dwell=0;r.loaded=false;return;
        }
        if(r.berth<0){
          if(busy(1,driver))return;
          this.truck=driver;driver.canalTicket=r;r.berth=1;r.dwell=BayCanalTraffic.cycleTime;BayDriving.settle(driver);
        }
        if(BayCanalTraffic.service(driver,dt,r))return;
        this.phase="drive";this.previous=0;return "loaded";
      }
      if(this.phase!=="drive"||dt<=0)return;
      this.seconds+=dt;
      const speed=this.truck.speed||0,corner=speed*(this.truck.yawRate||0);
      const delta=this.previous===null?0:speed-this.previous;
      this.previous=speed;
      const accel=delta/dt,blend=-Math.expm1(-8*dt);
      r.sway+=(clamp(-corner/12,-1,1)-r.sway)*blend;
      r.pitch+=(clamp(-accel/13,-1,1)-r.pitch)*blend;
      // Brief steering corrections settle. A sustained hard corner or a sudden impact breaks a siphon.
      const strain=Math.max(0,Math.abs(corner)-4.8,Math.abs(accel)-8);
      this.stress=clamp(this.stress+(strain?Math.min(strain,14): -3)*dt,0,2.35);
      this.cooldown=Math.max(0,this.cooldown-dt);
      if(r.bottles&&this.cooldown===0&&(this.stress>=2.34||Math.abs(delta)>3.4)){
        r.bottles--;this.stress=0;this.cooldown=1.1;return "broken";
      }
    }
    collect(hero){
      if(this.phase!=="drive"||!this.atTail(hero))return false;
      this.release();this.phase="carry";return true;
    }
    stow(hero){
      if(this.phase!=="carry"||!this.atTail(hero))return false;
      this.truck.canalTicket=this.rack;this.phase="drive";this.previous=this.truck.speed;
      this.rack.sway=this.rack.pitch=this.stress=0;return true;
    }
    release(){if(this.truck?.canalTicket===this.rack)delete this.truck.canalTicket;this.rack.berth=-1;}
    receipt(book){
      const n=this.rack.bottles,tenths=Math.max(1,Math.round(this.seconds*10));
      return {orders:book.orders+1,last:n,best:n===6&&(!book.best||tenths<book.best)?tenths:book.best};
    }
  }
  function build(g,n){
    const slat="#c28b58",grain="#916340",blue="#277c9f",edge="#72cbd3",metal="#bfcbc2";
    g.box(0,.05,0,.76,.10,.47,grain);
    for(const side of [-1,1]){
      for(const h of [.12,.27])g.box(0,h,side*.232,.78,.074,.035,slat);
      g.box(side*.37,.18,0,.046,.29,.46,grain);
    }
    g.box(0,.275,-.254,.39,.085,.012,"#e9dfb6");
    g.box(0,.275,-.262,.24,.023,.008,blue);
    for(let i=0;i<n;i++){
      const x=(i%3-1)*.235,z=i<3?-.111:.111;
      g.pole([x,.095,z],[x,.41,z],.093,blue,8);
      g.pole([x,.39,z],[x,.47,z],.072,edge,8);
      g.pole([x,.45,z],[x,.535,z],.035,metal,6);
      g.box(x+.035,.535,z,.112,.039,.05,metal);
      g.box(x-.035,.30,z-.081,.018,.14,.014,edge);
    }
  }
  function world(list,model,n,p,y,yaw,pitch=0,roll=0){
    const name="siphon-rack/"+n;model(name,g=>build(g,n));list.push([name,p.x,y,p.z,yaw,pitch,roll]);
  }
  function carry(list,model,mesh,hero,n){
    const lift=.014*(hero.motion.weight||0)*Math.sin(hero.motion.phase*Math.PI*4);
    BayAirmailArt.solvePalm(mesh,-1,[-.36,1.06+lift,.32]);
    BayAirmailArt.solvePalm(mesh,1,[.36,1.06+lift,.32]);
    mesh.skin();mesh.lastRevision=-91;
    const p=BayDriving.world(hero,0,.36);
    world(list,model,n,p,hero.y+hero.motion.lift+.88+lift,hero.yaw);
  }
  function map(c,x,y,s,n,yaw=0){
    c.save();c.translate(x,y);c.rotate(yaw);c.scale(s,s);
    c.fillStyle="#c28b58";c.fillRect(-.39,-.25,.78,.50);
    for(let i=0;i<n;i++){
      const bx=(i%3-1)*.235,bz=i<3?-.11:.11;
      c.fillStyle="#236c90";c.beginPath();c.arc(bx,bz,.093,0,Math.PI*2);c.fill();
      c.fillStyle="#d3e9da";c.fillRect(bx-.025,bz-.025,.081,.04);
    }
    c.restore();
  }
  window.BayBlueBottles={job,curb,counter,shelf,receiver,Run,read,world,map,carry};
})();
