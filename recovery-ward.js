/* Palm County's upstairs ward. The two patient doors open onto the stair landing. */
(() => {
  "use strict";
  const teal="#427979",ink="#294854",steel="#869b9b",white="#e8ece0",blue="#668b9f",brass="#cb9e62";
  const bays=[
    {x:3.67,z:5.24,number:"1",blanket:"#87a4aa"},
    {x:25.95,z:4.80,number:"21",blanket:"#719baa"},
    {x:25.95,z:14.94,number:"22",blanket:"#86988b"}
  ];
  const chairs=[{x:3.17,z:13.45},{x:3.17,z:14.58},{x:3.17,z:15.71}];
  const walls=[
    {x:16.6,z:10.6,w:1.60,d:2.66,top:1.12},
    {x:18.9,z:16.85,w:2.10,d:.72,top:1.05},
    ...chairs.map(p=>({...p,w:.70,d:.82,top:.95}))
  ];
  for(const b of bays){
    walls.push({x:b.x,z:b.z,w:1.24,d:2.34,top:.99});
    walls.push({x:b.x+.98,z:b.z-.82,w:.53,d:.57,top:1.14});
  }
  for(const z of [7.5,12.5]){
    walls.push({x:23.03,z,w:1.06,d:.16,top:3.18},{x:26.96,z,w:1.08,d:.16,top:3.18});
  }
  function clear(x,z,pad){
    return !walls.some(b=>Math.abs(x-b.x)<b.w/2+pad&&Math.abs(z-b.z)<b.d/2+pad);
  }
  function sign(g,x,y,z,yaw,w,label,size,background=ink,paint=white){
    const cs=Math.cos(yaw),sn=Math.sin(yaw);
    g.box(x,y,z,w,size*8.8,.07,background,yaw);
    BayCutArt.signText(g,label,size,paint,(u,v)=>[x-u*cs+.041*sn,y+v,z+u*sn+.041*cs]);
  }
  function floorStrip(g,x,z,w,d,paint,y=.012){
    g.quad([x-w/2,y,z-d/2],[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],paint);
  }
  function windowBay(g,z){
    // Sash windows face the bay. A sliver of the lighthouse is visible from room 21.
    const pane=(x,y,v,w,h,color)=>g.box(x,y,z+v,.025,h,w,color);
    pane(27.37,1.91,0,2.68,1.47,ink);pane(27.34,1.91,0,2.53,1.33,"#b5d9d6");
    pane(27.32,1.59,0,2.50,.52,"#87b4b3");pane(27.30,1.43,-.38,1.62,.18,"#779b90");
    if(z<10){pane(27.28,1.72,.6,.10,.36,"#ede2bc");pane(27.26,1.91,.6,.14,.08,"#aa6c59");}
    for(const v of [-1.22,0,1.22])pane(27.23,1.9,v,.06,1.34,white);
    pane(27.21,1.74,0,2.55,.05,white);
    for(const y of [2.39,2.48,2.57])pane(27.20,y,0,2.62,.055,"#b8beb0");
    g.box(27.20,1.19,z,.34,.09,2.81,white);
  }
  const doors=[
    {x:10,z:22.42,yaw:Math.PI,label:"DISCHARGE"},
    {x:27.42,z:10,yaw:-Math.PI/2,label:"STAIRS"}
  ];
  function doorway(g,door){
    const {x,z,yaw,label}=door,cs=Math.cos(yaw),sn=Math.sin(yaw);
    function board(u,y,n,w,h,d,color){
      g.box(x+u*cs+n*sn,y,z-u*sn+n*cs,w,h,d,color,yaw);
    }
    for(const s of [-1,1]){
      board(s*1.34,1.22,0,.13,2.45,.20,steel);
      board(s*1.45,1.27,-1.35,.15,2.56,2.7,"#bac8bb");
    }
    board(0,2.84,0,2.76,.80,.19,"#e8e3cf");board(0,2.41,.02,2.84,.15,.20,steel);
    board(0,2.57,-1.40,2.93,.12,3.00,"#c7ccbc");board(0,-.06,-1.40,2.93,.10,3,"#a5b1a6");
    if(label==="STAIRS"){
      board(0,1.27,-2.80,2.93,2.68,.14,"#92aba7");
      for(let i=0;i<5;i++){board(0,.033,-.32-i*.44,2.64,.06,.13,"#cbb78a");}
      board(1.29,.92,-1.35,.06,.06,2.64,teal);
    }else{
      // Daylight in the glazed vestibule beyond the inner pair of doors.
      board(0,1.26,-2.80,2.93,2.68,.14,"#c8dfd7");board(0,.71,-2.70,2.86,1.29,.06,"#8ba999");
      board(0,.46,-2.62,2.86,.90,.05,"#c3b89b");
      for(const u of [-1.34,0,1.34])board(u,1.26,-2.57,.065,2.54,.08,steel);
      board(0,.96,-2.55,2.73,.086,.10,steel);
    }
    sign(g,x+.14*sn,2.78,z+.14*cs,yaw,2.69,label,.052);
  }
  function doorLeaf(g,side){
    const col="#538782";
    g.box(0,.63,0,1.26,1.26,.085,col);g.box(0,2.15,0,1.26,.39,.085,col);
    for(const s of [-1,1])g.box(s*.52,1.60,0,.22,.72,.085,col);
    g.box(0,1.26,.016,.85,.062,.10,steel);g.box(0,1.95,.016,.85,.062,.10,steel);
    g.box(0,.93,.065,1.06,.068,.06,white);g.box(0,.27,.064,1.18,.39,.032,"#aab9b1");
    g.box(-side*.57,1.16,.04,.04,2.33,.04,ink);
  }
  function exitAt(r){
    const slide=r.doors;
    if(slide?.[0]>.65&&r.z>21.93&&Math.abs(r.x-10)<.94)return "discharge";
    if(slide?.[1]>.65&&r.x>26.95&&Math.abs(r.z-10)<.94)return "stairs";
    return "";
  }
  function chair(g,p){
    g.box(p.x,.44,p.z,.63,.14,.77,blue);
    g.box(p.x-.29,.72,p.z,.12,.56,.75,blue);
    for(const dz of [-.32,.32]){
      g.box(p.x,.24,p.z+dz,.58,.43,.06,steel);
      g.box(p.x,.66,p.z+dz,.53,.06,.07,ink);
    }
  }
  function coastPrint(g){
    // The waiting chairs face this old tile picture of Gull Light.
    const patch=(y,z,h,w,color,x=2.67)=>g.box(x,y,z,.028,h,w,color);
    patch(1.90,12.30,1.28,2.85,"#806e57",2.61);
    patch(1.90,12.30,1.17,2.74,"#e4d6ae",2.64);
    patch(1.94,12.30,.91,2.49,"#b6ccbd");patch(1.76,12.30,.53,2.49,"#689994",2.69);
    g.tri([2.71,1.49,11.08],[2.71,1.83,11.82],[2.71,1.49,13.53],"#567d73");
    patch(1.98,11.81,.48,.13,"#f4e6bb",2.73);patch(2.21,11.81,.10,.21,"#a65f4d",2.75);
    patch(1.70,12.88,.038,.49,"#c6d8bd",2.73);patch(1.64,12.62,.027,.30,"#c6d8bd",2.73);
  }
  function supplyWindow(g){
    // Cut the wall back to a counter. Cubbies and stacks of cotton sheets sit behind the opening.
    g.box(7.50,.52,10,.19,1.04,5,"#91aba2");g.box(7.50,2.84,10,.18,.72,5,"#e5e4d6");
    g.box(7.50,1.78,7.84,.18,1.50,.68,white);g.box(7.50,1.78,12.16,.18,1.50,.68,white);
    g.box(7.44,1.035,10,.60,.10,3.84,"#b2a281");g.box(7.50,1.77,10,.07,1.46,.055,steel);
    g.box(8.91,1.70,10,.12,1.78,4.26,"#718d86");
    for(const y of [1.18,1.76,2.27])g.box(8.74,y,10,.47,.06,4.12,white);
    for(const z of [8.24,9.52,10.80,11.84])g.box(8.74,1.73,z,.46,1.15,.050,white);
    for(const [i,z] of [8.83,10.16,11.37].entries()){
      for(let j=0;j<3;j++)g.box(8.69,1.25+j*.103,z,.37,.095,.68-j*.035,j===1?"#aac0b5":white);
      g.box(8.71,1.98,z,.36,.37,.63,i===1?"#ba9064":"#7eaaa5");
      g.box(8.51,1.98,z,.02,.105,.22,"#e6e3c7");
    }
    sign(g,7.38,2.72,10,-Math.PI/2,1.62,"LINEN",.057);
  }
  function stationWindow(g){
    // A wraparound window connects Pilar's public counter to the chart racks.
    g.box(20,.54,7.50,5,1.08,.18,"#749a93");g.box(20,2.86,7.5,5,.68,.18,white);
    g.box(17.50,.54,10,.18,1.08,5,"#749a93");g.box(17.50,2.86,10,.18,.68,5,white);
    for(const z of [7.54,10.62,12.43])g.box(17.50,1.79,z,.15,1.50,.13,steel);
    for(const x of [19.32,22.38])g.box(x,1.79,7.5,.11,1.50,.13,steel);
    g.box(20,1.07,7.58,5,.09,.52,"#c9bba2");g.box(17.56,1.07,10,.46,.09,5,"#c9bba2");
    g.box(20,-.05,10,5,.10,5,"#899b94");g.box(20,3.25,10,5,.12,5,"#e1e2d7");
    g.box(20,1.60,12.36,4.85,3.16,.12,"#c3cdc1");
    g.box(20.44,1.81,12.25,3.20,1.19,.10,teal);
    for(let i=0;i<6;i++){
      const x=19.19+i*.5;g.box(x,1.77+(i%2)*.065,12.16,.36,.65,.042,i%3===1?"#d1b277":"#e9e2c8");
      g.box(x,1.57,12.11,.42,.24,.075,"#91a6a0");
    }
    g.box(20.8,.57,10.85,2.1,1.13,.72,"#7d9993");g.box(20.8,1.17,10.85,2.15,.08,.80,"#d2c8ae");
    g.box(20.74,1.48,10.82,.64,.41,.085,ink);g.box(20.74,1.48,10.76,.53,.31,.025,"#92b3b4");
    sign(g,20,2.80,7.36,Math.PI,3.23,"NURSES",.072);
  }
  function shell(g){
    const boxes=(...args)=>g.box(...args);
    for(const [x,z,w,d] of [[15,5,25,5],[15,15,25,5],[5,10,5,5],[15,10,5,5],[25,10,5,5],[10,20,5,5]]){
      boxes(x,-.06,z,w,.12,d,"#c1c6b8");boxes(x,3.26,z,w,.12,d,"#e0dfce");
    }
    function wall(x,z,w,d){
      boxes(x,1.60,z,w,3.20,d,"#e8e3cf");
      boxes(x,.52,z,w+.026,1.04,d+.026,"#a5bcb3");
      boxes(x,.12,z,w+.06,.24,d+.06,"#768e89");
      boxes(x,1.03,z,w+.09,.083,d+.09,"#71938d");
    }
    wall(2.50,10,.14,15.1);wall(27.50,5.60,.14,6.20);wall(27.50,14.40,.14,6.20);wall(15,2.50,25,.14);
    wall(5,17.5,5,.14);wall(20,17.5,15,.14);
    wall(7.50,20,.14,5);wall(12.50,20,.14,5);wall(8.10,22.5,1.20,.14);wall(11.90,22.5,1.20,.14);
    for(const x of [10,20]){
      if(x===10)wall(x,7.5,5,.14);
      wall(x,12.5,5,.14);wall(x+2.5,10,.14,5);
    }
    supplyWindow(g);stationWindow(g);coastPrint(g);
    // Seams between ceiling panels and a few air returns give the long hall a human scale.
    for(const x of [5,15,25])for(const z of [5,7.5,10,12.5,15]){
      boxes(x,3.192,z,4.96,.014,.031,"#c0c6b9");
    }
    for(const z of [5,15])for(const x of [5,7.5,10,12.5,15,17.5,20,22.5,25]){
      boxes(x,3.191,z,.032,.015,4.96,"#c0c6b9");
    }
    for(const [x,z] of [[5.85,8.75],[13.9,4.03],[23.8,15.98]]){
      boxes(x,3.163,z,.66,.055,.45,"#9ca8a3");
      for(let j=-2;j<=2;j++)boxes(x,3.125,z+j*.065,.53,.014,.027,"#657c7b");
    }
    // The green linoleum inlay leads from recovery around the corner to discharge.
    for(const [x,z,w,d] of [[5.9,10.1,.21,10.4],[7.87,15.2,4.15,.21],[9.85,18.55,.21,6.5]])
      floorStrip(g,x,z,w,d,"#65948c");
    for(const [x,z] of [[5,5],[5,11.5],[10.3,5],[15,5],[20,5],[25,5],[15,10],[25,10],[5,15],[10,15],[17,15],[25,15],[10,20]]){
      boxes(x,3.17,z,1.32,.065,.67,"#889b97");
      g.quad([x-.60,3.13,z-.27],[x+.60,3.13,z-.27],[x+.60,3.13,z+.27],[x-.60,3.13,z+.27],"#fff8dd");
      boxes(x,3.10,z,.04,.023,.55,"#b6c0b1");
    }
    for(const door of doors)doorway(g,door);
    // Discharge paperwork and the hand-rub dispenser at the inner threshold.
    boxes(7.64,1.58,19.40,.12,.89,1.18,"#846f56");
    for(let i=0;i<2;i++){
      boxes(7.72,1.59,19.13+i*.51,.028,.63,.36,white);
      boxes(7.75,1.86,19.13+i*.51,.030,.061,.21,steel);
      for(let j=0;j<3;j++)boxes(7.747,1.67-j*.088,19.13+i*.51,.021,.014,.24,"#83938b");
    }
    boxes(11.72,1.31,22.34,.24,.42,.16,white);boxes(11.72,1.29,22.24,.13,.16,.033,teal);
    boxes(11.72,1.05,22.19,.27,.05,.24,steel);
    sign(g,5,2.06,17.36,Math.PI,3.50,"DISCHARGE",.064);
    g.box(6.39,2.06,17.305,.25,.05,.022,white);
    g.tri([6.49,2.17,17.29],[6.62,2.06,17.29],[6.49,1.95,17.29],white);
    for(const [z,yaw,num] of [[7.5,0,"21"],[12.5,Math.PI,"22"]]){
      wall(23.03,z,1.06,.16);wall(26.96,z,1.08,.16);
      boxes(25,2.88,z,3.5,.66,.16,"#e8e3cf");
      for(const x of [23.58,26.39])boxes(x,1.26,z,.095,2.52,.22,teal);
      boxes(25,2.55,z,2.91,.095,.22,teal);
      sign(g,25,2.90,z+Math.cos(yaw)*.13,yaw,1.60,"ROOM "+num,.046);
      sign(g,26.95,1.75,z+Math.cos(yaw)*.12,yaw,.70,num,.068,blue);
    }
    windowBay(g,4.88);windowBay(g,15.16);
    for(const p of chairs)chair(g,p);
    sign(g,10,2.09,7.36,Math.PI,2.50,"LINEN",.057);
    sign(g,15,2.18,2.66,0,2.88,"RECOVERY",.052);
    for(const x of [14.3,15.7])boxes(x,2.98,12.28,.032,.45,.032,steel);
    sign(g,15,2.64,12.28,0,2.33,"BELONGINGS",.045);
    BayWardEffects.furniture(g);
    // The side facing the corridor is a charting station. Pilar keeps the property shelf at the other end.
    boxes(16.84,1.33,10.85,.082,.43,.61,"#475659");boxes(16.79,1.33,10.85,.025,.34,.52,"#97b9bc");
    boxes(16.88,1.13,10.85,.085,.20,.08,steel);boxes(16.50,1.061,10.85,.31,.035,.57,ink);
    boxes(18.9,.51,16.85,2.02,.91,.68,"#839c96");boxes(18.9,.99,16.85,2.10,.08,.72,white);
    for(const x of [18.33,18.89,19.45])boxes(x,.69,16.487,.26,.033,.04,steel);
    boxes(18.57,1.05,16.85,.53,.047,.39,"#738782");boxes(18.57,1.07,16.85,.39,.035,.27,white);
    g.pole([18.57,1.07,17.04],[18.57,1.32,17.04],.025,steel);g.pole([18.57,1.32,17.04],[18.57,1.32,16.89],.025,steel);
    for(let i=0;i<3;i++)boxes(19.37,1.08+i*.084,16.86,.57,.076,.34,i===1?"#b2c6c0":white);
  }
  function bedside(g,b,i){
    const x=b.x,z=b.z;
    const box=(u,y,v,w,h,d,c)=>g.box(x+u,y,z+v,w,h,d,c);
    // Wheeled chassis, raised side rails, pillow and a turned-down blanket.
    box(0,.28,0,.77,.12,1.70,steel);box(0,.46,0,.30,.37,1.24,"#718784");
    for(const u of [-.43,.43])for(const v of [-.77,.77])box(u,.13,v,.14,.22,.20,ink);
    box(0,.59,0,1.16,.13,2.22,steel);box(0,.72,0,1.13,.18,2.18,"#ede9d9");
    box(0,.91,-.76,.86,.19,.43,white);box(0,.84,.36,1.16,.12,1.38,b.blanket);box(0,.91,-.24,1.14,.05,.19,"#ccd9cc");
    for(const u of [-.62,.62]){
      box(u,.99,.15,.054,.065,1.38,steel);
      for(const v of [-.46,.74])box(u,.83,v,.055,.32,.055,steel);
    }
    box(0,.79,1.12,1.19,.42,.078,"#78948e");box(0,.95,1.17,1.10,.055,.045,white);
    box(0,1.03,-1.13,1.20,.61,.08,teal);
    box(.98,.53,-.82,.46,.84,.53,"#b69d79");box(.98,.99,-.82,.53,.075,.59,white);
    if(i===2){
      box(.98,1.14,-.80,.35,.22,.14,"#596f71");box(.91,1.14,-.72,.14,.15,.02,"#33494d");
      g.pole([x+1.08,1.23,z-.81],[x+1.14,1.49,z-.80],.009,steel,4);
    }else{
      g.cyl(x+1.02,1.13,z-.78,.083,.065,.19,8,i===1?"#bd7e64":"#cad9d5");box(.85,1.04,-.87,.16,.025,.20,"#a47258");
    }
    // Monitor and drip stand stay inside the bed bay's head-end footprint.
    box(-.38,1.19,-1.12,.075,.62,.075,steel);box(-.34,1.56,-1.10,.62,.44,.092,ink);
    box(-.34,1.56,-1.044,.53,.35,.025,"#193b40");
    const trace=[[-.57,1.56],[-.47,1.56],[-.44,1.59],[-.41,1.49],[-.37,1.66],[-.34,1.54],[-.29,1.56],[-.14,1.56]];
    for(let j=1;j<trace.length;j++)g.pole([x+trace[j-1][0],trace[j-1][1],z-1.02],[x+trace[j][0],trace[j][1],z-1.02],.011,"#93e5aa",4);
    box(.52,1.18,-1.08,.046,2.24,.046,steel);box(.43,2.28,-1.08,.25,.038,.037,steel);
    box(.34,2.08,-1.08,.151,.30,.08,"#d4e5de");box(.34,1.95,-1.08,.13,.06,.086,"#a2c7c4");
    g.pole([x+.34,1.92,z-1.08],[x+.43,1.03,z-.61],.011,"#96aca9",4);
    // A drawn-back privacy curtain. The bedside opening stays clear on the aisle side.
    const side=i?1:-1;
    box(side*.75,2.86,0,.044,.047,2.36,steel);
    for(let j=0;j<7;j++){
      const v=-1.05+j*.14,u=side*(.74+.052*(j%2));
      box(u,1.72,v,.055,1.79,.147,j%2?"#8ab7b5":"#6e9da0");
      box(u,2.67,v,.045,.20,.145,j%2?"#c4d9cf":"#abc6c1");box(u,2.79,v,.028,.15,.025,steel);
    }
    if(i===2)sign(g,27.36,1.93,13.08,-Math.PI/2,.96,"22",.070,teal);
    else sign(g,x,1.98,2.64,0,1.28,i?"WARD 21":"BAY 1",.040,teal);
  }
  const checks=[
    {x:5.9,z:7.04,wait:4.5,yaw:-2.26},{x:5.95,z:5.98},
    {x:14.45,z:5.98},{x:14.60,z:9.15,wait:2.8,yaw:1.0},{x:14.65,z:5.94},
    {x:24.06,z:5.95,wait:4.8,yaw:2.12},{x:24.56,z:10.1},
    {x:24.05,z:14.77,wait:4.8,yaw:1.58},{x:15,z:15.36},{x:5.75,z:15.36}
  ];
  function nurse(){
    return {...checks[0],y:0,name:"Nurse Noemí",role:"local",colors:["#936954","#658b9d","#476271"],streetPost:true,
      round:0,stride:0,waiting:checks[0].wait};
  }
  function shift(r,n,dt){
    if(n.down)return;
    if(n.talking>0){n.talking-=dt;n.yaw=Math.atan2(r.x-n.x,r.z-n.z);return;}
    if(n.waiting>0){n.waiting-=dt;return;}
    const next=(n.round+1)%checks.length,p=checks[next],dx=p.x-n.x,dz=p.z-n.z,d=Math.hypot(dx,dz),step=Math.min(d,1.25*dt);
    if(d>.001){
      n.x+=dx/d*step;n.z+=dz/d*step;n.yaw=Math.atan2(dx,dz);n.stride+=step*4.7;
    }
    if(d<=step){n.round=next;n.waiting=p.wait||0;if(Number.isFinite(p.yaw))n.yaw=p.yaw;}
  }
  function step(r,people,dt,cue){
    shift(r,people.at(-1),dt);
    const slide=r.doors||(r.doors=[0,0]);
    for(let i=0;i<doors.length;i++){
      const d=doors[i],open=Math.hypot(r.x-d.x,r.z-d.z)<(slide[i]>0?3.7:3.35);
      slide[i]=Math.max(0,Math.min(1,slide[i]+dt*(open?2.4:-1.65)));
    }
    const before=r.wardClock||0,now=r.wardClock=before+dt;
    for(let i=1;i<bays.length;i++){
      const a=people[i],period=i===1?1.08:1.16;
      if(!cue||a.down||Math.floor(now/period)===Math.floor(before/period))continue;
      const b=bays[i],d=Math.hypot(r.x-b.x,r.z-b.z);
      if(d<4.5)cue("ward-monitor",{distance:d});
    }
  }
  function greet(r,n){
    n.talking=3.2;
    if(r.x>20&&r.inpatients?.[r.z>12?1:0]?.rounds)return r.inpatients[r.z>12?1:0].rounds;
    if(r.z>12&&r.x>20)return "If Luís turns that radio up, we’ll hear the ballgame from the desk.";
    if(r.x>20)return "Odessa likes the blind up. Says she can tell the shift change by the ice truck.";
    return "Pilar has your things at the green desk. Follow the stripe past the blue chairs for discharge.";
  }
  function patient(g,colors){
    const [skin,shirt]=colors,hair="#59453d";
    // A patient propped on pillows with their hands resting over the top sheet.
    g.box(0,.94,.15,.56,.21,.57,shirt);
    g.box(0,1.10,-.09,.50,.27,.29,shirt);g.box(0,1.25,-.14,.15,.13,.14,skin);
    g.box(0,1.42,-.19,.26,.29,.25,skin);g.box(0,1.57,-.20,.27,.09,.25,hair);
    g.box(0,1.46,-.315,.25,.16,.065,hair);g.box(0,1.43,-.05,.065,.055,.045,skin);
    for(const s of [-1,1]){
      g.box(s*.067,1.47,-.057,.033,.019,.018,"#493e39");
      g.pole([s*.22,1.14,-.08],[s*.28,1.00,.07],.071,shirt,5);
      g.pole([s*.28,1.00,.07],[s*.14,.99,.23],.049,skin,5);
    }
  }
  function draw(view,model,r,t,people){
    model("ward/shell",shell);view.draw("ward/shell");
    for(const [i,door] of doors.entries())for(const side of [-1,1]){
      const key="ward/door-"+side,offset=side*(.64+1.12*(r.doors?.[i]||0));
      model(key,g=>doorLeaf(g,side));
      view.draw(key,door.x+offset*Math.cos(door.yaw),0,door.z-offset*Math.sin(door.yaw),door.yaw);
    }
    for(const [i,b] of bays.entries()){
      const key="ward/bed-"+b.number;model(key,g=>bedside(g,b,i));view.draw(key);
      if(i){
        const a=people[i],skin="ward/patient/"+a.colors.join("");
        const item=r.inpatients?.[i-1]?.item;
        if(item){
          const prop=BayRescueCrew.patientItem(model,item);
          if(item==="seedlings")view.draw(prop,27.16,1.24,b.z-.08,Math.PI/2);
          else view.draw(prop,b.x-.38,.022,b.z+1.03,item==="deck"?1.2:.16);
        }
        model(skin,g=>patient(g,a.colors));
        if(!a.down){
          view.draw(skin,a.x,.009*Math.sin(t*1.52+i),a.z);
          if((r.wardClock||0)%(i===1?1.08:1.16)<.14){
            model("ward/pulse",g=>g.box(0,0,0,.055,.055,.021,"#c4f3a3"));
            view.draw("ward/pulse",b.x-.13,1.67,b.z-1.02);
          }
        }
      }
    }
    for(const a of people){
      if(a.bed&&!a.down)continue;
      const rounds=a.round!==undefined,walking=rounds&&!a.down&&a.waiting<=0&&!(a.talking>0);
      const phase=walking?Math.floor(a.stride*8/(2*Math.PI))%8:0,reading=!a.down&&!walking&&!(a.talking>0);
      const colors=a.colors||BayWardEffects.nurseColors,key="ward/person/"+colors.join("")+"/"+(reading?"chart":phase);
      model(key,g=>{
        buildBayPerson(g,...colors,phase*Math.PI/4,"local",reading?2:0,undefined,{distant:true,moving:walking});
        if(!a.bed){g.box(-.106,1.35,.128,.076,.104,.018,white);g.box(-.106,1.38,.141,.060,.016,.013,blue);}
        if(reading&&!a.bed){g.box(0,1.18,.245,.28,.042,.21,"#907259");g.box(0,1.205,.24,.24,.01,.18,"#dedbc7");}
      });
      view.draw(key,a.x,a.down?.17:0,a.z,a.yaw,a.down?1.49:0);
    }
  }
  function map(c,r){
    c.save();c.translate(.5,.5);c.scale(.2,.2);
    const rect=(x,z,w,d,color)=>{c.fillStyle=color;c.fillRect(x-w/2,z-d/2,w,d);};
    const label=(s,x,z,h=.56)=>{c.save();c.translate(x,z);c.scale(1,-1);c.fillStyle=ink;c.textAlign="center";c.font="bold "+h+"px sans-serif";c.fillText(s,0,0);c.restore();};
    rect(5,5,5,5,"#d8dacf");rect(25,5,5,5,"#d3e3da");rect(25,15,5,5,"#d3e3da");rect(10,20,5,5,"#c5d4cb");
    for(const [x,z,w,d] of [[5.9,10.1,.21,10.4],[7.87,15.2,4.15,.21],[9.85,18.55,.21,6.5]])rect(x,z,w,d,"#65948c");
    for(const p of chairs){rect(p.x,p.z,.66,.80,blue);rect(p.x-.28,p.z,.12,.79,ink);}
    for(const [i,b] of bays.entries()){
      rect(b.x,b.z,1.22,2.26,steel);rect(b.x,b.z,1.08,2.10,white);
      rect(b.x,b.z+.33,1.08,1.25,b.blanket);rect(b.x+.98,b.z-.82,.50,.55,brass);
      rect(b.x+(i?.75:-.75),b.z-.68,.13,.93,teal);
    }
    for(const z of [7.5,12.5]){rect(23.03,z,1.06,.16,teal);rect(26.96,z,1.08,.16,teal);}
    rect(16.60,10.6,1.6,2.65,teal);rect(18.9,16.85,2.1,.72,white);
    for(const side of [-1,1]){
      rect(10+side*(.64+1.12*(r.doors?.[0]||0)),22.29,1.26,.21,teal);
      rect(27.29,10+side*(.64+1.12*(r.doors?.[1]||0)),.21,1.26,teal);
    }
    rect(8.14,10,1.18,4.16,"#8faaa0");rect(20,10,4.87,4.82,"#91a49c");
    rect(17.60,10,.38,4.9,teal);rect(20,7.57,4.9,.33,teal);rect(20.45,12.15,3.2,.25,white);
    label("RECOVERY",7.7,4.1);label("NURSES",20,10,.58);label("21",24,3.3);label("22",24,16.8);
    label("STAIRS",25,11.55,.46);label("DISCHARGE",10,21.6,.48);c.restore();
  }
  window.BayRecoveryWard={bays,walls,clear,nurse,step,greet,exitAt,draw,map};
})();
