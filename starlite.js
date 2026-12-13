/* Gantry Street's open-air theatre. All timing is in simulated seconds. */
(() => {
  "use strict";
  const site={x:90,y:.096,z:-58,yaw:0},booth={x:84.17,z:-60.77,kind:"drive-in",name:"Starlite Motor Theatre"};
  const coast={id:"coast",title:"Coast Road, 1983",credit:"Soler family print · 16 mm",seconds:16};
  const ids=new Set(["coast","pelican","tram","windows","stunt","skate","edition","location","picture-jumps","rabbit","last-boat"]);
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function read(raw){
    const best={};
    for(const [id,n] of Object.entries(raw?.best||{}))if(ids.has(id)&&Number.isInteger(n)&&n>=1&&n<=100)best[id]=n;
    const tickets=(Array.isArray(raw?.tickets)?raw.tickets:[]).filter(t=>t&&ids.has(t.id)&&typeof t.title==="string"&&typeof t.plate==="string"&&typeof t.companion==="string"&&Number.isSafeInteger(t.day)&&t.day>0&&[1,2,3].includes(t.bay)).slice(-5);
    const p=raw?.park,park=p&&[p.x,p.z,p.yaw].every(Number.isFinite)&&Math.abs(p.x)<300&&Math.abs(p.z)<450?{x:p.x,z:p.z,yaw:p.yaw}:null;
    return {rev:Number.isSafeInteger(raw?.rev)&&raw.rev>=0?raw.rev:0,best,tickets,park,roof:raw?.roof===1?1:0,booked:ids.has(raw?.booked)?raw.booked:"coast"};
  }
  function bay(v){
    if(!v||Math.abs(v.speed)>.85||Math.cos(v.yaw)<.83||Math.abs(v.z-site.z)>2.15)return 0;
    return [-3.8,0,3.8].findIndex(x=>Math.abs(v.x-site.x-x)<.91)+1;
  }
  function fold(v,dt){
    if(Math.abs(v.speed)>3||v.softTop===v.roofTarget)return;
    v.softTop+=clamp(v.roofTarget-v.softTop,-dt/2.8,dt/2.8);
  }
  function wheelStop(v,priorZ){
    if(v.z<site.z-2||v.z>site.z+4||Math.abs(v.x-site.x)>5||v.vz<=0||v.speed>6.5||Math.cos(v.yaw)<.83)return;
    if(![-3.8,0,3.8].some(x=>Math.abs(v.x-site.x-x)<.87))return;
    const s=bayCarLayout(v.kind),lead=Math.max(...s.axles)*Math.cos(v.yaw)+Math.abs(Math.sin(v.yaw))*s.track;
    const limit=site.z+2.60-lead-.22;
    if(priorZ<=limit+.002&&v.z>limit){v.z=limit;v.vz=0;v.speed=v.vx*Math.sin(v.yaw);v.yawRate*=.8;}
  }
  class Theatre {
    constructor(){this.clock=0;this.run=null;this.visit=null;this.playFrom=0;this.variation=0;this.version=0;this.frameKey="";}
    show(program,booked){
      if(this.run?.dub)return {reel:BayLastBoat.reel,time:Math.min(this.run.dub.age,BayLastBoat.reel.seconds-.01),cue:""};
      if(this.visit?.family)return {reel:BayWalkHome.reel,time:Math.min(this.visit.age,BayWalkHome.reel.seconds-.1),cue:""};
      const bill=[coast,...program],r=this.run;
      if(r&&!r.done&&!r.switched){
        const reel=r.id==="coast"?program.find(f=>f.id==="pelican"):coast;
        return {reel,time:Math.min(reel.seconds-.1,reel.seconds-r.changeAt-.45+r.age),cue:r.cue};
      }
      let i=Math.max(0,bill.findIndex(f=>f.id===(this.onScreen||booked)));
      let time=Math.max(0,this.clock-this.playFrom)%bill.reduce((n,f)=>n+f.seconds,0);
      while(time>=bill[i].seconds){time-=bill[i].seconds;i=(i+1)%bill.length;}
      return {reel:bill[i],time,cue:""};
    }
    start(reel){
      this.visit=null;
      this.variation=(this.variation+1)%7;
      const motorAt=2.7+.23*this.variation;
      this.run={id:reel.id,title:reel.title,age:0,motorAt,changeAt:motorAt+3.35+.17*(this.variation%3),motor:0,started:false,switched:false,done:false,cue:"",score:0,feedback:""};
    }
    finish(r,score,message){r.done=true;r.cue="";r.score=score;r.feedback=message;return r;}
    input(code){
      const r=this.run;if(!r||r.done)return;
      if(code==="Space"&&!r.started){r.started=true;r.motorError=r.age-r.motorAt;r.motorTime=r.age;return;}
      if(code!=="KeyF")return;
      if(!r.started)return this.finish(r,0,"The second projector was still.");
      if(r.age-r.motorTime<1.25)return this.finish(r,0,"The second reel was still coming up to speed.");
      const error=r.age-r.changeAt,score=clamp(Math.round(100-28*Math.abs(r.motorError)-49*Math.abs(error)),0,100);
      if(score>=70){r.switched=true;this.onScreen=r.id;this.playFrom=this.clock;}
      const timing=(n)=>Math.abs(n)<.10?"on cue":Math.abs(n).toFixed(1)+" s "+(n<0?"early":"late");
      return this.finish(r,score,"Motor "+timing(r.motorError)+" · shutter "+timing(error));
    }
    step(dt){
      this.clock+=dt;const r=this.run;if(!r||r.done)return;
      if(r.dub){if(r.dub.step(dt)){r.done=true;return r;}return;}
      r.age+=dt;r.motor=r.started?clamp((r.age-r.motorTime)/1.25,0,1):0;
      r.cue=Math.abs(r.age-r.motorAt)<=.38?"motor":Math.abs(r.age-r.changeAt)<=.38?"change":"";
      if(r.age>r.changeAt+1.35)return this.finish(r,0,"The tail leader ran through the gate.");
    }
    frame(options,booked,projectedWidth,overhead=false){
      const program=BayCineProgram.describe(options),{reel,time,cue}=this.show(program,booked);
      // A drive-by projection can occupy fewer than fifty display pixels.
      // Sample the same film clock at twice its projected width or greater.
      const full=this.visit||this.run||!(projectedWidth>0);
      const width=full||projectedWidth>104?416:projectedWidth>72?208:144,height=width*9/16;
      const distant=overhead&&!full&&projectedWidth<50&&reel.id==="coast";
      const tick=Math.max(0,Math.floor(time*10)),key=reel.id+"/"+tick+"/"+cue+"/"+width+(distant?"/far":"");
      // A passing car samples the small moving projection directly. Taking a
      // new GPU snapshot for every film tick stalls the next animation frame.
      const bitmap=overhead&&width===416&&typeof OffscreenCanvas!=="undefined"&&typeof OffscreenCanvas.prototype.transferToImageBitmap==="function";
      const driveBy=overhead&&width<416;
      const take=this.run?.dub?.marks||options?.moonTake;
      const signature=reel.id==="last-boat"?(take?.join("/")||"silent"):"";
      if(this.frameKey===key&&this.frameSignature===signature&&this.frameBitmap===bitmap&&this.frameDriveBy===driveBy&&this.frameProgram===program)return this.frameSource;
      let source;
      if(bitmap)source=this.plate??=new OffscreenCanvas(width,height);
      else if(driveBy)source=this.driveBy??=window.BayMapRaster?.surface(width,height)||document.createElement("canvas");
      else source=this.canvas??=document.createElement("canvas");
      if(source.width!==width)source.width=width;
      if(source.height!==height)source.height=height;
      const c=source.getContext("2d");
      c.save();c.scale(width/416,height/234);
      if(reel.id==="coast")BayCoastRoadFilm.paint(source,tick/10,width,distant);
      else if(reel.id==="last-boat")BayLastBoat.film(c,this.run?.dub?.pier||options.moonPier,tick/10,take);
      else if(reel.id==="rabbit")BayWalkHome.movie(c,tick/10);
      else if(width<416)BayCineProgram.project(c,reel,tick,options?.pierPhoto);
      else{
        let offset=0;for(const f of program){if(f.id===reel.id)break;offset+=f.seconds;}
        const frame=BayCineProgram.frame(offset+tick/10,options);
        if(frame.canvas)c.drawImage(frame.canvas,0,0,416,234);
      }
      if(cue){c.save();c.beginPath();c.arc(387,22,8,0,Math.PI*2);c.lineWidth=4;c.strokeStyle="#3a2923";c.stroke();c.lineWidth=2;c.strokeStyle="#ffefc8";c.stroke();c.restore();}
      if(this.run?.dub&&!this.run.done)BayLastBoat.leader(c,this.run.dub,tick/10);
      c.restore();this.frameKey=key;this.frameSignature=signature;this.frameBitmap=bitmap;this.frameDriveBy=driveBy;this.frameProgram=program;this.version++;
      this.print?.close();this.print=bitmap?source.transferToImageBitmap():null;
      return this.frameSource=this.print||source;
    }
  }
  window.BayStarlite={site,booth,coast,read,bay,fold,wheelStop,Theatre};
})();
