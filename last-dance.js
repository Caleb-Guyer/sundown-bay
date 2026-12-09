/* Nessa's last set. The city (or the room host) owns the coupe and the camera bike. */
(() => {
  "use strict";
  const job={id:"last-dance",name:"Last Dance",by:"Nessa Sol"};
  const sessionJob={id:"after-hours-session",name:"After Hours Session",by:"Nessa Sol"};
  const jobFor=r=>r?.session?sessionJob:job;
  const live=r=>!!r&&["pickup","boarding","getaway","handoff"].includes(r.phase);
  const participant=(r,id)=>!!id&&!!r&&[r.starter,r.escort,r.driver].includes(id);
  function carLook(raw){
    if(raw?.kind!=="coupe"||typeof raw.plate!=="string"||raw.plate.length>24)return null;
    if(!(typeof raw.color==="string"&&/^#[0-9a-f]{6}$/i.test(raw.color))&&!Number.isInteger(raw.color))return null;
    return {kind:raw.kind,color:raw.color,plate:raw.plate};
  }
  function read(raw){
    const ticket=raw?.ticket,look=carLook(ticket?.carLook);
    return {trusted:raw?.trusted===true,receipts:Array.isArray(raw?.receipts)?raw.receipts.filter(s=>typeof s==="string"&&s.length<=96).slice(-40):[],
      ticket:ticket&&typeof ticket.id==="string"&&ticket.id.length>0&&ticket.id.length<=96&&look?
        {id:ticket.id,trusted:ticket.trusted===true,session:ticket.session===true&&ticket.trusted===true,
          handoff:ticket.handoff===true&&ticket.session===true&&ticket.trusted===true,photo:ticket.photo===true,carLook:look}:null,
      ticketAt:Number.isSafeInteger(raw?.ticketAt)?raw.ticketAt:0,
      poster:carLook(raw?.poster),posterAt:Number.isSafeInteger(raw?.posterAt)?raw.posterAt:0};
  }
  function merge(book,other){
    if(!other)return;
    if(other.trusted)book.trusted=true;
    if(other.posterAt>book.posterAt){book.poster=other.poster;book.posterAt=other.posterAt;}
    if(other.ticketAt>book.ticketAt){book.ticket=other.ticket;book.ticketAt=other.ticketAt;}
    book.receipts=[...new Set([...other.receipts,...book.receipts])].slice(-40);
  }
  class Show{
    constructor(){this.run=null;}
    offer(id,who,trusted,look,session=false){
      if(live(this.run))return false;
      this.run={id,phase:"pickup",starter:who,driver:"",escort:"",exit:"",ready:"",elapsed:0,
        exposure:0,doorTime:0,dropTime:0,photo:false,lost:false,bike:null,pay:0,trusted:!!trusted,session:!!trusted&&session===true,carLook:look,reason:""};
      return true;
    }
    cue(exit,who){
      const r=this.run;
      if(r?.phase!=="pickup"||!r.driver||r.ready!==exit||!["front","alley"].includes(exit))return false;
      r.phase="boarding";r.exit=exit;r.escort=who;r.doorTime=0;return true;
    }
    fail(reason){
      if(!live(this.run))return false;
      this.run.phase="failed";this.run.reason=reason;this.run.pay=0;return true;
    }
    deliver(){
      const r=this.run;
      if(!r?.session||r.phase!=="handoff")return false;
      r.phase="won";r.pay=650;return true;
    }
    step(dt,car,driver,env){
      const r=this.run;if(!live(r))return;
      if(r.phase==="handoff"){r.handoffTime=Math.min(12,r.handoffTime+dt);return;}
      if(car.wrecked||car.sunk||car.submerged===true){this.fail("The coupe is out of action. Nessa will ask again after another set.");return;}
      r.elapsed+=dt;
      if(driver)r.driver=driver;
      if(r.phase==="pickup"||r.phase==="boarding"){
        r.ready=driver?env.pickup(car):"";
        if(r.phase==="pickup")return;
        if(!driver||r.ready!==r.exit){
          r.phase="pickup";r.exit="";r.doorTime=0;return;
        }
        r.doorTime+=dt;
        if(r.doorTime>=2.6){
          r.doorTime=2.6;r.phase="getaway";r.lost=r.exit==="alley";
          r.bike=!r.session&&r.exit==="front"?env.bike():null;
        }
        return;
      }
      if(r.bike){
        const result=env.follow(r.bike,dt,car,r.photo||r.lost);
        if(result==="shot"&&!r.lost&&!r.photo){r.photo=true;r.carLook=env.look();}
        if(result==="lost"&&!r.photo)r.lost=true;
      }
      const stopped=driver&&(r.session?env.sessionParked(car):
        (r.lost||r.photo)&&Math.abs(car.speed)<.9&&Math.hypot(car.x-env.drop.x,car.z-env.drop.z)<7);
      r.dropTime=stopped?r.dropTime+dt:0;
      if(r.dropTime>=2.2){
        r.dropTime=2.2;
        if(r.session){
          r.arrival={x:car.x,z:car.z,yaw:car.yaw};r.handoffTime=0;r.phase="handoff";
        }else{r.phase="won";r.pay=r.photo?180:r.trusted?650:420;}
      }
    }
  }
  window.BayLastDance={job,jobFor,Show,live,participant,read,merge};
})();
