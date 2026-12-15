/* An opt-in public room directory. One open host holds the named PeerJS mailbox.
   Room adverts arrive over connections from the actual room's signaling ID. */
(() => {
  "use strict";
  const label="sundown-rooms-v1",notice=label+"-notice",lease=45000;
  const codeOk=c=>typeof c==="string"&&/^[A-HJ-NP-Z2-9]{8}$/.test(c);
  function iceConfig(){
    const servers=window.peerjs?.util?.defaultConfig?.iceServers||[{urls:"stun:stun.l.google.com:19302"}];
    return {iceServers:servers.map(server=>{
      const urls=[].concat(server.urls||[]);
      const tcp=urls.filter(url=>typeof url==="string"&&url.startsWith("turn:")&&!url.includes("?")).map(url=>url+"?transport=tcp");
      return tcp.length?{...server,urls:[...urls,...tcp]}:server;
    })};
  }
  function title(value,limit=38){
    return typeof value==="string"?value.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,"").trim().slice(0,limit):"";
  }
  function room(p){
    if(!p||!codeOk(p.code)||!Number.isInteger(p.count)||p.count<1||p.count>8)return null;
    const name=title(p.name);return name?{code:p.code,name,count:p.count}:null;
  }
  function serve(peer){
    const hosts=new Map(),readers=new Set();
    function rows(){
      const rows=[];
      for(const [id,h] of hosts){
        if((!h.offerOnly&&!h.ch.open)||Date.now()-h.at>(h.offerOnly?30000:lease)){hosts.delete(id);continue;}
        if(rows.length<100)rows.push(h.room);
      }
      return rows;
    }
    function changed(){
      if(!readers.size)return;
      const update={t:"rooms",rows:rows(),watch:true};
      for(const reader of readers){
        if(!reader.open){readers.delete(reader);continue;}
        try{reader.send(update);}catch{readers.delete(reader);reader.close();}
      }
    }
    peer.on("connection",ch=>{
      if(ch.label!==label){ch.close();return;}
      const code=ch.peer?.slice("sb-drive-".length);
      function record(m,offerOnly){
        if(!codeOk(code)||ch.peer!=="sb-drive-"+code)return null;
        if(hosts.size>=128)rows();
        const r=room(m);if(!r||r.code!==code||(!hosts.has(code)&&hosts.size>=128))return null;
        const previous=hosts.get(code);
        // The first of two simultaneous Quickplay hosts keeps the room.
        const join=m.match===true&&r.count===1?(previous?.join||(!previous&&rows().find(o=>o.code!==code&&o.count<8)?.code)):null;
        hosts.set(code,{room:r,ch,at:Date.now(),offerOnly,join});
        if(!previous||previous.room.count!==r.count||previous.room.name!==r.name)changed();
        return {t:"listed",join:join||undefined};
      }
      // PeerJS delivers connection metadata with the offer, before ICE. Friends
      // can discover a room even when neither can open a channel to the index.
      const hello=ch.metadata;
      // A host can make a live room private even if only signaling works.
      // Match the outgoing advert ID so a delayed withdrawal cannot remove
      // a newer listing with the same code.
      if(hello?.t==="withdraw"){
        const old=hosts.get(code);
        if(old&&ch.peer==="sb-drive-"+code&&hello.id&&old.ch.connectionId===hello.id){
          hosts.delete(code);changed();
        }
        ch.close();return;
      }
      let ack=hello?.t==="advert"?record(hello,true):null;
      if(ch.connectionId&&(hello?.t==="list"||ack)){
        const fallback=setTimeout(()=>{
          if(peer.destroyed||peer.disconnected||ch.open)return;
          const reply=peer.connect(ch.peer,{label:notice,serialization:"json",reliable:true,
            metadata:{request:ch.connectionId,...(ack||{t:"rooms",rows:rows()})}});
          const timeout=setTimeout(()=>reply.close(),6000);
          reply.on("close",()=>clearTimeout(timeout));reply.on("error",()=>clearTimeout(timeout));
        },2200);
        ch.on("open",()=>clearTimeout(fallback));
      }
      ch.on("data",m=>{
        if(m?.t==="list"){
          if(m.watch===true)readers.add(ch);
          if(ch.open)ch.send({t:"rooms",rows:rows(),watch:readers.has(ch)});return;
        }
        if(m?.t==="advert"){ack=record(m,false);if(ack)ch.send(ack);}
      });
      ch.on("close",()=>{
        readers.delete(ch);
        const entry=hosts.get(code);
        if(entry?.ch===ch&&!entry.offerOnly){hosts.delete(code);changed();}
      });
    });
  }
  function publish(Peer,broker,read,status,onMatch){
    let retired=false,boss=null,link=null,retry=0,pulse=0,listed=false,lastAck=0,started=0;
    const listing=value=>{if(value!==listed){listed=value;status?.();}};
    function advertise(){
      if(retired||!link)return;
      if(link.open)link.send({...read(),t:"advert",match:!!onMatch});
      else if(listed){
        // A metadata-only listing has no open channel to carry the new
        // room name or player count. Replace its offer immediately.
        const old=link;link=null;old.close();connect();
      }
    }
    function again(){
      if(retired||retry)return;
      retry=setTimeout(()=>{retry=0;elect();},750+Math.floor(Math.random()*950));
    }
    function connect(){
      if(retired||broker.destroyed||broker.disconnected)return;
      started=Date.now();
      const ch=broker.connect(BayFriendDirectory.id,{label,serialization:"json",reliable:true,
        metadata:{...read(),t:"advert",match:!!onMatch}});link=ch;
      let opened=false;
      ch.on("open",()=>{if(retired||link!==ch)return;opened=true;advertise();});
      ch.on("data",m=>{if(!retired&&link===ch&&m?.t==="listed")confirm(m);});
      // An offer still has a signaling receipt in flight if its data channel never opened.
      const dropped=()=>{if(link===ch&&opened){link=null;listing(false);again();}};
      ch.on("close",dropped);ch.on("error",dropped);
    }
    function confirm(m){
      lastAck=Date.now();listing(true);
      const match=onMatch;onMatch=null;
      if(match&&codeOk(m.join)&&m.join!==read().code)match(m.join);
    }
    function elect(){
      if(retired||link?.open)return;
      if(boss&&!boss.destroyed){connect();return;}
      const candidate=new Peer(BayFriendDirectory.id,{debug:0,config:iceConfig()});boss=candidate;
      serve(candidate);
      candidate.on("open",()=>{if(!retired&&boss===candidate)connect();});
      candidate.on("error",e=>{
        if(retired||boss!==candidate)return;
        if(e.type==="peer-unavailable"||e.type==="webrtc")return;
        boss=null;candidate.destroy();
        if(e.type==="unavailable-id")connect();else again();
      });
      candidate.on("disconnected",()=>{
        if(retired||boss!==candidate)return;
        boss=null;candidate.destroy();if(!link)again();
      });
    }
    elect();
    pulse=setInterval(()=>{
      const stale=Date.now()-Math.max(started,lastAck)>30000;
      if(listed&&Date.now()-lastAck>30000)listing(false);
      if(link?.open&&!stale)advertise();
      else if(!retry){const old=link;link=null;old?.close();again();}
    },8000);
    return {advertise,get listed(){return listed;},receiveNotice(ch){
      if(ch.label!==notice)return false;
      const m=ch.metadata;
      if(!retired&&ch.peer===BayFriendDirectory.id&&m?.t==="listed"&&m.request&&link?.connectionId===m.request)confirm(m);
      ch.close();return true;
    },close(withdraw=false){
      retired=true;clearInterval(pulse);clearTimeout(retry);
      if(withdraw&&!boss&&!link?.open&&link?.connectionId&&!broker.destroyed&&!broker.disconnected){
        const ch=broker.connect(BayFriendDirectory.id,{label,serialization:"json",reliable:true,
          metadata:{t:"withdraw",id:link.connectionId}});
        setTimeout(()=>ch.close(),6000);
      }
      const old=link;link=null;old?.close();boss?.destroy();boss=null;
    }};
  }
  function browse(Peer,update){
    let finish,watching=false;
    const result=new Promise((resolve,reject)=>{
      const peer=new Peer(undefined,{debug:0,config:iceConfig()});let ended=false,connection,pulse=0,lastReply=0;
      const timer=setTimeout(()=>{
        const error=Error("Public rooms took too long to answer. Try again or join by code.");
        error.code="directory-timeout";finish(null,error);
      },13000);
      finish=(rows,error)=>{
        if(ended)return;ended=true;clearTimeout(timer);clearInterval(pulse);connection?.close();peer.destroy();
        if(watching){watching=false;if(error)update([],error);}
        else if(error)reject(error);else resolve(rows||[]);
      };
      peer.on("error",e=>{
        if(e.type==="webrtc"&&connection&&!watching)return;
        if(e.type==="peer-unavailable"&&!watching)finish([]);else finish(null,Error("The public room directory is unavailable."));
      });
      peer.on("connection",ch=>{
        const m=ch.metadata;
        if(!ended&&ch.label===notice&&ch.peer===BayFriendDirectory.id&&m?.request&&connection?.connectionId===m.request)receive(m,false);
        ch.close();
      });
      peer.on("open",()=>{
        if(ended)return;connection=peer.connect(BayFriendDirectory.id,{label,serialization:"json",reliable:true,metadata:{t:"list"}});
        connection.on("open",()=>connection.send({t:"list",watch:!!update}));
        connection.on("data",m=>receive(m,m?.watch===true));
        // Before the first reply, the server can still answer our offer over signaling.
        connection.on("close",()=>{if(watching)finish(null,Error("The directory host left."));});
        connection.on("error",()=>{if(watching)finish(null,Error("The public room directory is unavailable."));});
      });
      function receive(m,canWatch){
        if(m?.t!=="rooms"||!Array.isArray(m.rows)||m.rows.length>100)return;
        const entries=new Map();for(const r of m.rows){const row=room(r);if(row)entries.set(row.code,row);}
        const rows=[...entries.values()].sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name));
        if(!update||!canWatch){finish(rows);return;}
        clearTimeout(timer);lastReply=Date.now();
        if(watching)update(rows);else{
          watching=true;resolve(rows);
          pulse=setInterval(()=>{
            if(Date.now()-lastReply>25000){finish(null,Error("The public directory stopped responding."));return;}
            if(connection.open)connection.send({t:"list",watch:true});
          },12000);
        }
      }
    });
    return {result,get watching(){return watching;},close:()=>finish([])};
  }
  window.BayFriendDirectory={id:"sb-public-rooms-v2",title,room,iceConfig,publish,browse};
})();
