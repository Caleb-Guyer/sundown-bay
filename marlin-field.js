/* Public pontoons east of the mail float. Each flying-club aircraft has its own berth. */
(() => {
  "use strict";
  const gates=[{z:.30,name:"Coral 7"},{z:12,name:"Bluebird 9"}];
  const terminal={x:217,z:-13.4,id:"marlin",name:"Marlin Seaplane Airport",kind:"air-dock"};
  const runwayPin={x:144,z:-210,id:"canal-airport",name:"Canal Municipal Airport",kind:"airport"};
  const runwayEnds=[
    {x:25,z:-229,id:"09",name:"Canal Municipal · Runway 09",kind:"runway-end",direction:1},
    {x:169,z:-229,id:"27",name:"Canal Municipal · Runway 27",kind:"runway-end",direction:-1}
  ];
  function approachEnd(plane){
    // From midfield there is room for either circuit; keep the pilot's heading.
    if(Math.abs(plane.x-97)<30)return runwayEnds[Math.sin(plane.yaw)>=0?0:1];
    return runwayEnds[plane.x<97?0:1];
  }
  function flightGuide(plane,target){
    const points=[{x:plane.x,z:plane.z}];
    let turn;
    if(target.kind==="runway-end"){
      const dir=target.direction,along=(plane.x-target.x)*dir,cross=plane.z-target.z;
      const aligned=Math.sin(plane.yaw)*dir>.74&&Math.abs(cross)<14;
      if(!plane.airborne){
        points.push({x:target.x-dir*73,z:target.z});
        turn="Approach "+target.id+" from the "+(dir===1?"west":"east");
      }else if(aligned&&along>=0&&along<149){
        points.push({x:target.x+dir*144,z:target.z});
        return {points,turn:"Runway "+target.id+" · Over the strip",meters:Math.hypot(points[1].x-plane.x,cross)};
      }else if(along<0&&along>=-99&&aligned){
        turn="Runway "+target.id+" · Final";
      }else{
        const approach={x:target.x-dir*73,z:target.z};
        if(along>-45){
          const side=target.z+(cross<0?-36:57);
          points.push({x:plane.x,z:side},{x:approach.x,z:side});
        }
        points.push(approach);turn="Join final from the "+(dir===1?"west":"east");
      }
    }else if(target.kind==="air-stand"&&plane.wheels&&!plane.airborne&&runway(plane.x,plane.z)){
      // The runway connects every stand. Finish along that stand's open taxi lane.
      if(Math.abs(plane.x-target.x)>5&&Math.abs(plane.z-target.z)>4){
        points.push({x:plane.x,z:-229},{x:target.x,z:-229});
      }
      turn="Taxi to "+target.name;
    }else{
      const heading=(Math.round(Math.atan2(target.x-plane.x,target.z-plane.z)*180/Math.PI)+360)%360;
      turn="Course "+String(heading).padStart(3,"0")+"°";
    }
    points.push(target);
    let meters=0;
    for(let i=1;i<points.length;i++)meters+=Math.hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z);
    return {points,turn,meters};
  }
  const landGates=[{x:70,z:-216,name:"Lark 12",trim:"#be6148",sport:false},{x:101,z:-216,name:"Kestrel 4",trim:"#486aa1",sport:true}];
  const serviceGates=[{x:134,z:-217,name:"Sierra 8",trim:"#617987",jet:true},
    {x:46,z:-213,name:"Baywatch 2",trim:"#d36148",rotor:true},
    {x:38,z:-241,name:"Sierra 3",trim:"#b6654c",jet:true},
    {x:-106,z:-263.4,name:"Gannet 7",trim:"#667446",jet:true}];
  function remoteGate(p){
    if(p.kind==="lark"||p.kind==="kestrel")return landGates[p.kind==="kestrel"?1:0];
    if(p.kind==="baywatch")return serviceGates[1];
    if(p.kind==="sierra")return serviceGates.find(g=>g.jet&&BayFriendDrive.nearestPaint(g.trim)===p.paint)||serviceGates[0];
  }
  const municipal=[{x:85,z:-209,w:16,d:6,top:6.2},{x:115,z:-209,w:12,d:6,top:4.4}];
  const buildings=municipal.slice();
  const inside=(x,z,l,r,b,t,p=0)=>x>=l+p&&x<=r-p&&z>=b+p&&z<=t-p;
  const station={x:133,z:-260,id:"tern-station",name:"Tern Point Naval Air Station",kind:"air-station"};
  // Each rectangle supplies the overhead chart, the rendered surface and the
  // wheel height. The hangar apron extends behind the through taxi lane.
  const stationGround=[
    [-145,-300,301,50,.071,"#849274"],[-113,-256,72,12,.076,"#849274"],[132,-266,18,28,.092,"#849274"]
  ];
  const stationDeck=[
    [-136,-286,280,17,.124,"#555f60"],[-98,-266,240,8,.125,"#8c9086"],
    [-112,-271,70,25,.142,"#969389"],[134,-279,15,42,.137,"#92958c"]
  ];
  const stationLand=(x,z,p=0)=>z<=-238-p&&stationGround.some(([a,b,w,d])=>inside(x,z,a,a+w,b,b+d,p));
  const stationPaved=(x,z)=>z<=-237&&stationDeck.some(([a,b,w,d])=>inside(x,z,a,a+w,b,b+d));
  const land=(x,z,p=0)=>inside(x,z,12,182,-248,-204,p)||inside(x,z,136,152,-219,-169,p)||stationLand(x,z,p);
  const runway=(x,z)=>inside(x,z,20,174,-237,-221)||inside(x,z,59,153,-223,-212)||inside(x,z,39,59,-223,-206)||inside(x,z,28,58,-246,-236)||stationPaved(x,z);
  function surface(x,z){
    if(inside(x,z,20,174,-237,-221))return .145;
    if(z<=-237){
      const base=inside(x,z,12,182,-248,-204)?.116:0;
      for(let i=stationDeck.length-1;i>=0;i--){
        const [a,b,w,d,y]=stationDeck[i];if(inside(x,z,a,a+w,b,b+d))return y;
      }
      for(let i=stationGround.length-1;i>=0;i--){
        const [a,b,w,d,y]=stationGround[i];if(inside(x,z,a,a+w,b,b+d))return Math.max(base,y);
      }
    }
    if(runway(x,z))return .13;
    if(inside(x,z,139.25,148.75,-213,-179))return .128;
    return .116;
  }
  const sheds=[{x:-89,z:-251.5,w:25,d:11},{x:-57,z:-251.5,w:21,d:11}];
  for(const b of sheds){
    buildings.push({x:b.x,z:b.z+b.d/2,w:b.w,d:.32,top:6.4});
    for(const side of [-1,1])buildings.push({x:b.x+side*b.w/2,z:b.z,w:.32,d:b.d,top:6.4});
  }
  const tower={x:111,z:-254.25,w:4.4,d:4.4,top:10.63};
  buildings.push(tower);
  // Local centers and half-extents of the fuselage, wings, tail and undercarriage.
  // Separate pieces leave space under a high wing and ahead of a parked aircraft's nose.
  const trainerBody=[[0,1.65,.55,.64,.74,1.91],[0,1.65,-2.21,.32,.46,1.32],
    [0,1.57,-3.15,1.45,.10,.42],[0,.54,.44,.97,.49,1.02]];
  const larkBody=[...trainerBody,[0,2.67,.22,4,.10,.68]];
  const kestrelBody=[...trainerBody,[0,1.21,.22,3.70,.10,.68]];
  const jetBody=[[0,1.19,-.05,.58,.58,2.55],[0,1.08,-1.19,3.41,.15,.51],[0,1.14,-.49,2.16,.16,.65],
    [0,1.60,-2.85,1.26,.69,.49],[0,.48,.10,.75,.42,1.40]];
  const rotorBody=[[0,1.32,.39,.84,.83,1.71],[0,1.51,-2.27,.24,.38,1.28],
    [0,2.05,-3.46,.18,.76,.38],[0,.26,.22,1.06,.19,1.61]];
  const floats=[[0,1.68,.38,.76,.75,2.18],[0,2.64,.24,4.05,.16,.78],
    [0,1.85,-2.52,.32,.49,1.14],[0,2.22,-3.20,1.58,.18,.47],
    [-1,.32,0,.26,.30,2.18],[1,.32,0,.26,.30,2.18]];
  function contactParts(p){
    const body=p.rotor?rotorBody:p.jet?jetBody:!p.wheels?floats:p.sport?kestrelBody:larkBody;
    const parts=body.map(b=>worldPart(p,b,p.yaw));
    if(p.rotor){
      const yaw=p.yaw+(p.prop||0);
      parts.push(worldPart(p,[0,2.68,0,4.8,.09,.10],yaw),worldPart(p,[0,2.68,0,.10,.09,4.8],yaw));
    }
    return parts;
  }
  function worldPart(p,[x,y,z,w,h,d],yaw){
    const at=BayFloatplaneArt.point(p,x,y,z),pitch=p.pitch||0,bank=p.bank||0;
    const cp=Math.abs(Math.cos(pitch)),sp=Math.abs(Math.sin(pitch)),cb=Math.abs(Math.cos(bank)),sb=Math.abs(Math.sin(bank));
    return {x:at.x,y:at.y,z:at.z,w:w*cb+(h*cp+d*sp)*sb,h:w*sb+(h*cp+d*sp)*cb,d:d*cp+h*sp,
      c:Math.cos(yaw),s:Math.sin(yaw)};
  }
  function overlaps(a,b){
    if(Math.abs(a.y-b.y)>a.h+b.h)return false;
    const x=b.x-a.x,z=b.z-a.z,c=Math.abs(a.c*b.c+a.s*b.s),s=Math.abs(a.c*b.s-a.s*b.c);
    return Math.abs(x*a.c-z*a.s)<a.w+b.w*c+b.d*s&&Math.abs(x*a.s+z*a.c)<a.d+b.d*c+b.w*s&&
      Math.abs(x*b.c-z*b.s)<b.w+a.w*c+a.d*s&&Math.abs(x*b.s+z*b.c)<b.d+a.d*c+a.w*s;
  }
  function parkedContact(p,fleet){
    let moving;
    for(const line of fleet){
      const other=line.plane;
      if(other===p||other.airborne||line.player||(!other.crashed&&line.phase!=="dock"&&line.phase!=="moor")||
        Math.abs(p.y-other.y)>7||Math.abs(p.x-other.x)>11||Math.abs(p.z-other.z)>11)continue;
      moving??=contactParts(p);
      for(const part of contactParts(other))if(moving.some(a=>overlaps(a,part)))return line;
    }
    return null;
  }
  const walkingBodies=new WeakMap();
  function parkedParts(p){
    let cache=walkingBodies.get(p);
    if(!cache||cache.x!==p.x||cache.y!==p.y||cache.z!==p.z||cache.yaw!==p.yaw||cache.pitch!==p.pitch||cache.bank!==p.bank||p.rotor&&cache.prop!==p.prop){
      cache={x:p.x,y:p.y,z:p.z,yaw:p.yaw,pitch:p.pitch,bank:p.bank,prop:p.prop,parts:contactParts(p)};
      walkingBodies.set(p,cache);
    }
    return cache.parts;
  }
  function partGap(part,x,z){
    const dx=x-part.x,dz=z-part.z;
    const side=Math.abs(dx*part.c-dz*part.s)-part.w,along=Math.abs(dx*part.s+dz*part.c)-part.d;
    return side>0&&along>0?Math.hypot(side,along):Math.max(side,along);
  }
  function nearWheels(p,x,z){
    return p.wheels&&!p.airborne&&Math.abs(x-p.x)<6&&Math.abs(z-p.z)<6;
  }
  function footGap(fleet,x,z,y){
    let gap=Infinity;
    for(const {plane:p} of fleet){
      if(!nearWheels(p,x,z))continue;
      for(const part of parkedParts(p)){
        if(y+1.72>part.y-part.h&&y+.08<part.y+part.h)gap=Math.min(gap,partGap(part,x,z));
      }
    }
    return gap;
  }
  function canopyFloor(fleet,x,z){
    let floor=0;
    for(const {plane:p} of fleet){
      if(!nearWheels(p,x,z))continue;
      for(const part of parkedParts(p))if(partGap(part,x,z)<.32)floor=Math.max(floor,part.y+part.h);
    }
    return floor;
  }
  function chart(box){
    for(const layer of [stationGround,stationDeck])for(const [x,z,w,d,,ink] of layer)box(x,z,w,d,ink);
    box(12,-248,170,44,"#54614e");box(138,-213,12,42,"#767878");
    box(59,-223,94,11,"#89908a");box(20,-237,154,16,"#62686a");
    box(39,-223,20,17,"#89908a");box(43,-218,6,10,"#c4c6af");
    box(28,-246,30,10,"#89908a");
    for(let x=34;x<165;x+=16)box(x,-229.25,7,.5,"#d9d5ba");
    for(const b of buildings)box(b.x-b.w/2,b.z-b.d/2,b.w,b.d,"#c4beab");
  }
  function clubDockChart(box){box(200,3.1,16,4.4,"#b29b79");box(214.45,-12.2,3.1,28,"#b29b79");}
  function runwayArt(list,model,see,t){
    if(!see({x:97,z:-215},198))return;
    model("canal-airport/ground",g=>{
      const box=(x,y,z,w,h,d,color)=>g.box(x-97,y,z+215,w,h,d,color);
      // Clear the drainage bank (.109 m) below the northern edge of the field.
      box(97,-.004,-226,170,.24,44,"#94a17d");box(144,.056,-186.5,16,.12,35,"#a8aa91");
      box(144,.108,-196,9.5,.04,34,"#737879");box(106,.10,-217.5,94,.06,11,"#93938a");
      box(49,.10,-214.5,20,.06,17,"#8c9087");
      box(43,.10,-241,30,.06,10,"#90928b");box(40,.15,-241,20,.02,.12,"#d7b66f");
      for(const x of [44.1,47.9])box(x,.16,-213,.75,.02,6,"#e9e3c9");
      box(46,.16,-213,3.4,.02,.75,"#e9e3c9");
      for(const z of [-220,-206.8])box(46,.158,z,13,.02,.25,"#e1b976");
      box(97,.11,-229,154,.07,16,"#646969");
      for(const z of [-236.6,-221.4])box(97,.153,z,152,.02,.18,"#d8d3bb");
      for(let x=42;x<159;x+=15)box(x,.154,-229,6.8,.02,.27,"#e4dfc9");
      for(const x of [25,169])for(let j=-3;j<=3;j++)box(x,.155,-229+j*1.48,5,.02,.6,"#e3dcca");
      // The runway numbers face arriving pilots at their respective thresholds.
      const strokes=[[0,1,1.12,.19],[.56,.53,.18,.94],[.56,-.53,.18,.94],[0,-1,1.12,.19],[-.56,-.53,.18,.94],[-.56,.53,.18,.94],[0,0,1.12,.19]];
      const numbers={"0":[0,1,2,3,4,5],"9":[0,1,2,3,5,6],"2":[0,1,3,4,6],"7":[0,1,2]};
      for(const [threshold,heading,mark] of [[32,1,"09"],[162,-1,"27"]])for(let i=0;i<2;i++){
        for(const segment of numbers[mark[i]]){
          const [u,v,w,h]=strokes[segment];
          box(threshold+heading*v*1.4,.156,-229-heading*((i-.5)*1.65+u),h*1.4,.02,w,"#e4dfc9");
        }
      }
      for(let x=23;x<175;x+=11)for(const z of [-237.3,-220.7]){
        if(runway(x,z))continue;
        box(x,.25,z,.22,.3,.22,"#f2ca74");
      }
      for(const gate of [...landGates,serviceGates[0]]){
        box(gate.x,.147,gate.z-2,.16,.02,8,"#e5be68");box(gate.x,.15,gate.z+1,5,.02,.21,"#e5be68");
      }
      for(const b of municipal){
        box(b.x,b.top/2+.10,b.z,b.w,b.top,b.d,"#bcbdab");box(b.x,b.top+.13,b.z,b.w+.5,.22,b.d+.5,"#667d77");
        box(b.x,2,b.z-b.d/2-.02,b.w-2.1,3.8,.08,b.w>14?"#627779":"#496967");
        for(let x=b.x-b.w/2+1.6;x<b.x+b.w/2-1;x+=1.4)box(x,3.0,b.z-b.d/2-.08,.96,.72,.10,"#b7d2c6");
      }
      box(129,2.5,-211,.13,5,.13,"#786f63");
      for(const z of [-209.36,-208.64])box(76.69,3.5,z,.075,6.86,.075,"#696e65");
      for(let y=.47;y<6.8;y+=.30)box(76.69,y,-209,.10,.065,.75,"#d1b87e");
    });
    model("canal-airport/windsock",g=>{for(let i=0;i<5;i++)g.box(0,-i*.084,i*.32,.55-i*.06,.53-i*.064,.34,i%2?"#eee5c9":"#c76040");});
    list.push(["canal-airport/ground",97,0,-215,0],["canal-airport/windsock",129,5,-211,.8+.21*Math.sin(t*.49)]);
  }
  // Bake damage into the airframe once. A folded wing and a buckled nose keep the
  // original livery, canopy, gear and tail visible from the ground.
  function buckle(g){
    const a=g.vertices;
    for(let i=0;i<a.length;i+=6){
      const x=a[i],y=a[i+1],z=a[i+2],wing=Math.max(0,x-1.12),nose=Math.max(0,z-.68);
      a[i]=x-wing*.52+nose*.15;
      a[i+1]=y*.81+wing*.37-nose*.12;
      a[i+2]=z-nose*.54-wing*.27;
      const scorch=.88-Math.min(.55,nose*.24+Math.max(0,x)*.055);
      for(let c=i+3;c<i+6;c++)a[c]*=scorch;
    }
  }
  function brokenRotor(g,y){
    g.pole([0,y,0],[-3.6,y-.58,.24],.09,"#52544e",4);
    g.pole([0,y,0],[1.23,y-.45,-.15],.10,"#68665e",4);
    g.pole([0,y,0],[.14,y-.24,2.02],.085,"#52544e",4);
  }
  function aircraftWreck(list,model,line){
    const p=line.plane;
    if(p.wheels||p.jet||p.rotor){landPlane(list,model,p);return;}
    const trim=line.callsign==="Coral 7"?"#ce735d":line.callsign?"#487ba6":"#488276";
    const id="marlin-field/wreck/float/"+trim;
    model(id,g=>{
      BayFloatplaneArt.distant(g);
      for(const x of [-1,1])g.box(x*.63,1.61,.05,.045,.18,2.02,trim);
      buckle(g);
    });
    list.push([id,p.x,p.y,p.z,p.yaw,p.pitch||0,-(p.bank||0)]);
  }
  function landPlane(list,model,p,insideView=false){
    if(p.jet||p.rotor){serviceCraft(list,model,p,insideView);return;}
    const wreck=!!p.crashed,id=(p.sport?"canal-airport/kestrel":"canal-airport/lark")+(wreck?"/wreck":"");
    if(insideView)return;
    model(id,g=>{
      const paint=p.trim,wing=p.sport?1.21:2.67;
      g.box(0,1.47,.58,1.28,.81,3.15,"#e6dfc8");g.box(0,1.52,1.97,1.1,.78,.82,paint);
      g.box(0,2.02,.34,1.13,.62,1.38,"#758f92");g.box(0,2.38,.35,1.18,.10,1.48,"#e5dbc4");
      g.box(0,1.49,-1.95,.57,.51,2.7,"#dfd7c2");g.box(0,1.56,-3.15,2.9,.14,.82,paint);g.box(0,2.0,-3.16,.15,1,.79,paint);
      g.box(0,wing,.22,p.sport?7.4:8,.16,1.35,"#dedac7");
      for(const side of [-1,1]){
        g.box(side*(p.sport?3.5:3.8),wing+.01,.22,.41,.18,1.35,paint);
        g.box(side*.66,1.51,.3,.05,.14,2.65,paint);
        g.box(side*.89,.67,.15,.13,.85,.12,"#595b56");g.box(side*.89,.26,.15,.23,.51,.51,"#353a39");
      }
      g.box(0,.77,1.66,.12,.8,.13,"#595b56");g.box(0,.28,1.66,.18,.48,.48,"#353a39");
      if(wreck)buckle(g);
    });
    list.push([id,p.x,p.y,p.z,p.yaw,p.pitch||0,-(p.bank||0)]);
    if(wreck)return;
    model("canal-airport/prop",g=>{g.box(0,0,0,.14,2,.10,"#5e5a50");for(const y of [-.91,.91])g.box(0,y,.015,.15,.18,.13,"#eac576");});
    const hub=BayFloatplaneArt.point(p,0,1.54,2.43);
    list.push(["canal-airport/prop",hub.x,hub.y,hub.z,p.yaw,p.pitch||0,(p.prop||0)-(p.bank||0)]);
  }
  function serviceCraft(list,model,p,inside){
    if(inside)return;
    const rotor=p.rotor,wreck=!!p.crashed,id=(rotor?"canal-airport/baywatch":"canal-airport/sierra/"+(p.trim||"steel"))+(wreck?"/wreck":"");
    model(id,g=>{
      if(rotor){
        g.box(0,1.37,.26,1.62,1.50,2.82,"#eadfc8");g.box(0,1.61,1.65,1.40,.90,.90,"#69868a");
        g.box(0,1.39,-2.25,.43,.51,2.65,"#ce6954");g.box(0,1.96,-3.47,.13,1.39,.8,"#ce6954");
        g.box(0,2.36,0,.19,.56,.19,"#555d5f");
        for(const side of [-1,1]){g.box(side*.84,1.63,.27,.08,.59,1.9,"#748e91");g.box(side*1.0,.16,.22,.14,.16,3.17,"#49585a");
          for(const z of [-.64,.85])g.pole([side*.62,.82,z],[side,.20,z],.063,"#576463",5);}
      }else{
        g.box(0,1.05,-.4,1.06,.73,4.3,p.trim||"#607889");g.box(0,1.55,.75,.73,.54,1.64,"#7f9fa5");
        for(const side of [-1,1]){
          g.tri([0,1.15,2.7],[side*.56,1.15,1.15],[0,1.49,1.15],"#81969a");
          g.tri([side*.28,1.14,1.42],[side*3.84,.93,-1.52],[side*.34,1.13,-1.88],"#6e8792");
          g.tri([side*.30,1.26,-1.81],[side*1.64,1.29,-3.38],[side*.31,1.26,-3.38],"#738c96");
          g.tri([side*.28,1.29,-2.14],[side*.66,2.72,-3.28],[side*.32,1.29,-3.38],p.trim||"#697c86");
          g.box(side*.70,.35,-.65,.17,.50,.48,"#384046");
        }
        g.box(0,.34,1.4,.13,.46,.42,"#384046");g.box(0,1.04,-2.63,.71,.45,.30,"#34434a");
      }
      if(wreck){if(rotor)brokenRotor(g,2.65);buckle(g);}
    });
    list.push([id,p.x,p.y,p.z,p.yaw,p.pitch||0,-(p.bank||0)]);
    if(rotor&&!wreck){
      model("canal-airport/rotor",g=>{g.box(0,0,0,.18,.07,9.6,"#495256");g.box(0,0,0,9.6,.07,.18,"#495256");});
      const hub=BayFloatplaneArt.point(p,0,2.68,0);list.push(["canal-airport/rotor",hub.x,hub.y,hub.z,p.yaw+p.prop,p.pitch||0,-(p.bank||0)]);
    }
  }
  function planeMap(c,x,y,s,p,active,street){
    c.save();c.translate(x,y);c.rotate(p.yaw);
    const scale=street?s:Math.max(1,s);c.scale(scale,scale);
    if(p.rotor||p.jet){
      c.fillStyle=p.crashed?"#697574":p.trim;c.beginPath();
      if(p.rotor){c.ellipse(0,0,1,2.05,0,0,Math.PI*2);c.fill();c.fillRect(-.2,1.5,.4,2.1);
        c.rotate(p.crashed?.26:p.prop||0);c.fillStyle="#485459";c.fillRect(-4.6,-.10,p.crashed?5.9:9.2,.20);c.fillRect(-.10,p.crashed?-2:-4.6,.20,p.crashed?2.2:9.2);}
      else{c.moveTo(0,p.crashed?-1.8:-3);c.lineTo(p.crashed?2.3:3.8,1.6);c.lineTo(.5,1.35);c.lineTo(1.5,3.3);c.lineTo(-1.5,3.3);c.lineTo(-.5,1.35);c.lineTo(-3.8,1.6);c.closePath();c.fill();}
      c.restore();return;
    }
    c.fillStyle=p.crashed?"#875345":p.trim;
    c.fillRect(-3.9,-.77,p.crashed?6.1:7.8,1.2);c.fillRect(-1.45,2.67,2.9,.62);
    c.fillStyle=p.crashed?"#574b45":active?"#f5e9c9":"#ddd8c5";
    c.fillRect(-.54,-2.34,1.08,4.11);c.fillRect(-.24,1.77,.48,1.57);
    c.fillStyle="#59777d";c.fillRect(-.41,-.91,.82,1.08);c.restore();
  }
  class ClubPlane extends BayPelicanAir.Line{
    constructor(gate){
      super(BayPelicanAir.read(null));this.callsign=gate.name;this.originalGate=gate;this.parked=null;
      this.home={...BayPelicanAir.site("marlin"),name:"Marlin Field · "+gate.name,
        berth:{x:221.4,z:gate.z,yaw:Math.PI/2},exit:{x:217.2,y:.40,z:gate.z,yaw:Math.PI/2}};
      if(gate.x!=null){
        this.home={...this.home,...runwayPin,id:"marlin",wheels:true,trim:gate.trim,sport:gate.sport,jet:!!gate.jet,rotor:!!gate.rotor,
          berth:{x:gate.x,z:gate.z,yaw:Math.PI/2},exit:{x:gate.x+(gate.sport||gate.jet?1.5:0),z:gate.z+2.15,y:.13,yaw:Math.PI/2}};
      }
      if(gate.name==="Gannet 7")this.home.name="Tern Point Naval Air Station · Gannet 7";
      Object.assign(this.plane,this.home.berth,{wheels:!!this.home.wheels,trim:this.home.trim,sport:this.home.sport,jet:!!gate.jet,rotor:!!gate.rotor,
        kind:this.home.wheels?"landplane":"floatplane",y:this.home.wheels?.14:0,onWater:!this.home.wheels});
      this.plane.streetHull={reach:5,track:1.28,halfLength:3.55,lift:1.35,height:1.45};
    }
    get dock(){return this.parked||this.home;}
    get target(){return this.home;}
    controls(){return false;}
    berthNear(){return !this.plane.airborne&&Math.abs(this.plane.speed)<3.15&&Math.hypot(this.plane.x-this.home.berth.x,this.plane.z-this.home.berth.z)<5.2?this.home:null;}
  }
  function apron(list,model,see,t,lines,active){
    if(see({x:4,z:-273},157)){
      model("tern-station/field",g=>{
        const slab=(x,z,w,d,y,ink)=>g.box(x+w/2,y,z+d/2,w,.05,d,ink);
        for(const layer of [stationGround,stationDeck])for(const [x,z,w,d,y,ink] of layer)g.box(x+w/2,y/2-.01,z+d/2,w,y+.02,d,ink);
        for(let x=-127;x<136;x+=13)slab(x,-277.7,6,.30,.14,"#e6dcc1");
        for(const x of [-131,128])for(let i=0;i<6;i++)slab(x,-283+i*2.1,4.2,.74,.143,"#e3dfcb");
        for(const b of sheds){
          g.box(b.x,3.05,b.z+b.d/2,b.w,6,b.d*.03,"#66776b");
          for(const side of [-1,1])g.box(b.x+side*b.w/2,3.05,b.z,.32,6,b.d,"#798777");
          g.box(b.x,6.24,b.z,b.w+.6,.41,b.d+.6,"#627569");
          g.box(b.x,5.59,b.z-b.d/2,b.w,.85,.29,"#435b55");
          BayCutArt.signText(g,b===sheds[0]?"TERN POINT":"AIR STATION",.10,"#eee0b9",(u,v)=>[b.x-u,5.59+v,b.z-b.d/2-.15]);
        }
        g.box(tower.x,4,tower.z,tower.w,8,tower.d,"#b9b398");g.box(tower.x,9.1,tower.z,6.3,2.3,5.8,"#526f76");g.box(tower.x,10.45,tower.z,6.9,.36,6.4,"#788078");
        for(const x of [132,150]){g.box(x,1.56,-255,.23,3.1,.23,"#d8c5a4");g.box(x,3.2,-255,.48,.24,.45,"#e1a76a");}
        for(let x=-136;x<144;x+=10)for(const z of [-287,-268]){
          if(stationPaved(x,z))continue;
          g.cyl(x,.20,z,.085,.12,.28,6,"#bbe5d0");
        }
      });list.push(["tern-station/field",0,0,0]);
    }
    runwayArt(list,model,see,t);
    if(see(terminal,165)){
      model("marlin-field/gangway",g=>{
        for(let i=0;i<16;i++){
          const h=.04+.36*Math.min(1,i/15);g.box(i+.5,h-.07,0,.98,.14,4.4,i%4?"#b9a181":"#a38c70");
          if(i%4===0)for(const z of [-1.86,1.86])g.box(i+.5,h-.46,z,.20,.85,.20,"#7e7059");
        }
      });
      list.push(["marlin-field/gangway",200,0,5.3,0]);
      model("marlin-field/pier",g=>{
        g.box(0,.33,0,28,.30,3.10,"#ad9274");
        for(let x=-13;x<=13;x+=2){g.box(x,.493,0,.035,.015,3.04,"#856e5b");if(x%4===-1||x%4===3)g.box(x,-.12,-1.35,.25,1.12,.24,"#6e6558");}
        for(const gate of gates){const x=gate.z-1.8;g.box(x,.51,-.6,1.1,.035,.23,"#f7c169");g.box(x,.51,.9,1.1,.035,.23,"#f7c169");}
      });
      model("marlin-field/hangar",g=>{
        g.box(0,1.54,0,7.5,3.08,5.2,"#a9b4a1");g.box(0,3.23,0,8.2,.34,5.8,"#427b79");
        g.box(0,1.28,2.64,5.7,2.54,.08,"#465b60");
        for(let i=-2;i<=2;i++)g.box(i*1.06,2.14,2.69,.86,.56,.06,"#a8cbc2");
        g.box(-2.8,.74,2.78,.69,1.48,.08,"#dba377");g.box(3.1,4.1,0,.08,2,.08,"#655d56");
      });
      model("marlin-field/sock",g=>{for(let j=0;j<5;j++)g.box(0,-j*.055,j*.22,.33-j*.045,.34-j*.041,.23,j%2?"#ede3c8":"#dc7455");});
      model("marlin-field/buoy",g=>{g.cyl(0,.12,0,.36,.24,.44,8,"#e8b14d");g.box(0,.51,0,.10,.46,.10,"#ece5c4");});
      list.push(["marlin-field/pier",216,-.10,1.8,-Math.PI/2],["marlin-field/hangar",201,.01,-24,0],
        ["marlin-field/sock",204.1,5.01,-24,.52+.32*Math.sin(t*.48)]);
      for(const z of [-5,13])for(const x of [267,290,313,336])list.push(["marlin-field/buoy",x,0,z,0]);
    }
    for(const line of lines){
      const p=line.plane;
      if(!see(p,120))continue;
      if(p.crashed){
        if(line!==active)aircraftWreck(list,model,line);
        continue;
      }
      if(p.wheels){if(line!==active)landPlane(list,model,p);continue;}
      const close=see(p,38),trim=line.callsign==="Coral 7"?"#ce735d":line.callsign?"#487ba6":"#488276";
      if(line!==active&&!close){
        const id="marlin-field/distant/"+trim;
        model(id,g=>{
          g.box(0,1.72,0,1.24,1.1,4.1,"#e4dbc3");g.box(0,2.5,.7,1.16,.54,1.24,"#617775");
          g.box(0,2.73,.35,8.1,.15,1.48,trim);g.box(0,1.94,-2.76,.47,.52,2,"#e4dbc3");
          g.box(0,2.25,-3.48,2.9,.13,.74,trim);g.box(0,2.55,-3.5,.13,1.02,.8,trim);
          for(const x of [-.99,.99])g.box(x,.26,.02,.43,.39,4.28,"#938e7f");
        });
        list.push([id,p.x,p.y||0,p.z,p.yaw,p.pitch||0,-(p.bank||0)]);continue;
      }
      if(line!==active)BayFloatplaneArt.world(list,p,t,{near:true,pilot:false,guest:false,onWater:!p.airborne});
      if(line.callsign&&close&&!line.inside){
        const id="marlin-field/wingtips/"+trim;
        model(id,g=>{for(const x of [-3.68,3.68])g.box(x,2.83,.25,.57,.12,1.12,trim);});
        list.push([id,p.x,p.y||0,p.z,p.yaw,p.pitch||0,-(p.bank||0)]);
      }
    }
  }
  function canopy(list,model,hero,open){
    model("air-club/chute",g=>{
      const h=x=>4.4-.11*x*x;
      for(let i=-4;i<4;i++){
        const a=i*.7,b=(i+1)*.7,paint=i%3?"#dc8551":"#f3d68c";
        g.quad([a,h(a),-.91],[b,h(b),-.91],[b,h(b)+.20,.18],[a,h(a)+.20,.18],paint);
        g.quad([a,h(a)+.20,.18],[b,h(b)+.20,.18],[b,h(b)-.18,1.07],[a,h(a)-.18,1.07],paint);
      }
      for(const side of [-1,1])for(const z of [-.82,.94])g.pole([side*.31,1.38,0],[side*2.5,h(2.5),z],.022,"#c1b2a2",5);
    });
    list.push(["air-club/chute",hero.x,hero.y-(1-open)*1.2,hero.z,hero.yaw]);
  }
  function horizon(view,model){
    model("marlin-field/horizon",g=>{
      // Extend the coast below the playable terrain. The visible edge meanders around the bay.
      for(let z=-1200;z<960;z+=80){
        const edge=k=>200+22*Math.sin(k*.006)+12*Math.cos(k*.014);
        const a=edge(z),b=edge(z+80);
        g.quad([-1400,-2.2,z],[-1400,-2.2,z+80],[b,-2.2,z+80],[a,-2.2,z],"#9da88b");
        g.quad([a,-2.2,z],[b,-2.2,z+80],[b+5,-2.2,z+80],[a+5,-2.2,z],"#d6bd97");
        g.quad([a+5,-2.2,z],[b+5,-2.2,z+80],[1500,-2.2,z+80],[1500,-2.2,z],"#448e95");
      }
      // Keep the sea just under the surveyed shoreline and inside the terrain skirts.
      for(let z=960;z<2400;z+=80){
        g.quad([-1400,-.1,z],[-1400,-.1,z+80],[1500,-.1,z+80],[1500,-.1,z],"#448e95");
      }
    });
    view.draw("marlin-field/horizon");
  }
  window.BayMarlinField={gates,landGates,serviceGates,remoteGate,terminal,station,stationLand,runwayPin,runwayEnds,approachEnd,flightGuide,land,surface,runway,parkedContact,footGap,canopyFloor,buildings,chart,clubDockChart,landPlane,aircraftWreck,planeMap,ClubPlane,apron,canopy,horizon};
})();
