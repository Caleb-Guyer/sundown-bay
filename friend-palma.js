/* Palma's starter and timing desk run on the room host. Each player's existing
   room car crosses the same checkpoint planes as a solo circuit entrant. */
(() => {
  "use strict";
  const phases=["grid","count","race","results"],statuses=["ready","racing","finished","out"];
  const sharedEvent=event=>event?.circuit||event?.id==="neon";
  const participant=id=>id==="host"||typeof id==="string"&&/^guest[1-7]$/.test(id);
  const seconds=ms=>ms===null?null:ms/1000;
  const millis=t=>t===null?null:Math.round(1000*t);
  const validMs=n=>Number.isInteger(n)&&n>=0&&n<=1201000;
  const order=(a,b)=>{
    if(a.status==="out"||b.status==="out")return Number(a.status==="out")-Number(b.status==="out")||b.at-a.at;
    if(a.finish!==null||b.finish!==null)return (a.finish??Infinity)-(b.finish??Infinity);
    return b.at-a.at;
  };
  class Timing {
    constructor(world){
      this.world=world;this.reset();
    }
    reset(){
      if(this.state&&this.world.host)this.world.env.parkRaceAI?.(null,0);
      this.state=null;this.runs=new Map();this.serial=0;this.sequence=0;this.seen=0;
      this.zero=0;this.stopped=0;this.last=0;this.nextPacket=0;this.heartbeat=0;
      this.lastPacket="";this.finishDeadline=Infinity;this.offset=Infinity;this.knownPeers=new Set();
      this.hostSupports=null;
    }
    get supported(){return this.world.host||this.hostSupports;}
    member(who=this.world.me){return this.state?.members.find(row=>row.id===who);}
    time(now=this.world.env.now()){
      if(!this.state||this.state.phase==="grid")return 0;
      if(this.state.phase==="results")return this.stopped;
      return (now-this.zero)/1000;
    }
    enter(event,vehicle){return this.action("enter",event,this.world.key(vehicle));}
    start(){return this.action("start");}
    withdraw(){return this.action("out");}
    action(verb,event,key){
      const world=this.world;
      if(!world.live)return false;
      if(this.supported===false)return this.refuse(this.world.me,"The room host needs the current game to open a shared grid.");
      const request={op:"palma-action",verb,id:this.state?.id||0};
      if(verb==="enter"){request.event=event;request.key=key;}
      if(world.host)return this.apply(world.me,request);
      return world.session.sendWorld(request,"host");
    }
    refuse(who,text){
      const world=this.world;
      if(who===world.me)world.env.parkRaceNotice?.(text);
      else world.session.sendWorld({op:"palma-notice",text},who);
      return false;
    }
    apply(who,p){
      const world=this.world,s=this.state;
      if(!participant(who)||!Number.isSafeInteger(p.id)||p.id<0)return false;
      if(p.id!==(s?.id||0)&&!(p.id===0&&p.verb==="enter"&&s?.phase==="grid"&&p.event===s.event))
        return this.refuse(who,"The field has changed. Check the grid again.");
      if(p.verb==="out")return this.leave(who);
      const now=world.env.now();
      if(p.verb==="start"){
        if(!s||s.phase!=="grid"||s.leader!==who)return false;
        for(const m of s.members.slice()){
          const v=world.vehicles.get(m.key);
          if(!v||v.wrecked||world.occupant(v,"driver")!==m.id)this.leave(m.id);
        }
        if(this.state!==s||s.leader!==who)return false;
        if(s.members.length<2)return this.refuse(who,"A second driver must check in before the start.");
        s.phase="count";this.zero=now+3000;this.last=now;this.finishDeadline=Infinity;
        this.updateAI(0);this.rank();this.publish(now,true);return true;
      }
      if(p.verb!=="enter"||!BayFriendWorld.validVehicleId(p.key)||typeof p.event!=="string")return false;
      const event=BayMotorPark.byId(p.event),v=world.vehicles.get(p.key);
      if(!sharedEvent(event)||!v||v.wrecked||world.occupant(v,"driver")!==who)return this.refuse(who,"Take the driver's seat of a road car to join.");
      if(s&&s.phase!=="results"&&(s.phase!=="grid"||s.event!==event.id))return this.refuse(who,"Another Palma field is open. Wait for the next grid.");
      if(s?.phase==="grid"&&this.member(who))return this.member(who).key===p.key;
      const paddock=BayMotorPark.paddock;
      const nearPaddock=event.circuit&&Math.hypot(v.x-paddock.x,v.z-paddock.z)<=9;
      if(!nearPaddock&&Math.hypot(v.x-event.start.x,v.z-event.start.z)>45||
        Math.abs(v.speed)>4.5)return this.refuse(who,event.circuit?"Stop at the timing hut or the marked starting grid.":"Stop at the Marquee Mile starting grid.");
      const reason=world.env.parkRaceEntry?.(event,v,s?.phase==="grid"?s:null);
      if(reason)return this.refuse(who,reason);
      if(!s||s.phase==="results"){
        this.runs.clear();
        this.state={id:++this.serial,event:event.id,phase:"grid",leader:who,members:[],ai:[]};
        this.last=now;this.finishDeadline=Infinity;
      }
      const field=this.state.members;
      if(field.length>=8)return this.refuse(who,"All eight starting places are taken.");
      let slot=0;while(field.some(m=>m.slot===slot))slot++;
      const run=new BayMotorPark.Run(event,{x:v.x,z:v.z,speed:0,kind:v.kind});
      this.runs.set(who,run);
      field.push({id:who,name:world.session.names.get(who)||who,key:p.key,slot,lap:1,gate:1,at:run.playerSlot(slot).gridAt||0,finish:null,status:"ready",place:1});
      this.updateAI(0);this.rank();this.publish(now,true);return true;
    }
    leave(who){
      const s=this.state,m=this.member(who);
      if(!m||m.status==="finished"||m.status==="out"||s.phase==="results"||this.runs.get(who)?.finish!=null)return false;
      if(s.phase==="grid"){
        s.members.splice(s.members.indexOf(m),1);
        if(!s.members.length){this.state=null;this.world.env.parkRaceAI?.(null,0);}
        else if(s.leader===who)s.leader=s.members[0].id;
      }else m.status="out";
      const now=this.world.env.now();
      this.rank();this.finishIfDone(now);this.publish(now,true);return true;
    }
    updateAI(dt){
      const s=this.state;
      if(!s)return;
      const ai=this.world.env.parkRaceAI?.(s,dt);
      if(Array.isArray(ai))s.ai=ai.slice(0,3).map(r=>({
        key:r.key,at:r.at||0,finish:r.finish??null,status:r.retired?"out":undefined,place:1
      }));
    }
    rank(){
      const s=this.state;
      if(s)[...s.members,...s.ai].sort(order).forEach((row,i)=>{row.place=i+1;});
    }
    finishIfDone(now){
      const s=this.state;
      if(!s||s.phase==="grid"||s.phase==="results")return;
      if(s.members.some(m=>m.status==="racing"||m.status==="ready"))return;
      const clock=this.time(now),tail=s.ai.filter(r=>r.finish===null&&r.status!=="out");
      if(tail.length&&s.members.some(m=>m.status==="finished")&&clock<Math.min(1200,this.finishDeadline))return;
      for(const r of tail)r.status="out";
      this.stopped=Math.max(0,Math.min(1200,clock));s.phase="results";
      this.updateAI(0);this.rank();this.runs.clear();
    }
    tick(now){
      const world=this.world,s=this.state;
      if(!world.host||!s)return;
      let joined=false;
      for(const who of world.session.sharedPeers)if(!this.knownPeers.has(who)){this.knownPeers.add(who);joined=true;}
      for(const who of this.knownPeers)if(!world.session.sharedPeers.has(who))this.knownPeers.delete(who);
      const dt=Math.max(0,(now-this.last)/1000);this.last=now;
      let changed=false;
      if(s.phase==="count"&&now>=this.zero){
        s.phase="race";for(const m of s.members)if(m.status==="ready")m.status="racing";
        changed=true;
      }
      if(s.phase==="race"||s.phase==="count"){
        const clock=this.time(now);
        for(const m of s.members){
          if(m.status==="out"||m.status==="finished")continue;
          const v=world.vehicles.get(m.key),run=this.runs.get(m.id);
          // Wheel samples can cover the preceding quarter second. Let all
          // crossings from that interval arrive before awarding a place.
          if(run.finish!==null){
            if(clock-run.finish>=.30){m.status="finished";m.finish=run.finish;changed=true;}
            continue;
          }
          if(!v||v.wrecked||world.occupant(v,"driver")!==m.id||clock>=1200||clock>=this.finishDeadline){
            m.status="out";changed=true;continue;
          }
          // Guests steer their own cars; score the newest accepted wheel position,
          // independently of the interpolation used for the host's camera.
          const wheel=m.id===world.me?null:world.samples.get(m.key)?.to;
          const x=wheel?wheel[0]:v.x,z=wheel?wheel[1]:v.z;
          if(s.phase==="count"){run.prev={x,z};continue;}
          if(x===run.v.x&&z===run.v.z)continue;
          const age=Math.max(0,clock-Math.max(0,run.time));
          if(Math.hypot(x-run.prev.x,z-run.prev.z)>8+150*Math.min(1,age))run.prev={x,z};
          Object.assign(run.v,{x,z,speed:wheel?wheel[3]:v.speed});
          // An idle period before moving does not count as time spent crossing the line.
          const sample=Math.min(age,.25,m.id===world.me?dt:Infinity);
          run.time=clock-sample;
          if(run.step(sample)){
            this.finishDeadline=Math.min(this.finishDeadline,clock+90);changed=true;
          }
          m.at=run.progress;m.gate=run.gate;m.lap=run.lap;
        }
        this.updateAI(clock>=Math.min(1200,this.finishDeadline)?0:Math.min(dt,.25));
        for(const r of s.ai)if(r.finish!==null)this.finishDeadline=Math.min(this.finishDeadline,r.finish+90);
        this.rank();this.finishIfDone(now);
      }
      this.publish(now,changed||joined);
    }
    publish(now,force=false){
      const world=this.world,s=this.state;
      if(!world.session.sharedPeers.size||!force&&now<this.nextPacket)return;
      this.nextPacket=now+200;
      const pack=r=>[Math.round(r.at*10),millis(r.finish),r.place];
      const board=s?[s.id,s.event,s.phase,s.leader,s.members.map(m=>[m.id,m.name,m.key,m.slot,m.lap,m.gate,m.status,...pack(m)]),
        s.ai.map(r=>[r.key,...pack(r)])]:null;
      // Keep the existing four-field opponent rows readable by older guests.
      const retired=s?.ai.filter(r=>r.status==="out").map(r=>r.key)||[];
      const content=JSON.stringify([board,retired]);
      if(!force&&content===this.lastPacket&&now<this.heartbeat)return;
      this.heartbeat=now+1000;this.lastPacket=content;
      world.session.sendWorld({op:"palma-state",n:++this.sequence,board,retired,host:Math.round(now),clock:millis(this.time(now))});
    }
    receive(sender,p){
      const world=this.world;
      if(world.host){
        if(p.op==="palma-action"&&world.session.sharedPeers.has(sender))this.apply(sender,p);
        return;
      }
      if(sender!=="host")return;
      if(p.op==="palma-notice"){
        if(typeof p.text==="string"&&p.text.length<=160)world.env.parkRaceNotice?.(p.text);
        return;
      }
      if(p.op!=="palma-state"||!Number.isSafeInteger(p.n)||p.n<=this.seen||!Number.isSafeInteger(p.host)||p.host<0||
        !Number.isInteger(p.clock)||p.clock< -3000||p.clock>1201000)return;
      if(p.board===null){this.seen=p.n;this.state=null;return;}
      if(!Array.isArray(p.board)||p.board.length!==6)return;
      const [id,event,phase,leader,humans,opponents]=p.board,course=typeof event==="string"&&BayMotorPark.byId(event);
      if(!Number.isSafeInteger(id)||id<1||!sharedEvent(course)||!phases.includes(phase)||!participant(leader)||
        !Array.isArray(humans)||!humans.length||humans.length>8||!Array.isArray(opponents)||opponents.length>(course.circuit?3:1))return;
      const members=[],ai=[],ids=new Set(),keys=new Set(),slots=new Set(),places=new Set();
      const standing=(row,key,at,finish,place)=>{
        if(!BayFriendWorld.validVehicleId(key)||keys.has(key)||!Number.isInteger(at)||Math.abs(at)>10000000||
          !(finish===null||validMs(finish))||!Number.isInteger(place)||place<1||place>humans.length+opponents.length||places.has(place))return false;
        keys.add(key);places.add(place);Object.assign(row,{key,at:at/10,finish:seconds(finish),place});return true;
      };
      for(const row of humans){
        if(!Array.isArray(row)||row.length!==10)return;
        const [who,name,key,slot,lap,gate,status,at,finish,place]=row,m={id:who,name,slot,lap,gate,status};
        if(!participant(who)||ids.has(who)||typeof name!=="string"||!name.length||name.length>20||!Number.isInteger(slot)||slot<0||slot>7||slots.has(slot)||
          !Number.isInteger(lap)||lap<1||lap>course.laps||!Number.isInteger(gate)||gate<1||gate>course.points.length||
          !statuses.includes(status)||(status==="finished")!==(finish!==null)||!standing(m,key,at,finish,place))return;
        ids.add(who);slots.add(slot);members.push(m);
      }
      if(!ids.has(leader))return;
      for(const row of opponents){
        const car={};
        if(!Array.isArray(row)||row.length!==4||
          !(course.circuit?BayMotorPark.fleetNumber(row[0]):row[0]==="marquee-mile/paz")||!standing(car,...row))return;
        ai.push(car);
      }
      if(p.retired!==undefined){
        if(!Array.isArray(p.retired)||p.retired.length>ai.length)return;
        for(const key of p.retired){
          const car=ai.find(r=>r.key===key);
          if(!car||car.finish!==null||car.status==="out")return;
          car.status="out";
        }
      }
      this.seen=p.n;
      const now=world.env.now();this.offset=Math.min(this.offset,now-p.host);
      // Use the midpoint of the quickest round trip if both ends support it.
      this.zero=p.host-p.clock+(world.duel?.offset??this.offset);this.stopped=seconds(p.clock);
      this.state={id,event,phase,leader,members,ai};
    }
  }
  globalThis.BayFriendPalma={Timing};
})();
