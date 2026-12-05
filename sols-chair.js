/* Sol rolls his second chair onto the pavement under the striped pole. */
(() => {
  "use strict";
  const chair={x:86.84,z:-94.20,yaw:Math.PI/2};
  const cameraMark={x:92.26,z:-94.20};
  const inside=p=>p.x>88.72&&p.x<94.35&&p.z> -98.22&&p.z< -91.67&&p.y<3;
  const atMark=p=>inside(p)&&Math.hypot(p.x-cameraMark.x,p.z-cameraMark.z)<1.18;
  const poses=["Straight on","Over the shoulder","Wink","Vic’s red puck","Palma citrus ribbon"];
  function fitShop(g,block){
    const box=(x,y,z,w,h,d,color)=>g.box(x,y,z,w,h,d,color);
    // Warm linoleum, a waiting bench, and the counter Sol built around his sink.
    box(91.53,.038,-94.94,5.62,.07,6.55,"#c6b991");
    for(let i=0;i<7;i++)for(let j=i%2;j<8;j+=2){
      const x=88.73+i*.8,z=-98.21+j*.81;
      g.quad([x,.077,z],[x+.79,.077,z],[x+.79,.077,z+.80],[x,.077,z+.80],"#a1aa94");
    }
    box(91.32,.49,-97.87,2.5,.16,.62,"#a45f50");box(91.32,.83,-98.12,2.5,.61,.11,"#99594e");
    for(const x of [90.25,92.39])box(x,.23,-97.87,.11,.44,.46,"#605b50");
    block(91.32,-97.87,2.5,.63,1.13);
    box(92.62,.48,-92.04,2.79,.93,.69,"#517773");box(92.62,.97,-92.04,2.89,.10,.75,"#d6d3b7");
    block(92.62,-92.04,2.89,.75,1.02);
    box(92.65,1.86,-91.72,2.72,1.35,.10,"#685a4e");box(92.65,1.86,-91.79,2.57,1.19,.05,"#8aabaa");
    box(92.09,1.025,-92.10,.53,.027,.39,"#718c87");box(92.09,1.12,-91.92,.05,.22,.08,"#b3b9ad");
    for(let i=0;i<4;i++)g.cyl(93.02+i*.18,1.14,-92.04,.055,.047,.23,6,["#b87856","#728772","#cbad7a","#8d6354"][i]);
    // Aim across the room at a green cloth hung over the old waiting bench.
    const cx=cameraMark.x,cz=-92.98;
    for(const [dx,dz] of [[-.28,.28],[.30,.22],[.02,-.34]])g.pole([cx+dx,.08,cz+dz],[cx,1.22,cz],.027,"#5a5851",5);
    box(cx,1.39,cz,.44,.27,.31,"#4a4944");box(cx+.105,1.56,cz,.16,.12,.19,"#d6cbb3");
    g.pole([cx,1.4,cz-.25],[cx,1.4,cz-.14],.086,"#303f40",8);
    block(cx,cz,.54,.57,1.62);
    box(cx,.089,cameraMark.z,.50,.016,.045,"#f2ddac");box(cx,.089,cameraMark.z-.12,.046,.016,.24,"#f2ddac");
    g.pole([90.36,2.68,-98.04],[93.98,2.68,-98.04],.037,"#987858",6);
    for(let i=0;i<12;i++){
      const x=90.47+i*.28,z=-98.01+(i%2)*.07,other=-98.01+((i+1)%2)*.07;
      g.quad([x,1.13,z],[x+.28,1.14,other],[x+.28,2.61,other],[x,2.61,z],i%2?"#627e73":"#8b9f87");
    }
    box(91.36,2.92,-94.70,1.18,.10,.39,"#ebd9af");
  }
  function shopMap(c,close=false){
    const tile=(x,z,w,d,color)=>{c.fillStyle=color;c.fillRect(x,z,w,d);};
    tile(88.72,-98.22,5.63,6.55,"#c6b991");
    for(let i=0;i<7;i++)for(let j=i%2;j<8;j+=2)tile(88.73+i*.8,-98.21+j*.81,.79,.8,"#a1aa94");
    tile(88.16,-94.80,.58,1.20,"#bba688");tile(88.46,-94.85,1.22,.12,"#426869");
    tile(90.07,-98.16,2.50,.61,"#99594e");tile(91.20,-92.39,2.86,.70,"#d6d3b7");
    tile(91.82,-92.29,.54,.38,"#718c87");tile(cameraMark.x-.22,-93.13,.44,.31,"#4a4944");
    tile(90.48,-98.08,3.36,.11,"#627e73");
    tile(cameraMark.x-.25,-94.23,.50,.06,"#fff1c9");tile(cameraMark.x-.03,-94.44,.06,.24,"#fff1c9");
    if(close){
      tile(88.44,-98.48,5.92,.26,"#716c5e");tile(94.35,-98.48,.22,7.04,"#716c5e");tile(88.44,-91.67,5.91,.22,"#716c5e");
      tile(88.46,-98.22,.26,3.39,"#716c5e");tile(88.46,-93.57,.26,1.90,"#716c5e");
      tile(90.07,-98.15,2.5,.14,"#6c443e");tile(90.12,-97.68,2.40,.057,"#c38568");
      tile(91.24,-92.33,2.81,.052,"#738681");tile(91.95,-91.97,.11,.16,"#b7b7a8");
      for(let i=0;i<4;i++)tile(92.97+i*.18,-92.10,.10,.10,["#b87856","#728772","#cbad7a","#8d6354"][i]);
      c.strokeStyle="#675f51";c.lineWidth=.045;c.beginPath();
      for(const [dx,dz] of [[-.28,.28],[.30,.22],[.02,-.34]]){c.moveTo(cameraMark.x,-92.98);c.lineTo(cameraMark.x+dx,-92.98+dz);}
      c.stroke();tile(cameraMark.x-.22,-93.13,.44,.31,"#534b43");tile(cameraMark.x-.082,-93.23,.164,.12,"#303f40");
      tile(cameraMark.x+.04,-93.05,.16,.12,"#e1d6b8");
    }
  }
  const sol={id:"sol-barber",name:"Sol",x:86.78,z:-94.88,yaw:.09,style:3,role:"local",
    skin:"#986b51",shirt:"#d0d6ca",pants:"#465254",hair:"#464342"};
  sol.colors=[sol.skin,sol.shirt,sol.pants];
  const legacyKey="sundownBay.barber.v1";
  function read(record){
    let styles=record?.styles;
    if(!styles)try{styles=JSON.parse(localStorage.getItem(legacyKey));}catch{}
    const cut=lead=>[1,2].includes(styles?.[lead])?styles[lead]:0;
    const p=record?.print,print=p&&["guest","frankie"].includes(p.lead)&&Number.isInteger(p.cut)&&p.cut>=0&&p.cut<3&&Number.isInteger(p.pose)&&p.pose>=0&&p.pose<poses.length
      ?{lead:p.lead,cut:p.cut,pose:p.pose,look:typeof p.look==="string"?p.look.slice(0,64):"street"}:null;
    return {rev:Number.isSafeInteger(record?.rev)&&record.rev>=0?record.rev:0,styles:{guest:cut("guest"),frankie:cut("frankie")},print};
  }
  const clamp=n=>Math.max(0,Math.min(1,n)),ease=n=>{const f=clamp(n);return f*f*(3-2*f);};
  const service={
    current:null,
    near(p){return p.x<88.46&&Math.hypot(p.x-chair.x,p.z-chair.z)<2.45;},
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
  function printCard(canvas,p){
    canvas.width=440;canvas.height=345;
    const c=canvas.getContext?.("2d");if(!c)return;
    c.fillStyle="#efdfbd";c.fillRect(0,0,440,345);
    BayFotoBoothArt.portrait(c,16,15,408,251,"marlin",p.pose,p.lead,{[p.lead]:p.look},true,p.cut);
    c.fillStyle="#364840";c.font="italic 27px Georgia,serif";c.fillText(BaySecondUnit.names[p.lead]+" · "+BayHotHeels.cuts[p.cut],18,304);
    c.fillStyle="#965542";c.font="bold 13px monospace";c.fillText("SOL'S BARBER SHOP   /   NEON MILE",19,329);
  }
  window.BaySolsChair={chair,sol,service,world,mapChair,read,legacyKey,cameraMark,atMark,inside,fitShop,shopMap,poses,printCard};
})();
