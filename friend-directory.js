/* An opt-in public room directory. One open host holds the named PeerJS mailbox.
   Room adverts arrive over connections from the actual room's signaling ID. */
(() => {
  "use strict";
  const label="sundown-rooms-v1",lease=45000;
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
    const hosts=new Map();
    peer.on("connection",ch=>{
      if(ch.label!==label){ch.close();return;}
      const code=ch.peer?.slice("sb-drive-".length);
      ch.on("data",m=>{
        if(m?.t==="list"){
          const rows=[];
          for(const [id,h] of hosts){
            if(!h.ch.open||Date.now()-h.at>lease){hosts.delete(id);continue;}
            if(rows.length<100)rows.push(h.room);
          }
          if(ch.open)ch.send({t:"rooms",rows});return;
        }
        if(m?.t!=="advert"||!codeOk(code)||ch.peer!=="sb-drive-"+code)return;
        const r=room(m);if(!r||r.code!==code||(!hosts.has(code)&&hosts.size>=128))return;
        hosts.set(code,{room:r,ch,at:Date.now()});ch.send({t:"listed"});
      });
      ch.on("close",()=>{if(hosts.get(code)?.ch===ch)hosts.delete(code);});
    });
  }
  function publish(Peer,broker,read,status){
    let retired=false,boss=null,link=null,retry=0,pulse=0,listed=false;
    const listing=value=>{if(value!==listed){listed=value;status?.();}};
    function advertise(){if(link?.open)link.send({...read(),t:"advert"});}
    function again(){
      if(retired||retry)return;
      retry=setTimeout(()=>{retry=0;elect();},750+Math.floor(Math.random()*950));
    }
    function connect(){
      if(retired)return;
      const ch=broker.connect(BayFriendDirectory.id,{label,serialization:"json",reliable:true});link=ch;
      ch.on("open",()=>{if(retired||link!==ch)return;advertise();});
      ch.on("data",m=>{if(!retired&&link===ch&&m?.t==="listed")listing(true);});
      const dropped=()=>{if(link===ch){link=null;listing(false);again();}};
      ch.on("close",dropped);ch.on("error",dropped);
    }
    function elect(){
      if(retired||link?.open)return;
      if(boss&&!boss.destroyed){connect();return;}
      const candidate=new Peer(BayFriendDirectory.id,{debug:0,config:iceConfig()});boss=candidate;
      serve(candidate);
      candidate.on("open",()=>{if(!retired&&boss===candidate)connect();});
      candidate.on("error",e=>{
        if(retired||boss!==candidate)return;
        if(e.type==="peer-unavailable")return;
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
      if(link?.open)advertise();else if(!retry){const old=link;link=null;old?.close();again();}
    },8000);
    return {advertise,get listed(){return listed;},close(){
      retired=true;clearInterval(pulse);clearTimeout(retry);
      const old=link;link=null;old?.close();boss?.destroy();boss=null;
    }};
  }
  function browse(Peer){
    let finish;
    const result=new Promise((resolve,reject)=>{
      const peer=new Peer(undefined,{debug:0,config:iceConfig()});let ended=false,connection;
      const timer=setTimeout(()=>finish(null,Error("Public rooms took too long to answer. Try again or join by code.")),13000);
      finish=(rows,error)=>{
        if(ended)return;ended=true;clearTimeout(timer);connection?.close();peer.destroy();
        if(error)reject(error);else resolve(rows||[]);
      };
      peer.on("error",e=>e.type==="peer-unavailable"?finish([]):finish(null,Error("The public room directory is unavailable.")));
      peer.on("open",()=>{
        if(ended)return;connection=peer.connect(BayFriendDirectory.id,{label,serialization:"json",reliable:true});
        connection.on("open",()=>connection.send({t:"list"}));
        connection.on("data",m=>{
          if(m?.t!=="rooms"||!Array.isArray(m.rows)||m.rows.length>100)return;
          const entries=new Map();for(const r of m.rows){const row=room(r);if(row)entries.set(row.code,row);}
          finish([...entries.values()].sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name)));
        });
        connection.on("close",()=>finish(null,Error("The directory host left. Refresh public rooms.")));
        connection.on("error",()=>finish(null,Error("The public room directory is unavailable.")));
      });
    });
    return {result,close:()=>finish([])};
  }
  window.BayFriendDirectory={id:"sb-public-rooms-v2",title,room,iceConfig,publish,browse};
})();
