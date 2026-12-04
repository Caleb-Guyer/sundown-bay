/* Portside's timing cards follow the car's motion across the ground. */
(() => {
  "use strict";
  const board={x:152,z:641.05,name:"Old Quarry timing board"};
  const street={id:"port",name:"Three Corners",host:"Portside Tire",limit:90,base:150,radius:16,
    gates:[{x:-144,z:0,name:"Freight corner"},{x:-144,z:72,name:"North gate"},{x:-72,z:72,name:"Foundry turn"}]};
  const hill={id:"hill",name:"Chalk on the Cut",host:"Lena Ríos",limit:80,base:170,radius:13,
    gates:[{x:100,z:654,name:"Scales bend"},{x:180,z:703,name:"Crusher elbow"},{x:112,z:739,name:"Weighbridge line",finish:true}]};
  const courses=[street,hill];
  function better(a,b){return !b||a.points>b.points||a.points===b.points&&a.time<b.time;}
  function read(raw){
    const cards={};
    for(const {id} of courses){
      const r=raw?.[id];
      if(r&&Number.isSafeInteger(r.points)&&r.points>0&&r.points<=9999&&Number.isFinite(r.time)&&r.time>0&&r.time<=90&&typeof r.car==="string"){
        const card=cards[id]={points:r.points,time:r.time,car:r.car.slice(0,80),lead:["guest","frankie","romy","jules"].includes(r.lead)?r.lead:"guest"};
        if(typeof r.motor==="string"&&r.motor.length<=80&&r.motor)card.motor=r.motor;
        const count=id==="hill"?2:3;
        if(Array.isArray(r.corners)&&r.corners.length===count&&r.corners.every(p=>Number.isSafeInteger(p)&&p>0&&p<=9999)&&
          Math.min(9999,r.corners.reduce((sum,p)=>sum+p,0))===r.points)card.corners=r.corners.slice();
      }
    }
    return cards;
  }
  function score(run,v,dt){
    const gate=run.gates[run.i],range=Math.hypot(v.x-gate.x,v.z-gate.z);
    if(gate.finish)return range<6&&Math.hypot(v.vx,v.vz)>2?"finish":"";
    if(range>run.course.radius){
      if(!run.inside)return "";
      const points=run.qualified?Math.max(1,Math.round(run.pointsThisTurn)):0;
      run.inside=run.qualified=false;run.slide=run.pointsThisTurn=run.scoredMeters=0;
      if(!points)return "miss";
      run.points+=points;run.lastTurn=points;return "signed";
    }
    run.inside=true;
    const sine=Math.sin(v.yaw),cosine=Math.cos(v.yaw);
    const along=v.vx*sine+v.vz*cosine,across=Math.abs(v.vx*cosine-v.vz*sine);
    const angle=Math.atan2(across,Math.max(.01,along));
    if(along>4.5&&angle>.12&&angle<1.24&&v.slip>.18){
      run.slide+=dt;
      const speed=Math.hypot(along,across),meters=Math.min(speed*dt,Math.max(0,2*run.course.radius-run.scoredMeters));
      run.scoredMeters+=meters;
      run.pointsThisTurn+=meters*(across/speed)*(10+Math.min(18,along))*(1-range/run.course.radius*.5);
      if(run.slide>=.32)run.qualified=true;
    }else if(!run.qualified){run.slide=run.pointsThisTurn=run.scoredMeters=0;}
    return "";
  }
  function cornerCall(course,card,index,points){
    const name=course.gates[index].name,previous=card?.corners?.[index];
    if(previous==null)return name+" · "+points+" pts";
    const change=points-previous;
    return name+" · "+points+" pts · "+(change===0?"Matched your card":Math.abs(change)+(change>0?" up":" down")+" on your card");
  }
  function slip(raw){
    if(!Number.isSafeInteger(raw?.number)||raw.number<1)return null;
    const card=read({hill:raw.card}).hill;if(!card)return null;
    const copy={number:raw.number,card},p=raw.palm;
    if(Number.isFinite(p?.time)&&p.time>0&&p.time<=45&&typeof p.plate==="string"&&p.plate.trim()&&p.plate.length<=24)
      copy.palm={time:p.time,plate:p.plate};
    return copy;
  }
  function matchesCar(copy,vehicle,name){
    if(!copy||copy.palm||!vehicle)return false;
    return copy.card.motor?copy.card.motor===vehicle.garageKey:copy.card.car===name;
  }
  function driver(lead){return BaySecondUnit.names[lead]||({romy:"Romy",jules:"Jules"})[lead]||"Marlin driver";}
  function coach(card){
    if(!card?.corners)return "Quarry base, this is Lena at the Palm clock. The short right at Scales comes first. Let it settle before you set up for the long left at the crusher.";
    const [scales,crusher]=card.corners;
    return scales<crusher?"Scales gave you "+scales+". Get the tail moving before the first chalk dash. You held it for "+crusher+" at the crusher.":
      "You carried "+scales+" through Scales. The crusher paid "+crusher+". Hold that left until you see the second chalk dash.";
  }
  let ink,inkCard,inkNumber,inkStamp;
  function sheet(card,number,palm){
    if(ink&&inkCard===card&&inkNumber===number&&inkStamp===palm)return ink;
    const paper=document.createElement("canvas");paper.width=480;paper.height=palm?296:250;
    const c=paper.getContext?.("2d");if(!c)return null;
    c.fillStyle="#eedeb0";c.fillRect(0,0,480,paper.height);
    c.fillStyle="#e1cb94";c.fillRect(0,0,19,paper.height);c.fillRect(458,0,22,paper.height);
    for(const x of [9,468])for(let y=13;y<paper.height;y+=25){
      c.fillStyle="#7e795e";c.beginPath();c.arc(x,y,3.2,0,Math.PI*2);c.fill();
    }
    const label=(text,x,y,font,color="#273f40",width=410)=>{c.font=font;c.fillStyle=color;c.fillText(text,x,y,width);};
    label("OLD QUARRY",30,45,"bold 37px Georgia");label("HILL CLUB  /  TIMING DESK",31,65,"bold 13px monospace");
    label(number?"No. "+String(number).padStart(4,"0"):"COURSE COPY",325,43,"bold 18px monospace","#9b4537",123);
    c.fillStyle="#547474";c.fillRect(29,75,421,2);
    for(const [i,name] of ["Scales bend","Crusher elbow"].entries()){
      const y=105+i*32;label(name,32,y,"20px Georgia");
      label(card?.corners?card.corners[i]+" pts":"—",331,y,"bold 20px monospace");
      c.fillStyle="#bbac88";c.fillRect(31,y+7,417,1);
    }
    label(card?card.points+" pts    "+card.time.toFixed(1)+" s":"Two judged corners · one finish",32,179,"bold 22px monospace");
    label(card?card.car:"Caleta Switchback  /  Solena Sidewinder",31,205,"16px Georgia","#3c5251",296);
    label(card?driver(card.lead):"Fire Lookout Road",31,230,"14px monospace");
    label("L. Ríos",350,226,"italic 25px Georgia","#305d68",98);
    if(palm){
      c.strokeStyle="#8b4035";c.lineWidth=2;c.strokeRect(29,245,419,38);
      label("PALM  /  FIRST",39,270,"bold 18px monospace","#8b4035",155);
      label(palm.time.toFixed(2)+" s  ·  "+palm.plate,202,270,"bold 18px monospace","#8b4035",235);
    }
    ink=paper;inkCard=card;inkNumber=number;inkStamp=palm;return ink;
  }
  function printFace(g){
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]])g.vertices.push((u-.5)*1.70,1.97-v*.88,.499,u,v,0);
  }
  window.BayDriftCard={board,street,hill,courses,read,better,score,cornerCall,slip,matchesCar,driver,coach,sheet,printFace};
})();
