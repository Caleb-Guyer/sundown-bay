/* Police helicopters, harbor launches and dismounted officers use the same host
   clock as road units. Entity references keep their IDs when they turn or stop. */
(() => {
  const fields=["x","z","y","yaw","pitch","lean","rotor","spotX","spotZ","radius","light","beamFraction","speed","spotY","sees"];
  // Match the room's 8 Hz road samples. Never predict past the last known
  // position, including when a browser is suspended or changes rooms.
  function place(unit,now){
    const {p,from,to}=unit;
    if(!from)return;
    const t=Math.min(1,Math.max(0,(now-unit.time)/125));
    for(let i=0;i<fields.length-1;i++){
      const k=fields[i],end=to[i+2];
      if(t===1||!Number.isFinite(end)||!Number.isFinite(from[i])){p[k]=end;continue;}
      let d=end-from[i];
      if(k==="yaw")d=Math.atan2(Math.sin(d),Math.cos(d));
      else if(k==="rotor"&&d<0)d+=Math.PI*2;
      p[k]=from[i]+t*d;
    }
    if(t===1)unit.from=unit.to=null;
  }
  const bounded=(n,limit)=>Number.isFinite(n)&&Math.abs(n)<=limit;
  const ownerId=id=>typeof id==="string"&&(id==="host"||/^guest[1-7]$/.test(id));
  const positiveId=id=>Number.isSafeInteger(id)&&id>0;
  const tuple=(value,length)=>Array.isArray(value)&&value.length===length;
  const cm=n=>Math.round(n*100)/100;
  const heading=yaw=>Math.round(Math.atan2(Math.sin(yaw),Math.cos(yaw))*1000)/1000;
  const point=p=>[cm(p.x),cm(p.z)];
  const validPoint=p=>tuple(p,2)&&p.every(n=>bounded(n,2048));
  const piece=(b,i)=>i?b.cones[i-1]:b.rail;
  const validPart=p=>tuple(p,4)&&bounded(p[0],2048)&&bounded(p[1],2048)&&bounded(p[2],3.142)&&
    Number.isInteger(p[3])&&p[3]>=0&&p[3]<=100;
  function validBlock(row){
    if(!tuple(row,13))return false;
    const [owner,id,rev,center,direction,side,age,cleared,open,strip,mask,parts,units]=row;
    return ownerId(owner)&&positiveId(id)&&positiveId(rev)&&validPoint(center)&&
      validPoint(direction)&&Math.abs(Math.hypot(...direction)-1)<.01&&(side===1||side===-1)&&
      Number.isSafeInteger(age)&&age>=0&&Number.isSafeInteger(cleared)&&cleared>=-1&&cleared<=age&&validPoint(open)&&
      (strip===null||tuple(strip,4)&&validPart([strip[0],strip[1],strip[2],0])&&strip[3]>0&&bounded(strip[3],5))&&
      Number.isInteger(mask)&&mask>=0&&mask<32&&tuple(parts,5)&&parts.every((p,i)=>validPart(p)&&(p[3]===0||!!(mask&(1<<i))))&&
      Array.isArray(units)&&units.length<=2&&units.every(k=>typeof k==="string"&&/^unit:[1-9]\d{0,14}$/.test(k))&&new Set(units).size===units.length;
  }
  class Response {
    constructor(){
      this.ids=new WeakMap();this.serial=0;this.remote=new Map();
      this.blockIds=new WeakMap();this.blockSerial=0;this.blockList=[];
    }
    reset(){
      this.remote.clear();this.ids=new WeakMap();this.serial=0;
      for(const b of this.blockList){b.roomRetired=true;b.pendingHits?.clear();}
      this.blockIds=new WeakMap();this.blockSerial=0;this.blockList=[];
    }
    static confirmedHits(rows,id){
      return rows?.find(row=>row[1]===id)?.[10]||0;
    }
    static predictHit(b,seq,mask){
      const pending=b.pendingHits||=new Map();
      for(let i=0;i<5;i++)if(mask&(1<<i))pending.set(i,seq);
    }
    static cancelHit(b,seq,mask){
      if(!b.pendingHits)return;
      for(const [i,sequence] of b.pendingHits){
        if(sequence!==seq||!(mask&(1<<i)))continue;
        b.pendingHits.delete(i);
        const p=piece(b,i),part=b.roomParts[i];
        p.hit=!!(b.roomMask&(1<<i));p.yaw=part[2];p.fall=part[3]/100;
      }
    }
    writeBlocks(entries,vehicleKey){
      const rows=[];
      for(const [owner,b] of entries){
        if(!b||!ownerId(owner))continue;
        const parts=[b.rail,...b.cones];
        const mask=parts.reduce((bits,p,i)=>bits|(p.hit?1<<i:0),0);
        // Falling is continuous. Only a new, irreversible change invalidates the
        // logical revision used by drivers reporting a hit from an older frame.
        const state=mask|(b.strip?32:0)|(b.clearedAt!==undefined?64:0);
        let known=this.blockIds.get(b);
        if(!known){known={id:++this.blockSerial,revision:1,state};this.blockIds.set(b,known);}
        else if(known.state!==state){known.state=state;known.revision++;}
        b.roomOwner=owner;b.roomId=known.id;b.roomRevision=known.revision;
        const strip=b.strip?[...point(b.strip),heading(b.strip.yaw),cm(b.strip.halfWidth)]:null;
        rows.push([owner,known.id,known.revision,point(b),[b.dx,b.dz],b.side,Math.round(b.age*100),
          b.clearedAt===undefined?-1:Math.round(b.clearedAt*100),point(b.open),strip,mask,
          parts.map(p=>[...point(p),heading(p.yaw),Math.round((p.fall||0)*100)]),b.units.map(vehicleKey).filter(Boolean)]);
      }
      return rows;
    }
    readBlocks(rows,vehicle){
      // An older host can omit the entire extension. Malformed or stale data
      // must never remove a barrier or replace a live partial scene.
      if(rows===undefined||!Array.isArray(rows)||rows.length>8)return false;
      const owners=new Set(),ids=new Set(),previous=new Map(this.blockList.map(b=>[b.roomId,b]));
      for(const row of rows){
        if(!validBlock(row))return false;
        const [owner,id,rev]=row,b=previous.get(id);
        if(owners.has(owner)||ids.has(id)||b&&(b.roomOwner!==owner||b.roomRevision>rev||
          (b.roomMask&row[10])!==b.roomMask||rev===b.roomRevision&&row[10]!==b.roomMask))return false;
        owners.add(owner);ids.add(id);
      }
      for(const [id,b] of previous)if(!ids.has(id)){b.roomRetired=true;b.pendingHits?.clear();}
      this.blockList=rows.map(row=>{
        const [owner,id,rev,[x,z],[dx,dz],side,age,cleared,[ox,oz],strip,mask,parts,keys]=row;
        const b=previous.get(id)||{rail:{},cones:[{},{},{},{}],open:{}};
        Object.assign(b,{roomOwner:owner,roomId:id,roomRevision:rev,x,z,dx,dz,side,yaw:Math.atan2(dx,dz),age:age/100});
        b.clearedAt=cleared<0?undefined:cleared/100;
        Object.assign(b.open,{x:ox,z:oz,yaw:b.yaw});
        b.strip=strip?{x:strip[0],z:strip[1],yaw:strip[2],halfWidth:strip[3]}:null;
        b.roomMask=mask;b.roomParts=parts;
        for(let i=0;i<parts.length;i++){
          const [px,pz,yaw,fall]=parts[i];
          const p=piece(b,i),hit=!!(mask&(1<<i));
          p.x=px;p.z=pz;
          if(!hit&&b.pendingHits?.has(i))continue;
          b.pendingHits?.delete(i);
          p.yaw=yaw;p.fall=hit&&p.hit?Math.max(p.fall,fall/100):fall/100;p.hit=hit;
        }
        b.units=keys.map(vehicle).filter(Boolean);return b;
      });
      return true;
    }
    blocks(){return this.blockList;}
    write(air,boats,staff){
      const rows=[];
      for(const [kind,group] of [["air",air],["boat",boats],["foot",staff]]){
        for(const p of group){
          if(!p||p.down||p.destroyed||rows.length===96)continue;
          if(!this.ids.has(p))this.ids.set(p,++this.serial);
          rows.push([this.ids.get(p),kind,...fields.map(k=>Math.round((p[k]||0)*100)/100)]);
        }
      }
      return rows;
    }
    step(now){
      for(const unit of this.remote.values())place(unit,now);
    }
    read(rows,makeBoat,now){
      if(!Array.isArray(rows)||rows.length>96)return;
      const keep=new Set();
      for(const r of rows){
        if(!Array.isArray(r)||(r.length!==15&&r.length!==17)||!Number.isSafeInteger(r[0])||r[0]<=0||keep.has(r[0])||
          !["air","boat","foot"].includes(r[1])||!r.slice(2).every(n=>bounded(n,4096)))return;
        keep.add(r[0]);
      }
      for(const r of rows){
        const [id,kind]=r;let entity=this.remote.get(id);
        if(entity&&entity.type===kind&&Number.isFinite(now)){
          place(entity,now);
          const p=entity.p;
          if(Math.hypot(p.x-r[2],p.z-r[3])<16){
            entity.from=fields.map(k=>p[k]);entity.to=r;entity.time=now;
            p.sees=r[16];
            continue;
          }
        }
        if(!entity||entity.type!==kind){
          const p=kind==="boat"?makeBoat():{};
          entity={type:kind,p};this.remote.set(id,entity);
        }
        entity.from=entity.to=null;
        for(let i=0;i<fields.length;i++)entity.p[fields[i]]=r[i+2];
      }
      for(const id of this.remote.keys())if(!keep.has(id))this.remote.delete(id);
    }
    group(kind){
      const out=[];for(const {type,p} of this.remote.values())if(type===kind)out.push(p);return out;
    }
  }
  globalThis.BayFriendResponse=Response;
})();
