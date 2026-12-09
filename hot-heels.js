/* The late show in the old shoe outlet. Coordinates in the shop are in metres. */
(() => {
  "use strict";
  const door={x:87.4,z:-89,yaw:-Math.PI/2,name:"Hot Heels · Live Revue",kind:"shoe-shop"};
  const barber={x:87.4,z:-94.2,yaw:-Math.PI/2,name:"Sol’s Barber Shop",kind:"barber"};
  const hinge={x:88.42,z:door.z+.8},innerSill=-4.42,doorWidth=1.6;
  const roomX=z=>door.z-z,roomZ=x=>innerSill+x-hinge.x;
  const curbSurfaces=[];
  function streetPatch(x1,z1,x2,z2,y,color){
    curbSurfaces.push({x:roomX(z2),z:roomZ(x1),w:z2-z1,d:x2-x1,y:y-.092,color});
  }
  const floorEdge=hinge.x-.25;
  streetPatch(-48,-134,floorEdge,-48,.041,"#46515b");
  for(const [left,right] of [[7,65],[79,floorEdge],[-48,-7]]){
    for(const [south,north] of [[-134,-79],[-65,-48]]){
      streetPatch(left,south,right,north,.081,"#d9c3a9");
      streetPatch(left+2.8,south+2.8,right===floorEdge?right:right-2.8,north-2.8,.092,"#c4b7a3");
    }
  }
  for(let i=-193;i<194;i+=9){
    if([-144,-72,0,72,144].some(axis=>Math.abs(axis-i)<11))continue;
    if(i>=-131&&i<=-51)for(const x of [0,72])streetPatch(x-.07,i-2.25,x+.07,i+2.25,.105,"#e3bc77");
    if(i>=-45&&i<=85)streetPatch(i-2.25,-72.07,i+2.25,-71.93,.105,"#e3bc77");
  }
  function houses(mesh,vertices,range){
    if(!vertices||!range)return;
    for(let i=range[0];i<range[1];i+=6){
      const red=vertices[i+3];
      mesh.vertices.push(roomX(vertices[i+2]),vertices[i+1]-.092,roomZ(vertices[i]),red-2*Math.floor((red+.25)/2),vertices[i+4],vertices[i+5]);
    }
  }
  let swing=0;
  function leafDistance(x,z,angle){
    const dx=x+doorWidth/2,dz=z-innerSill,cs=Math.cos(angle),sn=Math.sin(angle);
    const along=Math.max(0,Math.min(doorWidth,dx*cs+dz*sn));
    return Math.hypot(dx-along*cs,dz-along*sn);
  }
  function walkClear(x,z,r){
    return clear(x,z,r)&&(z>innerSill+doorWidth+r+.06||Math.abs(x)>doorWidth+r||
      leafDistance(x,z,swing)>r+.045);
  }
  function moveDoor(dt,approach,walker){
    const target=approach?3.02:0;
    if(swing===target)return;
    const next=swing+(target-swing)*-Math.expm1(-dt*(approach?8:3.3));
    if(walker&&walker.z<innerSill+doorWidth+.30&&Math.abs(walker.x)<2&&
      leafDistance(walker.x,walker.z,next)<.275&&leafDistance(walker.x,walker.z,next)<leafDistance(walker.x,walker.z,swing))return;
    swing=Math.abs(next-target)<.005?target:next;
  }
  function openPassage(x){
    const jamb=doorWidth/2-.36;
    return swing>1.14&&x<jamb&&x> -jamb+doorWidth*Math.max(0,Math.cos(swing));
  }
  function atSill(p){return p.x>hinge.x-.43&&p.x<hinge.x+.04&&openPassage(roomX(p.z));}
  function leaf(model){
    model("heels/swing-door",g=>{
      // An open vision light lets the street show through the actual leaf.
      for(const x of [.085,1.515])g.box(x,1.14,0,.17,2.28,.09,"#733e50");
      g.box(.8,.47,0,1.26,.94,.09,"#733e50");
      g.box(.8,2.17,0,1.26,.22,.09,"#733e50");
      for(const y of [.94,2.065])g.box(.8,y,0,1.30,.048,.105,"#be9e76");
      g.box(.8,.31,-.05,1.32,.37,.018,"#ac8a69");
      g.box(1.34,1.08,-.095,.09,.36,.10,"#dba978");
      g.box(.80,1.04,.105,1.17,.08,.085,"#e9c184");
      for(const y of [.39,1.99])g.cyl(0,y,0,.047,.047,.19,6,"#b99f7c");
    });
  }
  function outside(list,model,see){
    if(!see(door,68))return;
    leaf(model);list.push(["heels/swing-door",hinge.x,.156,hinge.z,Math.PI/2-swing]);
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
  const arcade={x:18,z:.15}, cups=[[-.73,5.74,50],[.73,5.74,50],[0,5.08,30],[-.73,4.48,20],[.73,4.48,20],[0,3.95,10]];
  const dragLight={x:21,z:-2.9};
  const tossLine={x:18,z:13.2},bottles=[[-.72,2.6,1],[.72,2.6,1],[0,3.55,3]];
  function ringGame(throws=[]){return {type:"rings",throws,aim:0,age:0,flight:0,shot:null};}
  function ringPoint(aim,strength,t){
    return {x:tossLine.x+aim*.24*t,z:tossLine.z+.34+(1.70+1.94*strength)*t,
      y:1.09+2.8*t*(1-t)+.035*t};
  }
  function ringBottle(shot){
    const at=ringPoint(shot.aim,shot.strength,1);
    return bottles.find(([x,z])=>Math.hypot(at.x-tossLine.x-x,at.z-tossLine.z-z)<.135);
  }
  const ringValue=shot=>ringBottle(shot)?.[2]||0;
  const ringScore=g=>g.throws.reduce((points,shot)=>points+ringValue(shot),0);
  function savedRings(g,x,z){
    if(!g||Math.hypot(x-tossLine.x,z-tossLine.z)>.35||!Array.isArray(g.throws)||g.throws.length>4)return null;
    const validAim=a=>Number.isInteger(a)&&inRange(a,-5,5);
    const validShot=s=>s&&validAim(s.aim)&&inRange(s.strength,0,1);
    if(!g.throws.every(validShot)||!validAim(g.aim)||g.shot&&(!validShot(g.shot)||!inRange(g.flight,0,1)))return null;
    return {...ringGame(g.throws.map(({aim,strength})=>({aim,strength}))),aim:g.aim,age:inRange(g.age,0,2)?g.age:0,
      shot:g.shot?{aim:g.shot.aim,strength:g.shot.strength}:null,flight:g.shot?g.flight:0};
  }
  const flyers=[
    {id:"ocean",z:.05,ink:"#315b5f",paper:"#9dcfc7",word:"SURF",number:"13"},
    {id:"luna",z:1.78,ink:"#783a42",paper:"#e3c7a0",word:"LUNA",number:"24"},
    {id:"port",z:3.50,ink:"#4a4a40",paper:"#daa257",word:"DOCK",number:"38"}
  ];
  function raceFlyer(r){
    if(r.x<22.85)return null;
    const paper=flyers.find(p=>Math.abs(p.z-r.z)<.78);
    return paper?BayOnGreen.route(paper.id):null;
  }
  function signalRun(tries=0,score=0){
    return {type:"signal",tries,score,age:0,greenAt:1.25+Math.random()*1.4,reply:"",waiting:true};
  }
  function hitLight(g){
    const ms=Math.round((g.age-g.greenAt)*1000);
    g.reply=ms<0?"Jump start":ms>1000?"Missed the light":ms+" ms";
    g.score+=ms<0?0:Math.max(0,1000-ms);g.tries++;g.waiting=false;g.age=0;
  }
  function rollPoint(g){
    const t=g.phase==="roll"?Math.min(1,g.flight/1.18):0;
    const z=.98+(2.45+2.51*(g.strength||0))*t,h=z<3.94?.63:z<4.36?.63+(z-3.94)*.57:.87+(z-4.36)*.225;
    const bounce=Math.max(0,(t-.58)/.42),drop=Math.max(0,(g.flight-1.18)/.32);
    return {x:arcade.x+g.aim*.245*t,z,y:h+.25*Math.sin(Math.PI*bounce)-.28*Math.min(1,drop)};
  }
  function rollState(g,x,z){
    if(!g||Math.hypot(x-arcade.x,z-arcade.z)>=.4||!Number.isInteger(g.balls)||!inRange(g.balls,0,4)||
      !Number.isInteger(g.score)||!inRange(g.score,0,50*g.balls)||!Number.isInteger(g.aim)||!inRange(g.aim,-4,4)||
      !["aim","roll"].includes(g.phase)||(g.phase==="roll"&&(!inRange(g.flight,0,1.50)||!inRange(g.strength,0,1))))return null;
    return {type:"roll",phase:g.phase,balls:g.balls,score:g.score,aim:g.aim,flight:g.phase==="roll"?g.flight:0,age:0,
      strength:g.phase==="roll"?g.strength:0,last:[0,10,20,30,50].includes(g.last)?g.last:null};
  }
  function guestPose(p){
    if(!p||!inRange(p.x,-11.8,24)||!inRange(p.z,-4.4,20.6)||p.z>8.7&&p.x<12||!inRange(p.yaw,-Math.PI,Math.PI)||!inRange(p.stride,-1,1))return null;
    const high=Number.isInteger(p.high)&&inRange(p.high,0,250)?p.high:0;
    const ringBest=Number.isInteger(p.ringBest)&&inRange(p.ringBest,0,15)?p.ringBest:0;
    return {x:p.x,z:p.z,yaw:p.yaw,stride:p.stride,high,...(p.trustedDance?{trustedDance:true}:{}),roll:rollState(p.roll,p.x,p.z),
      ringBest,rings:savedRings(p.rings,p.x,p.z)};
  }
  const regulars=[
    {name:"June",x:9.98,z:4.45,yaw:-2.42,role:"local",style:2,colors:["#aa795f","#b88859","#504751"]},
    {name:"Vic",x:-10.3,z:2.55,yaw:1.39,role:"local",style:1,colors:["#88604b","#708b8b","#4d515d"]}
  ];
  function clear(x,z,r){
    if(x< -11.8+r||x>24-r||z< -4.4+r)return false;
    if(z>8.7-r){
      if(x<12+r||z>20.6-r)return false;
      if(z<9.10+r&&(x<13.5+r||x>16.5-r))return false;
      return !(Math.abs(x-18)<1.65+r&&z>15.22-r&&z<17.28+r)
        &&!(x>22.68-r&&Math.abs(z-15)<2.35+r)&&!(x<13.89+r&&z>19.45-r);
    }
    if(Math.abs(x-11.94)<.10+r&&(z<.30+r||z>3.72-r))return false;
    if(x>12)return !(Math.abs(x-arcade.x)<1.27+r&&z>.89-r&&z<6.25+r)
      &&!(x>22.76-r&&(z<-.7+r||z>4.18-r))&&!(Math.abs(x-dragLight.x)<.83+r&&z< -3.65+r);
    if(Math.abs(x)<4.94+r&&z>1.45-r)return false;
    if(Math.abs(x+8)<1.02+r&&z>-.65-r&&z<5.15+r)return false;
    if(Math.abs(Math.abs(x)-8.1)<2.7+r&&Math.abs(z-7.88)<.52+r)return false;
    if(Math.hypot(Math.abs(x)-10.9,Math.min(Math.abs(z+1.9),Math.abs(z-4.9)))<.55+r)return false;
    if(Math.abs(x-3.3)<.57+r&&z< -3.95+r)return false;
    return !(Math.abs(Math.abs(x)-4.62)<.31+r&&Math.abs(z+1.4)<1.62+r);
  }
  const labels={exit:"Step back outside",floor:"House Steps · join the dance floor",table:"Play a three-puck shuffleboard end",vic:"Challenge Vic at shuffleboard",records:"Put the next record on",card:"Read the score at the end of the table"};
  function action(r){
    if(r.game)return r.game.type;
    if(Math.hypot(r.x-tossLine.x,r.z-tossLine.z)<1.18)return "rings";
    if(Math.hypot(r.x-arcade.x,r.z-arcade.z)<1.29)return "roll";
    if(Math.hypot(r.x-dragLight.x,r.z-dragLight.z)<1.1)return "signal";
    if(raceFlyer(r))return "race-flyer";
    for(const p of r.actors||[])if(p.name&&!p.down&&Math.hypot(r.x-p.x,r.z-p.z)<1.24)return p.name==="Vic"?"vic":"june";
    if(Math.hypot(r.x+2.45,r.z+3.81)<1.12)return "photo-wall";
    if(Math.hypot(r.x+8,r.z-5.90)<1.15)return "card";
    for(const [id,p] of [["exit",{x:0,z:-4.05}],["records",jukebox],["table",tableSpot],["floor",floorSpot]])
      if(Math.hypot(r.x-p.x,r.z-p.z)<(id==="floor"?2.65:1.38))return id;
    return null;
  }
  function best(id,value=0){
    try{const k="sundownBay.revue."+id,old=Number(localStorage.getItem(k))||0;
      if(value>old)localStorage.setItem(k,String(value));return Math.max(old,value);
    }catch{return value;}
  }
  const railLimit=.83,turnAngle=Math.PI/36,tableKey="sundownBay.revue.lastEnd";
  const inRange=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
  const dots=p=>p.out?0:p.z>=4.62?3:p.z>=3.94?2:p.z>=3.12?1:0;
  function tableState(g,complete=false){
    if(!g||g.type!=="table"||typeof g.vic!=="boolean"||typeof g.id!=="string"||!g.id.length||g.id.length>64||
      !["aim","slide","vic","done"].includes(g.phase)||!inRange(g.aim,-.64,.64)||!Number.isInteger(g.angle)||Math.abs(g.angle)>6||
      !Number.isFinite(g.age)||g.age<0||!Array.isArray(g.pucks))return null;
    const n=g.pucks.length,limit=g.vic?6:3;
    if(n>limit||complete!==(g.phase==="done")||
      (complete?(!g.vic||n!==limit):g.phase==="aim"?n===limit||g.vic&&n%2!==0:
        g.phase==="vic"?!g.vic||n%2!==1:!n))return null;
    const pucks=[];
    for(const [i,p] of g.pucks.entries()){
      if(!p||!!p.vic!==(g.vic&&i%2===1)||!inRange(p.x,-railLimit-.001,railLimit+.001)||
        !inRange(p.z,-.55,5.12)||!inRange(p.speed,-6,6)||!inRange(p.vx,-6,6)||
        !Number.isInteger(p.points)||!inRange(p.points,0,3)||
        (g.phase!=="slide"||p.out)&&(p.vx!==0||p.speed!==0))return null;
      pucks.push({x:p.x,z:p.z,speed:p.speed,vx:p.vx,points:p.points,vic:!!p.vic,bank:!!p.bank,out:!!p.out});
    }
    const reply=g.reply&&inRange(g.reply.x,-railLimit,railLimit)&&inRange(g.reply.speed,1,5.1)
      ?{x:g.reply.x,speed:g.reply.speed}:null;
    if(g.phase==="vic"&&!reply)return null;
    return {type:"table",id:g.id,vic:g.vic,age:g.age,phase:g.phase,aim:g.aim,angle:g.angle,pucks,reply,
      windup:inRange(g.windup,0,.9)?g.windup:0,
      score:pucks.reduce((n,p)=>n+(p.vic?0:p.points),0),house:pucks.reduce((n,p)=>n+(p.vic?p.points:0),0),
      feedback:typeof g.feedback==="string"?g.feedback.slice(0,80):""};
  }
  function readEnd(){
    try{return tableState(JSON.parse(localStorage.getItem(tableKey)),true);}catch{return null;}
  }
  function scoreLine(r){
    const end=r.lastEnd;
    const note=best("rail-three")?"Sol has your red-puck portrait pose.":"Vic wants a red puck off the rail into the three. Sol wants a picture.";
    return (end?"Red "+end.score+" · Vic "+end.house+". ":"")+note;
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
    const table=tableState(r.game?.type==="table"?r.game:r.table);
    const roll=r.game?.type==="roll"?r.game:r.roll;
    const rings=savedRings(r.game?.type==="rings"?r.game:r.rings,r.x,r.z);
    if(rings)v.rings=rings;
    const signal=r.game?.type==="signal"?r.game:r.signal;
    if(signal&&Math.hypot(r.x-dragLight.x,r.z-dragLight.z)<.4&&Number.isInteger(signal.tries)&&inRange(signal.tries,0,2)&&
      Number.isInteger(signal.score)&&inRange(signal.score,0,1000*signal.tries))v.signal={tries:signal.tries,score:signal.score};
    if(roll)v.roll=rollState(roll,r.x,r.z);
    if(table&&!v.duet){
      v.table=table;
      const a=r.actors?.find(a=>a.name==="Vic")||r.thrower;
      if(table.vic&&a&&[a.x,a.z,a.yaw].every(Number.isFinite)&&clear(a.x,a.z,.22))
        v.thrower={x:a.x,z:a.z,yaw:a.yaw};
    }
    return v;
  }
  function open(saved){
    const v=visit(saved),r={kind:"heels",x:0,z:-3.65,yaw:0,pitch:-.04,stride:0,bob:0};
    r.lastEnd=readEnd();r.rollBest=best("arcade-roll");r.ringBest=best("palma-rings");
    if(v){Object.assign(r,{x:v.x,z:v.z,yaw:v.yaw,pitch:v.pitch});if(v.duet){r.game=duet(v.duet.side,v.duet.round,v.duet.bank);r.playedJune=true;}
      else if(v.rings)r.game=v.rings;
      else if(v.roll)r.game=v.roll;
      else if(v.signal)r.game=signalRun(v.signal.tries,v.signal.score);
      else if(v.table){
        r.game=v.table;r.playedVic=v.table.vic;
        if(v.thrower)Object.assign(occupants(r,0).find(a=>a.name==="Vic"),v.thrower);
      }}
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
      const wins=win&&readEnd()?.id!==g.id?best("vic-wins",previousWins+1):previousWins;
      g.phase="done";r.lastEnd=tableState(g,true);
      try{localStorage.setItem(tableKey,JSON.stringify(r.lastEnd));}catch{}
      r.result=(win?"You beat Vic":g.score===g.house?"Draw with Vic":"Vic wins")+" · "+g.score+" to "+g.house+" · "+wins+(wins===1?" win":" wins");
      r.game=null;return;
    }
    r.result=(g.type==="floor"?"House Steps":"Shuffleboard")+" · "+g.score+" points · Best "+best(g.type,g.score);
    r.game=null;
  }
  function begin(r,type,side=0){
    if(type==="rings"){Object.assign(r,tossLine,{yaw:0,pitch:-.08,result:"",game:ringGame()});return;}
    if(type==="signal"){
      Object.assign(r,{...dragLight,yaw:Math.PI,pitch:-.06,result:"",game:signalRun()});return;
    }
    if(type==="roll"){
      Object.assign(r,{x:arcade.x,z:arcade.z,yaw:0,pitch:-.15,result:""});
      r.game={type,phase:"aim",age:0,flight:0,aim:0,balls:0,score:0,last:null};return;
    }
    if(type==="june"){r.game=duet(side);r.result="";r.playedVic=false;r.playedJune=true;return;}
    const floor=type==="floor",p=floor?floorSpot:tableSpot;
    Object.assign(r,{x:p.x,z:p.z,yaw:0,pitch:floor?-.21:-.40,result:"",playedVic:type==="vic",playedJune:false});
    r.game={type:type==="vic"?"table":type,vic:type==="vic",house:0,age:0,beat:0,score:0,feedback:"",pressed:false,phase:"aim",pucks:[],aim:0,
      steps:Array.from({length:8},()=>Math.random()<.5?-1:1)};
    if(!floor){r.game.angle=0;r.game.id=Date.now().toString(36)+"-"+Math.random().toString(36).slice(2);}
  }
  const beatTime=.78;
  function input(r,code){
    const g=r.game;if(!g)return;
    if(code==="KeyE"){r.game=null;r.result="";return;}
    const side=code==="KeyA"||code==="ArrowLeft"?-1:code==="KeyD"||code==="ArrowRight"?1:0;
    if(g.type==="rings"){
      if(g.shot)return;
      if(side)g.aim=Math.max(-5,Math.min(5,g.aim+side));
      if(code==="KeyF"||code==="Space"){g.shot={aim:g.aim,strength:power(g)};g.flight=0;}
    }else if(g.type==="signal"){
      if(g.waiting&&(code==="KeyF"||code==="Space"))hitLight(g);
    }else if(g.type==="roll"){
      if(g.phase!=="aim")return;
      if(side)g.aim=Math.max(-4,Math.min(4,g.aim+side));
      if(code==="KeyF"||code==="Space"){g.strength=power(g);g.phase="roll";g.flight=0;}
    }else if(g.type==="duet"){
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
      if(code==="KeyQ"||code==="KeyC")g.angle=Math.max(-6,Math.min(6,g.angle+(code==="KeyQ"?-1:1)));
      if(code==="KeyF"||code==="Space"){
        const pace=1.2+power(g)*3.55,angle=g.angle*turnAngle;
        g.pucks.push({x:g.aim,z:0,speed:pace*Math.cos(angle),vx:pace*Math.sin(angle),points:0});g.phase="slide";
      }
    }
  }
  function power(g){return 1-Math.abs(g.age%2-1);}
  function slidePucks(pucks,dt){
    for(const p of pucks){
      const speed=Math.hypot(p.vx,p.speed);if(!speed)continue;
      const time=Math.min(dt,speed/2.04),remaining=Math.max(0,speed-2.04*dt),travel=time*(1+remaining/speed)*.5;
      p.x+=p.vx*travel;p.z+=p.speed*travel;
      p.vx*=remaining/speed;p.speed*=remaining/speed;
      if(p.z>5.05||p.z<-.46){p.z=p.z>5.05?5.10:-.50;p.out=true;p.speed=p.vx=0;}
      if(Math.abs(p.x)>railLimit){
        const side=Math.sign(p.x);p.x=side*(2*railLimit-Math.abs(p.x));
        if(side*p.vx>0){p.vx*=-.86;p.bank=true;}
      }
    }
    for(let i=1;i<pucks.length;i++){
      const a=pucks[i];if(a.out)continue;
      for(let j=0;j<i;j++){
        const b=pucks[j];if(b.out)continue;
        const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);if(d>=.22||d<.00001)continue;
        const nx=dx/d,nz=dz/d,closing=(a.vx-b.vx)*nx+(a.speed-b.speed)*nz;
        if(closing<=0)continue;
        const impulse=.78*closing;
        a.vx-=impulse*nx;a.speed-=impulse*nz;b.vx+=impulse*nx;b.speed+=impulse*nz;
      }
    }
  }
  function tick(r,dt){
    const g=r.game;if(!g)return;g.age+=dt;
    if(g.type==="rings"){
      g.age%=2;
      if(g.shot&&(g.flight+=dt)>=1){
        g.throws.push(g.shot);g.shot=null;g.flight=g.age=0;
        if(g.throws.length===5){
          const n=ringScore(g);r.ringBest=best("palma-rings",n);
          r.result="Palma Rings · "+n+"/15 · Best "+r.ringBest;
          if(new Set(g.throws.map(ringBottle).filter(Boolean)).size===bottles.length){
            best("citrus-ribbon",1);r.result+=" · Citrus ribbon! Wear it for Sol’s camera";
          }
          r.game=null;
        }
      }
      return;
    }
    if(g.type==="signal"){
      if(g.waiting&&g.age-g.greenAt>1.1)hitLight(g);
      else if(!g.waiting&&g.age>1){
        if(g.tries===3){r.result="Tree Lights · "+g.score+"/3000 · Best "+best("tree-lights",g.score);r.game=null;}
        else r.game=signalRun(g.tries,g.score);
      }
      return;
    }
    if(g.type==="roll"){
      if(g.phase==="roll"&&(g.flight+=dt)>=1.50){
        const ball=rollPoint(g),cup=cups.find(([x,z])=>Math.hypot(ball.x-arcade.x-x,ball.z-z)<.29);
        g.last=cup?.[2]||0;g.score+=g.last;g.balls++;g.age=0;g.phase="aim";
        if(g.balls===5){r.rollBest=best("arcade-roll",g.score);r.result="Boardwalk Roll · "+g.score+" points · Best "+r.rollBest;r.game=null;}
      }
      return;
    }
    if(g.type==="duet"){duetStep(r,g,dt);return;}
    if(g.vic&&r.actors?.find(a=>a.name==="Vic")?.down){r.game=null;r.result="Match interrupted";return;}
    if(g.type==="floor"){
      r.x+=((floorSpot.x+(g.step||0)*.43)-r.x)*(1-Math.exp(-10*dt));
      if(g.age>=beatTime){g.beat++;g.age-=beatTime;g.step=0;g.pressed=false;g.feedback="";if(g.beat===8)finish(r,g);}return;
    }
    if(g.phase==="aim")return;
    if(g.phase==="vic"){
      const vic=r.actors?.find(a=>a.name==="Vic"),mark={x:-8+g.reply.x-.19,z:-.91};
      if(vic){
        vic.yaw=Math.atan2(mark.x-vic.x,mark.z-vic.z);
        if(!nextMark(vic,mark,dt))return;
        vic.yaw=0;
      }
      g.windup=Math.min(.9,g.windup+dt);
      if(g.windup<.9)return;
      g.pucks.push({vic:true,x:g.reply.x,z:-.34,speed:g.reply.speed,vx:0,points:0});g.phase="slide";
    }
    for(let left=dt;left>1e-8;left-=1/120)slidePucks(g.pucks,Math.min(left,1/120));
    if(g.pucks.some(p=>p.speed||p.vx))return;
    const p=g.pucks.at(-1);
    for(const disk of g.pucks)disk.points=dots(disk);
    g.score=g.pucks.reduce((n,disk)=>n+(disk.vic?0:disk.points),0);
    g.house=g.pucks.reduce((n,disk)=>n+(disk.vic?disk.points:0),0);
    g.feedback=p.out?"Over the end":p.points?(p.bank?"Off the rail · ":"")+String(p.points)+" on the board":"Short";
    if(g.vic&&!p.vic&&p.bank&&p.points===3&&!best("rail-three")){
      best("rail-three",1);g.feedback="Vic · That’s a banked three. Take the red puck to Sol for a picture.";
    }
    if(g.pucks.length===(g.vic?6:3)){finish(r,g);return;}
    g.phase=g.vic&&!p.vic?"vic":"aim";g.age=0;
    if(g.phase==="vic"){
      const red=g.pucks.filter(p=>!p.vic&&p.points>=2).sort((a,b)=>b.z-a.z)[0];
      const lane=[-.48,0,.48].find(x=>g.pucks.every(p=>p.out||Math.abs(p.x-x)>.24));
      const x=(red?.x??lane??0)+(Math.random()-.5)*.085;
      const end=red?4.72**2/(2*2.04):3.82+Math.random()*.79;
      g.reply={x:Math.max(-railLimit,Math.min(railLimit,x)),speed:Math.sqrt(2*2.04*(end+.34))};g.windup=0;
    }else g.reply=null;
  }
  function prompt(r,head,guests=[],cards={}){
    if(!r.game&&action(r)==="photo-wall")return ["F","Look at Sol’s portrait wall"];
    const g=r.game;
    if(!g){
      const a=action(r);
      if(r.z>8.7){
        const player=guests.find(p=>p.rings);
        if(player)return ["",player.name+" at the line · Ring "+(player.rings.throws.length+1)+"/5 · "+ringScore(player.rings)+" points"];
        const leader=guests.reduce((top,p)=>p.ringBest>(top?.ringBest||0)?p:top,null);
        const score=leader?" · "+leader.name+"’s best "+leader.ringBest+"/15":"";
        if(a==="rings")return ["F",(r.result?.startsWith("Palma Rings")?r.result+" · Play again":"Palma Rings · Five rope rings · Best "+r.ringBest+"/15")+score];
        return ["",(r.result?.startsWith("Palma Rings")?r.result:"Palma Rings · Step up to the painted orange line")+score];
      }
      if(a==="race-flyer"){
        const race=raceFlyer(r),time=cards[race.id]?.best;
        return ["F",race.driver+" · "+race.street+" · "+(time?"Your best "+time.toFixed(2)+" s · ":"")+"Mark starting light"];
      }
      if(r.x>13&&Math.hypot(r.x-arcade.x,r.z-arcade.z)<3.8){
        const player=guests.find(p=>p.roll);
        if(player)return ["",player.name+" at the rail · Ball "+(player.roll.balls+1)+"/5 · "+player.roll.score+" points"];
        if(a==="roll"){
          const leader=guests.reduce((top,p)=>p.high>(top?.high||0)?p:top,null);
          const line=r.result?.startsWith("Boardwalk Roll")?r.result:"Boardwalk Roll · Five balls · Best "+(r.rollBest||0);
          return ["F",line+(leader?" · "+leader.name+"’s best "+leader.high:r.result?.startsWith("Boardwalk Roll")?" · Play again":"")];
        }
      }
      if(a==="signal")return ["F",r.result?.startsWith("Tree Lights")?r.result+" · Play again":"Tree Lights · Race the green · Best "+best("tree-lights")];
      if(!a&&r.x>20&&r.z>-.7&&r.z<4.3)return ["","Race flyers between the booths"];
      if(!a&&r.x>11.9)return ["",r.result||"Boardwalk Roll · Tree Lights · Palma Rings through the yard gate"];
      if(a==="june"){const n=best("duet-"+head.index);return ["F","June · Dance the two-step"+(n?" · Best "+n+"/18":"")];}
      if(a==="vic"){const wins=best("vic-wins");return ["F",labels.vic+(wins?" · "+wins+" won":"")+" · Bank a three for Sol"]; }
      return a?["F",(r.result&&(a==="floor"||a==="table")?r.result+(r.playedJune?" · House Steps":r.playedVic?" · Play solo":" · Play again"):labels[a])+(a==="records"?" · "+records[head.index].name:"")]:["",r.result||"Shuffleboard to the left · Dance floor and arcade to the right"];
    }
    if(g.type==="rings"){
      const last=g.throws.at(-1);
      if(g.shot)return ["E","Ring in flight · "+ringScore(g)+" points · Leave"];
      return ["A/D · F","Ring "+(g.throws.length+1)+"/5 · Aim "+(g.aim||"center")+" · Power "+Math.round(power(g)*100)+"%"+(last?" · Last +"+ringValue(last):"")+" · Gold scores 3 · Ring all three for a ribbon"];
    }
    if(g.type==="signal")return ["F",!g.waiting?g.reply+" · "+g.score+" points":
      "Start "+(g.tries+1)+"/3 · "+(g.age>=g.greenAt?"GREEN · Hit it!":"Wait for green")+" · E to leave"];
    if(g.type==="roll"){
      if(g.phase==="roll")return ["E","Ball "+(g.balls+1)+" rolling · "+g.score+" points · Leave"];
      const previous=g.last===null?"":g.last?" · Last +"+g.last:" · Gutter";
      return ["A/D · F","Aim "+(g.aim<0?"left "+-g.aim:g.aim>0?"right "+g.aim:"center")+" · Power "+Math.round(power(g)*100)+"% · Roll "+(g.balls+1)+"/5"+previous+" · E to leave"];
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
      if(g.phase!=="aim")return ["E",g.phase==="vic"&&g.feedback.startsWith("Vic ·")?g.feedback:board+" · "+(g.phase==="vic"?"Vic lines up":g.pucks.at(-1)?.vic?"Vic’s blue puck":"Your red puck")+" · Leave match"];
    }
    if(g.phase==="slide")return ["E","Puck sliding… · Leave"];
    return ["F · Slide","A/D move · Q/C angle "+(g.angle*5)+"° · Power "+Math.round(power(g)*100)+"% · "+
      (g.vic?"Red "+g.score+" · Vic "+g.house:"Puck "+(g.pucks.length+1)+"/3")];
  }
  // Two counts between marks. Each line sets the place on the disc, facing,
  // left and right hand cues, depth of the knee bend, and where to look.
  const danceMarks=[
    [[-.64,-.28,"waist","collar",.03,.23],[.04,.12,"sweep","cheek",.06,-.28],
     [.70,.49,"offer","waist",.13,-.52],[.36,.81,"collar","high",.03,-.65],
     [-.19,1.28,"cheek","rail",.09,-.78],[-.66,1.05,"sweep","rail",.16,-.62],
     [-.93,.29,"high","waist",.03,-.21],[-.88,-.12,"cheek","offer",.06,.28]],
    [[.72,-1.14,"waist","rail",.04,.69],[.41,-1.02,"cheek","rail",.09,.68],
     [.03,-.80,"collar","rail",.22,.56],[-.22,-.62,"offer","rail",.26,.35],
     [-.03,-.44,"reach","collar",.10,.40],[.27,-.09,"cheek","waist",.03,-.24],
     [.66,-.34,"sweep","high",.06,.17],[.82,-.92,"collar","rail",.04,.55]],
    [[-.60,.08,"sweep","waist",.04,-.30],[-.18,.58,"high","collar",.04,-.46],
     [.33,1.49,"high","high",.06,-.67],[.68,2.72,"collar","high",.03,-.71],
     [.95,-2.30,"rail","cheek",.10,.66],[.54,-1.30,"rail","sweep",.17,.71],
     [-.08,-.49,"reach","collar",.05,.43],[-.51,.02,"waist","offer",.08,-.27]]
  ];
  const handCues={waist:[.22,1.04,.09],collar:[.08,1.45,.19],cheek:[.135,1.62,.16],
    high:[.22,1.86,-.025],sweep:[.56,1.39,.13],offer:[.36,1.22,.34],reach:[.23,1.42,.42]};
  function easeDance(u){u=Math.max(0,Math.min(1,u));return u*u*(3-2*u);}
  function mixDance(a,b,q){return a+(b-a)*q;}
  function turnDance(a,b,q){return a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*q;}
  const floorMarks=danceMarks.map((score,i)=>score.map(([arc,facing],j)=>{
    const x=poles[i]+.48*Math.sin(arc),z=3-.48*Math.cos(arc),yaw=Math.PI+facing;
    return [-1,1].map(s=>{
      const width=s*(i===1?.19:.17),toe=.042*s*(j%2?1:-1);
      return [x+width*Math.cos(yaw)+toe*Math.sin(yaw),z-width*Math.sin(yaw)+toe*Math.cos(yaw),yaw+s*.16];
    });
  }));
  function position(i,t){
    const count=t*1.8+[0,1.25,2.5][i],bar=Math.floor(count/2),j=bar%8,next=(j+1)%8,u=count/2-bar;
    const a=danceMarks[i][j],b=danceMarks[i][next],q=easeDance(u);
    const pulse=count*Math.PI,hipBeat=Math.sin(pulse),shoulderBeat=Math.sin(pulse-.7);
    const yaw=Math.PI+turnDance(a[1],b[1],q),cs=Math.cos(yaw),sn=Math.sin(yaw);
    const feet=floorMarks[i][j].map((from,k)=>{
      const to=floorMarks[i][next][k],first=(j+i)%2===k;
      const progress=easeDance((u-(first?.015:.51))/.47);
      return {x:mixDance(from[0],to[0],progress),z:mixDance(from[1],to[1],progress),
        y:.055+[.09,.055,.145][i]*Math.sin(progress*Math.PI)**2,yaw:turnDance(from[2],to[2],progress)};
    });
    const sway=hipBeat*[.073,.044,.055][i],x=(feet[0].x+feet[1].x)/2+sway*cs,z=(feet[0].z+feet[1].z)/2-sway*sn;
    const local=(wx,wz)=>[(wx-x)*cs-(wz-z)*sn,(wx-x)*sn+(wz-z)*cs];
    for(const f of feet){const [lx,lz]=local(f.x,f.z);f.x=lx;f.z=lz;}
    const [railX,railZ]=local(poles[i],3),dip=mixDance(a[4],b[4],q);
    const waistY=-.073-dip-.022*(1-Math.cos(pulse*2));
    const pitch=.035+dip*.57+.074*Math.sin(pulse-.5),roll=-shoulderBeat*[.116,.093,.10][i];
    function hand(cue,side){
      if(cue==="rail")return [railX,1.43+.085*Math.cos(pulse*.5),railZ];
      const [hx,hy,hz]=handCues[cue];
      return [side*hx-(hy-.91)*Math.sin(roll),hy+waistY+.023*Math.sin(pulse+side*.6),hz+(hy-.91)*Math.sin(pitch)];
    }
    const wrists=[-1,1].map((s,k)=>{
      const from=hand(a[k+2],s),to=hand(b[k+2],s),sweep=easeDance((u-.055*k)/(.93-.03*k));
      return from.map((coord,axis)=>mixDance(coord,to[axis],sweep));
    });
    const blink=(t+i*1.39)%(3.87+i*.37);
    return {x,z,y:.46,yaw,pitch,dance:{feet,wrists,waistY,roll,pitch,time:t,
      look:mixDance(a[5],b[5],easeDance(Math.min(1,u*1.17)))+.083*Math.sin(pulse-.86),
      nod:-pitch*.58+.052*Math.cos(pulse-.63),tiltHead:-roll*.64+.055*Math.sin(pulse*.5+i),blink:blink<.125}};
  }
  function install(model){
    model("heels/shop",g=>{
      g.box(0,-.08,2.18,24,.16,13.7,"#533e49");
      g.box(0,2.15,5.23,10,4.3,.18,"#703748");
      for(const side of [-1,1])g.box(side*6.4,2.15,-4.58,11.2,4.3,.18,"#4d3a47");
      g.box(0,3.39,-4.58,1.60,1.82,.18,"#4d3a47");
      g.box(-11.94,2.15,2.17,.18,4.3,13.7,"#463341");
      g.box(11.94,2.15,-2.17,.18,4.3,4.94,"#463341");
      g.box(11.94,2.15,6.37,.18,4.3,5.30,"#463341");
      g.box(11.94,3.62,2.01,.18,1.36,3.42,"#463341");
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
      g.box(-8,1.07,5.20,1.85,.15,.09,"#8c6650");
      for(let i=0;i<6;i++)g.box(-8.68+i*.27,1.15,5.20,.18,.032,.10,i<3?"#a14646":"#457f95");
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
    for(let i=0;i<uppers.length;i++)performerModels(model,i);
  }
  function performerModels(model,i){
      const shirt=uppers[i];
      const name="heels/performer"+i,skin=["#ae785b","#815444","#c38d71"][i],cloth=["#544c68","#3b5c67","#66526a"][i];
      model(name+"/body",g=>{
        g.cyl(0,1.21,0,.23,.18,.57,8,shirt);g.box(-.085,1.30,.175,.14,.04,.036,"#f8d89f");
        g.cyl(0,1.519,-.024,.059,.068,.135,10,skin);
        g.cyl(0,.99,0,.193,.19,.13,8,cloth);g.box(0,1.025,.161,.065,.055,.035,"#eacd92");
      });
      model(name+"/head",g=>BayRevueFaces.head(g,i));
      model(name+"/face",g=>BayRevueFaces.face(g,i));
      model(name+"/sleeve",g=>g.pole([0,0,0],[0,-.28,0],.075,shirt,7));
      model(name+"/hand",g=>{g.pole([0,0,0],[0,-.25,0],.049,skin,7);g.box(0,-.255,0,.086,.09,.06,skin);});
      model(name+"/leg",g=>g.pole([0,0,0],[0,-.43,0],.088,cloth,7));
      model(name+"/shin",g=>g.pole([0,0,0],[0,-.39,0],.069,cloth,7));
      model(name+"/shoe",g=>g.box(0,0,.064,.145,.11,.255,"#efe3c3"));
  }
  function occupants(room,t){
    room.actors??=poles.map((_,i)=>({role:"local",style:i,stage:true,streetPost:true})).concat(regulars.map(p=>({...p,streetPost:true})));
    const dt=Math.min(.12,Math.max(0,t-(room.lastCast??t)));room.lastCast=t;
    const curtain=BayLastDanceCast.curtain(room,t);
    room.actors.forEach((actor,i)=>{
      if(actor.down)return;
      if(i<3){
        if(i===1&&BayLastDanceCast.interior(room,actor,t,dt))return;
        const from=actor.rejoin;
        if(!from&&actor.dance?.time===t)return;
        const pose=position(i,curtain<2.3?room.lastDanceCurtainAt:t-(Number.isFinite(curtain)?2.3:0));
        if(from){
          from.time+=dt;const step=Math.min(1,from.time/from.duration),mix=step*step*(3-2*step);
          pose.x=from.x+(pose.x-from.x)*mix;pose.z=from.z+(pose.z-from.z)*mix;
          pose.yaw=from.yaw+Math.atan2(Math.sin(pose.yaw-from.yaw),Math.cos(pose.yaw-from.yaw))*mix;
          if(step===1)actor.rejoin=null;
        }
        Object.assign(actor,pose,{y:stageHeight(pose.x,pose.z)});
      }
      else{
        const home=regulars[i-3],atRail=room.game?.vic&&actor.name==="Vic";
        if(room.game?.type==="duet"&&actor.name==="June")return;
        if(atRail&&room.game.reply)return;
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
  const contactVerts=new WeakMap();
  function contactPoints(mesh){
    let points=contactVerts.get(mesh);
    if(points)return points;
    points=[];const seen=new Set();
    for(let k=0;k<mesh.length;k+=6){
      const x=mesh[k],y=mesh[k+1],z=mesh[k+2],key=x+","+y+","+z;
      if(!seen.has(key)){seen.add(key);points.push(x,y,z);}
    }
    contactVerts.set(mesh,points);return points;
  }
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
      function support(surface){
        const xyz=contactPoints(surface);
        for(let k=0;k<xyz.length;k+=3){
          const x=xyz[k],y=xyz[k+1],z=xyz[k+2],py=y*cp-z*sp,pz=y*sp+z*cp,rx=x*cr-py*sr;
          const floor=stageHeight(ox+rx*cy+pz*sy,oz-rx*sy+pz*cy);
          lift=Math.max(lift,floor-(oy+x*sr+py*cr));
        }
      }
      support(mesh);
      // The curved portrait includes the nose in front of the solid skull.
      const face=key.endsWith("/head")&&view.cpu.get(key.slice(0,-4)+"face");
      if(face)support(face);
    }
    return Number.isFinite(lift)?lift:0;
  }
  // Aim a two-link limb at a planted foot or a wrist mark. The bend guide
  // sends the knees forward and the elbows outward, including during turns.
  function bendDanceLimb(dx,dy,dz,upper,lower,gx,gy,gz){
    const raw=Math.max(.0001,Math.hypot(dx,dy,dz)),reach=Math.min(upper+lower-.0001,Math.max(Math.abs(upper-lower)+.0001,raw));
    const x=dx/raw,y=dy/raw,z=dz/raw,dot=gx*x+gy*y+gz*z;
    gx-=dot*x;gy-=dot*y;gz-=dot*z;
    const along=(upper*upper-lower*lower+reach*reach)/(2*reach);
    const away=Math.sqrt(Math.max(0,upper*upper-along*along))/Math.max(.0001,Math.hypot(gx,gy,gz));
    const ex=x*along+gx*away,ey=y*along+gy*away,ez=z*along+gz*away;
    return [-Math.atan2(ez,Math.hypot(ex,ey)),Math.atan2(ex,-ey),
      -Math.atan2(z*reach-ez,Math.hypot(x*reach-ex,y*reach-ey)),Math.atan2(x*reach-ex,ey-y*reach)];
  }
  function dancer(view,i,t,p){
    const d=p.down,fall=d?.fall,rise=d?BayStreetAction.rising(d):0,blend=fall?Math.min(1,d.age/.18)*(1-rise):0;
    const phrase=p.dance||position(i,t).dance,name="heels/performer"+i,head=name+"/head";
    const closed=d?.dead||fall&&blend>.7||phrase.blink;
    function paint(row){
      view.draw(...row);
      if(row[0]===head)view.drawPrint?.(name+"/face",BayRevueFaces.texture(i,closed),0,...row.slice(1));
    }
    const resting=fall?.settled&&!rise,cached=resting&&restedCast.get(d);
    if(cached&&cached.revision===fall.revision){for(const row of cached.rows)paint(row);return;}
    const tilt=(d?BayStreetAction.tilt(p):0)+phrase.pitch*(1-blend),bank=(fall?.roll||0)*(1-rise)+phrase.roll*(1-blend);
    const base=p.curtainWalk||p.outside?p.y:stageHeight(p.x,p.z),sn=Math.sin(p.yaw),cs=Math.cos(p.yaw),rows=d?[]:null;
    function part(id,at,pitch,roll,yaw=p.yaw){
      const row=[name+"/"+id,p.x+at[0]*cs+at[2]*sn,base+at[1],p.z+at[2]*cs-at[0]*sn,yaw,pitch,roll];
      if(rows)rows.push(row);else paint(row);
    }
    function joint(x,height,pitch,roll){
      const dy=height-.91,h=dy*Math.cos(pitch);
      return [x*Math.cos(roll)-h*Math.sin(roll),.91+phrase.waistY+x*Math.sin(roll)+h*Math.cos(roll),dy*Math.sin(pitch)];
    }
    function end(at,length,pitch,roll){
      const down=length*Math.cos(pitch);
      return [at[0]+down*Math.sin(roll),at[1]-down*Math.cos(roll),at[2]-length*Math.sin(pitch)];
    }
    part("body",joint(0,0,tilt,bank),tilt,bank);
    part("head",joint(0,1.57,tilt,bank),tilt+phrase.nod*(1-blend),bank+phrase.tiltHead*(1-blend),p.yaw+phrase.look*(1-blend));
    for(let k=0;k<2;k++){
      const side=k*2-1,foot=phrase.feet[k];
      for(const leg of [true,false]){
        const x=side*(leg?.105:.197),h=leg?.91:1.44,at=joint(x,h,tilt,bank);
        const aim=fall?joint(x,h,phrase.pitch,phrase.roll):at;
        const upper=leg?.43:.28,lower=leg?.39:.25,to=leg?[foot.x,foot.y,foot.z]:phrase.wrists[k];
        let [upPitch,upRoll,lowPitch,lowRoll]=bendDanceLimb(to[0]-aim[0],to[1]-aim[1],to[2]-aim[2],upper,lower,side*(leg?.11:1),leg?0:-.3,leg?1:-.55);
        if(fall){
          const kick=fall.joints[leg?k+2:k];
          upPitch=turnDance(upPitch,tilt+kick,blend);upRoll=turnDance(upRoll,bank+side*(leg?.15:.58),blend);
          lowPitch=turnDance(lowPitch,tilt+kick+(leg?.48:-.97),blend);lowRoll=turnDance(lowRoll,upRoll,blend);
        }
        part(leg?"leg":"sleeve",at,upPitch,upRoll);
        const mid=end(at,upper,upPitch,upRoll);
        part(leg?"shin":"hand",mid,lowPitch,lowRoll);
        if(leg)part("shoe",end(mid,lower,lowPitch,lowRoll),lowPitch*blend,lowRoll*blend,turnDance(foot.yaw,p.yaw,blend));
      }
    }
    if(rows){
      const offset=stageContact(view,rows)+(fall?.lift||0)+.002;
      for(const row of rows){row[2]+=offset;paint(row);}
      if(resting&&view.cpu?.has(name+"/body"))restedCast.set(d,{rows,revision:fall.revision});
    }
  }
  const vicRigs=new WeakMap();
  function drawVic(view,t,g,a){
    let rig=vicRigs.get(view);
    if(!rig){
      rig={mesh:new BayPlayerMesh(a.colors,"local"),motion:new BayPlayerMotion(),frame:-1};
      vicRigs.set(view,rig);view.add("heels/vic-shooting",rig.mesh,true);
    }
    const frame=Math.floor(t*30),release=g.phase==="slide"?1:g.windup/.9;
    if(rig.frame!==frame){
      const reach=Math.min(1,release*release);
      rig.motion.console={amount:.78*reach,left:{x:-.31,y:1.12,z:.39,weight:.75*reach},
        right:{x:.19,y:1.15,z:.21+.36*reach,weight:reach}};
      rig.motion.step(1/30,0,0);if(rig.mesh.update(rig.motion,true))view.updateAnimated("heels/vic-shooting");rig.frame=frame;
    }
    view.draw("heels/vic-shooting",a.x,0,a.z,a.yaw);
  }
  function draw(view,model,t,room={},drawFallen,drawPartner,print,guests=[]){
    install(model);view.draw("heels/shop");
    model("heels/penny-arcade",g=>{
      g.box(18,-.08,2.18,12.16,.16,13.7,"#486462");g.box(18,4.36,2.18,12.16,.20,13.7,"#38383c");
      g.box(18,2.15,-4.58,12.2,4.3,.18,"#83614e");
      g.box(12.7,2.15,8.95,1.6,4.3,.18,"#83614e");g.box(20.3,2.15,8.95,7.6,4.3,.18,"#83614e");
      g.box(15,3.62,8.95,3,1.36,.18,"#83614e");
      BayCutArt.signText(g,"YARD",.075,"#f1bf74",(u,v)=>[15+u,3.35+v,8.845]);
      g.box(24.1,2.15,2.18,.18,4.3,13.7,"#725c51");
      for(const x of [14,18,22]){g.box(x,3.93,2.8,1.42,.18,.46,"#b58b66");g.box(x,3.81,2.8,1.28,.06,.35,"#ffe5aa");}
      for(const z of [-2.63,6.42]){
        g.box(23.43,.44,z,1.23,.69,3.8,"#b77c62");g.box(23.88,.99,z,.24,.94,3.8,"#a56158");
      }
      g.box(23.99,1.53,1.78,.075,1.43,4.94,"#947852");
      for(const {z,paper,ink,word,number} of flyers){
        g.box(23.94,1.52,z,.052,1.10,1.16,paper);
        const print=(label,y,size)=>BayCutArt.signText(g,label,size,ink,(u,v)=>[23.905,y+v,z-u]);
        print(word,1.85,.032);print(number,1.48,.068);
        g.box(23.90,1.07,z,.026,.045,.98,ink);
        for(const d of [-.43,-.26,-.09,.08,.25,.42])g.box(23.93,.924,z+d,.048,.16,.142,paper);
        g.box(23.89,2.055,z,.035,.045,.052,"#9e5143");
      }
      g.box(18,.29,3.55,2.53,.58,5.30,"#98664d");
      g.box(18,.59,2.44,2.30,.08,3.11,"#d7ac75");
      const stairs=[[3.94,.63],[4.36,.87],[6.22,1.29]];
      for(let i=1;i<stairs.length;i++){const [a,h]=stairs[i-1],[b,k]=stairs[i];g.quad([16.85,h,a],[16.85,k,b],[19.15,k,b],[19.15,h,a],"#c38961");}
      for(const x of [16.78,19.22]){g.box(x,.70,3.55,.11,.31,5.30,"#b8795c");g.pole([x,.82,3.94],[x,1.46,6.2],.061,"#dac099",6);}
      for(const [dx,z,points] of cups){
        const h=z<4?.65:.88+(z-4.36)*.225;
        g.cyl(18+dx,h+.03,z,.32,.32,.095,12,points===50?"#ebbd66":"#d9c8a0");
        g.cyl(18+dx,h+.088,z,.237,.237,.026,12,"#403e3f");
      }
      g.box(18,1.54,6.23,2.54,1.27,.16,"#456966");
      g.box(18,1.63,6.135,2.18,.55,.04,"#e3bc83");
      for(const [i,n] of [1,2,3,2,1].entries())for(let j=0;j<n;j++)g.box(17.24+i*.38,1.52+j*.125,6.103,.18,.079,.018,"#985b4d");
      g.box(18,.018,.42,2.64,.025,.095,"#e3ba78");
      g.box(21,.50,-4.17,1.65,.98,.55,"#a66c54");g.box(21,1.64,-4.26,1.48,1.33,.30,"#385b58");
      g.box(21,.99,-3.98,1.50,.12,.67,"#c0a178");g.cyl(21,1.10,-3.77,.14,.14,.09,10,"#b44f49");
      BayCutArt.signText(g,"TREE LIGHTS",.031,"#e7cea0",(u,v)=>[21-u,2.19+v,-4.10]);
      for(let i=0;i<3;i++)g.box(21,1.35+i*.27,-4.07,.34,.20,.07,"#283d3a");
      for(const side of [-1,1])g.box(11.83,1.50,2.01+side*1.75,.21,3,.12,"#ce9c75");
      g.box(11.82,2.97,2.01,.23,.14,3.63,"#eac58b");
      BayCutArt.signText(g,"ARCADE",.12,"#edc791",(u,v)=>[11.82,3.49+v,2.01-u]);
      BayCutArt.signText(g,"ROLL",.08,"#754a45",(u,v)=>[18+u,1.98+v,6.14]);
    });view.draw("heels/penny-arcade");
    if(room.x>9){
      model("heels/palma-yard",g=>{
        g.box(18,-.083,14.80,12.18,.16,11.9,"#a5816b");
        for(const x of [11.92,24.08])g.box(x,1.64,14.8,.16,3.28,11.9,"#846a60");
        g.box(18,1.64,20.72,12.18,3.28,.16,"#806657");
        for(const x of [12.16,23.82])for(const z of [9.2,14.8,20.48])g.box(x,1.81,z,.16,3.62,.16,"#50635b");
        for(const z of [11.3,18.95]){
          const point=i=>[12.03+i*1.49,3.44-.37*Math.sin(i*Math.PI/8),z];
          for(let i=1;i<=8;i++){g.pole(point(i-1),point(i),.025,"#474b49",4);
            const [x,y]=point(i);g.cyl(x,y-.10,z,.081,.048,.15,6,i%2?"#f6c271":"#d9dfba");}
        }
        g.box(23.39,.42,15,1.38,.74,4.68,"#6c8176");g.box(23.92,.96,15,.22,.68,4.68,"#50665d");
        g.box(18,.019,tossLine.z+.26,2.82,.022,.095,"#ffc879");
        for(const x of [16.82,19.18])g.box(x,.25,16.25,.18,.5,1.82,"#725646");
        g.box(18,.49,16.25,3.30,.16,2.06,"#d0a371");
        for(let i=0;i<7;i++)g.box(16.67+i*.44,.58,16.24,.025,.025,2.02,"#846247");
        for(const [dx,dz,n] of bottles){
          const x=18+dx,z=tossLine.z+dz;
          g.cyl(x,.73,z,.12,.14,.32,8,"#416e5d");g.cyl(x,.92,z,.058,.11,.08,8,"#709180");
          g.cyl(x,1.00,z,.054,.054,.13,8,n===3?"#ffcc6a":"#e9d9b3");
          g.cyl(x,.74,z,.134,.14,.092,8,n===3?"#dba644":"#cb9573");
        }
        // The fruit label fills the old loading wall. Paint all of it into the static yard mesh.
        g.box(18,1.69,20.59,10.8,2.65,.07,"#476955");
        const wall=(x,y,d=0)=>[x,y,20.547-d];
        const ridge=[[12.66,.83],[13.9,1.13],[15.2,.93],[16.4,1.29],[17.4,1.10],[18.8,1.36],[20.3,1.11],[21.5,1.52],[23.34,.98]];
        for(let i=1;i<ridge.length;i++){
          const a=ridge[i-1],b=ridge[i];g.quad(wall(a[0],.40),wall(a[0],a[1]),wall(b[0],b[1]),wall(b[0],.40),"#779077");
        }
        for(let i=0;i<16;i++){
          const orange=j=>wall(14.12+.81*Math.cos(j*Math.PI/8),1.64+.78*Math.sin(j*Math.PI/8),.01);
          g.tri(wall(14.12,1.64,.01),orange(i),orange(i+1),"#e69b50");
        }
        g.quad(wall(14,2.35,.02),wall(14.30,2.72,.02),wall(14.97,2.76,.02),wall(14.61,2.43,.02),"#b9bd83");
        BayCutArt.signText(g,"PALMA",.154,"#ffdd98",(u,v)=>[18+u,2.31+v,20.51]);
        BayCutArt.signText(g,"RINGS",.097,"#fff0ca",(u,v)=>[18+u,1.39+v,20.50]);
        for(const [x,z,tier] of [[12.77,20.01,0],[13.47,20.01,0],[12.79,20.01,1]]){
          const y=tier*.47;g.box(x,y+.24,z,.67,.44,.83,"#855d46");
          for(const h of [.10,.26,.42])g.box(x,y+h,z-.425,.69,.107,.035,"#bf9467");
          for(const side of [-1,1])g.box(x+side*.285,y+.24,z-.45,.075,.45,.028,"#d1a979");
          for(const dx of [-.17,.13])for(const dz of [-.22,.06,.24])g.cyl(x+dx,y+.47,z+dz,.087,.109,.13,7,"#dd914d");
        }
      });view.draw("heels/palma-yard");
      const rings=room.game?.type==="rings"?room.game:guests.find(p=>p.rings)?.rings;
      if(rings){
        model("heels/rope-ring",g=>{for(let i=0;i<12;i++){
          const rim=j=>[.209*Math.cos(j*Math.PI/6),0,.209*Math.sin(j*Math.PI/6)];
          g.pole(rim(i),rim(i+1),.027,i%3?"#f2c981":"#a65d45",5);
        }});
        ringPositions(rings,(x,y,z)=>view.draw("heels/rope-ring",x,y,z));
      }
    }
    const signal=room.game?.type==="signal"?room.game:null;
    if(signal?.waiting){
      const green=signal.age>=signal.greenAt,lamp=green?0:signal.age>.67?1:2;
      const key="heels/tree-lamp-"+lamp;model(key,g=>g.box(0,0,0,.28,.15,.06,["#8bebac","#f6c36c","#dc705a"][lamp]));
      view.draw(key,21,1.35+lamp*.27,-4.01);
    }
    const roll=room.game?.type==="roll"?room.game:guests.find(p=>p.roll)?.roll;
    if(roll){
      const ball=rollPoint(roll);
      model("heels/cork-ball",g=>{g.cyl(0,0,0,.106,.106,.13,10,"#b94f49");g.cyl(0,.085,0,.065,.105,.044,10,"#d68663");});
      view.draw("heels/cork-ball",ball.x,ball.y+.11,ball.z);
    }
    if(print){
      const {lead,cut,look,pose}=print,shirt=BayCourtPlayers.kitColors[look]||(lead==="frankie"?"#4a586e":"#368f86");
      const name="heels/print/"+[lead,cut,shirt,pose].join("/");
      model(name,g=>{
        const paper=(x,y,z,w,h,color)=>g.quad([x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z],color);
        const shift=pose===1?.024:0;
        paper(0,0,0,.37,.43,"#efdfbd");paper(0,.022,.001,.33,.32,"#638074");
        paper(0,-.073,.002,.23,.13,shirt);paper(shift,.028,.003,.097,.12,lead==="frankie"?"#ba8467":"#b58062");
        paper(shift,.086,.004,.11,cut===1?.060:.046,cut===2?"#a65f3b":"#453837");
        if(pose===2||pose===3)paper(.10,.016,.005,.033,.071,"#ba8467");
        if(pose===3){paper(.10,.053,.007,.061,.043,"#a13d3d");paper(.10,.057,.009,.046,.009,"#f2bf77");}
        paper(0,.21,.006,.10,.05,"#bd9a6e");
      });
      view.draw(name,-2.44,1.60,-4.28);
    }
    leaf(model);view.draw("heels/swing-door",-.80,.064,innerSill,-swing);occupants(room,t).forEach((a,i)=>{
      if(a.offStage)return;
      if(i<3){dancer(view,i,t,a);return;}
      if(a.down&&drawFallen){drawFallen(a);return;}
      if(a.name==="June"&&room.game?.type==="duet"&&drawPartner){drawPartner(a,t);return;}
      if(a.name==="Vic"&&room.game?.reply&&view.add){drawVic(view,t,room.game,a);return;}
      const key="heels/regular-"+i;model(key,g=>buildBayPerson(g,...a.colors,0,a.role,0));
      const tilt=a.down?BayStreetAction.tilt(a):0;
      view.draw(key,a.x,(a.down?.fall?.lift||0)+.18*Math.abs(Math.sin(tilt)),a.z,a.yaw,tilt,a.down?.fall?.roll||0);
    });
    BayLastDanceCast.roomArt(view,model,room,t);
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
    const table=game?.type==="table"?game:room.lastEnd;
    if(table){
      model("heels/puck",g=>g.cyl(0,0,0,.11,.115,.073,10,"#8b3e43"));
      if(table.vic)model("heels/blue-puck",g=>g.cyl(0,0,0,.11,.115,.073,10,"#458dad"));
      for(const p of table.pucks)if(!p.out)view.draw(p.vic?"heels/blue-puck":"heels/puck",-8+p.x,1.111,p.z);
      if(table.phase==="vic"&&table.windup>0)view.draw("heels/blue-puck",-8+table.reply.x,1.111,-.70+.36*(table.windup/.9)**2);
      if(table.phase==="aim"){
        model("heels/aim-chalk",g=>{for(const z of [.26,.57,.88])g.box(0,0,z,.037,.012,.16,"#fff0c0");});
        view.draw("heels/aim-chalk",-8+table.aim,1.081,0,table.angle*turnAngle);
        view.draw("heels/puck",-8+table.aim,1.111,0);
      }
    }
    if(game?.type==="floor"){
      model("heels/step-light",g=>g.box(0,0,0,.84,.035,1.05,"#ffe19b"));
      view.draw("heels/step-light",8+game.steps[game.beat]*1.36,.062,3.15);
    }
  }
  function ringPositions(g,draw){
    for(const [i,s] of g.throws.entries()){
      const p=ringPoint(s.aim,s.strength,1);draw(p.x,.616+.008*i,p.z);
    }
    if(g.shot){
      const p=ringPoint(g.shot.aim,g.shot.strength,Math.min(1,g.flight/.80));
      draw(p.x,p.y-.509*Math.max(0,(g.flight-.80)/.20),p.z);
    }else draw(tossLine.x+g.aim*.24,1.09,tossLine.z+.34);
  }
  function map(c,r,t,playerLook,guests=[],drawCurb){
    const w=c.canvas.width,h=c.canvas.height,duet=r.game?.type==="duet",playingTable=r.game?.type==="table";
    const rolling=r.game?.type==="roll",tree=r.game?.type==="signal"?r.game:null;
    let scale=Math.min(w/25,h/15),centerX=Math.min(12,Math.max(0,r.x-5)),centerZ=2.15;
    if(r.game?.type==="rings"){
      scale=Math.min(w/6.4,h/7);centerX=18;centerZ=15.45;
    }else if(r.z>5&&r.x>12){
      centerX=r.x;centerZ=Math.min(16.4,r.z);
    }else if(tree){
      scale=Math.min(w/4.4,h/3.8);centerX=dragLight.x;centerZ=dragLight.z-.83;
    }else if(rolling){
      scale=Math.min(w/7,h/10);centerX=18;centerZ=3;
    }else if(playingTable){
      scale=Math.min(w/6.8,h/8.5);centerX=-8;centerZ=2;
    }else if(duet){
      scale=Math.min(w/5.9,h/3.8);centerX=(r.x+(r.actors?.find(a=>a.name==="June")?.x??marks[1].x))*.5;centerZ=r.z;
    }else if(!r.game&&Math.abs(r.x)<6){
      const near=Math.min(1,Math.max(0,(-r.z-1)/3))*(1-Math.abs(r.x)/6);
      centerZ-=10*near;
    }
    c.fillStyle="#342b34";c.fillRect(0,0,w,h);c.save();c.translate(w/2-centerX*scale,h/2+centerZ*scale);c.scale(scale,-scale);
    if(drawCurb){
      for(const p of curbSurfaces){c.fillStyle=p.color;c.fillRect(p.x,p.z,p.w,p.d);}
      drawCurb(c);
    }
    c.fillStyle="#784b51";c.fillRect(-11.9,-4.5,23.8,13.4);c.fillStyle="#ae6b70";c.fillRect(-4.8,1.55,9.6,3.55);
    c.fillStyle="#486462";c.fillRect(11.9,-4.5,12.2,13.4);
    c.fillStyle="#a5816b";c.fillRect(12,8.9,12,11.8);
    c.strokeStyle="#75594c";c.lineWidth=.14;c.beginPath();c.moveTo(13.5,8.95);c.lineTo(12,8.95);
    c.lineTo(12,20.7);c.lineTo(24,20.7);c.lineTo(24,8.95);c.lineTo(16.5,8.95);c.stroke();
    c.fillStyle="#6c8176";c.fillRect(22.7,12.66,1.30,4.68);
    c.fillStyle="#b68858";c.fillRect(12.42,19.58,1.41,.86);
    c.fillStyle="#e59a53";for(const x of [12.60,12.91,13.31,13.60])for(const z of [19.81,20.14]){
      c.beginPath();c.arc(x,z,.106,0,Math.PI*2);c.fill();
    }
    c.fillStyle="#ffc879";c.fillRect(16.59,tossLine.z+.22,2.82,.095);
    c.fillStyle="#d0a371";c.fillRect(16.35,15.22,3.30,2.06);
    for(const [dx,dz,n] of bottles){
      c.fillStyle="#416e5d";c.beginPath();c.arc(18+dx,tossLine.z+dz,.14,0,Math.PI*2);c.fill();
      c.fillStyle=n===3?"#ffcc6a":"#e9d9b3";c.beginPath();c.arc(18+dx,tossLine.z+dz,.068,0,Math.PI*2);c.fill();
    }
    const rings=r.game?.type==="rings"?r.game:guests.find(p=>p.rings)?.rings;
    if(rings)ringPositions(rings,(x,y,z)=>{c.strokeStyle="#ffda95";c.lineWidth=.055;
      c.beginPath();c.arc(x,z,.209,0,Math.PI*2);c.stroke();});
    c.fillStyle="#d3a77c";c.fillRect(11.85,-4.5,.18,4.8);c.fillRect(11.85,3.72,.18,5.18);
    c.fillStyle="#b77c62";for(const z of [-4.53,4.52])c.fillRect(22.82,z,1.20,3.8);
    c.fillStyle="#947852";c.fillRect(23.77,-.69,.25,4.94);
    for(const {z,paper,ink} of flyers){c.fillStyle=paper;c.fillRect(23.60,z-.55,.25,1.10);c.fillStyle=ink;c.fillRect(23.59,z-.41,.09,.82);}
    c.fillStyle="#98664d";c.fillRect(16.74,.89,2.52,5.36);c.fillStyle="#d7ac75";c.fillRect(16.85,.91,2.30,5.28);
    c.fillStyle="#e3ba78";c.fillRect(16.68,.38,2.64,.095);
    for(const [x,z,points] of cups){c.fillStyle=points===50?"#ebbd66":"#e1d1ae";c.beginPath();c.arc(18+x,z,.32,0,Math.PI*2);c.fill();c.fillStyle="#403e3f";c.beginPath();c.arc(18+x,z,.237,0,Math.PI*2);c.fill();}
    const roll=rolling?r.game:guests.find(p=>p.roll)?.roll;
    if(roll){const b=rollPoint(roll);c.fillStyle="#ac4541";c.beginPath();c.arc(b.x,b.z,.13,0,Math.PI*2);c.fill();}
    c.fillStyle="#b18260";c.fillRect(20.17,-4.45,1.65,.77);
    c.fillStyle="#304846";c.fillRect(20.34,-4.38,1.32,.38);
    const lit=tree?.waiting?(tree.age>=tree.greenAt?2:tree.age>.67?1:0):-1;
    for(let i=0;i<3;i++){
      c.fillStyle=i===lit?["#dc705a","#f6c36c","#8bebac"][i]:"#516260";
      c.beginPath();c.arc(20.56+i*.44,-4.19,.135,0,2*Math.PI);c.fill();
    }
    c.fillStyle="#b24e46";c.beginPath();c.arc(21,-3.84,.125,0,2*Math.PI);c.fill();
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
    c.fillStyle="#815e4a";c.fillRect(-8.85,5.14,1.7,.15);
    for(let i=0;i<6;i++){c.fillStyle=i<3?"#a34f52":"#458dad";c.fillRect(-8.69+i*.248,5.17,.13,.073);}
    c.fillStyle="#764b46";c.fillRect(2.75,-4.5,1.1,.7);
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
    const table=playingTable?r.game:r.lastEnd;
    if(table){
      for(const p of table.pucks)if(!p.out){c.fillStyle=p.vic?"#458dad":"#a34f52";c.beginPath();c.arc(-8+p.x,p.z,.11,0,Math.PI*2);c.fill();}
      if(table.phase==="vic"&&table.windup>0){c.fillStyle="#458dad";c.beginPath();c.arc(-8+table.reply.x,-.70+.36*(table.windup/.9)**2,.11,0,Math.PI*2);c.fill();}
      if(table.phase==="aim"){
        c.save();c.translate(-8+table.aim,0);c.rotate(-table.angle*turnAngle);
        c.fillStyle="#fff0c0";for(const z of [.26,.57,.88])c.fillRect(-.019,z-.08,.038,.16);
        c.fillStyle="#a34f52";c.beginPath();c.arc(0,0,.11,0,Math.PI*2);c.fill();c.restore();
      }
    }
    for(let i=0;i<3;i++){
      const p=cast[i];c.fillStyle="#dfb378";c.beginPath();c.arc(poles[i],3,.82,0,Math.PI*2);c.fill();
      if(p.offStage)continue;
      if(p.down){person(p,["#ae785b","#815444","#c38d71"][i],uppers[i],["#544c68","#3b5c67","#66526a"][i]);continue;}
      c.save();c.translate(p.x,p.z);c.rotate(-p.yaw);
      const phrase=p.dance;
      for(const f of phrase.feet){
        c.save();c.translate(f.x,f.z);c.rotate(p.yaw-f.yaw);c.fillStyle="#efe3c3";
        c.beginPath();c.ellipse(0,.064,.073,.127,0,0,2*Math.PI);c.fill();c.restore();
      }
      for(let k=0;k<2;k++){
        const side=k*2-1,[x,,z]=phrase.wrists[k],elbow=side*.22+x*.33;
        c.lineCap="round";c.strokeStyle=uppers[i];c.lineWidth=.14;
        c.beginPath();c.moveTo(side*.17,.01);c.lineTo(elbow,z*.45-.055);c.stroke();
        c.strokeStyle=["#ae785b","#815444","#c38d71"][i];c.lineWidth=.092;
        c.beginPath();c.moveTo(elbow,z*.45-.055);c.lineTo(x,z);c.stroke();
      }
      c.fillStyle=uppers[i];c.beginPath();c.ellipse(0,0,.245,.164,0,0,2*Math.PI);c.fill();
      c.fillStyle=["#684c47","#514548","#77584e"][i];c.beginPath();c.ellipse(-phrase.roll*.61,.026+phrase.pitch*.60,.143,.13,-phrase.look,0,2*Math.PI);c.fill();
      c.restore();
    }
    BayLastDanceCast.roomMap(c,r);
    for(const p of guests)person(p,...p.colors);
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
  function curbMesh(g){
    for(const {x,z,w,d,y,color} of curbSurfaces)g.quad([x,y,z],[x,y,z+d],[x+w,y,z+d],[x+w,y,z],color);
  }
  function drawNessa(view,model,t,actor){
    performerModels(model,1);actor.outside=true;dancer(view,1,t,actor);
  }
  window.BayHotHeels={door,roomX,roomZ,houses,curbMesh,moveDoor,atSill,openPassage,outside,facadeMap,streetDoorMap,get swing(){return swing;},clear,walkClear,draw,map,drawNessa,position,occupants,music,records,Decks,barber,cuts,haircut,action,raceFlyer,begin,input,tick,prompt,visit,open,guestPose,danceFoot,scoreLine,hasPrizePuck:()=>best("rail-three")>0,hasCitrusRibbon:()=>best("citrus-ribbon")>0};
})();
