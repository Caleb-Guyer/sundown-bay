/* Cleo's walk-in ledger and the visitor ahead of the player at Palm County. */
(() => {
  "use strict";
  const phases=["idle","ticket","waiting","called","exam"];
  const locations=["bench","toOra","withOra","toStairs","upstairs"];
  const leads=["guest","frankie"];
  const palette=["#986c51","#c07c57","#4b5966"];
  const look={id:"alma-king",role:"local",hair:"#584438"};
  const riseTime=.42;
  const point=(x,z)=>({x,z});
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const limit=(n,high)=>Number.isFinite(n)?Math.max(0,Math.min(high,n)):0;
  const count=n=>Number.isSafeInteger(n)?limit(n,Number.MAX_SAFE_INTEGER):0;
  const copyStages=["ward","issued","reviewed"];
  const field=(v,n)=>typeof v==="string"?v.trim().slice(0,n):"";
  const minute=n=>Number.isInteger(n)&&n>=0&&n<1440?n:0;
  function readFollowups(raw){
    const out={};
    for(const lead of leads){
      const r=raw?.[lead];
      if(!count(r?.id)||!copyStages.includes(r.stage)||!field(r.cause,80)||!field(r.place,100)||!count(r.day))continue;
      const reviewed=r.stage==="reviewed"&&count(r.reviewDay)>0;
      out[lead]={id:r.id,stage:r.stage==="reviewed"&&!reviewed?"issued":r.stage,cause:field(r.cause,80),place:field(r.place,100),
        vehicle:field(r.vehicle,80),plate:field(r.plate,12),key:field(r.key,100),day:r.day,minute:minute(r.minute),
        reviewDay:reviewed?r.reviewDay:0,reviewMinute:reviewed?minute(r.reviewMinute):0};
    }
    return out;
  }
  function mergeFollowups(local,other){
    for(const [lead,b] of Object.entries(readFollowups(other))){
      const a=local[lead];
      if(!a||b.id>a.id||b.id===a.id&&copyStages.indexOf(b.stage)>copyStages.indexOf(a.stage))local[lead]=b;
    }
    return local;
  }

  function read(raw){
    const lead=leads.includes(raw?.lead)?raw.lead:null;
    const phase=lead&&phases.includes(raw?.phase)?raw.phase:"idle";
    const visitor=locations.includes(raw?.visitor)?raw.visitor:"bench";
    return {rev:count(raw?.rev),visits:count(raw?.visits),phase,lead:phase==="idle"?null:lead,
      seated:phase==="waiting"||phase==="called"&&raw.seated===true,visitor,followup:phase==="idle"?0:count(raw?.followup),
      leg:count(raw?.leg),along:limit(raw?.along,1),time:limit(raw?.time,3)};
  }
  function visitorAt(p){
    const actor=BayMotorCourt.actor("clinic-alma",p,"out");
    return Object.assign(actor,{name:"Alma King",role:"clinic-visitor",colors:palette,palette,look,
      streetPost:true,action:"idle",seatHeight:.5175,y:p.y??0});
  }
  function floor(x,z){
    return BayCountyVisits.stairFloor(x,z)??BayPalmClinic.floor(x,z)??.077;
  }
  class Desk{
    constructor(site,book){
      this.site=site;
      this.visitor=visitorAt(site.waitVisitor);
      this.toOra=[site.waitVisitor,point(site.waitVisitor.x+.84,site.waitVisitor.z+.06),point(-97.38,57.78),point(-92.23,57.78),
        point(-92.23,52.24),point(-97.08,52.18)];
      this.toStairs=[this.toOra.at(-1),point(-94.30,52.24),point(-91.65,52.31),point(-91.65,57.81),
        point(-94.60,57.81),point(-94.60,60.62),point(-102.2,60.62),BayCountyVisits.stairs,BayCountyVisits.landing,BayCountyVisits.wardDoor];
      this.restore(book||read(),true);
    }
    get visible(){return this.book.visitor!=="upstairs";}
    restore(book,reopening=false){
      this.book=book;
      const a=this.visitor,b=this.book;
      // Ora's live exam animation belongs to the old page. Keep the player's turn.
      if(reopening&&b.phase==="exam"){b.phase="called";b.seated=false;this.changed();}
      let p=this.site.waitVisitor,yaw=p.yaw,action="sit";
      if(b.visitor==="toOra"||b.visitor==="toStairs"){
        const path=this[b.visitor];
        b.leg=Math.min(path.length-2,b.leg);
        const from=path[b.leg],to=path[b.leg+1];
        p=point(from.x+(to.x-from.x)*b.along,from.z+(to.z-from.z)*b.along);
        yaw=Math.atan2(to.x-from.x,to.z-from.z);action="walk";
        if(b.visitor==="toOra"&&b.leg===0&&b.along===0&&b.time<riseTime){
          yaw=this.site.waitVisitor.yaw;action="rise";
        }
      }else if(b.visitor==="withOra"){
        p=this.toOra.at(-1);yaw=Math.PI;action="idle";
      }else if(b.visitor==="upstairs"){
        p=BayCountyVisits.wardDoor;yaw=p.yaw;action="idle";
      }
      Object.assign(a,{x:p.x,z:p.z,y:floor(p.x,p.z),yaw,action,progress:action==="rise"?b.time/riseTime:0,path:[]});
      a.seatHeight=this.site.waitVisitor.y-floor(this.site.waitVisitor.x,this.site.waitVisitor.z);
      return this;
    }
    changed(){this.book.rev=Math.min(Number.MAX_SAFE_INTEGER,this.book.rev+1);return true;}
    register(lead,followup=0){
      if(this.book.phase!=="idle"||!leads.includes(lead))return false;
      Object.assign(this.book,{phase:"ticket",lead,seated:false,followup});return this.changed();
    }
    sit(lead){
      const b=this.book;
      if(b.lead!==lead||b.phase!=="ticket")return false;
      b.phase="waiting";b.seated=true;return this.changed();
    }
    stand(){
      const b=this.book;if(!b.seated)return false;
      b.seated=false;if(b.phase==="waiting")b.phase="ticket";
      return this.changed();
    }
    handoff(lead){
      const b=this.book;if(b.phase!=="called"||b.seated||b.lead!==lead)return false;
      b.phase="exam";return this.changed();
    }
    complete(success){
      if(this.book.phase!=="exam")return false;
      if(success)this.book.visits=Math.min(Number.MAX_SAFE_INTEGER,this.book.visits+1);
      return this.cancel();
    }
    cancel(){
      if(this.book.phase==="idle")return false;
      Object.assign(this.book,{phase:"idle",lead:null,seated:false,followup:0});return this.changed();
    }
    nextShift(){
      if(this.book.phase!=="idle"||this.book.visitor!=="upstairs"||this.visitor.down||this.wardVisitor?.down)return false;
      this.wardVisitor=null;
      this.locate("bench");this.restore(this.book);return this.changed();
    }
    locate(where){
      Object.assign(this.book,{visitor:where,leg:0,along:0,time:0});
      this.visitor.path=[];
    }
    step(dt,env){
      if(!(dt>0))return false;
      const b=this.book,a=this.visitor;
      let changed=false;
      if(!a.down){
        if(b.visitor==="bench"&&b.phase==="waiting"&&env.available){
          this.locate("toOra");a.action="rise";a.progress=0;env.event?.("visitor-called");changed=true;
        }else if(b.visitor==="withOra"&&env.available){
          b.time+=dt;
          if(b.time>=2.6){this.locate("toStairs");a.action="walk";changed=true;}
        }else if(b.visitor==="toOra"||b.visitor==="toStairs"){
          const path=this[b.visitor],from=path[b.leg],to=path[b.leg+1];
          if(b.visitor==="toOra"&&b.leg===0&&b.along===0&&b.time<riseTime){
            b.time=Math.min(riseTime,b.time+dt);a.progress=b.time/riseTime;return false;
          }
          // Hold at the open end of the receiving aisle while Ora is with a patient.
          if(b.visitor==="toOra"&&b.leg===path.length-2&&!env.available){a.action="idle";return false;}
          const reached=env.walk(a,to,dt,1.72);
          b.along=limit(distance(from,a)/distance(from,to),1);
          if(reached){
            a.x=to.x;a.z=to.z;a.y=floor(to.x,to.z);a.path=[];b.leg++;b.along=0;changed=true;
            if(b.leg===path.length-1){
              if(b.visitor==="toOra"){
                this.locate("withOra");a.yaw=Math.PI;a.action="idle";env.event?.("visitor-seen");
              }else{
                this.locate("upstairs");a.action="idle";env.event?.("visitor-upstairs");
              }
            }
          }
        }
      }
      if(b.phase==="waiting"&&env.available&&(a.down||b.visitor==="upstairs"||b.visitor==="toStairs"&&b.leg>=1)){
        b.phase="called";env.event?.("player-called");changed=true;
      }
      return changed&&this.changed();
    }
  }
  function bindWard(room,desk){
    if(room?.place!=="ward")return;
    const shown=desk.book.visitor==="upstairs"&&!desk.visitor.down;
    if(shown&&!room.intakeVisitor){
      // She waits outside the room if another patient now has Odessa's bed.
      const sister=!(room.inpatients?.[0]?.name)||room.inpatients[0].name==="Odessa King";
      const p=sister?point(21.42,4.18):point(4.86,13.42);
      if(!desk.wardVisitor){
        desk.wardVisitor=Object.assign(visitorAt(p),{venue:"civic",intakeFamily:true});
      }
      if(!desk.wardVisitor.down&&desk.wardVisitor.withSister!==sister){
        Object.assign(desk.wardVisitor,p,{yaw:sister?1.5:-1.3,withSister:sister,bag:null});
      }
      room.intakeVisitor=desk.wardVisitor;
      if(room.actors)room.actors.splice(room.actors.length-1,0,room.intakeVisitor);
    }else if(!shown&&room.intakeVisitor&&!room.intakeVisitor.down){
      const i=room.actors?.indexOf(room.intakeVisitor)??-1;
      if(i>=0)room.actors.splice(i,1);
      delete room.intakeVisitor;
    }
  }
  function familyLine(people){
    if(people[1]?.name!=="Odessa King")return "That’s somebody else's name on the door. I'll ask downstairs where they moved my sister.";
    if(people[1].down)return "Odessa? I’m right here. Somebody get a nurse.";
    if(people.at(-1)?.down)return "I’ll stay with Odessa. Can you get someone up here from reception?";
    return "My sister's been counting the buses from that window. Brought her the timetable so we can argue about which ones are late.";
  }
  window.BayClinicIntake={read,readFollowups,mergeFollowups,Desk,bindWard,familyLine};
})();
