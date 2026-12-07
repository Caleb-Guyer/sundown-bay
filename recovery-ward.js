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
  const floorAreas=[[15,5,25,5],[15,15,25,5],[5,10,5,5],[15,10,5,5],[25,10,5,5],[10,20,5,5]];
  const trolley={x:6.98,z:10.45,w:.75,d:1.24,top:1.48};
  const vitals={x:4.38,z:7.73,w:.53,d:.56,top:1.63};
  const wheelStand={x:3.43,z:16.85,w:1.02,d:.83,top:1.12};
  const visitingChairs=[{x:23.04,z:3.28},{x:23.04,z:16.75}];
  const washRooms=[[2.50,2.50,1],[17.50,12.50,-1]];
  const walls=[
    {x:16.6,z:10.6,w:1.60,d:2.66,top:1.12},
    {x:18.9,z:16.85,w:2.10,d:.72,top:1.05},
    trolley,vitals,wheelStand,{x:12.13,z:18.93,w:.48,d:.77,top:1.10},
    ...chairs.concat(visitingChairs).map(p=>({...p,w:.70,d:.82,top:.95}))
  ];
  for(const b of bays){
    walls.push({x:b.x,z:b.z,w:1.24,d:2.34,top:.99});
    walls.push({x:b.x,z:b.z-1.32,w:1.58,d:.21,top:1.98});
    walls.push({x:b.x+.98,z:b.z-.82,w:.53,d:.57,top:1.14});
  }
  for(const z of [7.5,12.5]){
    walls.push({x:23.03,z,w:1.06,d:.16,top:3.18},{x:26.96,z,w:1.08,d:.16,top:3.18});
  }
  function clear(x,z,pad,slide){
    if(z>dischargeDoor.z-pad-.045&&!fitsDoor(dischargeDoor,x-dischargeDoor.x,slide?.[0],pad))return false;
    if(x>stairDoor.x-pad-.045&&!fitsDoor(stairDoor,z-stairDoor.z,slide?.[1],pad))return false;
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
  function flooring(g){
    const hall=["#c6c5af","#c0c3af","#c8c8b6","#c1c5b3"],room=["#b8c9c4","#b2c4be","#c0cec7","#b4c5bf"];
    for(const [x,z,w,d] of floorAreas){
      for(let u=x-w/2+.625;u<x+w/2;u+=1.25)for(let v=z-d/2+.625;v<z+d/2;v+=1.25){
        const ward=u>22.5&&(v<7.5||v>12.5)||u<5&&v<7.5;
        const shade=(Math.floor(u/1.25)+Math.floor(v/1.25)*3)&3;
        floorStrip(g,u,v,1.25,1.25,(ward?room:hall)[shade],.002);
      }
    }
    // Insets surround the bed spaces, just like the intake floor one storey down.
    for(const [x,z,w,d] of [[4.38,6.99,3.66,.095],[6.16,4.75,.095,4.55],[22.79,5,.10,4.85],[22.79,15,.10,4.85],[25,2.83,4.6,.09],[25,17.17,4.6,.09]])
      floorStrip(g,x,z,w,d,"#739e9c",.006);
    for(const [x,z,w,d] of [[5.9,10.1,.21,10.4],[7.87,15.2,4.15,.21],[9.85,18.55,.21,6.5]])floorStrip(g,x,z,w,d,"#548781");
    for(const [x,z,w,d] of [[6.9,10.43,.93,1.34],[3.4,16.85,1.11,.93],[3.15,14.59,.80,3.21],[16.57,10.65,1.81,2.89]])
      floorStrip(g,x,z,w,d,"#a4ab97",.005);
    // Window light breaks across the frame and the bed. Baked faces keep it free of per-frame shadows.
    for(const z of [4.88,15.16]){
      const pane=(a,b,paint)=>g.quad([27.19,.008,z+a],[27.19,.008,z+b],[23.74,.008,z+b+.76],[23.74,.008,z+a+.76],paint);
      pane(-1.16,-.054,"#d6d6bf");pane(.041,1.16,"#d8d8c1");
    }
    for(const b of bays)floorStrip(g,b.x+.07,b.z+.06,1.40,2.52,"#a2ada0",.012);
  }
  function windowBay(g,z){
    // Sash windows face the bay. A sliver of the lighthouse is visible from room 21.
    const pane=(x,y,v,w,h,color)=>g.box(x,y,z+v,.025,h,w,color);
    pane(27.37,1.91,0,2.68,1.47,ink);pane(27.34,1.91,0,2.53,1.33,"#b5d9d6");
    pane(27.32,1.59,0,2.50,.52,"#87b4b3");pane(27.30,1.43,-.38,1.62,.18,"#779b90");
    if(z<10){pane(27.28,1.72,.6,.10,.36,"#ede2bc");pane(27.26,1.91,.6,.14,.08,"#aa6c59");}
    for(const v of [-1.22,0,1.22])pane(27.23,1.9,v,.06,1.34,white);
    pane(27.21,1.74,0,2.55,.05,white);
    const blindBase=z<10?2.39:2.03;
    for(let y=blindBase;y<2.61;y+=.09)pane(27.20,y,0,2.62,.055,"#b8beb0");
    pane(27.18,2.10,1.22,.018,.91,"#988e73");pane(27.17,1.62,1.22,.042,.08,"#ad8962");
    g.box(27.20,1.19,z,.34,.09,2.81,white);
  }
  function backWindow(g,x,z,side){
    const pane=(u,y,n,w,h,d,c)=>g.box(x+u,y,z+n*side,w,h,d,c);
    pane(0,1.95,0,2.58,1.54,.08,"#708784");pane(0,1.95,.05,2.47,1.42,.035,"#bddbd5");
    pane(0,1.72,.08,2.44,.67,.022,"#a5c7ca");pane(0,1.52,.10,2.44,.35,.018,"#91afa5");
    const plane=(u,y,n)=>[x+u,y,z+n*side];
    g.tri(plane(-1.20,1.60,.12),plane(-.48,1.85,.12),plane(.59,1.60,.12),"#7d9e92");
    for(const [u,h,w] of [[-.78,.20,.25],[-.45,.12,.51],[.29,.20,.58],[.70,.33,.21]])
      pane(u,1.55+h/2,.142,w,h,.016,"#bbab8f");
    pane(0,1.45,.145,2.44,.20,.018,"#829c8e");
    pane(0,1.22,.20,2.68,.10,.30,white);
    pane(0,1.93,.18,.063,1.43,.09,white);pane(0,1.79,.19,2.51,.048,.085,white);
    for(let i=0;i<3;i++)pane(0,2.37+i*.105,.235,2.55,.068,.125,"#c9c5ab");
  }
  const dischargeDoor={x:10,z:22.42,yaw:Math.PI,label:"DISCHARGE",halfWidth:1.275};
  const stairDoor={x:27.42,z:10,yaw:-Math.PI/2,label:"STAIRS",halfWidth:.83};
  const doors=[dischargeDoor,stairDoor];
  function leafOffset(door,open){return (.64+1.265*(open||0))*door.halfWidth/1.275;}
  function fitsDoor(door,lateral,open,pad){
    const gap=leafOffset(door,open)-.63*door.halfWidth/1.275;
    // The landing uses the outdoor avatar's shoulder width on both faces of the connector.
    return Math.abs(lateral)+(door===stairDoor?Math.max(.36,pad):pad)<=gap+.000001;
  }
  function linedUp(r,stairs){
    return stairs?fitsDoor(stairDoor,r.z-stairDoor.z,1,.23):fitsDoor(dischargeDoor,r.x-dischargeDoor.x,1,.23);
  }
  function doorway(g,door){
    const {x,z,yaw,label}=door,cs=Math.cos(yaw),sn=Math.sin(yaw);
    function board(u,y,n,w,h,d,color){
      const scale=door.halfWidth/1.275;u*=scale;w*=scale;
      g.box(x+u*cs+n*sn,y,z-u*sn+n*cs,w,h,d,color,yaw);
    }
    for(const s of [-1,1]){
      board(s*1.34,1.22,0,.13,2.45,.20,steel);
      board(s*1.45,1.27,-1.35,.15,2.56,2.7,"#bac8bb");
    }
    board(0,2.84,0,2.76,.80,.19,"#e8e3cf");board(0,2.41,.02,2.84,.15,.20,steel);
    board(0,2.57,-1.40,2.93,.12,3.00,"#c7ccbc");board(0,-.06,-1.40,2.93,.10,3,"#a5b1a6");
    if(label==="STAIRS"){
      for(const s of [-1,1]){
        const width=1.32-door.halfWidth;
        g.box(x,1.60,z+s*(door.halfWidth+width/2),.16,3.20,width,"#e8e3cf");
        g.box(x-.015,.52,z+s*(door.halfWidth+width/2),.17,1.04,width,"#a5bcb3");
      }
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
  function doorLeaf(mesh,side,door){
    const scale=door.halfWidth/1.275;
    const g={box:(x,y,z,w,h,d,c)=>mesh.box(x*scale,y,z,w*scale,h,d,c)};
    const col="#538782";
    g.box(0,.63,0,1.26,1.26,.085,col);g.box(0,2.15,0,1.26,.39,.085,col);
    for(const s of [-1,1])g.box(s*.52,1.60,0,.22,.72,.085,col);
    g.box(0,1.26,.016,.85,.062,.10,steel);g.box(0,1.95,.016,.85,.062,.10,steel);
    g.box(0,.93,.065,1.06,.068,.06,white);g.box(0,.27,.064,1.18,.39,.032,"#aab9b1");
    g.box(-side*.57,1.16,.04,.04,2.33,.04,ink);
  }
  function exitAt(r,x,z,pad){
    if(z>r.z+.000001&&z+pad+.045>=dischargeDoor.z&&fitsDoor(dischargeDoor,x-dischargeDoor.x,r.doors?.[0],pad))return "discharge";
    if(x>r.x+.000001&&x+pad+.045>=stairDoor.x&&fitsDoor(stairDoor,z-stairDoor.z,r.doors?.[1],pad))return "stairs";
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
  function telemetry(g,x,y,z,yaw,width){
    // The trace and readout are painted strips on one face, down to the small Street resolution.
    const cs=Math.cos(yaw),sn=Math.sin(yaw);
    const p=(u,v,n=.069)=>[x-width*u*cs+n*sn,y+width*v,z+width*u*sn+n*cs];
    const band=(u,v,w,h,paint)=>g.quad(p(u,v),p(u+w,v),p(u+w,v+h),p(u,v+h),paint);
    g.box(x,y,z,width,width*.67,.09,"#dddcc8",yaw);
    const center=p(0,.012,.049);
    g.box(...center,width*.90,width*.51,.023,"#123e46",yaw);
    const trace=[[-.40,.07],[-.28,.07],[-.23,.11],[-.19,.04],[-.15,.20],[-.11,-.02],[-.06,.07],[.12,.07]];
    for(let i=1;i<trace.length;i++){
      const [u,v]=trace[i-1],[u2,v2]=trace[i];
      g.quad(p(u,v-.014),p(u2,v2-.014),p(u2,v2+.014),p(u,v+.014),"#a2f2a2");
    }
    band(-.39,-.12,.49,.021,"#e2bb76");
    const label=(u,v)=>p(.28+u,.06+v);
    BayCutArt.signText(g,"72",.035,"#d1efad",label);
    band(.24,-.14,.13,.027,"#a5d2d4");
  }
  function vitalsCart(g){
    const {x,z}=vitals;
    // Roll stand, cuff basket and coiled hose below the portrait screen.
    const box=(u,h,v,w,t,d,c)=>g.box(x+u,h,z+v,w,t,d,c);
    for(const s of [-1,1]){
      box(0,.18,s*.17,.49,.06,.06,steel);
      for(const u of [-.20,.20])box(u,.10,s*.17,.083,.13,.11,ink);
    }
    box(0,.64,0,.067,1.04,.07,steel);box(0,.19,0,.09,.07,.40,steel);
    box(0,.75,.026,.37,.20,.22,"#8daca9");box(.02,.85,.006,.22,.12,.15,"#495e65");
    for(const side of [-1,1])g.pole([x+.10,.87,z-.19],[x+.16+side*.046,.52,z-.16],.014,ink,4);
    box(.15,.51,-.16,.11,.035,.034,ink);
    telemetry(g,x,1.36,z,Math.PI-.24,.70);
  }
  function observationRoom(g){
    const b=(...args)=>g.box(...args);
    // Glazing wraps the corner, giving the recovery bays and the staff corridor sightlines.
    b(10,.27,7.5,5,.54,.13,"#79958e");b(7.5,.27,10,.13,.54,5,"#79958e");
    b(10,.55,7.5,5,.065,.18,steel);b(7.5,.55,10,.18,.065,5,steel);
    b(10,2.93,7.5,5,.54,.15,"#d6dbce");b(7.5,2.93,10,.15,.54,5,"#d6dbce");
    for(const [x,z] of [[7.50,7.50],[10.62,7.50],[12.41,7.50],[7.50,10.48],[7.50,12.41]])b(x,1.62,z,.075,2.10,.075,"#587979");
    // Short ceramic frosting marks on the glazing stop below the view of the bed.
    for(const x of [7.95,9.5,11.23])b(x,.77,7.49,.39,.034,.022,"#c1dbd3");
    for(const z of [8.14,9.79,11.54])b(7.49,.77,z,.022,.034,.39,"#c1dbd3");
    b(10,-.05,10,5,.1,5,"#85a4a1");b(10,3.25,10,5,.12,5,"#dfe4d9");
    floorStrip(g,9.62,9.29,3.38,1.87,"#739792");
    // An empty stretcher, ready for the next patient, with folded transfer linen.
    for(const x of [8.82,10.49])for(const z of [8.99,9.66])b(x,.15,z,.20,.22,.135,ink);
    b(9.65,.30,9.33,2.02,.13,.76,steel);b(9.65,.55,9.33,.47,.39,.40,"#557e7b");
    b(9.65,.77,9.33,2.53,.13,.99,"#768c8e");b(9.65,.90,9.33,2.46,.15,.92,"#e8e6d3");
    b(9.30,1.001,9.33,1.46,.069,.94,"#8db7af");b(10.52,1.06,9.33,.48,.17,.72,white);
    b(9.51,1.06,9.34,.46,.067,.80,"#f6ebd3");
    for(const z of [8.83,9.83]){
      b(9.81,1.15,z,1.20,.055,.044,steel);
      for(const x of [9.25,10.37])b(x,1.01,z,.045,.27,.044,steel);
    }
    b(8.43,.96,9.33,.071,.41,.97,"#62928e");
    // The articulated exam lamp tilts toward the head of the stretcher.
    b(9.3,3.14,9.27,.32,.12,.30,white);b(9.3,2.86,9.27,.10,.52,.09,steel);
    g.pole([9.30,2.63,9.27],[10.09,2.42,9.20],.047,"#9aa8a2",5);
    g.pole([10.09,2.42,9.20],[9.84,2.22,9.18],.042,steel,5);
    const lamp=(u,v,depth)=>[9.86+u,2.15+v*.60-depth*.80,9.17-v*.80-depth*.60];
    const rim=(i,r,d)=>lamp(Math.cos(i*Math.PI/4)*r,Math.sin(i*Math.PI/4)*r,d);
    for(let i=0;i<8;i++){
      g.quad(rim(i,.28,-.08),rim(i+1,.28,-.08),rim(i+1,.36,.03),rim(i,.36,.03),"#859d99");
      g.tri(rim(i,.36,.032),rim(i+1,.36,.032),lamp(0,0,.032),"#e2e2ce");
    }
    for(const [u,v] of [[-.145,-.10],[.14,-.10],[0,.13]]){
      g.quad(lamp(u-.05,v-.08,.039),lamp(u+.08,v-.055,.039),lamp(u+.052,v+.074,.039),lamp(u-.08,v+.048,.039),"#fff2c3");
    }
    // Wall services, the sealed linen press and staff door lead to the nurses' corridor.
    b(11.60,1.05,10.93,.85,2.07,.57,"#88a29c");b(11.60,1.10,10.62,.62,1.48,.041,"#c9d9ce");
    for(let i=0;i<4;i++)b(11.60,.72+i*.24,10.585,.55,.16,.033,i%2?"#91b4a9":"#e6e3ce");
    b(11.18,1.66,12.32,2.10,.45,.10,"#648786");telemetry(g,10.69,1.85,12.19,Math.PI,.82);
    b(9.24,1.21,12.61,1.30,2.42,.13,"#70928c");b(9.24,1.73,12.69,.63,.61,.036,"#a7c8c4");
    b(9.24,.94,12.69,1.09,.072,.05,white);b(9.24,.27,12.69,1.15,.34,.037,steel);
    sign(g,9.50,2.89,7.39,Math.PI,2.48,"OBSERVATION",.047);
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
  function emergencyCart(g){
    const {x,z}=trolley;
    const b=(u,y,v,w,h,d,c)=>g.box(x+u,y,z+v,w,h,d,c);
    const face=(u,v)=>[x-.379,v,z-u];
    for(const u of [-.23,.24])for(const v of [-.46,.46])b(u,.13,v,.13,.21,.15,ink);
    b(0,.27,0,.72,.11,1.20,steel);b(0,.68,0,.66,.72,1.13,"#b44f40");
    for(let i=0;i<4;i++){
      const y=.40+i*.163;
      b(-.34,y,0,.040,.146,1.045,i===3?"#b75542":"#a64739");
      b(-.372,y+.026,0,.044,.024,.42,"#dbcdba");b(-.362,y-.014,.38,.014,.063,.17,"#f0ddb8");
    }
    b(0,1.055,0,.76,.075,1.24,"#e6dfcc");b(.30,1.12,0,.04,.12,1.18,steel);
    b(.04,1.19,-.15,.34,.23,.48,"#dfc388");b(-.02,1.34,-.15,.30,.33,.41,"#bfa171");
    b(-.177,1.35,-.15,.028,.23,.30,ink);b(-.194,1.36,-.15,.012,.15,.23,"#6da4a1");
    b(.03,1.45,-.15,.14,.12,.29,"#dcc38c");b(-.04,1.115,.31,.36,.045,.30,"#8a999b");
    b(.28,.76,.65,.074,.071,.23,steel);b(-.22,.76,.65,.074,.071,.23,steel);
    b(.03,.76,.74,.53,.067,.058,ink);
    g.quad(face(-.20,.89),face(.20,.89),face(.20,.98),face(-.20,.98),"#efe4ce");
  }
  function headwall(g,b,i){
    const x=b.x,z=b.z-1.32;
    // Bed service units carry the exam lamp, gas outlets and suction bottle on one rail.
    const plate=(u,y,w,h,c,depth=.035)=>g.box(x+u,y,z+depth,w,h,.052,c);
    plate(0,1.30,1.52,1.22,"#a0aba4");plate(0,1.32,1.43,1.11,"#e5dfca",.067);
    plate(0,1.44,1.37,.205,"#648989",.101);plate(0,1.90,1.61,.14,steel,.10);
    plate(0,1.867,1.44,.066,"#fff2cb",.133);
    for(const [u,c] of [[-.57,"#d2b45c"],[-.35,"#8ba778"],[.43,"#cd8c75"],[.61,steel]]){
      plate(u,1.44,.137,.143,"#e8e2cd",.135);plate(u,1.44,.078,.077,c,.165);
    }
    g.pole([x-.56,1.40,z+.185],[x-.56,1.20,z+.19],.015,steel,4);
    plate(-.56,1.09,.16,.23,"#aac3bd",.158);plate(-.56,1.23,.17,.065,steel,.158);
    plate(.44,1.14,.17,.22,"#f0e7cb",.128);plate(.44,1.15,.073,.067,"#b76954",.162);
    if(i)plate(.64,1.72,.10,.075,"#849b90",.114);
  }
  function patientAlcove(g,b,i){
    const x=b.x,z=b.z;
    const box=(u,y,v,w,h,d,c)=>g.box(x+u,y,z+v,w,h,d,c);
    // A cantilever meal table stays between the established rails, outside the nurse's aisle.
    box(.49,.16,.44,.08,.12,.53,steel);box(.49,.67,.43,.06,.96,.08,steel);
    box(-.02,1.145,.39,1.06,.063,.47,"#80694f");box(-.02,1.181,.39,1.06,.026,.47,"#c5a879");
    if(i===1){
      // Odessa has tea and a standing card drawn by the sister at the bus stop.
      g.cyl(x-.28,1.271,z+.40,.082,.066,.152,8,white);
      g.cyl(x-.28,1.348,z+.40,.065,.065,.007,8,"#8e5f3d");
      g.pole([x-.205,1.31,z+.40],[x-.154,1.29,z+.40],.018,white,4);
      g.pole([x-.154,1.29,z+.40],[x-.208,1.23,z+.40],.018,white,4);
      const card=(u,h,n=0)=>[x+.18+u,h,z+.34+(1.41-h)*.27+n];
      g.quad(card(-.107,1.195),card(.107,1.195),card(.107,1.43),card(-.107,1.43),"#eee2bb");
      g.quad(card(-.086,1.23,.004),card(.087,1.23,.004),card(.087,1.34,.004),card(-.086,1.34,.004),"#7aa6a2");
      g.tri(card(-.07,1.255,.008),card(.018,1.35,.008),card(.075,1.255,.008),"#bc785d");
    }else{
      // The bedside radio faces Luís. Its folded scorecard lies open on the tray.
      box(-.06,1.204,.41,.39,.014,.30,"#eee3c5");box(-.06,1.217,.41,.015,.008,.30,"#b5ac95");
      for(const u of [-.18,-.12,.02,.08])box(u,1.216,.42,.009,.009,.22,"#9faaa0");
      box(.19,1.219,.36,.018,.023,.30,"#b5744f");
    }
    // An angled bedside luminaire washes the head-end wall. The light is baked into the mesh.
    const wallZ=i===1?2.61:12.60,lx=i===1?26.22:26.95;
    const span=i===1?.72:.40;
    const wash=(y0,y1,low,high,color,n)=>g.quad([lx-low,y0,wallZ+n],[lx+low,y0,wallZ+n],
      [lx+high,y1,wallZ+n],[lx-high,y1,wallZ+n],color);
    wash(1.22,2.44,span,.21,"#efe4c9",.015);wash(1.66,2.41,span*.74,.19,"#f3e8c9",.018);
    g.box(lx,2.46,wallZ+.10,.45,.103,.21,"#889792");g.box(lx,2.407,wallZ+.13,.37,.018,.17,"#fff0c4");
  }
  function washAlcove(g,z,side,equipment=false){
    // Recess the full vanity outside the playable wall line, down to the basin and its spout.
    const x=21.81;
    const p=(u,y,n)=>[x+u,y,z+n*side];
    const box=(u,y,n,w,h,d,c)=>g.box(...p(u,y,n),w,h,d,c);
    if(!equipment){
      box(0,1.60,-.54,2.02,3.20,.08,"#acbfb6");
      for(const u of [-.995,.995])box(u,1.60,-.23,.065,3.20,.54,"#d4d5c5");
      box(0,2.85,-.21,2.05,.69,.56,"#e8e3cf");box(0,.06,-.24,2.02,.12,.57,"#6f8882");
      box(0,.52,-.26,1.92,.79,.48,"#769790");box(0,.97,-.24,2.02,.12,.59,"#dedecb");
      return;
    }
    for(const u of [-.47,.47]){
      box(u,.57,-.007,.90,.65,.027,"#8daaa0");box(u,.79,.013,.24,.030,.031,steel);
    }
    box(-.37,1.035,-.22,.77,.018,.37,"#718984");
    box(-.37,1.047,-.21,.60,.014,.27,"#acb9ac");box(-.37,1.055,-.21,.074,.008,.063,"#65817e");
    g.pole(p(-.37,1.04,-.42),p(-.37,1.30,-.42),.023,steel,5);
    g.pole(p(-.37,1.30,-.42),p(-.37,1.30,-.20),.023,steel,5);
    g.pole(p(-.37,1.30,-.20),p(-.37,1.25,-.20),.021,steel,5);
    box(-.43,1.86,-.46,.84,.79,.045,"#718b87");box(-.43,1.86,-.432,.76,.70,.025,"#b0c9c7");
    g.quad(p(-.78,1.54,-.412),p(-.58,1.54,-.412),p(-.19,2.18,-.412),p(-.39,2.18,-.412),"#c4d7d0");
    box(.14,1.54,-.425,.18,.35,.13,white);box(.14,1.52,-.352,.085,.16,.025,teal);
    box(.61,1.84,-.28,.63,.077,.36,"#77948d");
    for(let j=0;j<3;j++)box(.60,1.91+j*.074,-.30,.49,.067,.28,j===1?"#c1d2c4":"#f4edd7");
    box(.60,2.24,-.28,.63,.073,.36,"#77948d");
    box(0,2.47,-.24,1.70,.065,.16,"#96a8a1");box(0,2.432,-.21,1.54,.018,.10,"#fff0c7");
  }
  function receptionDetails(g){
    emergencyCart(g);vitalsCart(g);
    BayPalmClinic.wheelchair(g,wheelStand.x,0,wheelStand.z);
    for(const p of visitingChairs)chair(g,p);
    // Back-painted bands and timber bumper rails are interrupted at every opening.
    for(const [x,z,w,d] of [[2.64,10,.10,14.30],
      [11.07,12.65,2.53,.10],[20,12.65,4.48,.10],[15,2.66,13.52,.10],
      [11.79,17.35,.83,.10],[7.65,20,.10,4.05],[12.35,20,.10,4.05]]){
      g.box(x,.84,z,w,.15,d,"#b49774");g.box(x,.91,z,w+.014,.036,d+.014,"#cfb998");
    }
    // The same colored stripes as the floor and door jambs identify the two patient rooms.
    for(const [z,yaw] of [[7.5,0],[12.5,Math.PI]]){
      const cs=Math.cos(yaw);
      g.box(23.04,1.59,z+cs*.104,.87,2.98,.047,"#689a99");
    }
    // A low washbasin at discharge leaves the full center of the corridor open.
    g.box(12.13,1.02,18.93,.48,.16,.77,white);g.box(12.24,.72,18.93,.20,.53,.44,"#b7c4b8");
    g.box(12.09,1.108,18.93,.27,.014,.50,steel);
    g.pole([12.31,1.09,18.93],[12.31,1.34,18.93],.022,steel);
    g.pole([12.31,1.34,18.93],[12.13,1.34,18.93],.022,steel);
    g.box(12.37,1.79,18.93,.065,.76,.71,steel);g.box(12.329,1.80,18.93,.035,.67,.61,"#a5c1c2");
  }
  function shell(g){
    const boxes=(...args)=>g.box(...args);
    for(const [x,z,w,d] of floorAreas){
      boxes(x,-.06,z,w,.12,d,"#c1c6b8");boxes(x,3.26,z,w,.12,d,"#e0dfce");
    }
    function wall(x,z,w,d){
      boxes(x,1.60,z,w,3.20,d,"#e8e3cf");
      boxes(x,.52,z,w+.026,1.04,d+.026,"#a5bcb3");
      boxes(x,.12,z,w+.06,.24,d+.06,"#768e89");
      boxes(x,1.03,z,w+.09,.083,d+.09,"#71938d");
    }
    wall(2.50,10,.14,15.1);wall(27.50,5.60,.14,6.20);wall(27.50,14.40,.14,6.20);
    for(const [z,left,side] of washRooms){
      wall((left+20.81)/2,z,20.81-left,.14);wall(25.155,z,4.69,.14);
      washAlcove(g,z,side);
    }
    wall(5,17.5,5,.14);
    wall(7.50,20,.14,5);wall(12.50,20,.14,5);wall(8.10,22.5,1.20,.14);wall(11.90,22.5,1.20,.14);
    for(const x of [10,20]){
      wall(x,12.5,5,.14);wall(x+2.5,10,.14,5);
    }
    observationRoom(g);stationWindow(g);coastPrint(g);flooring(g);receptionDetails(g);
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
    }
    windowBay(g,4.88);windowBay(g,15.16);backWindow(g,24.15,2.64,1);backWindow(g,24.15,17.36,-1);
    for(const p of chairs)chair(g,p);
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
    headwall(g,b,i);
    if(i)patientAlcove(g,b,i);
    // Wheeled chassis, raised side rails, pillow and a turned-down blanket.
    box(0,.28,0,.77,.12,1.70,steel);box(0,.46,0,.30,.37,1.24,"#718784");
    for(const u of [-.43,.43])for(const v of [-.77,.77])box(u,.13,v,.14,.22,.20,ink);
    box(0,.59,0,1.16,.13,2.22,steel);box(0,.72,0,1.13,.18,2.18,"#ede9d9");
    // The adjustable backrest supports the patient's shoulders and head.
    const back=[[-.55,.79,-.19],[.55,.79,-.19],[.55,1.23,-1.01],[-.55,1.23,-1.01]];
    const corners=back.map(([u,h,v])=>[x+u,h,z+v]);
    g.quad(...corners,"#b7c8c4");g.quad(corners[0],corners[3],[x-.55,.77,z-1.01],[x-.55,.77,z-.19],"#869c98");
    g.quad(corners[1],corners[2],[x+.55,.77,z-1.01],[x+.55,.77,z-.19],"#869c98");
    box(0,1.18,-.83,.82,.17,.42,white);box(0,.84,.36,1.16,.12,1.38,b.blanket);box(0,.91,-.24,1.14,.05,.19,"#ccd9cc");
    // Lay the cotton over a raised knee and let it fall over both sides of the bed.
    const folds=[[-.56,.817],[-.43,.901],[-.24,.946],[-.06,.913],[.16,.96],[.36,.922],[.56,.822]];
    for(let n=1;n<folds.length;n++){
      const [u,y]=folds[n-1],[v,h]=folds[n];
      g.quad([x+u,y,z-.14],[x+v,h,z-.14],[x+v,h-.034,z+.98],[x+u,y-.034,z+.98],b.blanket,n%2?.96:1.045);
    }
    for(const u of [-.62,.62]){
      // The split molded head rail has a visible grab opening; the foot rail folds independently.
      box(u,1.09,-.30,.061,.074,.81,"#dfdfcf");box(u,.88,-.30,.065,.17,.80,"#9db5b0");
      for(const v of [-.67,.07])box(u,.992,v,.066,.21,.073,"#d1d7c9");
      box(u,.952,.56,.056,.069,.57,steel);
      for(const v of [.31,.79])box(u,.83,v,.055,.24,.055,steel);
    }
    box(0,.76,1.12,1.19,.30,.087,"#78948e");box(0,1.016,1.12,1.13,.088,.087,white);
    for(const u of [-.49,.49])box(u,.937,1.12,.16,.13,.089,"#bdc9bd");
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
    // The curtain runs around the outside of the bay, returning across just one corner of the foot.
    const side=i?1:-1,far=side*.82;
    box(far,2.86,0,.044,.047,2.58,steel);box(0,2.86,1.27,1.67,.047,.042,steel);
    const fabric=i===2?["#7a9a87","#a2b69e"]:["#729b9c","#9db9b3"];
    function fold(u1,v1,u2,v2,n){
      const face=(bottom,top,color)=>g.quad([x+u1,bottom,z+v1],[x+u2,bottom,z+v2],[x+u2,top,z+v2],[x+u1,top,z+v1],color);
      face(.48,1.12,fabric[n%2]);face(1.12,2.23,fabric[n%2]);
      face(2.23,2.29,n%2?"#c8d4c6":"#acbfb7");face(2.29,2.37,fabric[n%2]);
      face(2.37,2.62,n%2?"#d2dbce":"#c0cec5");
      if(n%2===0)box(u1,2.73,v1,.027,.19,.027,steel);
    }
    for(let n=0;n<12;n++)fold(far+side*.043*(n%2),-1.12+n*.2,far+side*.043*((n+1)%2),-.92+n*.2,n);
    for(let n=0;n<4;n++)fold(far-side*n*.096,1.28+.045*(n%2),far-side*(n+1)*.096,1.28+.045*((n+1)%2),n);
    if(i===0)sign(g,x,1.98,2.64,0,1.28,"BAY 1",.040,teal);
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
  // Each bedside visit branches off the regular round on its open aisle side.
  const bedsideStops=[
    {round:0,x:4.92,z:5.85}, {round:5,x:24.76,z:5.58}, {round:7,x:24.76,z:15.36}
  ];
  function callAt(r,people){
    if(r.weapon?.slot||people.at(-1).down)return null;
    const i=bays.findIndex(b=>Math.abs(r.x-b.x)<.85&&Math.abs(r.z-b.z-1.74)<.72);
    if(i<0||i&&people[i].down)return null;
    const state=r.callBay===i?"lit":r.bedsideVisit?.bay===i?"here":null;
    if(Number.isInteger(r.callBay)&&!state)return null;
    return {callBay:i,status:state,label:state==="lit"?"Call light on · Nurse on the way":state==="here"?"Nurse at bedside":"Press the nurse call button"};
  }
  function ring(r,i,cue){
    if(r.bedsideVisit?.bay===i||Number.isInteger(r.callBay))return false;
    r.callBay=i;
    if(cue)cue("ward-call",{});
    return true;
  }
  function pass(n,p,dt){
    const dx=p.x-n.x,dz=p.z-n.z,d=Math.hypot(dx,dz),stride=Math.min(d,1.65*dt);
    if(d>.001){n.x+=dx/d*stride;n.z+=dz/d*stride;n.yaw=Math.atan2(dx,dz);n.stride+=stride*4.7;}
    return d<=stride;
  }
  function responseRoute(n,bay){
    // The nurse can be partway between two stops when the call comes in.
    // Retrace either end of that same corridor; a straight line can cross a wall.
    const target=bedsideStops[bay],count=checks.length;
    function along(sign){
      let i=sign>0?(n.round+1)%count:n.round,length=0,from=n;
      const points=[];
      while(true){
        const p=checks[i];length+=Math.hypot(p.x-from.x,p.z-from.z);points.push(p);
        if(i===target.round)break;
        from=p;i=(i+sign+count)%count;
      }
      points.push(target);return {points,length};
    }
    const a=along(1),b=along(-1);
    return {bay,points:a.length<b.length?a.points:b.points,index:0,hold:0};
  }
  function answer(r,people,dt){
    const n=people.at(-1);
    if(n.down)return;
    if(!r.bedsideVisit&&!Number.isInteger(r.callBay)){shift(r,n,dt);return;}
    const v=r.bedsideVisit||(r.bedsideVisit=responseRoute(n,r.callBay));
    if(v.hold>0){v.hold=Math.max(0,v.hold-dt);n.waiting=v.hold;return;}
    const b=bays[v.bay],stop=bedsideStops[v.bay];
    n.waiting=0;n.talking=0;
    if(v.index<v.points.length){
      if(!pass(n,v.points[v.index],dt))return;
      v.index++;
      if(v.index<v.points.length)return;
      n.yaw=Math.atan2(b.x-n.x,b.z-n.z);v.hold=n.waiting=5.5;
      delete r.callBay;
      if(v.bay===0)return r.visit?"Recovery’s quiet now. The visiting rooms are through the doors by the west stairs.":"There you are. Pilar has your clothes. See the green stripe? That takes you to the front doors.";
      if(people[v.bay].down)return "";
      const admitted=r.inpatients?.[v.bay-1];
      return admitted?.rounds||(v.bay===1?"Odessa, want the blind left up? I’ll leave it there. You’ve got the best view in the building.":"Luís, the game's coming through again. Leave the radio there and I’ll move your water closer.");
    }
    if(pass(n,checks[stop.round],dt)){n.round=stop.round;delete r.bedsideVisit;}
  }
  function callLight(view,model,r,i,b){
    const lit=r.callBay===i,key=lit?"ward/call-amber":"ward/call-white";
    model(key,g=>{
      g.box(0,0,0,.20,.25,.032,ink);g.box(0,.023,.025,.115,.10,.032,lit?"#ffbb4f":"#eee5bc");
      g.box(0,-.073,.023,.085,.018,.025,white);
    });
    view.draw(key,b.x,.80,b.z+1.18);
    if(lit){
      model("ward/call-lamp",g=>g.box(0,0,0,.21,.12,.11,"#ffba42"));
      view.draw("ward/call-lamp",i?25.99:4.25,2.46,i===1?7.65:i===2?12.35:4.12);
    }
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
    const reply=answer(r,people,dt);
    const slide=r.doors||(r.doors=[0,0]);
    for(let i=0;i<doors.length;i++){
      const d=doors[i],open=Math.hypot(r.x-d.x,r.z-d.z)<(slide[i]>0?3.7:3.35);
      slide[i]=Math.max(0,Math.min(1,slide[i]+dt*(open?2.4:-1.65)));
    }
    const before=r.wardClock||0,now=r.wardClock=before+dt;
    for(let i=1;i<bays.length;i++){
      const a=people[i],period=i===1?1.08:1.16;
      if(!a.down){
        const nurse=people.at(-1),headZ=a.z-.19;
        const close=Math.hypot(r.x-a.x,r.z-headZ)<3.2?r:Math.hypot(nurse.x-a.x,nurse.z-headZ)<2.7?nurse:null;
        const target=close?Math.max(-1.12,Math.min(1.12,Math.atan2(close.x-a.x,close.z-headZ))):i===1?.48:.18;
        a.wardLook=(a.wardLook??.22)+(target-(a.wardLook??.22))*Math.min(1,dt*3.8);
      }
      if(!cue||a.down||Math.floor(now/period)===Math.floor(before/period))continue;
      const b=bays[i],d=Math.hypot(r.x-b.x,r.z-b.z);
      if(d<4.5)cue("ward-monitor",{distance:d});
    }
    return reply;
  }
  function greet(r,n){
    n.talking=3.2;
    if(r.x>20&&r.inpatients?.[r.z>12?1:0]?.rounds)return r.inpatients[r.z>12?1:0].rounds;
    if(r.z>12&&r.x>20)return "If Luís turns that radio up, we’ll hear the ballgame from the desk.";
    if(r.x>20)return "Odessa likes the blind up. Says she can tell the shift change by the ice truck.";
    return "Pilar has your things at the green desk. Follow the stripe past the blue chairs for discharge.";
  }
  function patient(g,colors){
    const [skin,shirt]=colors;
    // A patient propped on pillows with their hands resting over the top sheet.
    g.box(0,.94,.15,.56,.21,.57,shirt);
    g.box(0,1.10,-.09,.50,.27,.29,shirt);g.box(0,1.25,-.14,.15,.13,.14,skin);
    g.tri([-.114,1.236,.053],[.113,1.236,.053],[0,1.14,.065],"#dbe5d8");
    for(const s of [-1,1]){
      g.pole([s*.22,1.14,-.08],[s*.28,1.00,.07],.071,shirt,5);
      g.pole([s*.28,1.00,.07],[s*.14,.99,.23],.049,skin,5);
    }
    g.pole([-.182,.994,.185],[-.160,.99,.208],.052,white,6);
  }
  function patientHead(g,skin,name){
    const odessa=name==="Odessa King",luis=name==="Luís Mena",hair=odessa?"#52423a":luis?"#82746a":"#57473d";
    g.box(0,0,0,.25,.268,.221,skin);g.box(0,-.135,.012,.20,.063,.195,skin);
    g.box(0,.143,-.009,.258,.084,.228,hair);g.box(0,.046,-.112,.247,.157,.052,hair);
    if(odessa)g.box(0,.038,-.160,.155,.124,.095,hair);
    for(const side of [-1,1]){
      g.box(side*.122,.058,-.038,.036,.133,.13,hair);
      g.box(side*.133,-.01,.006,.036,.061,.046,skin);
      g.box(side*.060,.028,.114,.042,.017,.013,"#423c35");
      if(odessa){
        g.box(side*.064,.058,.127,.086,.013,.012,"#735f4d");
        g.box(side*.105,.034,.125,.012,.054,.012,"#735f4d");g.box(side*.065,.01,.125,.081,.012,.012,"#735f4d");
      }
    }
    g.box(0,-.004,.120,.048,.060,.049,skin);
    g.box(0,-.071,.114,.085,.013,.013,"#956858");
    if(luis)g.box(0,-.048,.120,.106,.022,.015,"#77665c");
  }
  function draw(view,model,r,t,people,drawFallen){
    model("ward/shell",shell);view.draw("ward/shell");
    for(const [z,,side] of washRooms)if(Math.abs(r.x-21.81)<12&&Math.abs(r.z-z)<9){
      const key="ward/wash/"+side;model(key,g=>washAlcove(g,z,side,true));view.draw(key);
    }
    for(const [i,door] of doors.entries())for(const side of [-1,1]){
      const key="ward/door-"+i+"-"+side,offset=side*leafOffset(door,r.doors?.[i]);
      model(key,g=>doorLeaf(g,side,door));
      view.draw(key,door.x+offset*Math.cos(door.yaw),0,door.z-offset*Math.sin(door.yaw),door.yaw);
    }
    for(const [i,b] of bays.entries()){
      const key="ward/bed-"+b.number;model(key,g=>bedside(g,b,i));view.draw(key);
      callLight(view,model,r,i,b);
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
          const rise=.009*Math.sin(t*1.52+i),head=skin+"/head/"+a.name;
          model(head,g=>patientHead(g,a.colors[0],a.name));
          view.draw(skin,a.x,rise,a.z);view.draw(head,a.x,1.42+rise,a.z-.19,a.wardLook??.22);
          if((r.wardClock||0)%(i===1?1.08:1.16)<.14){
            model("ward/pulse",g=>g.box(0,0,0,.055,.055,.021,"#c4f3a3"));
            view.draw("ward/pulse",b.x-.13,1.67,b.z-1.02);
          }
        }
      }
    }
    for(const a of people){
      if(a.bed&&!a.down)continue;
      if(a.down&&drawFallen){drawFallen(a);continue;}
      const rounds=a.round!==undefined,walking=rounds&&!a.down&&a.waiting<=0&&!(a.talking>0);
      const phase=walking?Math.floor(a.stride*8/(2*Math.PI))%8:0,reading=!a.intakeFamily&&!a.down&&!walking&&!(a.talking>0);
      const colors=a.colors||BayWardEffects.nurseColors,key="ward/person/"+colors.join("")+"/"+(a.intakeFamily?"visitor":reading?"chart":phase);
      model(key,g=>{
        buildBayPerson(g,...colors,phase*Math.PI/4,"local",reading?2:0,undefined,{distant:true,moving:walking});
        if(!a.bed&&!a.intakeFamily){g.box(-.106,1.35,.128,.076,.104,.018,white);g.box(-.106,1.38,.141,.060,.016,.013,blue);}
        if(reading&&!a.bed){g.box(0,1.18,.245,.28,.042,.21,"#907259");g.box(0,1.205,.24,.24,.01,.18,"#dedbc7");}
      });
      view.draw(key,a.x,a.down?.17:0,a.z,a.yaw,a.down?1.49:0);
      if(a.intakeFamily&&!a.down){
        if(!a.bag){
          BayPalmClinic.installVisitorBag(model);
          const list=[];BayPalmClinic.visitorBagWorld(list,a);a.bag=list[0];
        }
        if(a.bag)view.draw(...a.bag);
      }
    }
  }
  const plateRegion={x:2.25,z:2.25,w:26.60,d:21.38};
  let floorPlate;
  function buildFloorPlate(g){
    // Take the lid off the same ward that the player walks through. Lower wall
    // caps keep the beds visible on the far side, even on the little LCD.
    const cut=1.18;
    const mesh={
      box(x,y,z,w,h,d,color,yaw){
        const low=y-h/2,high=Math.min(cut,y+h/2);
        if(high>low)g.box(x,(high+low)/2,z,w,high-low,d,color,yaw);
      },
      cyl(x,y,z,rt,rb,h,s,c){if(y+h/2<cut)g.cyl(x,y,z,rt,rb,h,s,c);},
      pole(a,b,r,c,s){if(Math.max(a[1],b[1])<cut)g.pole(a,b,r,c,s);},
      tri(a,b,c,ink){if(Math.max(a[1],b[1],c[1])<cut)g.tri(a,b,c,ink);},
      quad(a,b,c,d,ink,light){if(Math.max(a[1],b[1],c[1],d[1])<cut)g.quad(a,b,c,d,ink,light);}
    };
    shell(mesh);
    for(const [z,,side] of washRooms)washAlcove(mesh,z,side,true);
    for(const [i,b] of bays.entries())bedside(mesh,b,i);
  }
  function planPeople(c,r){
    const rect=(x,z,w,h,ink)=>{c.fillStyle=ink;c.fillRect(x-w/2,z-h/2,w,h);};
    for(const a of r.actors||[]){
      if(a.down){rect(a.x,a.z,.43,.83,a.colors?.[1]||blue);continue;}
      const [skin,shirt]=a.colors||BayWardEffects.nurseColors;
      if(a.bed){
        rect(a.x+.20,a.z+.39,.51,.49,shirt);rect(a.x+.23,a.z+.23,.27,.26,skin);
        rect(a.x+.24,a.z+.15,.28,.12,"#584c45");
      }else{
        c.save();c.translate(a.x,a.z);c.rotate(-a.yaw);
        rect(0,0,.48,.28,shirt);rect(0,.09,.27,.26,skin);rect(0,.03,.27,.18,"#574d46");
        if(a.intakeFamily){rect(.31,.14,.22,.28,"#ac8b58");rect(.32,.17,.11,.12,"#e7d4a4");}
        rect(-.21,.18,.10,.14,skin);c.restore();
      }
    }
  }
  function map(c,r,guests){
    c.save();c.translate(.5,.5);c.scale(.2,.2);
    const rect=(x,z,w,d,color)=>{c.fillStyle=color;c.fillRect(x-w/2,z-d/2,w,d);};
    const label=(s,x,z,h=.56)=>{c.save();c.translate(x,z);c.scale(1,-1);c.fillStyle=ink;c.textAlign="center";c.font="bold "+h+"px sans-serif";c.fillText(s,0,0);c.restore();};
    if(floorPlate===undefined)floorPlate=BayPalmClinic.cutawayPlate(plateRegion,18,buildFloorPlate);
    if(floorPlate){
      const b=plateRegion;c.drawImage(floorPlate,b.x,b.z,b.w,b.d);
    }else{
      for(const [x,z,w,d] of floorAreas)rect(x,z,w,d,"#c0c8b7");
      for(const p of chairs.concat(visitingChairs))rect(p.x,p.z,.66,.8,blue);
      for(const b of bays){
        rect(b.x,b.z,1.22,2.26,white);rect(b.x,b.z+.33,1.08,1.25,b.blanket);
        rect(b.x+.98,b.z-.82,.50,.55,brass);
      }
      rect(trolley.x,trolley.z,trolley.w,trolley.d,"#ab503e");rect(vitals.x,vitals.z,.49,.38,steel);rect(16.60,10.6,1.6,2.65,teal);
      rect(10,10,4.87,4.82,"#85a4a1");rect(9.65,9.33,2.46,.92,white);rect(9.30,9.33,1.46,.94,"#8db7af");
      rect(20,10,4.87,4.82,"#91a49c");
    }
    const call=bays[r.callBay];if(call)rect(call.x,call.z+1.23,.45,.24,"#ffb338");
    for(const side of [-1,1]){
      rect(10+side*leafOffset(dischargeDoor,r.doors?.[0]),22.29,1.26,.21,teal);
      rect(27.29,10+side*leafOffset(stairDoor,r.doors?.[1]),.21,1.26*stairDoor.halfWidth/1.275,teal);
    }
    planPeople(c,r);
    label("RECOVERY",7.9,4.1);label("NURSES",20,9.26,.51);label("21",24.4,4.04);label("22",24.4,16.1);
    label("STAIRS",25,11.55,.46);label("DISCHARGE",10,21.6,.48);
    if(guests)for(const p of guests){
      c.save();c.translate(p.x,p.z);c.scale(1,-1);
      if(BayLowTide.custom(p.outfit)){
        BayThreadsArt.map(c,0,0,1.65,p,p.outfit,0,p.stride);
      }else{
        const [skin,shirt,pants,hair]=p.colors;
        BayMapPeople.draw(c,{...p,skin,shirt,pants,hair},0,0,1.5,false);
      }
      c.restore();
      label(p.name,p.x,p.z-.83,.63);
    }
    c.restore();
  }
  window.BayRecoveryWard={bays,walls,stairDoor,dischargeDoor,clear,nurse,step,greet,exitAt,linedUp,draw,map,callAt,ring};
})();
