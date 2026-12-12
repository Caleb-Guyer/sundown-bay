/* Short stops in free roam. The host owns the four curbs, not the players' wallets. */
(() => {
  "use strict";
  const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const curbs=[
    {id:"nita",name:"Nita Reyes",style:4,x:144,z:-108,dir:1,color:"#a04e38",place:"Ocean Drive",fee:65,
      ask:"She turns over, then coughs. Give me a tap when the needle hits the green.",again:"Hey, my good-luck charm. Same trick as last time?",
      clue:"Behind Sol FM there’s an amber lamp. My brother put a cover over his old racer and never came back."},
    {id:"otis",name:"Otis Kemp",style:2,x:-144,z:104,dir:1,color:"#54857f",place:"Port Sol",fee:75,
      ask:"I’ll turn the key. Tap right on the green so this old girl hears us both.",again:"It ran all the way to work last time. I made the mistake of turning it off.",
      clue:"Look across the road from Bottle Alley. A rally driver used to keep her car in the shed with the amber lamp."},
    {id:"kit",name:"Kit Navarro",style:1,x:72,z:104,dir:1,fee:105,
      to:{x:-138.6,z:-108,name:"Port Sol fish market"},ask:"Missed the fish truck. Can you drop me by the market?",again:"I saved you a seat on the boat. Got one in here for me?",
      story:"Every Tuesday I tell Dad I’ll be early. Every Tuesday he leaves me the worst apron.",thanks:"There he is. Yep, yellow apron again. Thanks for the lift."},
    {id:"dee",name:"Dee Lin",style:3,x:-72,z:-36,dir:-1,fee:115,
      to:{x:149.4,z:112,name:"Ocean Drive · North beach"},ask:"The last bus went right by. Are you going up to North beach?",again:"You know the way. Same spot by North beach?",
      story:"My sister plays the sunset set. If she sees me first she makes me do the harmonies.",thanks:"Hear that? She kept my verse. I owe you one."}
  ];
  const phases=["off","wait","fix","board","ride","out","done","lost"];
  const riding=s=>s.phase==="ride"||s.phase==="board"||s.phase==="out";
  const member=id=>id==="host"||/^guest[1-7]$/.test(id);
  const count=x=>Number.isSafeInteger(x)&&x>=0?Math.min(x,99999999):0;
  function read(raw){
    const result={};
    for(const {id} of curbs){
      const m=raw?.[id];result[id]={help:count(m?.help),hurt:count(m?.hurt),last:m?.last===-1?-1:m?.last===1?1:0};
    }
    return result;
  }
  function merge(book,other){
    const next=read(other);
    for(const id in next)if(next[id].help+next[id].hurt>book[id].help+book[id].hurt)book[id]=next[id];
  }
  // Board at the curbside door. The parcel stays on the pavement until the door opens.
  function door(v){
    const p=BayCarAccess.outside(bayCarLayout(v.kind),1);
    return BayDriving.world(v,p.x,p.z);
  }
  const freeAt=(s)=>s.phase==="wait"||s.phase==="fix";
  class Stops{
    constructor(env){
      this.env=env;
      this.stops=curbs.map((spec,i)=>{
        const {id,name,style,x,z,dir,color}=spec;
        const start={x:x+dir*7.82,z:z+(color?1.42:0),yaw:-dir*Math.PI/2};
        const person={...start,id:"curb-"+id,passing:true,name,style,role:"local",streetPost:true};
        const bay=color&&env.addCar("hatch",color,x+dir*5.69,z,dir>0?0:Math.PI,null,0,"roadside/"+id);
        return {i,spec,start,p:person,bay,phase:"off",age:0,rev:0,who:"",key:"",helper:"",v:null};
      });
      this.live=false;this.next=0;this.time=0;
    }
    get me(){return this.env.world()?.live?this.env.world().me:"host";}
    get host(){return this.me==="host";}
    record(s){return this.env.book()[s.spec.id];}
    aboard(v){return v.curbRider;}
    reserved(v){return this.stops.some(s=>riding(s)&&s.v===v);}
    outside(s){return s.phase!=="off"&&s.phase!=="ride"&&!s.p.down&&!s.p.streetClaimLook;}
    present(s){return !s.bay||!s.bay.wrecked&&gap(s.bay,s.start)<3.55;}
    pose(who){return who===this.me?this.env.pos():this.env.peer(who);}
    available(){
      if(!this.env.free())return false;
      const c=this.env.car();
      return !c||!c.wrecked&&!c.rollover&&!c.jumpFlight;
    }
    greet(s){
      const m=this.record(s);
      if(m.last<0)return s.bay?"You took off on me last time. You staying this time?":"Last time you left me on the road. Promise you’ll stop this time?";
      return m.help?s.spec.again:s.spec.ask;
    }
    snapshot(s){
      return ["state",s.i,s.rev,s.phase,s.who,s.helper,s.key,Math.round(Math.min(600,s.age)*10)];
    }
    sync(){
      if(this.live&&this.host)for(const s of this.stops)this.env.send(this.snapshot(s));
    }
    enter(s,phase,who="",key="",helper="",v=null,age=0){
      const old=s.phase,oldCar=s.v,me=this.me,p=s.p,e=this.env;
      if(oldCar&&oldCar.curbRider===p)delete oldCar.curbRider;
      if(oldCar&&riding(s)&&!oldCar.wrecked)oldCar.passengerDoor=0;
      if(v&&phase==="ride")v.curbRider=p;
      if(phase==="lost"&&oldCar&&!p.down){
        const q=door(oldCar);
        Object.assign(p,e.clear(q,oldCar)?q:s.start);
      }
      s.animating=false;
      if(riding(s)&&!["board","ride","out"].includes(phase)&&s.who===me)e.endRoute();
      Object.assign(s,{phase,who,key,helper,v,age,cancel:false,wait:0,stop:0,retry:0,story:false});
      p.moving=false;
      if(phase==="wait"){
        Object.assign(p,s.start);s.greeted=false;
      }else if(phase==="fix"&&who===me){
        e.speak(p.name,this.greet(s));e.note("One more tap","Press F when the needle is in the green.",3);
      }else if(phase==="board"&&who===me){
        e.speak(p.name,this.greet(s));e.note(p.name,"Stay still while I get in.",2.2);
      }else if(phase==="ride"&&who===me){
        e.startRoute(s.spec.to);e.note(p.name,s.spec.to.name+"  ·  $"+s.spec.fee,4);
      }else if(phase==="out"&&v){
        Object.assign(p,door(v));p.yaw=v.yaw+Math.PI/2;
      }else if(phase==="done"){
        if(!s.bay){
          const at=s.spec.to;
          Object.assign(p,{x:at.x+2.4,z:at.z,yaw:-Math.PI/2});
        }
      }
      if((phase==="done"||phase==="lost")&&(who===me||helper===me)&&old!=="off"&&old!==phase){
        const m=this.record(s),won=phase==="done";
        const pay=won?(who===me?s.spec.fee:35)+(m.last>0?15:0):0;
        if(won)m.help++;else m.hurt++;
        m.last=won?1:-1;
        e.settle(pay);
        if(won){
          e.speak(p.name,s.spec.clue||s.spec.thanks);
          e.note((who===me?(s.bay?"Back on the road":"Ride complete"):"Helping hand")+"  ·  +$"+pay,
            p.name+(m.help>1?" remembered you  ·  $15 extra":" will remember that"),4.4);
        }else e.note(p.name,"I'll make my own way.",3);
      }
    }
    change(s,phase,who="",v=null,helper=""){
      const key=v?(this.env.world()?.key(v)||v.garageKey):"";
      s.rev++;
      this.enter(s,phase,who,key,helper,v);
      if(this.live)this.env.send(this.snapshot(s));
    }
    receive(who,a){
      if(!this.env.world()?.live||!member(who)||!Number.isInteger(a[1]))return;
      if(!this.live){this.reset(true);this.ready=true;}
      const s=this.stops[a[1]];if(!s)return;
      const [cmd,,rev,phase,driver,helper,key,age]=a;
      if(!Number.isSafeInteger(rev)||rev<0)return;
      if(cmd==="act"&&this.host&&rev===s.rev&&a.length===5){
        this.act(s,who,phase,driver);return;
      }
      if(cmd!=="state"||who!=="host"||this.host||rev<s.rev||a.length!==8||!phases.includes(phase)||
         driver!==""&&!member(driver)||helper!==""&&!member(helper)||typeof key!=="string"||
         !Number.isInteger(age)||age<0||age>6000)return;
      const moving=["board","ride","out"].includes(phase);
      if(moving&&(s.bay||!driver||!key)||phase==="fix"&&!s.bay)return;
      const v=moving?this.env.world().vehicles.get(key):null;
      if(moving&&(!v||!BayDriving.cars[v.kind]))return;
      if(s.rev===rev&&s.phase===phase)return;
      s.rev=rev;this.enter(s,phase,driver,key,helper,v,age/10);
    }
    request(s,op,key=""){
      if(this.host)this.act(s,"host",op,key);
      else this.env.send(["act",s.i,s.rev,op,key]);
    }
    act(s,who,op,key){
      const e=this.env,f=e.world(),q=this.pose(who);if(!q||s.p.down||!this.present(s))return;
      const close=gap(q,s.start);
      if(op==="fix"&&s.phase==="wait"&&s.bay&&close<3.45&&(who===this.me?!e.car():q.kind==="foot")){
        this.change(s,"fix",who);return;
      }
      if(op==="start"&&s.phase==="fix"&&close<3.45&&s.age>.32&&
          (who===this.me?!e.car():q.kind==="foot")){
        this.change(s,"done",s.who,null,who!==s.who?who:"");return;
      }
      if(op==="board"&&s.phase==="wait"&&!s.bay&&close<8&&typeof key==="string"){
        const v=who===this.me?e.car():f.vehicles.get(key);
        if(!v||v.wrecked||!BayDriving.cars[v.kind]||Math.abs(v.speed)>1.25||gap(v,s.start)>8||
           f?.live&&(f.occupant(v,"driver")!==who||f.occupant(v,"passenger"))||
           e.occupied(v)||this.reserved(v)||!e.clear(door(v),v)||BayDriving.local(v,s.start.x,s.start.z).x<.95)return;
        this.change(s,"board",who,v);return;
      }
      if(op==="cancel"&&s.who===who&&riding(s))this.change(s,"lost",who);
    }
    reset(live){
      this.live=live;this.time=0;this.next=0;
      for(const s of this.stops){
        s.rev=0;this.enter(s,"off");
      }
      if(this.host){
        this.change(this.stops[0],"wait");
        this.change(this.stops[Math.random()<.5?2:3],"wait");
      }
    }
    // A fresh stop can appear only out of sight of every driver in the room.
    rotate(){
      const observers=[this.env.pos()];
      if(this.live)for(const p of this.env.peers())if(p.kind!=="away")observers.push(p);
      const away=at=>observers.every(q=>gap(q,at)>93);
      for(const s of this.stops){
        if(s.p.down||!away(s.p)||!away(s.start))continue;
        if(s.phase==="off"&&s.age>12&&this.present(s)||
           s.phase==="lost"&&s.age>85&&this.present(s)||
           s.phase==="done"&&s.age>135&&this.present(s))this.change(s,"wait");
        else if(s.phase==="wait"&&s.age>70&&Math.random()<.28)this.change(s,"off");
      }
    }
    move(s,goal,dt){
      const p=s.p,d=gap(p,goal),step=Math.min(d,2.22*dt);
      if(d<.05){p.moving=false;return true;}
      p.yaw=Math.atan2(goal.x-p.x,goal.z-p.z);p.moving=true;
      p.x+=(goal.x-p.x)*step/d;p.z+=(goal.z-p.z)*step/d;
      p.phase=((p.phase||0)+step*4.4)%(Math.PI*2);
      return step>=d;
    }
    animateDoor(s,progress,dt){
      const m=s.motion??=new BayPlayerMotion();
      s.animating=true;s.p.moving=false;
      BayCarAccess.pose(s.v,1,progress,s.p,m,this.env.ground,dt,true);
    }
    ride(s,dt){
      const {who,v,p,spec}=s,e=this.env,world=e.world();
      if(who===this.me&&(!this.available()||e.car()!==v||p.down)&&!s.cancel){
        s.cancel=true;this.request(s,"cancel");return;
      }
      if(this.host&&(p.down||v.wrecked||v.rollover||this.live&&world.occupant(v,"driver")!==who)){
        this.change(s,"lost",who);return;
      }
      if(s.phase==="board"){
        if(this.host&&(Math.abs(v.speed)>1.8||gap(v,s.start)>8||s.age>6)){this.change(s,"lost",who);return;}
        if(s.animating||this.move(s,door(v),dt)){
          s.wait+=dt;
          this.animateDoor(s,Math.min(1,s.wait/.89),dt);
          if(this.host&&s.wait>=.89)this.change(s,"ride",who,v);
        }
      }else if(s.phase==="ride"){
        p.x=v.x;p.z=v.z;p.yaw=v.yaw;
        if(who===this.me&&!s.story&&s.age>6&&gap(v,spec.to)>35){e.speak(p.name,spec.story);s.story=true;}
        if(!this.host)return;
        if(gap(v,spec.to)<7&&Math.abs(v.speed)<.9&&e.clear(door(v),v)){
          s.stop=(s.stop||0)+dt;
          if(s.stop>.55){
            const friend=this.live&&Array.from(world.seats.get(s.key)||[]).find(id=>id&&id!==who);
            this.change(s,"out",who,v,friend||"");
          }
        }else s.stop=0;
      }else{
        if(s.age<.89&&Math.abs(v.speed)<1.2){this.animateDoor(s,1-s.age/.89,dt);return;}
        v.passengerDoor=0;s.animating=false;
        const end={x:spec.to.x+2.4,z:spec.to.z};
        const arrived=this.move(s,end,dt);
        if(this.host&&s.age>.55&&(arrived||s.age>5))this.change(s,"done",who,null,s.helper);
      }
    }
    tick(dt){
      const e=this.env,live=!!e.world()?.live;
      if(!this.ready||live!==this.live){this.reset(live);this.ready=true;}
      this.time+=dt;
      if(this.host&&this.time>=this.next){this.next=this.time+9+Math.random()*14;this.rotate();}
      const at=e.pos();
      for(const s of this.stops){
        s.age+=dt;
        if(s.phase==="off"||s.phase==="lost"||s.phase==="done")continue;
        if(riding(s)){this.ride(s,dt);continue;}
        if(this.host&&(!this.present(s)||s.p.down)){
          const culprit=e.car()===s.bay||s.p.down&&gap(at,s.p)<6;
          this.change(s,"lost",culprit?this.me:s.who);continue;
        }
        if(s.phase==="fix"&&this.host){
          const q=this.pose(s.who);
          if(!q||gap(q,s.start)>6||s.age>35){
            if(q&&gap(q,s.start)>6)this.change(s,"lost",s.who);
            else this.change(s,"wait");
            continue;
          }
        }
        if(Math.abs(at.x-s.start.x)>35||Math.abs(at.z-s.start.z)>35){s.greeted=false;continue;}
        const d=gap(at,s.start);
        if(d>28){s.greeted=false;continue;}
        if(d<17&&!s.greeted&&s.phase==="wait"&&this.available()&&e.quiet()){
          s.greeted=true;
          const m=this.record(s),first=s.p.name.split(" ")[0];
          if(m.help||m.hurt)e.speak(s.p.name,this.greet(s));
          else e.note(s.bay?first+" needs a hand":first+" needs a lift",
            s.bay?"Look for the hazard lights · Step out and press F":"Pull over for "+s.spec.to.name+" · F",3.4);
        }
      }
    }
    needle(s){return (1-Math.cos(s.age*3.3))*.5;}
    hit(s){const x=this.needle(s);return x>=.56&&x<=.92;}
    hint(){
      const e=this.env,q=e.pos(),v=e.car();
      for(const s of this.stops){
        if(riding(s)&&s.who===this.me&&v===s.v){
          if(s.phase==="ride"){
            const d=gap(q,s.spec.to);
            return [s,"",d<8?"Stop with room beside the passenger door":s.spec.to.name+" · "+Math.ceil(d)+" m"];
          }
          return [s,"","Wait for "+s.p.name.split(" ")[0]+" to get "+(s.phase==="board"?"in":"out")];
        }
        if(!this.outside(s)||Math.abs(q.x-s.p.x)>12||Math.abs(q.z-s.p.z)>12||!this.available())continue;
        const d=gap(q,s.p),name=s.p.name.split(" ")[0];
        if(s.phase==="lost")continue;
        if(s.phase==="done"){
          if(!v&&d<2.4)return [s,"F","Talk to "+s.p.name];
        }else if(s.bay&&this.present(s)){
          if(!v&&d<2.85){
            if(s.phase==="fix")return [s,"F",this.hit(s)?"Now!":s.retry>s.age?"Try again":"Tap on green",this.needle(s)];
            return [s,"F","Help "+name+" start the car · $"+s.spec.fee];
          }
          if(v&&v!==s.bay&&d<9&&Math.abs(v.speed)<4)return [s,"","Step out to help "+name];
        }else if(!s.bay&&d<6.9){
          if(!v)return [s,"F","Talk to "+s.p.name];
          if(e.occupied(v)||this.reserved(v))return [s,"",name+" needs a free front seat"];
          if(Math.abs(v.speed)>1.1)return [s,"","Pull over for "+name];
          if(BayDriving.local(v,s.p.x,s.p.z).x<.95||!e.clear(door(v),v))return [s,"","Leave room at the passenger door"];
          return [s,"F","Give "+name+" a lift · "+s.spec.to.name+" · $"+s.spec.fee];
        }
      }
      return null;
    }
    use(hint){
      const [s,k]=hint;if(k!=="F")return;
      const e=this.env;
      if(s.phase==="done"){e.speak(s.p.name,s.spec.clue||s.spec.thanks);return;}
      if(s.bay){
        if(s.phase==="wait")this.request(s,"fix");
        else if(this.hit(s))this.request(s,"start");
        else s.retry=s.age+.52;
      }else if(e.car())this.request(s,"board",e.world()?.key(e.car())||e.car().garageKey);
      else e.speak(s.p.name,this.greet(s));
    }
    // Cache just two flash states. No scenery or animation work for distant blocks.
    world(list,model,see,t,person,ground,view,colors){
      for(const s of this.stops){
        const p=s.p;
        if(!this.outside(s)||!see(p,74))continue;
        const y=ground(p.x,p.z);
        const wave=freeAt(s)&&Math.sin(t*3.8)>.05;
        if(s.animating){
          const key="curb/seat/"+p.id;
          if(!s.rig){s.rig=new BayPlayerMesh(colors[p.style],"local");view.add(key,s.rig,true);}
          if(s.rig.update(s.motion))view.updateAnimated(key);
          list.push([key,p.x,p.y,p.z,p.yaw]);continue;
        }
        p.walkWeight=p.moving?1:0;
        const skin=person(p,y,wave?4:s.phase==="done"?1:0);
        if(skin)list.push([skin,p.x,y,p.z,p.yaw]);
        if(!freeAt(s))continue;
        if(s.bay){
          const v=s.bay,key="curb/hazards/"+(Math.sin(t*7)>0?1:0);
          model(key,g=>{
            const light=key.endsWith("1")?"#ffdd68":"#a45429";
            for(const side of [-1,1]){
              g.box(side*.56,.59,-1.797,.194,.121,.05,light);
              g.box(side*.54,.56,1.728,.184,.12,.05,light);
            }
          });
          list.push([key,v.x,ground(v.x,v.z),v.z,v.yaw]);
          model("curb/warning",g=>{
            g.box(0,.036,0,.64,.072,.28,"#353736");
            const tips=[[-.29,.11,0],[0,.6,0],[.29,.11,0]];
            for(let i=0;i<3;i++)g.pole(tips[i],tips[(i+1)%3],.055,"#f46634",5);
            g.box(0,.25,0,.075,.19,.06,"#ffdc74");
          });
          const mark=BayDriving.world(v,1.77,-2.65);
          list.push(["curb/warning",mark.x,ground(mark.x,mark.z),mark.z,v.yaw]);
        }else{
          model("curb/bag",g=>{
            g.box(0,.22,0,.44,.41,.28,"#be6745");g.box(0,.42,0,.46,.04,.29,"#ffd887");
            for(const x of [-.14,.14])g.box(x,.25,0,.035,.43,.298,"#834e3c");
            g.box(0,.48,0,.19,.043,.058,"#4e4741");g.box(0,.23,.15,.14,.09,.016,"#ffeaab");
          });
          list.push(["curb/bag",p.x,y,p.z+.52,p.yaw]);
        }
      }
    }
  }
  window.BayPassing={read,merge,Stops};
})();
