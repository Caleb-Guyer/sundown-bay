/* Survey stations along Lantern Ridge. Road signs, ground, chart and vehicle tyres use the same heights. */
(() => {
  "use strict";
  const rows=[
    [414,146,162,0],[442,131,174,0],[480,45,210,4],[526,-65,248,13],
    [580,-185,261,26],[652,-238,286,42],[720,-282,291,61],
    [801,-300,267,73],[888,-253,219,49],[958,-131,155,22],[995,-126,155,13],
    [1040,-173,184,6],[1090,-222,215,3],[1158,-220,211,3],
    [1204,-162,183,3],[1249,-81,153,3],[1260,-47,107,0]
  ];
  const north=rows.at(-1)[0];
  const roads=[
    ["ridge","Lantern Ridge Road",5.4,[[154,414],[154,440],[139,477],[103,514],[67,550],[21,576],[-36,600],[-76,629],[-117,662],[-161,687],[-193,699],[-203,718],[-184,733],[-138,747],[-90,767],[-53,792],[-29,829],[8,852],[52,872]]],
    ["quarry","Quarry Switchbacks",4.6,[[67,550],[105,568],[149,593],[170,614],[157,632],[119,638],[100,654],[114,670],[159,682],[180,703],[163,723],[112,739],[78,761],[62,792],[45,818],[8,852]]],
    ["mesa","County Line Highway",5.6,[[-117,662],[-142,627],[-127,598],[-91,570],[-45,548],[1,536],[39,532],[67,550]]],
    ["summit","Fire Lookout Road",4.2,[[52,872],[88,890],[97,919],[79,937],[48,945],[13,935],[-4,915],[7,893],[52,872]]],
    ["sunfish","Sunfish Coast Road",5.2,BaySunfish.road]
  ];
  const prison={id:"county-prison",kind:"institution",x:-177,z:736,name:"Palm County Prison · visitor gate",place:"county"};
  const lookout={id:"ridge-lookout",kind:"lookout",x:48.66,z:956.5,name:"Lantern Ridge · fire lookout"};
  const quarry={id:"quarry-sheds",kind:"drift-yard",x:149,z:638,name:"Old Quarry · drift paddock"};
  const fruit={id:"ridge-fruit",x:125,z:512,kind:"ridge-stop",name:"Lantern Ridge · citrus stand"};
  const station={id:"lookout-station",x:43,z:954,kind:"ridge-stop",name:"Fire lookout · weather desk"};
  const delivery={...station,kind:"lookout-crate"};
  const packing={id:"palma-packing",kind:"packing-house",name:"Palma Citrus · packing house",x:-111,z:600};
  // Each drive has two road entrances. At Palma the van stops on the loading-door side of the yard.
  const pullOffs=[
    [[128,488],[131,496],[128,502],[124,506],[118,509],[111,511],[104,513]],
    [[23,938],[28,943],[34,948.6],[40,950.3],[46,950],[56,946.6],[63,941.1]],
    [[-134,611.5],[-128,605],[-118,596],[-111,596],[-104,596],[-103,589],[-108,583.2]]
  ].map(line=>line.map(([x,z])=>({x,z})));
  const pullWidth=2.4;
  const packingDrive=pullOffs[2],visitorBay={x:-111,z:594.1};
  const loadingBay={x:-106.5,z:598.65,loadCitrus:true};
  function packingWidth(along){return pullWidth+2.05*Math.max(0,Math.min(1,along-1,5-along));}
  function packingApron(x,z){
    if(x< -138||x> -98||z<579||z>616)return false;
    const p=nearestOnDrive(packingDrive,x,z);return p.distance<=packingWidth(p.along);
  }
  function forkSign(road,index,lines,reverse=false){
    const b=road[3][index],a=road[3][index+(reverse?1:-1)],yaw=Math.atan2(b[0]-a[0],b[1]-a[1]);
    const sin=Math.sin(yaw),cos=Math.cos(yaw),shoulder=road[2]+4.35;
    return {x:b[0]-sin*21+cos*shoulder,z:b[1]-cos*21-sin*shoulder,yaw,lines,height:lines.length*.95+.18};
  }
  const signs=[
    forkSign(roads[0],4,[["LOOKOUT",0],["COUNTY LINE",-1],["OLD QUARRY",1]]),
    forkSign(roads[0],8,[["PRISON",0],["COUNTY LINE",-1]]),
    forkSign(roads[1],15,[["LOOKOUT",1],["PRISON",-1]]),
    forkSign(roads[0],4,[["SUNDOWN BAY",0],["OLD QUARRY",-1],["COUNTY LINE",1]],true),
    forkSign(roads[2],7,[["OLD QUARRY",0],["SUNDOWN BAY",1],["PRISON",-1]])
  ];
  const boardTop=3.95,boardWidth=6.8;
  function postAt(s,side){
    return {x:s.x+side*2.22*Math.cos(s.yaw)+.18*Math.sin(s.yaw),z:s.z-side*2.22*Math.sin(s.yaw)+.18*Math.cos(s.yaw)};
  }
  function nearestOnDrive(line,x,z){
    let best=Infinity,along=0;
    for(let i=0;i<line.length-1;i++){
      const a=line[i],b=line[i+1],dx=b.x-a.x,dz=b.z-a.z;
      const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)));
      const d=(x-a.x-t*dx)**2+(z-a.z-t*dz)**2;
      if(d<best){best=d;along=i+t;}
    }
    return {distance:Math.sqrt(best),along};
  }
  function drivewayNear(line,x,z,margin){
    return Math.abs(x-line[3].x)<26+margin&&Math.abs(z-line[3].z)<22+margin&&nearestOnDrive(line,x,z).distance<margin;
  }
  let approach=null;
  function entranceFrom(driver,line){
    const from=BayCut.area(driver)?driver:BayCut.gate,yaw=from.yaw||0;
    if(approach?.line===line&&Math.hypot(approach.x-from.x,approach.z-from.z)<8&&Math.cos(approach.yaw-yaw)>.8)return approach.east;
    function cost(entry){
      const road=BayCut.route(from,entry);let total=0;
      for(let i=1;i<road.length;i++)total+=Math.hypot(road[i].x-road[i-1].x,road[i].z-road[i-1].z);
      const ahead=road.find(p=>Math.hypot(p.x-road[0].x,p.z-road[0].z)>3);
      if(ahead&&from===driver&&driver.speed>2&&Math.cos(yaw-Math.atan2(ahead.x-road[0].x,ahead.z-road[0].z))<-.65)total+=16;
      return total;
    }
    const east=cost(line.at(-1))<cost(line[0]);approach={line,x:from.x,z:from.z,yaw,east};return east;
  }
  function turnoutDirections(driver,target,driving,street){
    const oranges=target.kind==="lookout-crate",stand=target.id===fruit.id,tower=target.kind==="lookout",yard=target.id===packing.id;
    const site=yard?packing:stand?fruit:tower?lookout:station;
    const d=Math.hypot(driver.x-site.x,driver.z-site.z);
    if(!driving){
      if(d<25)return {points:[driver,site],turn:yard?"Walk to the scale by the loading door":oranges?"Walk the box over to Lee":stand?"Walk up to Inés’s citrus stand":tower?"Grab the ladder on the west side of the tower":"Walk over to Lee’s weather desk"};
      return street(driver,site,true);
    }
    const line=yard?packingDrive:pullOffs[stand?0:1],bay=yard?visitorBay:line[3],name=yard?"Packing scale":stand?"Citrus stand":"Weather desk";
    if(Math.hypot(driver.x-bay.x,driver.z-bay.z)<2.8)return {points:[driver,bay],turn:oranges?"Park here · Walk the oranges to Lee":tower?"Park here · West ladder on foot":"Park here · "+name+" on foot"};
    const near=nearestOnDrive(line,driver.x,driver.z);
    if(near.distance<pullWidth+1.5){
      const path=near.along<3?line.slice(Math.floor(near.along)+1,4):line.slice(3,Math.ceil(near.along)).reverse();
      return {points:[driver,...path.slice(0,-1),bay],turn:"Pull into the gravel bay · "+name};
    }
    const east=entranceFrom(driver,line);
    const path=east?line.slice(3).reverse():line.slice(0,4);
    const leg=street(driver,path[0],true);if(!leg)return null;
    let maneuver=leg.maneuver,turn=leg.turn;
    if(leg.meters<=32&&maneuver?.kind!=="back"&&(!maneuver||maneuver.kind==="arrive")){
      const entry=path[0],exit=Math.atan2(path[1].x-entry.x,path[1].z-entry.z);
      const previous=leg.points.findLast(p=>Math.hypot(p.x-entry.x,p.z-entry.z)>2);
      const heading=previous?Math.atan2(entry.x-previous.x,entry.z-previous.z):driver.yaw;
      const kind=Math.sin(exit-heading)>=0?"right":"left",range=Math.round(leg.meters);
      turn=(kind==="right"?"Right":"Left")+" into the "+(yard?"packing house":stand?"citrus stand":"weather desk")+" pull-off";
      maneuver={kind,range,point:entry,exit,street:name+" pull-off",text:turn};
    }
    return {points:leg.points.concat(path.slice(1,-1),bay),turn,maneuver};
  }
  function turnoutStop(target){return target?.kind==="ridge-stop"||target?.kind==="lookout-crate"||target?.kind==="lookout"||target?.kind==="packing-house";}
  const locals=[
    {id:"ridge-ines",name:"Inés Palma",x:fruit.x,z:fruit.z,yaw:-1.9,role:"local",style:2,colors:["#a36c51","#bc7451","#4c6462"]},
    {id:"ridge-lee",name:"Lee Bell",x:station.x,z:station.z,yaw:2.0,role:"local",style:3,colors:["#95694c","#658179","#575b50"]},
    {id:"sunfish-maisie",name:"Maisie Cross",x:-116.3,z:1137.6,yaw:2.3,role:"local",style:1,colors:["#ad7255","#db5745","#374a61"]},
    {id:"sunfish-tom",name:"Tom Cross",x:42.2,z:1233,yaw:-2,role:"local",style:3,colors:["#895642","#ebaf4b","#36555e"]}
  ];
  const crateKey="sundownBay.lookout-crate.v1";
  let crate="";
  let weighed=false;
  try{const stored=localStorage.getItem(crateKey);if(stored==="aboard"||stored==="delivered")crate=stored;}catch{}
  try{weighed=localStorage.getItem(crateKey+".ticket")==="18";}catch{}
  function scaleTicket(){
    if(crate!=="aboard")return crate==="delivered"&&weighed?"Filed · Lee Bell · 18 lb of windfalls.":"Bring a box from Inés’s citrus stand to weigh it here.";
    weighed=true;try{localStorage.setItem(crateKey+".ticket","18");}catch{}
    return "18 lb · Windfalls · Fire lookout. A copy of the weight ticket is tucked under the twine.";
  }
  function errand(p,records){
    if(p===locals[2]){
      if(records?.["bottle-alley"]===9)return {line:"Nine cans and I still owe you a bear. Tell my dad at Point Light I need more prizes."};
      return {line:"Four balls, three stacks. Aim down the middle and let go when the needle hits green."};
    }
    if(p===locals[3]){
      if(records?.["point-light"]===5)return {line:"Five skiffs home. That’s every boat I sent out. Maisie’s keeping a seat for me on the wheel."};
      return {line:"Fog rolls in fast here. Give each skipper a second in the light so they can get a bearing."};
    }
    const stand=p===locals[0];
    if(stand&&crate==="aboard")return {line:BayRidgeWatch.latest?"I tied the canvas like Lee said. His oranges go up Fire Lookout Road.":"Fire Lookout Road. There's a gravel pull-off below Lee's desk.",pin:delivery};
    if(stand&&!crate)crate="aboard";
    else if(!stand&&crate==="aboard")crate="delivered";
    else {
      const report=BayRidgeWatch.latest;
      if(report)return {line:stand?"Lee called down. See the canvas? Lashed that corner before the wind took it.":
        "Got your "+BayRidgeWatch.cardinal(report.bearing)+" reading at "+BayHours.time(report.minute)+". Inés has her awning tied."};
      return {line:stand?"Lee brought my empty box back this morning.":(crate==="delivered"?"The rest are for the night shift. ":"")+
        "Take the west ladder. Sight into the wind and radio me the bearing."};
    }
    try{localStorage.setItem(crateKey,crate);}catch{}
    return stand?{line:BayRidgeWatch.latest?"Lee called about my canvas. Take him these windfalls for me?":"Lee's doing a double up at the lookout. Take him this box of windfalls?",pin:delivery}:
      {line:weighed?"Eighteen pounds? I’ll pin the packing slip by the weather log. Night shift gets half.":"My grandmother always got the split ones. Thanks. Take the west ladder if you want to call in the wind.",done:true};
  }
  const jail={id:"city-jail",kind:"institution",x:-79.95,z:-52,name:"County Jail · booking desk",place:"booking"};
  const island={id:"alcatraz",kind:"institution",x:418,z:59,name:"Alcatraz · visitors’ landing",place:"island"};
  const islandBody={x:437,z:70,rx:25,rz:16};
  const islandSides=28,islandStep=2*Math.PI/islandSides,islandInner=.64;
  // The shore and the plateau share the same faceted outline. In unit-ellipse
  // space each segment has a constant slope along its own outward normal.
  function islandRadius(x,z,margin=0){
    const u=(x-islandBody.x)/(islandBody.rx-margin),v=(z-islandBody.z)/(islandBody.rz-margin);
    const angle=(Math.floor(Math.atan2(v,u)/islandStep)+.5)*islandStep;
    return (u*Math.cos(angle)+v*Math.sin(angle))/Math.cos(islandStep*.5);
  }
  function trafficLoop(quarryRun){
    const ridge=roads[0][3],branch=quarryRun?roads[1][3]:roads[2][3];
    const spine=quarryRun?branch.slice(0,-1).concat(ridge.slice(5,-1).reverse()):ridge.slice(4,8).concat(branch.slice(0,-1));
    const lane=spine.map(([x,z],i)=>{
      const a=spine[(i+spine.length-1)%spine.length],b=spine[(i+1)%spine.length];
      const dx=b[0]-a[0],dz=b[1]-a[1],d=Math.hypot(dx,dz)||1;
      return {x:x+1.65*dz/d,z:z-1.65*dx/d};
    });
    if(!quarryRun){
      const turn=spine.indexOf(branch[2]),entry=packingDrive[0],exit=packingDrive.at(-1);
      lane.splice(turn,1,entry,packingDrive[1],{x:-117,z:598.6},loadingBay,{x:-103.1,z:597.4},packingDrive[5],exit);
    }
    return lane;
  }
  const roadPins=[prison,lookout,quarry],places=[...roadPins,jail,island,fruit,station,packing,BayMotorPark.paddock,...BaySunfish.sites];
  const grades=rows.map((p,i)=>{
    if(!i||i===rows.length-1)return 0;
    const a=rows[i-1],b=rows[i+1],incoming=(p[3]-a[3])/(p[0]-a[0]),outgoing=(b[3]-p[3])/(b[0]-p[0]);
    return incoming*outgoing>0?2*incoming*outgoing/(incoming+outgoing):0;
  });
  function section(z){
    if(z<414||z>north)return null;
    let i=1;while(i<rows.length-1&&z>rows[i][0])i++;
    const a=rows[i-1],b=rows[i],t=(z-a[0])/(b[0]-a[0]);
    const span=b[0]-a[0],blend=t*t*(3-2*t);
    const rise=a[3]+(b[3]-a[3])*blend+span*t*(1-t)*((1-t)*grades[i-1]-t*grades[i]);
    return {left:a[1]+(b[1]-a[1])*t,right:a[2]+(b[2]-a[2])*t,rise};
  }
  function land(x,z,r=0){
    const s=section(z);return !!s&&x>=s.left+r&&x<=s.right-r&&z<=north-r;
  }
  function surveyHeight(x,z){
    const s=section(z);if(!s)return .24;
    const u=Math.min(1,Math.max(0,(x-s.left)/(s.right-s.left)));
    const ridge=Math.min(1,u*5,(1-u)*5);
    const plain=Math.min(1,Math.max(0,(z-958)/130));
    return .24+s.rise*ridge*ridge*(3-2*ridge)*(1-(1-plain)*.22*(1-Math.cos((x+55)*.012)));
  }
  function islandLand(x,z,r=0){
    return (x>=402+r&&x<=428-r&&Math.abs(z-56)<3.6-r)||
      (Math.abs(x-islandBody.x)<=islandBody.rx-r&&Math.abs(z-islandBody.z)<=islandBody.rz-r&&islandRadius(x,z,r)<=1+1e-8);
  }
  function islandFloor(x,z){
    const t=Math.min(1,islandRadius(x,z));
    return t<islandInner?4.52-1.47*t/islandInner:.62+2.43*(1-t)/(1-islandInner);
  }
  const bands=["#98966e","#92976d","#849168","#89946a","#909368","#96946e"];
  const groves=[
    [118,488,23,19],[56,521,28,13],[-51,583,35,13],[203,604,32,20],
    [115,604,18,13],[120,625,16,8],[179,646,21,15],[159,659,16,10],[-49,650,33,21],
    [-161,717,22,12],[-109,727,30,9],[56,710,31,17],[142,760,33,18],[-89,807,32,17],
    [26,841,19,12],[75,855,18,11],[-38,907,25,14],[44,922,19,11],
    [-89,984,17,23],[30,1002,28,18],[123,1020,18,26],[-128,1060,23,21],[-22,1060,44,34],
    [57,1092,26,28],[-155,1100,25,12],[-57,1130,18,23],[168,1126,16,29],
    [18,1161,34,23],[-98,1196,26,14],[111,1222,18,14],[-24,1239,22,10]
  ];
  const treesByGrove=[];
  let fruitTrees;
  function orchard(){
    if(fruitTrees)return fruitTrees;
    fruitTrees=[];
    for(const dx of [-4.9,-8,-11.1])for(const dz of [7.1,10.6]){
      const x=fruit.x+dx,z=fruit.z+dz;
      if(roadsideClear(x,z,2.4)&&!pullOffs.some(line=>drivewayNear(line,x,z,pullWidth+1.65)))fruitTrees.push({x,z});
    }
    return fruitTrees;
  }
  function trees(patch,index){
    if(treesByGrove[index])return treesByGrove[index];
    const result=[];
    let seed=12731+index*5119;
    const next=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    for(let i=0;i<18;i++){
      const x=patch[0]+(next()-.5)*patch[2]*2,z=patch[1]+(next()-.5)*patch[3]*2;
      const h=4+next()*5,r=1.1+h*.16;
      if(!roadsideClear(x,z,r+1.2)||!land(x,z,3)||BayMotorPark.surface(x,z,r+1)||Math.hypot(x-quarry.x,z-quarry.z)<15||pullOffs.some(line=>drivewayNear(line,x,z,pullWidth+r+1))||signs.some(s=>Math.hypot(x-s.x,z-s.z)<r+3.5))continue;
      result.push({x,z,y:height(x,z),h});
    }
    return treesByGrove[index]=result;
  }
  function timber(g,patch,index){
    for(const {x,z,y,h} of trees(patch,index)){
      const r=1.1+h*.16;
      g.box(x,y+h*.30,z,.30,h*.63,.31,"#736949");
      g.cyl(x,y+h*.51,z,.55*r,r,h*.55,6,"#536d55");g.cyl(x,y+h*.78,z,.09,r*.73,h*.54,6,index%3?"#718261":"#637b65");
    }
  }
  function yardPad(g){
    const vertex=(x,z)=>[x,height(x,z)+.084,z];
    for(let z=633;z<649;z+=4)for(let x=138;x<169;x+=4){
      const end=Math.min(x+4,169);
      g.quad(vertex(x,z),vertex(x,z+4),vertex(end,z+4),vertex(end,z),"#aaa18a");
    }
  }
  function bayLines(line){
    for(const car of BayMotorBook.fleet)if(car.drift){
      for(const side of [-1,1]){
        line(car.x-2.55,car.z+side*1.17-.065,5.1,.13);
        line(car.x+2.42,car.z+(side<0?-1.17:.62),.13,.55);
      }
    }
  }
  function quarryYard(g){
    yardPad(g);
    const board=BayDriftCard.board,by=floor(board.x,board.z);
    for(const dx of [-.92,.92])groundedBox(g,board.x+dx,board.z+.65,.12,.12,by+1.82,"#8f7254");
    g.box(board.x,by+1.48,board.z+.65,2.22,1.05,.14,"#846443");
    g.box(board.x,by+1.48,board.z+.56,2.03,.86,.06,"#354740");
    g.box(board.x,by+1.53,board.z+.521,1.70,.88,.028,"#d5c89c");
    const painted=(x,z)=>[x,floor(x,z)+.022,z];
    bayLines((x,z,w,d)=>{
      const pieces=Math.ceil(w/1.25);
      for(let i=0;i<pieces;i++){
        const a=x+w*i/pieces,b=x+w*(i+1)/pieces;
        g.quad(painted(a,z),painted(a,z+d),painted(b,z+d),painted(b,z),"#ead4a3");
      }
    });
    // Lena runs the quarry net from the Palm clock. The field set and timing
    // slips share the shelf under the board so a driver can read either one.
    g.box(board.x,by+.91,board.z+.31,2.40,.11,.78,"#ab8560");
    g.box(board.x-.61,by+1.09,board.z+.21,.73,.26,.38,"#52605a");
    g.box(board.x-.68,by+1.12,board.z+.009,.37,.10,.018,"#cdb875");
    g.box(board.x-.40,by+1.08,board.z+.001,.085,.08,.04,"#283733");
    g.pole([board.x-.88,by+1.20,board.z+.33],[board.x-1.08,by+2.34,board.z+.33],.018,"#b5c0ad",5);
    for(let i=0;i<3;i++)g.box(board.x+.48+i*.026,by+.981+i*.008,board.z+.18,.46,.012,.27,"#dccb99");
    for(const [x,z,r] of [[183,627,3.8],[188,633,5],[192,629,3.6],[172,649,2.2]]){
      const y=height(x,z),low=Math.min(...cornerHeights(x,z,r*2,r*2))-.12,top=y+1.975;
      g.cyl(x,(low+top)/2,z,r*.70,r,top-low,7,"#9c927a");g.cyl(x,y+2.23,z,r*.32,r*.72,1.1,7,"#b5ab91");
    }
    for(const x of [148.2,151.7,158.9,163]){const z=643.37,y=height(x,z);
      groundedBox(g,x,z,2.31,.12,y+2.17,"#576b66");
      for(let j=0;j<5;j++)g.box(x,y+.38+j*.34,z-.067,2.22,.044,.07,"#87958a");
    }
    for(const [x,z] of [[139,641.5],[167,635]]){const y=height(x,z);
      g.box(x,y+1.83,z,.14,3.7,.16,"#6b6050");g.box(x,y+3.34,z,1.31,.58,.11,"#d9b964");
      g.box(x,y+3.34,z-.073,.78,.13,.04,"#445557");
    }
  }
  // Sample the same triangles for wheels, scenery and the visible hillside.
  const columns=20,terrainRows=[];
  for(let i=1;i<rows.length;i++)for(let z=rows[i-1][0];z<rows[i][0];z+=8)terrainRows.push(z);
  terrainRows.push(rows.at(-1)[0]);
  const survey=terrainRows.map(z=>{
    const s=section(z);
    return Array.from({length:columns+1},(_,j)=>{
      const x=s.left+(s.right-s.left)*j/columns;return [x,surveyHeight(x,z),z];
    });
  });
  function height(x,z){
    if(z<414||z>north)return .24;
    let lo=0,hi=terrainRows.length-1;
    while(hi-lo>1){const m=(lo+hi)>>1;if(terrainRows[m]<=z)lo=m;else hi=m;}
    const a=survey[lo],b=survey[hi],t=(z-terrainRows[lo])/(terrainRows[hi]-terrainRows[lo]);
    const left=a[0][0]+t*(b[0][0]-a[0][0]),right=a[columns][0]+t*(b[columns][0]-a[columns][0]);
    x=Math.max(left,Math.min(right,x));
    const j=Math.max(0,Math.min(columns-1,Math.floor(columns*(x-left)/(right-left))));
    const diagonal=a[j][0]+t*(b[j+1][0]-a[j][0]),y=a[j][1]+t*(b[j+1][1]-a[j][1]);
    const edge=x<diagonal?b:a;
    return y+(x-diagonal)*(edge[j+1][1]-edge[j][1])/(edge[j+1][0]-edge[j][0]);
  }
  // Trace the short radio and lamp sightlines against the same surveyed hillside as the wheels.
  function sightFraction(a,b,limit=1){
    if(Math.max(a.z,b.z)<414||Math.min(a.y,b.y)>74||Math.min(a.z,b.z)>north||limit<=0)return limit;
    const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
    let first=0,last=limit;
    if(dz){
      const south=(414-a.z)/dz,far=(north-a.z)/dz;
      first=Math.max(first,Math.min(south,far));last=Math.min(last,Math.max(south,far));
    }
    if(last<first)return limit;
    const below=t=>{
      const x=a.x+dx*t,z=a.z+dz*t;
      return land(x,z)&&a.y+dy*t<height(x,z);
    };
    if(below(first))return first;
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)*(last-first)/2));
    for(let i=1;i<=steps;i++){
      let hi=first+(last-first)*i/steps;
      if(!below(hi))continue;
      let lo=first+(last-first)*(i-1)/steps;
      for(let k=0;k<7;k++){
        const mid=(hi+lo)/2;
        if(below(mid))hi=mid;else lo=mid;
      }
      return lo;
    }
    return limit;
  }
  let chalk;
  function chalkMarks(){
    if(chalk)return chalk;
    const road=BayCut.routes.find(r=>r.id==="quarry");chalk=[];
    for(const gate of BayDriftCard.hill.gates){
      const i=road.points.findIndex(p=>p.x===gate.x&&p.z===gate.z),arms=gate.finish?[i-1]:[i-1,i+1];
      for(const j of arms){
        const p=road.points[j],len=Math.hypot(p.x-gate.x,p.z-gate.z),dx=(p.x-gate.x)/len,dz=(p.z-gate.z)/len;
        const d=gate.finish?0:BayDriftCard.hill.radius;
        for(const side of [-1,1]){
          const x=gate.x+d*dx+side*dz*road.halfWidth,z=gate.z+d*dz-side*dx*road.halfWidth;
          chalk.push({x,z,dx:side*-dz,dz:side*dx,len:gate.finish?road.halfWidth:1.55,finish:!!gate.finish});
        }
      }
    }
    return chalk;
  }
  function courseChalk(g){
    for(const p of chalkMarks()){
      const x=p.x+p.dx*p.len,z=p.z+p.dz*p.len,sx=p.dz*.20,sz=-p.dx*.20;
      const vertex=(x,z)=>[x,floor(x,z)+.035,z];
      g.quad(vertex(p.x-sx,p.z-sz),vertex(x-sx,z-sz),vertex(x+sx,z+sz),vertex(p.x+sx,p.z+sz),"#efe5b6");
      const ax=p.x-p.dx*.82,az=p.z-p.dz*.82,y=floor(ax,az);
      g.box(ax,y+.62,az,.10,1.24,.10,"#8a7254");g.box(ax,y+1.04,az,.34,.32,.13,p.finish?"#ebe4c8":"#ce7845");
    }
  }
  function chalkMap(c){
    c.beginPath();for(const p of chalkMarks()){c.moveTo(p.x,p.z);c.lineTo(p.x+p.dx*p.len,p.z+p.dz*p.len);}
    c.lineWidth=.5;c.strokeStyle="#eadfb4";c.stroke();
  }
  function terrain(g,z0,z1){
    if(z1===north){
      const row=survey.at(-1),lip=row.map(([x,,z],j)=>[x,-.28,z+2+Math.sin(j*1.7)]);
      for(let j=0;j<columns;j++)g.quad(row[j],lip[j],lip[j+1],row[j+1],"#cdb68b");
    }
    for(let i=terrainRows.indexOf(z0);terrainRows[i]<z1;i++){
      const a=survey[i],b=survey[i+1];
      for(let u=0;u<columns;u++){
        const [x,y,z]=a[u],coast=u===0||u===columns-1;
        const cover=Math.sin(x*.025+z*.018)+.65*Math.cos(z*.038-x*.009);
        const tone=coast?"#b7ae87":y>47&&cover>.35?"#a49d7d":bands[Math.max(0,Math.min(5,Math.floor(3+cover*1.7)))];
        g.quad(a[u],b[u],b[u+1],a[u+1],tone);
      }
      for(const side of [-1,1]){
        const j=side<0?0:columns;
        g.quad(a[j],b[j],[b[j][0]+side*.9,-.28,b[j][2]],[a[j][0]+side*.9,-.28,a[j][2]],"#aa9d77");
      }
    }
  }
  function gravel(g,line,paint=false){
    const edges=line.map((p,i)=>{
      const a=line[Math.max(0,i-1)],b=line[Math.min(i+1,line.length-1)],len=Math.hypot(b.x-a.x,b.z-a.z);
      return {x:(b.z-a.z)/len,z:(a.x-b.x)/len};
    });
    for(let i=0;i<line.length-1;i++){
      const a=line[i],b=line[i+1],n=edges[i],m=edges[i+1],yard=line===packingDrive;
      const count=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/(yard?.8:1.5));
      const width=t=>yard?packingWidth(i+t):pullWidth;
      function vertex(t,side,lift){
        const x=a.x+(b.x-a.x)*t+side*(n.x+(m.x-n.x)*t),z=a.z+(b.z-a.z)*t+side*(n.z+(m.z-n.z)*t);
        return [x,height(x,z)+lift,z];
      }
      for(let j=0;j<count;j++){
        const near=j/count,far=(j+1)/count;
        for(const side of [-1,1]){
          const strips=yard?4:1;
          for(let k=0;k<strips;k++){
            const l=(side<0?-1:0)+k/strips,r=l+1/strips;
            g.quad(vertex(near,l*width(near),.063),vertex(far,l*width(far),.063),vertex(far,r*width(far),.063),vertex(near,r*width(near),.063),"#a5977b");
          }
          if(paint&&(i===2||i===3)){
            const edge=(line===packingDrive?1.9:0)+side*1.55;
            g.quad(vertex(near,edge-.055,.081),vertex(far,edge-.055,.081),vertex(far,edge+.055,.081),vertex(near,edge+.055,.081),"#e2cea5");
          }
        }
      }
    }
  }
  function paintedDash(a,b,j,steps){
    if(j%2)return false;
    const t=(j+.5)/steps,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;
    return !(BayCut.junction(a)&&Math.hypot(a.x-x,a.z-z)<10||BayCut.junction(b)&&Math.hypot(b.x-x,b.z-z)<10);
  }
  let inkPath,inkSegments;
  function lanePaint(c){
    if(!inkSegments){
      inkSegments=[];
      for(const road of BayCut.routes)if(road.northern)for(const {a,b,dx,dz,length} of road.segments){
        const steps=Math.ceil(length/6);
        for(let j=0;j<steps;j++)if(paintedDash(a,b,j,steps)){
          inkSegments.push([a.x+dx*j/steps,a.z+dz*j/steps,a.x+dx*(j+1)/steps,a.z+dz*(j+1)/steps]);
        }
      }
      if(typeof Path2D==="function"){inkPath=new Path2D();trace(inkPath);}
    }
    function trace(p){for(const [x,z,ex,ez] of inkSegments){p.moveTo(x,z);p.lineTo(ex,ez);}}
    c.lineWidth=.20;c.strokeStyle="#d3ba80";
    if(inkPath)c.stroke(inkPath);else{c.beginPath();trace(c);c.stroke();}
  }
  function roadNormal(route,i){
    const p=route.points,end=p.length-1,loop=p[0]===p[end];
    const a=p[i===0&&loop?end-1:Math.max(0,i-1)],b=p[i===end&&loop?1:Math.min(end,i+1)];
    const n=Math.hypot(b.x-a.x,b.z-a.z);return [(b.z-a.z)/n,(a.x-b.x)/n];
  }
  // Cut the joining ribbon at the through road's edge. Both the visible
  // asphalt and the wheel surface use the surviving polygons.
  const forkMasks=new WeakMap(),forkProfiles=new WeakMap();
  function forkProfile(route,i){
    const segment=route.segments[i];
    if(forkProfiles.has(segment))return forkProfiles.get(segment);
    const {at,steps,bends}=roadPanels(route,i),w=route.halfWidth;
    const lines=[];
    for(const side of [-w,w]){
      const line=[];
      for(let j=0;j<steps;j++){
        const count=bends[j]?3:1;
        for(let k=0;k<count;k++)line.push(at((j+k/count)/steps,side,.26));
      }
      line.push(at(1,side,.26));lines.push(line);
    }
    // The first and last cross-sections are also exposed at a T junction.
    for(const t of [0,1]){
      if(route.points[0]===route.points.at(-1)||(t?i+1!==route.segments.length:i!==0))continue;
      const count=bends[t?steps-1:0]?6:2;
      lines.push(Array.from({length:count+1},(_,k)=>at(t,w*(2*k/count-1),.26)));
    }
    const edges=lines.map(line=>{
      const [x,,z]=line[0],b=line.at(-1);
      return {line,x,z,dx:b[0]-x,dz:b[2]-z};
    });
    forkProfiles.set(segment,edges);return edges;
  }
  function masksAt(route,i){
    const seg=route.segments[i];if(forkMasks.has(seg))return forkMasks.get(seg);
    const masks=[];
    for(const other of BayCut.routes)if(other.northern&&other!==route){
      for(const [j,s] of other.segments.entries()){
        if(s.a!==seg.a&&s.a!==seg.b&&s.b!==seg.a&&s.b!==seg.b)continue;
        const n=roadNormal(other,j),m=roadNormal(other,j+1),w=other.halfWidth;
        const edge=(p,v,d)=>[p.x+v[0]*d,p.z+v[1]*d];
        masks.push({road:other,index:j,corners:[edge(s.a,n,-w),edge(s.b,m,-w),edge(s.b,m,w),edge(s.a,n,w)],
          through:BayCut.routes.indexOf(other)<BayCut.routes.indexOf(route)});
      }
    }
    if(masks.length){
      masks.edges=masks.filter(m=>m.through).flatMap(m=>forkProfile(m.road,m.index))
        .concat(forkProfile(route,i),masks.filter(m=>!m.through).flatMap(m=>forkProfile(m.road,m.index)));
    }
    forkMasks.set(seg,masks);return masks;
  }
  function subtractLane(poly,corners){
    const outside=[];
    for(let i=0;i<4;i++){
      const a=corners[i],b=corners[(i+1)%4],dx=b[0]-a[0],dz=b[1]-a[1];
      const distance=p=>(p[0]-a[0])*dz-(p[2]-a[1])*dx;
      const inside=[],out=[];let prev=poly.at(-1),d=distance(prev);
      for(const p of poly){
        const e=distance(p);
        if((d<0)!==(e<0)){
          const t=d/(d-e),q=prev.map((v,k)=>v+t*(p[k]-v));inside.push(q);out.push(q);
        }
        (e<0?out:inside).push(p);prev=p;d=e;
      }
      if(inside.length<3)return [poly,...outside];
      if(out.length>=3)outside.push(out);
      poly=inside;
    }
    return outside;
  }
  // The terrain bends at each survey edge. A narrow shoulder may straddle a crest
  // even when all three of its corners clear the hill.
  function fitShoulder(triangle,lift=.009,drape=false){
    const loX=Math.min(...triangle.map(p=>p[0])),hiX=Math.max(...triangle.map(p=>p[0]));
    const loZ=Math.min(...triangle.map(p=>p[2])),hiZ=Math.max(...triangle.map(p=>p[2]));
    const pieces=[];let needsFit=false;
    for(let row=0;row+1<survey.length;row++){
      if(terrainRows[row+1]<loZ)continue;
      if(terrainRows[row]>hiZ)break;
      const a=survey[row],b=survey[row+1];
      for(let col=0;col<columns;col++){
        if(Math.max(a[col+1][0],b[col+1][0])<loX)continue;
        if(Math.min(a[col][0],b[col][0])>hiX)break;
        for(const face of [[a[col],b[col],b[col+1]],[a[col],b[col+1],a[col+1]]]){
          let poly=triangle;
          for(let k=0;k<3&&poly.length>=3;k++){
            const start=face[k],end=face[(k+1)%3],dx=end[0]-start[0],dz=end[2]-start[2];
            const distance=p=>(p[0]-start[0])*dz-(p[2]-start[2])*dx;
            const clipped=[];let prev=poly.at(-1),last=distance(prev);
            for(const p of poly){
              const d=distance(p);
              if(d*last<0){const t=last/(last-d);clipped.push(prev.map((v,j)=>v+t*(p[j]-v)));}
              if(d>=0)clipped.push(p);
              prev=p;last=d;
            }
            poly=clipped;
          }
          if(poly.length<3)continue;
          const fitted=poly.map(p=>{
            const y=height(p[0],p[2])+lift;
            if(drape?Math.abs(p[1]-y)<.0005:p[1]>=y)return p;
            needsFit=true;return [p[0],y,p[2]];
          });
          for(let i=2;i<fitted.length;i++)pieces.push([fitted[0],fitted[i-1],fitted[i]]);
        }
      }
    }
    return needsFit?pieces:[triangle];
  }
  const shoulderMeshes=new WeakMap(),pavementSurvey=new WeakMap();
  function roadPanels(route,i){
    const segment=route.segments[i];
    if(pavementSurvey.has(segment))return pavementSurvey.get(segment);
    const {a,b,dx,dz,length}=segment,n=roadNormal(route,i),m=roadNormal(route,i+1),w=route.halfWidth;
    function at(t,d,y){
      const x=a.x+dx*t+(n[0]+(m[0]-n[0])*t)*d,z=a.z+dz*t+(n[1]+(m[1]-n[1])*t)*d;
      const join=Math.max(0,Math.min(1,(424-z)/10));
      return [x,height(x,z)+y+.08*Math.min(1,y/.26)*(1-join)-Math.min(y,.232)*join,z];
    }
    const steps=Math.ceil(length/6),bends=[];
    for(let j=0;j<steps;j++){
      const mid=(j+.5)/steps,l=at(mid,-w,.26),r=at(mid,w,.26),y=at(mid,0,.26)[1];
      bends.push(Math.abs((l[1]+r[1])*.5-y)>.06||
        Math.abs(at(j/steps,0,.26)[1]+at((j+1)/steps,0,.26)[1]-2*y)>.10);
    }
    const part={at,bends,steps};pavementSurvey.set(segment,part);return part;
  }
  // A cut through a sloping verge can land below the through road. Match the
  // height of the actual outer asphalt edge, including its finer subdivisions.
  function fitFork(poly,edges){
    const rim=[];
    for(let i=0;i<poly.length;i++){
      const p=poly[i],q=poly[(i+1)%poly.length],cuts=[];
      let point=p;
      for(const {line,x,z,dx,dz} of edges){
        if(Math.abs(dx*(p[2]-z)-dz*(p[0]-x))>.000001)continue;
        const d=(p[0]-x)*dx+(p[2]-z)*dz;
        const e=Math.abs(dx*(q[2]-z)-dz*(q[0]-x))<.000001?(q[0]-x)*dx+(q[2]-z)*dz:d;
        let a=line[0],start=0;
        for(let j=0;j<line.length;j++){
          const b=line[j],end=(b[0]-x)*dx+(b[2]-z)*dz;
          if(j&&point===p&&start<=d+.000001&&end>=d-.000001)
            point=[p[0],a[1]+(b[1]-a[1])*(d-start)/(end-start),p[2]];
          if(end>Math.min(d,e)+.000001&&end<Math.max(d,e)-.000001)cuts.push({t:(end-d)/(e-d),b});
          a=b;start=end;
        }
      }
      rim.push(point);
      if(cuts.length)for(const cut of cuts.sort((a,b)=>a.t-b.t))rim.push(cut.b);
    }
    if(rim.length===poly.length)return [rim];
    const center=[0,1,2].map(k=>rim.reduce((sum,p)=>sum+p[k],0)/rim.length);
    return rim.map((p,i)=>[center,p,rim[(i+1)%rim.length]]);
  }
  function roadModel(g,route,first,last,surfaceOnly=false){
    const points=route.points,rails=route.id==="quarry"||route.id==="summit",w=route.halfWidth;
    const end=route.segments.length,loop=points[0]===points[end];
    for(let i=first;i<last;i++){
      const a=points[i],b=points[i+1],masks=masksAt(route,i);
      const segment=route.segments[i],shoulders=shoulderMeshes.get(segment)||[];
      shoulderMeshes.set(segment,shoulders);let shoulderIndex=0;
      const {at,bends,steps}=roadPanels(route,i);
      if(!surfaceOnly&&rails&&i+2<points.length){
        const yaw=Math.atan2(b.x-a.x,b.z-a.z),next=points[i+2];
        const nextYaw=Math.atan2(next.x-b.x,next.z-b.z);
        const bend=Math.atan2(Math.sin(nextYaw-yaw),Math.cos(nextYaw-yaw));
        if(Math.abs(bend)>.86){
          const side=Math.sign(bend),sn=Math.sin(yaw),cs=Math.cos(yaw);
          for(const back of [10,5]){
            const x=b.x-sn*back-side*cs*(w+3),z=b.z-cs*back+side*sn*(w+3);
            if(!roadsideClear(x,z,1.2)||pullOffs.some(line=>drivewayNear(line,x,z,pullWidth+1.6)))continue;
            const y=height(x,z);
            g.box(x,y+.77,z,.13,1.78,.13,"#8c826b");
            g.box(x,y+1.72,z,1.18,.75,.10,"#efbe64",yaw);
            const face=(u,v)=>[x+u*side*cs-.058*sn,y+1.72+v,z-u*side*sn-.058*cs];
            g.quad(face(-.32,.27),face(-.05,.27),face(.32,0),face(.04,0),"#413f39");
            g.quad(face(.04,0),face(.32,0),face(-.05,-.27),face(-.32,-.27),"#413f39");
          }
        }
      }
      function panel(a,b,c,d,color,shoulder){
        if(!masks.length&&!shoulder){if(d)g.quad(a,b,c,d,color);else g.tri(a,b,c,color);return;}
        if(shoulder&&shoulders[shoulderIndex]){
          for(const p of shoulders[shoulderIndex++])g.tri(...p,color);
          return;
        }
        let pieces=d?[[a,b,c],[a,c,d]]:[[a,b,c]];
        let clipped=false;
        for(const mask of masks)if(shoulder||mask.through)pieces=pieces.flatMap(p=>{
          const cut=subtractLane(p,mask.corners);
          if(cut[0]!==p)clipped=true;
          return cut;
        });
        if(clipped)pieces=pieces.flatMap(p=>fitFork(p,masks.edges));
        if(shoulder){
          const faces=[];
          for(const p of pieces)for(let j=2;j<p.length;j++)faces.push(...fitShoulder([p[0],p[j-1],p[j]]));
          shoulders[shoulderIndex++]=faces;for(const p of faces)g.tri(...p,color);
        }else for(const p of pieces)for(let j=2;j<p.length;j++)g.tri(p[0],p[j-1],p[j],color);
      }
      for(let j=0;j<steps;j++){
        const t=j/steps,s=(j+1)/steps;
        // On steep banks the road and its shoulders need the same edge vertices.
        // Stitch the wide panels to their finer neighbours even across mesh boundaries.
        const bent=bends[j],panels=bent?3:1;
        const before=bent||(j?bends[j-1]:(i>0||loop)&&roadPanels(route,(i+end-1)%end).bends.at(-1));
        const after=bent||(j+1<steps?bends[j+1]:(i+1<end||loop)&&roadPanels(route,(i+1)%end).bends[0]);
        for(let h=0;h<panels;h++){
          const near=t+(s-t)*h/panels,far=t+(s-t)*(h+1)/panels;
          panel(at(near,-w-2.2,.012),at(far,-w-2.2,.012),at(far,-w,.26),at(near,-w,.26),"#b3a58b",true);
          panel(at(near,w,.26),at(far,w,.26),at(far,w+2.2,.012),at(near,w+2.2,.012),"#b3a58b",true);
          if(before===after){
            const lanes=before?6:2;
            for(let lane=0;lane<lanes;lane++){
              const left=w*(2*lane/lanes-1),right=w*(2*(lane+1)/lanes-1);
              panel(at(near,left,.26),at(far,left,.26),at(far,right,.26),at(near,right,.26),"#5c6261",false);
            }
          }else for(const left of [-w,0]){
            const start=at(near,left,.26),finish=at(far,left+w,.26);
            const n=before?3:1,m=after?3:1;
            for(let k=0;k<m;k++)panel(start,at(far,left+w*k/m,.26),at(far,left+w*(k+1)/m,.26),null,"#5c6261",false);
            for(let k=0;k<n;k++)panel(finish,at(near,left+w*(k+1)/n,.26),at(near,left+w*k/n,.26),null,"#5c6261",false);
          }
        }
        if(surfaceOnly)continue;
        if(paintedDash(a,b,j,steps)){
          // The visible stripe follows the pavement panels and crosses turnout seams.
          const mark=(u,d)=>{
            const p=at(u,d,.26);
            // The same two lane vertices are already available from the road
            // survey. Building wheel-collision cells just to paint a distant
            // road can stall the first second of a drive.
            const lanes=(u===t?before:after)?6:2;
            const center=at(u,0,.26),edge=at(u,Math.sign(d)*2*w/lanes,.26);
            p[1]=center[1]+(edge[1]-center[1])*Math.abs(d)*lanes/(2*w);
            if(p[0]>=138&&p[0]<=169&&p[2]>=633&&p[2]<=649||
              pullOffs.some(line=>drivewayNear(line,p[0],p[2],pullWidth+.3)))p[1]=floor(p[0],p[2]);
            p[1]+=.022;return p;
          };
          for(let h=0;h<panels;h++){
            const start=t+(s-t)*h/panels,end=t+(s-t)*(h+1)/panels;
            g.quad(mark(start,-.10),mark(end,-.10),mark(end,.10),mark(start,.10),"#d6c385");
          }
        }
        if(rails&&j%3===0){
          const seg=route.segments[i],offset=(w+.92)/seg.length;
          const x=a.x+t*seg.dx+seg.dz*offset,z=a.z+t*seg.dz-seg.dx*offset;
          if(roadsideClear(x,z,.35)&&!pullOffs.some(line=>drivewayNear(line,x,z,pullWidth+1)))
            g.box(x,height(x,z)+.385,z,.22,1.12,.22,"#e0d7b9");
        }
      }
    }
  }
  function roadsideClear(x,z,margin){
    for(const road of BayCut.routes){
      const w=road.halfWidth+margin;
      for(const {a,b,dx,dz,inverseSquare} of road.segments){
        if(x<Math.min(a.x,b.x)-w||x>Math.max(a.x,b.x)+w||z<Math.min(a.z,b.z)-w||z>Math.max(a.z,b.z)+w)continue;
        const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)*inverseSquare));
        if((x-a.x-t*dx)**2+(z-a.z-t*dz)**2<w*w)return false;
      }
    }
    return true;
  }
  // Build each nearby road segment once. Wheels crossing a grid boundary can
  // reuse the same triangle and its interpolation coefficients on either side.
  const surfaceCells=new Map(),surveyedCells=new Set(),surveyedSegments=new WeakSet();
  function addSurface(a,b,c){
    const bx=b[0]-a[0],bz=b[2]-a[2],dx=c[0]-a[0],dz=c[2]-a[2],det=bx*dz-bz*dx;
    if(Math.abs(det)<=.00001)return;
    const face={x:a[0],z:a[2],y:a[1],ux:dz/det,uz:-dx/det,vx:-bz/det,vz:bx/det,uy:b[1]-a[1],vy:c[1]-a[1]};
    const left=Math.floor(Math.min(a[0],b[0],c[0])/20),right=Math.floor(Math.max(a[0],b[0],c[0])/20);
    const near=Math.floor(Math.min(a[2],b[2],c[2])/20),far=Math.floor(Math.max(a[2],b[2],c[2])/20);
    for(let z=near;z<=far;z++)for(let x=left;x<=right;x++){
      const key=z*64+x;
      if(!surfaceCells.has(key))surfaceCells.set(key,[]);
      surfaceCells.get(key).push(face);
    }
  }
  const roadIndex={tri:addSurface,quad(a,b,c,d){addSurface(a,b,c);addSurface(a,c,d);}};
  function surveyCell(cx,cz){
    const left=cx*20,right=left+20,near=cz*20,far=near+20;
    for(const r of BayCut.routes)if(r.northern)for(let i=0;i<r.segments.length;i++){
      const segment=r.segments[i];if(surveyedSegments.has(segment))continue;
      const {a,b}=segment,w=r.halfWidth+2.3;
      if(Math.max(a.x,b.x)+w<left||Math.min(a.x,b.x)-w>right||Math.max(a.z,b.z)+w<near||Math.min(a.z,b.z)-w>far)continue;
      roadModel(roadIndex,r,i,i+1,true);surveyedSegments.add(segment);
    }
    if(!surveyedSegments.has(quarry)&&right>=138&&left<=169&&far>=633&&near<=649){
      yardPad(roadIndex);surveyedSegments.add(quarry);
    }
    for(const line of pullOffs)if(!surveyedSegments.has(line)&&Math.abs(left+10-line[3].x)<38&&Math.abs(near+10-line[3].z)<34){
      gravel(roadIndex,line);surveyedSegments.add(line);
    }
  }
  function floor(x,z){
    const cx=Math.floor(x/20),cz=Math.floor(z/20),key=cz*64+cx;
    if(!surveyedCells.has(key)){surveyCell(cx,cz);surveyedCells.add(key);}
    const track=BayMotorPark.surface(x,z);
    let y=height(x,z)+(track?.lift||0);
    const faces=surfaceCells.get(key);if(!faces)return y;
    for(const f of faces){const dx=x-f.x,dz=z-f.z,u=f.ux*dx+f.uz*dz,v=f.vx*dx+f.vz*dz;
      if(u>=-.00001&&v>=-.00001&&u+v<=1.00001)y=Math.max(y,f.y+u*f.uy+v*f.vy);}
    return y;
  }
  // Keep roofs and counters level. Sink each footprint into the downhill edge
  // of the surveyed hill, or into the shore shelf below the island's facets.
  function cornerHeights(x,z,w,d){
    return [height(x-w/2,z-d/2),height(x+w/2,z-d/2),height(x-w/2,z+d/2),height(x+w/2,z+d/2)];
  }
  function groundedBox(g,x,z,w,d,top,color){
    const base=z<rows[0][0] ? .62 : Math.min(...cornerHeights(x,z,w,d))-.16;
    g.box(x,(top+base)/2,z,w,top-base,d,color);
  }
  function watchtower(g,x,y,z){
    for(const dx of [-1.45,1.45])for(const dz of [-1.3,1.3])groundedBox(g,x+dx,z+dz,.26,.26,y+8,"#73644f");
    g.box(x,y+7.5,z,3.8,.34,3.5,"#d3b78e");g.box(x,y+8.45,z,3.14,1.55,2.95,"#93a8a2");g.box(x,y+9.4,z,3.97,.36,3.7,"#987561");
  }
  function guideBoard(g,s){
    const base=height(s.x,s.z);
    for(const side of [-1,1]){
      const p=postAt(s,side),ground=height(p.x,p.z);
      g.box(p.x,(base+boardTop+ground-.15)/2,p.z,.17,base+boardTop-ground+.15,.19,"#837559",s.yaw);
    }
    g.box(s.x,base+boardTop-s.height/2,s.z,boardWidth,s.height,.15,"#375e54",s.yaw);
  }
  function signFace(g,s){
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]])
      g.vertices.push((u-.5)*boardWidth,boardTop-v*s.height,-.084,u,v,0);
  }
  function signPlate(s){
    if(s.plate)return s.plate;
    const plate=document.createElement("canvas");plate.width=384;plate.height=10+54*s.lines.length;
    const c=plate.getContext?.("2d");if(!c)return null;
    c.fillStyle="#20483e";c.fillRect(0,0,plate.width,plate.height);
    c.strokeStyle="#eee5c3";c.lineWidth=4;c.strokeRect(4,4,plate.width-8,plate.height-8);
    c.fillStyle="#fff5d3";c.font="bold 42px sans-serif";c.textBaseline="middle";
    for(const [i,[label,side]] of s.lines.entries()){
      const y=32+54*i;c.save();c.translate(34,y);c.rotate(side*Math.PI/2);
      c.beginPath();c.moveTo(0,-19);c.lineTo(16,-1);c.lineTo(6,-1);c.lineTo(6,17);c.lineTo(-6,17);c.lineTo(-6,-1);c.lineTo(-16,-1);c.closePath();c.fill();c.restore();
      c.fillText(label,64,y+2,plate.width-77);
    }
    return s.plate=plate;
  }
  function printSigns(view,model,see,eye){
    for(const s of signs){
      if(!see(s,78)||(eye.x-s.x)*Math.sin(s.yaw)+(eye.z-s.z)*Math.cos(s.yaw)>=0)continue;
      const plate=signPlate(s);if(!plate)continue;
      const key="ridge/sign-face-"+s.lines.length;model(key,g=>signFace(g,s));
      view.drawPrint(key,plate,1,s.x,height(s.x,s.z),s.z,s.yaw);
    }
  }
  // Leave the whole outside shoulder clear through the bend below the prison.
  const walls=[{x:-183,z:756,w:22,d:10},{x:-198,z:744.25,w:5,d:19.5},{x:-167,z:755,w:5,d:15}];
  const towers=[[-193,745],[-159,752]];
  function buildings(g){
    for(const {x,z,w,d} of walls){
      const y=height(x,z),course=y+.26;
      // The uphill corner of the long rear wing rises above the old eaves.
      const roof=Math.min(y+4.72,Math.max(y+4.4,Math.max(...cornerHeights(x,z,w+.4,d+.4))+.07));
      groundedBox(g,x,z,w,d,course,"#938775");
      g.box(x,(course+roof)/2,z,w,roof-course,d,"#b6a38a");
      g.box(x,roof+.14,z,w+.4,.28,d+.4,"#817f73");
    }
    for(const [x,z] of towers)watchtower(g,x,height(x,z),z);
    for(const x of [150,161]){const z=646,y=height(x,z);groundedBox(g,x,z,8,5,y+3.24,"#bd8d65");g.box(x,y+3.38,z,9,.29,6,"#778882");}
  }
  const sheds=[{x:-106,z:605,w:11,d:6,h:3.8},{x:-91,z:612,w:6.4,d:4.8,h:2.8}];
  const tank={x:-95,z:603};
  let packingTrees;
  function citrusRows(){
    if(packingTrees)return packingTrees;
    packingTrees=[];
    for(let j=0;j<4;j++)for(let i=0;i<6;i++){
      const x=-113+i*4.6,z=618+j*4.5;
      if(land(x,z,2.5)&&roadsideClear(x,z,3.1))packingTrees.push({x,z});
    }
    return packingTrees;
  }
  function packingHouse(g){
    gravel(g,packingDrive,true);
    const scaleY=height(packing.x,packing.z+1);
    groundedBox(g,packing.x,packing.z+1,1.42,.75,scaleY+.91,"#66827b");
    g.box(packing.x,scaleY+.94,packing.z+1,1.48,.10,.81,"#c0b298");
    g.box(packing.x+.48,scaleY+1.25,packing.z+1.23,.34,.50,.13,"#e2c997");
    g.pole([packing.x+.48,scaleY+1.25,packing.z+1.15],[packing.x+.57,scaleY+1.34,packing.z+1.15],.017,"#964f43",4);
    for(const [i,b] of sheds.entries()){
      const {x,z,w,d,h}=b,y=height(x,z);
      groundedBox(g,x,z,w,d,y+h,i?"#939b8c":"#c5ad83");
      for(const s of [-1,1]){
        const end=z+s*(d/2+.4);
        g.quad([x-w/2-.37,y+h,end],[x+w/2+.37,y+h,end],[x+w/2+.37,y+h+.83,z],[x-w/2-.37,y+h+.83,z],i?"#7c887c":"#9d6e58");
      }
      const front=z-d/2;
      // Keep the shutters level and carry their sill down to the inclined apron.
      groundedBox(g,x,front-.18,w*.48+.32,.40,y+.035,"#88765e");
      g.box(x,y+1.28,front-.04,w*.48,2.56,.11,i?"#687875":"#454c46");
      if(i)for(let n=0;n<5;n++)g.box(x,y+.36+n*.42,front-.109,w*.46,.045,.045,"#91a09a");
      if(!i){
        for(const dx of [-1.45,0,1.45]){
          g.box(x+dx,y+.39,front-.13,1.33,.72,.095,"#a57e50");
          for(const dy of [.18,.54])g.box(x+dx,y+dy,front-.20,1.35,.075,.06,"#d1ae79");
        }
        g.box(x,y+3.13,front-.08,6.6,.85,.12,"#486359");
        BayCutArt.signText(g,"PALMA CITRUS",.082,"#ead8ad",(u,v)=>[x+u,y+3.13+v,front-.15]);
        for(const s of [-1,1])g.box(x+s*4.20,y+1.62,front-.06,1.12,.86,.10,"#637e7c");
      }
    }
    const y=height(tank.x,tank.z);
    for(const x of [-.83,.83])for(const z of [-.83,.83])g.box(tank.x+x,y+1.45,tank.z+z,.17,3.4,.17,"#746c56");
    g.cyl(tank.x,y+3.45,tank.z,1.50,1.50,1.60,10,"#89968a");
    g.cyl(tank.x,y+4.32,tank.z,.35,1.64,.24,10,"#796c5b");
    for(const {x,z} of citrusRows()){
      const y=height(x,z);
      g.box(x,y+.72,z,.24,1.52,.24,"#816b50");
      g.cyl(x,y+1.86,z,1.09,1.39,1.44,8,"#60794f");
      for(const dx of [-.7,.67])g.cyl(x+dx,y+1.89,z-.91,.14,.15,.22,6,"#ce9353");
    }
  }
  function restStop(g,site){
    const isStand=site===fruit,x=site.x,z=site.z+3.1,y=height(x,z);
    gravel(g,pullOffs[isStand?0:1],true);
    const wood=isStand?"#aa7953":"#717c70",roof=isStand?"#aa6350":"#607576";
    const deck=Math.max(y+.48,Math.max(...cornerHeights(x,z,6.4,3.8))+.08);
    groundedBox(g,x,z,6.4,3.8,deck,"#a19276");
    for(const dx of [-2.8,2.8])for(const dz of [-1.55,1.55])g.box(x+dx,y+1.6,z+dz,.15,2.8,.15,wood);
    g.box(x,y+3.04,z,6.7,.23,4.3,roof);g.box(x,y+1.42,z+1.53,5.75,2.1,.18,wood);
    g.box(x,y+1.04,z-1.33,5.8,.22,.76,"#ceb487");
    if(isStand){
      for(const dx of [-1.75,0,1.75]){
        g.box(x+dx,y+1.26,z-1.35,1.35,.25,.55,"#98724c");
        for(let i=0;i<5;i++)g.cyl(x+dx+(i-2)*.225,y+1.44,z-1.37,.11,.14,.19,6,i%2?"#d7823c":"#c89c43");
      }
      for(const {x:a,z:b} of orchard()){
        const h=height(a,b);
        g.box(a,h+.8,b,.22,1.6,.25,wood);g.cyl(a,h+2.05,b,1.15,1.45,1.52,7,"#647c50");
      }
    }else{
      g.box(x,y+1.92,z+1.39,2.9,1.42,.12,"#d7c89a");
      for(let i=0;i<4;i++)g.box(x-1+i*.55,y+1.92,z+1.29,.08,.96-i*.15,.05,"#7e8d80");
      g.box(x+2,y+2.85,z+1,.08,5.5,.08,"#778382");g.box(x+2,y+5.49,z+1,1.45,.10,.12,roof);
    }
  }
  function fruitBox(g){
    const oak="#986842",pine="#c49664";
    g.box(0,.035,0,.75,.07,.48,oak);
    for(const x of [-.35,.35])for(const z of [-.21,.21])g.box(x,.16,z,.055,.31,.055,oak);
    for(const y of [.11,.25]){
      for(const z of [-.23,.23])g.box(0,y,z,.76,.085,.035,pine);
      for(const x of [-.37,.37])g.box(x,y,0,.035,.085,.47,pine);
    }
    for(let i=0;i<8;i++)g.cyl((i%4-1.5)*.17,.247+(i%3)*.009,i<4?-.105:.105,.074,.091,.15,7,i%3?"#e98d39":"#d9a347");
    g.box(.16,.246,-.252,.19,.071,.012,"#f1d69a");
  }
  function carryBox(list,model,mesh,h){
    const lift=.015*h.motion.weight*Math.sin(h.motion.phase*Math.PI*4);
    for(const side of [-1,1])BayAirmailArt.solvePalm(mesh,side,[side*.38,1.075+lift,.34]);
    mesh.skin();mesh.lastRevision=-91;
    const p=BayDriving.world(h,0,.35);
    model("ridge/fruit-box",fruitBox);list.push(["ridge/fruit-box",p.x,h.y+h.motion.lift+.86+lift,p.z,h.yaw]);
  }
  const islandWalls=[{x:439,z:70,w:12,d:5},{x:448,z:73,w:3,d:8}];
  function islandModel(g){
    const {x,z,rx,rz}=islandBody;
    const p=s=>[x+rx*Math.cos(s),.62,z+rz*Math.sin(s)],q=s=>[x+rx*islandInner*Math.cos(s),3.05,z+rz*islandInner*Math.sin(s)];
    for(let i=0;i<islandSides;i++){
      const angle=i*islandStep,next=(i+1)*islandStep;
      g.quad(p(angle),q(angle),q(next),p(next),"#acaa88");g.tri(q(angle),[x,4.52,z],q(next),"#8a926b");
    }
    g.box(415,.48,56,26,.28,7.2,"#a58a6e");for(let i=403;i<=426;i+=5)g.box(i,.16,54,.28,1.05,.28,"#715f4a");
    for(const b of islandWalls){const y=islandFloor(b.x,b.z);groundedBox(g,b.x,b.z,b.w,b.d,y+5.1,"#cec4a3");g.box(b.x,y+5.28,b.z,b.w+.4,.4,b.d+.4,"#936a59");}
    watchtower(g,449,islandFloor(449,66),66);
  }
  function world(list,model,see,clock,t=0,van=null){
    if(see({x:5,z:682},118)){model("motor-park/course",g=>BayMotorPark.world(g,height));list.push(["motor-park/course",0,0,0]);}
    if(see(island,145)){model("ridge/annex",islandModel);list.push(["ridge/annex",0,0,0]);}
    const pointVisible=see({x:0,z:1100},262);
    if(!pointVisible&&!see({x:0,z:710},490))return;
    if(pointVisible)BaySunfishArt.world(list,model,see,clock,t);
    if(see(packing,108)){
      model("ridge/palma-citrus",packingHouse);list.push(["ridge/palma-citrus",0,0,0]);
      const b=sheds[0],lift=van?.groveDoor||0;
      if(lift<.998){
        // Stack the sections over the opening as a roll-up door would. The lintel stays put.
        model("ridge/palma-shutter",g=>{g.box(0,0,0,5.21,.41,.10,"#73857b");g.box(0,-.17,-.059,5.16,.035,.035,"#a5aea0");});
        const y=height(b.x,b.z);
        for(let n=0;n<6;n++){
          const bottom=n*.42+lift*2.54;
          if(bottom+.21<2.55)list.push(["ridge/palma-shutter",b.x,y+bottom+.21,b.z-b.d/2-.28]);
        }
      }
    }
    BayRidgeWatch.world(list,model,see,clock,t);
    for(const [i,site] of [fruit,station].entries())if(see(site,92)){
      const key="ridge/"+site.id;model(key,g=>restStop(g,site));list.push([key,0,0,0]);
      if(i===0)for(const side of [-1,1]){
        const tied=side===BayRidgeWatch.tieSide(),canvas=tied?"ridge/tied-canvas":"ridge/loose-canvas";
        model(canvas,tied?g=>{
          g.box(0,2.60,0,.21,.40,2.76,"#bd7855");g.pole([0,2.53,-1.21],[0,1.18,-1.48],.036,"#dfc48c",5);
          g.box(0,1.23,-1.48,.27,.115,.14,"#d6bd88");
        }:g=>{
          for(let band=0;band<5;band++){
            const a=-1.38+band*.552,b=a+.552,cloth=band%2?"#cdb18a":"#b87753";
            g.quad([0,2.96,a],[0,2.96,b],[.53,2.26,b],[.53,2.26,a],cloth);
            g.quad([.53,2.26,a],[.53,2.26,b],[.50,2.02,b],[.50,2.02,a],cloth);
          }
          for(const end of [-1.23,1.23])g.pole([0,1.82,end],[.50,2.25,end],.035,"#ac8a63",4);
        });
        list.push([canvas,site.x+side*2.99,height(site.x,site.z+3.1),site.z+2.80,side<0?Math.PI:0]);
      }
      if(i===0&&!crate||i===1&&crate==="delivered"){
        model("ridge/fruit-box",fruitBox);
        const z=site.z+3.1;list.push(["ridge/fruit-box",site.x+2.43,height(site.x,z)+1.153,z-1.33,.09]);
      }
    }
    for(const p of locals)if(!p.down&&see(p,52)){
      const phase=p.postWalking?Math.round(p.postStride*4/Math.PI)%8:0;
      const keeper="ridge/"+p.id+"/keeper"+(p.postWalking?"/step-"+phase:"");
      model(keeper,g=>buildBayPerson(g,...p.colors,phase*Math.PI/4,p.role,0,null,{moving:!!p.postWalking}));
      list.push([keeper,p.x,floor(p.x,p.z),p.z,p.yaw]);
    }
    for(let i=1;i<rows.length;i++){
      const a=rows[i-1],b=rows[i],lo=a[0],hi=b[0],mid={x:(a[1]+a[2]+b[1]+b[2])/4,z:(lo+hi)/2};
      const reach=Math.max(mid.x-Math.min(a[1],b[1]),Math.max(a[2],b[2])-mid.x);
      if(!see(mid,Math.max(85,reach+45)))continue;
      const k="ridge/land-"+i;model(k,g=>terrain(g,lo,hi));list.push([k,0,0,0]);
    }
    for(const r of BayCut.routes)if(r.northern)for(let i=0;i<r.points.length-1;i+=3){
      const last=Math.min(i+3,r.points.length-1),mid=r.points[(i+last)>>1];if(!see(mid,175))continue;
      const k="ridge/road-"+r.id+"-"+i;model(k,g=>roadModel(g,r,i,last));list.push([k,0,0,0]);
    }
    if(see(prison,165)||see(lookout,120)||see(quarry,120)){model("ridge/landmarks",buildings);list.push(["ridge/landmarks",0,0,0]);}
    if(see(quarry,120)){model("ridge/quarry-yard",quarryYard);list.push(["ridge/quarry-yard",0,0,0]);}
    for(const [i,s] of signs.entries())if(see(s,78)){const k="ridge/fork-sign-"+i;model(k,g=>guideBoard(g,s));list.push([k,0,0,0]);}
    if(see({x:140,z:695},117)){model("ridge/club-chalk",courseChalk);list.push(["ridge/club-chalk",0,0,0]);}
    for(let i=0;i<groves.length;i++){
      const patch=groves[i];
      if(!see({x:patch[0],z:patch[1]},120))continue;
      const k="ridge/timber-"+i;model(k,g=>timber(g,patch,i));list.push([k,0,0,0]);
    }
  }
  function chart(c,frame){
    c.beginPath();rows.forEach(([z,l],i)=>i?c.lineTo(l,z):c.moveTo(l,z));for(let i=rows.length-1;i>=0;i--)c.lineTo(rows[i][2],rows[i][0]);
    c.closePath();c.fillStyle="#6c795c";c.fill();
    if(frame){
      const near=(x,z,r)=>Math.abs(frame.x-x)<frame.rx+r&&Math.abs(frame.z-z)<frame.rz+r;
      for(let i=0;i<survey.length-1;i+=2){
        const a=survey[i],b=survey[Math.min(survey.length-1,i+2)];
        if(Math.abs(frame.z-a[0][2])>frame.rz+18)continue;
        for(let j=0;j<columns;j+=2){
          const p=a[j],q=a[j+2];if(!near((p[0]+q[0])*.5,p[2],40))continue;
          const h=(p[1]+q[1])*.5;
          c.fillStyle=h>55?"#879075":h>40?"#818970":h>25?"#798568":h>10?"#758263":"#859073";
          c.beginPath();c.moveTo(p[0],p[2]);c.lineTo(q[0],q[2]);c.lineTo(b[j+2][0],b[j+2][2]);c.lineTo(b[j][0],b[j][2]);c.closePath();c.fill();
        }
      }
      if(near(52,956.5,9))BayRidgeWatch.chart(c,frame.clock);
      for(const [x,z] of towers)if(near(x,z,9)){
        c.fillStyle="#536456";c.fillRect(x-1.1,z-2.8,4,3.7);c.fillStyle="#a88768";c.fillRect(x-2,z-1.85,4,3.7);
        c.fillStyle="#d1b98c";c.fillRect(x-2,z-.10,4,.20);
      }
      for(const p of [fruit,station])if(near(p.x,p.z,24)){
        c.fillStyle="#ae9e7e";c.beginPath();c.ellipse(p.x,p.z+1.5,6.1,5.9,.18,0,Math.PI*2);c.fill();
        if(p===fruit)for(const tree of orchard()){
          c.fillStyle="#58764e";c.beginPath();c.arc(tree.x,tree.z,1.45,0,Math.PI*2);c.fill();
        }
      }
      for(const s of signs)if(near(s.x,s.z,5)){
        c.save();c.translate(s.x,s.z);c.rotate(-s.yaw);c.fillStyle="#ab9c78";c.fillRect(-2.34,-.14,.24,.64);c.fillRect(2.10,-.14,.24,.64);
        c.fillStyle="#3d6055";c.fillRect(-boardWidth/2,-.12,boardWidth,.25);c.restore();
      }
    }
    if(!frame||Math.abs(frame.x-packing.x)<frame.rx+45&&Math.abs(frame.z-packing.z)<frame.rz+46){
      for(const t of citrusRows()){c.fillStyle="#58754f";c.beginPath();c.arc(t.x,t.z,1.4,0,Math.PI*2);c.fill();}
      for(const [i,b] of sheds.entries()){c.fillStyle=i?"#7c887c":"#9d6e58";c.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d);}
      c.fillStyle="#89968a";c.beginPath();c.arc(tank.x,tank.z,1.56,0,Math.PI*2);c.fill();
    }
    c.fillStyle="#626f53";
    for(const [i,patch] of groves.entries()){
      const [x,z,rx,rz]=patch;
      if(frame&&(Math.abs(x-frame.x)>frame.rx+rx+3||Math.abs(z-frame.z)>frame.rz+rz+3))continue;
      const grove=trees(patch,i);
      c.beginPath();
      for(const tree of grove){const r=1.1+tree.h*.16;c.moveTo(tree.x+r,tree.z);c.arc(tree.x,tree.z,r,0,Math.PI*2);}
      c.fillStyle="#526d55";c.fill();
      if(!frame)continue;
      c.beginPath();
      for(const tree of grove){const r=(1.1+tree.h*.16)*.68;c.moveTo(tree.x+r-.18,tree.z+.22);c.arc(tree.x-.18,tree.z+.22,r,0,Math.PI*2);}
      c.fillStyle=i%3?"#718261":"#637b65";c.fill();
    }
    c.fillStyle="#9d947d";c.fillRect(138,633,31,16);
    if(frame&&Math.abs(frame.x-quarry.x)<frame.rx+24&&Math.abs(frame.z-quarry.z)<frame.rz+20){
      c.fillStyle="#ead4a3";bayLines((x,z,w,d)=>c.fillRect(x,z,w,d));
      for(const x of [150,161]){
        c.fillStyle="#52635f";c.fillRect(x-4,643.5,8,5);c.fillStyle="#798b83";c.fillRect(x-4.5,643,9,6);
        c.fillStyle="#aeb1a1";c.fillRect(x-4.5,645.9,9,.16);
      }
      const b=BayDriftCard.board;c.fillStyle="#936e4d";c.fillRect(b.x-1.2,b.z-.08,2.4,.78);
      c.fillStyle="#455650";c.fillRect(b.x-.98,b.z+.02,.73,.38);
    }
    for(const line of pullOffs){
      c.beginPath();line.forEach((p,i)=>i?c.lineTo(p.x,p.z):c.moveTo(p.x,p.z));
      c.lineWidth=pullWidth*2;c.strokeStyle="#ac9c7d";c.stroke();
      if(line===packingDrive){
        c.fillStyle="#ac9c7d";c.fillRect(-118,592.3,14,7.6);
        c.fillStyle="#dfcda7";for(const side of [-1,1])c.fillRect(-114.3,visitorBay.z+side*1.55,6.6,.11);
      }
    }
    BayMotorPark.chart(c,frame);
    if(!frame||frame.z+frame.rz>970)BaySunfishArt.chart(c,frame);
    for(const [i,p] of [fruit,station].entries()){
      c.fillStyle=i?"#697f80":"#af6c55";c.fillRect(p.x-3.3,p.z+1,6.6,4.3);
      c.fillStyle="#d4b28b";c.fillRect(p.x-3.3,p.z+3.03,6.6,.19);c.fillRect(p.x-2.8,p.z+.70,5.6,.28);
      if(i===0)for(const side of [-1,1]){
        const width=side===BayRidgeWatch.tieSide()?.22:.55,left=p.x+side*2.99-(side<0?width:0);
        for(let band=0;band<5;band++){c.fillStyle=band%2?"#cdb18a":"#b87753";c.fillRect(left,p.z+1.42+band*.552,width,.552);}
      }
    }
    if(frame)for(const p of locals)if(!p.down){c.fillStyle=p.colors[1];c.fillRect(p.x-.22,p.z-.19,.44,.38);}
    c.beginPath();c.ellipse(437,70,25,16,0,0,Math.PI*2);c.fillStyle="#80856b";c.fill();c.fillStyle="#a39077";c.fillRect(402,52.4,26,7.2);
    for(const b of walls.concat(islandWalls)){c.fillStyle="#ab9e87";c.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d);}
  }
  function obstacles(){
    const buildings=walls.concat(islandWalls,[{x:150,z:646,w:8,d:5},{x:161,z:646,w:8,d:5},...[fruit,station].map(p=>({x:p.x,z:p.z+3.1,w:6.4,d:3.8}))]).map(b=>({...b,top:(b.z>414?height(b.x,b.z):islandFloor(b.x,b.z))+5,streetProp:true}));
    for(const b of sheds)buildings.push({...b,top:height(b.x,b.z)+b.h+.83,streetProp:true});
    buildings.push({x:packing.x,z:packing.z+1,w:1.48,d:.81,top:height(packing.x,packing.z+1)+1.51,streetProp:true});
    buildings.push({...tank,w:2.1,d:2.1,top:height(tank.x,tank.z)+4.44,streetProp:true});
    for(const p of citrusRows())buildings.push({...p,w:.25,d:.25,top:height(p.x,p.z)+2.6,streetProp:true});
    for(const s of signs)for(const side of [-1,1])buildings.push({...postAt(s,side),w:.19,d:.19,top:height(s.x,s.z)+boardTop,streetProp:true});
    for(const dx of [-2.5,2.5])for(const dz of [-1.88,1.88])buildings.push({x:52+dx,z:956.5+dz,w:.32,d:.32,top:BayRidgeWatch.deck,streetProp:true});
    return buildings.concat(BaySunfishArt.obstacles());
  }
  function treeContact(x,z,r,y){
    for(const [i,patch] of groves.entries()){
      if(Math.abs(x-patch[0])>patch[2]+r+1||Math.abs(z-patch[1])>patch[3]+r+1)continue;
      for(const t of trees(patch,i))if(Math.abs(x-t.x)<r+.23&&Math.abs(z-t.z)<r+.23&&(y==null||y<t.y+t.h))return true;
    }
    return false;
  }
  window.BayNorthCounty={roads,places,prison,island,jail,lookout,quarry,locals,errand,delivery,packing,packingApron,scaleTicket,pullOffs,turnoutDirections,turnoutStop,carryBox,get carrying(){return crate==="aboard";},get hasTicket(){return weighed;},trafficLoop,section,land,height,floor,sightFraction,islandLand,islandFloor,fitShoulder,subtractLane,world,printSigns,chart,chalkMap,lanePaint,obstacles,treeContact,roadsideClear};
})();
