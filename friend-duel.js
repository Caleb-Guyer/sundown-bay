/* One pair at a time. The room host judges both bumper crossings from
   accepted wheel samples. No player can submit a time or name the winner. */
(() => {
  "use strict";
  const member=id=>id==="host"||typeof id==="string"&&/^guest[1-7]$/.test(id);
  const reasons=["","Called off","Driver left","Jumped the light","Off course","Time expired","Crossing in use"];
  const side=(r,v)=>BayOnGreen.relative(r,v);
  const validTime=n=>Number.isSafeInteger(n)&&n>=0;
  const clock=t=>(t/1000).toFixed(3)+" s";
  const stamp=t=>Math.round(t);
  class Timing {
    constructor(world){this.world=world;this.reset();}
    clear(){
      if(this.signal)delete this.signal.duelLamp;
      this.signal=this.state=null;
    }
    reset(){
      this.clear();
      this.supported=false;this.offset=null;this.probeAt=0;this.ping=null;this.samples=[];
      this.serial=0;this.seq=0;this.seen=0;this.next=0;this.started=0;this.lastResult=0;this.withdrawing=0;
    }
    // Browser time origins differ. Estimate guest minus host time without
    // requiring wall-clock agreement, filtering delayed/buffered replies.
    probe(now){
      if(this.world.host||!this.supported||now<this.probeAt)return;
      this.ping=stamp(now);this.probeAt=now+(this.samples.length<3?600:8000);
      this.world.session.sendWorld({op:"race-clock",sent:this.ping},"host");
    }
    calibrate(sender,p){
      const w=this.world,now=w.env.now();
      if(!validTime(p.sent))return;
      if(w.host){
        if(!w.session.sharedPeers.has(sender)||p.host!==undefined)return;
        w.session.sendWorld({op:p.op,sent:p.sent,host:stamp(now)},sender);return;
      }
      if(sender!=="host"||this.ping!==p.sent||!validTime(p.host))return;
      this.ping=null;
      const rtt=now-p.sent;
      if(rtt< -1||rtt>1500)return;
      this.samples.push({rtt,offset:(now+p.sent)/2-p.host});
      if(this.samples.length>6)this.samples.shift();
      this.offset=this.samples.reduce((a,b)=>a.rtt<=b.rtt?a:b).offset;
    }
    wheelStamp(){
      if(!this.busy||this.offset==null)return undefined;
      return stamp(this.world.env.now()-this.offset);
    }
    get index(){return this.state?.ids.indexOf(this.world.me)??-1;}
    get busy(){return this.index>=0&&this.state.phase!=="done";}
    name(id){return this.world.session.names.get(id)||"Room driver";}
    vehicle(id){
      const seat=this.world.seat(id);
      return seat?.side==="driver"&&seat.v&&!seat.v.wrecked?seat.v:null;
    }
    pair(id,other,approach=false){
      const v=this.vehicle(id),u=this.vehicle(other);
      if(!v||!u||v===u||Math.hypot(u.x-v.x,u.z-v.z)>(approach?30:7.5))return null;
      for(const r of BayOnGreen.routes){
        if(Math.abs(v.x-r.x)>48||Math.abs(v.z-r.z)>48)continue;
        const x=side(r,v),y=side(r,u);
        if(approach){
          if([x,y].every(q=>q.x>0&&q.x<7&&q.z< -9&&q.z> -44)&&[v,u].every(o=>Math.cos(o.yaw-r.yaw)>.85))return r;
        }else if(BayOnGreen.lined(r,v)&&BayOnGreen.lined(r,u)&&Math.abs(x.x-y.x)>=1.9&&
          Math.abs(BayOnGreen.nose(r,v)-BayOnGreen.nose(r,u))<1.8)return r;
      }
      return null;
    }
    candidate(approach=false){
      const w=this.world;
      if(!w.live||this.state||!w.host&&!this.supported||!w.session.sharedPeers.size)return null;
      for(const seats of w.seats.values()){
        const other=seats[0];if(!other||other===w.me)continue;
        const route=this.pair(w.me,other,approach);
        if(route)return {route,other};
      }
      return null;
    }
    honk(){
      const s=this.state;
      if(this.busy){
        const accept=s.phase==="ask"&&this.index===1;
        this.request(accept?"yes":"out",s.id);return true;
      }
      const pair=this.candidate();
      if(!pair){
        if(!this.candidate(true))return false;
        this.world.env.duelLineup();return true;
      }
      this.request("ask",0,pair.other);return true;
    }
    request(verb,id,other){
      const w=this.world,p={op:"duel",verb,id,other};
      if(w.host)this.act(w.me,p);
      else w.session.sendWorld(p,"host");
    }
    withdraw(){
      if(this.busy&&this.withdrawing!==this.state.id){
        this.withdrawing=this.state.id;this.request("out",this.state.id);
      }
    }
    act(who,p){
      const w=this.world,s=this.state,now=w.env.now();
      if(!member(who)||p.id!==(s?.id||0))return;
      if(!s){
        if(p.verb!=="ask"||!member(p.other)||p.other===who)return;
        const r=this.pair(who,p.other);
        if(!r)return;
        this.state={id:++this.serial,ids:[who,p.other],route:r,phase:"ask",until:now+15000,
          zero:now,at:[0,0],times:[0,0],reason:0};
        this.publish(now);return;
      }
      if(s.phase==="done"||!s.ids.includes(who))return;
      if(p.verb==="out")return this.end(1);
      if(p.verb!=="yes"||s.ids[1]!==who||s.phase!=="ask")return;
      if(this.pair(...s.ids)!==s.route)return this.end(1);
      const light=w.env.duelLight(s.route);
      if(!light||light.call)return this.end(6);
      const wait=BayCrosswalk.untilGreen(light,w.env.duelStreetTime(),s.route.yaw===0);
      this.signal=light;s.phase="count";s.zero=now+wait*1000;s.until=s.zero+30000;
      this.starts=s.ids.map(id=>BayOnGreen.nose(s.route,this.vehicle(id)));
      this.points=this.starts.map(at=>({at,t:now}));
      this.publish(now);
    }
    leave(who){
      if(this.state?.ids.includes(who))this.end(2);
    }
    end(reason){
      const s=this.state;
      if(!s||s.phase==="done")return;
      const now=this.world.env.now();
      s.phase="done";s.reason=reason;s.until=now+(reason?3100:5500);
      this.publish(now);
    }
    finish(){
      const s=this.state,i=this.index;
      if(i>=0&&s.phase==="count"&&s.id>this.started){
        this.started=s.id;this.world.env.duelStart(s.route);
      }
      if(i<0||s.phase!=="done"||s.id<=this.lastResult)return;
      this.lastResult=s.id;
      const [a,b]=s.times;
      if(s.reason||a===b||s.id!==this.started||this.withdrawing===s.id)return;
      this.world.env.duelFinish(s.times[i]<s.times[1-i],s.route,s.times[i]);
    }
    publish(now){
      const w=this.world,s=this.state;
      this.next=now+100;
      const board=s?[s.id,s.ids,s.route.id,s.phase,stamp(s.zero),s.at.map(x=>stamp(x*100)),s.times,s.reason]:null;
      w.session.sendWorld({op:"duel",seq:++this.seq,board,host:stamp(now)});
      if(s)this.finish();
    }
    receive(sender,p){
      const w=this.world;
      if(p.op==="race-clock")return this.calibrate(sender,p);
      if(w.host){
        if(w.session.sharedPeers.has(sender))this.act(sender,p);
        return;
      }
      if(sender!=="host"||!validTime(p.seq)||p.seq<=this.seen||!validTime(p.host))return;
      if(p.board===null){this.seen=p.seq;this.clear();return;}
      if(!Array.isArray(p.board)||p.board.length!==8)return;
      const [id,ids,r,phase,start,at,times,reason]=p.board,route=BayOnGreen.route(r);
      if(!route||!validTime(id)||!id||!Array.isArray(ids)||ids.length!==2||!ids.every(member)||ids[0]===ids[1]||
        !["ask","count","run","done"].includes(phase)||!validTime(start)||Math.abs(start-p.host)>40000||
        !Array.isArray(at)||at.length!==2||!at.every(x=>Number.isInteger(x)&&Math.abs(x)<=12000)||
        !Array.isArray(times)||times.length!==2||!times.every(x=>validTime(x)&&x<=30000)||
        !validTime(reason)||reason>=reasons.length||phase==="done"&&!reason&&times.some(t=>!t))return;
      this.seen=p.seq;this.clear();
      const now=w.env.now(),zero=start+(this.offset??(now-p.host));
      this.state={id,ids,route,phase,zero,at:at.map(x=>x/100),times,reason,until:now+(phase==="done"?6500:3500)};
      this.signal=w.env.duelLight(route);
      this.finish();
    }
    measure(i,now){
      const w=this.world,s=this.state,r=s.route,id=s.ids[i],v=this.vehicle(id);
      if(!v)return 2;
      if(s.times[i])return 0;
      // Rendered room cars deliberately trail behind the last wheel packet.
      // Use its true position/time here, interpolating through the finish.
      const sample=id===w.me?null:w.samples.get(w.key(v));
      if(sample&&now-sample.t>2200)return 2;
      const q=sample?{kind:v.kind,x:sample.to[0],z:sample.to[1],yaw:sample.to[2],speed:sample.to[3]}:v;
      const x=side(r,q).x,at=BayOnGreen.nose(r,q),t=sample?.at??now,p=this.points[i];
      if(t<=p.t)return 0;
      if(t<s.zero&&at>this.starts[i]+.85)return 3;
      if(Math.abs(x)>8||at<BayOnGreen.line-5||Math.abs(at-p.at)>2+(t-p.t)*.1)return 4;
      if(at>=r.finish&&p.at<r.finish){
        if(x< -6.6||x>7.2||Math.cos(q.yaw-r.yaw)<.65)return 4;
        const time=stamp(p.t+(r.finish-p.at)/(at-p.at)*(t-p.t)-s.zero);
        if(time<=0||time>30000)return 5;
        s.times[i]=time;s.until=Math.min(s.until,now+12000);
      }
      this.points[i]={at,t};
      return 0;
    }
    tick(now){
      const w=this.world,s=this.state;
      this.probe(now);
      if(!s)return;
      if(!w.host&&now>s.until){this.clear();return;}
      if(this.signal){
        // Guests can join the city at different points in its 14-second
        // signal cycle. Mirror the host's light for this crossing only.
        const t=(now-s.zero)/1000;
        if(s.phase==="ask"||s.reason||t>7)delete this.signal.duelLamp;
        else this.signal.duelLamp=((t>=0&&t<7)||(t< -7&&t>= -14))===(s.route.yaw===0)?"ns":"ew";
      }
      if(!w.host)return;
      if(now>s.until){
        if(s.phase!=="done")return this.end(5);
        this.clear();this.publish(now);return;
      }
      if(s.phase==="done")return;
      if(s.ids.some(id=>!this.vehicle(id)))return this.end(2);
      if(s.phase==="ask"){
        if(this.pair(...s.ids,true)!==s.route)return this.end(1);
        if(now>=this.next){this.publish(now);this.next=now+1000;}
        return;
      }
      if(s.phase==="count"&&this.signal.call)return this.end(6);
      if(s.phase==="count"&&now>=s.zero){s.phase="run";this.next=0;}
      const reason=this.measure(0,now)||this.measure(1,now);
      if(reason)return this.end(reason);
      // Compare both at a shared instant even when one is a local car.
      for(let i=0;i<2;i++){
        const p=this.points[i],v=this.vehicle(s.ids[i]);
        const speed=w.samples.get(w.key(v))?.to[3]??v.speed;
        s.at[i]=s.times[i]?s.route.finish:Math.min(s.route.finish-.01,p.at+speed*Math.min(.25,Math.max(0,now-p.t)/1000));
      }
      if(s.times[0]&&s.times[1])return this.end(0);
      if(now>=this.next){this.publish(now);if(s.phase==="count")this.next=now+600;}
    }
    get place(){
      const i=this.index,s=this.state;
      if(i<0||s.reason||!["run","done"].includes(s.phase))return 0;
      const lead=s.phase==="done"?s.times[1-i]-s.times[i]:s.at[i]-s.at[1-i];
      return Math.abs(lead)<.01?0:lead>0?1:2;
    }
    hud(){
      const w=this.world,s=this.state,i=this.index;
      if(i<0){
        const at=this.candidate();
        if(at)return ["H","Challenge "+this.name(at.other)+" to the "+at.route.landmark];
        const near=this.candidate(true);
        return near?["","Stop side by side before the crosswalk · H to race "+this.name(near.other)]:null;
      }
      const j=1-i,other=this.name(s.ids[j]),elapsed=w.env.now()-s.zero,r=s.route;
      if(s.phase==="ask")return ["H",i?"Race "+other+" to the "+r.landmark:"Waiting for "+other+" · Cancel"];
      const objective=(title,text)=>w.env.duelHud(r.street,title,text);
      if(s.phase==="done"){
        if(s.reason)return ["","Duel · "+reasons[s.reason]];
        objective(this.place?(this.place===1?"Won by ":"Lost by ")+clock(Math.abs(s.times[i]-s.times[j])):"Dead heat","You  "+clock(s.times[i])+"  /  "+other+"  "+clock(s.times[j]));
        return ["","Finish · "+r.landmark];
      }
      if(elapsed<0){
        objective("Green in "+Math.ceil(-elapsed/1000),other+(elapsed< -7000?" · Wait for the next cycle":" · Hold before the crosswalk"));
        return ["H","Cancel race"];
      }
      const delta=s.at[i]-s.at[j];
      objective((elapsed<800?"GO · ":"")+(s.times[i]?clock(s.times[i]):Math.ceil(r.finish-s.at[i])+" m to go"),
        other+" · "+Math.abs(delta).toFixed(1)+" m "+(delta>=0?"behind":"ahead"));
      return ["H",s.times[i]?"Waiting for the second car · Cancel":"Withdraw · "+r.landmark+" · "+clock(elapsed)];
    }
  }
  globalThis.BayFriendDuel={Timing};
})();
