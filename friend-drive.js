/* A private two-player data channel. Each player owns their city and save. */
(() => {
  "use strict";
  const grid={x:145.5,z:48,name:"Ocean Drive starting grid"};
  const gates=[{x:144,z:124,name:"Boardwalk intersection"},{x:74,z:144,name:"Marina bend"},{x:72,z:40,name:"Finish on Neon Mile"}];
  const cars=["coupe","hatch","cab","van","cruiser","cayo","marea","caleta","estate","solena","stepside","pumper","ambulance","wrecker"];
  const paints=["#d67761","#418f92","#365978","#dbaf64","#eee0bc","#423f4c","#8d6b95","#79a575"];
  const knownCoats=new Set();
  const modes=new Set(["away","foot","ride","coach","paloma","heron","boat","plane","lark","kestrel","sierra","baywatch","chute",...cars]),gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const now=()=>performance.now();
  function validMeetup(p){
    return p&&[p.x,p.z].every(n=>Number.isFinite(n)&&Math.abs(n)<=2048)&&
      typeof p.name==="string"&&p.name.length>0&&p.name.length<=80&&!/[\u0000-\u001f\u007f]/.test(p.name);
  }
  const alphabet="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const inviteCode=value=>/^[A-HJ-NP-Z2-9]{8}$/.test(value)?value:"";
  function linkCode(hash){
    const match=/^#drive=([a-z2-9]{8})$/i.exec(hash||"");
    return match?inviteCode(match[1].toUpperCase()):"";
  }
  function joinCode(input){
    const value=String(input||"").trim();
    const link=/^https?:\/\/[^#\s]+(#drive=[^#\s]+)$/i.exec(value);
    if(link||value.startsWith("#"))return linkCode(link?link[1]:value);
    return inviteCode(value.toUpperCase().replace(/^(.{4})[- ](.{4})$/,"$1$2"));
  }
  const roomKey="sundownBay.recentDrive.v1",roomLifetime=30*60*1000;
  let memoryRoom=null,storageWritable=true;
  function recentRoom(){
    let room=memoryRoom;
    if(storageWritable){
      let raw;
      try{raw=localStorage.getItem(roomKey);}catch{storageWritable=false;}
      if(storageWritable){
        try{room=raw&&raw.length<160?JSON.parse(raw):null;}catch{return null;}
      }
    }
    if(typeof room?.code!=="string"||!inviteCode(room.code)||!["host","guest"].includes(room.role)||!Number.isFinite(room.at))return null;
    const age=Date.now()-room.at;
    return age>=0&&age<roomLifetime?{code:room.code,role:room.role}:null;
  }
  function rememberRoom(code,role){
    if(typeof code!=="string"||!inviteCode(code)||!["host","guest"].includes(role))return;
    memoryRoom={code,role,at:Date.now()};
    try{localStorage.setItem(roomKey,JSON.stringify(memoryRoom));}catch{storageWritable=false;}
  }
  let library;
  function loadBroker(){
    if(window.Peer)return Promise.resolve(window.Peer);
    if(!library)library=new Promise((resolve,reject)=>{
      const s=document.createElement("script");s.src="vendor/peer.min.js";
      s.onload=()=>resolve(window.Peer);s.onerror=()=>{library=null;s.remove();reject(Error("Couldn’t load the lobby service. Try the manual invitation."));};document.head.append(s);
    });
    return library;
  }
  function nearestPaint(color){
    const n=parseInt((color||"").slice(1),16);if(!Number.isFinite(n))return 0;
    let best=0,dist=Infinity;
    for(let i=0;i<paints.length;i++){
      const p=parseInt(paints[i].slice(1),16),d=((n>>16)-(p>>16))**2+((n>>8&255)-(p>>8&255))**2+((n&255)-(p&255))**2;
      if(d<dist){best=i;dist=d;}
    }
    return best;
  }
  function validPose(p){
    return p&&modes.has(p.kind)&&[p.x,p.y,p.z,p.yaw].every(n=>Number.isFinite(n)&&Math.abs(n)<4096)&&
      Number.isInteger(p.paint)&&p.paint>=0&&p.paint<paints.length&&typeof p.paused==="boolean";
  }
  function readCode(code,type){
    const raw=code.trim();
    if(raw.length>24000||!raw.startsWith("BAY1."))throw Error("Use the complete Sundown Bay code.");
    let desc;try{desc=JSON.parse(atob(raw.slice(5)));}catch{throw Error("That code is incomplete.");}
    if(desc?.type!==type||typeof desc.sdp!=="string"||!desc.sdp.includes("m=application ")||/^m=(?!application )/m.test(desc.sdp))
      throw Error(type==="offer"?"Paste your friend’s invitation.":"Paste the reply from the other player.");
    return {type,sdp:desc.sdp};
  }
  class Session{
    constructor(change=()=>{},event=()=>{},clock=now){
      this.change=change;this.event=event;this.clock=clock;this.phase="idle";this.code="";this.message="";
      this.pc=this.channel=this.remote=this.previous=this.local=null;this.role="";this.epoch=0;
      this.race=null;this.next=0;this.ready=this.theirReady=false;
      this.meetup=null;this.meetupSerial=0;
    }
    close(message=""){
      this.epoch++;this.timer&&clearTimeout(this.timer);this.timer=0;this.cancelGather?.();this.cancelGather=null;
      const pc=this.pc,ch=this.channel;this.pc=this.channel=null;
      if(ch){ch.onclose=ch.onmessage=ch.onopen=ch.onerror=null;ch.close();}
      if(pc){pc.onconnectionstatechange=pc.ondatachannel=null;pc.close();}
      const broker=this.broker;this.broker=null;this.lobbyId="";broker?.destroy();
      this.phase="idle";this.role="";this.message=message;this.code="";this.remote=this.previous=this.local=null;
      this.ready=this.theirReady=false;this.race=this.meetup=null;this.meetupSerial=0;this.next=0;this.change();
    }
    rejoin(previous){
      const room=recentRoom();
      if(!room||room.code!==previous?.code||room.role!==previous.role)throw Error("That recent room has changed or expired. Ask your friend for the current code.");
      return this.lobby(room.code,room.role==="host");
    }
    async lobby(code,reopen=false){
      const host=code===undefined||reopen;
      const requested=code===undefined?"":joinCode(code);
      if(code!==undefined&&!requested)throw Error("Enter your friend’s eight-character code or paste the invite link.");
      this.close();const epoch=this.epoch;
      this.lastFailedLobby="";
      this.role=host?"host":"guest";this.phase="working";this.message=host?"Opening your lobby…":"Joining the drive…";this.change();
      const id=requested||Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>alphabet[b%alphabet.length]).join("");
      if(!host)this.lobbyId=id;
      const fail=m=>{if(this.epoch===epoch){this.lastFailedLobby=host?"":requested;this.close(m);}};
      this.timer=setTimeout(()=>fail("Lobby service timed out. Try a fresh code or the manual invitation."),25000);
      try{
        const Peer=await loadBroker();if(this.epoch!==epoch)return;
        const config={iceServers:[{urls:"stun:stun.l.google.com:19302"}]};
        // A guest may send an offer as soon as the code appears. Give the answerer a ready DTLS identity.
        if(globalThis.RTCPeerConnection?.generateCertificate){
          config.certificates=[await RTCPeerConnection.generateCertificate({name:"ECDSA",namedCurve:"P-256"})];
          if(this.epoch!==epoch)return;
        }
        const peer=new Peer(host?"sb-drive-"+id:undefined,{debug:0,config});
        this.broker=peer;
        const attach=conn=>{
          if(this.epoch!==epoch||this.channel||conn.label!=="sundown-drive-v1"){conn.close();return;}
          const ch={get readyState(){return conn.open?"open":"connecting";},get bufferedAmount(){return conn.dataChannel?.bufferedAmount||0;},
            send:raw=>conn.send(raw),close:()=>conn.close()};
          this.bind(ch);conn.on("open",()=>ch.onopen?.());conn.on("data",data=>ch.onmessage?.({data}));
          conn.on("close",()=>ch.onclose?.());conn.on("error",()=>ch.onerror?.());
        };
        peer.on("error",e=>fail(e.type==="peer-unavailable"?"That lobby is closed. Check the code with your friend.":
          reopen&&e.type==="unavailable-id"?"That room code is in use. Create a lobby for a new code.":"Lobby service unavailable. A manual invitation is also available."));
        peer.on("connection",conn=>{if(host)attach(conn);else conn.close();});
        peer.on("open",()=>{
          if(this.epoch!==epoch)return;
          if(host){clearTimeout(this.timer);this.lobbyId=id;this.phase="lobby";this.message="Share the link or read your friend this code.";this.change();}
          else attach(peer.connect("sb-drive-"+id,{label:"sundown-drive-v1",serialization:"json",reliable:true}));
        });
      }catch(e){fail(e.message||"Couldn’t open the lobby.");}
    }
    start(role){
      if(!globalThis.RTCPeerConnection)throw Error("This browser cannot open a peer connection.");
      this.close();
      this.lastFailedLobby="";
      const pc=new RTCPeerConnection({iceServers:[{urls:"stun:stun.l.google.com:19302"}]});
      this.pc=pc;this.role=role;this.phase="working";this.message="Preparing the connection…";this.change();
      pc.onconnectionstatechange=()=>{if(this.pc===pc&&["failed","closed"].includes(pc.connectionState))this.close("Connection ended. Start a new invitation to try again.");};
      pc.ondatachannel=e=>{if(this.pc===pc&&role==="guest"&&e.channel.label==="sundown-drive-v1"&&!this.channel)this.bind(e.channel);else e.channel.close();};
      return pc;
    }
    bind(ch){
      this.channel=ch;ch.onmessage=e=>{if(this.channel===ch)this.receive(e.data);};
      ch.onopen=()=>{
        if(this.channel!==ch||this.phase==="connected")return;
        clearTimeout(this.timer);this.phase="connected";this.message="Friend connected";this.code="";
        rememberRoom(this.lobbyId,this.role);this.event(this.message);this.change();
      };
      ch.onclose=ch.onerror=()=>{if(this.channel===ch)this.close("Your friend disconnected.");};
    }
    async localCode(pc,desc){
      await pc.setLocalDescription(desc);if(this.pc!==pc)return "";
      if(pc.iceGatheringState!=="complete")await new Promise(resolve=>{
        const done=()=>{clearTimeout(timer);pc.removeEventListener("icegatheringstatechange",watch);if(this.cancelGather===done)this.cancelGather=null;resolve();};
        const watch=()=>{if(pc.iceGatheringState==="complete")done();};
        const timer=setTimeout(done,6000);this.cancelGather=done;pc.addEventListener("icegatheringstatechange",watch);watch();
      });
      if(this.pc!==pc)return "";
      return "BAY1."+btoa(JSON.stringify({type:pc.localDescription.type,sdp:pc.localDescription.sdp}));
    }
    timeout(pc){
      clearTimeout(this.timer);this.timer=setTimeout(()=>{if(this.pc===pc&&this.phase!=="connected")this.close("Couldn’t reach the other player. Try a fresh invite or another network.");},65000);
    }
    async invite(){
      const pc=this.start("host");
      try{this.bind(pc.createDataChannel("sundown-drive-v1"));const code=await this.localCode(pc,await pc.createOffer());
        if(this.pc===pc){this.code=code;this.phase="offer";this.message="Send your invitation to a friend.";this.change();}
      }catch(e){if(this.pc===pc){this.close("Couldn’t create the invitation.");throw e;}}
    }
    async join(code){
      const offer=readCode(code,"offer"),pc=this.start("guest");
      try{await pc.setRemoteDescription(offer);const reply=await this.localCode(pc,await pc.createAnswer());
        if(this.pc===pc&&this.phase!=="connected"){this.code=reply;this.phase="answer";this.message="Send this reply back to the host.";this.timeout(pc);this.change();}
      }catch(e){if(this.pc===pc){this.close("Couldn’t open that invitation.");throw e;}}
    }
    async accept(code){
      const reply=readCode(code,"answer"),pc=this.pc;
      if(this.phase!=="offer"||!pc)throw Error("Make a fresh invitation first.");
      await pc.setRemoteDescription(reply);
      if(this.pc===pc&&this.phase!=="connected"){this.phase="connecting";this.code="";this.message="Connecting to your friend…";this.timeout(pc);this.change();}
    }
    send(msg){
      const ch=this.channel;if(ch?.readyState!=="open"||msg.t==="p"&&ch.bufferedAmount>=32768)return;
      try{ch.send(JSON.stringify(msg));}catch{this.close("The connection ended.");}
    }
    receive(raw){
      if(typeof raw!=="string"||raw.length>450||this.phase!=="connected")return;
      let m;try{m=JSON.parse(raw);}catch{return;}if(!m||typeof m!=="object")return;
      if(m.t==="p"&&validPose(m)){
        const t=this.clock(),wasVisible=this.remote&&this.remote.kind!=="away"&&t-this.remote.at<=3500;
        const meetups=m.meetups===true;
        this.previous=this.remote;this.remote={x:m.x,y:m.y,z:m.z,yaw:m.yaw,kind:m.kind,paint:m.paint,paused:m.paused,at:t,meetups};
        if(cars.includes(m.kind)){
          this.remote.color=knownCoats.has(m.coat)?m.coat:paints[m.paint];
          if(m.kind==="cruiser"&&(m.armor==="tank"||m.armor==="carrier")){
            this.remote.countyArmor=m.armor;
            if(!knownCoats.has(m.coat))this.remote.color="#293e52";
          }else this.remote.clubBuild=m.build?BayMotorBook.fleet.find(v=>v.id===m.build&&v.kind===m.kind):null;
          if(m.bass===true&&m.kind==="stepside")this.remote.upgrades={subwoofer:true};
        }
        if(!!wasVisible!==(m.kind!=="away")||this.previous?.meetups!==meetups)this.change();
      }else if(m.t==="meet-ask"&&this.role==="host"&&validMeetup(m)){
        this.publishMeetup(m,"guest");
      }else if(m.t==="meet-cancel"&&this.role==="host"&&this.meetup&&m.serial===this.meetupSerial){
        this.finishMeetup(false);
      }else if(m.t==="meet-pin"&&this.role==="guest"&&validMeetup(m)&&["guest","host"].includes(m.by)&&
        Number.isSafeInteger(m.serial)&&m.serial>this.meetupSerial){
        this.setMeetup(m,m.by,m.serial);
      }else if(m.t==="meet-end"&&this.role==="guest"&&this.meetup&&m.serial===this.meetupSerial){
        this.finishMeetup(m.arrived===true);
      }else if(m.t==="ready"){this.theirReady=m.yes===true;this.change();}
      else if(m.t==="race"&&this.role==="guest"&&["count","go","host","guest","tie","off"].includes(m.state)&&
        [m.host,m.guest].every(g=>Number.isInteger(g)&&g>=0&&g<=gates.length&&(m.state!=="go"||g<gates.length)&&(m.state!=="count"||g===0))){
        const old=this.race?.state;
        this.race=m.state==="off"?null:{state:m.state,host:m.host,guest:m.guest,at:this.clock()};
        if(old!==this.race?.state){this.ready=this.theirReady=false;this.raceEvent();}this.change();
      }else if(m.t==="withdraw"&&this.role==="host")this.endRace();
    }
    drawable(t=this.clock()){
      const b=this.remote;if(!b||b.kind==="away"||t-b.at>3500)return null;
      const a=this.previous;if(!a||a.kind!==b.kind||gap(a,b)>20)return b;
      const f=Math.max(0,Math.min(1,(t-b.at)/Math.max(40,Math.min(200,b.at-a.at))));
      return {...b,x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,z:a.z+(b.z-a.z)*f,
        yaw:a.yaw+Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw))*f};
    }
    markReady(){
      if(!this.local||gap(this.local,grid)>13||!cars.includes(this.local.kind))return false;
      this.ready=!this.ready;this.send({t:"ready",yes:this.ready});this.change();return this.ready;
    }
    shareMeetup(pin){
      if(this.phase!=="connected"||!this.remote?.meetups||!validMeetup(pin))return false;
      if(this.role==="host")this.publishMeetup(pin,"host");
      else this.send({t:"meet-ask",x:pin.x,z:pin.z,name:pin.name});
      return true;
    }
    setMeetup(pin,by,serial){
      this.meetupSerial=serial;
      this.meetup={kind:"friend-meetup",x:pin.x,z:pin.z,name:pin.name,by,serial};
      this.event((by===this.role?"Meetup shared":"Friend marked a meetup")+" · "+pin.name);
      this.change();
    }
    publishMeetup(pin,by){
      this.setMeetup(pin,by,this.meetupSerial+1);
      this.send({...this.meetup,t:"meet-pin"});
    }
    cancelMeetup(){
      if(!this.meetup)return;
      if(this.role==="host")this.finishMeetup(false);
      else this.send({t:"meet-cancel",serial:this.meetupSerial});
    }
    finishMeetup(arrived){
      const pin=this.meetup;this.meetup=null;
      if(this.role==="host")this.send({t:"meet-end",serial:pin.serial,arrived});
      this.event(arrived?"Both at "+pin.name:"Meetup cancelled");
      this.change();
    }
    raceEvent(){const r=this.race;
      this.event(!r?"Sprint cancelled":r.state==="count"?"Ocean Drive Sprint · Three seconds":r.state==="go"?"Go · Boardwalk intersection":r.state==="tie"?"Dead heat":r.state===this.role?"You won the sprint":"Your friend won the sprint");
    }
    broadcast(){const r=this.race;this.send({t:"race",state:r?.state||"off",host:r?.host||0,guest:r?.guest||0});}
    endRace(){if(!this.race)return;this.race=null;this.ready=this.theirReady=false;this.broadcast();this.raceEvent();this.change();}
    withdraw(){if(this.role==="host")this.endRace();else this.send({t:"withdraw"});}
    tick(t,pose){
      if(this.phase!=="connected"||t<this.next)return;
      this.next=t+100;this.local=pose();this.send({...this.local,t:"p",meetups:true});
      if(this.phase!=="connected")return;
      if(this.ready&&(gap(this.local,grid)>13||!cars.includes(this.local.kind))){this.ready=false;this.send({t:"ready",yes:false});this.change();}
      if(this.role!=="host")return;
      const a=this.local,b=this.remote,staged=p=>p&&cars.includes(p.kind)&&!p.paused&&gap(p,grid)<=13;
      if(this.meetup&&b&&t-b.at<1500){
        const here=p=>p.kind!=="away"&&!p.paused&&gap(p,this.meetup)<9;
        const flying=p=>["plane","kestrel","lark","sierra","baywatch","chute"].includes(p.kind)&&p.y>4;
        if(here(a)&&here(b)&&Math.abs(a.y-b.y)<3&&!flying(a)&&!flying(b))this.finishMeetup(true);
      }
      if(this.ready&&this.theirReady&&staged(a)&&staged(b)&&t-b.at<1800){
        this.race={state:"count",host:0,guest:0,at:t};this.ready=this.theirReady=false;this.broadcast();this.raceEvent();this.change();
      }
      const r=this.race;if(!r||!["count","go"].includes(r.state))return;
      if(!b||t-b.at>6500||!cars.includes(a.kind)||!cars.includes(b.kind)){this.endRace();return;}
      if(r.state==="count"){
        if(gap(a,grid)>13||gap(b,grid)>13){this.endRace();return;}
        if(t-r.at>=3000){r.state="go";this.broadcast();this.raceEvent();this.change();}return;
      }
      const hit=p=>p==="host"?a:b;
      let changed=false;for(const side of ["host","guest"])if(!hit(side).paused&&gap(hit(side),gates[r[side]])<10){r[side]++;changed=true;}
      if(!changed)return;
      if(r.host===gates.length||r.guest===gates.length){r.state=r.host===r.guest?"tie":r.host===gates.length?"host":"guest";this.raceEvent();}
      this.broadcast();this.change();
    }
    target(){return this.race?.state==="go"?gates[this.race[this.role]]:this.ready||this.theirReady||this.race?.state==="count"?grid:null;}
  }
  window.BayFriendDrive={Session,grid,gates,cars,paints,knownCoats,nearestPaint,linkCode,joinCode,recentRoom};
})();
