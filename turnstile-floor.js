/* Nilo's shop occupies an old fare office. The fitting glass looks into a shallow
   second set behind an opening in the wall, using the player's dressed mesh. */
(() => {
  "use strict";
  const plan={name:"Turnstile Outfitters",plan:["######","#....#","#....#","#....#","##.###"],start:[2,3],stops:[]};
  const stations={
    door:{id:"door",x:10,z:20,label:"Step outside"},
    rack:{id:"rack",x:7,z:10,label:"Look through the clothes rail"},
    mirror:{id:"mirror",x:14,z:5.20,label:"Use the fitting mirror"},
    counter:{id:"counter",x:18,z:10.85,label:"Talk to Nilo at the cutting counter"}
  };
  const points=Object.values(stations),mirror={x:14,z:2.64,w:2.54},clerkPos={x:18.5,z:14.10};
  const walls=[
    {x:5.45,z:10.0,w:1.10,d:4.7,top:1.62},
    {x:18.68,z:12.55,w:4.55,d:1.18,top:.99},
    {x:20.65,z:14.03,w:.61,d:1.92,top:.92},
    {x:5.58,z:3.18,w:4.88,d:.84,top:1.55},
    {x:21.93,z:6.7,w:.83,d:5.7,top:1.74},
    {x:10.03,z:3.33,w:1.73,d:.70,top:.49},
    {x:11.41,z:4.03,w:.27,d:2.70,top:2.16},
    {x:8.90,z:4.04,w:.25,d:2.75,top:2.16}
  ];
  const ivy="#315e58",cream="#f0dfb6",oak="#996443",dark="#443c33",brass="#bd9856",rust="#b76142";
  const floor="#c8b79c",tile="#b4a38c",back="#ded3b3",glass="#a3c7bf";
  const cloth=["#c5844b","#577b82","#a5553e","#e3cda1","#3c6156","#7b5973"];
  function clear(x,z,r=.24){
    if(!Number.isFinite(x)||!Number.isFinite(z))return false;
    for(const dx of [-r,r])for(const dz of [-r,r])
      if(plan.plan[Math.floor((z+dz)/5+.5)]?.[Math.floor((x+dx)/5+.5)]!==".")return false;
    return !walls.some(b=>Math.abs(x-b.x)<b.w*.5+r&&Math.abs(z-b.z)<b.d*.5+r);
  }
  function goal(r){
    let nearest=points[0],best=Infinity;
    for(const p of points){
      const d=(r.x-p.x)**2+(r.z-p.z)**2;
      if(d<best){best=d;nearest=p;}
    }
    return nearest;
  }
  const shopCrew=new WeakMap();
  function occupants(r,clerk=BayCivicLife.cast[0]){
    let people=shopCrew.get(clerk);
    if(!people){
      const nilo={...clerk,...clerkPos,y:0,yaw:Math.PI,streetPost:true,
        get down(){return clerk.down;},set down(injury){clerk.down=injury;}};
      people=[nilo];shopCrew.set(clerk,people);
    }
    return people;
  }
  function woolCoat(g,z,i){
    const x=5.45,c=cloth[i%cloth.length],drop=i%3===1?.94:.71,y=1.45-drop*.5;
    g.pole([x-.22,1.42,z],[x,1.55,z],.012,brass,4);g.pole([x,1.55,z],[x+.22,1.42,z],.012,brass,4);
    g.box(x,y,z,.46,drop,.12,c);
    for(const side of [-1,1]){
      g.pole([x+side*.19,1.40,z],[x+side*.34,i%3===2?1.19:.90,z],.068,c,4);
      g.pole([x+side*.10,1.47,z-.067],[x,1.32,z-.067],.025,cream,4);
    }
    g.box(x+.022,y,z-.063,.013,drop-.10,.012,dark);
  }
  function fareEmblem(g,x,y,z,s){
    g.cyl(x,y,z,s*.11,s*.11,s*.12,8,brass);
    for(const a of [0,2.094,4.189]){
      const bx=x+s*.39*Math.sin(a),by=y+s*.39*Math.cos(a);
      g.pole([x,y,z],[bx,by,z],s*.038,cream,5);
      g.pole([bx,by,z],[bx+s*.12*Math.cos(a),by-s*.12*Math.sin(a),z],s*.038,cream,5);
    }
  }
  function storeMesh(g){
    const box=(...v)=>g.box(...v);
    const wall=(x,z,w,d)=>{
      box(x,1.53,z,w,3.06,d,back);
      box(x,.41,z,w+.035,.82,d+.035,ivy);
      box(x,.83,z,w+.08,.065,d+.08,brass);
    };
    box(12.5,-.09,10,20,.18,15,floor);box(10,-.09,20,5,.18,5,floor);
    box(12.5,3.13,10,20,.14,15,"#e6dec8");box(10,3.13,20,5,.14,5,"#e6dec8");
    for(let x=3.2;x<22.5;x+=1.45)box(x,.006,10,.018,.008,15,tile);
    for(let z=3.2;z<17.5;z+=1.45)box(12.5,.006,z,20,.008,.018,tile);
    // Two old brass runners continue from the vestibule into the sales floor.
    for(const x of [9.27,10.73])box(x,.015,14.65,.054,.012,15.3,brass);
    for(const x of [2.5,22.5])wall(x,10,.15,15.1);
    wall(5,17.5,5,.15);wall(17.5,17.5,10,.15);
    for(const x of [7.5,12.5])wall(x,20,.15,5);
    wall(10,22.5,5,.15);
    box(10,1.1,22.38,1.59,2.20,.14,ivy);box(10,1.54,22.29,1.28,1.0,.06,glass);
    box(10,.89,22.24,1.20,.076,.09,brass);box(10,.017,21.32,2.16,.020,1.00,"#755844");
    const ml=mirror.x-mirror.w/2,mr=mirror.x+mirror.w/2;
    wall((2.5+ml)/2,2.5,ml-2.5,.15);wall((mr+22.5)/2,2.5,22.5-mr,.15);
    box(14,.11,2.54,mirror.w,.22,.18,ivy);box(14,2.75,2.54,mirror.w,.62,.18,back);
    for(const x of [ml,mr])box(x,1.33,mirror.z,.077,2.43,.14,brass);
    for(const y of [.19,2.50])box(14,y,mirror.z,mirror.w+.077,.077,.14,brass);
    // This enclosed recess supplies the mirror's floor and the opposite wall.
    // The solid wall around the opening masks anything outside the glass.
    box(14,1.50,-6.44,12,3.0,.12,"#a0b8a9");box(14,.46,-6.32,12,.92,.10,"#567c70");
    box(14,.94,-6.24,12,.055,.07,"#baab78");box(14,-.08,-1.93,12,.16,9.14,"#b7b7a0");
    box(14,3.04,-1.93,12,.10,9.14,"#d9d9c8");
    for(const x of [8,20])box(x,1.5,-1.93,.13,3.02,9.14,"#9cae9d");
    box(14,1.38,-6.21,2.0,2.2,.10,"#507970");box(14,1.7,-6.12,1.73,1.25,.10,glass);
    box(14,.027,4.79,2.55,.043,1.54,ivy);box(14,.052,4.83,2.28,.012,1.30,"#9e8b72");
    // A screened changing bench, cloth curtains, and matching brass tiebacks.
    for(const x of [8.90,11.41]){
      box(x,1.10,4.02,.055,2.20,2.70,ivy);
      for(let i=0;i<8;i++)box(x+.033,1.15,2.90+i*.32,.093,2.01,.17,i%2?"#ab6949":"#c2845b");
      box(x,2.19,4.02,.15,.077,2.8,brass);
    }
    box(10.03,.40,3.33,1.73,.16,.70,oak);
    for(const x of [9.39,10.68])box(x,.19,3.33,.12,.38,.52,dark);
    // Numbered ticket cupboard reused as the shelf for fabric bolts.
    box(5.58,.78,3.18,4.88,1.56,.84,ivy);
    for(let row=0;row<2;row++)for(let i=0;i<6;i++){
      const x=3.58+i*.80,y=.41+row*.70,col=cloth[(i+row)%cloth.length];
      box(x,y,3.62,.73,.57,.065,"#74523b");box(x,y+.03,3.67,.16,.05,.035,brass);
      if(row===1){box(x,1.68,3.20,.62,.22,.63,col);box(x+.11,1.68,3.21,.07,.23,.65,cream);}
    }
    for(const z of [7.9,12.1]){
      box(5.45,.10,z,.95,.12,.29,dark);box(5.45,.87,z,.065,1.51,.065,brass);
    }
    box(5.45,1.61,10,.067,.067,4.45,brass);
    for(let i=0;i<9;i++)woolCoat(g,8.29+i*.42,i);
    box(5.88,1.51,11.80,.27,.19,.043,cream);box(5.88,1.53,11.77,.19,.028,.018,rust);
    // Cutting counter: scalloped paint, inch rule, scissors and an old ticket till.
    box(18.68,.49,12.55,4.48,.91,1.06,ivy);
    box(18.68,.97,12.55,4.55,.10,1.18,oak);
    for(let i=0;i<8;i++)box(16.65+i*.58,.44,12.006,.055,.71,.041,brass);
    box(18.22,1.03,12.07,2.85,.024,.14,cream);
    for(let i=0;i<15;i++)box(16.85+i*.19,1.049,12.06,.019,.010,i%3?.05:.099,dark);
    for(const side of [-1,1])g.pole([18.15,1.053,12.57],[18.37+side*.05,1.055,12.78],.016,dark,5);
    box(19.99,1.15,12.47,.49,.25,.48,ivy);box(19.99,1.36,12.60,.45,.19,.22,brass);
    box(19.99,1.36,12.471,.35,.13,.036,"#33392f");
    for(let i=0;i<3;i++)box(19.87+i*.10,1.281,12.29,.065,.028,.065,cream);
    box(20.65,.49,14.03,.61,.85,1.92,oak);
    box(21.93,.85,6.7,.83,1.70,5.70,ivy);
    for(let i=0;i<6;i++){
      const z=4.47+i*.89;
      for(let k=0;k<3;k++)box(21.74,1.77+k*.102,z,.65,.10,.62,cloth[(i+k)%cloth.length]);
    }
    // A preserved fare-office window frames Nilo from the foot of the aisle.
    box(18.6,2.40,17.34,5.75,.85,.16,ivy);
    fareEmblem(g,18.6,2.40,17.16,.84);
    for(const [x,z] of [[6.2,10],[14,5.5],[18.4,11.2]]){
      box(x,2.96,z,1.63,.14,.47,ivy);box(x,2.86,z,1.43,.075,.32,"#fce4ab");
    }
  }
  function reflection(r){
    if(Math.abs(r.x-mirror.x)>mirror.w*.5+.16||r.z<mirror.z||r.z>mirror.z+7.5)return null;
    return {x:r.x,z:2*mirror.z-r.z,yaw:Math.PI-r.yaw};
  }
  function draw(view,model,r,t,playerModel,clerk,drawFallen){
    model("turnstile/fare-office",storeMesh);view.draw("turnstile/fare-office");
    const a=occupants(r,clerk)[0];
    model("turnstile/nilo",g=>buildBayPerson(g,"#925c46","#7287ba","#ede3ba",0,"local",0));
    if(!a.down)a.yaw=Math.atan2(r.x-a.x,r.z-a.z);
    const tilt=a.down?BayStreetAction.tilt(a):0;
    if(a.down&&drawFallen)drawFallen(a);
    else view.draw("turnstile/nilo",a.x,.13*Math.abs(Math.sin(tilt)),a.z,a.yaw,tilt);
    const twin=playerModel&&reflection(r);
    if(twin)view.draw(playerModel,twin.x,0,twin.z,twin.yaw);
  }
  function map(c,r,look="street",lead="guest",clerk){
    c.save();c.translate(.5,.5);c.scale(.2,.2);
    const rect=(x,z,w,d,color)=>{c.fillStyle=color;c.fillRect(x-w/2,z-d/2,w,d);};
    rect(12.5,10,20,15,floor);rect(10,20,5,5,floor);
    for(const x of [9.27,10.73])rect(x,14.66,.07,15.3,brass);
    rect(10,21.32,2.16,1.0,"#755844");
    rect(14,4.79,2.55,1.54,ivy);rect(14,4.83,2.28,1.30,"#9e8b72");
    rect(14,2.7,mirror.w+.10,.19,brass);rect(14,2.82,mirror.w-.13,.09,glass);
    for(const b of walls)rect(b.x,b.z,b.w,b.d,ivy);
    rect(10.03,3.33,1.7,.67,oak);rect(18.68,12.55,4.45,1.09,oak);
    rect(18.22,12.07,2.85,.14,cream);rect(19.99,12.50,.49,.48,brass);
    for(let i=0;i<6;i++){
      rect(3.58+i*.80,3.18,.62,.63,cloth[(i+1)%cloth.length]);
      rect(21.75,4.47+i*.89,.65,.62,cloth[(i+2)%cloth.length]);
    }
    for(let i=0;i<9;i++)rect(5.45,8.29+i*.42,i%3===1?.65:.54,.16,cloth[i%cloth.length]);
    const a=occupants(r,clerk)[0];
    const lean=a.down?Math.sin(BayStreetAction.tilt(a)):0;
    c.save();c.translate(a.x,a.z);c.rotate(-a.yaw);
    for(const side of [-1,1]){
      rect(side*.13,.44*lean,.19,.18+.57*Math.abs(lean),"#ede3ba");
      rect(side*.13,.11*lean,.19,.24,"#504d43");
    }
    rect(0,1.16*lean,.53,.35+.27*Math.abs(lean),"#7287ba");
    rect(0,.06+1.46*lean,.26,.25,"#925c46");rect(0,-.01+1.47*lean,.25,.13,"#473b36");c.restore();
    const target=goal(r);
    c.strokeStyle="#e7c77c";c.lineWidth=.075;c.beginPath();c.arc(target.x,target.z,.41,0,Math.PI*2);c.stroke();
    c.translate(r.x,r.z);c.scale(1,-1);
    if(BayLowTide.custom(look))BayThreadsArt.map(c,0,0,1.75,{yaw:r.yaw,lead},look);
    else{
      c.rotate(r.yaw);rect(0,.04,.73,.40,look==="street"&&lead==="frankie"?BayScoutArt.colors[1]:BayCourtPlayers.kitColors[look]||"#398e86");
      rect(0,-.11,.30,.29,lead==="frankie"?"#af7659":"#af7353");rect(0,-.04,.29,.13,dark);
    }
    c.restore();
  }
  // The façade lines up with Coast Camera, between the sidewalk and jogging path.
  const frontageOffset=2.10,front=2.26,buildingDepth=2.96,middle=front+buildingDepth/2;
  function doorstep(site){return {x:site.x+frontageOffset+front-.68,z:site.z-.69};}
  function exteriorBlock(site){
    return {x:site.x+frontageOffset+middle,z:site.z,w:buildingDepth,d:6.18,bottom:0,top:3.34,streetProp:true};
  }
  function shopfront(g){
    const box=(...v)=>g.box(...v);
    box(middle,1.57,0,buildingDepth,3.14,6.18,"#bdb193");
    box(middle,.32,0,buildingDepth+.04,.64,6.22,ivy);
    box(middle,3.13,0,buildingDepth+.13,.18,6.31,cream);
    box(middle,3.24,0,buildingDepth+.22,.09,6.41,ivy);
    box(middle,3.30,0,buildingDepth-.04,.06,6.15,"#a09b7f");
    // West-facing door and two lit display cases with folded stock behind glass.
    box(front-.04,1.12,-.69,.14,2.24,1.31,ivy);
    box(front-.124,1.35,-.69,.04,1.10,.94,"#5f8079");
    box(front-.141,2.00,-.69,.04,.17,.94,"#ffdcb1");
    box(front-.162,.99,-1.02,.09,.065,.24,brass);
    box(front-.19,.055,-.69,.47,.092,1.55,oak);
    for(const [z,width] of [[-2.03,1.18],[1.48,2.05]]){
      box(front-.04,1.23,z,.14,1.52,width,ivy);
      box(front-.124,1.24,z,.04,1.28,width-.12,"#81a49b");
      box(front-.18,.51,z,.36,.11,width+.14,oak);
      for(let i=0;i<3;i++)box(front-.155,.71+i*.105,z+.09,.038,.105,width*.39,cloth[(i+(z<0?0:3))%cloth.length]);
      box(front-.16,1.23,z-width*.26,.05,1.31,.036,cream);
    }
    // Sloping canvas shades, under its own fascia rather than over the road.
    for(let i=0;i<12;i++){
      const z=-3.03+i*.505,c=i%3===0?cream:ivy;
      g.quad([front-.04,2.61,z],[front-.04,2.61,z+.505],[1.55,2.31,z+.505],[1.55,2.31,z],c);
      box(1.55,2.25,z+.2525,.06,.12,.505,c);
    }
    for(const z of [-2.64,2.64])g.pole([front,1.95,z],[1.57,2.33,z],.035,brass,5);
    box(front-.06,2.88,0,.16,.48,5.76,ivy);
    const letters={T:["02 22","12 10"],U:["02 00 20 22"],R:["00 02 22 21 01","11 20"],
      N:["00 02 20 22"],S:["22 02 01 21 20 00"],I:["02 22","12 10","00 20"],L:["02 00 20"],E:["22 02 00 20","01 21"]};
    for(const [i,l] of Array.from("TURNSTILE").entries())for(const segment of letters[l]){
      const p=segment.split(" ").map(a=>[front-.161,2.76+Number(a[1])*.118,1.96-i*.464-Number(a[0])*.136]);
      for(let k=1;k<p.length;k++)g.pole(p[k-1],p[k],.022,cream,4);
    }
    // Brass three-arm trade sign, visible to someone walking along the shore.
    box(1.85,3.09,2.76,1.01,.06,.08,brass);
    box(1.46,2.79,2.76,.66,.51,.086,ivy);
    for(const side of [-1,1])fareEmblem(g,1.46,2.80,2.76+side*.058,.48);
  }
  function exterior(model,list,see,site){
    if(!see(site,72))return;
    model("turnstile/shopfront",shopfront);list.push(["turnstile/shopfront",site.x+frontageOffset,.076,site.z,0]);
  }
  function exteriorMap(c,px,py,s,visible,site){
    if(!visible(px(site.x+frontageOffset+middle),py(site.z),4.7*s+2))return;
    c.save();c.translate(px(site.x+frontageOffset),py(site.z));c.scale(s,-s);
    const rect=(x,z,w,d,color)=>{c.fillStyle=color;c.fillRect(x,z,w,d);};
    rect(front-.11,-3.22,buildingDepth+.22,6.43,ivy);rect(front+.05,-3.07,buildingDepth-.10,6.14,"#aaa58a");
    rect(front+.34,-2.76,buildingDepth-.68,5.52,"#989681");
    for(let i=0;i<12;i++)rect(1.55,-3.03+i*.505,.72,.505,i%3===0?cream:ivy);
    rect(1.99,-1.39,.42,1.4,oak);rect(1.14,2.70,1.10,.12,brass);
    c.restore();
  }
  window.BayTurnstileFloor={plan,stations,walls,clerkPos,mirror,clear,goal,occupants,draw,map,reflection,doorstep,exteriorBlock,exterior,exteriorMap};
})();
