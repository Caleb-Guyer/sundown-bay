/* Code rooms use a host and seven guest links. Manual SDP stays point-to-point. */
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
  const slots=["guest1","guest2","guest3","guest4","guest5","guest6","guest7"];
  const memberId=id=>id==="host"||slots.includes(id);
  function playerName(value){
    return typeof value==="string"?value.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,"").trim().slice(0,20):"";
  }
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
  function wardPose(p){
    if(!p||![p.x,p.z,p.yaw,p.stride].every(Number.isFinite)||Math.abs(p.yaw)>Math.PI||Math.abs(p.stride)>1)return null;
    const rows=BayCivicLife.plans.ward.plan;
    if(rows[Math.floor(p.z/5+.5)]?.[Math.floor(p.x/5+.5)]!==".")return null;
    return {x:p.x,z:p.z,yaw:p.yaw,stride:p.stride};
  }
  function readCode(code,type){
    const raw=code.trim();
    if(raw.length>24000||!raw.startsWith("BAY1."))throw Error("Use the complete Sundown Bay code.");
    let desc;try{desc=JSON.parse(atob(raw.slice(5)));}catch{throw Error("That code is incomplete.");}
    if(desc?.type!==type||typeof desc.sdp!=="string"||!desc.sdp.includes("m=application ")||/^m=(?!application )/m.test(desc.sdp))
      throw Error(type==="offer"?"Paste your friend’s invitation.":"Paste the reply from the other player.");
    return {type,sdp:desc.sdp};
  }
  // Only a loose body sends joint angles. Normal walking still uses the small foot pose.
  function packTumble(d){
    const f=d.fall,round=n=>Math.round(n*100)/100;
    return {pitch:round(f.pitch),roll:round(f.roll),lift:round(f.lift),direction:f.direction,settled:f.settled,
      remaining:round(Math.min(2,Math.max(0,d.duration-d.age))),joints:f.joints.map(round),
      elbows:f.elbows.map(round),knees:f.knees.map(round),headPitch:round(f.headPitch),chestTwist:round(f.chestTwist)};
  }
  function validTumble(f){
    if(!f)return false;
    const within=(n,span)=>Number.isFinite(n)&&Math.abs(n)<=span;
    const angles=(list,count)=>Array.isArray(list)&&list.length===count&&list.every(n=>within(n,4));
    return within(f.pitch,256)&&within(f.roll,256)&&within(f.lift,200)&&f.lift>=0&&
      (f.direction===1||f.direction===-1)&&typeof f.settled==="boolean"&&within(f.remaining,2)&&f.remaining>=0&&
      angles(f.joints,4)&&angles(f.elbows,2)&&angles(f.knees,2)&&within(f.headPitch,4)&&within(f.chestTwist,4);
  }
  function blendTumble(a,b,t){
    const mix=(x,y)=>x+(y-x)*t;
    const out={...b};
    for(const k of ["pitch","roll","lift","headPitch","chestTwist","remaining"])out[k]=mix(a[k],b[k]);
    for(const k of ["joints","elbows","knees"])out[k]=b[k].map((n,i)=>mix(a[k][i],n));
    return out;
  }
  class Session{
    constructor(change=()=>{},event=()=>{},clock=now){
      this.change=change;this.event=event;this.clock=clock;this.phase="idle";this.code="";this.message="";
      this.pc=this.channel=this.remote=this.previous=this.local=null;this.role="";this.epoch=0;
      this.race=null;this.next=0;this.ready=this.theirReady=false;
      this.meetup=null;this.meetupSerial=0;
      this.links=new Map();this.opening=new Set();this.peers=new Map();this.priorPoses=new Map();this.names=new Map();this.localId="";
      this.sharedPeers=new Set();this.confirmedRoom=false;
      this.roomName="Ocean Drive";this.name="";this.publicRoom=false;this.directory=null;this.listing=null;this.rows=null;
      this.searchId=0;this.wantsRows=false;
      try{this.name=playerName(localStorage.getItem("sundownBay.driverName.v1"));}catch{}
    }
    close(message=""){
      this.epoch++;this.timer&&clearTimeout(this.timer);this.timer=0;this.cancelGather?.();this.cancelGather=null;
      if(this.reconnectTimer)clearTimeout(this.reconnectTimer);
      if(this.searchTimer)clearTimeout(this.searchTimer);
      this.reconnectTimer=this.searchTimer=0;
      this.signalingLost=false;this.quick=null;this.wantsRows=false;
      this.directory?.close();this.directory=null;this.listing?.close();this.listing=null;this.rows=null;this.publicRoom=false;
      const pc=this.pc,ch=this.channel;this.pc=this.channel=null;
      const links=[...this.links.values(),...this.opening];this.links.clear();this.opening.clear();this.peers.clear();this.priorPoses.clear();this.names.clear();this.localId="";
      this.sharedPeers.clear();this.raceGuest=null;this.confirmedRoom=false;
      for(const c of links){if(c.openTimer)clearTimeout(c.openTimer);if(c.iceTimer)clearTimeout(c.iceTimer);}
      for(const c of links)if(c!==ch){c.onclose=c.onmessage=c.onopen=c.onerror=null;c.close();}
      this.onRoomEnd?.();
      if(ch){ch.onclose=ch.onmessage=ch.onopen=ch.onerror=null;ch.close();}
      if(pc){pc.onconnectionstatechange=pc.ondatachannel=null;pc.close();}
      const broker=this.broker;this.broker=null;this.lobbyId="";broker?.destroy();
      this.phase="idle";this.role="";this.message=message;this.code="";this.remote=this.previous=this.local=null;
      this.ready=this.theirReady=false;this.race=this.meetup=null;this.meetupSerial=0;this.next=0;this.change();
    }
    rejoin(previous){
      const room=recentRoom();
      if(!room||room.code!==previous?.code||room.role!==previous.role)throw Error("That recent room has changed or expired. Ask your friend for the current code.");
      let publicRoom=false;
      if(room.role==="host")try{
        const old=JSON.parse(localStorage.getItem("sundownBay.hostRoom.v2"));
        if(old?.code===room.code){this.roomName=BayFriendDirectory.title(old.name)||"Ocean Drive";publicRoom=old.public===true;}
      }catch{}
      return this.lobby(room.code,room.role==="host",publicRoom);
    }
    async lobby(code,reopen=false,publicRoom=false,quick=null){
      const host=code===undefined||reopen;
      const requested=code===undefined?"":joinCode(code);
      if(code!==undefined&&!requested)throw Error("Enter your friend’s eight-character code or paste the invite link.");
      this.close();const epoch=this.epoch;
      this.lastFailedLobby="";this.quick=quick;
      this.role=host?"host":"guest";this.localId=host?"host":"guest1";this.publicRoom=host&&publicRoom;
      this.phase="working";this.message=host?"Opening your lobby…":"Joining the drive…";this.change();
      const id=requested||Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>alphabet[b%alphabet.length]).join("");
      if(!host)this.lobbyId=id;
      const fail=(m,retry=false)=>{if(this.epoch===epoch){
        if(retry&&!host&&this.quick&&!this.confirmedRoom){this.joinQuick(this.quick);return;}
        this.lastFailedLobby=host?"":requested;this.close(m);
      }};
      let hasSignaling=false;
      this.timer=setTimeout(()=>fail(hasSignaling?"Couldn’t reach the host on this network. Try the same Wi-Fi or another network.":"Lobby service timed out. Try a fresh code or the manual invitation.",hasSignaling),quick&&!host?10000:25000);
      try{
        const Peer=await loadBroker();if(this.epoch!==epoch)return;
        const config=BayFriendDirectory.iceConfig();
        // A guest may send an offer as soon as the code appears. Give the answerer a ready DTLS identity.
        if(globalThis.RTCPeerConnection?.generateCertificate){
          try{config.certificates=[await RTCPeerConnection.generateCertificate({name:"ECDSA",namedCurve:"P-256"})];}
          catch{/* Let the browser generate its own certificate when the explicit algorithm is unsupported. */}
          if(this.epoch!==epoch)return;
        }
        const peer=new Peer(host?"sb-drive-"+id:undefined,{debug:0,config});
        this.broker=peer;
        const attach=conn=>{
          if(this.epoch===epoch&&host&&this.directory?.receiveNotice?.(conn))return;
          if(this.epoch!==epoch||conn.label!=="sundown-drive-v1"){conn.close();return;}
          if(host&&(this.opening.size>=8||conn.peer&&[...this.links.values(),...this.opening].some(ch=>ch.peer===conn.peer))){conn.close();return;}
          const ch={peer:conn.peer,get readyState(){return conn.open?"open":"connecting";},get bufferedAmount(){return conn.dataChannel?.bufferedAmount||0;},
            send:raw=>conn.send(raw),close:()=>conn.close()};
          this.bindRoom(ch,host?null:"host");conn.on("open",()=>ch.onopen?.());conn.on("data",data=>ch.onmessage?.({data}));
          conn.on("close",()=>ch.onclose?.());conn.on("error",e=>ch.onerror?.(e));
          conn.on("iceStateChanged",state=>{
            clearTimeout(ch.iceTimer);
            if(state==="disconnected"&&ch.readyState==="open")ch.iceTimer=setTimeout(()=>ch.onerror?.(),9000);
          });
        };
        let backoff=750;
        if(host)peer.on("disconnected",()=>{
          if(this.epoch!==epoch||!this.lobbyId||peer.destroyed)return;
          this.directory?.close();this.directory=null;this.signalingLost=true;
          this.message="Reconnecting your room so more friends can join…";this.change();
          clearTimeout(this.reconnectTimer);
          this.reconnectTimer=setTimeout(()=>{if(this.epoch===epoch&&peer.disconnected&&!peer.destroyed)peer.reconnect();},backoff);
          backoff=Math.min(8000,backoff*2);
        });
        peer.on("error",e=>{
          // A live data channel does not depend on the signaling socket.
          if((host&&this.lobbyId||this.confirmedRoom)&&["peer-unavailable","webrtc","network","socket-error","socket-closed","server-error"].includes(e.type))return;
          fail(e.type==="peer-unavailable"?"That lobby is closed. Check the code with your friend.":
            reopen&&e.type==="unavailable-id"?"That room code is in use. Create a lobby for a new code.":"Lobby service unavailable. A manual invitation is also available.",e.type==="peer-unavailable");
        });
        peer.on("connection",conn=>{if(host)attach(conn);else conn.close();});
        peer.on("open",()=>{
          if(this.epoch!==epoch)return;
          hasSignaling=true;
          if(host){clearTimeout(this.timer);this.lobbyId=id;this.signalingLost=false;backoff=750;
            if(this.phase!=="connected")this.phase="lobby";
            this.names.set("host",this.name||"Host");
            this.message="Share the link or read your friend this code.";
            this.saveHostRoom();if(this.publicRoom)rememberRoom(id,"host");
            if(this.publicRoom)this.publishRoom(Peer);
            this.change();}
          else if(!this.channel)attach(peer.connect("sb-drive-"+id,{label:"sundown-drive-v1",serialization:"json",reliable:true}));
        });
      }catch(e){fail(e.message||"Couldn’t open the lobby.");}
    }
    advert(){return {code:this.lobbyId,name:this.roomName,count:1+this.links.size};}
    publishRoom(Peer){
      const epoch=this.epoch;
      const match=this.quick?.match?code=>{
        if(this.epoch===epoch&&this.phase==="lobby"&&!this.opening.size&&!this.links.size)this.joinQuick({codes:[code],match:false});
      }:null;
      this.quick=null;
      this.directory=BayFriendDirectory.publish(Peer,this.broker,()=>this.advert(),()=>this.change(),match);
    }
    setPublic(enabled){
      if(this.role!=="host"||!this.lobbyId||!this.broker||typeof enabled!=="boolean")return false;
      if(enabled===this.publicRoom)return true;
      this.publicRoom=enabled;
      if(enabled){
        if(!this.signalingLost)this.publishRoom(window.Peer);
        rememberRoom(this.lobbyId,"host");
      }else{
        this.directory?.close(true);this.directory=null;
      }
      this.message=enabled?"Friends can find this room in Browse.":"Invite only. Friends can still use the same code.";
      this.saveHostRoom();this.roster();this.change();return true;
    }
    saveHostRoom(){
      if(this.role!=="host"||!this.lobbyId)return;
      try{localStorage.setItem("sundownBay.hostRoom.v2",JSON.stringify({code:this.lobbyId,name:this.roomName,public:this.publicRoom}));}catch{}
    }
    joinQuick(plan){
      const code=plan.codes.shift();
      return this.lobby(code,false,!code,plan);
    }
    matchRows(rows){
      const codes=rows.filter(r=>r.count<8).slice(0,3).map(r=>r.code);
      return this.joinQuick({codes,match:!codes.length});
    }
    stopBrowsing(){
      if(!this.wantsRows&&!this.listing&&this.phase!=="browsing"&&!this.rows)return;
      this.searchId++;this.listing?.close();this.listing=null;this.rows=null;this.wantsRows=false;
      if(this.searchTimer)clearTimeout(this.searchTimer);this.searchTimer=0;
      this.phase="idle";this.message="";
    }
    async browse(quick=false,refresh=false){
      // A live directory watch already has a current list. Keep the
      // fallback choices and go straight to connecting with the host.
      if(quick&&this.listing?.watching&&this.rows?.some(r=>r.count<8))return this.matchRows(this.rows);
      if(this.searchTimer)clearTimeout(this.searchTimer);this.searchTimer=0;
      this.listing?.close();this.listing=null;
      const epoch=this.epoch,search=++this.searchId,current=()=>epoch===this.epoch&&search===this.searchId;
      this.wantsRows=!quick;
      if(!refresh){this.rows=null;this.phase="browsing";this.message="Looking for public rooms…";this.change();}
      const refreshLater=()=>{if(this.wantsRows&&current())
        this.searchTimer=setTimeout(()=>{if(current())this.browse(false,true);},3500+Math.random()*1500);};
      try{
        const Peer=await loadBroker();if(!current())return;
        const updated=(rows,error)=>{
          if(!current())return;
          if(error){this.listing=null;this.rows=[];this.message="Reconnecting to public rooms…";refreshLater();}
          else{
            if(this.rows?.length===rows.length&&rows.every((r,i)=>{
              const previous=this.rows[i];return previous.code===r.code&&previous.name===r.name&&previous.count===r.count;
            }))return;
            this.rows=rows;this.message=rows.length?"Public rooms":"No public rooms are open.";
          }
          this.change();
        };
        const listing=BayFriendDirectory.browse(Peer,quick?null:updated);this.listing=listing;
        const rows=await listing.result;if(!current())return;
        if(!listing.watching)this.listing=null;
        this.rows=rows;this.phase="idle";this.message=rows.length?"Public rooms":"No public rooms are open.";
        if(quick)return this.matchRows(rows);
        if(!listing.watching)refreshLater();
        this.change();
      }catch(e){
        if(!current())return;
        this.listing=null;
        // An empty directory can go silent while its last host leaves. Publish
        // a matching room: if another host survived, its advert directs us there.
        if(quick&&e.code==="directory-timeout")return this.joinQuick({codes:[],match:true});
        this.phase="idle";this.message=e.message;
        if(!quick){this.rows=[];refreshLater();}
        this.change();
      }
    }
    rename(name){
      const clean=playerName(name);if(!clean)return false;this.name=clean;
      try{localStorage.setItem("sundownBay.driverName.v1",clean);}catch{}
      if(this.role==="host"){this.names.set("host",clean);this.roster();}
      else if(this.role==="guest")this.send({t:"hello",v:2,name:clean});
      this.change();return true;
    }
    renameRoom(name){
      const value=BayFriendDirectory.title(name);if(!value||this.role!=="host")return false;
      this.roomName=value;this.saveHostRoom();this.roster();this.directory?.advertise();this.change();return true;
    }
    primary(){return this.role==="guest"?"host":this.links.size?this.links.keys().next().value:"guest1";}
    syncPrimary(){const who=this.primary();this.remote=this.peers.get(who)||null;this.previous=this.priorPoses.get(who)||null;}
    roster(){
      if(this.role!=="host")return;
      const members=[...this.names].map(([id,name])=>({id,name}));
      for(const [id,ch] of this.links)this.transmit(ch,{t:"room",you:id,room:this.roomName,public:this.publicRoom,members});
    }
    bindRoom(ch,id){
      const epoch=this.epoch,host=this.role==="host";
      // An unanswered offer is not a driver. In particular it cannot become
      // the host's primary partner, block a meetup or make the room look full.
      if(host){
        this.opening.add(ch);
        ch.openTimer=setTimeout(()=>{if(this.opening.delete(ch))ch.close();},25000);
      }else{this.links.set(id,ch);this.channel=ch;}
      const active=()=>this.epoch===epoch&&this.links.get(id)===ch;
      ch.onopen=()=>{
        if(host){
          if(!this.opening.delete(ch))return;
          clearTimeout(ch.openTimer);
          id=slots.find(slot=>!this.links.has(slot));
          if(!id){
            this.transmit(ch,{t:"full"});setTimeout(()=>ch.close(),220);return;
          }
          this.links.set(id,ch);this.channel=this.links.get(this.primary());
        }
        if(!active())return;
        if(!host){
          // Opening WebRTC alone does not mean the room has a seat for us.
          // Keep the join timeout running until the host answers.
          this.send({t:"hello",v:2,name:this.name});return;
        }
        clearTimeout(this.timer);this.phase="connected";this.message="Friend connected";this.code="";
        rememberRoom(this.lobbyId,"host");this.names.set(id,"Driver "+id.slice(5));this.roster();this.directory?.advertise();
        this.event(this.message);this.change();
      };
      ch.onmessage=e=>{if(active())this.receive(e.data,id);};
      const drop=retry=>{
        if(this.epoch!==epoch)return;
        clearTimeout(ch.iceTimer);
        if(this.opening.delete(ch)){clearTimeout(ch.openTimer);ch.close();return;}
        if(!active())return;
        const first=id===this.primary();
        this.links.delete(id);this.names.delete(id);this.peers.delete(id);this.priorPoses.delete(id);this.onPeerLeave?.(id);
        this.sharedPeers.delete(id);
        if(this.role!=="host"){
          if(!this.confirmedRoom&&this.quick){this.joinQuick(this.quick);return;}
          if(retry&&this.confirmedRoom&&this.lobbyId){
            const code=this.lobbyId;
            this.close();const ticket=this.epoch;
            this.phase="working";this.message="Connection dropped. Rejoining "+code+"…";this.change();
            this.reconnectTimer=setTimeout(()=>{if(this.epoch===ticket)this.lobby(code);},850);
            return;
          }
          if(!this.confirmedRoom)this.lastFailedLobby=this.lobbyId;
          this.close(this.confirmedRoom?"Your friend disconnected.":"Couldn’t connect to the host. Check that the room is open and try the same Wi-Fi.");
          return;
        }
        ch.close();
        this.channel=this.links.get(this.primary())||null;this.syncPrimary();
        if(this.race&&this.raceGuest===id)this.endRace();
        if(first){this.ready=this.theirReady=false;}
        if(!this.links.size){this.phase="lobby";this.race=this.meetup=null;this.ready=this.theirReady=false;}
        this.message=this.links.size?"A driver left the room.":this.publicRoom?"Your public room is open.":"Your room is open. Friends can join with the same code.";
        this.roster();this.directory?.advertise();this.change();
      };
      ch.onclose=()=>drop(false);
      ch.onerror=e=>drop(e?.type!=="connection-closed");
    }
    confirmGuest(){
      if(this.confirmedRoom)return;
      if(this.timer)clearTimeout(this.timer);
      this.timer=0;this.confirmedRoom=true;this.quick=null;this.phase="connected";
      rememberRoom(this.lobbyId,"guest");
      this.message="Friend connected";this.event(this.message);
    }
    start(role){
      if(!globalThis.RTCPeerConnection)throw Error("This browser cannot open a peer connection.");
      this.close();
      this.lastFailedLobby="";
      const pc=new RTCPeerConnection({iceServers:[{urls:"stun:stun.l.google.com:19302"}]});
      this.pc=pc;this.role=role;this.localId=role==="host"?"host":"guest1";this.phase="working";this.message="Preparing the connection…";this.change();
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
    get isShared(){return this.sharedPeers.size>0||this.role==="host"&&this.publicRoom;}
    transmit(ch,msg,wire){
      const superseded=msg.t==="p"||msg.t==="world"&&(msg.p?.op==="fleet"||msg.p?.op==="wheel"||msg.p?.op==="gps");
      if(ch?.readyState!=="open"||superseded&&ch.bufferedAmount>=65536)return false;
      try{ch.send(wire??JSON.stringify(msg));return true;}catch{ch.onclose?.();return false;}
    }
    send(msg){
      if(!this.links.size||this.role==="guest")return this.transmit(this.channel,msg);
      if(["race","ready"].includes(msg.t))return this.transmit(this.links.get(this.primary()),msg);
      const wire=JSON.stringify(msg);
      for(const ch of this.links.values())this.transmit(ch,msg,wire);
    }
    sendWorld(packet,target){
      if(!this.sharedPeers.size||!packet||typeof packet!=="object")return false;
      const msg={t:"world",p:packet},wire=JSON.stringify(msg);if(wire.length>32768)return false;
      let sent=false;
      for(const [id,ch] of this.links)if((!target||id===target)&&this.sharedPeers.has(id))sent=this.transmit(ch,msg,wire)||sent;
      return sent;
    }
    receive(raw,sender){
      const joining=this.phase==="working"&&this.role==="guest"&&sender==="host"&&this.channel?.readyState==="open";
      if(typeof raw!=="string"||raw.length>32768||!joining&&this.phase!=="connected")return;
      let m;try{m=JSON.parse(raw);}catch{return;}if(!m||typeof m!=="object")return;
      if(joining&&m.t!=="room"&&m.t!=="full"&&!(m.t==="p"&&m.from==null))return;
      if(m.t==="world"){
        if(this.sharedPeers.has(sender)&&m.p&&typeof m.p==="object")this.onWorld?.(sender,m.p);
        return;
      }
      if(raw.length>1400)return;
      if(m.t==="hello"&&this.role==="host"&&this.links.has(sender)&&m.v===2){
        this.sharedPeers.add(sender);this.names.set(sender,playerName(m.name)||this.names.get(sender)||"Driver");this.roster();this.change();return;
      }
      if(m.t==="room"&&sender==="host"&&this.role==="guest"&&slots.includes(m.you)&&Array.isArray(m.members)&&m.members.length<=8){
        const names=new Map();
        for(const row of m.members){if(!row||!memberId(row.id)||!playerName(row.name)||names.has(row.id))return;names.set(row.id,playerName(row.name));}
        if(!names.has("host")||!names.has(m.you))return;
        this.sharedPeers.add("host");this.localId=m.you;this.publicRoom=!!m.public;this.roomName=BayFriendDirectory.title(m.room)||"Ocean Drive";
        this.confirmGuest();
        for(const who of this.names.keys())if(!names.has(who)){this.peers.delete(who);this.priorPoses.delete(who);this.onPeerLeave?.(who);}
        this.names=names;this.syncPrimary();this.change();return;
      }
      if(m.t==="full"&&this.role==="guest"&&sender==="host"){
        if(this.quick&&!this.confirmedRoom){this.joinQuick(this.quick);return;}
        this.lastFailedLobby=this.lobbyId;this.close("That room has eight players. Choose another public room or try again.");return;
      }
      if(m.t==="p"&&validPose(m)){
        let id=sender||this.primary();
        if(sender==="host"&&!this.confirmedRoom){this.names.set("host","Host");this.confirmGuest();}
        if(sender==="host"&&this.role==="guest"&&m.from!=null){
          if(!this.names.has(m.from)||m.from===this.localId)return;id=m.from;
        }
        const t=this.clock(),prev=this.peers.get(id),wasVisible=prev&&prev.kind!=="away"&&t-prev.at<=3500;
        const meetups=m.meetups===true;
        const pose={id,x:m.x,y:m.y,z:m.z,yaw:m.yaw,kind:m.kind,paint:m.paint,paused:m.paused,at:t,meetups};
        if(m.kind==="foot"&&validTumble(m.tumble)){
          const {pitch,roll,lift,direction,settled,remaining,joints,elbows,knees,headPitch,chestTwist}=m.tumble;
          pose.tumble={pitch,roll,lift,direction,settled,remaining,joints,elbows,knees,headPitch,chestTwist};
        }
        if(m.kind==="away"&&m.club)pose.club=BayHotHeels.guestPose(m.club);
        if(m.kind==="away"&&!m.club&&m.ward)pose.ward=wardPose(m.ward);
        if(m.vehicleId&&BayFriendWorld.validVehicleId(m.vehicleId)&&["driver","passenger","rear-left","rear-right"].includes(m.seat)){
          pose.vehicleId=m.vehicleId;pose.seat=m.seat;
          if(cars.includes(m.kind))BayMotorPark.identifyCar(pose,m.vehicleId);
        }
        const door=m.boarding;
        if(m.kind==="foot"&&door&&BayFriendWorld.validVehicleId(door.key)&&
          ["rear-left","rear-right"].includes(door.seat)&&Number.isFinite(door.angle)&&door.angle>=0&&door.angle<=1.14)
          pose.boarding={key:door.key,seat:door.seat,angle:door.angle};
        if(typeof m.outfit==="string"&&/^[a-z0-9-]{1,30}$/.test(m.outfit))pose.outfit=m.outfit;
        if(m.lead==="guest"||m.lead==="frankie")pose.lead=m.lead;
        if(m.haircut===1||m.haircut===2)pose.haircut=m.haircut;
        if(Number.isInteger(m.wanted)&&m.wanted>=0&&m.wanted<=6)pose.wanted=m.wanted;
        if(cars.includes(m.kind)){
          pose.color=knownCoats.has(m.coat)?m.coat:paints[m.paint];
          if(m.kind==="cruiser"&&(m.armor==="tank"||m.armor==="carrier")){
            pose.countyArmor=m.armor;
            if(!knownCoats.has(m.coat))pose.color="#293e52";
          }else pose.clubBuild=m.build?BayMotorBook.fleet.find(v=>v.id===m.build&&v.kind===m.kind):null;
          if(m.bass===true&&m.kind==="stepside")pose.upgrades={subwoofer:true};
        }
        BayFriendMotion.push(prev,pose,m.sampleAt);
        this.priorPoses.set(id,prev);this.peers.set(id,pose);this.syncPrimary();
        if(this.role==="host"&&pose.seat==="driver"&&pose.vehicleId&&cars.includes(pose.kind))this.onDriverPose?.(id,pose.vehicleId);
        if(this.role==="host"&&sender&&this.links.size>1){
          const forward={...m,from:sender,ward:pose.ward||undefined,tumble:pose.tumble},wire=JSON.stringify(forward);
          for(const [who,ch] of this.links)if(who!==sender&&this.sharedPeers.has(who))this.transmit(ch,forward,wire);
        }
        if(!!wasVisible!==(m.kind!=="away")||!!prev?.club!==!!pose.club||!!prev?.ward!==!!pose.ward||prev?.meetups!==meetups)this.change();
      }else if(m.t==="meet-ask"&&this.role==="host"&&validMeetup(m)){
        this.publishMeetup(m,"guest",sender);
      }else if(m.t==="meet-cancel"&&this.role==="host"&&this.meetup&&m.serial===this.meetupSerial){
        this.finishMeetup(false);
      }else if(m.t==="meet-pin"&&this.role==="guest"&&validMeetup(m)&&["guest","host"].includes(m.by)&&
        Number.isSafeInteger(m.serial)&&m.serial>this.meetupSerial){
        this.setMeetup(m,m.by,m.serial,memberId(m.author)?m.author:null);
      }else if(m.t==="meet-end"&&this.role==="guest"&&this.meetup&&m.serial===this.meetupSerial){
        this.finishMeetup(m.arrived===true);
      }else if(m.t==="ready"&&(!sender||sender===this.primary())){this.theirReady=m.yes===true;this.change();}
      else if(m.t==="race"&&this.role==="guest"&&["count","go","host","guest","tie","off"].includes(m.state)&&
        [m.host,m.guest].every(g=>Number.isInteger(g)&&g>=0&&g<=gates.length&&(m.state!=="go"||g<gates.length)&&(m.state!=="count"||g===0))){
        const old=this.race?.state;
        this.race=m.state==="off"?null:{state:m.state,host:m.host,guest:m.guest,at:this.clock()};
        if(old!==this.race?.state){this.ready=this.theirReady=false;this.raceEvent();}this.change();
      }else if(m.t==="withdraw"&&this.role==="host"&&(!sender||sender===this.primary()))this.endRace();
    }
    drawable(t=this.clock(),id){
      const b=id?this.peers.get(id):this.remote;if(!b||b.kind==="away"||t-b.at>3500)return null;
      const v=b.vehicleId&&this.displayVehicle?.(b);
      if(v)return {...b,x:v.x,z:v.z,yaw:v.yaw};
      return BayFriendMotion.draw(b,t,blendTumble);
    }
    drawables(t=this.clock()){
      if(!this.peers.size){const single=this.drawable(t);return single?[single]:[];}
      const poses=[];for(const id of this.peers.keys()){const p=this.drawable(t,id);if(p)poses.push(p);}return poses;
    }
    interiorGuests(place,t){
      const guests=[];
      for(const [id,p] of this.peers){
        if(!p[place]||t-p.at>3500)continue;
        const g={...p[place],id,name:this.names.get(id)||"Friend",lead:p.lead,outfit:p.outfit,haircut:p.haircut};
        BayFriendMotion.interior(p,place,g,t);
        if(g.roll?.phase==="roll"&&!p.paused)g.roll={...g.roll,flight:Math.min(1.5,g.roll.flight+Math.min(.15,Math.max(0,t-p.at)/1000))};
        if(g.rings?.shot&&!p.paused)g.rings={...g.rings,flight:Math.min(1,g.rings.flight+Math.min(.15,Math.max(0,t-p.at)/1000))};
        guests.push(g);
      }
      return guests;
    }
    clubGuests(t=this.clock()){return this.interiorGuests("club",t);}
    wardGuests(t=this.clock()){return this.interiorGuests("ward",t);}
    markReady(){
      if(!this.sprintDriver())return false;
      if(!this.local||gap(this.local,grid)>13||!cars.includes(this.local.kind))return false;
      this.ready=!this.ready;this.send({t:"ready",yes:this.ready});this.change();return this.ready;
    }
    sprintDriver(){return this.role!=="guest"||!this.sharedPeers.size||this.localId===[...this.names.keys()].find(id=>id!=="host");}
    shareMeetup(pin){
      if(this.phase!=="connected"||!this.remote?.meetups||!validMeetup(pin))return false;
      if(this.role==="host")this.publishMeetup(pin,"host","host");
      else this.send({t:"meet-ask",x:pin.x,z:pin.z,name:pin.name});
      return true;
    }
    setMeetup(pin,by,serial,author){
      this.meetupSerial=serial;
      this.meetup={kind:"friend-meetup",x:pin.x,z:pin.z,name:pin.name,by,serial,author};
      const ours=author&&this.localId?author===this.localId:by===this.role;
      this.event((ours?"Meetup shared":"Friend marked a meetup")+" · "+pin.name);
      this.change();
    }
    publishMeetup(pin,by,author){
      this.setMeetup(pin,by,this.meetupSerial+1,author);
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
      this.event(arrived?(this.names.size>2?"Everyone at ":"Both at ")+pin.name:"Meetup cancelled");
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
      this.next=t+100;this.local=pose();this.send({...this.local,t:"p",sampleAt:Math.round(t),meetups:true});
      if(this.phase!=="connected")return;
      let wardChanged=false;
      for(const peer of this.peers.values())if(peer.ward&&t-peer.at>3500){delete peer.ward;wardChanged=true;}
      if(wardChanged)this.change();
      if(this.ready&&(gap(this.local,grid)>13||!cars.includes(this.local.kind))){this.ready=false;this.send({t:"ready",yes:false});this.change();}
      if(this.role!=="host")return;
      const a=this.local,b=this.remote,staged=p=>p&&cars.includes(p.kind)&&!p.paused&&gap(p,grid)<=13;
      if(this.meetup&&b&&t-b.at<1500){
        const here=p=>p.kind!=="away"&&!p.paused&&gap(p,this.meetup)<9;
        const flying=p=>["plane","kestrel","lark","sierra","baywatch","chute"].includes(p.kind)&&p.y>4;
        const hereWithHost=p=>p&&t-p.at<1500&&here(p)&&Math.abs(a.y-p.y)<3&&!flying(p);
        if(here(a)&&!flying(a)&&hereWithHost(b)&&[...this.links.keys()].every(id=>hereWithHost(this.peers.get(id))))this.finishMeetup(true);
      }
      if(this.ready&&this.theirReady&&staged(a)&&staged(b)&&t-b.at<1800){
        this.raceGuest=this.primary();this.race={state:"count",host:0,guest:0,at:t};this.ready=this.theirReady=false;this.broadcast();this.raceEvent();this.change();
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
  window.BayFriendDrive={Session,grid,gates,cars,paints,knownCoats,nearestPaint,linkCode,joinCode,recentRoom,packTumble};
})();
