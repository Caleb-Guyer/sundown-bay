/* The old quarry haul road is the entrance to Palma Motor Park. All distances are metres. */
(() => {
  "use strict";
  const point=([x,z])=>({x,z}),lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
  const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  function rounded(corners){
    const p=corners.map(point),line=[];
    for(let i=0;i<p.length;i++){
      const a=p[(i+p.length-1)%p.length],b=p[i],c=p[(i+1)%p.length];
      const start=lerp(b,a,.22),end=lerp(b,c,.22);
      for(let j=0;j<=6;j++){const t=j/6;line.push(lerp(lerp(start,b,t),lerp(b,end,t),t));}
    }
    return [...line,line[0]];
  }
  const asphalt=rounded([[45,677],[62,702],[50,740],[15,749],[-8,728],[-34,748],[-68,732],[-70,699],[-46,679]]);
  const clay=rounded([[28,646],[15,658],[-9,653],[-24,643],[-47,651],[-58,634],[-40,618],[-12,623],[9,617],[24,627]]);
  const access=[[100,654],[83,660],[67,669],[56,678],[47,682]].map(point);
  const dirtAccess=[[67,669],[58,664],[46,657],[35,651],[28,646]].map(point);
  const paddock={x:59,z:678,name:"Palma Motor Park · paddock",kind:"motor-paddock",id:"palma-paddock"};
  function course(id,name,type,line,laps,purse,pace){
    const points=line.map(p=>({...p})),start=points[0];
    let length=0;for(let i=1;i<points.length;i++)length+=gap(points[i-1],points[i]);
    return {id,name,type,points,laps,purse,par:length*laps/pace+4,start:{...start,id,name,kind:"motor-event"}};
  }
  function lap(line,back=false){
    const p=line.slice(0,-1).filter((_,i)=>i%7===3);if(back)p.reverse();return [...p,p[0]];
  }
  const events=[
    course("club","Palma Club Circuit","Road circuit",lap(asphalt),2,260,10),
    course("reverse","Last Light GP","Reverse circuit",lap(asphalt,true),3,420,19),
    course("clay","Red Clay Cup","Dirt race",lap(clay),2,235,8.8),
    course("clay-back","Orchard Scramble","Reverse dirt",lap(clay,true),3,335,13),
    course("harbor","Dock Shift Dash","Street sprint",[[-69,-124],[-69,-72],[-72,-3],[-138,-3],[-141,62]].map(point),1,185,15),
    course("neon","Marquee Mile","Street race",[[3,-43],[3,0],[71,3],[75,72],[137,75],[141,136]].map(point),1,230,16),
    course("quarry","Over the Scales","Hillclimb",[[105,568],[149,593],[170,614],[157,632],[119,638],[100,654],[114,670],[159,682]].map(point),1,280,15),
    course("slide","Quarry Sideways","Drift run",[[180,703],[163,723],[112,739],[78,761],[62,792],[45,818]].map(point),1,310,12)
  ];
  const invitations=[
    {...course("box-office","Box Office Invitational","Headline circuit",lap(asphalt,true),2,1400,10.5),rank:1,entry:180},
    {...course("gold-cup","Sundown Gold Cup","Clay championship",lap(clay),3,4600,11),rank:2,entry:650}
  ];
  const calendar=[...events,...invitations],byId=id=>calendar.find(e=>e.id===id);
  const ranks=["Unsigned","Known on the block","Local favorite","City headliner"];
  function standing(s){
    const finishes=Object.values(s.raceBook),jobs=s.paid||0,stunts=Object.keys(s.pictureJumps?.best||{}).length+(s.stunt?1:0);
    const points=jobs*2+finishes.length*2+finishes.filter(r=>r.win).length*3+stunts*5+(s.civic?.curtainCalls?.length||0)*2;
    const rank=points>=32?3:points>=14?2:points>=4?1:0;
    return {rank,name:ranks[rank],points,jobs,stunts,races:finishes.length,next:[4,14,32,null][rank]};
  }
  function band(line,width,ink){return {line,width,ink,segments:line.slice(1).map((b,i)=>{
    const a=line[i],d=gap(a,b);return {a,b,d,dx:(b.x-a.x)/d,dz:(b.z-a.z)/d};
  })};}
  const bands=[band(access,3.7,"#ac9479"),band(asphalt,4.4,"#57595a"),band(clay,3.7,"#ad7956"),band(dirtAccess,2.9,"#ac9479")];
  for(const [i,b] of bands.entries())b.lift=[.09,.14,.14,.065][i];
  const cells=new Map(),cellKey=(x,z)=>Math.floor(z/16)*64+Math.floor(x/16);
  for(const b of bands)for(const s of b.segments){
    const margin=b.width+6;
    for(let j=Math.floor((Math.min(s.a.z,s.b.z)-margin)/16);j<=Math.floor((Math.max(s.a.z,s.b.z)+margin)/16);j++)
      for(let i=Math.floor((Math.min(s.a.x,s.b.x)-margin)/16);i<=Math.floor((Math.max(s.a.x,s.b.x)+margin)/16);i++){
        const key=j*64+i;if(!cells.has(key))cells.set(key,[]);cells.get(key).push({b,s});
      }
  }
  const near=p=>p.x>=-80&&p.x<=105&&p.z>=607&&p.z<=758;
  function surface(x,z,extra=0){
    if(!near({x,z}))return null;
    const pad=x>=53-extra&&x<=69+extra&&z>=672-extra&&z<=685+extra;
    let best=pad?{lift:.045,ink:"#ad9a7f"}:null;
    for(const {b,s} of cells.get(cellKey(x,z))||[]){
      const rx=x-s.a.x,rz=z-s.a.z,t=Math.min(s.d,Math.max(0,rx*s.dx+rz*s.dz));
      if((!best||b.lift>best.lift)&&(rx-t*s.dx)**2+(rz-t*s.dz)**2<=(b.width+extra)**2)best=b;
    }
    return best;
  }
  function world(g,h){
    function paving(a,b,c,d,ink){
      const lift=a[1]-h(a[0],a[2]);
      for(const face of [[a,b,c],[a,c,d]])for(const tri of BayNorthCounty.fitShoulder(face,lift,true))g.tri(...tri,ink);
    }
    function mark(x,z,lift=.14){return [x,h(x,z)+lift,z];}
    for(const b of bands){
      const edges=b.line.map((p,i)=>{
        const closed=b===bands[1]||b===bands[2],last=b.segments.length-1;
        const a=b.segments[i===0?(closed?last:0):i-1],n=b.segments[i>last?(closed?0:last):i];
        const dot=1+a.dx*n.dx+a.dz*n.dz;
        const nx=(a.dz+n.dz)/dot,nz=-(a.dx+n.dx)/dot;
        return [-1,0,1].map(k=>({x:p.x+k*b.width*nx,z:p.z+k*b.width*nz}));
      });
      for(let i=1;i<edges.length;i++){
        const cuts=Math.ceil(b.segments[i-1].d/2.8);
        for(let j=0;j<cuts;j++)for(let lane=0;lane<2;lane++){
          const at=(k,t)=>{const p=lerp(edges[i-1][k],edges[i][k],t/cuts);return mark(p.x,p.z,b.lift);};
          paving(at(lane,j),at(lane,j+1),at(lane+1,j+1),at(lane+1,j),b.ink);
        }
      }
      if(b===bands[0]||b===bands[3])continue;
      if(b===bands[1])for(let i=0;i<b.segments.length;i++){
        if(i%7>=6)continue;
        const s=b.segments[i],edge=(t,d)=>mark(s.a.x+t*s.dx+d*s.dz,s.a.z+t*s.dz-d*s.dx);
        const next=b.segments[(i+1)%b.segments.length],side=Math.sign(s.dz*next.dx-s.dx*next.dz)||1;
        const paint=(t,d)=>{const p=edge(t,side*d);p[1]+=.06;return p;};
        paving(paint(0,3.82),paint(s.d,3.82),paint(s.d,4.42),paint(0,4.42),i%2?"#e8d8bd":"#a44f41");
      }
      for(const [i,s] of b.segments.entries())if(i%7===3){
        const x=s.a.x+s.dz*b.width,z=s.a.z-s.dx*b.width;
        g.box(x,h(x,z)+.34,z,.25,.66,.25,b===bands[1]?"#eaca94":"#e38e4d");
      }
    }
    for(let x=53;x<69;x+=2)for(let z=672;z<685;z+=1)paving(mark(x,z,.045),mark(x,z+1,.045),mark(x+2,z+1,.045),mark(x+2,z,.045),"#ad9a7f");
    for(const e of [events[0],events[2]]){
      const s=e.start,n=e.points[1],d=gap(s,n),nx=(n.z-s.z)/d,nz=(s.x-n.x)/d;
      for(let i=-4;i<4;i++)for(let j=0;j<2;j++){
        const tile=(k,t)=>{const p=mark(s.x+nx*k-nz*t,s.z+nz*k+nx*t);p[1]+=.045;return p;};
        paving(tile(i,j*.53),tile(i,j*.53+.53),tile(i+1,j*.53+.53),tile(i+1,j*.53),(i+j)%2?"#eee5ca":"#303637");
      }
    }
    const y=h(64,681);for(const x of [61,67])for(const z of [679,683])g.box(x,(h(x,z)+y+3)/2,z,.14,y+3-h(x,z),.14,"#746352");
    g.box(64,y+3.05,681,6.8,.25,5.2,"#b76544");g.box(64,y+2.66,678.48,6.62,.55,.12,"#384d4c");
    BayCutArt.signText(g,"PALMA",.07,"#f5d8a1",(u,v)=>[64+u,y+2.66+v,678.407]);
    g.box(64,y+.44,682,3.3,.14,.75,"#957451");for(const x of [62.6,65.4])g.box(x,y+.22,682,.14,.44,.57,"#655541");
    const grid=events[0].start,n=events[0].points[1],yaw=Math.atan2(n.x-grid.x,n.z-grid.z);
    const sx=Math.cos(yaw),sz=-Math.sin(yaw),roof=Math.max(h(grid.x+5*sx,grid.z+5*sz),h(grid.x-5*sx,grid.z-5*sz))+4.4;
    for(const side of [-1,1]){
      const x=grid.x+side*5*sx,z=grid.z+side*5*sz,y=h(x,z);
      g.box(x,(y+roof)/2,z,.18,roof-y,.18,"#d9c8a6",yaw);
    }
    g.box(grid.x,roof,grid.z,10.3,.64,.28,"#42524c",yaw);
    for(const face of [-1,1])BayCutArt.signText(g,"PALMA MOTOR CLUB",.058,"#ffe4b7",(u,v)=>
      [grid.x-face*u*sx+face*.18*Math.sin(yaw),roof+v,grid.z-face*u*sz+face*.18*Math.cos(yaw)]);
  }
  function chart(c,frame){
    if(frame&&(Math.abs(frame.x-10)>frame.rx+96||Math.abs(frame.z-682)>frame.rz+80))return;
    c.save();c.lineJoin="round";for(const b of bands){c.beginPath();b.line.forEach((p,i)=>i?c.lineTo(p.x,p.z):c.moveTo(p.x,p.z));c.lineWidth=b.width*2;c.strokeStyle=b.ink;c.stroke();}
    c.fillStyle="#ba845d";c.fillRect(61,679,6,4);c.restore();
  }
  class Run{
    constructor(event,v){this.event=event;this.v=v;this.time=-3;this.lap=1;this.gate=1;this.slide=0;this.prev={x:v.x,z:v.z};}
    get target(){return this.event.points[this.gate];}
    step(dt){
      this.time+=dt;const v=this.v,p=this.prev,q=this.target;
      this.prev={x:v.x,z:v.z};if(this.time<0)return false;
      if(this.event.type==="Drift run"&&Math.abs(v.speed)>5)this.slide+=dt*Math.min(1,Math.abs(v.slip||0))*Math.abs(v.speed);
      const before=this.event.points[this.gate-1],dx=q.x-before.x,dz=q.z-before.z,len=Math.hypot(dx,dz);
      const a=(p.x-q.x)*dx+(p.z-q.z)*dz,b=(v.x-q.x)*dx+(v.z-q.z)*dz;
      if(a>0||b<0||a===b)return false;
      const t=-a/(b-a),cross=(p.x+(v.x-p.x)*t-q.x)*dz-(p.z+(v.z-p.z)*t-q.z)*dx;
      if(Math.abs(cross)>len*7.5)return false;
      if(++this.gate===this.event.points.length){
        if(this.lap===this.event.laps)return true;
        this.lap++;this.gate=1;
      }
      return false;
    }
  }
  function records(raw){
    const book={};for(const e of calendar){const r=raw?.[e.id];
      if(r&&Number.isFinite(r.best)&&r.best>0&&r.best<7200)book[e.id]={best:r.best,win:r.win===true};}
    return book;
  }
  window.BayMotorPark={events,invitations,byId,paddock,access,dirtAccess,near,surface,world,chart,Run,records,standing};
})();
