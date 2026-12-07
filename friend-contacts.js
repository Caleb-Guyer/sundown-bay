/* Drivers predict the bumper response immediately. The host accepts one impact
   for the pair, records both bodies, and sends the struck driver its impulse. */
(() => {
  const panels=["front","rear","left","right"];
  const bounded=(n,limit)=>Number.isFinite(n)&&Math.abs(n)<=limit;
  function wear(v){
    return [...panels.map(k=>v.damage?.[k]||0),Number.isFinite(v.integrity)?Math.max(0,Math.round(v.integrity*100)/100):-1];
  }
  function validWear(a){
    return Array.isArray(a)&&a.length===5&&a.slice(0,4).every(n=>Number.isFinite(n)&&n>=0&&n<=1)&&bounded(a[4],10000)&&a[4]>=-1;
  }
  function install(v,a){
    if(a[4]>=0)v.integrity=a[4];else delete v.integrity;
    if(panels.every((k,i)=>(v.damage?.[k]||0)===a[i]))return;
    v.damage=Object.fromEntries(panels.map((k,i)=>[k,a[i]]));
  }
  class Contacts {
    constructor(world){this.world=world;this.revisions=new Map();this.last=new Map();}
    reset(){this.revisions.clear();this.last.clear();}
    revision(key){return this.revisions.get(key)||0;}
    report(a,b,nx,nz,speed,kick){
      const w=this.world,key=w.key(a),other=w.key(b);
      if(!key||!other||!kick)return;
      const p={op:"contact",key,other,nx,nz,speed,kick};
      if(w.host)this.accept(w.me,p);else w.session.sendWorld(p);
    }
    accept(sender,p){
      const w=this.world,a=w.vehicles.get(p.key),b=w.vehicles.get(p.other);
      if(!a||!b||a===b||w.occupant(a,"driver")!==sender||!w.occupant(b,"driver")||
        !bounded(p.nx,1)||!bounded(p.nz,1)||Math.abs(Math.hypot(p.nx,p.nz)-1)>.025||
        !Number.isFinite(p.speed)||p.speed<=.1||p.speed>170||!Array.isArray(p.kick)||p.kick.length!==3||
        !p.kick.every(n=>bounded(n,140))||Math.hypot(a.x-b.x,a.z-b.z)>18)return;
      const pair=[p.key,p.other].sort().join("|"),now=w.env.now();
      if(now-(this.last.get(pair)??-Infinity)<600)return;
      this.last.set(pair,now);
      if(this.last.size>96)for(const [id,at] of this.last)if(now-at>2500)this.last.delete(id);
      for(const [key,v,dx,dz,kick] of [[p.key,a,-p.nx,-p.nz,null],[p.other,b,p.nx,p.nz,p.kick]]){
        const who=w.occupant(v,"driver"),rev=this.revision(key)+1;this.revisions.set(key,rev);
        if(p.speed>6)w.env.damage(v,dx,dz,p.speed,v===a?b:a);
        const ack={op:"impact",key,rev,wear:wear(v),wreck:!!v.wrecked,wreckPose:BayFriendWorld.wreckPose(v),kick};
        if(who===w.me){if(kick)w.env.kick(v,kick);}
        else w.session.sendWorld(ack,who);
      }
      w.broadcast();
    }
    apply(p){
      const w=this.world,v=w.vehicles.get(p.key);
      if(!v||w.occupant(v,"driver")!==w.me||!Number.isSafeInteger(p.rev)||p.rev<=this.revision(p.key)||!validWear(p.wear)||
        typeof p.wreck!=="boolean"||p.wreckPose!==undefined&&(!p.wreck||!BayFriendWorld.validWreck(p.wreckPose))||
        p.kick!==null&&(!Array.isArray(p.kick)||p.kick.length!==3||!p.kick.every(n=>bounded(n,140))))return;
      this.revisions.set(p.key,p.rev);install(v,p.wear);
      if(p.wreck&&!v.wrecked)w.env.crash(v,p.wreckPose);
      if(p.kick)w.env.kick(v,p.kick);w.env.record?.(v);
    }
  }
  globalThis.BayFriendContacts={Contacts,wear,install,validWear};
})();
