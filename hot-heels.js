/* The late show in the old shoe outlet. Coordinates in the shop are in metres. */
(() => {
  "use strict";
  const door={x:87.4,z:-89,yaw:-Math.PI/2,name:"Hot Heels · Live Revue",kind:"shoe-shop"};
  const barber={x:87.4,z:-94.2,yaw:-Math.PI/2,name:"Sol’s Barber Shop",kind:"barber"};
  const hinge={x:88.42,z:door.z+.8},innerSill=-4.42,doorWidth=1.6;
  let swing=0;
  function moveDoor(dt,approach){
    const target=approach?1.49:0;
    if(swing!==target){swing+=(target-swing)*-Math.expm1(-dt*(approach?8:3.3));if(Math.abs(swing-target)<.005)swing=target;}
  }
  function atSill(p){return swing>1.14&&p.x>hinge.x-.43&&p.x<hinge.x+.04&&Math.abs(p.z-door.z)<.40;}
  function leaf(model){
    model("heels/swing-door",g=>{
      g.box(.8,1.22,0,doorWidth,2.44,.09,"#733e50");
      g.box(.8,1.54,0,1.12,1.25,.102,"#3e5862");
      g.box(1.34,1.08,-.095,.09,.36,.10,"#dba978");
      g.box(.80,1.04,.105,1.17,.08,.085,"#e9c184");
      for(const y of [.39,1.99])g.cyl(0,y,0,.047,.047,.19,6,"#b99f7c");
    });
  }
  function outside(list,model,see){
    if(!see(door,68))return;
    leaf(model);list.push(["heels/swing-door",hinge.x,0,hinge.z,Math.PI/2-swing]);
  }
  function doorMap(c,x,y,scale,angle){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,scale);
    c.fillStyle="#733e50";c.fillRect(0,-.075,doorWidth,.15);
    c.fillStyle="#bdd4be";c.fillRect(.24,-.058,1.12,.060);
    c.fillStyle="#eac38e";c.fillRect(1.26,-.14,.17,.085);c.restore();
  }
  function facadeMap(c){
    const x=hinge.x,z=door.z;
    c.fillStyle="#47323e";c.fillRect(x-.12,z-.92,1.86,1.84);
    c.fillStyle="#934e5c";c.fillRect(x-.67,z-.72,2.18,1.44);
    c.fillStyle="#ddba88";for(const side of [-1,1])c.fillRect(x-.68,z+side*.62-.05,2.16,.10);
    c.fillStyle="#5a3449";c.fillRect(x-.21,z+.90,.33,2.70);c.fillRect(x-.21,z-3.63,.33,2.73);
    c.fillStyle="#9d7261";c.fillRect(x-.55,barber.z+.65,.52,.42);
    c.fillStyle="#e3caa0";c.beginPath();c.arc(x-.57,barber.z+.86,.24,0,2*Math.PI);c.fill();
  }
  function streetDoorMap(c,px,py,s){doorMap(c,px(hinge.x),py(hinge.z),s,Math.PI/2-swing);}
  const cuts=["House cut","High top","Copper curls"];
  function haircut(list,model,mesh,actor,cut){
    if(!cut||!mesh?.head)return;
    const key="sols/cut"+cut;
    model(key,g=>{
      if(cut===1){g.box(0,.045,-.007,.214,.12,.206,"#3c3032");g.box(0,.113,-.01,.203,.025,.195,"#4d3c39");}
      else{
        g.cyl(0,.032,0,.084,.092,.088,9,"#81472e");
        for(let i=0;i<9;i++){const a=i*Math.PI*2/9;g.cyl(.076*Math.cos(a),.027+.019*(i%3),.073*Math.sin(a),.045,.052,.080,7,i%2?"#a75b39":"#81472e");}
      }
    });
    const h=mesh.head.map([0,1.725,-.005],[]),p=BayDriving.world(actor,h[0],h[2]);
    list.push([key,p.x,actor.y+h[1],p.z,actor.yaw]);
  }
  const poles=[-2.6,0,2.6],uppers=["#e85a59","#e3bd64","#57aaba"];
  const floorSpot={x:8,z:1.2},tableSpot={x:-8,z:-1.5},jukebox={x:3.3,z:-3.65};
  const regulars=[
    {name:"June",x:9.98,z:4.45,yaw:-2.42,role:"local",style:2,colors:["#aa795f","#b88859","#504751"]},
    {name:"Vic",x:-10.3,z:2.55,yaw:1.39,role:"local",style:1,colors:["#88604b","#708b8b","#4d515d"]}
  ];
  function clear(x,z,r){
    if(Math.abs(x)>11.8-r||z< -4.4+r||z>8.7-r)return false;
    if(Math.abs(x)<4.94+r&&z>1.45-r)return false;
    if(Math.abs(x+8)<1.02+r&&z>-.65-r&&z<5.15+r)return false;
    if(Math.abs(Math.abs(x)-8.1)<2.7+r&&Math.abs(z-7.88)<.52+r)return false;
    if(Math.hypot(Math.abs(x)-10.9,Math.min(Math.abs(z+1.9),Math.abs(z-4.9)))<.55+r)return false;
    if(Math.abs(x-3.3)<.57+r&&z< -3.95+r)return false;
    return !(Math.abs(Math.abs(x)-4.62)<.31+r&&Math.abs(z+1.4)<1.62+r);
  }
  const labels={exit:"Step back outside",floor:"House Steps · join the dance floor",table:"Play a three-puck shuffleboard end",vic:"Challenge Vic at shuffleboard",records:"Put the next record on"};
  function action(r){
    if(r.game)return r.game.type;
    for(const p of r.actors||[])if(p.name&&!p.down&&Math.hypot(r.x-p.x,r.z-p.z)<1.24)return p.name==="Vic"?"vic":"june";
    if(Math.hypot(r.x+2.45,r.z+3.81)<1.12)return "photo-wall";
    for(const [id,p] of [["exit",{x:0,z:-4.05}],["records",jukebox],["table",tableSpot],["floor",floorSpot]])
      if(Math.hypot(r.x-p.x,r.z-p.z)<(id==="floor"?2.65:1.38))return id;
    return null;
  }
  function best(id,value=0){
    try{const k="sundownBay.revue."+id,old=Number(localStorage.getItem(k))||0;
      if(value>old)localStorage.setItem(k,String(value));return Math.max(old,value);
    }catch{return value;}
  }
  // June calls two counts, then three, then four. Each side of the jukebox has its own steps.
  const sets=[
    [[-1,1],[-1,-1,1],[1,-1,1,1]],
    [[1,1],[1,-1,-1],[-1,1,1,-1]],
    [[1,-1],[-1,1,-1],[-1,-1,1,1]]
  ];
  const counts=[.69,.62,.74],marks=[{x:7.04,z:2.55},{x:8.93,z:2.55}];
  function duet(side,round=0,bank=0){
    return {type:"duet",side,round,bank,score:bank,phase:"places",age:0,count:0,pressed:false,foot:0,footAt:0,feedback:""};
  }
  function visit(r){
    if(!r||![r.x,r.z,r.yaw,r.pitch].every(Number.isFinite)||!clear(r.x,r.z,.23))return null;
    const v={x:r.x,z:r.z,yaw:Math.atan2(Math.sin(r.yaw),Math.cos(r.yaw)),pitch:Math.max(-.95,Math.min(.81,r.pitch))};
    if(Number.isInteger(r.record?.index)&&records[r.record.index]&&Number.isFinite(r.record.offset)&&r.record.offset>=0&&r.record.offset<records[r.record.index].duration)v.record={index:r.record.index,offset:r.record.offset};
    const g=r.game?.type==="duet"?r.game:r.duet;
    if(g&&Number.isInteger(g.side)&&sets[g.side]&&Number.isInteger(g.round)&&g.round>=0&&g.round<3&&
      Number.isInteger(g.bank)&&g.bank>=0&&g.bank<=[0,4,10][g.round])v.duet={side:g.side,round:g.round,bank:g.bank};
    return v;
  }
  function open(saved){
    const v=visit(saved),r={kind:"heels",x:0,z:-3.65,yaw:0,pitch:-.04,stride:0,bob:0};
    if(v){Object.assign(r,{x:v.x,z:v.z,yaw:v.yaw,pitch:v.pitch});if(v.duet){r.game=duet(v.duet.side,v.duet.round,v.duet.bank);r.playedJune=true;}}
    return r;
  }
  function nextMark(a,p,dt){
    const dx=p.x-a.x,dz=p.z-a.z,d=Math.hypot(dx,dz),step=Math.min(d,dt*1.85);
    if(d>.001){
      if(clear(a.x+dx/d*step,a.z,.23))a.x+=dx/d*step;
      if(clear(a.x,a.z+dz/d*step,.23))a.z+=dz/d*step;
    }
    return d<.045;
  }
  function duetStep(r,g,dt){
    const june=r.actors?.find(a=>a.name==="June");
    if(!june||june.down){r.game=null;r.result="June stepped off the floor";return;}
    const beat=counts[g.side],phrase=sets[g.side][g.round];
    if(g.phase==="places"){
      june.yaw=Math.atan2(marks[1].x-june.x,marks[1].z-june.z);
      const partnerReady=nextMark(june,marks[1],dt),playerReady=nextMark(r,marks[0],dt);
      if(playerReady&&partnerReady){g.phase="watch";g.age=0;june.yaw=Math.PI;r.yaw=1.45;r.pitch=-.04;}
      return;
    }
    if(g.age<beat)return;
    g.age-=beat;g.pressed=false;g.foot=0;g.count++;
    if(g.count<phrase.length)return;
    g.count=0;
    if(g.phase==="watch"){g.phase="echo";g.feedback="";return;}
    if(++g.round===3){
      r.result="June · "+(g.score>=15?"We could take that one on the road.":g.score>=8?"There you go. You found the turn.":"Try it again. Watch my outside foot.")+" "+g.score+"/18 · Best "+best("duet-"+g.side,g.score);
      r.game=null;return;
    }
    g.bank=g.score;g.phase="watch";g.feedback="";
  }
  function danceFoot(g,partner){
    if(g.phase==="places")return null;
    const beat=counts[g.side],age=partner?g.age/beat:(g.age-g.footAt)/beat;
    const side=partner&&g.phase==="watch"?sets[g.side][g.round][g.count]:!partner&&g.phase==="echo"?g.foot:0;
    const pulse=Math.sin(Math.PI*Math.max(0,Math.min(1,partner?age:age*2.55)));
    return {side:side*pulse,lift:Math.abs(side)*pulse,bob:.5-.5*Math.cos(2*Math.PI*g.age/beat)};
  }
  function stepPrints(g,show){
    for(const [i,p] of marks.entries()){
      const foot=danceFoot(g,i===1),lit=foot&&Math.abs(foot.side)>.12?Math.sign(foot.side):0;
      for(const side of [-1,1])show(p.x+side*.41,p.z-.15,side,side===lit?(i?"brass":"mint"):"wax");
    }
  }
  function finish(r,g){
    if(g.vic){
      const win=g.score>g.house;
      const previousWins=best("vic-wins");
      const wins=win?best("vic-wins",previousWins+1):previousWins;
      r.result=(win?"You beat Vic":g.score===g.house?"Draw with Vic":"Vic wins")+" · "+g.score+" to "+g.house+" · "+wins+(wins===1?" win":" wins");
      r.game=null;return;
    }
    r.result=(g.type==="floor"?"House Steps":"Shuffleboard")+" · "+g.score+" points · Best "+best(g.type,g.score);
    r.game=null;
  }
  function begin(r,type,side=0){
    if(type==="june"){r.game=duet(side);r.result="";r.playedVic=false;r.playedJune=true;return;}
    const floor=type==="floor",p=floor?floorSpot:tableSpot;
    Object.assign(r,{x:p.x,z:p.z,yaw:0,pitch:floor?-.21:-.40,result:"",playedVic:type==="vic",playedJune:false});
    r.game={type:type==="vic"?"table":type,vic:type==="vic",house:0,age:0,beat:0,score:0,feedback:"",pressed:false,phase:"aim",pucks:[],aim:0,
      steps:Array.from({length:8},()=>Math.random()<.5?-1:1)};
  }
  const beatTime=.78;
  function input(r,code){
    const g=r.game;if(!g)return;
    if(code==="KeyE"){r.game=null;r.result="";return;}
    const side=code==="KeyA"||code==="ArrowLeft"?-1:code==="KeyD"||code==="ArrowRight"?1:0;
    if(g.type==="duet"){
      if(!side||g.phase!=="echo"||g.pressed)return;
      g.pressed=true;g.foot=side;g.footAt=g.age;
      const error=Math.abs(g.age/counts[g.side]-.48),correct=side===sets[g.side][g.round][g.count];
      const points=correct?(error<=.18?2:error<=.39?1:0):0;
      g.score+=points;g.feedback=points===2?"Together":points?"Caught it":correct?"Off beat":"Other foot";
    }else if(g.type==="floor"&&side&&!g.pressed){
      g.pressed=true;const delta=Math.abs(g.age-.53),correct=side===g.steps[g.beat]&&delta<=.22;
      const points=correct?(delta<.095?2:1):0;g.score+=points;g.step=side;g.feedback=points===2?"Right on the beat":points?"In time":"Miss";
    }else if(g.type==="table"&&g.phase==="aim"){
      if(side)g.aim=Math.max(-.64,Math.min(.64,g.aim+side*.16));
      if(code==="KeyF"||code==="Space"){
        g.pucks.push({x:g.aim,z:0,speed:1.2+power(g)*3.55,points:0});g.phase="slide";
      }
    }
  }
  function power(g){return 1-Math.abs(g.age%2-1);}
  function tick(r,dt){
    const g=r.game;if(!g)return;g.age+=dt;
    if(g.type==="duet"){duetStep(r,g,dt);return;}
    if(g.vic&&r.actors?.find(a=>a.name==="Vic")?.down){r.game=null;r.result="Match interrupted";return;}
    if(g.type==="floor"){
      r.x+=((floorSpot.x+(g.step||0)*.43)-r.x)*(1-Math.exp(-10*dt));
      if(g.age>=beatTime){g.beat++;g.age-=beatTime;g.step=0;g.pressed=false;g.feedback="";if(g.beat===8)finish(r,g);}return;
    }
    if(g.phase==="aim")return;
    if(g.phase==="vic"){
      if(g.age<1.4)return;
      // Play a free lane, or bump the best red puck when it is close enough to the end.
      const red=g.pucks.filter(p=>!p.vic&&p.z>=3.94&&p.z<=5.05).sort((a,b)=>b.z-a.z)[0];
      const lanes=[-.48,0,.48],lane=lanes.find(x=>g.pucks.every(p=>p.z>5.05||Math.abs(p.x-x)>.24));
      const x=red?red.x:lane??lanes[1],pace=red?4.72:Math.sqrt(2*2.04*(3.82+Math.random()*.79));
      g.pucks.push({vic:true,x:x+(Math.random()-.5)*.085,z:0,speed:pace,points:0});g.phase="slide";
    }
    for(const p of g.pucks){
      if(!p.speed)continue;
      p.z+=p.speed*dt;p.speed=p.z>5.05?0:Math.max(0,p.speed-2.04*dt);
      for(const other of g.pucks){
        if(p===other||other.z<=p.z||other.z>5.05||p.speed<=other.speed||Math.hypot(p.x-other.x,p.z-other.z)>.22)continue;
        const transfer=(p.speed-other.speed)*.78;p.speed-=transfer;other.speed+=transfer;
      }
    }
    if(g.pucks.some(p=>p.speed>0))return;
    const p=g.pucks.at(-1);
    for(const disk of g.pucks)disk.points=disk.z>5.05?0:disk.z>=4.62?3:disk.z>=3.94?2:disk.z>=3.12?1:0;
    g.score=g.pucks.reduce((n,disk)=>n+(disk.vic?0:disk.points),0);
    g.house=g.pucks.reduce((n,disk)=>n+(disk.vic?disk.points:0),0);
    g.feedback=p.z>5.05?"Over the end":p.points?String(p.points)+" on the board":"Short";
    if(g.pucks.length===(g.vic?6:3)){finish(r,g);return;}
    g.phase=g.vic&&!p.vic?"vic":"aim";g.age=0;
  }
  function prompt(r,head){
    if(!r.game&&action(r)==="photo-wall")return ["F","Look at Sol’s portrait wall"];
    const g=r.game;
    if(!g){
      const a=action(r);
      if(a==="june"){const n=best("duet-"+head.index);return ["F","June · Dance the two-step"+(n?" · Best "+n+"/18":"")];}
      if(a==="vic"){const wins=best("vic-wins");return ["F",labels.vic+(wins?" · "+wins+" won":"")];}
      return a?["F",(r.result&&(a==="floor"||a==="table")?r.result+(r.playedJune?" · House Steps":r.playedVic?" · Play solo":" · Play again"):labels[a])+(a==="records"?" · "+records[head.index].name:"")]:["",r.result||"Shuffleboard in the west lounge · House Steps on the east floor"];
    }
    if(g.type==="duet"){
      if(g.phase==="places")return ["E","June · Come stand on my right. Watch my feet, then do it back. · Leave"];
      const phrase=sets[g.side][g.round],count=(g.count+1)+" of "+phrase.length;
      if(g.phase==="watch")return ["","Watch June · "+(phrase[g.count]<0?"Left":"Right")+" · "+count];
      return ["A / D", "Your turn · "+count+" · "+(g.pressed?g.feedback:g.age/counts[g.side]<.28?"Ready":"Step")+" · E to leave"];
    }
    if(g.type==="floor")return ["A / D",(g.steps[g.beat]<0?"LEFT":"RIGHT")+" · "+(g.pressed?g.feedback:g.age<.31?"Get ready":"Step now")+" · "+(g.beat+1)+"/8 · "+g.score+" pts · E to leave"];
    if(g.vic){
      const board="Red "+g.score+" · Vic "+g.house;
      if(g.phase!=="aim")return ["E",board+" · "+(g.phase==="vic"?"Vic lines up":g.pucks.at(-1)?.vic?"Vic’s blue puck":"Your red puck")+" · Leave match"];
      return ["A / D · F",board+" · Aim "+Math.round(g.aim*10)+" · Power "+Math.round(power(g)*100)+"% · Your puck "+(1+Math.floor(g.pucks.length/2))+"/3"];
    }
    return ["A / D · F",g.phase==="slide"?"Puck sliding…":"Aim "+Math.round(g.aim*10)+" · Power "+Math.round(power(g)*100)+"% · Puck "+(g.pucks.length+1)+"/3"+(g.feedback?" · "+g.feedback:"")+" · E to leave"];
  }
  function position(i,t){
    const beat=t*Math.PI*.92+i*2.2,step=Math.sin(beat*.5+i);
    const turn=i===2?beat+.34*Math.sin(beat*2):i===1?-beat*.78:beat;
    return {x:poles[i]+Math.sin(turn)*.48,z:3+Math.cos(turn)*.48,
      y:(i===1?.90:1.36)+(i===1?.38:.53)*step,yaw:turn+Math.PI/2,pitch:(i===1?.20:.32)*Math.sin(beat*2)};
  }
  function install(model){
    model("heels/shop",g=>{
      g.box(0,-.08,2.18,24,.16,13.7,"#533e49");
      g.box(0,2.15,5.23,10,4.3,.18,"#703748");
      for(const side of [-1,1])g.box(side*6.4,2.15,-4.58,11.2,4.3,.18,"#4d3a47");
      g.box(0,3.39,-4.58,1.60,1.82,.18,"#4d3a47");
      // The open push door frames the curb and the shopfronts across Neon Mile.
      g.box(0,-.055,-5.99,16,.11,3.20,"#b6a997");
      g.box(0,-.08,-7.65,16,.14,.16,"#c3a16b");
      g.box(0,-.16,-10.55,21,.09,5.8,"#525964");
      for(const x of [-4.3,.5,5.3])g.box(x,-.106,-10.55,2.05,.012,.09,"#c9ae71");
      g.box(0,-.047,-14.50,21,.14,2.12,"#ae9d89");
      for(const [x,wall,awning] of [[-5.2,"#ac8073","#885154"],[0,"#cfac87","#4f7779"],[5.2,"#a5aea2","#805b5a"]]){
        g.box(x,2.18,-15.9,5.2,4.36,.7,wall);
        g.box(x,1.33,-15.50,3.9,1.69,.09,"#586a71");
        g.box(x,2.36,-15.28,4.42,.20,.65,awning);
      }
      for(const x of [-11.94,11.94])g.box(x,2.15,2.17,.18,4.3,13.7,"#463341");
      g.box(0,2.15,8.95,24,4.3,.18,"#583b49");g.box(0,4.36,2.18,24,.20,13.7,"#362c39");
      for(const x of [-8.1,8.1]){
        for(const z of [-2,2,6]){g.box(x,4.06,z,3.3,.19,.48,"#9f775f");g.box(x,3.94,z,2.9,.09,.31,"#ffda95");}
        g.box(x,.42,7.88,5.4,.64,.97,"#a9635e");g.box(x,.96,8.28,5.4,.95,.22,"#874e51");
      }
      for(const x of [-10.9,10.9])for(const z of [-1.9,4.9]){
        g.cyl(x,.71,z,.56,.55,.10,10,"#b89170");g.cyl(x,.36,z,.085,.14,.66,8,"#8f7c68");
        g.cyl(x+.13,.86,z,.12,.09,.19,7,"#dfc29c");
      }
      for(const x of [-8,8]){
        g.box(x,2.35,8.79,2.9,1.85,.07,"#bea17d");g.box(x,2.35,8.73,2.69,1.65,.04,x<0?"#4f7479":"#b26561");
        for(let i=0;i<4;i++)g.box(x-.86+i*.53,2.08+.13*i,8.69,.28,.71,.03,"#e9d1ac");
      }
      for(let i=0;i<9;i++)g.box(8+(i-4)*.55,.018,1.4,.54,.035,5.6,i%2?"#b78b68":"#ca9e76");
      for(const x of [6.55,9.45])g.box(x,.043,1.55,.67,.018,.99,"#b55e5d");
      g.box(-8,.89,2.25,2.1,.22,5.85,"#6f534a");g.box(-8,1.02,2.25,1.84,.07,5.68,"#d6ac7a");
      for(const x of [-8.98,-7.02])g.box(x,1.08,2.25,.075,.14,5.84,"#866344");
      for(const [i,z] of [3.12,3.94,4.62].entries()){
        const end=[3.94,4.62,5.05][i];g.box(-8,1.061,(z+end)*.5,1.79,.016,end-z,["#cca676","#c69b70","#b98c67"][i]);
        g.box(-8,1.074,z,1.82,.012,.09,"#764b46");
        for(let j=0;j<=i;j++)g.box(-8+(j-i*.5)*.24,1.077,z+.21,.09,.012,.095,"#604747");
      }
      for(const z of [.1,4.55])g.box(-8,.48,z,1.4,.91,.34,"#735d50");
      g.box(3.3,.9,-4.15,1.12,1.8,.64,"#95554e");g.box(3.3,1.43,-3.8,.91,.56,.08,"#ecc488");
      g.box(-2.45,1.69,-4.37,1.54,1.04,.10,"#a88961");
      for(const [x,y,tint] of [[-2.91,1.78,"#81968a"],[-1.99,1.77,"#887c8a"]]){
        g.box(x,y,-4.30,.37,.45,.02,"#e9d5b1");g.box(x,y+.025,-4.28,.31,.30,.018,tint);
        g.box(x,y+.22,-4.26,.12,.07,.03,"#bf9a6e");
      }
      for(let i=0;i<5;i++)g.box(3.3,.46+i*.13,-3.8,.82,.045,.06,"#bf9975");
      g.box(0,.17,3.33,9.65,.34,3.5,"#92585e");
      g.box(0,.25,1.56,9.65,.05,.05,"#ffb679");
      g.box(0,.012,-1.42,2.5,.02,5.8,"#7c394c");
      for(const x of [-1.16,1.16])g.box(x,.026,-1.43,.04,.014,5.8,"#c18f70");
      for(let j=-8;j<=8;j++)g.cyl(j*.52,.19,1.53,.042,.042,.055,6,"#ffd091");
      for(const x of [-3.95,3.95]){
        g.box(x,.37,-1.0,.59,.19,1.51,"#a06365");
        for(const z of [-1.54,-.46])g.box(x,.17,z,.41,.31,.09,"#9a856d");
      }
      for(let i=-8;i<=8;i++)g.box(i*.55,2.26,5.03,.29,3.9,.18,i%2?"#813c52":"#a95567");
      for(const x of poles){
        // Three swagged hems hang between the brass finials.
        for(let j=-3;j<=3;j++){
          const y=3.86+.38*(j*j/9);
          g.box(x+j*.37,y+.21,4.87,.40,.46,.09,"#582f40");
          g.box(x+j*.37,y-.022,4.81,.38,.034,.06,"#d2a16f");
        }
        g.cyl(x,.40,3,.87,.87,.12,16,"#bd8c68");
        g.cyl(x,2.36,3,.045,.045,3.96,8,"#f9d595");
        g.cyl(x,4.07,3,.33,.15,.22,12,"#e5af6f");
      }
      // Racks of cardboard boxes line the entrance, right down to the size tabs.
      for(const side of [-1,1])for(const y of [.65,1.27,1.89]){
        g.box(side*4.70,y,-1.4,.45,.08,3.1,"#b48c77");
        for(let i=0;i<4;i++){
          const z=-2.48+i*.7;g.box(side*4.61,y+.22,z,.42,.34,.59,i%2?"#ae745e":"#c39571");
          g.box(side*4.385,y+.23,z,.014,.13,.22,"#f2dfb8");
        }
      }
      for(const side of [-1,1])g.box(side*.86,1.28,-4.40,.12,2.56,.18,"#775b4c");
      g.box(0,2.52,-4.40,1.84,.13,.18,"#b99f7c");
    });
    for(const [i,shirt] of uppers.entries()){
      const name="heels/performer"+i,skin=["#ae785b","#815444","#c38d71"][i],cloth=["#544c68","#3b5c67","#66526a"][i];
      model(name+"/body",g=>{
        g.cyl(0,1.21,0,.23,.18,.57,8,shirt);g.box(-.085,1.30,.175,.14,.04,.036,"#f8d89f");
        g.cyl(0,1.64,0,.157,.13,.31,8,skin);g.cyl(0,1.80,-.02,.168,.16,.12,8,cloth);
        g.cyl(0,1.86,-.02,i===1?.22:.155,.12,i===2?.14:.07,9,cloth);
        g.cyl(0,.99,0,.193,.19,.13,8,cloth);g.box(0,1.025,.161,.065,.055,.035,"#eacd92");
      });
      model(name+"/sleeve",g=>g.pole([0,0,0],[0,-.28,0],.075,shirt,7));
      model(name+"/hand",g=>{g.pole([0,0,0],[0,-.25,0],.049,skin,7);g.box(0,-.255,0,.086,.09,.06,skin);});
      model(name+"/leg",g=>g.pole([0,0,0],[0,-.43,0],.088,cloth,7));
      model(name+"/shin",g=>{g.pole([0,0,0],[0,-.39,0],.069,cloth,7);g.box(0,-.39,.064,.145,.095,.255,"#efe3c3");});
    }
  }
  function occupants(room,t){
    room.actors??=poles.map((_,i)=>({role:"local",style:i,stage:true,streetPost:true})).concat(regulars.map(p=>({...p,streetPost:true})));
    const dt=Math.min(.12,Math.max(0,t-(room.lastCast??t)));room.lastCast=t;
    room.actors.forEach((actor,i)=>{
      if(actor.down)return;
      if(i<3){
        const pose=position(i,t),from=actor.rejoin;
        if(from){
          from.time+=dt;const step=Math.min(1,from.time/from.duration),mix=step*step*(3-2*step);
          pose.x=from.x+(pose.x-from.x)*mix;pose.z=from.z+(pose.z-from.z)*mix;
          pose.yaw=from.yaw+Math.atan2(Math.sin(pose.yaw-from.yaw),Math.cos(pose.yaw-from.yaw))*mix;
          if(step===1)actor.rejoin=null;
        }
        Object.assign(actor,pose,{y:.33});
        actor.danceBeat=t*3.1+i*2.09;
      }
      else{
        const home=regulars[i-3],atRail=room.game?.vic&&actor.name==="Vic";
        if(room.game?.type==="duet"&&actor.name==="June")return;
        const tx=atRail?-9.77:home.x,tz=atRail?-1.05:home.z,dx=tx-actor.x,dz=tz-actor.z,d=Math.hypot(dx,dz);
        const step=Math.min(d,dt*1.8);
        if(d>.002){
          const x=actor.x+dx/d*step,z=actor.z+dz/d*step;
          if(clear(x,actor.z,.22))actor.x=x;if(clear(actor.x,z,.22))actor.z=z;
          actor.phase=(actor.phase||0)+step*6;
        }
        actor.stride=d>.08?Math.sin(actor.phase||0):0;
        actor.y=0;actor.yaw=d>.08?Math.atan2(dx,dz):atRail?.87:home.yaw+.13*Math.sin(t*.9+i);
      }
    });return room.actors;
  }
  const restedCast=new WeakMap();
  function stageHeight(x,z){
    if(Math.abs(x)>4.825||z<1.58||z>5.08)return 0;
    const dx=x-Math.max(-1,Math.min(1,Math.round(x/2.6)))*2.6;
    return dx*dx+(z-3)*(z-3)<.87*.87?.46:.34;
  }
  function stageContact(view,parts){
    let lift=-Infinity;
    for(const [key,ox,oy,oz,yaw,pitch,roll] of parts){
      const mesh=view.cpu?.get(key);if(!mesh)continue;
      const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),cr=Math.cos(roll),sr=Math.sin(roll);
      for(let k=0;k<mesh.length;k+=6){
        const x=mesh[k],y=mesh[k+1],z=mesh[k+2],py=y*cp-z*sp,pz=y*sp+z*cp,rx=x*cr-py*sr;
        const floor=stageHeight(ox+rx*cy+pz*sy,oz-rx*sy+pz*cy);
        lift=Math.max(lift,floor-(oy+x*sr+py*cr));
      }
    }
    return Number.isFinite(lift)?lift:0;
  }
  function dancer(view,i,t,p){
    const d=p.down,fall=d?.fall,rise=d?BayStreetAction.rising(d):0;
    const resting=fall?.settled&&!rise,cached=resting&&restedCast.get(d);
    if(cached){for(const row of cached)view.draw(...row);return;}
    const name="heels/performer"+i,beat=d?(p.danceBeat??i):t*3.1+i*2.09,sway=Math.sin(beat);
    const tilt=d?BayStreetAction.tilt(p):0,bank=(fall?.roll||0)*(1-rise)+.045*sway;
    const base=stageHeight(p.x,p.z)+.027*(1-Math.cos(beat*2)),sn=Math.sin(p.yaw),cs=Math.cos(p.yaw);
    const rows=d?[]:null;
    function part(id,x,y,z,pitch,roll){
      const row=[name+"/"+id,p.x+x*cs+z*sn,base+y,p.z+z*cs-x*sn,p.yaw,pitch,roll];
      if(rows)rows.push(row);else view.draw(...row);
    }
    // Rotate the joint with the torso, then attach the next mesh to the
    // actual end of its parent segment in the renderer's pitch/roll order.
    function limb(upper,lower,x,y,length,pitch,spread,bend,twist){
      const h=y*Math.cos(tilt),ax=x*Math.cos(bank)-h*Math.sin(bank),ay=x*Math.sin(bank)+h*Math.cos(bank),az=y*Math.sin(tilt);
      pitch+=tilt;spread+=bank;
      part(upper,ax,ay,az,pitch,spread);
      const down=length*Math.cos(pitch);
      part(lower,ax+down*Math.sin(spread),ay-down*Math.cos(spread),az-length*Math.sin(pitch),pitch+bend,spread+twist);
    }
    part("body",0,0,0,tilt,bank);
    const blend=fall?Math.min(1,d.age/.18)*(1-rise):0;
    for(const s of [-1,1]){
      const hip=s*sway*.36,arm=.64+s*.4*sway,spread=s*(.48+.29*Math.cos(beat+.6));
      const legKick=fall?(fall.joints[s<0?2:3]-.24)*.68:hip,armKick=fall?fall.joints[s<0?0:1]:arm;
      limb("leg","shin",s*.105,.91,.43,hip+(legKick-hip)*blend,0,-.50*Math.max(0,-s*sway),0);
      limb("sleeve","hand",s*.197,1.44,.28,arm+(armKick-arm)*blend,spread,-1.08,s*.12);
    }
    if(rows){
      const offset=stageContact(view,rows)+(fall?.lift||0)+.002;
      for(const row of rows){row[2]+=offset;view.draw(...row);}
      if(resting&&view.cpu?.has(name+"/body"))restedCast.set(d,rows);
    }
  }
  function draw(view,model,t,room={},drawFallen,drawPartner,print){
    install(model);view.draw("heels/shop");
    if(print){
      const {lead,cut,look,pose}=print,shirt=BayCourtPlayers.kitColors[look]||(lead==="frankie"?"#4a586e":"#368f86");
      const name="heels/print/"+[lead,cut,shirt,pose].join("/");
      model(name,g=>{
        const paper=(x,y,z,w,h,color)=>g.quad([x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z],color);
        const shift=pose===1?.024:0;
        paper(0,0,0,.37,.43,"#efdfbd");paper(0,.022,.001,.33,.32,"#638074");
        paper(0,-.073,.002,.23,.13,shirt);paper(shift,.028,.003,.097,.12,lead==="frankie"?"#ba8467":"#b58062");
        paper(shift,.086,.004,.11,cut===1?.060:.046,cut===2?"#a65f3b":"#453837");
        if(pose===2)paper(.10,.016,.005,.033,.071,"#ba8467");
        paper(0,.21,.006,.10,.05,"#bd9a6e");
      });
      view.draw(name,-2.44,1.60,-4.28);
    }
    leaf(model);view.draw("heels/swing-door",-.80,0,innerSill,-swing);occupants(room,t).forEach((a,i)=>{
      if(i<3){dancer(view,i,t,a);return;}
      if(a.down&&drawFallen){drawFallen(a);return;}
      if(a.name==="June"&&room.game?.type==="duet"&&drawPartner){drawPartner(a,t);return;}
      const key="heels/regular-"+i;model(key,g=>buildBayPerson(g,...a.colors,0,a.role,0));
      const tilt=a.down?BayStreetAction.tilt(a):0;
      view.draw(key,a.x,(a.down?.fall?.lift||0)+.18*Math.sin(tilt),a.z,a.yaw,tilt,a.down?.fall?.roll||0);
    });
    const game=room.game;
    if(game?.type==="duet"){
      stepPrints(game,(x,z,s,ink)=>{
        const key="heels/sole-"+ink;model(key,g=>{
          const color={brass:"#ffd68d",mint:"#a0dec7",wax:"#977153"}[ink];
          g.box(0,.002,.085,.108,.008,.078,color);g.cyl(0,.002,-.056,.083,.083,.008,8,color);
        });view.draw(key,x,.045,z,s*-.21);
      });
      if(drawPartner)drawPartner(null,t);
    }
    if(game?.type==="table"){
      model("heels/puck",g=>g.cyl(0,0,0,.11,.115,.073,10,"#8b3e43"));
      if(game.vic)model("heels/blue-puck",g=>g.cyl(0,0,0,.11,.115,.073,10,"#458dad"));
      for(const p of game.pucks)if(p.z<=5.05)view.draw(p.vic?"heels/blue-puck":"heels/puck",-8+p.x,1.111,p.z);
    }else if(game?.type==="floor"){
      model("heels/step-light",g=>g.box(0,0,0,.84,.035,1.05,"#ffe19b"));
      view.draw("heels/step-light",8+game.steps[game.beat]*1.36,.062,3.15);
    }
  }
  function map(c,r,t,playerLook){
    const w=c.canvas.width,h=c.canvas.height,duet=r.game?.type==="duet",scale=duet?Math.min(w/5.9,h/3.8):Math.min(w/25,h/15);
    const centerX=duet?(r.x+(r.actors?.find(a=>a.name==="June")?.x??marks[1].x))*.5:0,centerZ=duet?r.z:2.15;
    c.fillStyle="#342b34";c.fillRect(0,0,w,h);c.save();c.translate(w/2-centerX*scale,h/2+centerZ*scale);c.scale(scale,-scale);
    c.fillStyle="#784b51";c.fillRect(-11.9,-4.5,23.8,13.4);c.fillStyle="#ae6b70";c.fillRect(-4.8,1.55,9.6,3.55);
    c.fillStyle="#5e4147";for(let z=-4.3;z<8.65;z+=.58)c.fillRect(-11.85,z,23.7,.028);
    c.fillStyle="#874954";c.fillRect(-1.26,-4.47,2.52,5.85);
    c.fillStyle="#d1aa79";for(const x of [-1.23,1.18])c.fillRect(x,-4.47,.05,5.85);
    c.fillStyle="#b3a58b";c.fillRect(-.8,innerSill-.33,1.6,.33);
    doorMap(c,-.8,innerSill,1,swing);
    c.fillStyle="#c6aa83";c.fillRect(-3.22,-4.42,1.54,.17);
    c.fillRect(-4.8,1.54,9.6,.09);for(let i=0;i<18;i++){c.fillStyle=i%2?"#8b4758":"#773d50";c.fillRect(-4.82+i*.54,4.69,.54,.44);}
    c.fillStyle="#c09872";c.fillRect(5.5,-1.4,5,5.6);c.fillRect(-9.02,-.65,2.04,5.8);
    c.fillStyle="#987659";for(let i=0;i<9;i++)c.fillRect(5.55+i*.55,-1.4,.034,5.6);
    for(const x of [6.65,9.35]){c.fillStyle="#a85f5d";c.fillRect(x-.33,2.65,.66,.98);}
    c.fillStyle="#684d45";for(const x of [-9.02,-7.02])c.fillRect(x,-.65,.065,5.8);
    for(const [i,z] of [3.12,3.94,4.62].entries()){
      c.fillStyle=["#cca676","#c69b70","#b98c67"][i];c.fillRect(-8.90,z,1.80,[3.94,4.62,5.05][i]-z);
      c.fillStyle="#764b46";c.fillRect(-8.94,z,1.88,.09);
      for(let j=0;j<=i;j++)c.fillRect(-8.045+(j-i*.5)*.24,z+.16,.09,.095);
    }
    c.fillRect(2.75,-4.5,1.1,.7);
    for(const x of [-8.1,8.1]){
      c.fillStyle="#925653";c.fillRect(x-2.7,7.39,5.4,.98);c.fillStyle="#b47968";c.fillRect(x-2.7,8.12,5.4,.22);
      c.fillStyle="#6f4446";for(const dx of [-1.35,0,1.35])c.fillRect(x+dx,7.39,.05,.75);
    }
    for(const x of [-10.9,10.9])for(const z of [-1.9,4.9]){c.fillStyle="#be9b7a";c.beginPath();c.arc(x,z,.55,0,Math.PI*2);c.fill();c.fillStyle="#e9d2ae";c.fillRect(x+.05,z-.08,.17,.17);}
    c.fillStyle="#d3a775";c.fillRect(-.73,-4.51,1.46,.13);c.fillRect(2.79,-4.12,1.02,.22);
    const cast=occupants(r,t);
    if(duet)stepPrints(r.game,(x,z,side,ink)=>{
      c.save();c.translate(x,z);c.rotate(side*.21);c.fillStyle={wax:"#977153",mint:"#a0dec7",brass:"#ffd68d"}[ink];
      c.fillRect(-.054,.046,.108,.078);c.beginPath();c.ellipse(0,-.056,.083,.083,0,0,2*Math.PI);c.fill();c.restore();
    });
    function person(a,skin,shirt,pants,hair){
      c.save();c.translate(a.x,a.z);c.scale(1,-1);
      BayMapPeople.draw(c,{yaw:a.yaw,stride:a.stride,down:a.down,skin,shirt,pants,hair},0,0,1,false);
      c.restore();
    }
    function twoStep(a,look,partner){
      const foot=danceFoot(r.game,partner),side=foot?.side||0;
      c.fillStyle=look[2];for(const s of [-1,1]){
        const outside=Math.max(0,s*side);c.fillRect(a.x+s*(.105+.28*outside)-.065,a.z-.24+.08*outside,.13,.25);
      }
      person({...a,x:a.x+.105*side,yaw:Math.PI,stride:side*.48},...look);
    }
    for(const a of cast.slice(3)){
      if(a.name==="June"&&!a.down&&r.game?.type==="duet")twoStep(a,a.colors,true);else person(a,...a.colors);
    }
    if(r.game?.type==="floor"){c.fillStyle="#ffe19b";c.fillRect(7.58+r.game.steps[r.game.beat]*1.36,2.63,.84,1.05);}
    if(r.game?.type==="table")for(const p of r.game.pucks)if(p.z<=5.05){c.fillStyle=p.vic?"#458dad":"#a34f52";c.beginPath();c.arc(-8+p.x,p.z,.14,0,Math.PI*2);c.fill();}
    for(let i=0;i<3;i++){
      const p=cast[i];c.fillStyle="#dfb378";c.beginPath();c.arc(poles[i],3,.82,0,Math.PI*2);c.fill();
      if(p.down){person(p,["#ae785b","#815444","#c38d71"][i],uppers[i],["#544c68","#3b5c67","#66526a"][i]);continue;}
      c.save();c.translate(p.x,p.z);c.rotate(-p.yaw);
      const swing=Math.sin(t*3.1+i*2.09);
      c.strokeStyle=uppers[i];c.lineWidth=.14;c.beginPath();c.moveTo(-.44,-.1+swing*.18);c.lineTo(-.16,.02);c.lineTo(.16,.02);c.lineTo(.44,-.1-swing*.18);c.stroke();
      c.fillStyle=uppers[i];c.beginPath();c.ellipse(0,0,.245,.164,0,0,2*Math.PI);c.fill();
      c.fillStyle=["#684c47","#514548","#77584e"][i];c.beginPath();c.arc(0,.026,.143,0,2*Math.PI);c.fill();
      c.restore();
    }
    if(playerLook){
      if(r.game?.type==="duet")twoStep(r,playerLook,false);
      else person({...r,stride:r.bob>.004?Math.sin(r.stride):0},...playerLook);
    }else{c.fillStyle="#aef0d7";c.beginPath();c.arc(r.x,r.z,.24,0,Math.PI*2);c.fill();}
    c.restore();
  }
  // Scott Joplin, Maple Leaf Rag. U.S. Marine Band, 1906. Public-domain recording.
  const records=[
    {name:"Funkorama",artist:"Kevin MacLeod",file:"funkorama.mp3",duration:201.456},
    {name:"Funky Chunk",artist:"Kevin MacLeod",file:"funky-chunk.mp3",duration:239.020},
    {name:"Maple Leaf Rag",artist:"U.S. Marine Band, 1906",file:"maple-leaf-1906.ogg",duration:114.835}
  ];
  const duration=records.reduce((sum,track)=>sum+track.duration,0),prefix="sundownBay.glovebox.v1.";
  function advance(head,seconds){
    head.offset=(head.offset+seconds)%duration;
    while(head.offset>=records[head.index].duration){
      head.offset-=records[head.index].duration;head.index=(head.index+1)%records.length;
    }
  }
  class Decks{
    constructor(){
      this.clock=0;this.last=null;this.active=new Set();this.heads=new WeakMap();
      this.club={index:0,offset:0,at:0};
    }
    tick(now,running){
      if(this.last!==null&&running)this.clock+=Math.max(0,(now-this.last)/1000);
      this.last=running?now:null;
    }
    floor(){
      advance(this.club,this.clock-this.club.at);this.club.at=this.clock;return this.club;
    }
    forCar(v){
      let head=this.heads.get(v);
      if(!head||head.key!==v.garageKey){
        this.active.delete(v);
        let saved=null;
        if(v.garageKey)try{saved=JSON.parse(localStorage.getItem(prefix+v.garageKey));}catch{}
        const index=Number.isInteger(saved?.index)&&records[saved.index]?saved.index:0;
        const offset=Number.isFinite(saved?.offset)&&saved.offset>=0&&saved.offset<records[index].duration?saved.offset:0;
        const station=["sol","marea","breaker","off"].includes(saved?.station)?saved.station:null;
        head={key:v.garageKey,index,offset,station,at:this.clock,cue:0};
        this.heads.set(v,head);if(station)this.active.add(v);
      }
      if(head.station)advance(head,this.clock-head.at);
      head.at=this.clock;v.archiveRecord=head.station;v.recordIndex=head.index;
      return head;
    }
    write(v){
      const {key,index,offset,station}=this.forCar(v);
      if(key)try{localStorage.setItem(prefix+key,JSON.stringify({index,offset,station}));}catch{}
    }
    change(v,station,index){
      const head=this.forCar(v);
      if(index!==undefined){head.index=index;head.offset=0;head.cue++;}
      head.station=station;
      if(station)this.active.add(v);else this.active.delete(v);
      this.write(v);return head;
    }
    checkpoint(){for(const v of this.active)this.write(v);}
    reload(key,cars){
      if(key!==null&&!key?.startsWith(prefix))return;
      for(const v of cars){
        if(key!==null&&prefix+v.garageKey!==key)continue;
        this.heads.delete(v);this.forCar(v);
      }
    }
    nearest(listener){
      let nearest=null,range=34;
      for(const v of this.active){
        if(!v.upgrades?.subwoofer||v.wrecked)continue;
        const d=Math.hypot(v.x-listener.x,v.z-listener.z);
        if(d<range){range=d;nearest=v;}
      }
      return nearest?{vehicle:nearest,gain:(1-range/34)**2}:null;
    }
  }
  let record=null,source=null,index=-1,cue=0,boost=false,tone=null,deck=null,seek=0;
  function align(){
    if(source&&record.readyState>=1&&Math.abs(record.currentTime-seek)>.03)record.currentTime=seek;
  }
  function music(head,sub=false,distanceGain=1){
    if(!head){if(source){source=null;record.pause();}return;}
    if(!record){
      record=new Audio();record.preload="none";record.volume=.30;
      record.addEventListener("loadedmetadata",align);
      record.addEventListener("playing",align);
    }
    if(sub!==boost){
      boost=sub;
      if(boost&&!tone&&typeof AudioContext!=="undefined"){
        try{deck=new AudioContext();const src=deck.createMediaElementSource(record);tone=deck.createBiquadFilter();
          tone.type="lowshelf";tone.frequency.value=135;src.connect(tone);tone.connect(deck.destination);
        }catch{tone=null;}
      }
      if(tone)tone.gain.value=boost?7:0;
    }
    const volume=(boost?.43:.30)*distanceGain;
    if(Math.abs(record.volume-volume)>.005)record.volume=volume;
    seek=head.offset;
    if(source===head&&index===head.index&&cue===head.cue){
      if(record.readyState>=2&&!record.seeking&&Math.abs(record.currentTime-seek)>.4)align();
      return;
    }
    source=head;cue=head.cue;
    if(index!==head.index){index=head.index;record.src=records[index].file;}
    align();if(deck?.state==="suspended")deck.resume().catch(()=>{});
    record.play().catch(()=>{});
  }
  window.BayHotHeels={door,moveDoor,atSill,outside,facadeMap,streetDoorMap,get swing(){return swing;},clear,draw,map,position,occupants,music,records,Decks,barber,cuts,haircut,action,begin,input,tick,prompt,visit,open,danceFoot};
})();
