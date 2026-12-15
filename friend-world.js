/* A room owns one traffic simulation. The host grants seats, and each driver
   supplies the motion of just that car. The wire carries no save data. */
(() => {
  "use strict";
  const validId=id=>typeof id==="string"&&id.length>1&&id.length<=80&&/^[a-zA-Z0-9@.:,_/-]+$/.test(id);
  const participant=id=>id==="host"||/^guest[1-7]$/.test(id);
  const seatsByName=["driver","passenger","rear-left","rear-right"];
  const isRider=(seats,id)=>!!id&&seats?.indexOf(id)>0;
  const within=(n,limit)=>Number.isFinite(n)&&Math.abs(n)<=limit;
  const round=(n,scale)=>Math.round((n||0)*scale)/scale;
  const fallPose=a=>Array.isArray(a)&&(a.length===0||a.length===15)&&a.every(n=>within(n,10000));
  const coatColor=c=>typeof c==="string"&&/^#[a-f0-9]{3}(?:[a-f0-9]{3})?$/i.test(c);
  const fallOutfit=a=>Array.isArray(a)&&a.length===6&&chartText(a[0],120)&&a[0].length>0&&a.slice(1,4).every(coatColor)&&
    a.slice(4).every(c=>c===null||coatColor(c));
  const chartPoint=p=>Array.isArray(p)&&p.length===2&&p.every(n=>within(n,2048));
  const chartText=(s,limit)=>typeof s==="string"&&s.length<=limit&&!/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/.test(s);
  function validRoute(r){
    return r===null||r&&chartPoint(r.end)&&chartText(r.name,96)&&r.name.length>0&&chartText(r.turn,160)&&
      within(r.meters,20000)&&r.meters>=0&&Array.isArray(r.line)&&r.line.length<=512&&r.line.every(chartPoint)&&
      (!r.bend||chartPoint(r.bend.point)&&within(r.bend.exit,7));
  }
  const position=(v)=>[round(v.x,100),round(v.z,100),round(v.yaw,1000),round(v.speed,100),round(v.steer,1000)];
  const validMotion=a=>Array.isArray(a)&&a.length===5&&within(a[0],2048)&&within(a[1],2048)&&within(a[2],1e5)&&within(a[3],150)&&within(a[4],6);
  const roles=["","tail","cutoff","roadblock"];
  const signal=v=>v.indicator===1?1:v.indicator===-1?-1:0;
  const sameFive=(a,b)=>a[0]===b[0]&&a[1]===b[1]&&a[2]===b[2]&&a[3]===b[3]&&a[4]===b[4];
  // Every update refers to an acknowledged full fleet, never the previous
  // update. Dropping a busy frame can't leave an old car at the wrong curb.
  function changes(base,rows){
    const out=[];
    for(let i=0;i<rows.length;i++){
      const a=base[i],b=rows[i];
      if(a[0]!==b[0]||a[1]!==b[1]||a[2]!==b[2]||a[4]!==b[4]||a[5]!==b[5]||a[6]!==b[6]||
        a[7]!==b[7]||a[9]!==b[9]||a[11]!==b[11]||!sameFive(a[10],b[10]))out.push([i,b]);
      else if(a[8]!==b[8]||!sameFive(a[3],b[3]))out.push([i,b[3],b[8]]);
    }
    return out;
  }
  function expand(base,edits){
    if(!Array.isArray(edits)||edits.length>base.length)return;
    const rows=base.slice();
    let last=-1;
    for(const edit of edits){
      if(!Array.isArray(edit))return;
      const [i,data,brakes]=edit;
      if(!Number.isInteger(i)||i<=last||i>=base.length)return;
      if(edit.length===2)rows[i]=data;
      else if(edit.length===3){
        const r=rows[i]=base[i].slice();r[3]=data;r[8]=brakes;
      }else return;
      last=i;
    }
    return rows;
  }
  const liveKinds=new Set(["coupe","hatch","cab","van","cruiser","cayo","marea","caleta","estate","solena","stepside","pumper","ambulance","wrecker"]);
  const condition=v=>(v.wrecked?1:0)|(v.windshieldBroken?2:0);
  const fittings=v=> (v.upgrades?.engine?1:0)|(v.upgrades?.tires?2:0)|(v.upgrades?.subwoofer?4:0)|
    (v.flatSide===-1?8:v.flatSide===1?16:0)|(v.flatAxle>0?32:0)|(v.customs?BayCustoms.pack(v.customs)<<6:0);
  const validFittings=n=>Number.isInteger(n)&&n>=0&&n<64*729;
  function wreckPose(v){
    if(!v.wrecked)return undefined;
    return [BayMotorBook.wreckCode(v)+(v.wrecked.flooded?32:0),round(Math.min(60,v.wrecked.age||0),10),
      round(v.pitch,1000),round(v.lean,1000),...BayMotorBook.wreckMotion(v)];
  }
  function validWreck(a){
    if(!Array.isArray(a)||!Number.isInteger(a[0])||a[0]<1||a[0]>432||
      (a[0]!==32&&!BayMotorBook.readWreck(a[0]&~32)))return false;
    return within(a[1],60)&&a[1]>=0&&within(a[2],2)&&within(a[3],2)&&(!(a[0]&32)||a.length===7)&&BayMotorBook.validWreckMotion(a,4);
  }
  function cityEvent(e){
    if(!Array.isArray(e))return false;
    if(e[0]==="passing")return ["crash","rival","find","lift"].includes(e[1])&&e.length>=3&&e.length<=22&&
      e.slice(2).every(x=>Number.isSafeInteger(x)||within(x,1e10)||typeof x==="boolean"||chartText(x,80));
    if(e[0]==="shot")return e.length===11&&e.slice(1,7).every(n=>within(n,2048))&&
      Math.hypot(e[4]-e[1],e[5]-e[2],e[6]-e[3])<=260&&Number.isInteger(e[7])&&e[7]>=1&&e[7]<=4&&
      (e[8]===""||validId(e[8]))&&["","pane","body"].includes(e[9])&&typeof e[10]==="boolean";
    if(e[0]==="prop")return e.length===3&&Number.isInteger(e[1])&&e[1]>=0&&e[1]<32&&Number.isInteger(e[2])&&Math.abs(e[2])<=315;
    return e[0]==="race"&&e.length===4&&typeof e[1]==="string"&&!!BayMotorPark.byId(e[1])&&
      ["grid","finish","out"].includes(e[2])&&Number.isInteger(e[3])&&e[3]>=0&&e[3]<=120000;
  }
  function fit(v,n){
    if(fittings(v)===n)return;
    v.customs=n>=64&&BayCustoms.accepts(v)?BayCustoms.unpack(n>>6):null;
    v.upgrades={...v.upgrades,engine:!!(n&1),tires:!!(n&2),subwoofer:!!(n&4)};
    v.flatSide=n&8?-1:n&16?1:0;
    v.flatAxle=v.flatSide?bayCarLayout(v.kind).axles[n&32?1:0]:null;v.flatLoad=v.flatSide?1:0;
  }
  const parseRow=r=>Array.isArray(r)&&r.length===12&&validId(r[0])&&liveKinds.has(r[1])&&/^#[0-9a-f]{6}$/i.test(r[2])&&
    validMotion(r[3])&&Number.isInteger(r[4])&&r[4]>=0&&r[4]<16&&["","tank","carrier"].includes(r[5])&&
    (r[6]===""||participant(r[6]))&&(r[7]===""||participant(r[7]))&&(!r[6]||r[6]!==r[7])&&within(r[8],1)&&validFittings(r[9])&&
    BayFriendContacts.validWear(r[10])&&Number.isSafeInteger(r[11])&&r[11]>=0;
  class World {
    constructor(session,env){
      this.session=session;this.env=env;this.live=false;
      this.vehicles=new Map();this.ids=new WeakMap();this.seats=new Map();this.samples=new Map();this.original=new Map();
      this.spawned=new Set();this.serial=0;this.next=0;this.epoch=0;this.lastFrame=0;this.pending=null;
      this.contacts=new BayFriendContacts.Contacts(this);
      this.palma=new BayFriendPalma.Timing(this);
      this.duel=new BayFriendDuel.Timing(this);
      this.lastDance=new BayLastDanceRoom.Room(this);
      this.racing=new Map();this.citySeq=0;this.citySeen=new Map();
      this.blockRequests=new Map();this.blockSeq=0;
      this.frontSeq=0;this.frontSeen=new Map();
      this.fleetBase=null;this.fleetReady=new Map();
    }
    city(e){
      if(!this.live||!cityEvent(e))return;
      const p={op:"city",who:this.me,serial:++this.citySeq,e};
      this.acceptCity(this.me,p,true);
      this.session.sendWorld(p,this.host?undefined:"host");
    }
    acceptCity(sender,p,local=false){
      if(!participant(p.who)||!Number.isSafeInteger(p.serial)||p.serial<1||!cityEvent(p.e))return;
      if(!local&&(this.host?sender!==p.who||sender==="host":sender!=="host"))return;
      if((this.citySeen.get(p.who)||0)>=p.serial)return;
      this.citySeen.set(p.who,p.serial);
      if(p.e[0]==="race")this.racing.set(p.who,p.e.slice(1));
      if(!local){
        this.env.cityEvent?.(p.who,p.e);
        if(this.host)this.session.sendWorld(p);
      }
    }
    get host(){return this.session.localId==="host";}
    get me(){return this.session.localId;}
    key(v){return v&&this.ids.get(v)||"";}
    occupant(v,side){return this.seats.get(this.key(v))?.[seatsByName.indexOf(side)]||"";}
    rearImpact(v,nx,nz,speed){
      const key=this.key(v),seats=this.seats.get(key);
      if(speed<17||v.kind!=="estate"||!(seats?.[2]||seats?.[3]))return;
      if(!this.host&&seats[0]!==this.me)return;
      const hit=BayCarAccess.benchImpact(v,nx,nz,speed,seats[2],seats[3],this.env.now());
      if(hit&&!this.host)this.session.sendWorld({op:"bench-impact",key,x:hit.x,z:hit.z},"host");
    }
    frontFlight(v,impact){
      const key=this.key(v),rider=this.occupant(v,"passenger");
      if(!this.live||!key||!rider)return false;
      if(!this.host&&(this.occupant(v,"driver")!==this.me||impact.roomApproved))return false;
      const p={op:"front-flight",key,rider,seq:++this.frontSeq,at:[v.x,v.z,v.yaw],
        motion:[impact.vx,impact.vz,impact.afterX,impact.afterZ,impact.speed,impact.closing??impact.speed],
        police:!!impact.policeCause};
      if(!this.host)return this.session.sendWorld(p,"host");
      return this.deliverFront(v,p);
    }
    deliverFront(v,p){
      if(p.rider!==this.me)return this.session.sendWorld(p,p.rider);
      const [vx,vz,,,speed]=p.motion,[x,z,yaw]=p.at;
      return this.env.passengerFlight(v,{vx,vz,speed,origin:{x,z,yaw},injury:Math.ceil((speed-19)*7),
        policeCause:p.police?"Patrol vehicle collision":""});
    }
    receiveFront(sender,p){
      const v=this.vehicles.get(p.key);
      if(!v||!participant(p.rider)||this.occupant(v,"passenger")!==p.rider||v.countyArmor||
        !Number.isSafeInteger(p.seq)||p.seq<1||p.seq<=(this.frontSeen.get(sender)||0)||
        !Array.isArray(p.at)||p.at.length!==3||!p.at.every(n=>within(n,4096))||
        !Array.isArray(p.motion)||p.motion.length!==6||!p.motion.every(n=>within(n,180))||typeof p.police!=="boolean")return;
      if(this.host){
        if(sender==="host"||this.occupant(v,"driver")!==sender||Math.hypot(v.x-p.at[0],v.z-p.at[1])>36)return;
        const [vx,vz,afterX,afterZ,speed,closing]=p.motion,yaw=p.at[2],nx=Math.sin(yaw),nz=Math.cos(yaw);
        const loss=BayDriving.windshieldLoss({...v,yaw},nx,nz,closing,vx,vz,afterX,afterZ);
        if(!loss||Math.abs(loss-speed)>1.5)return;
        // A driver may release the wheel on this very tick, before another
        // wheel snapshot can show the broken pane and the car's exit velocity.
        this.samples.delete(p.key);
        this.env.frontCrashPose(v,p.at,p.motion);
      }else if(sender!=="host"||p.rider!==this.me)return;
      this.frontSeen.set(sender,p.seq);
      this.deliverFront(v,this.host?{...p,seq:++this.frontSeq}:p);
    }
    available(v,preferred="",bench=true){
      const seats=this.seats.get(this.key(v))||[];
      if(!seats[0])return "driver";
      const rear=bench&&v.kind==="estate";
      if(rear&&seatsByName.indexOf(preferred)>=2&&!seats[seatsByName.indexOf(preferred)])return preferred;
      if(!seats[1]&&this.env.passengerFree(v))return "passenger";
      if(rear&&!seats[2])return "rear-left";
      if(rear&&!seats[3])return "rear-right";
      return "";
    }
    passengerRoute(v){
      const gps=this.receivedRoute;
      if(!gps||!v||this.key(v)!==gps.key)return null;
      const seats=this.seats.get(gps.key);
      return seats?.[0]===gps.driver&&isRider(seats,this.me)?gps:null;
    }
    proposedStop(v){
      const stop=this.stopRequest,seats=this.seats.get(this.key(v));
      return stop&&this.key(v)===stop.key&&seats?.[0]===this.me&&isRider(seats,stop.rider)?stop:null;
    }
    hitBlock(block,car,mask){
      const key=this.key(car);
      if(!this.live||this.host||!key||this.occupant(car,"driver")!==this.me||!block?.roomParts||block.roomRetired||
        !Number.isInteger(mask)||mask<=0||mask>=32||!within(car.x,2048)||!within(car.z,2048)||!Number.isFinite(car.yaw))return false;
      const seq=++this.blockSeq;
      BayFriendResponse.predictHit(block,seq,mask);
      this.blockRequests.set(seq,{block,until:this.env.now()+1800});
      const sent=this.session.sendWorld({op:"block-hit",key,id:block.roomId,rev:block.roomRevision,seq,mask,
        yaw:round(Math.atan2(Math.sin(car.yaw),Math.cos(car.yaw)),1000),x:round(car.x,100),z:round(car.z,100)},"host");
      if(!sent){BayFriendResponse.cancelHit(block,seq,mask);this.blockRequests.delete(seq);}
      return sent;
    }
    askForStop(v,pin){
      const key=this.key(v),seats=this.seats.get(key);
      if(!this.live||!seats?.[0]||!isRider(seats,this.me)||!pin)return false;
      const point=[pin.x,pin.z];
      if(!chartPoint(point)||!chartText(pin.name,96)||!pin.name.trim())return false;
      return this.session.sendWorld({op:"stop",key,driver:seats[0],rider:this.me,point,name:pin.name},this.host?seats[0]:"host");
    }
    publishRoute(v,pin,guide){
      const key=this.key(v),seats=this.seats.get(key);
      if(!this.live||seats?.[0]!==this.me||!seats.slice(1).some(Boolean)){this.sentRoute=null;return;}
      let route=null;
      if(pin){
        const xy=p=>[round(p.x,10),round(p.z,10)];
        const points=guide?.points||[],line=[];
        const count=Math.min(512,points.length);
        for(let i=0;i<count;i++)line.push(xy(points[Math.round(i*(points.length-1)/Math.max(1,count-1))]));
        route={end:xy(pin),name:(pin.name||"Destination").slice(0,96),meters:Math.round(guide?.meters??Math.hypot(v.x-pin.x,v.z-pin.z)),
          turn:(guide?.turn||"").slice(0,160),line};
        const turn=guide?.maneuver;
        if(turn?.point&&Number.isFinite(turn.exit))route.bend={point:xy(turn.point),exit:round(turn.exit,1000)};
        if(!validRoute(route))return;
      }
      const now=this.env.now(),state=JSON.stringify(route),last=this.sentRoute;
      const riders=seats.slice(1).filter(Boolean),crew=riders.join(",");
      if(last&&last.key===key&&last.crew===crew&&last.state===state&&now-last.at<1500)return;
      let delivered=true;
      for(const rider of riders)if(!this.session.sendWorld({op:"gps",key,driver:this.me,rider,route},this.host?rider:"host"))delivered=false;
      if(delivered)this.sentRoute={key,crew,state,at:now};
    }
    receiveCabin(sender,p){
      if(!validId(p.key))return;
      const seats=this.seats.get(p.key);
      if(!seats?.[0]||seats[0]!==p.driver||!isRider(seats,p.rider))return;
      const stop=p.op==="stop",to=stop?p.driver:p.rider;
      if(this.host?sender!==(stop?p.rider:p.driver):sender!=="host")return;
      if(stop?!chartPoint(p.point)||!chartText(p.name,96)||!p.name.trim():!validRoute(p.route))return;
      if(to!==this.me){
        if(this.host)this.session.sendWorld(p,to);
        return;
      }
      if(stop){
        this.stopRequest={key:p.key,rider:p.rider,x:p.point[0],z:p.point[1],name:p.name};
        this.env.stopRequested?.(this.stopRequest);
        return;
      }
      const r=p.route;
      this.receivedRoute=r?{key:p.key,driver:p.driver,pin:{kind:"car-gps",x:r.end[0],z:r.end[1],name:r.name},
        guide:{meters:r.meters,turn:r.turn,points:r.line.map(([x,z])=>({x,z})),
          maneuver:r.bend?{point:{x:r.bend.point[0],z:r.bend.point[1]},exit:r.bend.exit}:null}}:null;
    }
    seat(id=this.me){
      for(const [key,pair] of this.seats){
        const side=pair.indexOf(id);
        if(side!==-1)return {key,v:this.vehicles.get(key),side:seatsByName[side]};
      }
      return null;
    }
    attach(key,v){
      const old=this.vehicles.get(key);if(old&&old!==v)this.ids.delete(old);
      this.ids.set(v,key);this.vehicles.set(key,v);
    }
    scan(){
      for(const v of this.env.fleet()){
        if(this.ids.has(v)||!liveKinds.has(v.kind))continue;
        if(this.env.police(v)&&this.host)this.attach("unit:"+ ++this.serial,v);
        else if(validId(v.garageKey)&&!this.vehicles.has(v.garageKey))this.attach(v.garageKey,v);
      }
      for(const [key,v] of this.vehicles){
        if(this.host&&!this.env.exists(v)){this.vehicles.delete(key);this.seats.delete(key);this.ids.delete(v);}
      }
    }
    row(key,v){
      const s=this.seats.get(key)||[];
      const streetDriver=v.mileCar?v.owner?.phase==="drive"&&!v.owner.down&&!v.downSeats?.[-1]:!!v.path;
      // The host draws a blended pose. Relay the latest accepted driver
      // sample so the passenger doesn't sit through that same blend twice.
      const sample=s[0]&&s[0]!==this.me&&!v.wrecked&&this.samples.get(key);
      return [key,v.kind,/^#[0-9a-f]{6}$/i.test(v.color)?v.color:"#293e52",sample?sample.to:position(v),
        condition(v)|(this.env.police(v)?4:0)|(streetDriver&&!s[0]?8:0),
        v.countyArmor||"",s[0]||"",s[1]||"",round(v.brakes,100),fittings(v),BayFriendContacts.wear(v),this.contacts.revision(key)];
    }
    broadcast(target,blocks){
      if(!this.session.sharedPeers.size)return;
      // A collision or a traffic-light stop is visible to everybody, even if
      // nobody has claimed that car. Occupied vehicles and units always lead.
      const important=(k,v)=>Number(this.seats.has(k)||this.env.police(v)||!!v.ejectedPassenger||!!v.driverEjected);
      const items=[...this.vehicles].sort(([a,v],[b,w])=>important(b,w)-important(a,v));
      const rows=items.slice(0,192).map(([key,v])=>this.row(key,v));
      const benches=[],rearHits=[],wrecks=[],ejections=[],passengerFalls=[],road=[];
      for(let i=0;i<rows.length;i++){
        const row=rows[i];
        const v=this.vehicles.get(row[0]);
        if(signal(v)||row[4]&4||v.responseLights){
          const foot=v.footUnit;
          road.push([i,signal(v),row[4]&4?Math.max(1,roles.indexOf(v.role)):0,
            foot?round(v.doorAngle*v.doorSide,100):0,!!(foot&&foot.seat<=.85),!!v.responseLights]);
        }
        if(row[4]&1)wrecks.push([row[0],wreckPose(v)]);
        if(v.driverEjected)ejections.push([row[0],this.env.ejectedPose?.(v)||[]]);
        if(v.ejectedPassenger){
          const p=v.ejectedPassenger,look=p.down?.appearance;
          const outfit=look&&[look.id,...look.colors.slice(0,3),look.hair||null,look.cap||null];
          if(fallOutfit(outfit))passengerFalls.push([row[0],this.env.ejectedPose(v,1),outfit]);
        }
      }
      for(const [key,seats] of this.seats)if(seats[2]||seats[3]){
        benches.push([key,seats[2]||"",seats[3]||""]);
        const hit=this.vehicles.get(key)?.rearImpact;
        if(hit){
          const age=Math.max(0,Math.round(this.env.now()-hit.at));
          const left=seats[2]===hit.left?hit.left:"",right=seats[3]===hit.right?hit.right:"";
          if(age<1800&&(left||right))rearHits.push([key,age,hit.x,hit.z,left,right]);
        }
      }
      const n=++this.epoch,now=this.env.now(),base=this.fleetBase;
      const packet={op:"fleet",n,palma:1,dance:1,duel:1,rows,road,benches,wrecks:wrecks.length?wrecks:undefined,response:this.env.response?.(),blocks:blocks??this.env.blocks?.(),
        city:this.env.cityState?.(),racing:[...this.racing],ejections:ejections.length?ejections:undefined,
        passengerFalls:passengerFalls.length?passengerFalls:undefined,rearHits:rearHits.length?rearHits:undefined};
      // Keep compatibility with older browsers. A newly joined or replaced
      // connection receives full snapshots until it confirms its baseline.
      if(!target){
        if(!base||base.rows.length!==rows.length||now-base.time>=2500){
          this.fleetReady.clear();
          this.fleetBase={rows,n,time:now};packet.baseline=true;
        }else if([...this.session.sharedPeers].every(id=>this.fleetReady.has(id)&&
          this.fleetReady.get(id)===this.session.links.get(id))){
          packet.base=base.n;packet.rows=changes(base.rows,rows);
        }
      }
      this.session.sendWorld(packet,target);
    }
    claim(who,key,preferred,bench){
      const v=this.vehicles.get(key),old=this.seat(who);
      if(old)return old.key===key?old.side:"";
      if(!v||v.wrecked)return "";
      const seats=this.seats.get(key)||["",""],side=this.available(v,preferred,bench),index=seatsByName.indexOf(side);
      if(index<0)return "";
      if(index===0&&who!==this.me){
        const replacement=this.env.remoteDriver?.(v);
        if(replacement&&replacement!==v)this.attach(key,replacement);
      }
      seats[index]=who;this.seats.set(key,seats);return side;
    }
    leave(who,coast=false){
      if(this.host){this.palma.leave(who);this.duel.leave(who);}
      const s=this.seat(who);if(!s)return;
      if(this.receivedRoute?.key===s.key&&(s.side==="driver"||who===this.me))this.receivedRoute=null;
      if(this.stopRequest?.key===s.key&&(s.side==="driver"||who===this.stopRequest.rider))this.stopRequest=null;
      if(this.sentRoute?.key===s.key)this.sentRoute=null;
      const pair=this.seats.get(s.key);pair[seatsByName.indexOf(s.side)]="";
      if(s.v?.rearDoors&&seatsByName.indexOf(s.side)>=2)s.v.rearDoors[s.side==="rear-left"?-1:1]=0;
      if(!pair.some(Boolean))this.seats.delete(s.key);
      if(s.side==="driver"){
        const last=this.samples.get(s.key);
        if(this.host&&(s.v?.wrecked||coast)&&last)this.place(s.v,last,last.t+125);
        if(this.host&&coast&&s.v&&!s.v.wrecked&&Math.abs(s.v.speed)>4){
          s.v.path=null;
          s.v.impactSlide={vx:s.v.vx,vz:s.v.vz,spin:s.v.yawRate||0};
        }
        this.samples.delete(s.key);if(this.host&&s.v)this.env.park?.(s.v);
      }
      // Both bumper acknowledgements carry the accepted revision. A driver
      // can release their seat mid-impact, before the other receipt is sent.
      if(this.host&&!this.contacts.resolving)this.broadcast();
    }
    ask(v,done,preferred=""){
      const key=this.key(v);
      if(!this.live||!key)return false;
      if(this.pending)return true;
      if(this.host){const side=this.claim(this.me,key,preferred,true);done(side);this.broadcast();return true;}
      this.pending={key,done,until:this.env.now()+4500};this.session.sendWorld({op:"board",key,preferred,bench:true});return true;
    }
    release(coast=false){
      if(!this.live)return;
      this.receivedRoute=this.sentRoute=this.stopRequest=null;
      if(this.host)this.leave(this.me,coast);
      else {
        const s=this.seat();
        if(s?.side==="driver"&&(s.v?.wrecked||coast))this.sendWheel(s);
        this.session.sendWorld({op:"leave",coast:coast||undefined});
        const seats=s&&this.seats.get(s.key);if(seats)seats[seatsByName.indexOf(s.side)]="";
      }
    }
    sendWheel(s){
      this.session.sendWorld({op:"wheel",key:s.key,motion:position(s.v),at:this.duel.wheelStamp(),color:s.v.color||"#293e52",state:condition(s.v),
        indicator:signal(s.v),brakes:round(s.v.brakes,100),
        fit:fittings(s.v),wear:BayFriendContacts.wear(s.v),rev:this.contacts.revision(s.key),wreckPose:wreckPose(s.v)});
    }
    receive(sender,p){
      if(!this.session.isShared||!p||typeof p!=="object")return;
      this.start();
      if(p.op==="duel"||p.op==="race-clock"){this.duel.receive(sender,p);return;}
      if(p.op==="dance-input"||p.op==="dance-state"){this.lastDance.receive(sender,p);return;}
      if(p.op==="palma-action"||p.op==="palma-state"||p.op==="palma-notice"){this.palma.receive(sender,p);return;}
      if(p.op==="city"){this.acceptCity(sender,p);return;}
      if(p.op==="gps"||p.op==="stop"){this.receiveCabin(sender,p);return;}
      if(p.op==="front-flight"){this.receiveFront(sender,p);return;}
      if(this.host){
        if(!participant(sender)||sender==="host")return;
        if(p.op==="fleet-ready"){
          if(this.fleetBase&&p.n===this.fleetBase.n&&this.session.sharedPeers.has(sender))
            this.fleetReady.set(sender,this.session.links.get(sender));
          return;
        }
        if(p.op==="bench-impact"){
          const v=this.vehicles.get(p.key),seats=this.seats.get(p.key);
          if(v?.kind!=="estate"||seats?.[0]!==sender||!(seats[2]||seats[3])||
            !within(p.x,1.66)||!within(p.z,1.66)||Math.hypot(p.x,p.z)>1.67)return;
          const now=this.env.now();
          if(v.rearImpact&&now-v.rearImpact.at<180)return;
          v.rearImpact={at:now,x:p.x,z:p.z,left:seats[2]||"",right:seats[3]||""};return;
        }
        if(p.op==="contact"){this.contacts.accept(sender,p);return;}
        if(p.op==="traffic-crash"){
          if(!validId(p.key)||!validId(p.source)||p.key===p.source||!Array.isArray(p.motion)||p.motion.length!==6||
            !p.motion.every(n=>within(n,180)))return;
          const [vx,vz,afterX,afterZ,speed,closing]=p.motion,source=this.vehicles.get(p.source),v=this.vehicles.get(p.key);
          if(!source||!v||this.occupant(source,"driver")!==sender||this.occupant(v,"driver")||v.driverEjected||v.wrecked||
            speed<20||closing<30||Math.hypot(v.x-source.x,v.z-source.z)>24)return;
          if(this.env.trafficCrash?.(v,source,{vx,vz,afterX,afterZ,speed,closing}))this.broadcast();
          return;
        }
        if(p.op==="block-hit"){
          if(!validId(p.key)||!Number.isSafeInteger(p.id)||p.id<=0||!Number.isSafeInteger(p.rev)||p.rev<=0||
            !Number.isSafeInteger(p.seq)||p.seq<1||!Number.isInteger(p.mask)||p.mask<=0||p.mask>=32||
            !within(p.yaw,3.142)||!within(p.x,2048)||!within(p.z,2048))return;
          const v=this.vehicles.get(p.key);
          if(!v||this.occupant(v,"driver")!==sender)return;
          const changed=this.env.blockHit?.(sender,p.id,p.rev,v,p.mask,p.yaw,p.x,p.z);
          const blocks=this.env.blocks?.();
          if(changed)this.broadcast(undefined,blocks);
          // Snapshots acknowledge individual accepted pieces. Only send direct
          // rejections, so a skipped fleet update cannot undo a successful hit.
          const rejected=p.mask&~BayFriendResponse.confirmedHits(blocks,p.id);
          if(rejected)this.session.sendWorld({op:"block-reject",seq:p.seq,id:p.id,mask:rejected},sender);
          return;
        }
        if(p.op==="board"&&validId(p.key)){
          this.scan();const side=this.claim(sender,p.key,p.preferred,p.bench===true);this.broadcast();
          this.session.sendWorld({op:"seat",key:p.key,side},sender);
        }else if(p.op==="leave")this.leave(sender,p.coast===true);
        else if(p.op==="wheel"&&validId(p.key)&&validMotion(p.motion)){
          const v=this.vehicles.get(p.key);
          if(v&&this.occupant(v,"driver")===sender&&/^#[0-9a-f]{6}$/i.test(p.color)&&Number.isInteger(p.state)&&p.state>=0&&p.state<4&&validFittings(p.fit)&&BayFriendContacts.validWear(p.wear)){
            if(p.rev!==this.contacts.revision(p.key)||p.wreckPose!==undefined&&(!(p.state&1)||!validWreck(p.wreckPose)))return;
            if(v.wrecked&&!(p.state&1)&&!this.env.wreckDetail(v)?.replica){
              const rev=p.rev+1;this.contacts.revisions.set(p.key,rev);
              this.session.sendWorld({op:"impact",key:p.key,rev,wear:BayFriendContacts.wear(v),wreck:true,wreckPose:wreckPose(v),kick:null},sender);
              return;
            }
            this.env.appearance(v,p.color,v.countyArmor||"");
            if(p.indicator===0||p.indicator===1||p.indicator===-1)v.indicator=p.indicator;
            if(within(p.brakes,1))v.brakes=p.brakes;
            v.windshieldBroken=!!(p.state&2);fit(v,p.fit);BayFriendContacts.install(v,p.wear);
            this.sample(p.key,p.motion,this.env.now(),!!(p.state&1),p.wreckPose,p.at);
          }
        }
        return;
      }
      if(sender!=="host")return;
      if(p.op==="block-reject"){
        const req=this.blockRequests.get(p.seq);
        if(req&&req.block.roomId===p.id&&Number.isInteger(p.mask)&&p.mask>0&&p.mask<32)BayFriendResponse.cancelHit(req.block,p.seq,p.mask);
        return;
      }
      if(p.op==="impact"){this.contacts.apply(p);return;}
      if(p.op==="seat"&&this.pending?.key===p.key&&(p.side===""||seatsByName.includes(p.side))){
        const r=this.pending;this.pending=null;r.done(p.side);return;
      }
      if(p.op!=="fleet"||!Number.isSafeInteger(p.n)||p.n<=this.lastFrame)return;
      if(p.base!==undefined){
        if(p.baseline||!this.fleetBase||p.base!==this.fleetBase.n)return;
        p={...p,rows:expand(this.fleetBase.rows,p.rows)};
      }
      if(!Array.isArray(p.rows)||p.rows.length>192||!p.rows.every(parseRow))return;
      const signals=new Map();
      if(p.road!==undefined){
        if(!Array.isArray(p.road)||p.road.length>p.rows.length)return;
        for(const s of p.road){
          if(!Array.isArray(s)||s.length!==6||!Number.isInteger(s[0])||s[0]<0||s[0]>=p.rows.length||
            !Number.isInteger(s[1])||!within(s[1],1)||!Number.isInteger(s[2])||s[2]<0||s[2]>=roles.length||
            !within(s[3],2)||typeof s[4]!=="boolean"||typeof s[5]!=="boolean")return;
          const row=p.rows[s[0]];
          if(signals.has(row[0])||!!s[2]!==!!(row[4]&4))return;
          signals.set(row[0],s);
        }
      }
      const present=new Set(),nextSeats=new Map(),occupied=new Set();
      for(const [key,,,,,,driver,rider] of p.rows){
        if(present.has(key)||driver&&occupied.has(driver)||rider&&occupied.has(rider))return;
        present.add(key);if(driver)occupied.add(driver);if(rider)occupied.add(rider);
        if(driver||rider)nextSeats.set(key,[driver,rider]);
      }
      const wrecks=new Map(),ejections=new Map(),passengerFalls=new Map();
      if(p.ejections!==undefined){
        if(!Array.isArray(p.ejections)||p.ejections.length>p.rows.length)return;
        for(const record of p.ejections){
          if(!Array.isArray(record)||record.length!==2)return;
          const [key,pose]=record;
          if(!present.has(key)||ejections.has(key)||!fallPose(pose))return;
          ejections.set(key,pose);
        }
      }
      if(p.passengerFalls!==undefined){
        if(!Array.isArray(p.passengerFalls)||p.passengerFalls.length>p.rows.length)return;
        for(const entry of p.passengerFalls){
          if(!Array.isArray(entry)||entry.length!==3)return;
          const [key,pose,outfit]=entry;
          if(!present.has(key)||passengerFalls.has(key)||!fallPose(pose)||!fallOutfit(outfit))return;
          passengerFalls.set(key,entry);
        }
      }
      if(p.wrecks!==undefined){
        if(!Array.isArray(p.wrecks)||p.wrecks.length>p.rows.length)return;
        const broken=new Set(p.rows.filter(r=>r[4]&1).map(r=>r[0]));
        for(const entry of p.wrecks){
          if(!Array.isArray(entry)||entry.length!==2||!broken.has(entry[0])||wrecks.has(entry[0])||!validWreck(entry[1]))return;
          wrecks.set(entry[0],entry[1]);
        }
      }
      if(p.benches!==undefined){
        if(!Array.isArray(p.benches)||p.benches.length>8)return;
        const seen=new Set();
        for(const row of p.benches){
          if(!Array.isArray(row)||row.length!==3)return;
          const [key,left,right]=row;
          if(seen.has(key)||!present.has(key)||!p.rows.some(r=>r[0]===key&&r[1]==="estate"))return;
          seen.add(key);
          for(const who of [left,right])if(who!==""){
            if(!participant(who)||occupied.has(who))return;
            occupied.add(who);
          }
          const seats=nextSeats.get(key)||["",""];seats.push(left,right);nextSeats.set(key,seats);
        }
      }
      const rearHits=new Map();
      if(p.rearHits!==undefined){
        if(!Array.isArray(p.rearHits)||p.rearHits.length>8)return;
        for(const row of p.rearHits){
          if(!Array.isArray(row)||row.length!==6)return;
          const [key,age,x,z,left,right]=row,s=nextSeats.get(key);
          if(!s||rearHits.has(key)||!Number.isInteger(age)||age<0||age>=1800||!within(x,1.66)||!within(z,1.66)||
            !(left||right)||(left!==""&&s[2]!==left)||(right!==""&&s[3]!==right))return;
          rearHits.set(key,row);
        }
      }
      for(const [key,old] of this.seats)if(old.length>2){
        const doors=this.vehicles.get(key)?.rearDoors;
        if(doors)for(const i of [2,3])if(old[i]!==nextSeats.get(key)?.[i])doors[i===2?-1:1]=0;
      }
      this.lastFrame=p.n;this.seats=nextSeats;this.palma.hostSupports=p.palma===1;
      this.duel.supported=p.duel===1;
      this.lastDance.supported=p.dance===1;
      if(this.receivedRoute&&!this.passengerRoute(this.vehicles.get(this.receivedRoute.key)))this.receivedRoute=null;
      if(this.stopRequest&&!this.proposedStop(this.vehicles.get(this.stopRequest.key)))this.stopRequest=null;
      const now=this.env.now();
      this.env.readResponse?.(p.response,now);
      this.env.readCity?.(p.city);
      if(Array.isArray(p.racing)&&p.racing.length<=8&&p.racing.every(r=>Array.isArray(r)&&r.length===2&&participant(r[0])&&Array.isArray(r[1])&&cityEvent(["race",...r[1]])))this.racing=new Map(p.racing);
      for(const [key,kind,color,motion,flags,armor,driver,,brakes,equipment,wear,rev] of p.rows){
        let v=this.vehicles.get(key);
        if(v&&!this.env.exists(v)){this.ids.delete(v);this.vehicles.delete(key);v=null;}
        if(!v){v=this.env.create(key,kind,color,motion,!!(flags&4));if(!v)continue;this.attach(key,v);this.spawned.add(key);}
        else if(this.env.police(v)!==!!(flags&4))this.env.reclass?.(v,!!(flags&4));
        const jolt=rearHits.get(key);
        if(jolt)v.rearImpact={at:now-jolt[1],x:jolt[2],z:jolt[3],left:jolt[4],right:jolt[5]};
        if(ejections.has(key)||v.roomCrashGuest)this.env.readEjection?.(v,ejections.get(key));
        if(passengerFalls.has(key)||v.roomFrontCrashGuest){
          const event=passengerFalls.get(key);
          this.env.readEjection(v,event?.[1],1,event?.[2]);
        }
        if(driver===this.me){
          this.samples.delete(key);
          if(rev>this.contacts.revision(key))this.contacts.apply({key,rev,wear,wreck:!!(flags&1),wreckPose:wrecks.get(key),kick:null});
          continue;
        }
        this.contacts.revisions.set(key,rev);
        if(!this.spawned.has(key)&&!this.original.has(key)){
          const fields=["x","z","yaw","speed","vx","vz","steer","pitch","lean","yawRate","impactSlide","rollover","color","wrecked","windshieldBroken","countyArmor","brakes","model","upgrades","customs","flatSide","flatAxle","flatLoad","roomTrafficDriver","wheelSpin","indicator","responseLights"];
          this.original.set(key,Object.fromEntries(fields.map(k=>[k,v[k]])));
          Object.assign(this.original.get(key),{integrity:v.integrity,damage:v.damage&&{...v.damage},wreckDetail:this.env.wreckDetail(v)});
        }
        this.env.appearance(v,color,armor);v.windshieldBroken=!!(flags&2);v.brakes=brakes;fit(v,equipment);BayFriendContacts.install(v,wear);
        v.roomTrafficDriver=!!(flags&8);
        const cue=signals.get(key);
        if(p.road!==undefined){v.indicator=cue?.[1]||0;v.responseLights=!!cue?.[5];}
        if(flags&4){
          v.role=roles[cue?.[2]]||"tail";v.roomOfficerOut=!!cue?.[4];
          const angle=cue?.[3]||0;
          v.doorAngle=Math.abs(angle);v.doorSide=angle>0?1:-1;
        }else if(v.roomOfficerOut!==undefined){
          delete v.roomOfficerOut;delete v.role;v.doorAngle=0;
        }
        this.sample(key,motion,now,!!(flags&1),wrecks.get(key));
      }
      for(const key of this.spawned)if(!present.has(key)){
        const v=this.vehicles.get(key);
        if(v?.roomCrashGuest)this.env.readEjection?.(v);
        if(v?.roomFrontCrashGuest)this.env.readEjection?.(v,undefined,1);
        this.env.remove(v);this.spawned.delete(key);this.samples.delete(key);this.vehicles.delete(key);
      }
      this.env.readBlocks?.(p.blocks);
      if(p.baseline===true){
        this.fleetBase={n:p.n,rows:p.rows};
        this.session.sendWorld({op:"fleet-ready",n:p.n},"host");
      }
    }
    sample(key,motion,now,broken,pose,at){
      const v=this.vehicles.get(key);if(!v)return;
      const a=this.samples.get(key);
      if(a)this.place(v,a,now);
      const jump=Math.hypot(v.x-motion[0],v.z-motion[1])>16;
      const from=!a||jump?motion:position(v);
      // Wheel timestamps affect timing only. Never extrapolate collision geometry.
      const s={from,to:motion,t:now,at:Number.isSafeInteger(at)?Math.min(now,Math.max(now-250,at)):now};
      if(a&&!jump&&pose?.length>7&&v.rollover){
        s.roll=[v.rollover.angle,v.rollover.height,pose[7],pose[8]];
      }
      this.env.syncWreck(v,broken,pose);
      this.samples.set(key,s);
    }
    place(v,s,now){
      const t=Math.max(0,Math.min(1,(now-s.t)/125)),a=s.from,b=s.to;
      const x=v.x,z=v.z;
      const yaw=(b[2]-a[2])%(2*Math.PI);
      v.x=a[0]+(b[0]-a[0])*t;v.z=a[1]+(b[1]-a[1])*t;
      v.yaw=a[2]+(yaw>Math.PI?yaw-2*Math.PI:yaw< -Math.PI?yaw+2*Math.PI:yaw)*t;
      v.speed=a[3]+(b[3]-a[3])*t;v.steer=a[4]+(b[4]-a[4])*t;
      if(!v.wrecked&&a!==b&&(x!==v.x||z!==v.z)){
        const travel=(v.x-x)*Math.sin(v.yaw)+(v.z-z)*Math.cos(v.yaw);
        v.wheelSpin=((v.wheelSpin||0)+travel/bayCarLayout(v.kind).wheel)%(2*Math.PI);
      }
      if(v.rollover&&s.roll){
        const [angle,height,target,above]=s.roll;
        const turn=Math.atan2(Math.sin(target-angle),Math.cos(target-angle));
        v.rollover.angle=target-turn*(1-t);v.rollover.height=height+(above-height)*t;
      }
      v.vx=v.wrecked&&v.impactSlide?v.impactSlide.vx:Math.sin(v.yaw)*v.speed;
      v.vz=v.wrecked&&v.impactSlide?v.impactSlide.vz:Math.cos(v.yaw)*v.speed;
    }
    start(){if(!this.live){this.live=true;this.lastDance.start();this.scan();this.env.start?.();}}
    stop(){
      if(!this.live)return;
      this.palma.reset();
      this.duel.reset();
      if(this.host)for(const [key,seats] of this.seats){
        const v=this.vehicles.get(key);if(seats[0]&&seats[0]!==this.me&&v?.wrecked){
          const last=this.samples.get(key);if(last)this.place(v,last,last.t+125);
          this.env.park?.(v);
        }
      }
      this.env.detach?.();this.live=false;
      for(const [seq,{block}] of this.blockRequests)BayFriendResponse.cancelHit(block,seq,31);
      this.blockRequests.clear();this.blockSeq=0;
      for(const v of this.vehicles.values()){if(v.rearDoors)delete v.rearDoors;if(v.rearImpact)delete v.rearImpact;}
      for(const [key,{wreckDetail,...state}] of this.original){
        const v=this.vehicles.get(key);
        if(v){Object.assign(v,state);this.env.restoreWreck(v,wreckDetail);}
      }
      for(const key of this.spawned)this.env.remove(this.vehicles.get(key));
      this.env.stop?.();this.vehicles.clear();this.ids=new WeakMap();this.seats.clear();this.samples.clear();this.spawned.clear();this.original.clear();
      this.pending=null;this.lastFrame=this.epoch=this.next=this.serial=0;
      this.receivedRoute=this.sentRoute=this.stopRequest=null;
      this.racing.clear();this.citySeen.clear();this.citySeq=0;
      this.frontSeen.clear();this.frontSeq=0;
      this.fleetBase=null;this.fleetReady.clear();
      this.contacts.reset();
      this.lastDance.stop();
    }
    tick(now){
      if(!this.session.isShared){this.stop();return;}
      this.start();
      if(!this.host)this.env.stepResponse?.(now);
      for(const [seq,{block,until}] of this.blockRequests){
        if(now>=until)BayFriendResponse.cancelHit(block,seq,31);
        if(!block.pendingHits?.size||now>=until)this.blockRequests.delete(seq);
      }
      if(now>=this.next){
        this.next=now+125;
        if(this.host){this.scan();this.broadcast();}
        else {const s=this.seat();if(s?.side==="driver"&&s.v)this.sendWheel(s);}
      }
      if(this.pending&&now>this.pending.until){const r=this.pending;this.pending=null;r.done("");this.release();}
      for(const [key,seats] of this.seats)if(seats.length>2){
        const v=this.vehicles.get(key);if(!v)continue;
        for(const index of [2,3]){
          const who=seats[index];if(who===this.me)continue;
          const door=who&&this.session.peers.get(who)?.boarding,side=index===2?-1:1;
          const angle=door?.key===key&&door.seat===seatsByName[index]?door.angle:0;
          if(angle||v.rearDoors?.[side])(v.rearDoors||={})[side]=angle;
        }
      }
      for(const [key,s] of this.samples){
        const v=this.vehicles.get(key);if(!v||this.host&&!this.occupant(v,"driver")){this.samples.delete(key);continue;}
        this.place(v,s,now);
      }
      this.palma.tick(now);
      this.duel.tick(now);
      this.lastDance.sync();
    }
  }
  globalThis.BayFriendWorld={World,validVehicleId:validId,wreckPose,validWreck};
})();
