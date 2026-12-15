/* Newspaper drops and a rolling photo shoot. Only the host scores the
   ordinary room poses. No client packet supplies a balance or a reward. */
(() => {
  "use strict";
  const stop=(name,x,z)=>({kind:"crew-stop",name,x,z});
  const jobs={
    paper:{name:"Paper Route",pay:450,seconds:180,
      brief:"Split eight newspaper drops. Cross your own markers by car or on foot, then help clear the rest.",
      stops:[stop("Ocean Drive",144,42),stop("West Marquee",-43,72),stop("Market stalls",-23,-144),stop("East Gantry",103,-72),
        stop("Pier Road",110,144),stop("Palms Avenue",-72,20),stop("Foundry Road",-144,-101),stop("Luna Boulevard",0,-39)]},
    film:{name:"Rolling Shot",pay:650,seconds:150,
      brief:"Bring a car each for a five-shot convoy. Gather at every marker together. Hold up for the last car.",
      stops:[stop("Boardwalk",144,87),stop("Marina bend",99,144),stop("Biscayne Street",72,42),
        stop("Tideway",109,0),stop("Ocean Drive",144,36)]}
  };
  const member=id=>typeof id==="string"&&/^(host|guest[1-7])$/.test(id);
  function valid(s){
    if(!s||!Number.isSafeInteger(s.id)||s.id<1||!["paper","film"].includes(s.kind)||
        !["invite","run","won","lost","cancel"].includes(s.phase))return false;
    const j=jobs[s.kind],m=s.members;
    if(!Array.isArray(m)||m.length>8||m[0]!=="host"||!m.every(member)||new Set(m).size!==m.length||
        !Number.isInteger(s.ms)||s.ms<0||s.ms>j.seconds*1000||!Number.isInteger(s.done)||s.done<0||s.done>j.stops.length||
        !Number.isInteger(s.here)||s.here<0||s.here>m.length||!Array.isArray(s.tickets))return false;
    if(s.phase==="won"&&(s.done!==j.stops.length||m.length<2))return false;
    if(s.kind==="film")return s.tickets.length===0;
    return s.tickets.length===j.stops.length&&s.tickets.every(id=>id===""||m.includes(id))&&
      s.tickets.filter(id=>!id).length===s.done;
  }
  class Crew{
    constructor(session,env){
      this.f=session;this.env=env;this.reset();
    }
    reset(){this.state=null;this.serial=0;this.accepted=0;this.deadline=0;this.next=0;this.refresh=0;}
    get host(){return this.f.localId==="host";}
    get job(){return jobs[this.state?.kind];}
    get joined(){return !!this.state&&this.accepted===this.state.id&&this.state.members.includes(this.f.localId);}
    get running(){return this.joined&&this.state.phase==="run";}
    seconds(){return Math.max(0,Math.ceil((this.deadline-this.f.clock())/1000));}
    offer(kind){
      if(!this.host||!this.f.sharedPeers.size||!this.env.free()||this.state||!Object.hasOwn(jobs,kind))return false;
      const j=jobs[kind];
      this.state={id:++this.serial,kind,phase:"invite",members:["host"],ms:j.seconds*1000,
        done:0,here:0,tickets:kind==="paper"?j.stops.map(()=>"host"):[]};
      this.accepted=this.serial;this.publish();return true;
    }
    join(){
      const s=this.state;
      if(!s||s.phase!=="invite"||this.host||!this.env.free())return false;
      this.accepted=s.id;
      if(this.f.sendWorld({op:"crew",action:"join",id:s.id},"host"))return true;
      this.accepted=0;return false;
    }
    start(){
      const s=this.state;
      if(!this.host||!s||s.phase!=="invite"||s.members.length<2||!this.env.free())return false;
      s.phase="run";this.deadline=this.f.clock()+s.ms;
      s.tickets=s.tickets.map((_,i)=>s.members[i%s.members.length]);
      this.publish();this.env.event(this.job.name,this.job.brief);return true;
    }
    leave(){
      if(!this.joined)return;
      if(this.host)return this.finish("cancel");
      const id=this.state.id;this.accepted=0;
      this.f.sendWorld({op:"crew",action:"leave",id},"host");
      this.env.changed();
    }
    drop(id){
      const s=this.state;
      if(!this.host||!s||!s.members.includes(id)||id==="host")return;
      s.members=s.members.filter(p=>p!==id);s.here=0;
      let n=0;
      s.tickets=s.tickets.map(p=>p===id?s.members[n++%s.members.length]:p);
      if(s.phase==="run"&&s.members.length<2)return this.finish("cancel");
      this.publish();
    }
    publish(changed=true){
      const s=this.state;
      if(s.phase==="run")s.ms=Math.max(0,Math.ceil(this.deadline-this.f.clock()));
      this.refresh=this.f.clock()+1500;
      this.f.sendWorld({op:"crew",state:s});
      if(changed)this.env.changed();
    }
    finish(phase){
      this.state.phase=phase;this.publish(false);this.settle();
    }
    settle(){
      const s=this.state,played=this.joined,job=this.job;
      this.state=null;this.accepted=0;
      if(played){
        if(s.phase==="won")this.env.win(s.kind,job,Math.max(1,job.seconds*1000-s.ms));
        else this.env.event(job.name,s.phase==="lost"?"Time ran out. Try again from Multiplayer.":"Crew run called off.");
      }
      this.env.changed();
    }
    receive(who,p){
      const old=this.state;
      if(this.host){
        if(!old||old.id!==p.id||!this.f.sharedPeers.has(who)||!member(who))return;
        if(p.action==="leave")this.drop(who);
        else if(p.action==="join"&&old.phase==="invite"&&!old.members.includes(who)){
          old.members.push(who);this.publish();
          this.env.event(this.job.name,(this.f.names.get(who)||"A driver")+" joined. Start in Multiplayer.");
        }
        return;
      }
      const s=p.state;
      if(who!=="host"||!valid(s)||s.id<this.serial||(!old&&s.id===this.serial))return;
      const same=old?.id===s.id,terminal=!["invite","run"].includes(s.phase);
      if(same&&(s.kind!==old.kind||s.done<old.done||old.phase==="run"&&s.phase==="invite"))return;
      if(terminal&&(!same||s.phase==="won"&&(old.phase!=="run"||!this.joined||!s.members.includes(this.f.localId)))){
        if(same){this.state=null;this.accepted=0;this.env.changed();}
        return;
      }
      this.serial=s.id;this.state=s;this.deadline=this.f.clock()+s.ms;
      if(terminal){this.settle();return;}
      if(!same&&s.phase==="invite")this.env.event(this.job.name,"Crew invite · Join from Multiplayer.");
      if(s.phase==="run"&&this.joined&&old?.phase==="invite")this.env.event(this.job.name,this.job.brief);
      if(!same||s.phase!==old.phase||s.done!==old.done||s.members.join()!==old.members.join())this.env.changed();
    }
    target(){
      if(!this.running)return null;
      const s=this.state;
      if(s.kind==="film")return this.job.stops[s.done];
      const i=s.tickets.indexOf(this.f.localId);
      return this.job.stops[i>=0?i:s.tickets.findIndex(Boolean)];
    }
    tick(){
      const s=this.state;
      if(!s)return;
      const now=this.f.clock();
      if(now<this.next)return;
      this.next=now+90;
      if(this.joined&&!this.env.free()){this.leave();return;}
      if(!this.host)return;
      if(!this.f.sharedPeers.size){this.finish("cancel");return;}
      if(s.phase!=="run"){if(now>=this.refresh)this.publish(false);return;}
      if(now>=this.deadline)return this.finish("lost");
      const before=s.done,here=s.here,cars=BayFriendDrive.cars;
      s.here=0;
      for(const id of s.members){
        const p=id==="host"?this.f.local:this.f.peers.get(id);
        if(!p||p.paused||id!=="host"&&now-p.at>1200||!Number.isFinite(p.y)||Math.abs(p.y)>4)continue;
        const driving=cars.includes(p.kind)&&(!p.seat||p.seat==="driver");
        if(s.kind==="film"){
          const q=this.job.stops[s.done];
          if(driving&&Math.hypot(p.x-q.x,p.z-q.z)<18)s.here++;
        }else if(driving||p.kind==="foot"&&!p.tumble){
          const own=s.tickets.includes(id);
          const i=this.job.stops.findIndex((q,k)=>s.tickets[k]&&(!own||s.tickets[k]===id)&&Math.hypot(p.x-q.x,p.z-q.z)<10);
          if(i>=0){s.tickets[i]="";s.done++;}
        }
      }
      if(s.kind==="film"&&s.here===s.members.length){s.done++;s.here=0;}
      if(s.done===this.job.stops.length){
        s.ms=Math.max(0,Math.ceil(this.deadline-now));return this.finish("won");
      }
      if(before!==s.done||here!==s.here||now>=this.refresh)this.publish(before!==s.done);
    }
  }
  window.BayFriendCrew={Crew,jobs};
})();
