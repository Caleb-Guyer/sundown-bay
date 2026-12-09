/* The host runs the pickup and photographer. Guests send button presses and
   draw the same ride; a new peer also gets the current scene on arrival. */
(() => {
  "use strict";
  const verbs=new Set(["offer","offer-original","join-escort","cue-front","cue-alley","call","deliver","cancel"]);
  const phases=new Set(["pickup","boarding","getaway","handoff","won","failed"]);
  const person=id=>id==="host"||typeof id==="string"&&/^guest[1-7]$/.test(id);
  const runId=id=>Number.isSafeInteger(id)&&id>0||typeof id==="string"&&id.length>0&&id.length<=96;
  const number=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
  const terminal=s=>s?.phase==="won"||s?.phase==="failed";
  function valid(s){
    if(s===null)return true;
    if(!s||!runId(s.id)||!phases.has(s.phase)||!["","front","alley"].includes(s.exit)||
      !["starter","driver","escort"].every(k=>s[k]===""||s[k]==="solo"||person(s[k]))||
      !number(s.pay,0,100000)||!number(s.elapsed,0,86400)||typeof s.photo!=="boolean"||typeof s.lost!=="boolean")return false;
    if(s.session!==undefined&&typeof s.session!=="boolean")return false;
    if(s.phase==="handoff"&&
      (s.session!==true||!number(s.handoffTime,0,12)||!number(s.arrival?.x,-3000,3000)||
        !number(s.arrival?.z,-3000,3000)||!Number.isFinite(s.arrival?.yaw)))return false;
    const b=s.bike;
    if(b!=null&&(!number(b.x,-3000,3000)||!number(b.z,-3000,3000)||!Number.isFinite(b.yaw)))return false;
    const c=s.carLook;
    return c==null||typeof c==="object"&&typeof c.kind==="string"&&c.kind.length<=24&&
      (c.color==null||typeof c.color==="string"&&c.color.length<=24||Number.isInteger(c.color)&&c.color>=0&&c.color<=255)&&
      (c.plate==null||typeof c.plate==="string"&&c.plate.length<=24);
  }
  class Room{
    constructor(world){this.world=world;this.reset();}
    reset(){
      this.local="";this.wasHost=false;this.supported=null;this.current=null;
      this.serial=0;this.seen=0;this.participated=null;this.next=0;this.lastWire="";
      this.known=new Set();
    }
    start(){this.local=this.world.me;this.wasHost=this.world.host;if(this.wasHost)this.supported=true;}
    member(id){
      const w=this.world;
      return w.live&&person(id)&&(id===w.me||(w.host?w.session.sharedPeers.has(id):w.session.names.has(id)));
    }
    pose(id){
      if(!this.member(id))return null;
      return id===this.world.me?(this.world.env.lastDancePose?.()||this.world.session.local):this.world.session.peers.get(id)||null;
    }
    action(verb){
      const w=this.world;if(!w.live||!verbs.has(verb)||this.supported===false)return false;
      if(w.host){
        if(w.env.lastDanceAction?.(w.me,verb)!==true)return false;
        this.sync(true);return true;
      }
      return w.session.sendWorld({op:"dance-input",verb,id:this.current?.id??null},"host");
    }
    receive(who,p){
      const w=this.world;
      if(w.host){
        if(p.op!=="dance-input"||who==="host"||!this.member(who)||!verbs.has(p.verb))return;
        const live=w.env.lastDanceSnapshot?.()||null;
        if(p.id!==(live?.id??null))return;
        if(w.env.lastDanceAction?.(who,p.verb)===true)this.sync(true);
        return;
      }
      if(who!=="host"||p.op!=="dance-state"||!Number.isSafeInteger(p.n)||p.n<=this.seen||!valid(p.s))return;
      this.supported=true;this.seen=p.n;this.current=p.s;
      if(!p.s||this.participated!==p.s.id)this.participated=null;
      if(p.s&&!terminal(p.s)&&[p.s.driver,p.s.escort,p.s.starter].includes(w.me))this.participated=p.s.id;
      w.env.lastDanceReceive?.(p.s,!!p.s&&this.participated===p.s.id);
    }
    drop(who){
      this.known.delete(who);
      if(this.world.live&&this.world.host)this.world.env.lastDanceDrop?.(who);
    }
    stop(){
      const local=this.local,wasHost=this.wasHost;
      this.reset();
      if(local)this.world.env.lastDanceDetach?.(local,wasHost);
    }
    sync(force=false){
      const w=this.world;
      if(!w.live||!w.host)return;
      const now=w.env.now();
      if(!force&&now<this.next)return;
      this.next=now+125;
      const state=w.env.lastDanceSnapshot?.()||null;
      const peers=w.session.sharedPeers;
      if(!peers.size&&!this.known.size)return;
      let arrival=peers.size!==this.known.size;
      if(!arrival)for(const id of peers)if(!this.known.has(id)){arrival=true;break;}
      if(!state&&!arrival&&!this.current)return;
      if(!valid(state))return;
      // Routing and exposure bookkeeping belong to the host. Other clients only
      // need the motorcycle's visible pose, even on a very long route.
      let snapshot=state;
      if(state?.bike){
        const {x,z,yaw,speed,lean,steer,wheelSpin,flash,retired}=state.bike;
        snapshot={...state,bike:retired?null:{x,z,yaw,speed,lean,steer,wheelSpin,flash}};
      }
      const wire=JSON.stringify(snapshot);
      if(wire.length>4096||!arrival&&!force&&wire===this.lastWire)return;
      if(w.session.sendWorld({op:"dance-state",n:++this.serial,s:snapshot})){
        if(arrival)this.known=new Set(peers);
        this.current=snapshot;this.lastWire=wire;
      }
    }
  }
  window.BayLastDanceRoom={Room};
})();
