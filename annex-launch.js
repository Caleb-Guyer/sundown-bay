/* The island relief boat comes in from the east and lands at the public pier. */
(() => {
  "use strict";
  const route=[[406.2,48.4],[389,37],[372,16],[348,-6],[322,-34],[294,-61],[268,-90],[252,-106],[247.4,-115],[247.4,-119]];
  const duration=34,bellFrom=11,bellTo=18;
  const berth={x:247.4,z:-119,yaw:Math.PI,name:"Marlin Pier · relief landing"};
  const post={x:243.12,y:.37,z:-119.1,name:"Island sailing book",kind:"annex-book"};
  const landing={skiff:berth,skiffFoot:{x:post.x-.56,z:post.z,y:post.y,yaw:Math.PI*.5}};
  const alongside={...berth,y:.12,pitch:0,lean:0,halfWidth:1.13,halfLength:2.8};
  const helm={...BayDriving.world(alongside,-.36,.42),y:alongside.y+.27,yaw:alongside.yaw};
  const pilot={...helm,id:"relief-pilot",name:"Dalia Cruz",role:"local",colors:["#a16e54","#517b7a","#454f50"],streetPost:helm};
  const bell={x:348,z:-2,name:"Red No. 6 · answer the bell"};
  const legs=[0];
  for(let i=1;i<route.length;i++)legs.push(legs[i-1]+Math.hypot(route[i][0]-route[i-1][0],route[i][1]-route[i-1][1]));
  function pose(at){
    const u=Math.max(0,Math.min(1,at/duration)),s=u*u*(3-2*u)*legs.at(-1);
    let i=1;while(i<legs.length-1&&s>legs[i])i++;
    const a=route[i-1],b=route[i],f=(s-legs[i-1])/(legs[i]-legs[i-1]);
    const heading=j=>Math.atan2(route[j][0]-route[j-1][0],route[j][1]-route[j-1][1]);
    let yaw=heading(i);
    if(i<legs.length-1&&f>.5){const delta=heading(i+1)-yaw;yaw+=Math.atan2(Math.sin(delta),Math.cos(delta))*(f-.5);}
    if(i>1&&f<.5){const delta=heading(i-1)-yaw;yaw+=Math.atan2(Math.sin(delta),Math.cos(delta))*(.5-f);}
    return {x:a[0]+(b[0]-a[0])*f,z:a[1]+(b[1]-a[1])*f,yaw,speed:6*u*(1-u)*legs.at(-1)/duration};
  }
  function read(s){return s&&Number.isFinite(s.at)?{at:Math.max(0,Math.min(duration,s.at)),rang:s.rang===true}:null;}
  function phase(s){return s.at>=duration?"land":s.at<bellFrom?"out":s.at<=bellTo?"bell":"in";}
  function line(s){
    if(s.at>=duration)return ["E","Step ashore with the island ledger"];
    if(s.rang)return ["","Two bells answered · Marlin Pier ahead"];
    if(s.at<bellFrom)return ["","Watch the red channel mark · Dalia has the wheel"];
    return s.at<=bellTo?["H","Ring the deck bell beside Red No. 6"]:["","Carry the island ledger to Marlin Pier"];
  }
  function step(s,v,dt,t){
    const before=phase(s);s.at=Math.min(duration,s.at+dt);
    Object.assign(v,pose(s.at));v.vx=Math.sin(v.yaw)*v.speed;v.vz=Math.cos(v.yaw)*v.speed;
    BayMarina.pose(v,t,dt);
    if(v.speed>2&&t-v.wakeAt>.16){
      v.wake.push({x:v.x-2.5*Math.sin(v.yaw),z:v.z-2.5*Math.cos(v.yaw),yaw:v.yaw,pace:v.speed/16,at:t});v.wakeAt=t;
    }
    while(v.wake.length&&t-v.wake[0].at>3.25)v.wake.shift();
    return phase(s)!==before;
  }
  const ink="#305d65",brass="#d3aa61",cream="#ead9b5",oxide="#af5946";
  function book(g,x,y,z){
    g.box(x,y,z,.45,.075,.31,"#624d3c");g.box(x,y+.044,z,.43,.025,.28,cream);
    g.box(x,y+.064,z,.018,.02,.28,"#9b805f");
    for(const side of [-1,1])for(let i=0;i<3;i++)g.box(x+side*.105,y+.065,z-.08+i*.061,.12,.012,.011,ink);
  }
  function trim(g){
    for(const side of [-1,1]){
      g.pole([side*.75,.65,-1.60],[side*.75,1.88,-1.58],.032,ink,6);
      g.pole([side*.75,.65,.36],[side*.75,1.88,.39],.032,ink,6);
      g.box(side*.83,.78,-.48,.051,.16,1.77,cream);
    }
    g.box(0,1.93,-.60,1.69,.075,2.17,cream);g.box(0,1.97,-.58,.37,.030,2.15,ink);
    g.pole([.71,1.86,-1.02],[.42,1.86,-1.02],.026,brass,6);
    g.cyl(.45,1.70,-1.02,.065,.14,.22,8,brass);
    g.box(.42,.78,-1.2,.61,.09,.48,ink);book(g,.42,.87,-1.2);
  }
  function world(view,model,list,see,boat,visited){
    const v=boat||(visited?alongside:null);
    if(v&&see(v,100)){
      model("annex/launch",trim);
      if(!boat||boat.survey)list.push(["marina-mako",v.x,v.y,v.z,v.yaw,v.pitch,v.lean]);
      list.push(["annex/launch",v.x,v.y,v.z,v.yaw,v.pitch,v.lean]);
      if(boat||!pilot.down){
        model("annex/dalia",g=>buildBayPerson(g,...pilot.colors,0,pilot.role,0));
        const p=boat?v.survey?BayDriving.world(v,.42,-.73):BayDriving.world(v,-.36,.42):pilot;
        list.push(["annex/dalia",p.x,v.y+.27,p.z,v.yaw,v.pitch,v.lean]);
      }
    }
    if(boat&&!boat.survey&&see(bell,115)){
      model("annex/red-six",g=>{g.cyl(0,.15,0,.56,.76,.59,10,oxide);g.cyl(0,.8,0,.17,.43,.89,8,oxide);
        g.box(0,1.33,0,.35,.31,.35,cream);g.cyl(0,1.63,0,.13,.13,.33,8,brass);});
      list.push(["annex/red-six",bell.x,0,bell.z,0]);
    }
    if(visited&&see(post,50)){
      model("annex/pier-book",g=>{g.box(0,.47,0,.12,.94,.12,ink);g.box(0,.99,0,.77,.09,.49,ink);book(g,0,1.07,0);});
      list.push(["annex/pier-book",post.x,post.y,post.z,0]);
    }
  }
  function map(c,px,py,scale,boat,visited){
    c.save();
    if(visited){c.fillStyle=cream;c.fillRect(px(post.x)-.3*scale,py(post.z)-.23*scale,.6*scale,.46*scale);}
    if(boat&&!boat.survey){c.fillStyle=oxide;c.beginPath();c.arc(px(bell.x),py(bell.z),Math.max(2,scale*.58),0,Math.PI*2);c.fill();}
    const v=boat||(visited?alongside:null);
    if(v){
      if(!boat||boat.survey)BayMarinaArt.drawMap(c,"mako",px(v.x),py(v.z),scale,v.yaw);
      c.translate(px(v.x),py(v.z));c.rotate(v.yaw);c.scale(scale,-scale);
      c.fillStyle=cream;c.fillRect(-.84,-1.67,1.68,2.13);c.fillStyle=ink;c.fillRect(-.17,-1.67,.34,2.13);
      if(boat||!pilot.down){
        if(boat?.survey)c.translate(.78,-1.15);
        c.fillStyle=pilot.colors[1];c.fillRect(-.65,.30,.58,.25);
        c.fillStyle=pilot.colors[0];c.beginPath();c.arc(-.36,.45,.14,0,Math.PI*2);c.fill();
      }
    }
    c.restore();
  }
  window.BayAnnexLaunch={berth,post,bell,landing,alongside,pilot,duration,bellFrom,bellTo,pose,read,phase,line,step,world,map};
})();
