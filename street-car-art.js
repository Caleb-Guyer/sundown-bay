/* Sundown Bay Motor Registry. Chassis coordinates are in metres, with +Z forward. */
(() => {
  "use strict";
  const kinds=["coupe","hatch","cab","van","cruiser"],guestKinds={ruth:"hatch",des:"coupe",viv:"van"};
  const profiles=new Map(),registrations=new Map(),ready=new WeakMap(),mapCargo=new Map();
  const mix=(a,b,t)=>a+(b-a)*t;
  function plateFor(v){
    if(typeof v.plate==="string"){
      const vanity=v.plate.toUpperCase().replace(/[^A-Z0-9 -]/g,"").trim().slice(0,8);if(vanity)return vanity;
    }
    const identity=v.garageKey??v.id;
    if(identity==null)return "";
    if(registrations.has(identity))return registrations.get(identity);
    let serial;
    if(Number.isSafeInteger(identity)&&identity>=0)serial=(identity*17971+512831)>>>0;
    else{
      serial=2166136261;
      for(const c of String(identity))serial=Math.imul(serial^c.charCodeAt(0),16777619);
      serial=(serial^(serial>>>16))>>>0;
    }
    const alphabet="ABCDEFGHJKLMNPRSTUVWXYZ",n=alphabet.length;
    const letters=alphabet[Math.floor(serial/1000)%n]+alphabet[Math.floor(serial/(1000*n))%n]+alphabet[Math.floor(serial/(1000*n*n))%n];
    const number=letters+" "+String(serial%1000).padStart(3,"0");
    registrations.set(identity,number);return number;
  }
  function lampsOn(v,t){
    if(v.indicator!==-1&&v.indicator!==1)return false;
    const offset=typeof v.id==="number"?(v.id%13)*.071:0;
    return (t+offset) % .84 < .42;
  }
  function profile(kind){
    if(!kinds.includes(kind))return null;
    if(!profiles.has(kind)){
      const s=bayCarLayout(kind),last=s.sections.length-1;
      profiles.set(kind,{kind,s,rear:s.sections[0],front:s.sections[last],nearRear:s.sections[1],nearFront:s.sections[last-1]});
    }
    return profiles.get(kind);
  }
  function register(model,key,make){
    let keys=ready.get(model);if(!keys){keys=new Set();ready.set(model,keys);}
    if(!keys.has(key)){model(key,make);keys.add(key);}
    return key;
  }
  // Coordinates across a die, then down it. A slash lifts the stamping tool.
  const dies={
    A:"06 02 20 42 46/03 43",B:"06 00 30 41 42 33 03/23 33 44 45 36 06",C:"41 30 10 01 05 16 36 45",D:"00 20 41 45 26 06 00",
    E:"40 00 06 46/03 33",F:"06 00 40/03 33",G:"41 30 10 01 05 16 36 45 43 23",H:"00 06/40 46/03 43",I:"00 40/20 26/06 46",
    J:"20 40 45 36 16 05",K:"00 06/40 03 46",L:"00 06 46",M:"06 00 23 40 46",N:"06 00 46 40",O:"10 30 41 45 36 16 05 01 10",
    P:"06 00 30 41 42 33 03",Q:"10 30 41 45 36 16 05 01 10/24 46",R:"06 00 30 41 42 33 03/23 46",S:"41 30 10 01 02 13 33 44 45 36 16 05",
    T:"00 40/20 26",U:"00 05 16 36 45 40",V:"00 03 26 43 40",W:"00 06 23 46 40",X:"00 46/40 06",Y:"00 23 40/23 26",Z:"00 40 06 46",
    0:"10 30 41 45 36 16 05 01 10/05 41",1:"02 20 26/06 46",2:"01 10 30 41 42 06 46",3:"01 10 30 41 42 33 23/33 44 45 36 16 05",
    4:"30 03 04 44/30 36",5:"40 00 03 33 44 45 36 16 05",6:"40 10 01 05 16 36 45 44 33 03",7:"00 40 16",8:"10 30 41 42 33 13 02 01 10/13 04 05 16 36 45 44 33",
    9:"43 33 13 02 01 10 30 41 45 36 16", "-":"03 43"};
  const strokes=new Map(Object.entries(dies).map(([letter,raw])=>[letter,raw.split("/").map(path=>path.split(" ").map(pair=>[Number(pair[0]),Number(pair[1])]))]));
  function strokeDie(g,word,centerY,z){
    const step=Math.min(.052,.392/word.length),unitX=step*.18,unitY=.016,ink="#204a4b",left=-(word.length-1)*step*.5;
    for(let i=0;i<word.length;i++){
      const paths=strokes.get(word[i]);if(!paths)continue;
      for(const path of paths)for(let j=1;j<path.length;j++){
        const [a,b]=path[j-1],[c,d]=path[j];
        const x0=left+i*step+(a-2)*unitX,x1=left+i*step+(c-2)*unitX;
        const y0=centerY+(3-b)*unitY,y1=centerY+(3-d)*unitY;
        const dx=x1-x0,dy=y1-y0,len=Math.hypot(dx,dy);if(!len)continue;
        const width=.0049/len,ox=dy*width,oy=-dx*width,ex=dx*width*.44,ey=dy*width*.44;
        g.quad([x0-ex-ox,y0-ey-oy,z],[x0-ex+ox,y0-ey+oy,z],[x1+ex+ox,y1+ey+oy,z],[x1+ex-ox,y1+ey-oy,z],ink);
      }
    }
  }
  function rect(point,x0,y0,x1,y1,color){point(x0,y0,x1,y0,x1,y1,x0,y1,color);}
  function lamp(g,p,front,side,lit){
    const [z,w,h]=front?p.front:p.rear,[nextZ,nextW,nextH]=front?p.nearFront:p.nearRear,dir=front?1:-1;
    const face=(a,b,c,d,e,f,j,k,ink)=>{
      const at=(u,v)=>[side*(w-u),h+v,z+dir*(lit?.026:.016)];
      g.quad(at(a,b),at(c,d),at(e,f),at(j,k),ink);
    };
    const glass=lit?"#ffb332":"#a76435",lip=lit?"#ffe9a2":"#d68a4c";
    const base=front?-.202:-.246;
    face(.225,base+.018,.176,base+.069,.039,base+.069,.023,base+.011,glass);
    rect(face,.030,base+.037,.078,front?-.074:-.093,lip);
    // A second facet wraps the lens around the fender so cross traffic can see it.
    function sidePoint(run,dy){
      const f=run/Math.abs(nextZ-z),width=mix(w,nextW,f),height=mix(h,nextH,f),y=h+dy;
      const taper=Math.min(1,Math.max(0,(y-.34)/(height-.46)));
      return [side*(width-.08+.08*taper+(lit?.019:.011)),y,z-dir*run];
    }
    g.quad(sidePoint(.005,-.150),sidePoint(.205,-.150),sidePoint(.173,-.076),sidePoint(.005,-.076),glass);
    g.quad(sidePoint(.006,-.075),sidePoint(.174,-.075),sidePoint(.15,-.061),sidePoint(.006,-.061),lip);
  }
  function trim(g,p){
    const [z,,h]=p.rear,center=h-.166;
    const plate=(a,b,c,d,e,f,j,k,ink,depth)=>g.quad([a,center+b,z-depth],[c,center+d,z-depth],[e,center+f,z-depth],[j,center+k,z-depth],ink);
    function panel(x0,y0,x1,y1,ink,depth){plate(x0,y0,x1,y0,x1,y1,x0,y1,ink,depth);}
    panel(-.247,-.097,.247,.094,"#415252",.019);
    panel(-.233,-.081,.233,.083,"#e4ddb5",.022);
    panel(-.232,.061,.232,.080,"#619a91",.024);
    panel(.166,.060,.207,.080,"#d0884b",.026);
    for(const side of [-1,1]){
      panel(side*.216-.007,.035,side*.216+.007,.048,"#63746e",.026);
      lamp(g,p,false,side,false);lamp(g,p,true,side,false);
    }
  }
  // Illustrate the objects through the opaque rear pane, using its actual rake.
  // Each stroke uses the same glass coordinates in both views.
  function costumeBox(poly){
    poly([[-.51,.13],[.30,.13],[.42,.24],[.42,.55],[.24,.64],[-.49,.52]],"#443f46");
    poly([[-.48,.17],[.23,.17],[.23,.49],[-.48,.49]],"#b08a6d");
    poly([[.23,.17],[.39,.25],[.39,.54],[.23,.49]],"#816e5f");
    poly([[-.48,.50],[.23,.50],[.39,.55],[.22,.615]],"#c6a589");
    poly([[-.15,.17],[-.054,.17],[-.054,.495],[-.15,.495]],"#e1cba0");
    poly([[-.15,.50],[-.054,.50],[.105,.59],[.028,.595]],"#ddc39a");
    poly([[-.48,.48],[-.39,.42],[-.34,.465],[-.31,.443],[-.29,.493]],"#98768a");
    poly([[.026,.22],[.184,.22],[.184,.409],[.026,.409]],"#dfd2ac");
    poly([[.070,.263],[.143,.263],[.143,.363],[.070,.363]],"#a67780");
    for(const y of [.248,.354])poly([[.055,y],[.156,y],[.156,y+.028],[.055,y+.028]],"#664b60");
  }
  function oval(poly,x,y,rx,ry,color){
    const points=[];for(let i=0;i<16;i++){const a=i*Math.PI/8;points.push([x+rx*Math.cos(a),y+ry*Math.sin(a)]);}poly(points,color);
  }
  function recordSleeve(poly){
    // Des keeps the disc halfway out of its jacket on the parcel shelf.
    oval(poly,.25,.41,.157,.259,"#1c303e");oval(poly,.25,.41,.058,.094,"#bd9474");
    oval(poly,.25,.41,.014,.025,"#314550");
    poly([[-.115,.132],[.242,.157],[.212,.662],[-.146,.632]],"#e1be95");
    poly([[-.096,.167],[.219,.189],[.199,.615],[-.121,.590]],"#b57465");
    oval(poly,.042,.426,.071,.121,"#e9be83");
    poly([[-.112,.328],[-.025,.371],[.064,.338],[.205,.429],[.215,.188],[-.096,.167]],"#607f7a");
    poly([[-.072,.204],[.072,.215],[.070,.232],[-.074,.222]],"#e1c49c");
  }
  function diveFlag(poly){
    poly([[-.52,-.38],[.52,-.38],[.52,.37],[-.52,.37]],"#486863");
    poly([[-.45,-.31],[.45,-.31],[.45,.30],[-.45,.30]],"#d5bd96");
    poly([[-.397,-.253],[.397,-.253],[.397,.242],[-.397,.242]],"#ab6555");
    poly([[-.397,.242],[-.23,.242],[.397,-.134],[.397,-.253],[.235,-.253],[-.397,.127]],"#e3d3ad");
  }
  function projected(g,point){
    let layer=0;return (points,color)=>{
      const depth=.018+layer++*.00145,a=point(points[0][0],points[0][1],depth);
      // All painted facets are convex, including the stamped record and label.
      for(let i=1;i<points.length-1;i++)g.tri(a,point(...points[i],depth),point(...points[i+1],depth),color);
    };
  }
  function guestArt(g,p,id){
    const [rear,roofRear,,,sill,roof,baseHalf,roofHalf]=p.s.glass;
    const pane=projected(g,(x,v,depth)=>[x,mix(sill,roof,v),mix(rear,roofRear,v)-depth]);
    if(id==="ruth"){costumeBox(pane);return;}
    if(id==="des"){recordSleeve(pane);return;}
    for(const side of [-1,1]){
      const sidePaint=projected(g,(z,y,depth)=>[side*(mix(baseHalf,roofHalf,(y-sill)/(roof-sill))+depth),y,z]);
      sidePaint([[-1.98,1.51],[-1.79,1.59],[-.49,1.59],[-.26,1.69],[-.42,1.53],[-1.82,1.53]],"#426963");
      sidePaint([[-1.67,1.625],[-.52,1.625],[-.31,1.72],[-.49,1.657],[-1.62,1.657]],"#e3c99e");
      diveFlag((pts,ink)=>sidePaint(pts.map(([x,y])=>[-1.46+side*x*.38,1.65+y*.39]),ink));
    }
    diveFlag((pts,ink)=>pane(pts.map(([x,y])=>[.46+x*.28,.62+y*.28]),ink));
    const roofPaint=projected(g,(x,z,depth)=>[x,roof+depth*.55,z]);
    diveFlag((pts,ink)=>roofPaint(pts.map(([x,y])=>[.51+x*.37,-1.70+y*.44]),ink));
  }
  function trimKey(model,p){
    return register(model,"registry/"+p.kind+"/trim",g=>trim(g,p));
  }
  function install(model){for(const kind of kinds)trimKey(model,profile(kind));}
  function world(list,model,v,ground,t,distance=0,main=false){
    if(distance>76)return;
    if(v.clubBuild||v.upgrades?.subwoofer)BayMotorBook.world(list,model,v,ground);
    const pitch=v.pitch||0,lean=v.lean||0;
    const add=(key,glow=0)=>list.push([key,v.x,ground,v.z,v.yaw,pitch,lean,glow,v]);
    if(v.fmSticker&&distance<45){
      const [rear,roofRear,,,sill,roof]=bayCarLayout(v.kind).glass;
      add(register(model,"registry/window/"+v.kind+"/"+v.fmSticker,g=>{
        const pane=projected(g,(x,h,depth)=>[x,mix(sill,roof,h),mix(rear,roofRear,h)-depth]);
        BayOpenWindows.sticker(v.fmSticker,pane);
      }));
    }
    if(!!main!==BayBoulevardLanes.flash(v,t)){
      const front=bayCarLayout(v.kind).sections.at(-1);
      add(register(model,"registry/flash/"+v.kind,g=>{
        for(const side of [-1,1]){
          const x=side*(front[1]-.24);
          g.box(x,front[2]-.098,front[0]+.045,.36,.112,.036,"#fffce4");
          g.box(x,front[2]-.094,front[0]+.068,.21,.070,.018,"#ffffff");
        }
      }),1);
    }
    const builder=window.bayCoachwork?.(v.kind);if(builder){
      const s=bayCarLayout(v.kind),rear=s.sections[0];
      if(distance<18){
        const number=plateFor(v);if(number)add(register(model,"registry/plate/"+v.kind+"/"+number,g=>strokeDie(g,number,rear[2]-.174,rear[0]-.028)));
      }
      if(lampsOn(v,t)){const k=v.indicator;add(register(model,"registry/"+v.kind+"/signal"+k,g=>{
        builder.signal(g,s,k,false);builder.signal(g,s,k,true);
      }),.97);}
      return;
    }
    const p=profile(v.kind);if(!p)return;
    if(distance<40){
      add(trimKey(model,p));
      if(guestKinds[v.guestId]===p.kind)add(register(model,"registry/cargo/"+v.guestId,g=>guestArt(g,p,v.guestId)));
      if(distance<18){
        const number=plateFor(v);
        if(number)add(register(model,"registry/plate/"+p.kind+"/"+number,g=>strokeDie(g,number,p.rear[2]-.174,p.rear[0]-.028)));
      }
    }
    if(lampsOn(v,t)){
      const side=v.indicator;
      add(register(model,"registry/"+p.kind+"/signal"+side,g=>{lamp(g,p,true,side,true);lamp(g,p,false,side,true);}),.97);
    }
  }
  function outline(path,coords){
    path.moveTo(...coords[0]);for(let i=1;i<coords.length;i++)path.lineTo(...coords[i]);path.closePath();
  }
  function paintShape(c,coords,color){
    c.beginPath();outline(c,coords);c.fillStyle=color;c.fill();
  }
  function paintDecal(c,pieces){
    for(const piece of pieces){
      const [points,color]=piece;
      if(typeof Path2D!=="function"){paintShape(c,points,color);continue;}
      if(!piece.path){piece.path=new Path2D();outline(piece.path,points);}
      c.fillStyle=color;c.fill(piece.path);
    }
  }
  function lensCorners(x,y,side,dir){
    return [[x,y-dir*.104],[x+side*.12,y-dir*.174],[x+side*.087,y+dir*.080],[x-side*.038,y+dir*.080]];
  }
  function stockLenses(c,p,b,l){
    if(!p.lensOutline){
      const path=new Path2D();
      for(const side of [-1,1])for(const dir of [-1,1])outline(path,lensCorners(side*(b-.145),dir*(l-.125),side,dir));
      p.lensOutline=path;
    }
    c.fillStyle="#aa673b";c.fill(p.lensOutline);
  }
  function mapGuest(c,v,b){
    let shapes=mapCargo.get(v.guestId);
    if(!shapes){
      shapes=[];const paint=(pts,color)=>shapes.push([pts,color]);
      if(v.guestId==="viv"){
        for(const side of [-1,1])paint([[side*(b-.09),.35],[side*(b-.035),.48],[side*(b-.035),1.86],[side*(b-.10),1.65]],"#416a63");
        diveFlag((pts,ink)=>paint(pts.map(([x,y])=>[.51+x*.37,1.70-y*.44]),ink));
      }else{
        const pane=(pts,color)=>paint(pts.map(([x,v])=>[x,1.32-v*.60]),color);
        if(v.guestId==="ruth")costumeBox(pane);else recordSleeve(pane);
      }
      mapCargo.set(v.guestId,shapes);
    }
    paintDecal(c,shapes);
  }
  function map(c,v,x,y,scale,t,main=false){
    if(v.customs&&scale>=2.2)BayCustoms.map(c,v,x,y,scale);
    if(scale>=2.2&&(v.clubBuild||v.upgrades?.subwoofer)){
      const spec=v.clubBuild,s=bayCarLayout(v.kind);
      c.save();c.translate(x,y);c.rotate(v.yaw);c.scale(scale,scale);
      c.fillStyle=spec?.accent||"#343637";
      if(spec?.id==="faro"){
        c.fillStyle="#edc35f";for(const dx of [-.61,-.21,.21,.61])c.fillRect(dx-.10,-s.halfLength-.04,.20,.16);
      }else if(spec?.id==="touring"){
        for(const dx of [-.55,.55])c.fillRect(dx-.035,-.58,.07,1.55);
      }else if(spec&&!spec.truck){
        c.fillRect(-s.track,s.halfLength-.37,s.track*2,spec.track||spec.id==="salina"?.35:.19);
        if(spec.id==="salina")c.fillRect(-.35,-.47,.20,.62);
      }
      if(spec?.track){c.fillStyle="#ede9d7";c.fillRect(-.30,-.18,.60,.62);c.fillStyle="#292e30";c.font="bold .55px monospace";c.textAlign="center";c.fillText("9",0,.30);}
      if(v.upgrades?.subwoofer){c.fillStyle="#303133";c.fillRect(-.70,.76,1.4,.51);}
      c.restore();
    }
    if(scale>=2.2&&!!main!==BayBoulevardLanes.flash(v,t)){
      const body=bayCarLayout(v.kind);c.save();c.translate(x,y);c.rotate(v.yaw);c.scale(scale,scale);
      for(const side of [-1,1]){
        const cx=side*(body.track-.24),z=-body.halfLength;
        c.fillStyle="#fffae1";c.fillRect(cx-.18,z-.05,.36,.15);
      }c.restore();
    }
    const p=profile(v.kind);if(!p||scale<2.2)return;
    const van=p.kind==="van",l=van?2.32:p.kind==="hatch"?1.82:2.16,b=van?.97:.91;
    const damage=v.damage?BayBodyworkArt.plan(v,l,b):null,on=lampsOn(v,t);
    c.save();c.translate(x,y);c.rotate(v.yaw||0);c.scale(scale,scale);
    if(v.fmSticker&&scale>=3){
      const key=v.kind+"/"+v.fmSticker;
      if(!mapCargo.has(key)){
        const [rear,roofRear]=p.s.glass,art=[];
        BayOpenWindows.sticker(v.fmSticker,(pts,col)=>art.push([pts.map(([u,h])=>[u,-mix(rear,roofRear,h)]),col]));
        mapCargo.set(key,art);
      }
      paintDecal(c,mapCargo.get(key));
    }
    const standard=!damage&&!on&&typeof Path2D==="function";
    if(standard)stockLenses(c,p,b,l);
    let tail=standard?l-.125:0;
    for(const side of [-1,1]){
      const lit=on&&side===v.indicator;
      if(!standard)for(const dir of [-1,1]){
        let xx=side*(b-.145),yy=dir*(l-.125);
        if(damage){
          const lens=damage.ends[side<0?0:1][dir<0?"head":"back"];
          let outer=0,center=0;for(let i=0;i<lens.length;i+=2){outer=Math.max(outer,side*lens[i]);center+=lens[i+1];}
          xx=side*(outer+.02);yy=center*2/lens.length;
        }
        if(dir>0)tail+=yy*.5;
        paintShape(c,lensCorners(xx,yy,side,dir),lit?"#ffac31":"#aa673b");
        if(lit){c.fillStyle="#ffe7a0";c.fillRect(xx-.054,yy-.042,.108,.084);}
      }
      if(scale<4)continue;
      BayDoorGeometry.map(c,v,side);
    }
    if(scale>=4){
      const yy=tail+.025;
      c.fillStyle="#405052";c.fillRect(-.244,yy-.079,.488,.162);
      c.fillStyle="#e6dfb8";c.fillRect(-.231,yy-.065,.462,.135);
      c.fillStyle="#709f91";c.fillRect(-.229,yy-.065,.458,.024);
      if(scale>=25){
        const number=plateFor(v);if(number){c.font="bold .115px monospace";c.textAlign="center";c.textBaseline="middle";c.fillStyle="#23464a";c.fillText(number,0,yy+.018,.395);}
      }
      if(guestKinds[v.guestId]===v.kind)mapGuest(c,v,b);
    }
    c.restore();
  }
  window.BayStreetCars={install,plateFor,world,map};
})();
