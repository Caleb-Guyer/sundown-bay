/* The county approach, paved causeway and old shell levee form one connected road network. */
(() => {
  "use strict";
  const point=(x,z)=>({x,z}),distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const gate=point(144,144),camp={x:195,z:322,rx:31,rz:23};
  const keys=[{name:"Oyster Key",x:99,z:365,rx:17,rz:10},{name:"Lantern Key",x:154,z:414,rx:20,rz:12}];
  const pads=[{x:106,z:267,rx:8,rz:7},{x:198,z:285,rx:9,rz:7},...keys];
  const station={id:"marsh-line",name:"Kit Bell · Pelican Cut field station",x:194,z:334};
  const dock={kind:"landing",id:"cut",name:"Pelican Cut Landing",x:249,z:320,footX:210,headW:7,headD:12,walkW:3.4,level:.46};
  const nodes=new Map(),links=new Map();
  function node(x,z){const key=x+","+z;if(!nodes.has(key)){const p=point(x,z);nodes.set(key,p);links.set(p,[]);}return nodes.get(key);}
  function road(id,name,width,coords){
    const points=coords.map(([x,z])=>node(x,z));
    const route={id,name,halfWidth:width,points,segments:[]};
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz);
      route.segments.push({a,b,dx,dz,length,inverseSquare:1/(length*length)});
      links.get(a).push({to:b,length});links.get(b).push({to:a,length});
    }return route;
  }
  const routes=[
    road("approach","Ocean Drive",6.1,[[144,144],[144,166],[144,205],[149,228]]),
    road("causeway","Pelican Causeway",5.6,[[149,228],[160,244],[173,258],[184,272],[194,291],[198,307],[190,325]]),
    road("shell","Shell Levee",3.6,[[149,228],[131,234],[110,249],[99,267],[108,286],[129,299],[146,306],[168,314],[190,325]]),
    road("west-span","Oyster Key Highway",5.5,[[108,286],[98,306],[88,331],[85,348],[99,365],[109,381],[129,401],[154,414]]),
    road("east-span","Lantern Key Highway",5.5,[[154,414],[169,402],[180,379],[181,360],[170,343],[165,329],[168,314]])
  ];
  for(const args of BayNorthCounty.roads){const r=road(...args);r.northern=true;routes.push(r);}
  const shellInterior=new Set(routes.find(r=>r.id==="shell").points.slice(1,-1));
  const forks=new Set([...links].filter(([,edges])=>edges.length>2).map(([p])=>p.x+","+p.z));
  const junction=p=>forks.has(p.x+","+p.z);
  const coastPoints=[[180,213],[207,214],[232,206],[257,207],[279,216],[297,215],[307,221],[320,226.8],[337,220],[347,211],[359,200]];
  function coast(z){
    for(let i=1;i<coastPoints.length;i++){const [az,ax]=coastPoints[i-1],[bz,bx]=coastPoints[i];
      if(z<=bz)return ax+(bx-ax)*Math.max(0,(z-az)/(bz-az));}
    return 200;
  }
  // Tyres, shore depth and traffic repeatedly query the same stretches of road.
  // Keep segment order so shared endpoints still belong to the same road.
  const maxWidth=Math.max(...routes.map(r=>r.halfWidth));
  const tiles=new Map(),allSegments=[],tileSize=32,reach=Math.max(16,maxWidth);
  const tileKey=(i,j)=>i*65536+j;
  for(const route of routes)for(const segment of route.segments){
    const entry={route,segment},a=segment.a,b=segment.b;
    allSegments.push(entry);
    const left=Math.floor((Math.min(a.x,b.x)-reach)/tileSize),right=Math.floor((Math.max(a.x,b.x)+reach)/tileSize);
    const south=Math.floor((Math.min(a.z,b.z)-reach)/tileSize),north=Math.floor((Math.max(a.z,b.z)+reach)/tileSize);
    for(let i=left;i<=right;i++)for(let j=south;j<=north;j++){
      const key=tileKey(i,j);
      let tile=tiles.get(key);if(!tile){tile=[];tiles.set(key,tile);}
      tile.push(entry);
    }
  }
  function closest(x,z,segments,limit,byEdge=false){
    if(!segments)return null;
    let best=null,smallest=Infinity,bestT,bestX,bestZ,bestSq;
    for(const entry of segments){
      const {route,segment}=entry;
      if(route.northern&&z<390||!route.northern&&z>455)continue;
      const t=Math.max(0,Math.min(1,((x-segment.a.x)*segment.dx+(z-segment.a.z)*segment.dz)*segment.inverseSquare));
      const px=segment.a.x+segment.dx*t,pz=segment.a.z+segment.dz*t,sq=(x-px)**2+(z-pz)**2;
      // Where the levee meets a wider highway, the nearest centerline can
      // belong to the narrow road while both feet are still on pavement.
      const score=byEdge?Math.sqrt(sq)-route.halfWidth:sq;
      if(score<smallest){smallest=score;bestSq=sq;best=entry;bestT=t;bestX=px;bestZ=pz;}
    }
    return best&&bestSq<=limit*limit?{x:bestX,z:bestZ,route:best.route,segment:best.segment,t:bestT,d:Math.sqrt(bestSq)}:null;
  }
  function nearRoad(x,z,byEdge=false){
    return closest(x,z,tiles.get(tileKey(Math.floor(x/tileSize),Math.floor(z/tileSize))),reach,byEdge);
  }
  // Hundreds of plants are checked when the radar first reaches the marsh.
  // Any road can overlap a plant, including a wider one beyond the nearest
  // centerline. Use the full survey if the clearance exceeds the tile padding.
  function roadsideClear(x,z,margin){
    const candidates=margin>=0&&maxWidth+margin<=reach
      ?tiles.get(tileKey(Math.floor(x/tileSize),Math.floor(z/tileSize))):allSegments;
    if(!candidates)return true;
    for(const {route,segment} of candidates){
      const w=route.halfWidth+margin,{a,b,dx,dz,inverseSquare}=segment;
      if(x<Math.min(a.x,b.x)-w||x>Math.max(a.x,b.x)+w||z<Math.min(a.z,b.z)-w||z>Math.max(a.z,b.z)+w)continue;
      const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)*inverseSquare));
      if((x-a.x-t*dx)**2+(z-a.z-t*dz)**2<w*w)return false;
    }
    return true;
  }
  function nearest(x,z){
    return nearRoad(x,z)||closest(x,z,allSegments,Infinity);
  }
  // Ocean Drive narrows as it meets Canal Road. Both meshes and the tyres
  // follow these sections so the two halves of the junction stay level.
  const mouth={center:gate.x,half:routes[0].halfWidth,start:176,bank:179.75,near:181.25,far:192.75,end:194.55,crest:202,
    width(z){return this.half+(7-this.half)*Math.max(0,(this.bank-z)/(this.bank-this.start));},
    level(z){
      if(z<this.bank)return .041+.080*(z-this.start)/(this.bank-this.start);
      if(z<=this.far)return .121;
      return .121+.067*(z-this.far)/(this.crest-this.far);
    }};
  const approachEdge=gate.x-routes[0].halfWidth-1.55;
  const area=p=>p.z>=414&&BayNorthCounty.land(p.x,p.z,-8)||p.z>177&&p.z<438&&p.x>67&&p.x<445&&(p.z>205||p.x>=approachEdge);
  const ellipse=(p,x,z,r)=>((x-p.x)/(p.rx-r))**2+((z-p.z)/(p.rz-r))**2<=1;
  const smooth=v=>{const t=Math.max(0,Math.min(1,v));return t*t*(3-2*t);};
  function height(x,z){
    if(z>=414&&BayNorthCounty.land(x,z,-2))return BayNorthCounty.floor(x,z);
    if(z<182)return .041;
    if(x>164&&x<187&&z>238&&z<259){
      const platform=window.BayDrawbridgeArt?.platformY(x,z);if(platform!=null)return platform;
    }
    let deck=.041+.119*smooth((z-182)/20)+.08*smooth((z-293)/18);
    if(z>236&&z<295&&x>143)deck+=1.98*smooth((z-238)/15)*(1-smooth((z-276)/18));
    if(z>313&&Math.abs(z-320)<3&&x>207)deck+=(.46-deck)*smooth((x-207)/4);
    return deck;
  }
  // The last strip of a levee slopes into the channel. Use the same widths
  // for the rendered bank, the walkable surface and the start of a swim.
  const waterY=z=>.025+.101*Math.min(1,Math.max(0,(240-z)/12));
  const verge=id=>id==="shell"?1.25:1.55;
  const apron=(id,y,z)=>id==="shell"?.9:Math.min(3.25,Math.max(.55,(y-waterY(z))*1.30+.48));
  function bankDistance(n,x,z){
    // At a mitered bend the strips meet at a corner, not a round end cap.
    if(n.t>0&&n.t<1)return n.d;
    const s=n.segment,list=n.route.segments,other=list[list.indexOf(s)+(n.t===0?-1:1)];
    if(!other)return n.d;
    const dx=x-n.x,dz=z-n.z;
    return Math.max(Math.abs(dx*s.dz-dz*s.dx)/s.length,Math.abs(dx*other.dz-dz*other.dx)/other.length);
  }
  function sloping(n,z){
    return z>mouth.crest&&!n.route.northern&&!(n.route.id==="causeway"&&z>=247&&z<=282);
  }
  function walkHeight(x,z){
    const y=height(x,z);
    if(z<=mouth.crest||z>=414||ellipse(camp,x,z,0)||pads.some(p=>ellipse(p,x,z,0)))return y;
    const n=nearRoad(x,z,true);
    if(!n||!sloping(n,z)||n.d<=n.route.halfWidth)return y;
    const id=n.route.id,across=bankDistance(n,x,z)-n.route.halfWidth-verge(id);
    if(across<=0)return y;
    const top=y+.014,edge=waterY(z)+.009;
    return Math.min(y,top+(edge-top)*Math.min(1,across/apron(id,top,z)));
  }
  function land(x,z,r=0){
    if(z>=414&&BayNorthCounty.land(x,z,r))return true;
    if(z<176||z>427||x<76||x>227)return false;
    if(x>164&&x<187&&z>238&&z<259&&window.BayDrawbridgeArt?.platformY(x,z)!=null)return true;
    if(ellipse(camp,x,z,r)||pads.some(p=>ellipse(p,x,z,r)))return true;
    const n=maxWidth+2.1-r<=reach?nearRoad(x,z,true):nearest(x,z);
    if(!n)return false;
    if(sloping(n,z)){
      const id=n.route.id,flat=n.route.halfWidth+verge(id)-r;
      if(n.d<flat)return true;
      return bankDistance(n,x,z)<flat+apron(id,height(n.x,n.z)+.014,n.z);
    }
    const raised=n.route.id==="causeway"&&z>250&&z<278;
    return n.d<n.route.halfWidth+(raised?.13:2.1)-r;
  }
  // Match the tidal basin painted below the levees and around the two keys.
  function tidalBasin(x,z){
    if(z<205||z>474)return false;
    const west=z<214?137+(100-137)*(z-199)/15:z<232?100+(-114-100)*(z-214)/18:-114;
    return x>=west&&x<=coast(z);
  }
  function grade(x,z){return z>181&&z<312||z>=414?(height(x,z+.6)-height(x,z-.6))/1.2:0;}
  function surface(x,z){
    const n=nearRoad(x,z);
    if(n&&n.d<=n.route.halfWidth)return n.route.id==="shell"?.73:1;
    return ellipse(camp,x,z,0)?.84:.62;
  }
  let closedSpan=()=>false;
  function route(from,to){
    const a=nearest(from.x,from.z),b=nearest(to.x,to.z);
    if(a.segment===b.segment)return [a,b];
    const costs=new Map(),back=new Map(),done=new Set();
    for(const p of [a.segment.a,a.segment.b])costs.set(p,distance(a,p));
    while(true){
      let current=null,cost=Infinity;
      for(const [p,value] of costs)if(!done.has(p)&&value<cost){current=p;cost=value;}
      if(!current)break;done.add(current);
      for(const edge of links.get(current)){
        if((current===routes[1].points[2]&&edge.to===routes[1].points[3]||current===routes[1].points[3]&&edge.to===routes[1].points[2])&&closedSpan())continue;
        const next=cost+edge.length;
        if(next<(costs.get(edge.to)??Infinity)){costs.set(edge.to,next);back.set(edge.to,current);}}
    }
    const left=b.segment.a,right=b.segment.b;
    let p=costs.get(left)+distance(left,b)<costs.get(right)+distance(right,b)?left:right;
    const chain=[];while(p){chain.unshift(p);p=back.get(p);}
    const result=[a];for(const v of [...chain,b])if(distance(result.at(-1),v)>.02)result.push(v);
    return result;
  }
  function circuit(reverse=false,viaKeys=false){
    const spine=viaKeys?routes[3].points.slice(0,-1).concat(routes[4].points.slice(0,-1),routes[2].points.slice(5,-1).reverse()):
      routes[1].points.slice(0,-1).concat([...routes[2].points].reverse().slice(0,-1));
    if(reverse)spine.reverse();
    return spine.map((p,i)=>{
      const before=spine[(i+spine.length-1)%spine.length],after=spine[(i+1)%spine.length];
      const dx=after.x-before.x,dz=after.z-before.z,length=Math.hypot(dx,dz)||1;
      return point(p.x+1.20*dz/length,p.z-1.20*dx/length);
    });
  }
  window.BayCut={gate,mouth,camp,pads,keys,station,dock,routes,coast,tidalBasin,nearest,roadsideClear,area,height,walkHeight,waterY,verge,apron,grade,land,surface,route,circuit,junction,usesShellLevee:points=>points.some(p=>shellInterior.has(p)),setSpanSignal(fn){closedSpan=fn;}};
})();
