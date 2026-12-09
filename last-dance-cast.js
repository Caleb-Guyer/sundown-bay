/* Nessa's stage exit, pickup performance and the print in Cine Luna's lobby. */
(() => {
  "use strict";
  const rail={x:0,z:1.04},service={x:10.45,z:-3.80},front={x:0,z:-3.78};
  const colors=["#87583f","#e3bd64","#3b5c67"];
  const clamp=n=>Math.max(0,Math.min(1,n));
  const ease=n=>{n=clamp(n);return n*n*(3-2*n);};
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const nearRail=r=>dist(r,rail)<1.65;
  const nearService=r=>dist(r,service)<1.25;
  const nearRoomDoor=(r,exit)=>exit==="alley"?nearService(r):dist(r,front)<1.32;
  function walking(t,stride=0,offer=0,seated=0,yaw=0){
    const swing=Math.sin(t*7)*stride;
    return {time:t,waistY:-.05-.62*seated,look:.045*Math.sin(t*1.3),pitch:.04+seated*.08,roll:.015*swing,
      nod:.02*Math.cos(t*2.3),tiltHead:-.06*offer,blink:t%4.2<.12,
      feet:[-1,1].map(s=>({x:s*.105,z:.18*s*swing+.27*seated,y:.057+.065*Math.max(0,s*swing),yaw})),
      wrists:[[-.23,.99+.045*swing,.035+.17*swing],[.225-.14*offer,1.01+.26*offer,.05+.42*offer-.16*swing]]};
  }
  function interior(r,a,t,dt){
    const state=r.lastDanceStage;
    if(!state){delete a.offStage;delete a.curtainWalk;return false;}
    if(state==="away"){a.offStage=true;return true;}
    a.offStage=false;
    const handing=Number.isFinite(r.lastDanceHandoff)?t-r.lastDanceHandoff:Infinity;
    const take=state==="encore"||handing>=0&&handing<1.1;
    const exit=r.lastDanceExit,goDoor=!take&&!!exit;
    let target=take?{x:0,z:1.72}:goDoor?(exit==="alley"?service:front):{x:.45,z:.8};
    if(goDoor&&exit==="alley"&&a.z>-.55&&a.x<4.95)target={x:Math.min(3,a.x+.48),z:-.68};
    if(goDoor&&exit==="alley"&&a.x<5.16&&a.z> -3.46&&target===service)target={x:Math.min(3,a.x+.3),z:-3.56};
    const dx=target.x-(a.x||0),dz=target.z-(a.z??2.5),d=Math.hypot(dx,dz),step=Math.min(d,dt*2.2);
    if(!Number.isFinite(a.x)){a.x=0;a.z=2.52;}
    if(d>.001){a.x+=dx/d*step;a.z+=dz/d*step;}
    const facing=d>.07?Math.atan2(dx,dz):goDoor?Math.PI:Math.atan2(r.x-a.x,r.z-a.z);
    a.yaw=Number.isFinite(a.yaw)?a.yaw+Math.atan2(Math.sin(facing-a.yaw),Math.cos(facing-a.yaw))*Math.min(1,dt*8):facing;
    a.curtainWalk=true;a.y=.34*ease((a.z-1.39)/.38);
    a.keyOffer=take?Math.max(0,1-Math.max(0,handing-.48)*2):0;
    if(state==="encore")a.keyOffer=1;
    a.dance=walking(t,d>.08?1:0,a.keyOffer,0,a.yaw);return true;
  }
  function curtain(r,t){
    if(!r.lastDanceStage){delete r.lastDanceCurtainAt;return Infinity;}
    r.lastDanceCurtainAt??=t;
    return Math.max(0,t-r.lastDanceCurtainAt);
  }
  function recordGain(r,t){
    if(!r.lastDanceStage||r.game||!Number.isFinite(r.lastDanceCurtainAt))return 1;
    const age=t-r.lastDanceCurtainAt;
    return Math.max(1-ease(age/.46),ease((age-2.3)/1.2));
  }
  function roomArt(view,model,r,t){
    model("last-dance/service-door",g=>{
      const x=service.x,z=-4.44;
      for(const sign of [-1,1])g.box(x+sign*.74,1.16,z,.091,2.32,.19,"#b19978");
      g.box(x,2.30,z,1.57,.11,.19,"#b19978");
      g.box(x,1.12,z+.01,1.40,2.22,.10,"#4f615b");
      g.box(x,1.03,z+.089,1.11,.081,.076,"#c2a782");
      g.box(x,.25,z+.062,1.23,.37,.02,"#819088");
      g.box(x,1.71,z+.077,.46,.32,.04,"#293d3e");
      g.box(x,2.59,z,.94,.29,.12,"#284f4a");
      BayCutArt.signText(g,"EXIT",.037,"#deebba",(u,v)=>[x+u,2.59+v,z+.069]);
      BayCutArt.signText(g,"STAGE DOOR",.031,"#f5dab0",(u,v)=>[x+u,1.42+v,z+.074]);
    });
    view.draw("last-dance/service-door");
    if(!r.lastDanceStage)return;
    model("last-dance/house-light",g=>{
      g.cyl(0,0,0,.24,.35,.17,10,"#ffe3a1");g.cyl(0,-.093,0,.23,.18,.045,10,"#fff7cf");
    });
    for(const x of [-3.9,0,3.9])view.draw("last-dance/house-light",x,3.92,.23);
    const a=r.actors?.[1];if(!a?.keyOffer||a.offStage||a.down)return;
    model("last-dance/fob",g=>{
      g.box(0,0,0,.053,.10,.032,"#357791");
      g.box(0,-.09,0,.018,.095,.017,"#ebcb8a");g.box(.01,-.126,0,.027,.018,.02,"#ebcb8a");
    });
    const w=a.dance.wrists[1],at=BayDriving.world(a,w[0],w[2]);
    view.draw("last-dance/fob",at.x,a.y+w[1]-.06,at.z,a.yaw,0,.12*Math.sin(t*2.3));
  }
  function roomMap(c,r){
    const x=service.x;
    c.fillStyle="#5d8375";c.fillRect(x-.78,-4.42,1.56,.22);
    c.fillStyle="#edd6a0";c.fillRect(x-.58,-4.29,1.16,.065);
    if(!r.lastDanceStage)return;
    c.fillStyle="#ffe6a8";for(const p of [-3.9,0,3.9]){c.beginPath();c.arc(p,1.51,.083,0,Math.PI*2);c.fill();}
  }
  function doorAngle(r){
    if(!r)return 0;
    const b=r.phase==="boarding"?r.doorTime:0,q=r.phase==="getaway"?r.dropTime:0;
    if(q>0)return Math.min(ease(q/.35),ease((2.2-q)/.55));
    return Math.min(ease((b-1.32)/.52),ease((2.6-b)/.40));
  }
  let passenger=null;
  function frontRider(r,v){
    if(!r||r.phase!=="getaway"||r.dropTime>.16)return null;
    if(passenger?.revueRide!==r.id)passenger={revueRide:r.id,name:"Nessa Sol",role:"local",colors,seat:1};
    if(!passenger.down){passenger.x=v.x;passenger.z=v.z;passenger.yaw=v.yaw;}
    return passenger;
  }
  // Start at the last point of the door animation. The socket is on the east
  // sidewalk; pass the south end of the turntables to stay clear of the gear.
  function walkToSession(r,shared){
    const site=BayLastDanceStreet,shape=bayCarLayout("coupe"),s=shared&&shape.rearDoor||shape;
    const curb=BayDriving.world(r.arrival||site.sessionDrop,shape.track+1.8,s.seatZ+1);
    const elbow={x:site.sessionDesk.x-.9,z:site.sessionMic.z-.40},mic=site.sessionMic;
    let travel=(r.handoffTime||0)*1.82,from=curb;
    for(const to of [elbow,mic]){
      const d=dist(from,to);
      if(travel<d){
        const p=travel/d;
        return {x:from.x+(to.x-from.x)*p,z:from.z+(to.z-from.z)*p,
          yaw:Math.atan2(to.x-from.x,to.z-from.z),stride:1,seated:0,atMic:false};
      }
      travel-=d;from=to;
    }
    return {...mic,stride:0,seated:0,atMic:true};
  }
  function sessionAtMic(r,shared){
    if(!r?.session||r.phase!=="handoff")return false;
    return walkToSession(r,shared).atMic;
  }
  function exterior(r,v,shared){
    if(r?.session&&r.phase==="won"&&r.onAir)return {...BayLastDanceStreet.sessionMic,stride:0,seated:0,atMic:true,onAir:true};
    if(r?.session&&r.phase==="handoff")return walkToSession(r,shared);
    if(!r||!v||!r.exit||!["boarding","getaway"].includes(r.phase))return null;
    const shape=bayCarLayout(v.kind),towardRear=shared ? .55 : 0,s=shape.rearDoor&&shared?shape.rearDoor:shape;
    const door=BayDriving.world(v,shape.track+.67,s.seatZ-(s===shape?towardRear:0));
    const seat=BayDriving.world(v,s.seatX,s.seatZ-(s===shape?towardRear:0));
    const exit=r.exit==="alley"?BayLastDanceStreet.backDoor:BayLastDanceStreet.door;
    const b=r.doorTime||0,drop=r.dropTime||0;
    if(r.phase==="boarding"&&b<1.78){
      const p=ease(b/1.78);
      return {x:exit.x+(door.x-exit.x)*p,z:exit.z+(door.z-exit.z)*p,yaw:Math.atan2(door.x-exit.x,door.z-exit.z),stride:b>0&&p<.995?1:0,seated:0};
    }
    if(drop>.72){
      const p=ease((drop-.72)/1.48),walk=BayDriving.world(v,shape.track+1.8,s.seatZ+1.0);
      return {x:door.x+(walk.x-door.x)*p,z:door.z+(walk.z-door.z)*p,yaw:Math.atan2(walk.x-door.x,walk.z-door.z),stride:1,seated:0};
    }
    const q=drop>0?1-ease(drop/.72):r.phase==="boarding"?ease((b-1.78)/.72):1;
    return {x:door.x+(seat.x-door.x)*q,z:door.z+(seat.z-door.z)*q,yaw:v.yaw-(1-q)*Math.PI/2,
      seated:q,stride:0,seatY:q*(s.seatY-.30)};
  }
  function streetActor(view,model,pose,t,ground){
    if(!pose)return;
    const dance=walking(t,pose.stride,pose.atMic ? .57 : 0,pose.seated,pose.yaw);
    if(pose.onAir){
      const beat=t*2.64,phrase=Math.sin(beat*.5);
      dance.nod=.038*Math.sin(beat);dance.roll=.017*phrase;dance.look=.065*Math.sin(beat*.25);
      dance.wrists[0]=[-.20,1.45+.025*phrase,.016];
      dance.wrists[1]=[.19,1.14+.12*phrase,.26+.055*Math.cos(beat)];
    }
    const a={...pose,y:ground+(pose.seatY||0),dance};
    BayHotHeels.drawNessa(view,model,t,a);
  }
  const wall={x:14.24,y:1.75,z:52.2},filmSize=240;
  let print=null;
  function negative(c,look){
    c.fillStyle="#374854";c.fillRect(0,0,240,164);
    for(let i=0;i<10;i++){c.fillStyle=i%2?"#465562":"#59616a";c.fillRect(26*i,12+(i*13)%28,22,71);}
    c.fillStyle="#49424e";c.fillRect(0,93,240,71);c.fillStyle="#917e78";c.fillRect(0,116,240,2);
    const mesh=new BayMesh();buildBayCar(mesh,look.kind,look.color);
    const verts=mesh.vertices,polys=[];
    for(let i=0;i<verts.length;i+=18){
      const points=[];let depth=0;
      for(let k=i;k<i+18;k+=6){
        const x=verts[k],y=verts[k+1],z=verts[k+2],d=x*.86+z*.5;
        points.push([119+40*(z*.86-x*.5),126+40*(-y*.95+d*.25)]);depth+=d;
      }
      const rgb=[3,4,5].map(k=>Math.min(255,Math.max(0,Math.round((verts[i+k]%2)*245+7))));
      polys.push({points,depth,color:"rgb("+rgb.join(",")+")"});
    }
    polys.sort((a,b)=>a.depth-b.depth);
    for(const poly of polys){c.fillStyle=poly.color;c.beginPath();c.moveTo(...poly.points[0]);c.lineTo(...poly.points[1]);c.lineTo(...poly.points[2]);c.fill();}
  }
  function poster(look){
    if(!look)return null;
    const id=look.kind+"/"+look.color+"/"+look.plate;if(print?.id===id)return print.canvas;
    const canvas=document.createElement("canvas");canvas.width=filmSize;canvas.height=300;
    const c=canvas.getContext("2d");if(!c)return null;
    c.fillStyle="#ecd7ad";c.fillRect(0,0,240,300);c.fillStyle="#243f43";c.fillRect(8,8,224,284);
    c.fillStyle="#f3e2ba";c.font="bold 13px Georgia,serif";c.fillText("CINE LUNA",18,30);
    c.font="bold 30px Georgia,serif";c.fillText("LAST DANCE",16,66);
    c.save();c.translate(14,82);c.scale(212/240,1);negative(c,look);c.restore();
    c.fillStyle="#ead7aa";c.font="bold 12px Arial,sans-serif";c.fillText("NESSA SOL  /  AFTER THE ENCORE",17,266);
    c.font="11px monospace";c.fillText(String(look.plate||"").slice(0,18),17,282);
    print={id,canvas};return canvas;
  }
  function worldPoster(view,model,look,see){
    if(!look||!view.drawPrint||!see(wall,63)||view.basis?.camera.x>wall.x+.03)return;
    const canvas=poster(look);if(!canvas)return;
    model("last-dance/one-sheet",g=>{
      for(const [x,y,u,v] of [[-.68,-.85,0,1],[.68,-.85,1,1],[.68,.85,1,0],[-.68,-.85,0,1],[.68,.85,1,0],[-.68,.85,0,0]])g.vertices.push(x,y,0,u,v,0);
    });
    view.drawPrint("last-dance/one-sheet",canvas,0,wall.x,wall.y,wall.z,Math.PI/2);
  }
  function mapPoster(c,look,px,py,s,visible){
    if(!look||!visible(px(wall.x),py(wall.z),3*s))return;
    const canvas=poster(look);if(!canvas)return;
    c.save();c.translate(px(wall.x),py(wall.z+.75));c.rotate(Math.PI/2);c.drawImage(canvas,0,0,1.50*s,1.85*s);c.restore();
  }
  function panel(b,look){
    const image=poster(look);if(!image)return;
    const c=document.createElement("canvas");c.className="take-print";c.width=image.width;c.height=image.height;
    c.setAttribute("role","img");c.setAttribute("aria-label","Last Dance. Nessa Sol’s getaway car, "+look.plate+".");
    c.getContext("2d").drawImage(image,0,0);b.append(c);
  }
  window.BayLastDanceCast={rail,service,front,colors,nearRail,nearService,nearRoomDoor,walking,interior,curtain,recordGain,roomArt,roomMap,
    doorAngle,exterior,frontRider,sessionAtMic,streetActor,poster,worldPoster,mapPoster,panel};
})();
