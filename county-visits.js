/* The public stair, visitors' gates and rooms use the same coordinates for prompts, art and saves. */
(() => {
  "use strict";
  const stairs={id:"clinic-stairs",kind:"clinic-stairs",name:"Palm County Clinic · ward stairs",x:-102.2,z:58.2};
  const landing={x:-102.2,z:44.8,y:4.08,yaw:0};
  const platform={x:-101.4,z:44.9,w:4,d:3.5,bottom:3.8,top:landing.y};
  const streetLip=platform.z-platform.d/2,stairLip=platform.z+platform.d/2;
  const wardDoor=BayPalmClinic.site.wardDoor;
  const wardLeaf={x:wardDoor.x,z:wardDoor.z,w:.08,d:1.66,bottom:landing.y,top:landing.y+2.44};
  const westRail=stairs.x-1.15,eastRail=stairs.x+1.16,railFoot=57.74;
  const railHeight=1.1,railRadius=.055,doorClearance=.47;
  const landingEndWall={
    x:(westRail+wardDoor.x)/2,z:streetLip+.09,w:wardDoor.x-westRail+.20,d:.18,
    bottom:platform.top,top:7.07
  };
  const landingWestWall={
    x:westRail,z:(streetLip+.07+stairLip-.06)/2,w:.13,d:stairLip-streetLip,
    bottom:platform.top,top:7.04
  };
  const rails=[
    [eastRail,stairLip-.06,wardDoor.x,stairLip-.06,landing.y,landing.y],
    ...[westRail,eastRail].map(x=>[x,stairLip-.06,x,railFoot,landing.y,stairFloor(stairs.x,railFoot)])
  ];
  const lowerWestWall={x:-103.51,z:58.43,w:.15,d:2.06,bottom:.13,top:3.49};
  const stairVehicleBlocks=[lowerWestWall,{x:stairs.x,z:(46.6+58.5)/2,w:2.4,d:58.5-46.6}];
  const stairWalls=[lowerWestWall,landingEndWall,landingWestWall];
  const stairCamera=[
    platform,
    {x:-94.65,z:49.45,w:9.86,d:18.5,bottom:3.94,top:7.30},
    ...stairWalls,
    {x:-101.55,z:44.94,w:4,d:3.35,bottom:6.97,top:7.17},
    {x:-101.51,z:58.53,w:3.96,d:2.1,bottom:3.61,top:3.83}
  ];
  for(let i=0;i<6;i++){
    const z=57.82-(i+.5)*(11.32/6),roof=3.70+(i+.5)*3.38/6;
    stairCamera.push({x:-101.59,z,w:3.97,d:11.32/6,bottom:roof-.28,top:roof+.28},
      {x:-103.48,z,w:.15,d:11.32/6,bottom:stairFloor(stairs.x,z),top:stairFloor(stairs.x,z)+.88});
  }
  const beds=[{x:23.6,z:5,id:"window",name:"Odessa King",colors:["#8b604e","#c4d8cc","#648082"],line:"They told me to rest. I can still hear that ice truck from the second floor."},
    {x:23.6,z:15,id:"court",name:"Luís Mena",colors:["#b38360","#8cb5b1","#536d78"],line:"From this window you can tell which way the ferry's going by the gulls."}];
  const yard={x:14.2,z:5,name:"Wall ball",yardGame:true},table={x:12,z:5,name:"Annex dominoes",yardGame:true};
  function underLanding(x,z,y){
    return y<platform.bottom-1.70&&Math.abs(x-platform.x)<=platform.w/2&&z>=streetLip&&z<=stairLip;
  }
  function stairFloor(x,z,feetY=Infinity){
    if(underLanding(x,z,feetY))return null;
    if(x>=-103.36&&x<=wardDoor.x-.05&&z>=streetLip&&z<=stairLip)return landing.y;
    if(Math.abs(x-stairs.x)>1.2||z<43.5||z>59.1)return null;
    return .16+3.92*Math.max(0,Math.min(1,(58.5-z)/11.9));
  }
  // Signed distance is still useful after a knockback leaves a player's center inside a solid.
  function boxGap(dx,dz){
    if(dx<=0||dz<=0)return Math.max(dx,dz);
    return Math.hypot(dx,dz);
  }
  function concreteGap(x,z,r,y){
    const stairZ=Math.max(46.6,Math.min(z,58.5));
    const rise=stairFloor(stairs.x,stairZ)-y-.40;
    if(rise<=0)return Infinity;
    const horizontal=boxGap(Math.abs(x-stairs.x)-1.2,Math.max(46.6-z,z-58.5))-r;
    return Math.max(horizontal,-rise);
  }
  function guardGap(rail,x,z,r,y){
    const [ax,az,bx,bz,ay,by]=rail;
    const t=Math.max(0,Math.min(1,ax===bx?(z-az)/(bz-az):(x-ax)/(bx-ax)));
    const base=ay+(by-ay)*t;
    if(y+1.70<base||y>base+railHeight)return Infinity;
    return Math.hypot(x-(ax+(bx-ax)*t),z-(az+(bz-az)*t))-r-railRadius;
  }
  function jambGap(x,z,r){
    if(z<=streetLip-r||z>=stairLip+r)return Infinity;
    return boxGap(wardDoor.x-.06-x,.83-Math.abs(z-wardDoor.z))-r;
  }
  function stairClear(x,z,r,y,from,wardLocked=false){
    if(x<=-104.2||x>=-99.1||z<=42.5||z>=60)return true;
    let touching=false,improving=false;
    function blocked(gap,previous){
      if(gap<0){
        touching=true;
        if(!from||previous>=0||gap<previous-.000001)return true;
      }
      if(previous<0&&gap>previous+.000001)improving=true;
      return false;
    }
    for(const wall of stairWalls){
      if(y+1.70<=wall.bottom||y>=wall.top)continue;
      const landside=from&&y>=landing.y-.40&&from.z>=streetLip&&from.z<=stairLip&&
        from.x>=westRail&&from.x<=wardDoor.x;
      const gap=(px,pz)=>boxGap((landside&&wall===landingWestWall?px-wall.x:Math.abs(px-wall.x))-wall.w/2,
        (landside&&wall===landingEndWall?pz-wall.z:Math.abs(pz-wall.z))-wall.d/2)-r;
      if(blocked(gap(x,z),from?gap(from.x,from.z):Infinity))return false;
    }
    // At sidewalk level the flight is solid concrete, including its back face under the landing.
    if(blocked(concreteGap(x,z,r,y),from?concreteGap(from.x,from.z,r,y):Infinity))return false;
    for(const rail of rails){
      if(blocked(guardGap(rail,x,z,r,y),from?guardGap(rail,from.x,from.z,r,y):Infinity))return false;
    }
    if(y>landing.y-1.70&&y<7.10&&blocked(jambGap(x,z,r),from?jambGap(from.x,from.z,r):Infinity))return false;
    if(wardLocked&&y+1.70>wardLeaf.bottom&&y<wardLeaf.top){
      // If the door shuts on a shoulder at the sill, only the landing side offers a way back.
      const atSill=from&&Math.abs(from.x-wardLeaf.x)<wardLeaf.w/2+r;
      const gap=(px,pz)=>boxGap((atSill?wardLeaf.x-px:Math.abs(px-wardLeaf.x))-wardLeaf.w/2,
        Math.abs(pz-wardLeaf.z)-wardLeaf.d/2)-r;
      if(blocked(gap(x,z),from?gap(from.x,from.z):Infinity))return false;
    }
    return !touching||improving;
  }
  function stairStand(x,z,y){
    // Keep visitors saved against an older edge on the walkable side of its replacement.
    if(stairClear(x,z,.36,y))return {x,z,y};
    const inset=.43;
    x=Math.max(westRail+inset,x);
    if(z>stairLip-.06-inset){
      if(z<=stairLip&&x>eastRail-inset)z=stairLip-.06-inset;
      else x=Math.min(x,eastRail-inset);
    }
    z=Math.max(z,landingEndWall.z+landingEndWall.d/2+.37);
    if(Math.abs(z-wardDoor.z)>doorClearance)x=Math.min(x,wardDoor.x-.06-.37);
    return {x,z,y:stairFloor(x,z)};
  }
  function atWardDoor(p,reach){
    return Math.abs(p.y-wardDoor.y)<.4&&p.x>=wardDoor.x-reach&&p.x<=wardDoor.x&&Math.abs(p.z-wardDoor.z)<=doorClearance;
  }
  function mapStairRails(c){
    c.beginPath();
    for(const [ax,az,bx,bz] of rails){c.moveTo(ax,az);c.lineTo(bx,bz);}
    c.strokeStyle="#416c68";c.lineWidth=railRadius*2;c.stroke();
    c.fillStyle="#416c68";
    for(const wall of [landingEndWall,landingWestWall])c.fillRect(wall.x-wall.w/2,wall.z-wall.d/2,wall.w,wall.d);
  }
  function wardLeafYaw(locked){return locked?0:-Math.PI/2;}
  function onUpperLanding(player){
    if(!player||player.driving||player.y<landing.y-.65)return false;
    const support=stairFloor(player.x,player.z,player.y);
    return support!==null&&support>=landing.y-.4&&Math.abs(support-(player.y??0))<=.25;
  }
  function mapWardDoor(c,player,locked,scale){
    if(!onUpperLanding(player))return;
    const hingeZ=wardLeaf.z+wardLeaf.d/2,ink=Math.max(wardLeaf.w,1.4/scale);
    c.save();c.translate(wardLeaf.x,hingeZ);
    // Cut away only the recessed vestibule so the open leaf is visible against its floor.
    c.fillStyle="#afbcb2";c.fillRect(-.06,-wardLeaf.d,1.98,wardLeaf.d);
    c.strokeStyle="#497572";c.lineWidth=.12;c.beginPath();
    c.moveTo(0,-wardLeaf.d);c.lineTo(1.92,-wardLeaf.d);c.lineTo(1.92,0);c.lineTo(0,0);c.stroke();
    c.rotate(-wardLeafYaw(locked));c.fillStyle="#395e5c";c.fillRect(-ink/2,-wardLeaf.d,ink,wardLeaf.d);
    c.fillStyle="#a2c0b7";c.fillRect(-ink/2,-wardLeaf.d/2-.44,ink,.88);c.restore();
  }
  function atExit(r){return r.visiting&&Math.hypot(r.x-5,r.z-5)<1.65;}
  function activity(r){
    const place=r.place==="county"?yard:r.place==="island"?table:null;
    return place&&Math.hypot(r.x-place.x,r.z-place.z)<1.55?place:null;
  }
  function incoming(patient,bed){
    return {x:bed.x,z:bed.z,y:0,yaw:-Math.PI/2,name:patient?.name||bed.name,colors:patient?.colors||bed.colors,
      role:"local",id:"ward-"+bed.id,line:patient?.careThanks||bed.line,streetPost:true};
  }
  function bindBeds(r,ward){
    r.inpatients=BayRescue.wardPatients(ward);r.wardRev=ward?.rev||0;
    if(!r.actors)return;
    for(const [i,bed] of beds.entries()){
      const patient=r.inpatients[i],occupant=r.actors[i+1];
      if(occupant.down||occupant.name===(patient?.name||bed.name))continue;
      const berth=BayRecoveryWard.bays[i+1];
      r.actors[i+1]={...incoming(patient,bed),bed,x:berth.x,z:berth.z-.46};
    }
  }
  function turn(r,time,book){
    if(r.place==="county"){
      if(!r.ball){r.ball={at:time,hits:0};r.yaw=Math.PI;r.pitch=-.19;return "F to return at the chalk line. Step back with S to leave the court.";}
      const t=(time-r.ball.at)/1.48;
      if(t<.60)return "Too early. Watch the ball come back.";
      if(t>1.14){const n=r.ball.hits;r.ball=null;return "Ball down. Rally of "+n+". Press F to serve again.";}
      r.ball.hits++;book.wallBest=Math.max(book.wallBest||0,r.ball.hits);r.ball.at=time;
      return "Return "+r.ball.hits+" · Yard record "+book.wallBest;
    }
    if(!r.tiles){
      const pips=[0,1,2,3,4,5,6];
      for(let i=pips.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pips[i],pips[j]]=[pips[j],pips[i]];}
      r.tiles={open:pips[0],hand:[[pips[2],pips[3]],[pips[1],pips[0]],[pips[1],pips[2]]],slot:0,laid:[[pips[0],pips[0]]]};
      r.finishedTiles=null;r.tileRejectAt=null;r.yaw=Math.PI;r.pitch=-.54;
      return "A/D to choose a tile, F to match the open end. S to leave the table.";
    }
    const q=r.tiles,tile=q.hand[q.slot];
    if(!tile.includes(q.open)){r.tileRejectAt=time;return "That end has "+q.open+". Choose a tile with the same pips.";}
    const next=tile[tile[0]===q.open?1:0];q.laid.push([q.open,next]);q.open=next;q.hand.splice(q.slot,1);q.slot=0;
    if(!q.hand.length){book.dominoes=(book.dominoes||0)+1;r.finishedTiles={laid:q.laid,until:time+4};r.tiles=null;return "Domino. The keeper enters your game in the visitors’ book.";}
    return "Laid. The open end is "+q.open+".";
  }
  function selection(r,delta){const q=r.tiles;if(!q)return false;q.slot=(q.slot+delta+q.hand.length)%q.hand.length;r.tileRejectAt=null;return true;}
  function hint(r,time){
    if(r.tiles){const q=r.tiles;return "Open "+q.open+" · A/D choose · F lay "+q.hand[q.slot].join(" | ");}
    if(r.ball){const t=(time-r.ball.at)/1.48;return t<.6?"Ball out · watch the wall":t<=1.14?"Return now · F":"Ball down · F to collect";}
    const a=activity(r);return a===yard?"Serve a wall ball":a===table?"Sit in on dominoes":"";
  }
  function fixtures(g,r){
    if(r.place==="county"||r.place==="island"){
      const color=r.place==="island"?"#667c7d":"#756f61";
      for(const middle of [3.38,6.63]){
        for(const y of [.18,1.58,2.64])g.box(7.4,y,middle,.12,.08,1.66,"#516761");
        for(let i=-2;i<=2;i++)g.box(7.4,1.35,middle+i*.34,.065,2.60,.065,"#556963");
      }
      g.box(7.4,2.72,5,.16,.13,4.9,"#697d73");
      for(const z of [3.3,5.2]){g.box(3.12,.47,z,.94,.19,1.38,color);g.box(3.12,.62,z,.89,.11,1.31,"#92a394");g.box(3.12,.72,z-.40,.76,.09,.34,"#cec7b0");}
      g.box(6.95,1.68,2.61,.58,.37,.06,color);
    }
    if(r.place==="county"){
      g.box(yard.x,1.44,2.74,3.78,2.84,.10,"#476d65");
      const mark=(u,y,w,h,color)=>g.quad([yard.x+u-w/2,y-h/2,2.800],[yard.x+u+w/2,y-h/2,2.800],[yard.x+u+w/2,y+h/2,2.800],[yard.x+u-w/2,y+h/2,2.800],color);
      mark(0,.70,3.48,.035,"#d7bb81");mark(0,2.03,3.48,.044,"#d7bb81");
      for(const s of [-1,1])mark(s*1.72,1.365,.036,1.36,"#d7bb81");
      BayCutArt.signText(g,"WALL BALL",.068,"#eee2bd",(u,v)=>[yard.x-u,2.46+v,2.803]);
      for(const [u,y] of [[-.31,1.58],[-.25,1.37],[-.13,1.50],[.16,1.52],[.23,1.40],[.12,1.65]])mark(u,y,.084,.021,"#83998a");
      g.box(yard.x,.019,4.35,3.62,.028,3.32,"#8a9483");
      for(const s of [-1,1])g.box(yard.x+s*1.70,.040,4.24,.044,.012,3.04,"#e2d6ae");
      g.box(yard.x,.041,4.03,3.43,.014,.071,"#e8d7a6");
      g.box(yard.x,.040,5.74,3.43,.013,.042,"#ded1a8");
    }else if(r.place==="island"){
      g.box(table.x,.71,4.00,2.04,.17,1.13,"#946b4a");g.box(table.x,.802,4.00,1.92,.021,1.01,"#426f61");
      for(const x of [11.24,12.76])for(const z of [3.62,4.39])g.box(x,.37,z,.083,.69,.085,"#756452");
      g.box(12,.846,4.405,1.15,.064,.092,"#b99c6c");
      g.box(12,1.73,2.61,1.71,.41,.077,"#48655e");
      BayCutArt.signText(g,"DOMINOES",.043,"#efe1b7",(u,v)=>[12-u,1.73+v,2.656]);
    }
  }
  function ballPosition(r,t){
    if(!r.ball)return {x:yard.x-.67,y:.17,z:5.11};
    const u=Math.max(0,(t-r.ball.at)/1.48);
    if(u>1.14){
      const roll=Math.min((u-1.14)*2,1);
      return {x:yard.x-.22-roll*.45,y:.17,z:5.04+roll*.07};
    }
    const toWall=u<.39,travel=toWall?u/.39:Math.min((u-.39)/.61,1);
    const z=toWall?5.04-2.12*travel:2.92+2.12*(1-(1-travel)**2);
    const y=toWall?.98+.54*travel+.28*Math.sin(travel*Math.PI):
      1.52-.53*travel-.39*Math.sin(travel*Math.PI);
    return {x:yard.x-.22+.24*Math.sin(u*Math.PI),y:u>1?y-(u-1)*5.85:y,z,contact:Math.abs(u-.39)<.045,ready:u>=.60};
  }
  const pipPoints=[
    [],[[0,0]],[[-1,1],[1,-1]],[[-1,1],[0,0],[1,-1]],
    [[-1,1],[1,1],[-1,-1],[1,-1]],[[-1,1],[1,1],[0,0],[-1,-1],[1,-1]],
    [[-1,1],[1,1],[-1,0],[1,0],[-1,-1],[1,-1]]
  ];
  const houseChain=[[3,3],[3,1]],houseRack=[[2,5],[4,0],[1,6]];
  function tileLayout(r,t,chainTile,rackTile){
    const chain=r.tiles?.laid||(r.finishedTiles?.until>t?r.finishedTiles.laid:houseChain);
    for(let i=0;i<chain.length;i++)chainTile(chain[i],table.x+.60-i*.40,3.67);
    const hand=r.tiles?.hand||(chain===houseChain?houseRack:[]);
    for(let i=0;i<hand.length;i++){
      const chosen=i===r.tiles?.slot,age=chosen&&r.tileRejectAt!=null?t-r.tileRejectAt:1;
      const rejected=age>=0&&age<.35,nudge=rejected?.049*Math.sin(age*48)*(1-age/.35):0;
      rackTile(hand[i],table.x+.35-i*.35+nudge,4.39,chosen,rejected);
    }
  }
  function activityCamera(r){
    if(r.place==="county"&&r.ball)return {x:yard.x,z:6.61,y:1.58,yaw:Math.PI,pitch:-.19,focal:1.39};
    if(r.place==="island"&&r.tiles)return {x:table.x,z:4.96,y:2.22,yaw:Math.PI,pitch:-.96,focal:1.92};
    return null;
  }
  function activityDraw(view,model,r,t){
    if(r.place!=="county"&&r.place!=="island")return;
    const p=r.place==="county"?yard:table;
    if(Math.abs(r.x-p.x)>21||Math.abs(r.z-p.z)>21)return;
    const now=r.yardTime??t;
    if(r.place==="county"){
      model("county/yard-ball",g=>{
        for(const [h,top,bottom,depth,c] of [[-.087,.119,.051,.070,"#be673a"],[-.029,.133,.119,.046,"#d47a42"],[.007,.133,.133,.026,"#613f32"],[.045,.114,.133,.050,"#e38b4b"],[.092,.043,.114,.045,"#e99a58"]])
          g.cyl(0,h,0,top,bottom,depth,8,c);
      });
      const q=ballPosition(r,now);view.draw("county/yard-ball",q.x,q.y,q.z,0,(now-(r.ball?.at||now))*4.2);
      if(q.contact){
        model("county/chalk-dust",g=>{for(const [x,y] of [[-.20,.03],[.20,.14],[-.14,.18],[.16,-.12]])g.tri([x,y,0],[x+.065,y+.031,0],[x+.036,y+.08,0],"#decba7");});
        view.draw("county/chalk-dust",q.x,1.49,2.811);
      }
      if(q.ready){
        model("county/return-line",g=>g.quad([-1.7,.057,-.042],[1.7,.057,-.042],[1.7,.057,.042],[-1.7,.057,.042],"#f8de82"));
        view.draw("county/return-line",yard.x,0,4.03);
      }
      return;
    }
    function half(n,x,y,z,flat){
      const id="annex/domino-"+n;
      model(id,g=>{
        g.box(0,0,0,.229,.184,.053,"#eddfb5");
        g.quad([-.110,-.091,.030],[.110,-.091,.030],[.110,-.076,.030],[-.110,-.076,.030],"#766d52");
        for(const [u,v] of pipPoints[n]){
          const a=u*.059,b=v*.053,d=.019;
          g.quad([a-d,b+.011,.030],[a+.008,b+d,.030],[a+d,b-.009,.030],[a-.008,b-d,.030],"#293f3b");
        }
      });
      view.draw(id,x,y,z,flat?Math.PI/2:0,flat?-Math.PI/2:-.49);
    }
    tileLayout(r,now,(tile,x,z)=>{
      half(tile[0],x+.094,.844,z,true);half(tile[1],x-.094,.844,z,true);
    },(tile,x,z,chosen,rejected)=>{
      const lift=chosen?.077:0;
      half(tile[0],x,.974+lift,z,false);half(tile[1],x,1.141+lift,z-.089,false);
      if(chosen){
        const id=rejected?"annex/domino-no-match":"annex/domino-marker";
        model(id,g=>g.tri([-.065,0,0],[0,.080,0],[.065,0,0],rejected?"#e59373":"#f5c664"));
        view.draw(id,x,.881,z+.04);
      }
    });
  }
  function paintGame(c,r,close){
    const fill=(x,z,w,d,color)=>{c.fillStyle=color;c.fillRect(x-w/2,z-d/2,w,d);};
    const dot=(x,z,size,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,z,size,0,Math.PI*2);c.fill();};
    const t=r.yardTime||0;
    if(r.place==="county"){
      fill(yard.x,4.36,3.70,3.57,"#879384");fill(yard.x,2.60,3.81,.18,"#3e655e");
      for(const s of [-1,1])fill(yard.x+s*1.70,4.25,.046,3.04,"#ded2ac");
      fill(yard.x,5.74,3.43,.044,"#ded2ac");
      const q=ballPosition(r,t);
      fill(yard.x,4.03,3.43,.075,q.ready?"#f9d981":"#e4d1a1");
      if(close){
        for(let k=0;k<4;k++)fill(yard.x-1.23+k*.83,2.61,.48,.032,"#a6b3a0");
        dot(q.x+.068*q.y,q.z+.105*q.y,.107,"#66756a");
        if(q.contact){c.strokeStyle="#e9dbb7";c.lineWidth=.018;c.beginPath();c.arc(q.x,2.77,.245,0,Math.PI*2);c.stroke();}
      }
      dot(q.x,q.z-(close?q.y*.09:0),close?.13:.17,"#e38a4b");return;
    }
    fill(table.x,4.00,2.04,1.13,"#9f784f");fill(table.x,4.00,1.91,1.01,"#3f6b59");
    if(close)for(const x of [11.06,12.94])for(const z of [3.50,4.50])dot(x,z,.016,"#d3b27d");
    fill(table.x,4.47,1.20,.060,"#bc996e");
    function tileFace(tile,x,z,rack){
      fill(x,z,rack?.239:.382,rack?.376:.23,"#eddfb5");
      fill(x,z,rack?.224:.012,rack?.011:.218,"#918572");
      if(!close)return;
      for(const [k,n] of tile.entries())for(const [a,b] of pipPoints[n]){
        const off=k?.094:-.094;
        dot(x+(rack?a*.061:-off+b*.051),z+(rack?-off-b*.051:a*.060),.018,"#273e38");
      }
    }
    tileLayout(r,t,(p,x,z)=>tileFace(p,x,z,false),(p,x,z,chosen,rejected)=>{
      const center=z-(chosen?.095:.062);
      if(chosen)fill(x,center,.29,.427,rejected?"#e59373":"#e4b760");
      tileFace(p,x,center,true);
    });
  }
  function activityMap(c,r){
    if(r.place!=="county"&&r.place!=="island")return;
    c.save();c.translate(.5,.5);c.scale(.2,.2);paintGame(c,r,false);c.restore();
  }
  function activityCloseup(c,r){
    if(!activityCamera(r))return false;
    const court=r.place==="county",w=c.canvas.width,h=c.canvas.height;
    const s=court?Math.min(w/5.8,h/5.3):Math.min(w/3.25,h/2.45);
    c.save();c.fillStyle=court?"#777d70":"#526962";c.fillRect(0,0,w,h);
    c.translate(w*.5,h*.49);c.scale(-s,s);c.translate(court?-yard.x:-table.x,court?-4.24:-4.0);
    paintGame(c,r,true);c.restore();return true;
  }
  function exterior(list,model,see,wardLocked=false){
    if(!see(stairs,115))return;
    model("clinic/upper-ward",g=>{
      // The lower landing opens east into receiving. The upper doorway opens into the ward.
      g.box(-101.51,.105,58.40,3.88,.11,2.08,"#c4beb0");
      g.box(-101.51,3.72,58.53,3.96,.21,2.1,"#b6c7b8");
      const lower=lowerWestWall;
      g.box(lower.x,(lower.bottom+lower.top)/2,lower.z,lower.w,lower.top-lower.bottom,lower.d,"#789e95");
      // Both exposed landing faces meet the canopy. Their clerestory panes sit in solid jambs.
      for(const wall of [landingEndWall,landingWestWall]){
        const west=wall===landingWestWall,middle=west?wall.z:wall.x,length=west?wall.d:wall.w;
        const left=middle-length/2,right=middle+length/2,thickness=west?wall.w:wall.d;
        const sill=wall.bottom+1.62,head=wall.top-.33,jamb=.20,mullion=.07;
        const panel=(a,b,y0,y1,color,depth=thickness)=>{
          const along=(a+b)/2,height=y1-y0;
          g.box(west?wall.x:along,(y0+y1)/2,west?along:wall.z,west?depth:b-a,height,west?b-a:depth,color);
        };
        panel(left,right,wall.bottom,sill,"#bdcdc1");
        panel(left,right,wall.bottom,wall.bottom+.16,"#6e8b82",thickness+.01);
        panel(left,right,wall.bottom+.88,wall.bottom+.99,"#73958c",thickness+.026);
        panel(left,right,sill,sill+.07,"#52736d");
        panel(left,right,head-.07,head,"#52736d");
        panel(left,right,head,wall.top,"#bdcdc1");
        for(const [a,b,color] of [
          [left,left+jamb,"#a9bdb1"],[left+jamb,middle-mullion/2,"#adc7c1"],
          [middle-mullion/2,middle+mullion/2,"#52736d"],
          [middle+mullion/2,right-jamb,"#adc7c1"],[right-jamb,right,"#a9bdb1"]
        ])panel(a,b,sill+.07,head-.07,color);
      }
      const x=-103.48;
      g.pole([x,3.66,57.82],[x,7.02,46.5],.09,"#416c68",5);
      for(let i=0;i<7;i++){
        const z=57.54-i*1.84,y=stairFloor(-102.2,z);
        g.box(x,y+1.46,z,.13,2.96,.10,"#668c83");
        g.box(x,y+.39,z,.15,.78,1.87,"#acbdab");
      }
      g.quad([-103.57,3.70,57.82],[-99.60,3.70,57.82],[-99.60,7.08,46.5],[-103.57,7.08,46.5],"#9aafa6");
      g.box(-101.55,7.07,44.94,4.0,.19,3.35,"#9aafa6");
      for(let i=0;i<20;i++){
        const z=58.5-(i+.5)*.595,y=.16+3.92*(i+1)/20;
        g.box(stairs.x,y/2,z,2.4,y,.598,i%2?"#aab2a5":"#bec2b1");
        const edge=z+.267,l=stairs.x-1.06,r=stairs.x+1.06,top=y+.005;
        g.quad([l,top,edge-.056],[l,top,edge],[r,top,edge],[r,top,edge-.056],"#e2d3a4");
      }
      g.box(platform.x,(platform.top+platform.bottom)/2,platform.z,platform.w,platform.top-platform.bottom,platform.d,"#adb0a0");
      for(const [ax,az,bx,bz,ay,by] of rails){
        const level=ay===by,count=Math.ceil(Math.hypot(bx-ax,bz-az)/(level ? .22 : 1.35));
        if(ax===eastRail){
          // Close the drop beside the ward without occupying the ground-floor passage beneath it.
          const dx=ax===bx?-.022:0,dz=ax===bx?0:.022;
          const a=[ax-dx,ay,az-dz],b=[bx-dx,by,bz-dz],c=[bx+dx,by,bz+dz],d=[ax+dx,ay,az+dz];
          const up=([x,y,z])=>[x,y+.90,z];
          g.quad(a,up(a),up(b),b,"#a4b6a9");g.quad(c,up(c),up(d),d,"#a4b6a9");
          g.quad(up(a),up(d),up(c),up(b),"#65877d");
          g.quad(a,d,up(d),up(a),"#819a8d");g.quad(b,up(b),up(c),c,"#819a8d");
        }
        for(const height of [.16,.55,railHeight]){
          g.pole([ax,ay+height,az],[bx,by+height,bz],height===railHeight?railRadius:.035,"#416c68",6);
        }
        for(let i=0;i<=count;i++){
          const t=i/count,width=(i===0||i===count||!level) ? .08 : .045;
          g.box(ax+(bx-ax)*t,ay+(by-ay)*t+railHeight/2,az+(bz-az)*t,width,railHeight,width,"#548078");
        }
      }
      // Seen from the ward doorway, the descending flight is to the right (+Z).
      const signX=landingWestWall.x+landingWestWall.w/2+.032,signY=landing.y+1.39,signZ=45.05;
      g.box(signX,signY,signZ,.055,.36,1.55,"#396a68");
      BayCutArt.signText(g,"STAIRS",.031,"#f4e8cc",(u,v)=>[signX+.031,signY+v,signZ-.21+u]);
      const arrow=(u,v)=>[signX+.032,signY+v,signZ+u];
      g.quad(arrow(.28,-.025),arrow(.28,.025),arrow(.55,.025),arrow(.55,-.025),"#f4e8cc");
      g.tri(arrow(.53,.09),arrow(.67,0),arrow(.53,-.09),"#f4e8cc");
      // The doorway opens into a recess on the ward side of the landing.
      for(const [z,d] of [[42.07,3.74],[52.23,12.94]])g.box(-94.65,5.53,z,9.86,3.18,d,"#c0cebb");
      g.box(-93.71,5.53,44.85,7.98,3.18,2.05,"#91a8a1");
      g.box(-98.66,6.84,44.85,1.85,.56,1.94,"#c0cebb");
      g.box(-98.66,4.01,44.85,1.85,.14,1.94,"#afbcb2");
      g.box(-94.65,7.2,49.45,10.26,.19,18.9,"#709088");
      for(const z of [43,48.2,53.4,56.8]){g.box(-99.64,5.75,z,.09,1.28,2.05,"#80a3a0");g.box(-89.66,5.75,z,.09,1.28,2.05,"#80a3a0");}
      for(const side of [-1,1])g.box(wardDoor.x,5.30,wardDoor.z+side*.88,.12,2.44,.10,"#497572");
      g.box(wardDoor.x,wardLeaf.top+.024,wardDoor.z,.12,.062,1.86,"#497572");
      g.box(-99.74,6.74,44.9,.09,.42,1.64,"#396a68");
      BayCutArt.signText(g,"WARD 2",.050,"#f4e8cc",(u,v)=>[-99.795,6.74+v,44.9-u]);
    });list.push(["clinic/upper-ward",0,0,0]);
    model("clinic/ward-door",g=>{
      const height=wardLeaf.top-wardLeaf.bottom,middle=-wardLeaf.d/2,face=-wardLeaf.w/2;
      g.box(0,height/2,middle,wardLeaf.w,height,wardLeaf.d,"#537a72");
      g.box(face-.004,.24,middle,.008,.42,wardLeaf.d-.12,"#819791");
      g.box(face-.007,1.68,middle,.014,.77,.97,"#395e5c");
      g.box(face-.017,1.68,middle,.008,.68,.88,"#a2c0b7");
      g.box(face-.008,1.04,-wardLeaf.d+.15,.016,.27,.11,"#b6c4b9");
    });
    list.push(["clinic/ward-door",wardLeaf.x,wardLeaf.bottom,wardLeaf.z+wardLeaf.d/2,wardLeafYaw(wardLocked)]);
  }
  const shows=[
    {name:"The Paper Moon",prop:"silver moon",finish:"Step through the paper moon",exit:"Cine Luna’s stage crew opens the scenery onto the street."},
    {name:"Carnival of Fins",prop:"painted marlin",finish:"Ride the giant marlin float",exit:"The painted marlin rolls out with the Sundown parade."},
    {name:"The Last Broadcast",prop:"radio star",finish:"Step into the radio serial",exit:"A live cut takes the story from the cell block to the city."}
  ];
  const rooms={
    county:{meal:[[10,5],[10,15],[5,15]],shop:[[5,25],[15,25],[20,25]],yard:[35,15],door:[[50,5],[55,15],[40,25]]},
    island:{meal:[[16.5,5.2],[20,5],[25,5]],shop:[[5,20],[15,15],[25,20]],yard:[25,25],door:[[55,25],[65,35],[45,15]]}
  };
  function readCall(v){
    if(!v||!Number.isInteger(v.bill)||v.bill<0||v.bill>2)return null;
    const c={bill:v.bill,stage:Number.isInteger(v.stage)&&v.stage>=0&&v.stage<=4?v.stage:0};
    if(c.stage===4&&v.live===true){c.live=true;c.mark=Number.isInteger(v.mark)?Math.max(-2,Math.min(3,v.mark)):0;}
    return c;
  }
  const paradeTurns=[1,-1,1],radioTakes=[-1,1,-1];
  function finaleLine(c){
    if(c.bill===0)return "Backdrop "+(c.mark===1?"aligned":"at "+c.mark)+" · A/D wind to +1 · F open the moon";
    if(c.mark===3)return c.bill===1?"F · Sound the float horn at the parade gate":"F · Cue the city broadcast";
    if(c.bill===1)return "Float gate "+(c.mark+1)+" of 3 · "+(paradeTurns[c.mark]>0?"D right":"A left");
    return "Studio cue "+(c.mark+1)+" of 3 · "+(radioTakes[c.mark]<0?"A for surf":"D for thunder");
  }
  function finalKey(r,key){
    const c=r.call;if(!c?.live||!["KeyA","KeyD","ArrowLeft","ArrowRight"].includes(key))return false;
    const d=key==="KeyD"||key==="ArrowRight"?1:-1;
    if(c.bill===0)c.mark=Math.max(-2,Math.min(2,c.mark+d));
    else if(c.mark<3)c.mark=(c.bill===1?paradeTurns:radioTakes)[c.mark]===d?c.mark+1:0;
    return true;
  }
  function cue(r){
    if(!r.call||r.visiting)return null;
    const {stage,bill}=r.call,site=rooms[r.place];if(!site)return null;
    const show=shows[bill],dish=["red rice","lime stew","orange rolls"][bill];
    const [where,label]=[
      [[5,5],"Answer morning count · Join "+show.name],
      [site.meal[bill],"Lunch line · Collect "+dish],
      [site.shop[bill],"Workshop · Finish the "+show.prop],
      [site.yard,r.cueBeat==null?"Yard rehearsal · Start the count-in":"Hit your cue · "+(beatOpen(r)?"NOW":"wait for the downbeat")],
      [site.door[bill],r.call.live?finaleLine(r.call):show.finish]
    ][stage];
    return {x:where[0],z:where[1],label,castCall:true};
  }
  function beatOpen(r){const beat=((r.yardTime||0)-r.cueBeat)%1.2;return beat>=.47&&beat<.97;}
  function act(r){
    const p=cue(r);if(!p||Math.hypot(p.x-r.x,p.z-r.z)>1.85)return null;
    const c=r.call,show=shows[c.bill];
    if(c.stage===3){
      if(r.cueBeat==null){r.cueBeat=r.yardTime||0;return {line:"Listen to the count with your eyes on the cue light. Press F when it turns green."};}
      if(!beatOpen(r))return {line:"Early. The next downbeat is yours."};
      r.cueBeat=null;
    }
    if(c.stage===4){
      if(!c.live){c.live=true;c.mark=0;return {line:finaleLine(c)};}
      return c.mark===(c.bill===0?1:3)?{done:true,line:show.exit}:{line:finaleLine(c)};
    }
    const count=r.place==="county"?"Lunch ticket’s on the sheet. Ada saved you a spot at the bench, too.":
      "Lunch ticket’s on the sheet. Dalia has a book for you in the gallery.";
    const line=[count,"Tray’s on the rack. You’re wanted in the workshop.","Prop signed. Meet the cast out in the yard.","That was it. Places for the last scene."][c.stage++];
    return {line};
  }
  function callArt(view,model,r){
    const p=cue(r);if(!p)return;
    if(r.call.stage===0)return;
    const id="county/call-"+r.call.stage+"-"+r.call.bill;
    model(id,g=>{
      const stage=r.call.stage,paint=["#e6bd71","#b9624a","#709aa0"][r.call.bill];
      if(stage===1){
        g.box(0,.76,0,1.55,.11,.53,"#9bafa2");for(const x of [-.6,.6])g.box(x,.36,0,.09,.73,.38,"#717e75");
        for(const x of [-.46,0,.46])g.cyl(x,.86,0,.15,.18,.08,8,paint);
      }else if(stage===2){g.box(0,.69,0,1.43,.13,.6,"#a4845e");g.box(-.62,.35,0,.1,.7,.47,"#72695d");g.box(.62,.35,0,.1,.7,.47,"#72695d");g.cyl(.12,.99,0,.24,.19,.44,6,paint);}
      else if(stage===3){g.box(0,.8,0,.12,1.6,.13,"#686c61");g.box(0,1.63,0,.64,.37,.22,"#3e4f4c");}
      else{for(const x of [-1.16,1.16])g.box(x,1.3,0,.19,2.6,.29,paint);g.box(0,2.48,0,2.48,.33,.35,paint);g.box(.87,1.44,0,.44,1.83,.23,"#a05f54");}
    });
    view.draw(id,p.x+.91,0,p.z+.50);
    if(r.call.live){
      const bill=r.call.bill,prop="county/finale-"+bill;
      model(prop,g=>{
        if(bill===0){g.cyl(0,1.35,0,.64,.64,.13,10,"#e5cb87");g.box(0,.58,0,.1,.91,.10,"#8c7156");}
        else if(bill===1){g.box(0,.65,0,1.7,.67,.8,"#af5e41");g.box(.84,.77,.02,.82,.14,.16,"#d9aa67");g.tri([-.1,.88,-.3],[.1,1.59,.02],[.4,.88,.26],"#dbad67");}
        else{g.box(0,.9,0,1.15,.74,.53,"#725640");for(const x of [-.34,.34])g.cyl(x,1.36,0,.21,.21,.14,8,"#b7b4a1");}
      });
      view.draw(prop,p.x+.53+(r.call.mark||0)*.24,0,p.z+1,bill===1?(r.call.mark||0)*.2:0);
    }
    if(r.call.stage===3){
      const light=beatOpen(r)&&r.cueBeat!=null?"green":"amber",lamp="county/cue-"+light;
      model(lamp,g=>g.box(0,0,0,.33,.19,.08,light==="green"?"#a2e3a3":"#e7a558"));
      view.draw(lamp,p.x+.91,1.64,p.z+.64);
    }
  }
  window.BayCountyVisits={stairs,landing,wardDoor,landingEndWall,landingWestWall,stairCamera,stairVehicleBlocks,beds,stairFloor,stairClear,stairStand,mapStairRails,mapWardDoor,onUpperLanding,underLanding,atWardDoor,atExit,activity,turn,selection,hint,fixtures,activityDraw,activityCamera,activityCloseup,activityMap,exterior,incoming,bindBeds,shows,readCall,cue,act,callArt,finalKey};
})();
