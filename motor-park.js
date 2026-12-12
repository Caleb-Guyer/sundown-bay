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
  const pavedPit=[[60,700.3],[65,700.5],[70,695],[70.7,686],[70.7,677],[70.9,673.3]].map(point);
  const clayPit=[[26.3,637.5],[33.1,638.2],[40,644],[44,650],[49,658],[58,664],[67,669],[70,672.7]].map(point);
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
    course("slide","Quarry Sideways","Drift run",[[180,703],[163,723],[112,739],[78,761],[62,792],[45,818]].map(point),1,310,12),
    course("sunfish","Sunfish Run","Coastal sprint",BaySunfish.road.map(point),1,480,16)
  ];
  const invitations=[
    {...course("box-office","Box Office Invitational","Headline circuit",lap(asphalt,true),2,1400,10.5),rank:1,entry:180},
    {...course("gold-cup","Sundown Gold Cup","Clay championship",lap(clay),3,4600,11),rank:2,entry:650}
  ];
  const calendar=[...events,...invitations],byId=id=>calendar.find(e=>e.id===id);
  for(const [event,line,reverse,pace] of [[events[0],asphalt,false,10.7],[events[1],asphalt,true,14.5],[events[2],clay,false,9.35],
    [events[3],clay,true,11.8],[invitations[0],asphalt,true,12.65],[invitations[1],clay,false,10.3]]){
    event.circuit={line,reverse,pace};
  }
  const drivers=[
    {name:"Ada Ríos",number:14,kind:"hatch",color:"#42afa5",lane:-1.52,grid:11,pace:.89,power:4.8,grip:8.4},
    {name:"Leon Vale",number:26,kind:"coupe",color:"#de6f62",lane:1.52,grid:5.5,pace:1.03,power:6.2,grip:6.7},
    {name:"Tess Ward",number:31,kind:"coupe",color:"#e6b77d",lane:-1.52,grid:-5.5,pace:.96,power:5.6,grip:8.9}
  ];
  // Three team bays and three visitor bays on the east side of the timing hut.
  const pits=Array.from({length:6},(_,i)=>({x:74+i*4.3,z:681,yaw:0}));
  const pitBay=number=>pits[drivers.findIndex(d=>d.number===number)];
  function fleetNumber(key){
    const match=typeof key==="string"&&/^palma-grid\/([1-9]\d{1,5})$/.exec(key);
    const number=match?Number(match[1]):0;
    return drivers.some(d=>d.number===number%100)?number:0;
  }
  function identifyCar(v,key){
    const number=fleetNumber(key),team=number%100;
    if(!number||!drivers.some(d=>d.number===team&&d.kind===v.kind))return;
    v.palmaNumber=number;v.palmaTeam=team;
    v.plate=(number<100?"PALMA ":number<1000?"PALM ":"P ")+number;
  }
  const besideBay=bay=>({x:bay.x-1.65,z:bay.z+.52,yaw:2.05});
  const pitStand=number=>besideBay(pitBay(number));
  const placings=["","1st","2nd","3rd","4th","5th","6th","7th","8th","9th","10th","11th"];
  function raceLine(event){
    const circuit=event.circuit;
    if(circuit.track)return circuit.track;
    const points=circuit.line.slice(0,-1);
    if(circuit.reverse)points.reverse();
    const first=points.findIndex(p=>p.x===event.start.x&&p.z===event.start.z);
    const track=BayCab.track([...points.slice(first),...points.slice(0,first+1)]);
    track.gates=event.points.map((p,i)=>i===event.points.length-1?track.pts.length-1:track.pts.findIndex(q=>p.x===q.x&&p.z===q.z));
    circuit.track=track;return track;
  }
  const limit=(x,low,high)=>Math.max(low,Math.min(high,x));
  const yawChange=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
  function onLine(track,at,lane){
    const wrap=d=>((d%track.length)+track.length)%track.length;
    const p=track.sample(wrap(at)),back=track.sample(wrap(at-1.2)),front=track.sample(wrap(at+1.2));
    p.yaw=Math.atan2(front.x-back.x,front.z-back.z);
    p.x+=lane*Math.cos(p.yaw);p.z-=lane*Math.sin(p.yaw);return p;
  }
  function crossedGate(p,v,before,q){
    const dx=q.normal?.x??q.x-before.x,dz=q.normal?.z??q.z-before.z,len=Math.hypot(dx,dz);
    const a=(p.x-q.x)*dx+(p.z-q.z)*dz,b=(v.x-q.x)*dx+(v.z-q.z)*dz;
    if(a>0||b<0||a===b)return null;
    const t=-a/(b-a),side=(p.x+(v.x-p.x)*t-q.x)*dz-(p.z+(v.z-p.z)*t-q.z)*dx;
    return Math.abs(side)<=len*7.5?t:null;
  }
  const ranks=["Unsigned","Known on the block","Local favorite","City headliner"];
  function standing(s){
    const finishes=Object.values(s.raceBook),jobs=s.paid||0,stunts=Object.keys(s.pictureJumps?.best||{}).length+(s.stunt?1:0);
    const points=jobs*2+finishes.length*2+finishes.filter(r=>r.win).length*3+stunts*5+(s.civic?.curtainCalls?.length||0)*2;
    const rank=points>=32?3:points>=14?2:points>=4?1:0;
    return {rank,name:ranks[rank],points,jobs,stunts,races:finishes.length,next:[4,14,32,null][rank]};
  }
  function band(line,width,ink){
    const segments=line.slice(1).map((b,i)=>{
      const a=line[i],d=gap(a,b);return {a,b,d,dx:(b.x-a.x)/d,dz:(b.z-a.z)/d};
    });
    // Use the same mitred ends for the painted surface and tyre heights. Rounded
    // distance tests alone put an invisible semicircle beyond each pit exit.
    const last=segments.length-1,closed=line[0]===line.at(-1);
    const normals=line.map((p,i)=>{
      const a=segments[i===0?(closed?last:0):i-1],n=segments[i>last?(closed?0:last):i];
      const dot=1+a.dx*n.dx+a.dz*n.dz;
      return {x:(a.dz+n.dz)/dot,z:-(a.dx+n.dx)/dot};
    });
    for(const [i,s] of segments.entries()){
      s.begin=normals[i].x*s.dx+normals[i].z*s.dz;
      s.end=normals[i+1].x*s.dx+normals[i+1].z*s.dz;
    }
    return {line,width,ink,segments,normals};
  }
  const bands=[band(access,3.7,"#ac9479"),band(asphalt,4.4,"#57595a"),band(clay,3.7,"#ad7956"),band(dirtAccess,2.9,"#ac9479"),
    band(pavedPit,3.3,"#82837a"),band(clayPit,3.2,"#be926e")];
  for(const [i,b] of bands.entries())b.lift=[.09,.14,.14,.065,.105,.08][i];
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
    const pad=x>=53-extra&&x<=69+extra&&z>=672-extra&&z<=685+extra||
      x>=66-extra&&x<=98+extra&&z>=668-extra&&z<=685+extra;
    let best=pad?{lift:.045,ink:"#ad9a7f"}:null;
    for(const {b,s} of cells.get(cellKey(x,z))||[]){
      if(best&&best.lift>=b.lift)continue;
      const rx=x-s.a.x,rz=z-s.a.z,along=rx*s.dx+rz*s.dz;
      if(extra){
        const t=Math.min(s.d,Math.max(0,along));
        if((rx-t*s.dx)**2+(rz-t*s.dz)**2<=(b.width+extra)**2)best=b;
      }else{
        const cross=rx*s.dz-rz*s.dx;
        if(Math.abs(cross)<=b.width+1e-6&&along>=cross*s.begin-1e-6&&along<=s.d+cross*s.end+1e-6)best=b;
      }
    }
    return best;
  }
  // Split only the lane entries that meet the rounded circuits. Routing uses
  // the same painted centerlines as the builders for both views.
  let roadGraph;
  function projectSegment(p,a,b){
    const dx=b.x-a.x,dz=b.z-a.z,t=limit(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
    const x=a.x+t*dx,z=a.z+t*dz;return {x,z,t,d2:(p.x-x)**2+(p.z-z)**2};
  }
  function buildRoadGraph(){
    const nodes=[],edges=[],known=new Map(),sections=[];
    function node(p){
      const key=p.x.toFixed(4)+","+p.z.toFixed(4);
      if(!known.has(key)){const n={x:p.x,z:p.z,id:nodes.length,links:[]};nodes.push(n);known.set(key,n);}
      return known.get(key);
    }
    function link(a,b,line){
      if(a===b)return;
      const edge={a,b,line,d:gap(a,b)};a.links.push(edge);b.links.push(edge);edges.push(edge);
    }
    function add(line){
      for(let i=1;i<line.length;i++)sections.push({line,a:line[i-1],b:line[i],cuts:[]});
    }
    // Drive along the open front of the timing hut; each marked parking bay
    // has its own entrance from the same apron.
    const apron=[access[3],paddock,{x:59,z:674},pavedPit.at(-1),...pits.map(p=>({x:p.x,z:673.5}))];
    for(const line of [asphalt,clay,access,dirtAccess,pavedPit,clayPit,apron])add(line);
    for(let i=0;i<pits.length;i++)add([apron[i+4],pits[i]]);
    const entries=new Map([[asphalt,[]],[clay,[]]]);
    for(const [p,line] of [[access.at(-1),asphalt],[pavedPit[0],asphalt],[dirtAccess.at(-1),clay],[clayPit[0],clay],[clayPit.at(-1),apron]]){
      let best,section;
      for(const s of sections)if(s.line===line){
        const q=projectSegment(p,s.a,s.b);if(!best||q.d2<best.d2){best=q;section=s;}
      }
      section.cuts.push(best);link(node(p),node(best),null);entries.get(line)?.push(best);
    }
    for(const s of sections){
      let prev=node(s.a);
      for(const p of [...s.cuts.sort((a,b)=>a.t-b.t),s.b]){
        const next=node(p);link(prev,next,s.line);prev=next;
      }
    }
    // County roads border the motor park, including a shared mouth at the quarry.
    const county=[];
    for(const road of BayNorthCounty.roads){
      const line=road[3].map(point);
      for(let i=1;i<line.length;i++){
        const a=line[i-1],b=line[i];
        if(Math.max(a.z,b.z)>570&&Math.min(a.z,b.z)<800&&Math.max(a.x,b.x)>-122&&Math.min(a.x,b.x)<145)
          county.push({a,b,width:road[2]});
      }
    }
    return {nodes,edges,entries,county,cache:[]};
  }
  function roadPosition(p){
    const graph=roadGraph||(roadGraph=buildRoadGraph());
    let best=null;
    for(const edge of graph.edges){
      const {a,b}=edge;
      if(best&&((p.x<Math.min(a.x,b.x)-best.distance||p.x>Math.max(a.x,b.x)+best.distance)||
        (p.z<Math.min(a.z,b.z)-best.distance||p.z>Math.max(a.z,b.z)+best.distance)))continue;
      const q=projectSegment(p,a,b);
      if(!best||q.d2<best.d2)best={...q,edge,distance:Math.sqrt(q.d2)};
    }
    return best;
  }
  function onParkRoad(p){
    if(!p||!near(p))return false;
    const park=roadPosition(p),local=surface(p.x,p.z),parkGap=local?0:Math.max(0,park.distance-3.2);
    for(const c of roadGraph.county)if(Math.sqrt(projectSegment(p,c.a,c.b).d2)-c.width<=parkGap)return false;
    return true;
  }
  function pathsTo(end,blocked){
    const graph=roadGraph;
    const prior=graph.cache.find(p=>p.x===end.x&&p.z===end.z&&p.edge===end.edge&&p.blocked===blocked);
    if(prior)return prior;
    const steps=new Float64Array(graph.nodes.length).fill(Infinity),next=new Int32Array(steps.length).fill(-1),pending=[];
    function relax(n,cost,following){
      if(cost>=steps[n.id])return;
      steps[n.id]=cost;next[n.id]=following;
      if(!pending.includes(n))pending.push(n);
    }
    const {a,b,d}=end.edge;
    relax(a,end.t*d,-1);relax(b,(1-end.t)*d,-1);
    while(pending.length){
      let lowest=0;
      for(let i=1;i<pending.length;i++)if(steps[pending[i].id]<steps[pending[lowest].id])lowest=i;
      const n=pending.splice(lowest,1)[0];
      for(const edge of n.links){
        if(blocked&&edge.line===blocked)continue;
        const other=edge.a===n?edge.b:edge.a;relax(other,steps[n.id]+edge.d,n.id);
      }
    }
    const result={x:end.x,z:end.z,edge:end.edge,blocked,steps,next};
    graph.cache.unshift(result);if(graph.cache.length>4)graph.cache.pop();return result;
  }
  function pushPoint(points,p){
    const tail=points.at(-1);
    if(!tail||gap(tail,p)>.012)points.push({x:p.x,z:p.z});
  }
  function roadPoints(from,to,blocked=null,start=roadPosition(from)){
    const end=roadPosition(to),paths=pathsTo(end,blocked);
    const points=[];pushPoint(points,from);pushPoint(points,start);
    if(start.edge!==end.edge){
      const {a,b,d}=start.edge;
      let n=start.t*d+paths.steps[a.id]<=(1-start.t)*d+paths.steps[b.id]?a:b;
      if(!Number.isFinite(paths.steps[n.id]))return null;
      for(;n;n=roadGraph.nodes[paths.next[n.id]])pushPoint(points,n);
    }
    pushPoint(points,end);pushPoint(points,to);return points;
  }
  function passedStripe(from,run,at,flag){
    if(at>flag+.01)return true;
    if(Math.abs(at-flag)>.02)return false;
    const q=run.target,b=run.event.points[run.gate-1];
    return (from.x-q.x)*(q.x-b.x)+(from.z-q.z)*(q.z-b.z)>=0;
  }
  function racePoints(from,run,projection){
    const tr=run.track,points=[],at=projection.at,flag=tr.pts[tr.gates[run.gate]].at;
    pushPoint(points,from);pushPoint(points,tr.sample(at));
    // A skipped flag must be crossed from its approach side. The forward
    // route wraps around the loop instead of sending drivers into oncoming racers.
    const passed=passedStripe(from,run,at,flag);
    for(let lap=0;lap<=(passed?1:0);lap++)for(const p of tr.pts){
      const distance=p.at+lap*tr.length;
      if(distance>at&&distance<=flag+(passed?tr.length:0))pushPoint(points,p);
    }
    pushPoint(points,run.target);return points;
  }
  function guide(points,from,street,straight,arrival,recovery,leadIn){
    const path=BayCab.track(points),meters=path.length;
    let kind=meters<=6?"arrive":"straight",range=meters,at=points.at(-1),exit=0,text=meters<=6?arrival:straight;
    if(meters>6){
      // Joining the centerline from a perfectly good lane is not a turn.
      const origin=leadIn<=6?leadIn:0,base=path.sample(origin);
      const ahead=path.sample(Math.min(origin+8,meters)),head=Math.atan2(ahead.x-base.x,ahead.z-base.z);
      const backwards=Number.isFinite(from.yaw)&&Math.abs(yawChange(head,from.yaw))>2.32;
      exit=head;
      if(backwards){kind="back";range=0;at=points[0];text="Turn around toward "+street;}
      else for(const p of path.pts){
        if(p.at<origin+.35||p.at>meters-3)continue;
        const a=path.sample(Math.max(origin,p.at-7)),b=path.sample(Math.min(meters,p.at+7));
        const entry=Math.atan2(p.x-a.x,p.z-a.z),after=Math.atan2(b.x-p.x,b.z-p.z),bend=yawChange(after,entry);
        if(Math.abs(bend)<.49)continue;
        const side=bend>0?"right":"left";range=p.at;at=p;exit=after;
        if(range>50)text=straight+" · "+side+" in "+Math.round(range)+" m";
        else{
          kind=side;text=(range>6?"In "+Math.round(range)+" m, turn ":"Turn ")+side+" toward "+street;
        }
        break;
      }
    }
    return {points,meters,turn:text,recovery,maneuver:{kind,range:Math.round(range),point:at,exit,street,text}};
  }
  function parkRoute(from,to,run=null){
    if(!from||!to)return null;
    if(!run?.track){
      const name=to.kind==="motor-paddock"?"the Palma paddock":to.name||"the quarry entrance";
      const arrival=to.kind==="motor-event"?"Stop on the grid · H to enter":to.kind==="motor-paddock"?"Palma paddock · Enter on foot":"Continue to "+name;
      if(gap(from,to)<.012)return guide([{x:to.x,z:to.z}],from,name,"Continue to "+name,arrival,false,0);
      const start=roadPosition(from),points=roadPoints(from,to,null,start);
      if(!points)return null;
      return guide(points,from,name,"Continue to "+name,arrival,false,start.distance);
    }
    const tr=run.track,line=run.event.circuit.line,nearest=tr.closest(from);
    const flag=tr.pts[tr.gates[run.gate]].at,previous=tr.pts[tr.gates[run.gate-1]].at;
    const freshGrid=run.gate===1&&nearest.at>tr.length-18;
    let recovery=!freshGrid&&(passedStripe(from,run,nearest.at,flag)||nearest.at<previous-.15);
    let points,leadIn=nearest.gap;
    const halfWidth=line===asphalt?4.4:3.7;
    const local=nearest.gap>halfWidth+1.1?roadPosition(from):null;
    if(local&&local.edge.line!==line){
      leadIn=local.distance;
      let shortest=Infinity;
      for(const entry of roadGraph.entries.get(line)){
        const road=roadPoints(from,entry,line,local);
        if(!road)continue;
        const course=racePoints(entry,run,tr.closest(entry));
        const route=road.concat(course.slice(1));
        let d=0;for(let i=1;i<route.length;i++)d+=gap(route[i-1],route[i]);
        if(d<shortest){shortest=d;points=route;}
      }
      recovery=true;
    }
    if(!points)points=racePoints(from,run,nearest);
    const street=(recovery?"the approach to gate ":"gate ")+run.gate;
    const straight="Follow the "+(line===asphalt?"paved":"dirt")+" circuit "+(recovery?"back ":"")+"to gate "+run.gate;
    return guide(points,from,street,straight,"Gate "+run.gate+" · Cross between the posts",recovery,leadIn);
  }
  function world(g,h){
    function paving(a,b,c,d,ink){
      const lift=a[1]-h(a[0],a[2]);
      for(const face of [[a,b,c],[a,c,d]])for(const tri of BayNorthCounty.fitShoulder(face,lift,true))g.tri(...tri,ink);
    }
    function mark(x,z,lift=.14){return [x,h(x,z)+lift,z];}
    for(const b of bands){
      const edges=b.line.map((p,i)=>{
        const {x:nx,z:nz}=b.normals[i];
        return [-1,0,1].map(k=>({x:p.x+k*b.width*nx,z:p.z+k*b.width*nz}));
      });
      for(let i=1;i<edges.length;i++){
        const cuts=Math.ceil(b.segments[i-1].d/2.8);
        for(let j=0;j<cuts;j++)for(let lane=0;lane<2;lane++){
          const at=(k,t)=>{const p=lerp(edges[i-1][k],edges[i][k],t/cuts);return mark(p.x,p.z,b.lift);};
          paving(at(lane,j),at(lane,j+1),at(lane+1,j+1),at(lane+1,j),b.ink);
        }
      }
      if(b!==bands[1]&&b!==bands[2])continue;
      if(b===bands[1])for(let i=0;i<b.segments.length;i++){
        if(i%7>=6)continue;
        const s=b.segments[i];
        const next=b.segments[(i+1)%b.segments.length],side=Math.sign(s.dz*next.dx-s.dx*next.dz)||1;
        const paint=(k,d)=>mark(b.line[k].x+side*d*b.normals[k].x,b.line[k].z+side*d*b.normals[k].z,b.lift+.028);
        paving(paint(i,3.82),paint(i+1,3.82),paint(i+1,b.width),paint(i,b.width),i%2?"#e8d8bd":"#a44f41");
      }
      for(const [i,s] of b.segments.entries())if(i%7===3){
        const x=s.a.x+s.dz*(b.width+1.15),z=s.a.z-s.dx*(b.width+1.15);
        if(!surface(x,z,.35))g.box(x,h(x,z)+.27,z,.25,.80,.25,b===bands[1]?"#eaca94":"#e38e4d");
      }
    }
    for(let x=53;x<69;x+=2)for(let z=672;z<685;z+=1)paving(mark(x,z,.045),mark(x,z+1,.045),mark(x+2,z+1,.045),mark(x+2,z,.045),"#ad9a7f");
    // The apron overlaps the original pad only along its edge. Following the
    // ground samples under the paint keeps the short bay lines visible on hills.
    for(let x=66;x<98;x+=2)for(let z=668;z<685;z++){
      const left=z>=672?Math.max(x,69):x;
      if(left<x+2)paving(mark(left,z,.045),mark(left,z+1,.045),mark(x+2,z+1,.045),mark(x+2,z,.045),"#ad9a7f");
    }
    for(const [i,bay] of pits.entries()){
      const paint=i<3?drivers[i].color:"#d2c6a5";
      const stripe=(x,z)=>mark(x,z,.13);
      for(const side of [-1,1]){
        const x=bay.x+1.73*side;
        paving(stripe(x,678.4),stripe(x,683.2),stripe(x+.09,683.2),stripe(x+.09,678.4),paint);
      }
      paving(stripe(bay.x-1.72,683.1),stripe(bay.x-1.72,683.22),stripe(bay.x+1.77,683.22),stripe(bay.x+1.77,683.1),paint);
    }
    // The grid crosses the local curve, not a straight line to the next checkpoint.
    for(const b of [bands[1],bands[2]]){
      const s=b.line[3],n=b.normals[3],d=Math.hypot(n.x,n.z),nx=n.x/d,nz=n.z/d;
      for(let i=-4;i<4;i++)for(let j=0;j<2;j++){
        const tile=(k,t)=>{const u=k*(b.width-.12)/4;return mark(s.x+nx*u-nz*t,s.z+nz*u+nx*t,b.lift+.045);};
        paving(tile(i,j*.53),tile(i,j*.53+.53),tile(i+1,j*.53+.53),tile(i+1,j*.53),(i+j)%2?"#eee5ca":"#303637");
      }
    }
    const top=Math.max(h(61,684),h(67,684))+3.16;
    for(const x of [61,67])for(const z of [680,684]){
      const bottom=h(x,z)-.08;
      g.box(x,(bottom+top)/2,z,.14,top-bottom,.14,"#746352");
    }
    g.box(64,top+.05,682,6.8,.25,5.2,"#b76544");g.box(64,top-.34,679.48,6.62,.55,.12,"#384d4c");
    BayCutArt.signText(g,"PALMA",.07,"#f5d8a1",(u,v)=>[64+u,top-.34+v,679.407]);
    const seat=Math.max(h(62.6,683),h(65.4,683))+.57;
    g.box(64,seat,683,3.3,.14,.75,"#957451");
    for(const x of [62.6,65.4]){
      const bottom=h(x,683)-.16;
      g.box(x,(bottom+seat)/2,683,.14,seat-bottom,.57,"#655541");
    }
    const grid=events[0].start,n=bands[1].normals[3],yaw=Math.atan2(-n.z,n.x);
    const sx=Math.cos(yaw),sz=-Math.sin(yaw),roof=Math.max(h(grid.x+5*sx,grid.z+5*sz),h(grid.x-5*sx,grid.z-5*sz))+4.4;
    for(const side of [-1,1]){
      const x=grid.x+side*5*sx,z=grid.z+side*5*sz,y=h(x,z)-.10;
      g.box(x,(y+roof)/2,z,.18,roof-y,.18,"#d9c8a6",yaw);
    }
    g.box(grid.x,roof,grid.z,10.3,.64,.28,"#42524c",yaw);
    for(const face of [-1,1])BayCutArt.signText(g,"PALMA MOTOR CLUB",.058,"#ffe4b7",(u,v)=>
      [grid.x-face*u*sx+face*.18*Math.sin(yaw),roof+v,grid.z-face*u*sz+face*.18*Math.cos(yaw)]);
  }
  function chart(c,frame){
    if(frame&&(Math.abs(frame.x-10)>frame.rx+96||Math.abs(frame.z-682)>frame.rz+80))return;
    c.save();c.lineJoin="round";for(const b of bands){c.beginPath();b.line.forEach((p,i)=>i?c.lineTo(p.x,p.z):c.moveTo(p.x,p.z));c.lineWidth=b.width*2;c.strokeStyle=b.ink;c.stroke();}
    c.fillStyle="#ad9a7f";c.fillRect(69,668,29,17);
    for(const [i,bay] of pits.entries()){
      c.strokeStyle=i<3?drivers[i].color:"#d2c6a5";c.lineWidth=.24;
      c.beginPath();c.moveTo(bay.x-1.73,678.4);c.lineTo(bay.x-1.73,683.2);c.lineTo(bay.x+1.73,683.2);c.lineTo(bay.x+1.73,678.4);c.stroke();
    }
    c.fillStyle="#ba845d";c.fillRect(61,680,6,4);c.restore();
  }

  function pitRoad(v,lane,bay,lead=1.7){
    const points=[{x:v.x,z:v.z},{x:v.x+lead*Math.sin(v.yaw),z:v.z+lead*Math.cos(v.yaw)},...lane,{x:bay.x,z:673.5},bay];
    const curve=[points[0]];
    for(let i=1;i<points.length-1;i++){
      const a=points[i-1],b=points[i],c=points[i+1],l=gap(a,b),n=gap(b,c);
      if(l<.04||n<.04)continue;
      const radius=Math.min(3.8,.46*l,.46*n),start=lerp(b,a,radius/l),end=lerp(b,c,radius/n);
      for(let j=0;j<=6;j++){const t=j/6;curve.push(lerp(lerp(start,b,t),lerp(b,end,t),t));}
    }
    curve.push(bay);return BayCab.track(curve);
  }
  function pitPose(path,at,lane){
    const p=path.sample(at),back=path.sample(Math.max(0,at-.65)),front=path.sample(Math.min(path.length,at+.65));
    p.yaw=Math.atan2(front.x-back.x,front.z-back.z);
    p.x+=lane*Math.cos(p.yaw);p.z-=lane*Math.sin(p.yaw);return p;
  }
  const mile={
    playerGrid:{x:1,z:-43,yaw:0},rivalGrid:{x:5.15,z:-43,yaw:0},
    home:{x:5.15,z:-50,yaw:0,dir:0},finishBay:{x:124,z:149.10,yaw:-Math.PI/2,dir:3}
  };
  const mileEvent=byId("neon"),mileSplits=[0];
  for(let i=1;i<mileEvent.points.length;i++)mileSplits.push(mileSplits[i-1]+gap(mileEvent.points[i-1],mileEvent.points[i]));
  // A street corner's gate spans the turn. A legal right turn can already be
  // on the outgoing lane without ever crossing the incoming street's center.
  for(let i=1;i<mileEvent.points.length-1;i++){
    const a=mileEvent.points[i-1],b=mileEvent.points[i],c=mileEvent.points[i+1];
    const incoming=gap(a,b),outgoing=gap(b,c);
    b.normal={x:(b.x-a.x)/incoming+(c.x-b.x)/outgoing,z:(b.z-a.z)/incoming+(c.z-b.z)/outgoing};
  }
  function mileProgress(p,gate){
    if(gate>=mileSplits.length)return mileSplits.at(-1);
    const a=mileEvent.points[gate-1],b=mileEvent.points[gate],length=mileSplits[gate]-mileSplits[gate-1];
    return mileSplits[gate-1]+limit(((p.x-a.x)*(b.x-a.x)+(p.z-a.z)*(b.z-a.z))/length,0,length);
  }
  let mileRoad;
  function mileLine(){
    if(mileRoad)return mileRoad;
    // Both right turns feed the eastbound lane. Crossing its centerline would
    // leave Paz facing an oncoming cab on the far side of the intersection.
    const corners=[[5.15,-43],[2.6,-28],[2.6,-2.5],[20,-2.5],[54,-2.5],[74.5,.6],
      [74.5,69.6],[91,69.6],[118,69.6],[146.4,72.8],[146.4,111],[143.9,131],[143.9,146.5],
      [136,146.5],[129,149.1],[104,149.1]].map(point);
    const pts=[corners[0]];
    for(let i=1;i<corners.length-1;i++){
      const a=corners[i-1],b=corners[i],c=corners[i+1],l=gap(a,b),n=gap(b,c);
      const radius=Math.min(5.8,l*.32,n*.32),start=lerp(b,a,radius/l),end=lerp(b,c,radius/n);
      for(let j=0;j<=6;j++){const u=j/6;pts.push(lerp(lerp(start,b,u),lerp(b,end,u),u));}
    }
    pts.push(corners.at(-1));mileRoad=BayCab.track(pts);
    mileRoad.flags=mileEvent.points.slice(1).map((flag,i)=>{
      for(let j=1;j<mileRoad.pts.length;j++){
        const prev=mileRoad.pts[j-1],next=mileRoad.pts[j],fraction=crossedGate(prev,next,mileEvent.points[i],flag);
        if(fraction!==null)return prev.at+(next.at-prev.at)*fraction;
      }
    });
    return mileRoad;
  }
  class MileRival{
    constructor(v,clear){
      this.v=v;this.clear=clear;this.path=mileLine();this.cursor=this.path.closest(v).at;
      this.stop=this.path.closest(mile.finishBay).at;this.lane=0;this.targetLane=0;
      this.at=0;this.gate=1;this.clock=0;this.finish=null;this.scan=0;this.blocked=0;
      this.reverse=0;this.parked=false;this.retired=false;this.home=false;this.homeRequested=false;
      this.lastX=v.x;this.lastZ=v.z;
    }
    retire(){
      this.retired=true;this.parked=false;this.homeRequested=false;
      BayDriving.settle(this.v);
    }
    returnHome(clear){
      if(clear)this.clear=clear;
      if(this.retired||this.home||this.returning)return false;
      this.homeRequested=true;
      if(this.parked){
        this.path=BayCab.route({...this.v,dir:3},mile.home,true);
        this.cursor=this.lane=this.targetLane=this.scan=this.reverse=this.blocked=0;
        this.stop=this.path.length;this.returning=true;this.parked=false;
      }
      return true;
    }
    pose(at,lane,center){
      const stripe=this.path.flags?.[this.gate-1];
      if(stripe!==undefined){
        // Keep both normal passing lanes through the flag. Pull the wide
        // outside line inward so it still crosses the marked intersection.
        const width=2.85+Math.max(0,Math.abs(at-stripe)-5.5)*.42;
        lane=limit(lane,-width,width);
      }
      if(center)return {x:center.x+Math.cos(center.yaw)*lane,z:center.z-Math.sin(center.yaw)*lane,yaw:center.yaw};
      return pitPose(this.path,Math.max(0,Math.min(at,this.stop)),lane);
    }
    scanLane(){
      const v=this.v,left=this.stop-this.cursor;
      // Leave enough room for the next car to cross the finish before pulling
      // over. A parked van in the first bay leaves two more curb spaces ahead.
      if(!this.returning&&this.finish!==null&&left<15&&this.stop+7.5<this.path.length&&
        !this.clear(v,this.pose(this.stop,0)))this.stop+=8;
      this.scan=.17;
      const distances=[.25,1,3,6,10,15,21],center=distances.map(d=>this.pose(this.cursor+d,0));
      const heading=yawChange(center[1].yaw,center[4].yaw);
      this.cruise=Math.min(this.finish===null&&!this.homeRequested?18.8:11,Math.sqrt(7.5/Math.max(.01,Math.abs(heading)/9)));
      let best=-Infinity;
      for(const lane of [0,-2.85,2.65,-4.9]){
        let open=0;
        for(let i=0;i<center.length;i++){
          const d=distances[i],off=lane*limit((left-d)/6,0,1),pose=this.pose(this.cursor+d,off,center[i]);
          if(!this.clear(v,pose))break;
          open=d;
        }
        const step=limit(lane-this.lane,-.34,.34);
        const merging=this.clear(v,this.pose(this.cursor+.25,this.lane+step))||this.clear(v,this.pose(this.cursor,this.lane+step));
        const score=open-.30*Math.abs(lane)-.55*Math.abs(lane-this.lane)-(merging?0:24);
        if(score>best){best=score;this.targetLane=lane;this.room=open;}
      }
    }
    recordTravel(from,to,start,duration){
      if(this.returning||this.finish!==null)return;
      const points=mileEvent.points,t=crossedGate(from,to,points[this.gate-1],points[this.gate]);
      if(t!==null&&++this.gate===points.length)this.finish=start+duration*t;
      this.at=mileProgress(to,this.gate);
    }
    step(dt){
      if(this.parked||this.retired||dt<=0)return;
      const v=this.v;
      if(v.wrecked||v.downSeats?.[-1]||v.streetClaim){this.retire();return;}
      const dx=v.x-this.lastX,dz=v.z-this.lastZ;
      // Traffic can push the coupe across a stripe between steering updates.
      // Only sweep contact-sized displacements, so resetting a car earns no split.
      if((dx||dz)&&dx*dx+dz*dz<=9)this.recordTravel({x:this.lastX,z:this.lastZ},v,this.clock,0);
      if(Math.abs(dx)+Math.abs(dz)>.02){
        // Resume from the tire position after a sideswipe or a rear-end hit.
        this.cursor=Math.min(this.stop,this.path.closest(v,this.cursor).at);
        const center=this.pose(this.cursor,0);
        this.lane=(v.x-center.x)*Math.cos(center.yaw)-(v.z-center.z)*Math.sin(center.yaw);
        this.scan=0;
      }
      this.clock+=dt;
      if((this.scan-=dt)<=0)this.scanLane();
      const previous={x:v.x,z:v.z},left=this.stop-this.cursor,oldSpeed=v.speed;
      const target=this.reverse>0?-2.8:Math.min(this.cruise,Math.sqrt(10*left),2.2+Math.sqrt(12*this.room));
      const speed=v.speed+limit(target-v.speed,-12*dt,5.9*dt);
      let advance=limit(speed*dt,-this.cursor,left);
      const preferred=this.targetLane*limit(left/6,0,1);
      let lane=this.lane+limit(preferred-this.lane,-3.1*dt,3.1*dt);
      let next=this.pose(this.cursor+advance,lane);
      // The outside of a bend is longer than the center line it is sampled
      // from. Keep a car going around a stopped van inside its speed budget.
      const travel=gap(v,next),budget=(Math.abs(speed)+3.1)*dt;
      if(travel>budget){
        advance*=budget/travel;next=this.pose(this.cursor+advance,lane);
        const distance=gap(v,next);
        if(distance>budget)Object.assign(next,lerp(v,next,budget/distance));
      }
      let clear=this.clear(v,next);
      if(!clear&&advance>0){
        // A car can clear the nose of a parked van before the rear has room to
        // swing into the turn. Roll past first, then finish turning or merging.
        const straight=this.pose(this.cursor+advance,this.lane);
        straight.yaw=v.yaw;
        if(gap(v,straight)<=budget+.015&&this.clear(v,straight)){
          next=straight;lane=this.lane;clear=true;
        }
      }
      if(!clear){
        next=this.pose(this.cursor,lane);
        if(this.clear(v,next)&&gap(v,next)<=budget+.015){
          v.x=next.x;v.z=next.z;this.lane=lane;
          this.recordTravel(previous,v,this.clock-dt,dt);
        }
        this.lastX=v.x;this.lastZ=v.z;
        v.vx=(v.x-previous.x)/dt;v.vz=(v.z-previous.z)/dt;v.speed=0;v.brakes=1;
        this.blocked+=dt;
        if(this.blocked>1.1&&left>1.2){
          this.reverse=this.clear(v,this.pose(this.cursor-.6,this.lane))?1.05:0;
          this.blocked=this.scan=0;
        }
        return;
      }
      this.blocked=0;this.reverse=Math.max(0,this.reverse-dt);
      const elapsedYaw=yawChange(v.yaw,next.yaw);
      Object.assign(v,next);this.lastX=v.x;this.lastZ=v.z;
      v.vx=(next.x-previous.x)/dt;v.vz=(next.z-previous.z)/dt;v.speed=advance/dt;
      v.steer=limit(elapsedYaw*.23/dt,-.48,.48);v.lean=limit(-v.steer*Math.abs(v.speed)*.014,-.10,.10);
      v.wheelSpin=(v.wheelSpin||0)+advance/.32;v.reversing=advance<0;v.brakes=Number(target<oldSpeed-.2);
      this.cursor+=advance;this.lane=lane;
      this.recordTravel(previous,next,this.clock-dt,dt);
      if(this.stop-this.cursor<.02&&Math.abs(lane)<.13){
        BayDriving.settle(v);this.parked=true;this.home=!!this.returning;
        if(this.homeRequested&&!this.home)this.returnHome();
      }
    }
  }
  function touches(v,pose,traffic,pullingOut=false){
    for(const car of traffic){
      if(car===v||Math.abs(car.x-pose.x)>=7||Math.abs(car.z-pose.z)>=7)continue;
      const hit=BayDriving.contact(pose,car);
      if(!hit)continue;
      if(pullingOut&&hit.depth<=BayDriving.contact(v,car)?.depth&&gap(pose,car)>gap(v,car))continue;
      return true;
    }
    return false;
  }
  class Run{
    constructor(event,v){
      this.event=event;this.v=v;this.time=-3;this.lap=1;this.gate=1;this.slide=0;this.prev={x:v.x,z:v.z};
      this.track=event.circuit?raceLine(event):null;this.runners=[];this.progress=0;this.finish=null;
    }
    get target(){return this.event.points[this.gate];}
    get place(){
      if(this.mileRival){
        const r=this.mileRival;
        if(r.finish!==null)return this.finish===null||r.finish<this.finish?2:1;
        return this.finish===null&&!r.retired&&r.at>this.progress?2:1;
      }
      return 1+this.runners.filter(r=>r.finish!==null?this.finish===null||r.finish<this.finish:this.finish===null&&r.at>this.progress).length;
    }
    startMile(v,clear){
      if(this.event!==mileEvent||this.mileRival)return this.mileRival;
      return this.mileRival=new MileRival(v,clear);
    }
    playerSlot(slot=0){
      if(this.event===mileEvent){
        const row=Math.ceil(slot/2),x=slot>0&&slot%2===0?mile.rivalGrid.x:mile.playerGrid.x;
        return {x,z:mile.playerGrid.z-row*7,yaw:0,kind:this.v.kind,gridAt:-row*7};
      }
      // The three regulars keep their own staggered boxes. Room drivers join
      // behind the front row, leaving enough clearance for a full-length car.
      const lane=slot<2||slot%2===1?1.52:-1.52;
      const at=slot===0?0:slot===1?-7:-7*(1+Math.floor(slot/2));
      return {...onLine(this.track,at,lane),kind:this.v.kind,gridAt:at};
    }
    grid(){
      return drivers.map(d=>({...onLine(this.track,d.grid,d.lane),kind:d.kind,driver:d}));
    }
    form(grid,makeCar,traffic){
      for(const p of grid){
        const d=p.driver,v=makeCar(p);
        this.runners.push({v,d,at:d.grid,lane:d.lane,targetLane:d.lane,scan:0,cruise:0,blocked:0,reverse:0,finish:null});
      }
      this.obstacles=traffic.concat(this.v,this.runners.map(r=>r.v));
    }
    returnToPits(){
      if(!this.track||this.pitEntry)return;
      this.pitRoad=this.event.circuit.line===clay?clayPit:pavedPit;
      this.pitEntry=this.pitRoad[0];
      // Leave the racing line a few metres before the junction, including on
      // reversed grids. Each driver keeps their own distance and current lane.
      this.turnoff=this.track.closest(this.pitEntry).at-4;
      for(const r of this.runners){
        if(this.finish===null||r.finish!==null)this.setPitExit(r);
        r.scan=0;
      }
      this.trafficScan=0;
    }
    setPitExit(r){
      const length=this.track.length;
      r.exitAt=r.at+((this.turnoff-r.at)%length+length)%length;
    }
    openBay(r){
      const home=pitBay(r.d.number);
      for(const bay of [home,...pits.slice(3)]){
        if(this.runners.some(o=>o!==r&&!o.released&&o.bay===bay))continue;
        if(!touches(r.v,{...bay,kind:r.v.kind},this.obstacles))return bay;
      }
      return null;
    }
    changeBay(r,bay){
      const original=pitRoad(r.pitStart,this.pitRoad,bay),here=pitPose(r.pitPath,r.pitAt,0);
      const next=original.closest(here);
      if(next.gap<.12&&Math.abs(yawChange(here.yaw,pitPose(original,next.at,0).yaw))<.14){
        // Both routes use the same service lane up to the row of garages.
        r.pitPath=original;r.pitAt=next.at;
      }else if(r.v.z>675.95){
        // Back out of the old stall first. A car at the end of our bonnet
        // leaves no space for the forward arc into a different bay.
        r.backTo=Math.max(0,r.pitAt-(r.v.z-675.95));
      }else{
        r.mergeOffset+=r.pitAt;r.pitPath=pitRoad(r.v,[],bay,1.15);r.pitAt=r.pitLane=0;
      }
      r.bay=bay;r.stand=besideBay(bay);r.scan=0;
    }
    pitSpeed(r){
      // Merge into single file before entering the narrow service road. Hold a
      // gap through the junction even when two racers arrive in different lanes.
      const distance=r.pitPath?-r.pitAt-r.mergeOffset:r.exitAt-r.at;
      let speed=12;
      for(const ahead of this.runners){
        if(ahead===r||ahead.exitAt===undefined||ahead.released||ahead.parked||ahead.v.wrecked||ahead.v.downSeats?.[-1])continue;
        const gap=distance-(ahead.pitPath?-ahead.pitAt-ahead.mergeOffset:ahead.exitAt-ahead.at);
        if(gap<0||gap===0&&r.d.number<ahead.d.number)continue;
        speed=Math.min(speed,Math.sqrt(8*Math.max(0,gap-7.0)));
      }
      return speed;
    }
    stepPits(dt,traffic,onPark){
      if(!this.pitEntry||this.pitsDone)return true;
      this.time+=dt;
      this.trafficScan-=dt;
      if(this.trafficScan<=0){
        this.obstacles=traffic.filter(near);
        for(const v of [this.v,...this.runners.map(r=>r.v)])if(!this.obstacles.includes(v))this.obstacles.push(v);
        for(const r of this.runners){
          if(!r.pitPath||r.parked||r.released||r.v.wrecked||r.v.downSeats?.[-1])continue;
          if(!touches(r.v,{...r.bay,kind:r.v.kind},this.obstacles))continue;
          const bay=this.openBay(r);if(bay)this.changeBay(r,bay);
        }
        this.trafficScan=.35;
      }
      this.stepField(dt);
      for(const r of this.runners){
        const v=r.v;
        if(r.parked||r.released)continue;
        if(v.wrecked||v.downSeats?.[-1]){r.released=true;continue;}
        if(!r.pitPath){
          if(r.exitAt===undefined||r.at<r.exitAt)continue;
          r.bay=this.openBay(r);
          if(!r.bay){r.exitAt+=this.track.length;continue;}
          r.pitStart={x:v.x,z:v.z,yaw:v.yaw};r.pitPath=pitRoad(r.pitStart,this.pitRoad,r.bay);
          r.pitAt=r.pitLane=r.mergeOffset=r.scan=0;
          r.stand=besideBay(r.bay);continue;
        }
        if(r.backTo!==undefined){
          const speed=Math.max(-2.15,Math.min(0,v.speed)-3.4*dt),at=Math.max(r.backTo,r.pitAt+speed*dt);
          const p=pitPose(r.pitPath,at,r.pitLane);p.kind=v.kind;
          if(touches(v,p,this.obstacles,true)){v.speed=v.vx=v.vz=0;v.brakes=1;continue;}
          v.vx=(p.x-v.x)/dt;v.vz=(p.z-v.z)/dt;v.wheelSpin+=speed*dt/.32;
          v.steer=limit(yawChange(v.yaw,p.yaw)*.25/dt,-.48,.48);
          v.x=p.x;v.z=p.z;v.yaw=p.yaw;v.speed=speed;r.pitAt=at;
          if(at===r.backTo){
            delete r.backTo;r.mergeOffset+=at;r.pitPath=pitRoad(v,[],r.bay,1.15);r.pitAt=r.pitLane=r.scan=0;
            BayDriving.settle(v);
          }
          continue;
        }
        const path=r.pitPath,left=path.length-r.pitAt;
        r.scan-=dt;
        if(r.scan<=0){
          r.scan=.15;r.targetLane=0;r.room=12;let best=-Infinity;
          const nearby=this.obstacles.filter(o=>o!==v&&gap(o,v)<20);
          if(nearby.length)for(const lane of [0,-1.45,1.45]){
            let room=12;
            for(const d of [1.2,2.5,4.5,7,10]){
              const at=Math.min(r.pitAt+d,path.length),p=pitPose(path,at,lane*limit((path.length-at)/4,0,1));
              p.kind=v.kind;
              if(touches(v,p,nearby)){room=Math.max(0,d-1.2);break;}
            }
            const score=room-.65*Math.abs(lane-r.pitLane)-.15*Math.abs(lane);
            if(score>best){best=score;r.targetLane=lane;r.room=room;}
          }
        }
        const goal=Math.min(5.2,Math.sqrt(left*6),.45+1.3*r.room,this.pitSpeed(r)),speed=Math.max(0,v.speed+limit(goal-v.speed,-9*dt,3.6*dt));
        const at=Math.min(path.length,r.pitAt+speed*dt);
        const offset=r.targetLane*limit((path.length-at)/4,0,1);
        const lane=r.pitLane+limit(offset-r.pitLane,-1.85*dt,1.85*dt);
        const p=pitPose(path,at,lane);p.kind=v.kind;
        if(touches(v,p,this.obstacles)){
          v.speed=v.vx=v.vz=0;v.brakes=1;continue;
        }
        v.vx=(p.x-v.x)/dt;v.vz=(p.z-v.z)/dt;v.brakes=Number(goal<v.speed-.2);
        v.steer=limit(yawChange(v.yaw,p.yaw)*.25/dt,-.48,.48);v.wheelSpin+=speed*dt/.32;
        v.x=p.x;v.z=p.z;v.yaw=p.yaw;v.speed=speed;r.pitAt=at;r.pitLane=lane;
        if(at===path.length){BayDriving.settle(v);r.parked=true;onPark?.(r);}
      }
      this.pitsDone=this.runners.every(r=>r.parked||r.released);return this.pitsDone;
    }
    stepField(dt){
      const track=this.track,finishAt=this.event.laps*track.length;
      for(const r of this.runners){
        const v=r.v;
        if(v.wrecked||v.downSeats?.[-1]||r.pitPath||r.released)continue;
        r.scan-=dt;
        if(r.scan<=0){
          r.scan=.18;
          const next=onLine(track,r.at+2,0),ahead=onLine(track,r.at+8,0);
          const turn=Math.abs(yawChange(next.yaw,ahead.yaw))/6;
          const top=this.event.circuit.pace*r.d.pace;
          r.cruise=Math.min(top,Math.sqrt(r.d.grip/Math.max(.001,turn)));
          if(r.finish!==null)r.cruise=Math.min(7,r.cruise);
          if(r.exitAt!==undefined)r.cruise=Math.min(r.cruise,r.exitAt-r.at<9?5.4:8.5);
          // Sample the bend ahead so the outside lane stays open around a stopped car.
          const nearby=this.obstacles.filter(o=>o!==v&&Math.abs(o.x-v.x)<22&&Math.abs(o.z-v.z)<22);
          r.targetLane=r.d.lane;r.room=18;
          if(nearby.length){
            const steps=[1.5,3.5,6,9,13,17],path=steps.map(s=>onLine(track,r.at+s,0));
            let best=-Infinity;
            for(const lane of [r.d.lane,-r.d.lane,2.52,-2.52,3.13,-3.13]){
              let room=18;
              for(let i=0;i<path.length;i++){
                const p=path[i],x=p.x+lane*Math.cos(p.yaw),z=p.z-lane*Math.sin(p.yaw);
                const pose={x,z,yaw:p.yaw,kind:v.kind};
                if(nearby.some(o=>BayDriving.contact(pose,o))){room=steps[i]-1.5;break;}
              }
              const score=room-Math.abs(lane-r.lane)*.65+(lane===r.d.lane?.45:0);
              if(score>best){best=score;r.targetLane=lane;r.room=room;}
            }
          }
        }
        const target=r.reverse>0?-3:Math.min(r.cruise,2+r.room*1.4,r.exitAt!==undefined?this.pitSpeed(r):Infinity);
        const speed=v.speed+limit(target-v.speed,-10*dt,r.d.power*dt);
        r.reverse=Math.max(0,r.reverse-dt);
        let lane=r.reverse>0?r.lane:r.lane+limit(r.targetLane-r.lane,-1.9*dt,1.9*dt);
        const at=r.at+speed*dt;let p=onLine(track,at,lane);p.kind=v.kind;
        if(lane!==r.lane&&touches(v,p,this.obstacles)){
          const straight=onLine(track,at,r.lane);straight.kind=v.kind;
          if(!touches(v,straight,this.obstacles)){p=straight;lane=r.lane;}
        }
        if(touches(v,p,this.obstacles)){
          const side=onLine(track,r.at,lane);side.kind=v.kind;
          if(!this.obstacles.some(o=>o!==v&&BayDriving.contact(side,o))){
            v.x=side.x;v.z=side.z;r.lane=lane;
          }
          r.blocked+=dt;
          if(r.blocked>1){r.reverse=1.3;r.blocked=0;}
          v.speed=0;v.vx=v.vz=0;v.brakes=1;continue;
        }
        r.blocked=0;
        if((!this.pitEntry||this.finish!==null)&&r.finish===null&&Math.abs(at-finishAt)<6){
          const points=this.event.points,t=crossedGate(v,p,points.at(-2),points.at(-1));
          if(t!==null){
            r.finish=this.time-dt+dt*t;
            if(this.pitEntry)this.setPitExit(r);
          }
        }
        v.vx=(p.x-v.x)/dt;v.vz=(p.z-v.z)/dt;v.brakes=Number(target<v.speed-.2);
        v.steer=limit(yawChange(v.yaw,p.yaw)*.25/dt,-.48,.48);v.wheelSpin+=speed*dt/.32;
        v.x=p.x;v.z=p.z;v.yaw=p.yaw;v.speed=speed;r.lane=lane;r.at=at;
      }
    }
    step(dt){
      this.time+=dt;const v=this.v,p=this.prev,q=this.target;
      this.prev={x:v.x,z:v.z};if(this.time<=0)return false;
      if(this.event===mileEvent){
        this.mileRival?.step(Math.min(dt,this.time));
        this.progress=mileProgress(v,this.gate);
      }
      if(this.track){
        this.stepField(Math.min(dt,this.time));
        // Project only on the current sector. The opposite straight or a skipped
        // checkpoint cannot advance the car through another part of the lap.
        const {pts,gates,length}=this.track;
        let nearest=Infinity,along=pts[gates[this.gate-1]].at;
        for(let i=gates[this.gate-1]+1;i<=gates[this.gate];i++){
          const a=pts[i-1],b=pts[i],dx=b.x-a.x,dz=b.z-a.z;
          const u=limit(((v.x-a.x)*dx+(v.z-a.z)*dz)/(dx*dx+dz*dz),0,1);
          const d=(v.x-a.x-u*dx)**2+(v.z-a.z-u*dz)**2;
          if(d<nearest){nearest=d;along=a.at+u*(b.at-a.at);}
        }
        this.progress=(this.lap-1)*length+along;
      }
      if(this.event.type==="Drift run"&&Math.abs(v.speed)>5)this.slide+=dt*Math.min(1,Math.abs(v.slip||0))*Math.abs(v.speed);
      const t=crossedGate(p,v,this.event.points[this.gate-1],q);
      if(t===null)return false;
      if(++this.gate===this.event.points.length){
        if(this.lap===this.event.laps){
          this.finish=this.time-dt+dt*t;
          if(this.track)this.progress=this.lap*this.track.length;
          else if(this.event===mileEvent)this.progress=mileSplits.at(-1);
          return true;
        }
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
  window.BayMotorPark={events,invitations,drivers,pitBay,pitStand,fleetNumber,identifyCar,byId,paddock,access,dirtAccess,near,onParkRoad,parkRoute,surface,world,chart,Run,mile,records,standing,placings};
})();
