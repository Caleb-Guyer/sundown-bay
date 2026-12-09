/* Nessa's curb, the old receiving door, and the photographer on the Heron. */
(() => {
  "use strict";
  const park={x:77.35,z:-119,yaw:0,name:"Nessa’s blue coupe"};
  const front={x:77.4,z:-89,yaw:0,name:"Hot Heels · front curb"};
  const alley={x:104.55,z:-88.5,yaw:Math.PI,name:"Hot Heels · reverse into receiving"};
  const door={x:87.25,z:-89,yaw:-Math.PI/2,name:"Hot Heels · marquee"};
  const backDoor={x:102.08,z:-88.5,yaw:Math.PI/2,name:"Hot Heels · stage door"};
  const drop={x:-77.3,z:59.5,yaw:Math.PI,name:"Hibiscus Bungalow · garden gate"};
  const sessionDrop={x:149.45,z:110.8,yaw:0,name:"Sol FM · northbound loading curb"};
  const booth=BayAirwavesBooth.site;
  const sessionDesk={x:booth.x-.72,z:booth.z-1.93,yaw:Math.PI/2,name:"Sol FM · hand the reel to Ivo"};
  const sessionMic={x:booth.x+.71,z:booth.z-2.76,yaw:-.58};
  const micStand={x:sessionMic.x+.56*Math.sin(sessionMic.yaw),z:sessionMic.z+.56*Math.cos(sessionMic.yaw)};
  const sessionSet=r=>r?.session&&(r.phase==="getaway"||r.phase==="handoff"||r.phase==="won"&&r.onAir);
  const key="last-dance-coupe",coat="#427da7";
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const turn=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const samples=new WeakMap();
  function sessionParked(v){
    return !!v&&!v.wrecked&&!v.rollover&&Math.abs(v.x-sessionDrop.x)<1.48&&Math.abs(v.z-sessionDrop.z)<3.15&&
      Math.cos(v.yaw)>.77&&Math.max(Math.abs(v.speed||0),Math.hypot(v.vx||0,v.vz||0))<1.2;
  }
  function pickup(v,clear){
    if(!v||v.wrecked||v.rollover)return "";
    const inLane=Math.abs(v.x-alley.x)<2&&v.z>-108&&v.z<alley.z+3&&Math.cos(v.yaw)<-.82;
    let sample=samples.get(v);
    if(inLane){
      if(!sample){sample={x:v.x,z:v.z,backed:0};samples.set(v,sample);}
      const dz=v.z-sample.z,dx=v.x-sample.x;
      if(Math.hypot(dx,dz)>4)sample.backed=0;
      else sample.backed=clamp(sample.backed+dz,0,3);
      sample.x=v.x;sample.z=v.z;
    }else samples.delete(v);
    if(Math.max(Math.abs(v.speed||0),Math.hypot(v.vx||0,v.vz||0))>1.2)return "";
    const bay=Math.abs(v.x-front.x)<2.65&&Math.abs(v.z-front.z)<4&&Math.abs(Math.cos(v.yaw))>.63?"front":
      inLane&&sample.backed>=.75&&Math.abs(v.x-alley.x)<1&&Math.abs(v.z-alley.z)<1.6?"alley":"";
    return bay&&clear(v)?bay:"";
  }
  function newChase(){
    return {kind:"heron",x:74.8,z:-103,yaw:0,speed:0,steer:0,lean:0,wheelSpin:0,flash:0,
      exposure:0,unseen:0,replan:0,lastSeen:{x:front.x,z:front.z},path:[],departure:0};
  }
  const waiting=newChase();
  function move(b,dt,goal,env,depart){
    b.replan-=dt;
    if(b.replan<=0){
      b.replan=.65;
      b.path=env.route(b,goal);
    }
    while(b.path.length&&distance(b,b.path[0])<1.35)b.path.shift();
    const aim=b.path[0]||env.road(goal),gap=distance(b,aim);
    const error=gap>.2?turn(Math.atan2(aim.x-b.x,aim.z-b.z)-b.yaw):0;
    const pace=Math.min(depart?12:15,Math.max(0,(distance(b,goal)-(depart?0:6.5))*1.35),15/(1+Math.abs(error)*1.8));
    b.speed+=clamp(pace-b.speed,-12*dt,5*dt);
    const steer=clamp(error,-2.9*dt,2.9*dt),yaw=turn(b.yaw+steer),step=Math.min(b.speed*dt,gap);
    const x=b.x+Math.sin(yaw)*step,z=b.z+Math.cos(yaw)*step;
    b.steer=clamp(error,-.56,.56);b.lean=clamp(-error*b.speed*.052,-.34,.34);
    b.yaw=yaw;
    if(env.clear(x,z,yaw,b)){b.x=x;b.z=z;b.wheelSpin=(b.wheelSpin+step/.32)%(2*Math.PI);}
    else {b.speed=Math.max(0,b.speed-26*dt);b.replan=Math.min(b.replan,.14);}
  }
  function advance(b,dt,v,env,resolved=false){
    if(!b||!v||dt<=0||b.retired)return "";
    b.flash=Math.max(0,b.flash-dt);
    if(resolved){
      if(!b.departure)b.exit=env.road({x:b.x+Math.sin(b.yaw)*60,z:b.z+Math.cos(b.yaw)*60});
      b.departure+=dt;move(b,dt,b.exit,env,true);
      if(b.departure>3.4)b.retired=true;
      return "";
    }
    const range=distance(b,v),seen=range<55&&env.sight(b,v);
    if(seen){b.lastSeen={x:v.x,z:v.z};b.unseen=0;}
    else b.unseen+=dt;
    move(b,dt,b.lastSeen,env,false);
    const bearing=Math.atan2(v.x-b.x,v.z-b.z);
    // Lining up a plate takes a steady view. A hard turn or a burst of speed
    // breaks the framing, even when the motorcycle can still see the coupe.
    const framed=seen&&range<23&&Math.cos(bearing-b.yaw)>.64&&Math.abs(b.lean)<.22&&
      Math.abs((v.speed||0)-b.speed)<7.5;
    b.exposure=clamp(b.exposure+dt*(framed?1:-1.65),0,5.5);
    if(b.exposure>=5.3){b.flash=.38;return "shot";}
    return b.unseen>4.5?"lost":"";
  }
  function streetFurniture(list,model,see,run){
    if(sessionSet(run)&&see(sessionDesk,60)){
      model("last-dance/session-bay",g=>{
        for(const sign of [-1,1]){
          g.box(sign*.92,0,-2.65,.7,.012,.09,"#e4c890");
          g.box(sign*1.23,0,-2.36,.087,.012,.62,"#e4c890");
          g.box(sign*.92,0,2.65,.7,.012,.09,"#e4c890");
          g.box(sign*1.23,0,2.36,.087,.012,.62,"#e4c890");
        }
      });
      model("last-dance/session-mic",g=>{
        for(const yaw of [0,2.09,4.19])g.pole([0,.19,0],[Math.sin(yaw)*.31,.035,Math.cos(yaw)*.31],.023,"#66716c",5);
        g.pole([0,.07,0],[0,1.48,0],.032,"#92968b",6);
        g.pole([0,1.40,0],[0,1.50,-.25],.023,"#455055",6);
        g.box(0,1.51,-.23,.15,.13,.13,"#e6c78f");
        g.box(0,1.52,-.352,.12,.13,.14,"#985039");
      });
      model("last-dance/session-recorder",g=>{
        for(const side of [-1,1])g.box(side*.17,-.094,.13,.033,.026,.26,"#818d88");
        g.box(0,0,0,.52,.16,.32,"#305c57");
        g.box(0,.079,0,.49,.024,.296,"#b5b4a2");
        for(const x of [-.132,.132]){
          g.cyl(x,.101,.018,.097,.097,.022,10,"#d9cda8");
          g.cyl(x,.115,.018,.031,.031,.012,6,"#39494b");
        }
        g.box(-.16,.035,-.166,.057,.028,.012,"#ed9b67");
      });
      list.push(["last-dance/session-bay",sessionDrop.x,.063,sessionDrop.z,0],
        ["last-dance/session-mic",micStand.x,.077,micStand.z,sessionMic.yaw],
        ["last-dance/session-recorder",booth.x,1.075,booth.z-1.23,0]);
      const lit=run.phase==="won"&&run.onAir,light=lit?"last-dance/on-air":"last-dance/studio-light";
      model(light,g=>{
        g.box(0,.33,0,.037,.66,.038,"#65726d");
        g.box(0,.66,0,.79,.24,.097,"#374e49");
        for(const side of [-1,1]){
          g.box(0,.66,side*.052,.74,.201,.017,lit?"#a24938":"#614a42");
          BayCutArt.signText(g,"ON AIR",.024,lit?"#ffeab0":"#c3af93",(u,v)=>[-side*u,.66+v,side*.063]);
        }
      });
      list.push([light,booth.x-.09,1.15,booth.z-1.08,-Math.PI/2]);
    }
    if(!see(alley,64))return;
    model("last-dance/receiving",g=>{
      g.box(0,1.12,0,.09,2.24,1.49,"#74414d");
      g.box(.055,1.08,0,.04,2.13,1.32,"#53767a");
      g.box(.084,1.53,0,.022,.35,.63,"#8ea4a0");
      g.box(.093,1.04,-.45,.06,.12,.22,"#d8be83");
      g.box(.21,2.42,0,.76,.10,1.87,"#6c4d54");
      g.box(.26,2.355,0,.24,.045,.44,"#f3ce92");
      for(const z of [-.78,.78])g.box(.044,1.13,z,.10,2.28,.075,"#997e6a");
    });
    list.push(["last-dance/receiving",101.52,.094,alley.z,0]);
    model("last-dance/loading-bay",g=>{
      for(const side of [-1,1]){
        g.box(side*1.25,0,0,.073,.009,5.25,"#bb995c");
        g.box(side*.97,0,-2.62,.63,.009,.073,"#bb995c");
      }
      g.box(0,0,2.62,2.55,.009,.094,"#c8a462");
      for(let j=-1;j<=1;j++)g.box(j*.44,.003,2.35,.12,.008,.39,"#c8a462",-.48);
    });
    list.push(["last-dance/loading-bay",alley.x,.106,alley.z,0]);
  }
  function shownBike(run){
    if(!run||run.session)return null;
    if(run.bike)return !run.bike.retired&&run.bike;
    return run.phase==="pickup"||run.phase==="boarding"||run.phase==="getaway"&&run.exit==="alley"?waiting:null;
  }
  // The full Heron uses spoke and tread facets narrower than one pixel on a
  // Chromebook. These parts attach to the same moving hubs, yoke and head.
  const pressMeshes={
    "press-wheel"(g){
      const points=(side,r,i)=>[side,r*Math.cos(i*Math.PI/4),r*Math.sin(i*Math.PI/4)];
      for(let i=0;i<8;i++){
        g.quad(points(-.075,.32,i),points(.075,.32,i),points(.075,.32,i+1),points(-.075,.32,i+1),"#333c40");
        for(const side of [-1,1]){
          const x=side*.075,p=(r,j)=>points(x,r,j);
          g.quad(p(.32,i),p(.32,i+1),p(.205,i+1),p(.205,i),"#283036");
          g.quad(p(.205,i),p(.205,i+1),p(.157,i+1),p(.157,i),"#bbc1ad");
          if(i%2===0)g.tri(p(.163,i),p(.163,i+1),[x,0,0],"#949b92");
        }
      }
    },
    "press-frame"(g){
      const profile=[[-.78,.59,.69,.13],[-.19,.41,.74,.20],[.14,.46,.93,.21],[.38,.57,.88,.14]];
      for(let i=1;i<profile.length;i++){
        const [za,ba,ta,wa]=profile[i-1],[zb,bb,tb,wb]=profile[i];
        for(const s of [-1,1])g.quad([s*wa,ba,za],[s*wb,bb,zb],[s*wb,tb,zb],[s*wa,ta,za],"#366778",s>0?1:.87);
        g.quad([-wa,ta,za],[wa,ta,za],[wb,tb,zb],[-wb,tb,zb],"#527e88");
      }
      g.box(0,.72,-.34,.38,.112,.80,"#694a3a");
      g.box(0,.406,.01,.30,.24,.40,"#667377");
      for(const s of [-1,1])g.pole([s*.13,.34,-.73],[s*.13,.43,.01],.055,"#8d9794",5);
    },
    "press-fork"(g){
      for(const s of [-1,1]){
        g.pole([s*.105,.04,-.015],[s*.105,-.56,.31],.034,"#c0c5b4",5);
        g.pole([s*.09,.13,-.02],[s*.33,.14,-.15],.028,"#778786",5);
      }
      g.box(0,.054,.059,.19,.16,.13,"#e5d6a6");
    },
    "press-helmet"(g){
      g.cyl(0,.028,-.005,.108,.152,.155,8,"#9c5f54");
      g.cyl(0,-.063,-.005,.153,.140,.050,8,"#dcc49b");
      g.box(0,-.034,.105,.222,.068,.102,"#41474b");
    },
    "press-camera"(g){
      g.box(0,0,0,.178,.115,.079,"#c8be98");
      g.box(0,0,.055,.083,.072,.065,"#354447");
    }
  };
  function compactPressModels(model,view){
    for(const [name,build] of Object.entries(pressMeshes)){
      const key="last-dance/"+name;model(key,build);
      const entry=view.models.get(key);
      if(entry)entry.keepSilhouette=true;
    }
  }
  const pressPart={"moto/heron/366778/frame":"press-frame","moto/heron/366778/fork":"press-fork",
    "moto/heron/rear-wheel":"press-wheel","moto/heron/front-wheel":"press-wheel",
    "coast-riders/helmet-photographer":"press-helmet","coast-riders/rangefinder":"press-camera"};
  function useCompactPressParts(list,start){
    let next=start;
    for(let i=start;i<list.length;i++){
      const item=list[i],name=pressPart[item[0]];
      if(name)item[0]="last-dance/"+name;
      else if(item[0]!=="moto-local/late-edition")continue;
      list[next++]=item;
    }
    list.length=next;
  }
  function streetMap(ctx,opt,px,py,s,visible,t){
    if(opt.mode==="street"&&sessionSet(opt.lastDance)&&visible(px(sessionDesk.x),py(sessionDesk.z),s*8)){
      ctx.strokeStyle="#dec58f";ctx.lineWidth=Math.max(.5,s*.075);
      for(const dz of [-2.65,2.65]){
        ctx.beginPath();ctx.moveTo(px(sessionDrop.x-1.23),py(sessionDrop.z+dz));ctx.lineTo(px(sessionDrop.x+1.23),py(sessionDrop.z+dz));ctx.stroke();
      }
      ctx.fillStyle="#315550";ctx.fillRect(px(micStand.x-.1),py(micStand.z+.12),Math.max(1,.20*s),Math.max(1,.24*s));
      ctx.fillStyle="#c9bc96";ctx.fillRect(px(booth.x-.26),py(booth.z-1.07),Math.max(1,.52*s),Math.max(1,.32*s));
      if(opt.lastDance.onAir){ctx.fillStyle="#e59062";ctx.fillRect(px(booth.x-.15),py(booth.z-.72),Math.max(1,.13*s),Math.max(1,.71*s));}
    }
    if(opt.mode==="street"&&visible(px(alley.x),py(alley.z),s*5)){
      ctx.strokeStyle="#bd985f";ctx.lineWidth=Math.max(.55,s*.075);
      ctx.strokeRect(px(alley.x-1.25),py(alley.z+2.62),s*2.5,s*5.24);
      ctx.fillStyle="#526e71";ctx.fillRect(px(101.47),py(alley.z+.77),Math.max(1,.19*s),1.54*s);
    }
    const b=shownBike(opt.lastDance);
    if(!b||!visible(px(b.x),py(b.z),s*4))return;
    if(opt.mode!=="street"){
      if(!opt.lastDance?.bike)return;
      ctx.fillStyle="#e99b76";ctx.beginPath();ctx.arc(px(b.x),py(b.z),opt.mode==="radar"?2.3:3,0,2*Math.PI);ctx.fill();return;
    }
    const bike={...b,kind:"heron",engine:true};
    BayMotorcyclesArt.map(ctx,opt,px,py,s,bike,t);
    const rider={...BayMotoRiders.placement(bike,"pilot",-1,1,b.y||0),role:"photographer"};
    BayMotoRiders.map(ctx,opt,px,py,s,rider,bike,"pilot",t,{helmet:true});
    if(b.flash>0){ctx.fillStyle="#ffedb7";ctx.beginPath();ctx.arc(px(b.x),py(b.z),Math.max(2,.48*s),0,2*Math.PI);ctx.fill();}
  }
  window.BayLastDanceStreet={key,coat,park,front,alley,door,backDoor,drop,sessionDrop,sessionDesk,sessionMic,sessionParked,pickup,newChase,advance,shownBike,streetFurniture,streetMap,compactPressModels,useCompactPressParts,
    resetPickup:v=>samples.delete(v)};
})();
