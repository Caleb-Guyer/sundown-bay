/* Police helicopters, harbor launches and dismounted officers use the same host
   clock as road units. Entity references keep their IDs when they turn or stop. */
(() => {
  const fields=["x","z","y","yaw","pitch","lean","rotor","spotX","spotZ","radius","light","beamFraction","speed","spotY","sees"];
  const bounded=(n,limit)=>Number.isFinite(n)&&Math.abs(n)<=limit;
  class Response {
    constructor(){
      this.ids=new WeakMap();this.serial=0;this.remote=new Map();
    }
    reset(){this.remote.clear();this.ids=new WeakMap();this.serial=0;}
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
    read(rows,makeBoat){
      if(!Array.isArray(rows)||rows.length>96)return;
      const keep=new Set();
      for(const r of rows){
        if(!Array.isArray(r)||(r.length!==15&&r.length!==17)||!Number.isSafeInteger(r[0])||r[0]<=0||keep.has(r[0])||
          !["air","boat","foot"].includes(r[1])||!r.slice(2).every(n=>bounded(n,4096)))return;
        keep.add(r[0]);
      }
      for(const r of rows){
        const [id,kind]=r;let entity=this.remote.get(id);
        if(!entity||entity.type!==kind){
          const p=kind==="boat"?makeBoat():{};
          entity={type:kind,p};this.remote.set(id,entity);
        }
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
