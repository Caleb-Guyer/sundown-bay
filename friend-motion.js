/* Visual playback only. The host still receives exact positions for gates,
   collisions and seat ownership. No remote clock is compared with ours. */
(() => {
  "use strict";
  const tracks=new WeakMap();
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const played=(q,t)=>Math.min(q.end,q.start+Math.max(0,t-q.received)*q.rate);
  const room=p=>p.club?"club":p.ward?"ward":"";
  function continuous(a,b,place){
    if(!a||a.kind!==b.kind||a.paused!==b.paused||a.vehicleId!==b.vehicleId||a.seat!==b.seat||
       a.tumble?.direction!==b.tumble?.direction||room(a)!==place)return false;
    if(place)return Math.hypot(a[place].x-b[place].x,a[place].z-b[place].z)<3;
    if(b.kind==="away")return false;
    const limit=b.kind==="foot"&&!b.tumble?4:20;
    return Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<limit;
  }
  function push(a,b,sampleAt){
    const sent=Number.isSafeInteger(sampleAt)&&sampleAt>=0?sampleAt:null;
    const q=a&&tracks.get(a),place=room(b);
    if(!place&&b.kind==="away")return;
    const elapsed=b.at-a?.at;
    const delta=q?.sent!=null&&sent!=null?sent-q.sent:0;
    // A pause, teleport, change of seat or a reconnect begins a fresh track.
    if(!q||elapsed<0||elapsed>450||delta>450||!continuous(a,b,place)){
      tracks.set(b,{nodes:[{p:b,ms:0}],received:b.at,sent,start:0,end:0,rate:1,jitter:0,period:0});
      return;
    }
    // Use send intervals even if several packets arrive on the same frame.
    // Older clients omit the stamp, so estimate their 10 Hz cadence locally.
    const step=delta>=60?delta:q.period||clamp(elapsed,100,180);
    const period=q.period||step;
    q.period=clamp(period+.18*((delta>=60?step:elapsed)-period),90,160);
    q.jitter=Math.min(56,Math.max(.88*q.jitter,.8*Math.abs(elapsed-step)));
    q.start=played(q,b.at);q.received=b.at;q.sent=sent;q.end+=step;
    // Preserve the exact displayed point on arrival. Adjust playback speed
    // rather than jumping ahead on early delivery or rewinding on late packets.
    const extra=q.end-q.start-q.period-q.jitter;
    q.rate=clamp(1+extra/240,.75,1.35);
    const nodes=q.nodes;
    while(nodes.length>1&&(nodes[1].ms<=q.start||nodes.length>=5))nodes.shift();
    q.start=Math.max(q.start,nodes[0].ms);
    nodes.push({p:b,ms:q.end});
    tracks.set(b,q);
  }
  function sample(b,t,place,out,blend){
    const q=tracks.get(b);
    if(!q)return out||b;
    const ms=played(q,t);
    if(ms>=q.end)return out||b; // No prediction past a wall or a stopped vehicle.
    const nodes=q.nodes;
    let i=1;while(nodes[i].ms<ms)i++;
    const left=nodes[i-1],right=nodes[i],f=(ms-left.ms)/(right.ms-left.ms);
    const a=place?left.p[place]:left.p,c=place?right.p[place]:right.p;
    const p=out||{...b};
    p.x=a.x+(c.x-a.x)*f;p.z=a.z+(c.z-a.z)*f;
    const angle=c.yaw-a.yaw;
    p.yaw=a.yaw+Math.atan2(Math.sin(angle),Math.cos(angle))*f;
    if(!place){
      p.y=a.y+(c.y-a.y)*f;
      if(a.tumble&&c.tumble)p.tumble=blend(a.tumble,c.tumble,f);
    }
    return p;
  }
  globalThis.BayFriendMotion={
    push,
    draw:(b,t,blend)=>sample(b,t,"",null,blend),
    interior:(b,place,g,t)=>sample(b,t,place,g)
  };
})();
