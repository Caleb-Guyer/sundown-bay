/* The city map, dashboard radar and overhead renderer use the same street geometry. */
(() => {
  "use strict";
  const roads = [-144,-72,0,72,144];
  const extent = {left:-238,right:286,bottom:-229,top:229};
  const staticLayers = new WeakMap();
  const empty = [];
  const ink = "#19363c";
  const mint = "#aeffda";
  const orange = "#ffbd87";
  const coastX = z => 213 + Math.sin(z/26*.82)*1.65 + Math.cos(z/26*1.91)*.8;
  const palette = {
    chart: {land:"#759085",lot:"#7e9789",sidewalk:"#acbb9e",sand:"#c5b68c",wet:"#a6b297",
      surf:"#8db9a6",ocean:"#477f82",deep:"#558f8d",road:"#364e51",lane:"#b5aa85",board:"#a29479"},
    street: {land:"#adad8b",lot:"#b6b397",sidewalk:"#d5c2a7",sand:"#e5c599",wet:"#d7bfa2",
      surf:"#9acedc",ocean:"#3d909a",deep:"#61aaa7",road:"#49535b",lane:"#dbba7e",board:"#be977d"},
  };

  function path(ctx, points, color, edge, width=1) {
    ctx.beginPath();
    ctx.moveTo(points[0][0],points[0][1]);
    for(let i=1;i<points.length;i++) ctx.lineTo(points[i][0],points[i][1]);
    ctx.closePath();
    if(color){ctx.fillStyle=color;ctx.fill();}
    if(edge){ctx.strokeStyle=edge;ctx.lineWidth=width;ctx.stroke();}
  }
  function disc(ctx,x,y,r,color) {
    ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fillStyle=color; ctx.fill();
  }
  function rect(ctx,x,y,w,h,color) {
    ctx.fillStyle=color;ctx.fillRect(x,y,w,h);
  }
  // Draw in the current head's local coordinates so lift, lean and scale are shared.
  function haircut(ctx,cut,x,y){
    if(cut===1){
      rect(ctx,x-.11,y-.099,.22,.198,"#3c3032");
      rect(ctx,x-.097,y-.089,.194,.167,"#4d3c39");
    }else if(cut===2){
      disc(ctx,x,y,.085,"#81472e");
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4;
        disc(ctx,x+.076*Math.cos(a),y+.073*Math.sin(a),.045,i%2?"#a75b39":"#81472e");
      }
    }
  }
  function line(ctx,x1,y1,x2,y2,color,width) {
    ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);
    ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
  }
  function coastline(ctx,offset,outer,color) {
    const pts=[];
    for(let z=extent.bottom-12;z<=extent.top+12;z+=4) pts.push([coastX(z)+offset,z]);
    pts.push([outer,extent.top+12],[outer,extent.bottom-12]);
    path(ctx,pts,color);
  }
  function palm(ctx,x,z,angle,street) {
    ctx.save();ctx.translate(x,z);ctx.rotate(angle);
    if(street) {
      path(ctx,[[-.35,0],[.35,0],[1.5,2.65],[1.14,2.8]],"#736e5e");
      for(let j=0;j<6;j++) {
        ctx.rotate(Math.PI/3);
        const length=2.7+(j%2)*.55;
        path(ctx,[[0,0],[.53,.75],[.29,1.72],[0,length],[-.23,.99]],j%2?"#537967":"#6d9475");
      }
    } else {
      disc(ctx,0,0,1.25,"#6a8b77");
    }
    ctx.restore();
  }

  function roadMaterial(c) {
    // Longitudinal wear, utility covers and drains repeat once per block, below the road paint.
    for(let i=0;i<roads.length;i++) for(let j=0;j<6;j++) for(let axis=0;axis<2;axis++) {
      const a=-180+72*j;
      if(axis && a>144) continue;
      c.save();
      if(j===0||j===5){
        c.beginPath();
        if(axis)c.rect(BayCityEdge.west[i].x,roads[i]-7,151-BayCityEdge.west[i].x,14);
        else c.rect(roads[i]-7,BayCityEdge.south[i].z,14,(i===4?182:BayCityEdge.north[i].z)-BayCityEdge.south[i].z);
        c.clip();
      }
      c.translate(axis?a:roads[i],axis?roads[i]:a);if(axis)c.rotate(Math.PI/2);
      const side=(i+j)%2?1:-1;
      rect(c,side*2.1-.32,-22,.64,45,"#4c565d");
      rect(c,-side*2.1-.38,-20,.76,41,"#4e575c");
      if((i+2*j+axis)%3===0) {
        path(c,[[3.3,-6.1],[5.2,-6.3],[5.4,-3.1],[3.4,-2.7]],"#434e55");
        disc(c,-2.2,6,.58,"#64706d");disc(c,-2.2,6,.46,"#535e60");
        for(const y of [5.83,6,6.17]) line(c,-2.46,y,-1.94,y,"#6c7470",.065);
      }
      rect(c,side*6.57-.21,14,.42,1.45,"#313f45");
      for(const y of [14.28,14.63,14.99]) line(c,side*6.57-.19,y,side*6.57+.19,y,"#84908b",.085);
      c.restore();
    }
    for(let z=-212;z<216;z+=4.4) {
      line(c,151.35,z,159.39,z,"#bbab95",.115);
      if(roads.every(r=>Math.abs(r-z)>10)) line(c,133.8,z,136.83,z,"#afa792",.10);
    }
  }

  function paintLand(ctx,street) {
    const p=street?palette.street:palette.chart;
    rect(ctx,extent.left,extent.bottom,extent.right-extent.left,extent.top-extent.bottom,p.land);
    rect(ctx,158,extent.bottom,extent.right-158,extent.top-extent.bottom,p.sand);
    coastline(ctx,-3.5,extent.right,p.wet);
    coastline(ctx,0,extent.right,p.surf);
    coastline(ctx,3.4,extent.right,p.deep);
    coastline(ctx,15,extent.right,p.ocean);
    for(let x=219;x<extent.right+10;x+=12) {
      for(let z=extent.bottom+4;z<extent.top;z+=19) {
        const phase=Math.sin(x*.73+z*.18), bx=x+phase*3,bz=z+phase*4;
        line(ctx,bx,bz,bx+.8,bz+2.2+phase,street?"#86b9b6":"#5c9692",.22);
      }
    }
    const edges=[-193,-144,-72,0,72,144];
    const zs=[...edges,192];
    for(let i=0;i<edges.length-1;i++) for(let j=0;j<zs.length-1;j++) {
      const x=edges[i]+7,z=zs[j]+7,w=edges[i+1]-7-x,h=zs[j+1]-7-z;
      rect(ctx,x,z,w,h,p.sidewalk);
      rect(ctx,x+2.6,z+2.6,w-5.2,h-5.2,(i+2*j)%3 ? p.lot : p.land);
    }
    rect(ctx,151,-180,8.6,362,p.sidewalk);
    rect(ctx,159.6,-180,6.5,362,p.board);
    for(let z=-179;z<182;z+=street?2:6)line(ctx,159.8,z,165.95,z,street?"#a98573":"#938875",.14);
    const edge=BayCityEdge;
    for(const [i,r] of roads.entries()) {
      const lo=edge.south[i].z,hi=r===144?182:edge.north[i].z,left=edge.west[i].x;
      rect(ctx,r-7,lo,14,hi-lo,p.road);
      rect(ctx,left,r-7,151-left,14,p.road);
      rect(ctx,151,r-2.2,8.7,4.4,p.sidewalk);
    }
    if(street) roadMaterial(ctx);
    const clear = n => roads.every(t=>Math.abs(t-n)>11.5);
    for(const [index,r] of roads.entries()) {
      for(let k=-221;k<225;k+=9) {
        if(!clear(k)) continue;
        const vertical=k>edge.south[index].z+(r===144?2:8)&&k<(r===144?182:edge.north[index].z-8);
        const horizontal=k<145&&k>edge.west[index].x+8;
        if(vertical)line(ctx,r,k-1.7,r,k+1.7,p.lane,street?.24:.32);
        if(horizontal)line(ctx,k-1.7,r,k+1.7,r,p.lane,street?.24:.32);
        if(street && r>=0) {
          for(const side of [-3.5,3.5]) {
            if(vertical)line(ctx,r+side,k-1.2,r+side,k+1.2,"#98a39f",.13);
            if(horizontal&&k<141)line(ctx,k-1.2,r+side,k+1.2,r+side,"#98a39f",.13);
          }
        }
      }
    }
    edge.paint(ctx,street);
    BayCanalTraffic.map(ctx);
    for(const x of roads) for(const z of roads) {
      if(street&&BayStreetArt.signals.some(s=>s.x===x&&s.z===z))continue;
      if(x!==0 && x!==144 && z!==-72) continue;
      if(x===144 && z===-144) continue;
      for(const side of [-1,1]) for(let j=-2;j<=2;j++) {
        const c=street?"#c9c7b5":"#809187";
        rect(ctx,x+j*2.25-.44,z+8.3*side-.8,.88,1.6,c);
        if(x!==144) rect(ctx,x+8.3*side-.8,z+j*2.25-.44,1.6,.88,c);
      }
    }
    rect(ctx,86.6,-45.4,8.8,24.8,"#dec9a8");
    rect(ctx,87.6,-44.4,6.8,22.8,street?"#64a9ae":"#6a9b98");
    rect(ctx,184,-121.25,61,4.5,street?"#b98d73":"#a69d83");
    rect(ctx,237,-125.5,8,13,street?"#c79e7c":"#a69d83");
    if(street) {
      for(let x=186;x<=244;x+=2.1) line(ctx,x,-121.15,x,-116.85,"#a48068",.14);
      for(let z=-165;z<175;z+=24) {
        if(z>74 && z<154) continue;
        const x=185+Math.sin(z*.69)*8;
        for(let j=0;j<8;j++) {
          const a=j*Math.PI/4,b=a+Math.PI/4;
          path(ctx,[[x,z],[x+1.9*Math.cos(a),z+1.9*Math.sin(a)],[x+1.9*Math.cos(b),z+1.9*Math.sin(b)]],
            j%2?"#f9dfbd":(z%3?"#cf817b":"#75a6a1"));
        }
        rect(ctx,x+1.3,z+.7,.85,1.8,"#e8cba3");
      }
    }
    for(let z=-182;z<184;z+=15) palm(ctx,157.15,z,.6+z*.43,street);
    if(street) for(const x of [-134.4,-81.4,9.55,62.45,134.5]) for(let z=-177;z<175;z+=26) {
      if(!clear(z) || x===134.5 && z<0 && z>-50 || Math.sin(x*.7+z*.29)<-.36) continue;
      palm(ctx,x,z,.8+Math.sin(x+z)*2,true);
    }
  }

  function paintBuildings(ctx,solids,street) {
    const roofs = ["#d4ae99","#99b6ac","#d7c5a5","#b5a6a0","#a6b3ae","#c6b298"];
    for(let i=0;i<solids.length;i++) {
      const s=solids[i], x=s.x-s.w/2,z=s.z-s.d/2;
      if(s.streetProp)continue;
      if(street) {
        const roof=roofs[(i*7+Math.abs(Math.round(s.x)))%roofs.length];
        rect(ctx,x,z,s.w,s.d,"#817f74");
        rect(ctx,x+.35,z+.42,s.w-.7,s.d-.84,roof);
        if(s.w>10 && s.d>9) {
          const w=Math.min(s.w*.26,6), d=Math.min(s.d*.18,3);
          rect(ctx,x+.9,z+s.d-1.1,s.w-1.8,.35,"#e4cdb3");
          rect(ctx,x+1,z+.8,.35,s.d-2,"#e0c5aa");
          rect(ctx,x+s.w*.28,z+s.d*.6,w,d,"#8b948b");
          rect(ctx,x+s.w*.28+.1,z+s.d*.6+.3,w-.36,d-.42,"#acb5a7");
          for(let gx=.55;gx<w-.5;gx+=.65) line(ctx,x+s.w*.28+gx,z+s.d*.6+.4,x+s.w*.28+gx,z+s.d*.6+d-.3,"#7e928b",.12);
        }
      } else {
        rect(ctx,x+.45,z-.55,s.w,s.d,"#607a72");
        rect(ctx,x,z,s.w,s.d,i%4 ? "#879d8c" : "#93a390");
        if(s.w>10&&s.d>9) rect(ctx,x+.6,z+s.d-1.1,s.w-1.2,.5,"#adbaa0");
      }
    }
  }

  function oceanFrontages(c) {
    BayHotHeels.facadeMap(c);
    BaySolsChair.shopMap(c);
    // Motel breezeway traces the east facade. Loungers sit outside its pool coping.
    rect(c,129.2,-50.8,2.29,37.6,"#94b8a6");rect(c,131.21,-50.8,.28,37.6,"#e8d9b6");
    for(let z=-47;z<=-15;z+=6.16) {rect(c,129.48,z,1.68,.12,"#7ba79e");rect(c,131.14,z,.25,.30,"#c5ceb3");}
    for(const x of [88.1,94.2])for(const z of [-44.6,-23.8]){
      rect(c,x-.36,z-.83,.72,1.66,"#b2927c");rect(c,x-.29,z-.63,.59,1.31,"#e5b098");
      rect(c,x-.28,z-.52,.57,.26,"#f5d9bc");
    }
    line(c,88.8,-30,90.6,-30.2,"#a6cfbc",.18);line(c,91.3,-34.3,93.4,-34.7,"#a6cfbc",.18);
    // Roadside sign cap and shadow on the Marlin forecourt.
    path(c,[[128.8,-11.6],[136.1,-11.6],[134.4,-14.3],[127,-14.4]],"#a39e84");
    rect(c,128.75,-11.48,7.53,.64,"#d98f78");rect(c,128.94,-11.22,7.17,.14,"#fae1ad");
    // Striped diner canopies, patio tables and the pair of newspaper machines.
    for(const z of [18.4,41.3]) {
      rect(c,129.35,z-5.55,2.14,11.1,"#9b9c85");
      for(let j=0;j<12;j++)rect(c,129.36,z-5.55+j*.925,1.89,.944,j%2?"#edd0ad":"#d78b78");
    }
    for(const [x,z,tone] of [[133.1,19.1,"#d98477"],[133.05,39.4,"#76a79b"]]) {
      disc(c,x+.36,z-.36,1.52,"#9a9c83");
      for(let j=0;j<8;j++) {
        const a=j*Math.PI/4,b=a+Math.PI/4;
        path(c,[[x,z],[x+1.56*Math.cos(a),z+1.56*Math.sin(a)],[x+1.56*Math.cos(b),z+1.56*Math.sin(b)]],j%2?tone:"#e9cca8");
      }
      disc(c,x,z,.124,"#c5ac87");
    }
    for(const [z,color] of [[49.05,"#a7786c"],[49.99,"#739b92"]]) {
      rect(c,134.10,z-.42,.80,.85,color);rect(c,134.18,z+.15,.62,.13,"#d9c6aa");
    }
  }

  function paintStatic(c,solids,street) {
    paintLand(c,street);paintBuildings(c,solids,street);if(street)oceanFrontages(c);
  }

  let cpuSheets=false;
  window.BayMapRaster={useCPU(){cpuSheets=true;},surface:mapSurface};
  function mapSurface(w,h){
    if(cpuSheets&&typeof document!=="undefined"){
      const sheet=document.createElement("canvas");sheet.width=w;sheet.height=h;
      sheet.getContext("2d",{willReadFrequently:true});return sheet;
    }
    if(typeof OffscreenCanvas!=="undefined")return new OffscreenCanvas(w,h);
    if(typeof document==="undefined")return null;
    const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;return canvas;
  }
  function freezeSurface(surface){
    return surface.transferToImageBitmap?surface.transferToImageBitmap():surface;
  }
  // Paint fixed scenery in the artist's local coordinates, shared across camera poses.
  function scenerySheet(x,y,w,h,density,paint){
    let image=null;
    return function draw(c){
      if(!image){
        const surface=mapSurface(Math.ceil(w*density),Math.ceil(h*density)),ink=surface?.getContext("2d");
        if(!ink){paint(c);return;}
        const sx=surface.width/w,sy=surface.height/h;
        ink.setTransform(sx,0,0,sy,-x*sx,-y*sy);
        ink.lineJoin="round";ink.lineCap="butt";paint(ink);
        image=freezeSurface(surface);paint=null;
      }
      c.drawImage(image,x,y,w,h);
    };
  }
  window.BayMapSheet=scenerySheet;
  function staticImage(solids,street,roofs=false) {
    let group=staticLayers.get(solids);
    if(!group || group.count!==solids.length) {
      if(group)for(const layer of ["street","roofs","chart"])group[layer]?.close?.();
      group={count:solids.length};
      staticLayers.set(solids,group);
    }
    const key=roofs?"roofs":street?"street":"chart";
    if(group[key]) return group[key];
    const density=roofs?2.25:street?3.5:1.8;
    const w=Math.ceil((extent.right-extent.left)*density), h=Math.ceil((extent.top-extent.bottom)*density);
    const surface=mapSurface(w,h);
    if(!surface) return null;
    const c=surface.getContext("2d");
    if(!c) return null;
    c.setTransform(w/(extent.right-extent.left),0,0,-h/(extent.top-extent.bottom),
      -extent.left*w/(extent.right-extent.left),extent.top*h/(extent.top-extent.bottom));
    if(roofs){paintBuildings(c,solids,true);oceanFrontages(c);}
    else if(street)paintLand(c,true);
    else paintStatic(c,solids,false);
    group[key]=freezeSurface(surface);return group[key];
  }

  function drawGroundWindow(c,image,bounds,left,bottom,right,top,px,py,scale){
    const x=Math.max(bounds.left,left),z=Math.min(bounds.top,top);
    const width=Math.min(bounds.right,right)-x,depth=z-Math.max(bounds.bottom,bottom);
    if(width<=0||depth<=0)return;
    const sx=image.width/(bounds.right-bounds.left),sz=image.height/(bounds.top-bounds.bottom);
    c.drawImage(image,(x-bounds.left)*sx,(bounds.top-z)*sz,width*sx,depth*sz,px(x),py(z),width*scale,depth*scale);
  }
  function shorelineShape(survey){
    let vertices,outline;
    return (c,px,py,s,color)=>{
      vertices||=survey();
      c.save();c.translate(px(0),py(0));c.scale(s,-s);c.fillStyle=color;
      if(typeof Path2D==="function"){
        if(!outline){
          outline=new Path2D();outline.moveTo(...vertices[0]);
          for(let i=1;i<vertices.length;i++)outline.lineTo(...vertices[i]);
          outline.closePath();
        }
        c.fill(outline);
      }else path(c,vertices,color);
      c.restore();
    };
  }
  const marlinShoal=shorelineShape(()=>{
    const p=[];
    for(let z=-153;z<=-71;z+=2)p.push([BaySwimming.coast(z)+BaySwimming.shelfWidth(z),z]);
    for(let z=-71;z>=-153;z-=2)p.push([BaySwimming.coast(z),z]);
    return p;
  });
  const cutWater=shorelineShape(()=>{
    const p=[];for(let z=208;z<=478;z+=5)p.push([BayCut.coast(z)-.28,z]);
    p.push([480,478],[480,208]);return p;
  });
  const shadowBuildings=new WeakMap();
  const streetGround=new WeakMap();
  function groundPatch(opt,base,roofs,rx,rz){
    if(!base||!roofs||!opt.weather||rx>128||rz>128)return null;
    let light=opt.weather.sun,opacity=light.strength*(1-.88*opt.weather.rain)*(1-opt.dusk);
    const key=opacity<.012?"unlit":Math.round(light.dx*13)+"/"+Math.round(light.dz*13)+"/"+Math.round(opacity*30);
    // The painted streets have 3.5 texels per metre. Reserve extra density for
    // close shots where the sharp edges of the cast shadows are also visible.
    // A wide, rotating drive used to fall off the edge of the cache at 95 m.
    // Keep both sides of the turn on the same square sheet. At driving zoom
    // three texels per metre resolve the lane markings without a giant copy.
    const density=opt.scale>16?8:opt.scale<=4?3:4;
    const signals=opt.scale<=12?opt.signals:null;
    let patch=streetGround.get(opt.solids);
    if(patch?.key===key){light=patch.light;opacity=patch.opacity;}
    if(patch?.key===key&&patch.signals===signals&&patch.density===density&&patch.base===base&&patch.roofs===roofs&&opt.cx-rx>=patch.left&&opt.cz+rz<=patch.top&&
      opt.cx+rx<=patch.right&&opt.cz-rz>=patch.bottom)return patch;
    // Centre the backing sheet on a city block. Turning a corner or moving
    // a few metres keeps sampling the same sheet at the actual camera pose.
    const block=32,side=density<=4?Math.min(144,Math.ceil(Math.max(rx,rz)/block)*block+block):0;
    const halfX=side||(Math.ceil(rx/block)+1)*block,halfZ=side||(Math.ceil(rz/block)+1)*block;
    const centerX=Math.round(opt.cx/block)*block,centerZ=Math.round(opt.cz/block)*block;
    const left=centerX-halfX,right=centerX+halfX,top=centerZ+halfZ,bottom=centerZ-halfZ;
    const w=(right-left)*density,h=(top-bottom)*density;
    if(w*h>1400000)return null;
    const canvas=patch?.spare||mapSurface(w,h);
    if(!canvas)return null;
    if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
    const c=canvas.getContext("2d"),px=x=>(x-left)*density,py=z=>(top-z)*density;
    c.clearRect(0,0,w,h);
    const paint=(l,b,r,t)=>{
      if(l>=r||b>=t)return;
      const draw=image=>drawGroundWindow(c,image,extent,l,b,r,t,px,py,density);
      draw(base);
      castBuildings(c,opt.solids,light,px,py,density,(x,y,p)=>x>=px(l)-p&&x<=px(r)+p&&y>=py(t)-p&&y<=py(b)+p,opacity);
      draw(roofs);
      if(signals)for(const sig of signals)if(sig.x+10>=l&&sig.x-10<=r&&sig.z+10>=b&&sig.z-10<=t)BayCrosswalkArt.mapPaint(c,px,py,density,sig);
    };
    // Alternate two backing surfaces. The old block can supply the overlap
    // while the other surface receives new strips, also on a plain canvas.
    const l=Math.max(left,patch?.left??right),r=Math.min(right,patch?.right??left);
    const b=Math.max(bottom,patch?.bottom??top),t=Math.min(top,patch?.top??bottom);
    if(l<r&&b<t&&patch.image!==canvas&&patch.key===key&&patch.signals===signals&&patch.density===density&&patch.base===base&&patch.roofs===roofs){
      drawGroundWindow(c,patch.image,patch,l,b,r,t,px,py,density);
      for(const [x0,z0,x1,z1] of [[left,bottom,l,top],[r,bottom,right,top],[l,bottom,r,b],[l,t,r,top]]){
        if(x0>=x1||z0>=z1)continue;
        c.save();c.beginPath();c.rect(px(x0),py(z1),(x1-x0)*density,(z1-z0)*density);c.clip();
        paint(x0,z0,x1,z1);c.restore();
      }
    }else paint(left,bottom,right,top);
    patch={spare:patch?.image,image:canvas,base,roofs,key,density,signals,light,opacity,left,right,top,bottom};
    streetGround.set(opt.solids,patch);return patch;
  }
  function castBuildings(c,solids,light,px,py,s,visible,opacity){
    if(!light||opacity<.012)return;
    c.save();c.fillStyle="rgba(43,54,79,"+(.31*opacity)+")";c.beginPath();
    let walls=shadowBuildings.get(solids);
    if(!walls){walls=solids.filter(b=>!b.streetProp&&b.w>=2&&b.d>=2&&!(b.top<1.6));shadowBuildings.set(solids,walls);}
    for(const b of walls){
      const height=Math.min(b.top,58),dx=light.dx*height*s,dy=-light.dz*height*s;
      const x=px(b.x),y=py(b.z),hw=b.w*s/2,hd=b.d*s/2;
      if(!visible(x+dx/2,y+dy/2,hw+hd+Math.hypot(dx,dy)/2))continue;
      const a=x+(dx<0?-hw:hw),k=y+(dy<0?-hd:hd),opposite=2*y-k;
      // Two outward walls and the translated roof make a single ground silhouette.
      const corners=[[2*x-a,k],[2*x-a+dx,k+dy],[a+dx,k+dy],[a+dx,opposite+dy],[a,opposite],[a,k]];
      if(dx*dy<0)corners.reverse();
      c.moveTo(...corners[0]);for(let i=1;i<6;i++)c.lineTo(...corners[i]);c.closePath();
    }
    c.fill();c.restore();
  }

  function carSprite(c,car,x,y,scale,t) {
    const builder=window.bayCoachwork?.(car.kind);if(builder)return builder.map(c,car,x,y,scale,t);
    if(car.kind==="ambulance")return BayAmbulanceArt.mapTruck(c,car,x,y,scale,t);
    if(car.kind==="wrecker")return BayWreckerArt.mapTruck(c,car,x,y,scale,t,car.towRig);
    const van=car.kind==="van", cab=car.kind==="cab", police=car.kind==="cruiser";
    const body=car.color || (cab?"#edb550":police?"#4c5c67":"#e98c74");
    const l=van?2.32:car.kind==="hatch"?1.82:2.16, b=van?.97:.91;
    const damaged=car.damage&&BayBodyworkArt.plan(car,l,b);
    c.save();c.translate(x,y);c.rotate(car.yaw || 0);c.scale(scale,scale);
    if(damaged)BayBodyworkArt.mapShadow(c,damaged);
    else path(c,[[-b+.07,-l+.03],[b-.09,-l+.03],[b+.29,-l+.37],[b+.29,l+.12],[b-.01,l+.37],[-b+.02,l+.26],[-b-.1,l]],"#62645b");
    for(const side of [-1,1])for(const axle of [-l*.64,l*.64]){
      c.save();car.hydraulic?.mapWheel(c,car.yaw,side,axle<0);c.translate(side*b,axle);if(axle<0&&car.steer)c.rotate(car.steer);
      rect(c,-.105,-.36,.21,.72,"#293539");c.restore();
    }
    car.hydraulic?.mapBody(c,car.yaw);
    if(damaged)BayBodyworkArt.mapBody(c,damaged,body);
    else{
      path(c,[[-b+.21,-l],[b-.21,-l],[b,-l+.28],[b,l-.24],[b-.19,l],[-b+.19,l],[-b,l-.24],[-b,-l+.28]],
        body,"#435054",.065);
      rect(c,-b+.16,-l+.083,.36,.12,"#ffe9b7");rect(c,b-.53,-l+.083,.36,.12,"#ffe9b7");
    }
    const windshield=van?-1.59:-1.10;
    path(c,[[-b+.14,windshield],[b-.14,windshield],[b-.24,windshield+.51],[-b+.24,windshield+.51]],"#345867");
    line(c,-b+.21,windshield+.09,b-.21,windshield+.09,"#96bdb7",.055);
    if(van) {
      rect(c,-b+.16,-.98,2*b-.32,2.93,body);
      for(const k of [-.5,.01,.52]) line(c,k,-.76,k,1.71,"#bdd0ba",.045);
    } else {
      const roof=police?"#e9e3c9":body;
      path(c,[[-b+.24,-.59],[b-.24,-.59],[b-.22,.69],[-b+.22,.69]],roof);
      path(c,[[-b+.22,.72],[b-.22,.72],[b-.12,1.32],[-b+.12,1.32]],"#385561");
      if(cab) {rect(c,-.31,-.07,.62,.29,"#34474c");rect(c,-.24,-.035,.48,.20,"#ffe3a0");}
      if(police) {
        rect(c,-.52,-.16,1.04,.29,"#414e55");
        const side=BayRoadLights.signalSide(car,t);
        rect(c,-.46,-.12,.40,.22,side<0?"#ff6d78":"#ad5561");
        rect(c,.06,-.12,.40,.22,side>0?"#a3e5ff":"#7299b1");
      }
    }
    const lit=car.brakes>.18||car.handbrake>.48;
    if(damaged)BayBodyworkArt.mapTrim(c,damaged,car,t);
    else for(const side of [-1,1]){
      rect(c,side*(b-.325)-.185,l-.15,.37,.12,lit?"#ff5344":"#a7464b");
      if(car.reversing)rect(c,side*(b-.56)-.055,l-.15,.11,.11,"#fff5c9");
    }
    for(const side of [-1,1]){
      const open=Math.max(side===car.doorSide?car.doorAngle||0:0,side===1?car.passengerDoor||0:0,side===1?car.revueDoor||0:0);
      if(open<=.015)continue;
      const s=bayCarLayout(car.kind),span=s.hingeZ-s.back;
      rect(c,side*s.hingeX-(side>0?.19:0),-s.hingeZ,.19,span,"#34464b");
      c.save();c.translate(side*s.hingeX,-s.hingeZ);c.rotate(-side*open);
      const dent=damaged&&(side<0?damaged.damage.left:damaged.damage.right);
      if(dent>=.20){
        const kink=-side*dent*.12;
        path(c,[[-.055,0],[.055,0],[.067+kink,span*.49],[.085,span-.04],[-.065,span],[-.061+kink,span*.52]],body,"#334f51",.055);
        line(c,0,.13,kink,span*.51,"#c3bca6",.036);line(c,kink,span*.51,0,span-.10,"#d4d2ae",.042);
        line(c,kink-.027,span*.50,kink*.52-.024,span*.67,"#6c7068",.036);
      }else{
        path(c,[[-.055,0],[.055,0],[.085,span-.04],[-.065,span]],body,"#334f51",.055);
        line(c,0,.13,0,span-.10,"#d4d2ae",.042);
      }
      c.restore();
    }
    const pulse=BayStreetReactions.hornPulse(car,t);
    if(pulse>0){
      c.globalAlpha*=pulse;c.lineCap="round";
      for(const r of [.86,1.38]){
        c.beginPath();c.arc(0,-l+.06,r+pulse*.22,-2.28,-.86);
        c.strokeStyle="#705e50";c.lineWidth=.22;c.stroke();
        c.strokeStyle="#ffdf91";c.lineWidth=.115;c.stroke();
      }
    }
    c.restore();
  }
  const trafficPrints=new Map(),printKinds=new Set(["coupe","cab","hatch","van","marea","cayo","estate","stepside"]);
  const parkedSolenas=new WeakMap();
  function parkedSolena(c,v,x,y,s,t){
    if(s<3.5||s>16||v.speed||v.steer||v.lean||v.pitch||!v.hydraulic?.rest||v.doorAngle||v.passengerDoor||v.revueDoor||
      v.damage||v.flatSide||v.reversing||v.indicator)return false;
    const yaw=v.yaw||0,lit=v.brakes>.18||v.handbrake>.48;
    let parked=parkedSolenas.get(v);
    if(!parked||parked.yaw!==yaw||parked.paint!==v.color||parked.lit!==lit){
      const body={kind:v.kind,color:v.color,yaw,brakes:lit?1:0};
      // A parked Solena's chrome and roof have a world-space projection tied to its heading.
      const draw=scenerySheet(-3.6,-3.6,7.2,7.2,24,ink=>{
        ink.save();ink.scale(.1,.1);carSprite(ink,body,0,0,10,0);ink.restore();
      });
      parked={yaw,paint:v.color,lit,draw};parkedSolenas.set(v,parked);
    }
    c.save();c.translate(x,y);c.scale(s,s);parked.draw(c);c.restore();
    BayStreetCars.map(c,v,x,y,s,t);return true;
  }
  const wreckPrints=new WeakMap();
  function drawWreck(c,v,x,y,scale){
    if(v.wrecked.flooded&&v.wrecked.age>=4.5)return;
    const shape=bayCarLayout(v.kind),color=v.color||shape.paint;
    let print=wreckPrints.get(v);
    if(!print||print.state!==v.wrecked||print.paint!==color){
      const {panel,corner,fire}=BayBodyworkArt.wreckProfile(v);
      const end=panel==="front"?1:panel==="rear"?-1:0,side=end?corner:panel==="left"?-1:1,axle=end||corner;
      const length=axle>0?shape.sections.at(-1)[0]:-shape.sections[0][0],wheel=shape.axles[axle>0?1:0],track=shape.track;
      const clamp=t=>Math.max(0,Math.min(1,t));
      function fold(u,z){
        const cross=side*u/track;
        const reach=end?clamp((axle*z/length-.20)/.8):clamp(1-Math.abs(z-wheel*.5)/(length*.87));
        const crush=reach*(end?.40+.60*clamp((cross+1)*.5):clamp((cross-.03)/.97));
        return [u-side*crush*(end?.22:.64),-z+axle*crush*(end?Math.min(1.34,length*.53):.19)];
      }
      const sections=v.countyArmor?[[-2.14,1.08],[0,1.08],[2.14,1.08]]:shape.sections;
      const rim=sections.map(([z,w])=>fold(-w,z)).concat(sections.slice().reverse().map(([z,w])=>fold(w,z)));
      const band=(rear,front,w1,w2)=>[fold(-w1,rear),fold(w1,rear),fold(w2,front),fold(-w2,front)];
      const [rear,back,front,nose,,,w,roof]=shape.glass;
      const cabin=band(rear,nose,w,w),lid=band(back,front,roof,roof);
      const quarter=end?[fold(side*track*.96,axle*length),fold(-side*track*.58,axle*length*.94),fold(-side*track*.47,axle*length*.72),fold(side*track*.48,axle*length*.52)]:
        [fold(side*track,wheel*.5-.85),fold(side*track*.56,wheel*.5-.33),fold(side*track*.56,wheel*.5+.38),fold(side*track,wheel*.5+.81)];
      const tires=[];
      for(const at of shape.axles)for(const sign of [-1,1]){
        const u=sign*track;
        tires.push([fold(u-.12,at-.30),fold(u+.12,at-.30),fold(u+.12,at+.30),fold(u-.12,at+.30)]);
      }
      print={state:v.wrecked,paint:color,fire:fire&&!v.wrecked.flooded,rim,cabin,lid,quarter,tires,
        flanks:[sections.map(([z,w])=>fold(-w,z)),sections.map(([z,w])=>fold(w,z))]};
      wreckPrints.set(v,print);
    }
    c.save();c.translate(x,y);c.rotate(v.yaw||0);c.scale(scale,scale);
    if(v.wrecked.flooded)c.globalAlpha*=Math.max(0,1-v.wrecked.age/4.5);
    const angle=v.rollover?.angle??(v.wrecked.inverted?Math.PI:0);
    if(Math.abs(angle)>.001){
      const co=Math.cos(angle),si=Math.sin(angle),side=si<0?-1:1;
      const shapeAt=(pts,h)=>pts.map(([u,z])=>[u*co-h*si,z]);
      const paintAt=(pts,h,fill,stroke,width)=>path(c,shapeAt(pts,h),fill,stroke,width);
      const sill=shape.glass[4],roof=v.wrecked.roof?BayDriving.roofSupport(v):shape.glass[5],
        flank=print.flanks[side<0?0:1],floor=shape.wheel*.52;
      path(c,shapeAt(flank,sill-.09).concat(shapeAt(flank,floor).reverse()),color,"#38413e",.055);
      const indices=side<0?[0,3]:[1,2],rail=indices.map(i=>print.lid[i]),pillar=indices.map(i=>print.cabin[i]);
      path(c,shapeAt(pillar,sill).concat(shapeAt(rail,roof).reverse()),"#354246",color,.07);
      if(co>=0){
        paintAt(print.rim,sill-.10,color,"#39413e",.07);
        paintAt(print.cabin,sill,"#324344");paintAt(print.lid,roof,color,"#51534b",.035);
        paintAt(print.quarter,sill,print.fire?"#49423b":"#747a73");
      }else{
        paintAt(print.rim,floor,"#454b49",color,.085);
        const [back,front]=shape.axles,t=shape.track;
        function plate(left,right,lo,hi,h,ink){
          paintAt([[left,-lo],[right,-lo],[right,-hi],[left,-hi]],h,ink);
        }
        for(const s of [-1,1])plate(s*t*.57-.055,s*t*.57+.055,back-.22,front+.22,floor-.04,"#838478");
        for(const z of shape.axles)plate(-t*.78,t*.78,z-.07,z+.07,floor-.06,"#686d65");
        plate(-t*.40,t*.28,front-.46,front+.11,floor-.09,"#939182");
        plate(-t*.43,t*.25,back+.14,back+.69,floor-.08,"#61655e");
        plate(t*.30,t*.38,back+.12,front-.24,floor-.11,"#b0a389");
        plate(t*.26,t*.48,back+.12,back+.65,floor-.115,"#939589");
      }
      for(const tire of print.tires)paintAt(tire,shape.wheel,"#2b2f30");
      if(Math.abs(si)>.2)for(const z of shape.axles){
        c.fillStyle="#2b2e2d";c.beginPath();c.ellipse(side*shape.track*co-shape.wheel*si,-z,
          Math.max(.06,shape.wheel*Math.abs(si)),shape.wheel,0,0,Math.PI*2);c.fill();
      }
      c.restore();return;
    }
    for(const tire of print.tires)path(c,tire,"#292c2b");
    path(c,print.rim,color,"#39413e",.07);
    path(c,print.cabin,v.countyArmor?"#424b42":"#324344");
    path(c,print.lid,color,"#51534b",.035);
    path(c,print.quarter,print.fire?"#49423b":"#747a73","#373d3d",.058);
    c.restore();
  }
  function drawTraffic(c,v,x,y,s,t,lowDetail){
    if(v.wrecked){drawWreck(c,v,x,y,s);return false;}
    if(lowDetail&&v.kind==="solena"&&parkedSolena(c,v,x,y,s,t))return true;
    const movingLamps=v.reversing||v.indicator;
    const separateLamps=movingLamps&&(v.kind==="coupe"||v.kind==="hatch"||v.kind==="cab"||v.kind==="van");
    // The flash, damage, steer and door poses still come from this exact car.
    // At dashboard-map scale only an unchanged body can use the shared print.
    if(!lowDetail||s<2||s>16||!printKinds.has(v.kind)||v.damage||v.hydraulic||v.flatSide||
      v.doorAngle||v.passengerDoor||v.revueDoor||v.rearDoors?.[-1]||v.rearDoors?.[1]||movingLamps&&!separateLamps||
      Math.abs(v.steer||0)*s*.36>.42||BayStreetReactions.hornPulse(v,t)){
      carSprite(c,v,x,y,s,t);BayStreetCars.map(c,v,x,y,s,t);return false;
    }
    // Registry lenses appear at 2.2 px/m, coachwork changes at 3.5, and mirrors and plates at 4.
    const bodyScale=s<3.5&&window.bayCoachwork?.(v.kind)?3:20;
    const liveTrim=!!(v.customs||v.clubBuild||v.upgrades?.subwoofer||v.fmSticker||v.guestId||v.indicator||BayBoulevardLanes.flash(v,t));
    const trimScale=liveTrim?0:s<2.2?2:s<4?3:8;
    const lit=v.brakes>.18||v.handbrake>.48,key=v.kind+"/"+v.color+"/"+Number(lit)+"/"+bodyScale+"/"+trimScale+(v.reversing?"/reverse":"");
    let print=trafficPrints.get(key);
    if(!print){
      // Every eligible body and its shadow fit on this 3.2 by 6.4 metre sheet.
      print=mapSurface(64,128);const ink=print?.getContext("2d");
      if(!ink){carSprite(c,v,x,y,s,t);BayStreetCars.map(c,v,x,y,s,t);return false;}
      // Choose the same trim as the vector painter at this camera distance,
      // while rasterizing its small silhouette with spare source resolution.
      ink.lineJoin="round";ink.translate(32,64);ink.scale(20/bodyScale,20/bodyScale);
      const body={kind:v.kind,color:v.color,brakes:lit?1:0,yaw:0,reversing:!!v.reversing};
      carSprite(ink,body,0,0,bodyScale,0);
      if(trimScale){ink.scale(bodyScale/trimScale,bodyScale/trimScale);BayStreetCars.map(ink,body,0,0,trimScale,0);}
      print=freezeSurface(print);
      if(trafficPrints.size>=56){
        const first=trafficPrints.keys().next().value;trafficPrints.get(first).close?.();trafficPrints.delete(first);
      }
      trafficPrints.set(key,print);
    }
    c.save();c.translate(x,y);c.rotate(v.yaw||0);c.drawImage(print,-1.6*s,-3.2*s,3.2*s,6.4*s);c.restore();
    if(liveTrim)BayStreetCars.map(c,v,x,y,s,t);
    return true;
  }
  window.BayMapTraffic={draw:drawTraffic};
  // The boardwalk characters have full articulated performances. At city
  // zoom their entire pose covers a few pixels. Sample their local pose at
  // 10 Hz, stagger the work and still project the live position every frame.
  // Mounts, transfers and customer interactions always use the live artist.
  const smallFigures=new WeakMap();
  let posePhase=0;
  function smallFigure(c,actor,x,y,s,t,paint,group){
    let rec=smallFigures.get(actor);
    if(!rec){
      const image=mapSurface(64,64),pen=image?.getContext("2d");
      if(!pen)return false;
      pen.lineJoin="round";
      rec={image,pen,phase:(posePhase++%11)/11};smallFigures.set(actor,rec);
    }
    const frame=t===null?null:Math.floor(t*10+rec.phase);
    const heading=paint===skateFigure||paint===skateCamera?group.rotation||0:0;
    if(rec.frame!==frame||rec.yaw!==actor.yaw||rec.paint!==paint||Math.abs(heading-rec.heading)>.09){
      const pen=rec.pen;
      pen.clearRect(0,0,64,64);
      paint(pen,actor,32,32,16,t??0,group);
      rec.frame=frame;rec.yaw=actor.yaw;rec.paint=paint;rec.heading=heading;
    }
    c.drawImage(rec.image,x-2*s,y-2*s,4*s,4*s);
    return true;
  }
  function skateFigure(c,a,x,y,s,t,opt){
    BaySkateArt.map(c,opt,()=>x,()=>y,s,a,t);
  }
  function skateCamera(c,a,x,y,s,t,opt){
    BaySkateArt.filmerMap(c,opt,()=>x,()=>y,s,a,t,a.weight);
  }
  function rearCabinMap(c,v,x,y,s,opt){
    if(v.kind!=="estate"||!opt.rearCabinPose||!v.rearImpact&&!v.rollover&&!v.wrecked?.inverted)return;
    const roll=v.rollover?.angle??(v.wrecked?.inverted?Math.PI:0),angle=Math.cos(roll);
    // The overhead view catches the shoulders through the rear side windows.
    // The floor pan covers both windows once the car is on its roof.
    if(angle<-.5)return;
    for(const side of [-1,1]){
      const p=opt.rearCabinPose(v,side);if(!p)continue;
      const a=opt.cabinActor(v,side*2);if(!a)continue;
      const look=opt.cabinAppearance(a),seat=bayCarLayout(v.kind).rearDoor;
      c.save();c.translate(x,y);c.rotate(v.yaw||0);c.scale(s,s);
      c.translate(side*(.53+.13*angle)+p.x*.45-p.roll*.09,-seat.seatZ-p.z-p.pitch*.19);
      c.rotate(p.roll*.55);
      rect(c,-.12,-.035,.24,.13,look.colors[1]);disc(c,0,-.02,.096,look.colors[0]);
      disc(c,.008,.005,.083,look.cap||look.hair);c.restore();
    }
  }
  function windshieldMap(c,v,x,y,s,options){
    rearCabinMap(c,v,x,y,s,options);
    if(!v.windshieldBroken&&!v.downSeats)return;
    const layout=bayCarLayout(v.kind),glass=layout.glass;
    const classic=["cab","coupe","hatch","cruiser","van"].includes(v.kind);
    const near=classic?(v.kind==="van"?-1.59:-1.10):-glass[3],far=classic?near+.51:-glass[2],width=classic?.73:glass[6]*.91;
    const depth=far-near;
    c.save();c.translate(x,y);c.rotate(v.yaw||0);c.scale(s,s);
    path(c,[[-width,near],[width,near],[width*.86,far],[-width*.86,far]],"#394249");
    for(const side of [-1,1]){
      const a=options.cabinActor?.(v,side);if(!a)continue;
      const look=options.cabinAppearance(a),slump=!!a.down;
      const cx=side*layout.seatX+(slump?side*.06:0),cy=near+depth*(slump?.60:.72);
      c.save();c.translate(cx,cy);c.rotate(slump?side*.78:0);
      rect(c,-.16,-.04,.32,.155,look.colors[1]);disc(c,0,-.006,.101,look.colors[0]);disc(c,.01,.025,.084,look.cap||look.hair);
      c.restore();
    }
    if(v.windshieldBroken){
      for(const k of [-1,1])path(c,[[k*width*.96,near],[k*width*.61,near],[k*width*.85,near+depth*.23]],"#9dbbb7");
    }
    c.restore();
  }
  window.drawBayPaintSample=function(canvas,kind,color,customs){
    const c=canvas.getContext("2d"),w=canvas.width,h=canvas.height;
    c.clearRect(0,0,w,h);
    const v={kind,color,yaw:Math.PI*.46,customs},s=Math.min(w/Math.max(5.25,bayCarLayout(kind).halfLength*2+.5),h/2.90);
    carSprite(c,v,w*.5,h*.5,s,0);
    if(customs)BayCustoms.map(c,v,w*.5,h*.5,s);
  };
  const peoplePrints=new Map();
  function pedestrianPrint(c,p,x,y,s){
    const stride=p.stride||0;
    // At this scale one step between neighbouring drawings moves the shoe less than half a pixel.
    // Keep the hands tucked for the brief neutral part of the gait.
    const divisions=s<8?4:12;
    const pose=Math.abs(stride)<=.03?0:Math.sign(stride)*Math.max(1,Math.round(Math.abs(stride)*divisions))*12/divisions;
    const key=(p.skin||"#c58b68")+"/"+(p.shirt||"#cb8a78")+"/"+(p.cap||p.hair||"")+"/"+pose;
    let print=peoplePrints.get(key);
    if(!print){
      const surface=mapSurface(56,56),ink=surface?.getContext("2d");if(!ink)return false;
      ink.lineJoin="round";personSprite(ink,{skin:p.skin,shirt:p.shirt,hair:p.cap||p.hair,stride:pose/12},28,28,38,false);
      print=freezeSurface(surface);
      if(peoplePrints.size>=256){const first=peoplePrints.keys().next().value;peoplePrints.get(first).close?.();peoplePrints.delete(first);}
      peoplePrints.set(key,print);
    }
    const half=s*28/38;c.save();c.translate(x,y);c.rotate(p.yaw||0);
    c.drawImage(print,-half,-half,2*half,2*half);c.restore();return true;
  }
  let fallSkeleton;
  const fallenSprites=new WeakMap();
  function fallenSprite(c,p,s,bearing){
    const d=p.down,f=d.fall,pitch=BayStreetAction.tilt(p),roll=f?.roll||0,rise=BayStreetAction.rising(d);
    const yaw=p.yaw||0,step=f?.revision??d.age,lift=f?.lift||0;
    let sprite=fallenSprites.get(d);
    if(!sprite){sprite={points:new Float32Array(30)};fallenSprites.set(d,sprite);}
    const points=sprite.points;
    if(sprite.step!==step||sprite.pitch!==pitch||sprite.roll!==roll||sprite.rise!==rise||sprite.view!==bearing-yaw){
      if(!fallSkeleton){fallSkeleton=BayPlayerMesh.skeleton();fallSkeleton.update(new BayPlayerMotion(),true);}
      const rig=fallSkeleton,live=f&&(!f.settled||rise)?f:null;
      if(!live)rig.pelvis.place([0,.957,0]);
      BayStreetAction.poseBody(rig,null,-1,0,live?.joints,rise,live,pitch,roll);
      const cp=Math.cos(pitch),sp=Math.sin(pitch),cr=Math.cos(roll),sr=Math.sin(roll);
      const verticalX=Math.sin(bearing-yaw)*.32,verticalY=-Math.cos(bearing-yaw)*.32;
      function project(j,point){
        const x=point[0],y=point[1]*cp-point[2]*sp,z=point[1]*sp+point[2]*cp;
        const height=x*sr+y*cr;
        points[j*2]=x*cr-y*sr+height*verticalX;points[j*2+1]=-z+height*verticalY;
      }
      project(0,rig.pelvis.map(rig.pelvis.pivot,rig.pivot));
      project(1,rig.chest.map([0,1.38,0],rig.pivot));
      project(2,rig.head.map([0,1.625,0],rig.pivot));
      for(let i=0;i<2;i++){
        const l=rig.sides[i],j=3+6*i;
        project(j,l.shoulder);project(j+1,l.elbow);project(j+2,l.forearm.map(l.handPivot,l.hand));
        project(j+3,l.hip);project(j+4,l.knee);project(j+5,l.ankle);
      }
      sprite.step=step;sprite.pitch=pitch;sprite.roll=roll;sprite.rise=rise;sprite.view=bearing-yaw;
    }
    const skin=p.skin||d.appearance?.colors[0]||"#bb805e",shirt=p.shirt||d.appearance?.colors[1]||"#487c83";
    const pants=p.pants||d.appearance?.colors[2]||"#485867";
    if(lift>.12){
      c.save();c.scale(s,s);c.globalAlpha*=.28/(1+lift*.5);c.fillStyle="#303437";
      c.beginPath();c.ellipse(0,0,.39,.23,yaw-bearing,0,Math.PI*2);c.fill();c.restore();
    }
    c.translate(Math.sin(bearing)*lift*s*.83,-Math.cos(bearing)*lift*s*.83);
    c.rotate(yaw);c.scale(s,s);c.lineCap="round";
    function segment(i,j,color,w){line(c,points[2*i],points[2*i+1],points[2*j],points[2*j+1],color,w);}
    for(const j of [3,9]){
      segment(j+3,j+4,pants,.17);segment(j+4,j+5,pants,.13);
      disc(c,points[2*j+10],points[2*j+11],.085,"#555b59");
      segment(j,j+1,shirt,.15);segment(j+1,j+2,skin,.105);
    }
    segment(0,1,shirt,.36);
    if(p.role==="photographer")rect(c,points[2]-.10,points[3]-.06,.17,.11,"#394748");
    disc(c,points[4],points[5],.16,skin);
    if(p.haircut)haircut(c,p.haircut,points[4],points[5]-.038);
    else disc(c,points[4],points[5]-.038,.12,p.cap||p.hair||d.appearance?.cap||d.appearance?.hair||"#473b36");
  }
  function personSprite(c,p,x,y,s,hero,bearing=0,ghost=false,low=false) {
    if(low&&s<=16&&!hero&&!ghost&&!p.haircut&&!p.down&&!p.startle&&!p.sprayPose&&p.gesture!==4&&(!p.stride||p.shirt)&&Math.abs(p.stride||0)<=1&&pedestrianPrint(c,p,x,y,s))return;
    c.save();c.translate(x,y);
    if(p.down){
      fallenSprite(c,p,s,bearing);c.restore();return;
    }
    const recoil=p.startle||p.sprayPose,lift=hero?p.motion.lift:recoil?.lift||0;
    if(ghost)c.globalAlpha*=.55;
    else if(!p.wetFeet){
      c.save();c.rotate(p.yaw||0);c.scale(s,s);c.globalAlpha*=1-lift*.40;
      c.fillStyle="#777c70";c.beginPath();c.ellipse(.12,.17,.36-lift*.07,.35-lift*.07,.45,0,Math.PI*2);c.fill();c.restore();
    }
    c.translate(Math.sin(bearing)*lift*s*.83,-Math.cos(bearing)*lift*s*.83);
    c.rotate(p.yaw||0);c.scale(s,s);
    if(hero&&p.motion){
      const m=p.motion,swing=Math.cos(m.phase*Math.PI*2)*m.weight;
      for(let i=0;i<2;i++){
        const side=i?1:-1,foot=m.feet[i],step=foot.z;
        line(c,side*.12,.04,side*.13,-step,"#455d70",.13);
        rect(c,side*.13-.061,-step-.12,.122,.23,"#d7c4a2");
        rect(c,side*.13-.054,-step-.08,.108,.14,"#6a8b8d");
        let ax=side*(.246+.03*m.run+.12*m.airPose+.19*m.stumblePose),az=-side*swing*(.20+.22*m.run)+side*m.lead*.22*m.airPose;
        if(m.ride){
          const r=m.ride,w=side===r.side?r.pull:r.reach;
          ax=ax*(1-w)+Math.max(-.46,Math.min(.46,r.handle[0]))*w;
          az=az*(1-w)-Math.max(-.41,Math.min(.41,r.handle[2]))*w;
        }
        if(side===1&&m.handTarget?.streetWave){
          const w=m.handTarget.weight;ax+=(m.handTarget.x-ax)*w;az+=(-.56-az)*w;
        }
        if(side===1&&m.handTarget?.paperToss){
          const h=m.handTarget;ax+=(h.x-ax)*h.weight;az+=(-h.z-az)*h.weight;
        }
        line(c,side*.206,0,ax,az,p.kit&&p.kit!=="street"?"#b68160":"#357d75",.11);disc(c,ax,az,.061,"#b68160");
      }
      c.save();c.rotate(-.13*swing);
      c.fillStyle=ghost?"#a5ffec":window.BayCourtPlayers?.kitColors[p.kit]||"#398e86";c.beginPath();c.ellipse(0,0,.26,.145+.04*m.crouch,0,0,Math.PI*2);c.fill();
      if(!ghost&&p.kit&&p.kit!=="street")for(const side of [-1,1])line(c,side*.19,-.071,side*.17,.08,"#eedaa1",.027);
      line(c,-.09,.080,.045,.093,"#b0b9a0",.036);c.restore();
      disc(c,0,-.064-.032*m.run,.102,"#b68160");
      if(p.haircut)haircut(c,p.haircut,0,-.049-.032*m.run);
      else disc(c,0,-.049-.032*m.run,.093,"#37343c");
      c.restore();return;
    }
    const guard=recoil?.guard||0,air=recoil?.air||0,lead=recoil?.lead||1;
    if(p.gesture===4){line(c,.19,.01,.40,-.17,p.shirt,.12);disc(c,.42,-.20,.087,p.skin||"#c58b68");}
    for(const side of [-1,1]){
      const stride=side*(p.stride||0);
      rect(c,side*.14-.065,.04+air*side*lead*.17-.245*stride,.13,.35,"#374650");
      if(!guard&&Math.abs(stride)>.03&&p.gesture!==4){
        line(c,side*.21,.01,side*.24,.16*stride,p.shirt,.10);
        disc(c,side*.24,.16*stride,.06,p.skin||"#c58b68");
      }
      if(guard>.015){
        const handX=side*(.26+.24*guard),handY=-.06-(side===lead?.40:.22)*guard;
        line(c,side*.21,.01,handX,handY,p.shirt,.13);disc(c,handX,handY,.085,p.skin||"#c58b68");
      }
    }
    c.fillStyle=p.shirt || (hero?"#41a797":"#cb8a78");c.beginPath();c.ellipse(0,.015,.355,.19,0,0,Math.PI*2);c.fill();
    disc(c,0,-.074,.154,p.skin||"#c58b68");
    if(p.haircut)haircut(c,p.haircut,0,-.041);
    else disc(c,0,-.041,.127,p.cap||p.hair||"#53443e");
    c.restore();
  }
  window.BayMapPeople={draw:personSprite,haircut};
  function streetActor(c,a,x,y,s,t) {
    c.save();c.translate(x,y);c.rotate(a.yaw||0);
    const k=(a.type==="cyclist"||a.type==="gull")?Math.max(2.8,s*1.24):s;
    c.scale(k,k);
    if(a.type==="cyclist") {
      const kick=Math.sin(t*5.34)*.2;
      rect(c,.10,-.86,.18,1.75,"#797d69");
      for(const y of [-.58,.59]){rect(c,-.087,y-.33,.174,.66,"#38484a");rect(c,-.027,y-.26,.054,.52,"#a9b8a7");}
      line(c,0,-.49,0,.55,"#65b9aa",.117);line(c,-.28,-.40,.28,-.40,"#566b69",.102);
      rect(c,-.20,-.66,.40,.26,"#d9b888");
      line(c,-.135,.07,-.151,.27+kick,"#4e6768",.12);line(c,.135,.07,.151,.27-kick,"#4e6768",.12);
      path(c,[[-.25,.08],[-.21,-.24],[.21,-.24],[.25,.08],[.13,.29],[-.13,.29]],a.color||"#dc8676");
      disc(c,0,-.22,.168,"#6f715c");disc(c,0,-.23,.137,"#f1cb70");
    } else if(a.type==="juice-cart") {
      rect(c,-.75,-.40,1.73,1.02,"#93937a");
      rect(c,-.93,-.47,1.86,.94,a.color||"#76b6a6");
      for(let i=0;i<7;i++) rect(c,-.90+i*.257,-.45,.261,.878,i%2?"#f7d9ab":"#d98470");
      line(c,-.89,0,.90,0,"#f0bf94",.051);
    } else if(a.type==="vendor") {
      disc(c,.12,.11,.29,"#94947b");rect(c,-.26,-.12,.52,.32,"#e9c9a1");
      rect(c,-.15,-.139,.30,.092,"#70a897");disc(c,.235,-.20,.085,"#edbd80");
      disc(c,0,-.065,.158,"#b88b6c");disc(c,0,-.079,.119,"#e9c198");
    } else if(a.type==="skiff") {
      const foam=Math.sin(t*2.1)*.16;
      for(const side of [-1,1]) {
        path(c,[[side*.58,2.7],[side*.91,2.81],[side*(1.48+foam),5.86],[side*2.06,8.18],[side*1.47,6.38]],"#b6d5c3");
        line(c,side*1.62,6.32,side*2.18,8.6,"#8cbfb5",.14);
      }
      path(c,[[0,-3.42],[.7,-2.4],[1.14,-.9],[1.13,1.99],[.75,3.07],[-.75,3.07],[-1.13,1.99],[-1.14,-.9],[-.7,-2.4]],
        "#f5d9b4","#a57566",.14);
      path(c,[[0,-2.85],[.6,-2.13],[.86,-.77],[.82,2.32],[-.82,2.32],[-.86,-.77],[-.6,-2.13]],"#cfaf86");
      rect(c,-.78,-.78,1.56,2.56,"#70ad9f");rect(c,-.08,-.73,.16,2.44,"#99c6ac");
      rect(c,-.72,1.65,1.44,.17,"#46877f");rect(c,-.24,2.8,.48,.42,"#516d70");
    } else if(a.type==="gull") {
      const wing=.93+.14*Math.sin(t*6.7+a.x*.1);
      for(const side of [-1,1]) {
        path(c,[[0,-.16],[side*wing*.52,-.11],[side*wing*.83,.03],[side*wing,.28],[side*wing*.54,.11],[0,.13]],
          "#eee6d0","#8c9890",.035);
        path(c,[[side*wing*.80,.045],[side*wing,.28],[side*wing*.74,.15]],"#59676a");
      }
      path(c,[[0,-.41],[.114,-.064],[.071,.24],[-.08,.34],[-.105,-.03]],"#f5edde");
    }
    c.restore();
  }

  function intersectionLights(c,x,y,s,state) {
    c.save();c.translate(x,y);c.scale(s,s);
    const mx=8,my=-8;
    line(c,mx,my,2.45,my,"#657873",.22);line(c,mx,my,mx,-2.45,"#657873",.22);
    disc(c,mx,my,.267,"#aaa991");
    const head=(hx,hy,angle,axis)=>{
      const green=state===axis,amber=state===axis+"-amber";
      c.save();c.translate(hx,hy);c.rotate(angle);
      rect(c,-.44,-.68,.88,1.36,"#3b4b4b");
      rect(c,-.44,-.68,.88,.115,"#d8ac7d");
      disc(c,0,-.26,.234,green||amber?"#785b55":"#ff8b77");disc(c,0,.27,.234,green?"#adf4a5":"#546c60");
      if(amber)disc(c,0,.015,.195,"#ffd06a");
      c.restore();
    };
    head(2.45,my,0,"ns");head(mx,-2.45,Math.PI/2,"ew");
    c.restore();
  }

  function cameraWedge(c,x,y,yaw,ui) {
    const radius=24*ui, a=-Math.PI/2-.45,b=-Math.PI/2+.45;
    c.save();c.translate(x,y);c.rotate(yaw);
    c.beginPath();c.moveTo(0,0);c.arc(0,0,radius,a,b);c.closePath();c.fillStyle="rgba(203,255,219,.21)";c.fill();
    c.beginPath();c.arc(0,0,radius,a,b);c.lineWidth=1.1*ui;c.strokeStyle="rgba(206,250,213,.77)";c.stroke();
    c.restore();
  }
  function cassette(c,x,y,r) {
    c.save();c.translate(x,y);c.scale(r,r);
    path(c,[[-1,-.69],[1,-.69],[1,.69],[-1,.69]],mint,ink,.20);
    disc(c,-.41,-.07,.17,ink);disc(c,.41,-.07,.17,ink);
    line(c,-.45,.38,.45,.38,ink,.14);c.restore();
  }
  function targetIcon(c,x,y,r,elapsed,street,color=orange) {
    const pulse=(Math.sin(elapsed*3.8)+1)*.5;
    c.save();c.translate(x,y);c.scale(r,r);c.lineJoin="round";
    if(street){c.beginPath();c.arc(0,0,1.65+pulse*.28,0,Math.PI*2);c.lineWidth=.16;c.strokeStyle="#ffe2a9";c.stroke();}
    path(c,[[0,-1],[.93,0],[0,1],[-.93,0]],color,ink,.23);
    disc(c,0,0,.23,ink);c.restore();
  }
  function playerIcon(c,x,y,r,yaw) {
    c.save();c.translate(x,y);c.rotate(yaw||0);c.scale(r,r);c.lineJoin="round";
    path(c,[[0,-1.3],[.78,.90],[0,.53],[-.78,.90]],"#f8fff1",ink,.24);c.restore();
  }
  const districts=[
    ["PORT SOL",-110,-40],["MERCADO",-35,-106],["NEON MILE",0,103],["OCEAN DRIVE",110,-40],["BOARDWALK",165,110],
  ];
  function edgePoint(x,y,w,h,radar,padding) {
    const dx=x-w/2,dy=y-h/2,rx=Math.max(1,w/2-padding),ry=Math.max(1,h/2-padding);
    const unit=radar?Math.hypot(dx/rx,dy/ry):Math.max(Math.abs(dx)/rx,Math.abs(dy)/ry);
    return unit<=1?[x,y]:[w/2+dx/unit,h/2+dy/unit];
  }
  function dashCourse(c,opt,px,py,s,street,ui,visible){
    const gates=BayBeachDash.gates,active=opt.dashIndex!=null;
    c.save();
    if(active){
      c.strokeStyle=street?"rgba(40,91,86,.49)":"#387f77";
      c.lineWidth=street?Math.max(1.4,s*.13):1.45*ui;c.setLineDash(street?[s*.70,s*.72]:[3*ui,2*ui]);
      const first=Math.max(0,opt.dashIndex-1);
      c.beginPath();for(let i=first;i<gates.length;i++){const g=gates[i];if(i===first)c.moveTo(px(g.x),py(g.z));else c.lineTo(px(g.x),py(g.z));}
      c.stroke();c.setLineDash([]);
    }
    for(let i=0;i<(active||opt.dashRun||street?gates.length:1);i++){
      const g=gates[i],x=px(g.x),y=py(g.z);
      if(i&&!active&&!opt.dashRun&&g.type!=="rail")continue;
      if(!visible(x,y,4*s+5))continue;
      c.save();c.translate(x,y);c.rotate(g.yaw);
      if(street){
        c.scale(s,s);const half=BayBeachDash.halfWidth;
        if(i===opt.dashIndex){
          for(const ahead of [1.0,1.8])
            path(c,[[-.82,ahead+.12],[0,ahead-.35],[.82,ahead+.12],[.82,ahead+.32],[0,ahead-.12],[-.82,ahead+.32]],"#ffe4a5","#816a48",.065);
          for(const side of [-1,1]){
            c.beginPath();c.arc(side*half,0,.40,0,Math.PI*2);c.lineWidth=.10;c.strokeStyle="#fff0cc";c.stroke();
          }
        }
        if(g.type==="rail"){
          const dropped=opt.dashRun?.clips.has(i),z=dropped?-.44:0;
          for(let k=0;k<9;k++)rect(c,-half+k*2*half/9,z-.086,2*half/9,.172,k%2?"#d8664a":"#fff2cd");
        }else if(g.type!=="flag"){
          for(let k=0;k<12;k++)for(let j=0;j<2;j++)rect(c,-half+k*half/6,(j-1)*.22,half/6,.22,(j+k)%2?"#315958":"#f9eacd");
        }
        for(const side of [-1,1]){
          const a=side*half;disc(c,a,.04,.16,"#355455");
          path(c,[[a,-.05],[a+side*.73,-.28],[a+side*.64,.05],[a,.18]],g.type==="flag"?"#257a77":"#de7156");
        }
      }else{
        const k=(i===opt.dashIndex?3.3:2.3)*ui;
        line(c,-k,0,k,0,"#285355",1.7*ui);
        path(c,[[-k,0],[-k,-2.2*ui],[-k+3*ui,-1.4*ui]],"#e89569");
      }
      c.restore();
    }
    c.restore();
  }

  function blockProps(c,b,px,py,s,t){
    if(b.strip){
      const strip=b.strip;
      c.save();c.translate(px(strip.x),py(strip.z));c.rotate(b.yaw);c.scale(s,s);
      rect(c,-1.68,-.27,3.36,.54,"#273538");
      for(let i=-3;i<=3;i++){const x=i*.42;path(c,[[x-.13,.15],[x+.13,.15],[x,-.25]],"#ecefd9");}
      for(const x of [-1.56,1.56])rect(c,x-.12,-.34,.24,.68,"#ffbc48");
      c.restore();
    }
    const r=b.rail;
    c.save();c.translate(px(r.x),py(r.z));c.rotate(b.yaw);c.scale(s,s);
    for(const x of [-1.2,1.2])rect(c,x-.11,-.48,.22,.96,"#414e50");
    rect(c,-1.55,-.18,3.1,r.hit?.7:.36,"#fff0c7");
    for(let i=0;i<5;i++)rect(c,-1.53+i*.62,-.18,.32,r.hit?.7:.36,"#e56d40");
    for(const x of [-1.32,1.32])disc(c,x,0,.16,t%1<.52?"#fff09e":"#dc8d41");
    c.restore();
    for(const cone of b.cones){
      c.save();c.translate(px(cone.x),py(cone.z));c.rotate(cone.yaw);c.scale(s,s);
      rect(c,-.26,-.26,.52,.52,"#515856");disc(c,0,0,.21,"#f48442");
      if(cone.hit)path(c,[[-.17,0],[.17,0],[.04,-.58],[-.04,-.58]],"#f48642");
      disc(c,0,cone.hit?-.33:0,.095,"#fff0c7");c.restore();
    }
  }
  function roadblockMark(c,x,y,yaw,ui,spikes){
    c.save();c.translate(x,y);c.rotate(yaw);c.scale(ui,ui);
    rect(c,-7.4,-3.25,14.8,6.5,"#36474a");
    rect(c,-6.3,-1.95,12.6,3.9,"#ffe5ae");
    for(const a of [-5,-1,3])path(c,[[a-1,1.95],[a+.7,1.95],[a+3,-1.95],[a+1.3,-1.95]],"#c75f36");
    if(spikes)for(const a of [-4,0,4])path(c,[[a-1.8,6.6],[a,3],[a+1.8,6.6]],"#ffe27d","#28383a",.7);
    c.restore();
  }
  function airLight(c,a,px,py,s,street,ui){
    if(a.light<.02)return;
    const f=a.beamFraction,x=px(a.x+(a.spotX-a.x)*f),y=py(a.z+(a.spotZ-a.z)*f),r=a.radius*s*f;
    c.save();c.globalAlpha=a.light*(street?.65:.85);
    if(street){
      const dx=x-px(a.x),dy=y-py(a.z),d=Math.hypot(dx,dy)||1,nx=-dy*r/d,ny=dx*r/d;
      path(c,[[px(a.x),py(a.z)],[x+nx,y+ny],[x-nx,y-ny]],"rgba(255,238,168,.22)");
    }
    if(f>.993){
      const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,"rgba(255,248,191,.72)");g.addColorStop(.62,"rgba(255,238,157,.32)");g.addColorStop(1,"rgba(255,230,138,0)");
      disc(c,x,y,r,g);
      if(!street){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.lineWidth=ui;c.strokeStyle="rgba(251,221,134,.70)";c.stroke();}
    }
    c.restore();
  }
  function airSprite(c,a,x,y,s,street,ui){
    c.save();c.translate(x,y);c.rotate(a.yaw);
    if(!street){
      c.scale(ui,ui);disc(c,0,0,6.6,"#253b46");
      line(c,0,-4.6,0,5.3,"#d4edf0",2);line(c,-2.1,4.6,2.1,4.6,"#b4dbe3",1.3);
      disc(c,0,-1,2.3,"#e7f6ef");line(c,-5.3,-2.4,5.3,1.5,"#b3dce3",1.35);
      c.restore();return;
    }
    c.scale(s,s);
    path(c,[[-.67,-2],[-1.18,-.87],[-.96,1.12],[-.36,2.2],[-.14,5.94],[.12,6.2],[.39,2.15],[1.05,1.07],[1.18,-.85],[.7,-2.1],[0,-2.52]],"#f1e9d1","#344b55",.12);
    path(c,[[-.92,-.43],[-.78,-1.74],[0,-2.27],[.83,-1.65],[.96,-.4]],"#41677a");
    rect(c,-1.12,4.65,2.25,.30,"#41565d");rect(c,-.11,5.47,.22,.51,"#414e54");
    for(const side of [-1,1])line(c,side*1.03,-1.35,side*1.03,1.50,"#395158",.12);
    c.rotate(a.rotor);
    for(let k=0;k<4;k++){
      path(c,[[.1,-.10],[4.99,-.15],[5.13,.02],[.3,.17]],"#475459");
      rect(c,4.71,-.15,.34,.16,"#eee3bc");c.rotate(Math.PI/2);
    }
    disc(c,0,0,.26,"#5e716c");c.restore();
  }
  function garageFloor(c,g,x,y,s){
    const w=g.halfWidth,d=g.halfDepth;
    c.save();c.translate(x,y);c.scale(s,-s);
    rect(c,-w+.05,-d+.4,2*w-.1,2*d+4,"#bbb9a4");
    for(const side of [-1,1]){
      rect(c,side*3.48-.07,-5.56,.14,11.38,"#f4e4b9");
      rect(c,side*.96-.3,-3.26,.60,6.45,"#638381");
      for(const a of [2.90,6.8,9.2])rect(c,side*(a<3?.96:3.48)-.15,a-.23,.3,.46,"#e4b26e");
    }
    rect(c,-3.48,-3.59,6.96,.15,"#ebc676");
    rect(c,2.83,-d+.42,1.55,.85,"#bc6751");
    for(const u of [-2.6,-3.65]){disc(c,u,-d+1.02,.51,"#41494a");disc(c,u,-d+1.02,.22,"#9caa9a");}
    c.restore();
  }
  function garageMark(c,x,y,ui,label,selected){
    c.save();c.translate(x,y);c.scale(ui,ui);
    let right=8;
    if(label){
      c.font="700 9.5px system-ui, sans-serif";c.textAlign="left";c.textBaseline="middle";
      right=15+c.measureText(label).width;rect(c,4,-6.7,right-4,13.4,"#214e4d");
      c.fillStyle="#fff0ce";c.fillText(label,11,.2);
    }
    disc(c,0,0,8.2,selected?"#ffce82":"#c1e6bd");disc(c,0,0,6.95,"#286461");
    path(c,[[-4.9,3.15],[-1,-.86],[-1.22,-2.95],[.05,-4.79],[2.37,-5.3],[1.25,-3.32],
      [2.62,-1.99],[4.96,-3.17],[4.36,-.82],[2.72,.45],[.78,.22],[-3.18,4.92],[-4.57,5.05],[-5.28,4.26]],"#fff0c9");
    disc(c,-3.85,3.86,.62,"#286461");c.restore();
    if(label)return {left:x-9*ui,right:x+(right+1)*ui,top:y-9*ui,bottom:y+9*ui};
  }
  window.drawBayTimingCar=(ctx,v,x,y,s)=>{
    carSprite(ctx,v,x,y,s,0);BayStreetCars.map(ctx,v,x,y,s,0);
  };
  function drawPalmaNumbers(ctx,marks,w,h){
    const rows=Array.from(marks.values()).sort((a,b)=>Number(b.local)-Number(a.local)||Number(b.friend)-Number(a.friend)||a.distance-b.distance);
    const unit=Math.max(1,Math.min(1.5,h/600)),height=Math.ceil(15*unit),placed=[];
    ctx.save();ctx.setTransform(1,0,0,1,0,0);
    ctx.font="bold "+Math.round(11*unit)+"px monospace";ctx.textAlign="center";ctx.textBaseline="middle";
    for(const m of rows){
      const text=String(m.number),width=Math.ceil(ctx.measureText(text).width+9*unit);
      let label;
      if(placed.length<4)for(const [side,up] of [[1,-1],[-1,-1],[1,1],[-1,1]]){
        const x=Math.round(m.x+side*(m.gap+3*unit)-(side<0?width:0)),y=Math.round(m.y+up*(m.gap+1)-(up<0?height:0));
        if(x<2||x+width>w-2||y<2||y+height>h-2)continue;
        if(placed.some(b=>x<b.x+b.w+2&&x+width+2>b.x&&y<b.y+height+2&&y+height+2>b.y))continue;
        if(rows.some(v=>v!==m&&v.x+v.gap>x&&v.x-v.gap<x+width&&v.y+v.gap>y&&v.y-v.gap<y+height))continue;
        label={x,y,w:width};break;
      }
      if(!label){
        if(m.friend&&!m.local)disc(ctx,m.x,m.y-m.gap-2,2.5*unit,"#63c4ff");
        continue;
      }
      placed.push(label);
      const {x,y}=label,edge=m.x<x?x:x+width,base=m.y<y?y:y+height;
      line(ctx,m.x+(m.x<edge?1:-1)*m.gap,m.y,edge,base,"#ece1c4",unit);
      ctx.fillStyle="#213438";ctx.fillRect(x,y,width,height);
      ctx.fillStyle=m.friend?"#63c4ff":m.color;ctx.fillRect(x,y,2*unit,height);
      ctx.fillStyle="#fff3d5";ctx.fillText(text,x+width*.5+unit,y+height*.5);
    }
    ctx.restore();
  }
  window.drawBayMap=function drawBayMap(ctx,opt) {
    const w=ctx.canvas.width,h=ctx.canvas.height,s=opt.scale;
    if(!(w>0 && h>0 && s>0)) return;
    const street=opt.mode==="street",radar=opt.mode==="radar",atlas=opt.mode==="atlas";
    const small=street&&opt.lowDetail&&s<=12;
    const p=street?palette.street:palette.chart,t=opt.elapsed||0;
    const streetTime=Number.isFinite(opt.time)?opt.time:t;
    const solids=opt.solids||empty, cars=opt.cars||empty;
    const player=street&&opt.haircut&&opt.player&&opt.player.haircut==null?{...opt.player,haircut:opt.haircut}:opt.player;
    const belowWardDeck=street&&BayCountyVisits.onUpperLanding(player)
      ? ride=>BayCountyVisits.underLanding(ride.x,ride.z,(ride.y??0)+(ride.air||0)):null;
    const px=x=>w/2+(x-opt.cx)*s,py=z=>h/2-(z-opt.cz)*s;
    const rotation=atlas?0:(opt.rotation||0),cs=Math.cos(rotation),sn=Math.sin(rotation);
    const screenX=(x,y)=>w/2+cs*(x-w/2)+sn*(y-h/2);
    const screenY=(x,y)=>h/2-sn*(x-w/2)+cs*(y-h/2);
    const visible=(x,y,pad=15,padY=pad)=>{
      const a=rotation?screenX(x,y):x,b=rotation?screenY(x,y):y;
      return a>=-pad&&a<=w+pad&&b>=-padY&&b<=h+padY;
    };
    let palmaMarks,friendCars;
    function palmaMark(v,x,y){
      // Keep the painted roof at close zoom. At driving scale its two digits
      // can occupy only four pixels, so give nearby cars one trackside number.
      if(!v.palmaNumber||s*.84>=Math.max(13,String(v.palmaNumber).length*6))return;
      const key=v.garageKey||v.vehicleId,local=v===opt.streetCar||!!key&&key===opt.streetCar?.garageKey;
      const distance=Math.hypot(v.x-(player?.x??opt.cx),v.z-(player?.z??opt.cz));
      if(!key||!visible(x,y,0)||!local&&distance>48||palmaMarks?.has(key))return;
      (palmaMarks??=new Map()).set(key,{x:screenX(x,y),y:screenY(x,y),number:v.palmaNumber,color:v.color||"#ecd7a9",local,friend:false,distance,gap:Math.max(4,Math.min(12,s*1.35))});
    }
    const ui=radar?Math.min(w,h)/165:atlas?Math.min(w,h)/370:Math.max(.85,h/600);
    ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.lineCap="butt";ctx.lineJoin="round";
    rect(ctx,0,0,w,h,p.land);
    if(rotation){ctx.translate(w/2,h/2);ctx.rotate(-rotation);ctx.translate(-w/2,-h/2);}
    const pad=Math.hypot(w,h);
    if(street&&opt.submerged&&opt.swim){
      rect(ctx,-pad,-pad,w+pad*2,h+pad*2,"#377e80");
      BayReefArt.map(ctx,opt,px,py,s,visible);
      if(opt.halfMoon)BayHalfMoon.chart(ctx,opt.halfMoon,px,py,s,visible,true);
      if(opt.buttonwood)BayButtonwoodPots.map(ctx,px,py,s,visible,streetTime,opt.buttonwood,opt);
      BaySurfArt.mapLadders(ctx,opt,px,py,s,visible);
      if(opt.bridge){
        const packet=opt.bridge.packet,ladder=BayDrawbridge.ladder;
        if(visible(px(packet.x),py(packet.z),6*s)){
          ctx.save();ctx.translate(px(packet.x),py(packet.z));ctx.rotate(packet.yaw);
          ctx.beginPath();ctx.ellipse(0,0,1.3*s,3.6*s,0,0,Math.PI*2);ctx.fillStyle="rgba(32,64,66,.55)";ctx.fill();ctx.restore();
        }
        if(visible(px(ladder.x),py(ladder.z),5*s)){
          ctx.save();ctx.translate(px(ladder.x),py(ladder.z));ctx.rotate(BayDrawbridge.heading);ctx.strokeStyle="#add4bd";ctx.lineWidth=Math.max(1,s*.07);
          ctx.strokeRect(-.26*s,-.46*s,.52*s,.92*s);ctx.beginPath();ctx.moveTo(-.26*s,0);ctx.lineTo(.26*s,0);ctx.stroke();ctx.restore();
        }
      }
      for(const boat of opt.marina?.boats||empty)if(visible(px(boat.x),py(boat.z),4*s)){
        ctx.save();ctx.translate(px(boat.x),py(boat.z));ctx.rotate(boat.yaw||0);
        ctx.beginPath();ctx.ellipse(0,0,1.1*s,2.7*s,0,0,Math.PI*2);ctx.fillStyle="rgba(38,71,73,.43)";ctx.fill();ctx.restore();
      }
      for(const person of opt.patrol?.actors||empty)if(person.wet&&visible(px(person.x),py(person.z),2*s)){
        ctx.save();ctx.globalAlpha=.54;BaySwimmerArt.map(ctx,px(person.x),py(person.z),s,person,streetTime);ctx.restore();
      }
      BaySwimmerArt.map(ctx,px(opt.swim.x),py(opt.swim.z),s,opt.swim,streetTime);ctx.restore();return;
    }
    rect(ctx,px(213),-pad,Math.max(0,w+pad-px(213)),h+pad*2,p.ocean);
    const base=staticImage(solids,street);
    // Only sample the source rectangle the rotated camera can actually see.
    const reachX=(Math.abs(cs)*w+Math.abs(sn)*h)*.5/s+1;
    const reachZ=(Math.abs(sn)*w+Math.abs(cs)*h)*.5/s+1;
    if(opt.cz+reachZ>960)rect(ctx,-pad,-pad,w+pad*2,Math.max(0,py(960)+pad),p.ocean);
    function drawLayer(image,bounds=extent){
      drawGroundWindow(ctx,image,bounds,opt.cx-reachX,opt.cz-reachZ,opt.cx+reachX,opt.cz+reachZ,px,py,s);
    }
    const roofs=street?staticImage(solids,true,true):null;
    const patch=street&&opt.lowDetail&&groundPatch(opt,base,roofs,reachX,reachZ);
    if(patch)drawLayer(patch.image,patch);
    else if(base) drawLayer(base);
    else {
      ctx.save();ctx.translate(w/2-opt.cx*s,h/2+opt.cz*s);ctx.scale(s,-s);
      if(street)paintLand(ctx,true);else paintStatic(ctx,solids,false);ctx.restore();
    }
    if(opt.cz-reachZ< -71&&opt.cz+reachZ> -153&&opt.cx-reachX<232&&opt.cx+reachX>209){
      marlinShoal(ctx,px,py,s,"#77b8ac");
    }
    if(opt.cz-reachZ< -169&&opt.cz+reachZ> -301&&opt.cx-reachX<182&&opt.cx+reachX> -146){
      BayMarlinField.chart((x,z,width,depth,color)=>{
        if(x<=opt.cx+reachX&&x+width>=opt.cx-reachX&&z<=opt.cz+reachZ&&z+depth>=opt.cz-reachZ)
          rect(ctx,px(x),py(z+depth),width*s,depth*s,color);
      });
    }
    if(Math.abs(opt.cx-210)<13+reachX&&Math.abs(opt.cz-2)<17+reachZ)
      BayMarlinField.clubDockChart((x,z,width,depth,color)=>rect(ctx,px(x),py(z+depth),width*s,depth*s,color));
    if(street&&!patch){
      const light=opt.weather?.sun;
      castBuildings(ctx,solids,light,px,py,s,visible,(light?.strength||0)*(1-.88*(opt.weather?.rain||0))*(1-(opt.dusk||0)));
      if(roofs)drawLayer(roofs);
      else{ctx.save();ctx.translate(w/2-opt.cx*s,h/2+opt.cz*s);ctx.scale(s,-s);paintBuildings(ctx,solids,true);oceanFrontages(ctx);ctx.restore();}
    }
    if(street&&opt.solsInterior){
      ctx.save();ctx.translate(px(0),py(0));ctx.scale(s,-s);BaySolsChair.shopMap(ctx,true);ctx.restore();
    }
    if(street&&!patch?.signals)for(const sig of opt.signals||empty)if(visible(px(sig.x),py(sig.z),12*s))BayCrosswalkArt.mapPaint(ctx,px,py,s,sig);
    if(visible(px(226),py(327),143*s)){
      cutWater(ctx,px,py,s,p.ocean);
    }
    BayCutArt.map(ctx,px,py,s,street);
    if(opt.cz+reachZ>413||opt.cx+reachX>398&&opt.cz+reachZ>44&&opt.cz-reachZ<92){
      ctx.save();ctx.translate(px(0),py(0));ctx.scale(s,-s);BayNorthCounty.chart(ctx,street?{x:opt.cx,z:opt.cz,rx:reachX,rz:reachZ,clock:opt.weather}:null);
      for(const r of BayCut.routes)if(r.northern){
        ctx.beginPath();r.points.forEach((p,i)=>i?ctx.lineTo(p.x,p.z):ctx.moveTo(p.x,p.z));
        ctx.strokeStyle=street?"#5b6262":"#adb2a6";ctx.lineWidth=2*r.halfWidth;ctx.lineJoin="round";ctx.stroke();
      }
      if(street)BayNorthCounty.lanePaint(ctx);
      if(visible(px(154),py(414),10*s))BayCutArt.keyJunctionMap(ctx,street);
      if(opt.cz+reachZ>632&&opt.cz-reachZ<750)BayNorthCounty.chalkMap(ctx);
      ctx.restore();
    }
    if(street)BayTuckedAway.chart(ctx,px,py,s,opt.cx,opt.cz);
    if(opt.bridge&&visible(px(179),py(265),85*s)){
      BayDrawbridgeArt.map(ctx,px,py,s,opt.bridge,streetTime,street,visible);
      BayBridgePacketArt.map(ctx,opt,px,py,s,visible);
    }
    if(street&&visible(px(193),py(305),105*s))BayCutWildlife.map(ctx,px,py,s,opt.weather,streetTime,visible);
    if(street&&opt.dusk>.01&&!opt.weather){
      ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=opt.dusk*.35;
      rect(ctx,0,0,w,h,"#23304f");ctx.restore();
    }
    if(street&&opt.weather){
      BayCoastArt.mapSurface(ctx,opt,px,py,visible);
      if(opt.sandBeach)BaySandArt.mapGround(ctx,px,py,s,opt.sandBeach,visible);
      if(opt.roadLights&&visible(px(149),py(243),95*s))BayCutArt.guideMap(ctx,px,py,s,opt.roadLights);
      const front=BayHouseLights.front,mark=opt.houseMark;
      if(visible(px(front.x),py(front.z),10.3*s+2))BayHouseLights.overhead(ctx,px,py,s,opt.weather,streetTime);
      if(mark&&visible(px(mark.x),py(mark.z),.5*s+2))BayHouseLights.cameraMark(ctx,px,py,s,mark);
      if(opt.recovery)BayRecoveryArt.groundMap(ctx,opt,px,py,s,visible);
      if(visible(px(BayTailgateArt.pad.x),py(BayTailgateArt.pad.z),11*s))
        BayTailgateArt.map(ctx,px,py,s,visible,opt.tailgateLevel,opt.tailgateBest);
      if(visible(px(-37.4),py(-132.2),13*s))BayMercadoArt.map(ctx,px,py,s,opt.weather,streetTime);
      const rear=BayMercadoArt.receiving;
      if(visible(px(rear.x-8),py(rear.z),18*s))BayMercadoArt.receivingMap(ctx,px,py,s,streetTime);
      const bay=BayMotelParking.bay;
      if(visible(px(bay.x),py(bay.z),6*s))BayMotelParking.map(ctx,px,py,s,opt.lowDetail);
      const crew=BayMotelParking.crewBay;
      if(visible(px(crew.x),py(crew.z),6*s))BayMotelParking.map(ctx,px,py,s,opt.lowDetail,true);
    }
    if(opt.neon&&visible(px(117),py(-36),54*s)){
      BayMarlinRoofArt.map(ctx,opt,px,py,s,visible);BayMarlinNeonArt.map(ctx,opt,px,py,s,visible);
    }
    if(opt.transit&&!opt.marina?.bayChart&&!opt.countyChart){
      if(atlas){
        ctx.save();ctx.strokeStyle="rgba(71,117,96,.76)";ctx.lineWidth=1.25*ui;ctx.setLineDash([3*ui,2.6*ui]);ctx.beginPath();
        BayTransit.track.marks.forEach((p,i)=>i?ctx.lineTo(px(p.x),py(p.z)):ctx.moveTo(px(p.x),py(p.z)));ctx.stroke();ctx.restore();
      }
      BayBusStopArt.map(ctx,opt,px,py,s,visible,BayTransit.stops,streetTime);
    }
    if(opt.skate&&!opt.marina?.bayChart&&!opt.countyChart)BaySkateSpots.map(ctx,opt,px,py,s,visible);
    if(opt.courts)BayCourtPlaces.map(ctx,opt,px,py,s,visible);
    if(atlas&&!opt.marina?.bayChart)BayStreetNames.atlas(ctx,px,py,s);
    if(atlas&&opt.countyChart){
      ctx.save();ctx.font="600 "+(7.6*ui)+"px system-ui";ctx.fillStyle="#ede6c5";ctx.strokeStyle="#435f55";ctx.lineWidth=2.7*ui;
      for(const [label,x,z] of [["SHELL LEVEE",94,277],["PELICAN CAUSEWAY",160,253],["FISH CAMP",172,342],["OYSTER KEY",99,365],["LANTERN KEY",154,414],["PELICAN SOUND",279,282]]){
        ctx.textAlign="center";ctx.strokeText(label,px(x),py(z));ctx.fillText(label,px(x),py(z));
      }
      for(const source of BayCutWildlife.sources){
        const x=px(source.site.x),y=py(source.site.z),r=3.25*ui;
        ctx.strokeStyle="#efe1ae";ctx.lineWidth=1.3*ui;disc(ctx,x,y,r,"#36564f");
        ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();
      }ctx.restore();
    }else if(atlas&&!opt.marina?.bayChart&&visible(px(144),py(170))){
      ctx.save();ctx.textAlign="right";ctx.fillStyle="#304e49";ctx.strokeStyle="#c5ceb1";ctx.lineWidth=2.3*ui;
      ctx.font="bold "+7.5*ui+"px system-ui";const label="↑ Pelican Cut",x=px(143),y=py(170);
      ctx.strokeText(label,x,y);ctx.fillText(label,x,y);ctx.restore();
    }
    if(radar&&player&&Number.isFinite(opt.cameraYaw)) cameraWedge(ctx,px(player.x),py(player.z),opt.cameraYaw,ui);
    const ferry=opt.ferry,ship=ferry?.ship;
    if(ship){
      if(opt.ferryActive&&(radar||atlas&&opt.marina?.bayChart)){
        ctx.save();ctx.beginPath();
        ship.chart.forEach((v,i)=>{if(i)ctx.lineTo(px(v.x),py(v.z));else ctx.moveTo(px(v.x),py(v.z));});
        ctx.setLineDash([3.5*ui,3.5*ui]);ctx.lineWidth=1.2*ui;ctx.strokeStyle="#edd0a2";ctx.stroke();ctx.restore();
      }
      if(visible(px(ship.x),py(ship.z),12*s)){
        if(street){
          for(const w of ship.wake){
            const age=streetTime-w.at,gap=1.7+age*1.65;
            for(const sign of [-1,1]){
              const x=w.x+sign*Math.cos(w.yaw)*gap,z=w.z-sign*Math.sin(w.yaw)*gap;
              line(ctx,px(x),py(z),px(x-.85*Math.sin(w.yaw-sign*.31)),py(z-.85*Math.cos(w.yaw-sign*.31)),"rgba(223,237,219,.65)",Math.max(.6,s*.13));
            }
          }
          BayFerryArt.drawMap(ctx,px(ship.x),py(ship.z),s,ship.yaw,streetTime);
          if(opt.ferryActive&&ferry.phase==="water"){
            ctx.save();ctx.translate(px(ship.gate.x),py(ship.gate.z));ctx.rotate(ship.yaw);ctx.scale(s,s);
            for(const side of [-1,1])for(const end of [-1,1]){
              line(ctx,side*1.3,end*3.1,side*.74,end*3.1,"#ffd184",.14);
              line(ctx,side*1.3,end*3.1,side*1.3,end*2.24,"#ffd184",.14);
            }ctx.restore();
          }
        }else{
          ctx.save();ctx.translate(px(ship.x),py(ship.z));ctx.rotate(ship.yaw);const k=Math.max(.58*ui,s);
          ctx.scale(k,k);path(ctx,[[-2.9,8.4],[2.9,8.4],[3,-4.6],[0,-9],[-3,-4.6]],"#f0deaf",ink,.8);
          rect(ctx,-1.7,-3.2,3.4,6,"#31736e");disc(ctx,-3,3,.95,"#ffbe65");ctx.restore();
        }
      }
    }
    if(opt.airwaves&&street)BayAirwavesBooth.map(ctx,px,py,s,visible,streetTime,opt.airwaves,opt);
    if(street&&opt.record?.trips){
      const d=BayRoomTone.deck,x=px(d.x),y=py(d.z);
      if(visible(x,y,s)){rect(ctx,x-.23*s,y-.32*s,.46*s,.64*s,"#a3ac97");
        for(const k of [-1,1])disc(ctx,x-.035*s,y+k*.17*s,.117*s,"#4d5350");}
    }
    if(opt.buttonwood){
      const work=opt.buttonwood;
      BayButtonwoodYard.map(ctx,px,py,s,visible,streetTime,work,opt);
      if(street){
        const t=work.trailer,b=work.skiff;
        if(visible(px(t.x),py(t.z),6*s))BayButtonwoodRig.mapTrailer(ctx,t,px(t.x),py(t.z),s,streetTime);
        if(visible(px(b.x),py(b.z),4*s))BayButtonwoodRig.mapHull(ctx,b,px(b.x),py(b.z),s,streetTime);
      }
    }
    BayMarinaView.map(ctx,opt,px,py,s,ui,visible);
    if(street&&opt.record){const p=BayLastTransfer.stand,x=px(p.x),y=py(p.z);
      if(visible(x,y,5)){disc(ctx,x,y,.36*s,"#556a60");rect(ctx,x-.29*s,y-.1*s,.58*s,.2*s,"#d9bc7b");}}
    if(street&&opt.record?.transfer){const p=BayLastTransfer.clip;if(visible(px(p.x),py(p.z),4))BayLastTransfer.mapClip(ctx,px(p.x),py(p.z),s);}
    if(opt.publicBoat)BayFirstCrossing.map(ctx,opt.publicBoat,px,py,s,visible,street);
    if(opt.aprons)BayApronGoal.map(ctx,opt.aprons,px,py,s,visible);
    if(opt.halfMoon)BayHalfMoon.chart(ctx,opt.halfMoon,px,py,s,visible,false);
    if(opt.publicBoat&&BayWakeClock.hasWinner())BayMinuteCard.map(ctx,opt.minuteRun,px,py,s,visible);
    if(opt.brisas)BayBrisas.map(ctx,opt,px,py,s,visible,streetTime);
    if(opt.palmHouse)BayPalmRoom.furniture(ctx,opt,px,py,s,visible,streetTime);
    if(opt.motorSales&&(!atlas||!opt.marina?.bayChart&&!opt.countyChart))BayGullMotors.map(ctx,opt,px,py,s,visible,streetTime);
    if(opt.motos&&(!atlas||!opt.marina?.bayChart&&!opt.countyChart))BayCoastCamera.map(ctx,opt,px,py,s,visible,streetTime);
    if(opt.engineCompany){
      const e=opt.engineCompany,house=BayEngineSeven.house;
      if(street&&visible(px(house.x),py(house.z),s*10))BayEngineHouseArt.overhead(ctx,px,py,s,house,streetTime,e.phase!=="standby",e.bayLamp,opt.lowDetail);
      if(atlas){disc(ctx,px(house.x),py(house.z),3.3*ui,"#aa4c3e");ctx.save();ctx.fillStyle="#633e32";ctx.font="bold "+Math.round(9*ui)+"px sans-serif";ctx.textAlign="center";ctx.fillText("STN 7",px(house.x),py(house.z)-5*ui);ctx.restore();}
      for(const place of BayEngineSeven.calls){
        const live=place===e.call&&e.burning;
        if(street&&visible(px(place.x),py(place.z),s*(live?21:5)))BayEngineSceneArt.overhead(ctx,px,py,s,place,live?e.levels:null,streetTime,opt.sevenScene(place));
        if(!street&&live&&visible(px(place.x),py(place.z),6))disc(ctx,px(place.x),py(place.z),2.8*ui,"#ee9a52");
      }
    }
    if(opt.rescue)BayPalmClinic.map(ctx,opt,px,py,s,visible,streetTime);
    if(opt.airLine)BayAirPost.mapPlaces(ctx,opt,px,py,s,visible,streetTime);
    if(opt.patrol){
      if(street){
        BaySurfArt.map(ctx,opt,px,py,s,visible);
        if(opt.patrol.call&&visible(px(opt.patrol.call.swimmer.x),py(opt.patrol.call.swimmer.z),5*s))BaySwimmerArt.mapLine(ctx,opt.patrol,opt.swim,streetTime,px,py,s);
        for(const person of opt.patrol.actors)if(!person.down&&visible(px(person.x),py(person.z),2*s)){
          if(person.wet)BaySwimmerArt.map(ctx,px(person.x),py(person.z),s,person,streetTime);
          else{
            const [skin,shirt]=BaySwimmerArt.colors[person.style];
            personSprite(ctx,{...person,skin,shirt},px(person.x),py(person.z),Math.max(2.3,s*1.42),false,rotation);
          }
        }
      }else{
        const caller=opt.patrol.call?.swimmer;
        if(caller&&visible(px(caller.x),py(caller.z))){disc(ctx,px(caller.x),py(caller.z),3.3*ui,"#713f33");disc(ctx,px(caller.x),py(caller.z),2.1*ui,"#ffb680");}
      }
    }
    const waypointInk=BayStreetNames.waypointInk;
    if(opt.route&&!street){
      const pts=opt.route.points;ctx.save();ctx.lineJoin="round";ctx.lineCap="round";
      ctx.beginPath();ctx.moveTo(px(pts[0].x),py(pts[0].z));
      for(let i=1;i<pts.length;i++)ctx.lineTo(px(pts[i].x),py(pts[i].z));
      ctx.strokeStyle=waypointInk.edge;ctx.lineWidth=6*ui;ctx.stroke();
      ctx.strokeStyle=waypointInk.line;ctx.lineWidth=3.6*ui;ctx.stroke();ctx.restore();
    }
    if(!street&&opt.searchPoint){
      const x=px(opt.searchPoint.x),y=py(opt.searchPoint.z),r=12*s;
      ctx.save();disc(ctx,x,y,r,"rgba(244,190,107,.16)");
      ctx.setLineDash([3*ui,2.5*ui]);ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);
      ctx.lineWidth=1.35*ui;ctx.strokeStyle="#ffcb85";ctx.stroke();ctx.restore();
    }
    if((street||radar)&&(opt.airUnits||opt.air))for(const a of opt.airUnits||[opt.air])airLight(ctx,a,px,py,s,street,ui);
    for(const b of opt.roadblocks||(opt.roadblock?[opt.roadblock]:empty)){
      const x=px(b.x),y=py(b.z);
      if(street&&visible(x,y,13*s))blockProps(ctx,b,px,py,s,streetTime);
      if(!street&&(radar||visible(x,y))){
        const marker=radar?edgePoint(x,y,w,h,true,9*ui):[x,y];roadblockMark(ctx,marker[0],marker[1],b.yaw,ui,!!b.strip);
      }
    }
    if(street)for(const site of BayPictureJumps.sites){
      if(visible(px(site.x),py(site.z),s*(site.max+7)))BayPictureJumpArt.overhead(ctx,px,py,s,site,opt.lowDetail);
    }
    if(street&&opt.gutters)BayGutterArt.overhead(ctx,px,py,s,opt.gutters,streetTime,visible);
    let focusedFilm=null;
    if(opt.starlite&&visible(px(opt.starlite.x),py(opt.starlite.z),s*16)){
      const site=opt.starlite;
      if(street){
        const focused=!!(opt.starliteVisit||opt.atProjector),height=focused?5.08:2.85;
        const screen=BayDriving.world(site,0,10.09-height/2);
        const turn=(site.yaw||0)-rotation,a=Math.abs(Math.cos(turn)),b=Math.abs(Math.sin(turn));
        const width=!focused&&(opt.onFoot||opt.lowDetail)?9.04*s:undefined;
        const film=visible(px(screen.x),py(screen.z),(4.52*a+height*.5*b)*s+1,(4.52*b+height*.5*a)*s+1)?
          opt.starliteFrame(width,true):null;
        if(focused)focusedFilm=film;
        BayStarliteArt.overhead(ctx,px,py,s,site,streetTime,opt.starliteLit,film,opt.starliteVisit,opt.atProjector,opt.lowDetail,!!focusedFilm);
      }
      else if(atlas){disc(ctx,px(site.x),py(site.z),3.1*ui,"#b56247");ctx.save();ctx.textAlign="center";ctx.fillStyle="#533b31";ctx.font="bold "+Math.round(9*ui)+"px sans-serif";ctx.fillText("STARLITE",px(site.x),py(site.z)-5*ui);ctx.restore();}
    }
    if(street&&opt.pavement)BayPavementArt.overhead(ctx,px,py,s,opt.pavement,streetTime,visible);
    if(street&&opt.pockets)BayPocketFinds.map(ctx,px,py,s,opt.pockets,visible);
    if(street&&opt.copies&&visible(px(BayCarbonCopies.pad.x),py(BayCarbonCopies.pad.z),s*9))BayCarbonCopies.map(ctx,px,py,s,opt.copies);
    if(street)for(const k of opt.skids||empty)if(t-k.time<20&&visible(px(k.x),py(k.z))){
      const dx=Math.sin(k.yaw)*(k.length*.5+.022),dz=Math.cos(k.yaw)*(k.length*.5+.022);
      line(ctx,px(k.x-dx),py(k.z-dz),px(k.x+dx),py(k.z+dz),"#4c4c4e",Math.max(.8,s*.15));
    }
    dashCourse(ctx,opt,px,py,s,street,ui,visible);
    if(atlas) {
      ctx.textAlign="center";ctx.textBaseline="middle";ctx.font="700 "+(9.7*ui)+"px system-ui, sans-serif";
      ctx.lineWidth=2.3*ui;ctx.strokeStyle="#a5b6a1";ctx.fillStyle="#344f4d";
      for(const [name,x,z] of districts) {
        const a=px(x),b=py(z);
        if(visible(a,b)){ctx.strokeText(name,a,b);ctx.fillText(name,a,b);}
      }
    }
    let garageBounds;
    for(const place of opt.places||empty) {
      if(place.kind==="pickup-court"||place.kind==="bus-stop"||place.kind==="skate-spot")continue;
      const x=px(place.x),y=py(place.z);
      if(place.kind==="garage"){
        const selected=opt.target?.kind==="garage";
        if(street){
          if(visible(x,y,18*s)){garageFloor(ctx,place,x,y,s);garageMark(ctx,x+9*s,y,ui*.84,"",false);}
        }else if(atlas)garageBounds=garageMark(ctx,x,y,ui,place.name,selected);
        else if(radar){
          const marker=edgePoint(x,y,w,h,true,10*ui);
          if(player?.flatSide||selected||Math.hypot(marker[0]-x,marker[1]-y)<1)
            garageMark(ctx,marker[0],marker[1],ui*.86,"",selected);
        }
      }else if(!street&&place.kind==="surf-tower"&&visible(x,y)){
        disc(ctx,x,y,5.8*ui,"#674b3a");disc(ctx,x,y,4.7*ui,"#e6af6a");
        line(ctx,x-2.5*ui,y,x+2.5*ui,y,"#f9eed3",1.5*ui);line(ctx,x,y-2.5*ui,x,y+2.5*ui,"#f9eed3",1.5*ui);
        if(atlas){
          ctx.save();ctx.textAlign="right";ctx.font="bold "+8*ui+"px system-ui";ctx.fillStyle="#f6eace";ctx.strokeStyle=ink;ctx.lineWidth=2.3*ui;
          ctx.strokeText("Beach patrol",x-8*ui,y-5*ui);ctx.fillText("Beach patrol",x-8*ui,y-5*ui);ctx.restore();
        }
      }else if(!street&&place.kind==="threads"&&visible(x,y)){
        ctx.save();ctx.translate(x,y);ctx.scale(ui,ui);disc(ctx,0,0,5.8,ink);disc(ctx,0,0,4.9,"#efb479");
        ctx.strokeStyle=ink;ctx.lineWidth=.95;ctx.beginPath();ctx.moveTo(-.8,-2.5);ctx.quadraticCurveTo(1,-4,1,-2);ctx.lineTo(0,-1);ctx.lineTo(3.3,1.6);ctx.lineTo(-3.3,1.6);ctx.lineTo(0,-1);ctx.stroke();ctx.restore();
      }else if(!street&&place.kind==="luggage"&&visible(x,y)){
        ctx.save();ctx.translate(x,y);ctx.scale(ui,ui);disc(ctx,0,0,5.8,ink);disc(ctx,0,0,4.9,"#9fb99f");
        rect(ctx,-3,-1.3,6,3.7,ink);ctx.strokeStyle=ink;ctx.lineWidth=.85;ctx.strokeRect(-1.25,-2.45,2.5,1.6);ctx.restore();
      }else if(!street&&(place.kind==="room"||place.kind==="counter")&&visible(x,y)){
        const k=ui*(radar?.84:1);ctx.save();ctx.translate(x,y);ctx.scale(k,k);
        disc(ctx,0,0,6.2,ink);disc(ctx,0,0,5.1,place.kind==="room"?"#abdbcd":opt.weather?.market==="open"?"#ffbc75":"#aeae9b");
        if(place.kind==="room"){
          disc(ctx,-1.55,-1.2,1.9,ink);disc(ctx,-1.55,-1.2,.77,"#abdbcd");
          line(ctx,-.1,-.1,2.5,2.4,ink,1.25);line(ctx,1.65,1.55,2.65,.65,ink,1.15);
        }else{
          rect(ctx,-2.9,.1,5.8,1,ink);path(ctx,[[-2.6,-.2],[-1.8,-1.9],[0,-2.5],[1.8,-1.9],[2.6,-.2]],ink);
          rect(ctx,-1.8,1.4,3.6,.58,ink);
        }
        ctx.restore();
      }else if(!["landing","recovery-desk","wheel-window","bike-rack","valet-stand","sound-shell","car-wash","clinic","camera-shop","motor-sales","palm-diner","las-brisas"].includes(place.kind)&&!street&&visible(x,y)){
        disc(ctx,x,y,(radar?2.0:2.55)*ui,ink);disc(ctx,x,y,(radar?1:1.38)*ui,"#e1d9b2");
      }
    }
    if(opt.homeSites)for(const home of opt.homeSites){
      const x=px(home.x),y=py(home.z);
      if(!opt.ownedHomes.includes(home.id)||!visible(x,y))continue;
      ctx.save();ctx.translate(x,y);ctx.rotate(rotation);ctx.scale(ui,ui);
      path(ctx,[[0,-5.5],[5.6,-.7],[4,-.7],[4,4.3],[.8,4.3],[.8,1],[-1,1],[-1,4.3],[-4,4.3],[-4,-.7],[-5.6,-.7]],"#b3d7ac",ink,1.2);
      ctx.restore();
    }
    for(const site of opt.jobPins||empty){
      const x=px(site.x),y=py(site.z);if(!visible(x,y))continue;
      const r=(radar?4.0:3.55)*ui;
      disc(ctx,x,y,r+.8*ui,ink);disc(ctx,x,y,r,site.away?"#a2a9ac":"#efbc6d");
      ctx.save();ctx.translate(x,y);ctx.rotate(rotation);
      if(site.away)rect(ctx,-.6*r,-.15*r,1.2*r,.3*r,ink);
      else{rect(ctx,-.18*r,-.68*r,.36*r,.83*r,ink);disc(ctx,0,.49*r,.19*r,ink);}
      ctx.restore();
    }
    if(!street&&opt.personal&&!opt.marina?.bayChart){
      const x=px(opt.personal.x),y=py(opt.personal.z);
      if(radar||visible(x,y)){
        const [a,b]=radar?edgePoint(x,y,w,h,true,9*ui):[x,y],k=ui*(radar?.83:1.02);
        ctx.save();ctx.translate(a,b);ctx.scale(k,k);disc(ctx,0,0,6.2,ink);disc(ctx,0,0,5.2,"#8cddc8");
        path(ctx,[[-3.4,1.6],[-3.4,-.60],[-2.35,-.95],[-1.4,-2.15],[1.25,-2.15],[2.45,-.85],[3.3,-.45],[3.3,1.6]],ink);
        disc(ctx,-2,1.7,.78,ink);disc(ctx,2,1.7,.78,ink);ctx.restore();
      }
    }
    for(const tape of opt.tapes||empty) {
      if(street&&tape.name==="Saltwater sessions"&&opt.band)continue;
      const x=px(tape.x),y=py(tape.z);
      if(visible(x,y)) cassette(ctx,x,y,(street?4.6:radar?3.7:4.75)*ui);
    }
    if(street&&opt.rainWalk)for(const r of BayRainWalk.racks)if(visible(px(r.x),py(r.z),2*s))BayRainCanopies.mapRack(ctx,px,py,s,r,opt.rainWalk.book.borrowed===r.id);
    if(opt.campana){
      const truck=opt.campana,v=truck.vehicle,x=px(v.x),y=py(v.z);
      if(!street&&truck.book.met&&visible(x,y)){
        ctx.save();ctx.translate(x,y);disc(ctx,0,0,5.6*ui,ink);disc(ctx,0,0,4.6*ui,"#df8267");
        rect(ctx,-1.65*ui,-2.45*ui,3.3*ui,3.2*ui,"#fff2c9");rect(ctx,-.45*ui,.65*ui,.90*ui,1.7*ui,"#f6cc80");ctx.restore();
      }
      if(street)for(const [i,p] of BayCampana.stops.entries())if(visible(px(p.x),py(p.z)))BayCampanaArt.curbMap(ctx,px,py,s,p,truck.manual&&truck.phase==="drive"&&i===truck.next);
      if(street)for(const person of truck.people)if(visible(px(person.x),py(person.z))){
        personSprite(ctx,{...person,shirt:["#d1906c","#358b87","#e6b26f","#858bb6","#bb7976","#81a190"][person.style],skin:"#a77b64"},px(person.x),py(person.z),Math.max(2.3,s*1.42),false,rotation);
        if(person.treat&&truck.exchange?.p!==person)BayCampanaArt.treatMap(ctx,px,py,s,person,person.treat,streetTime);
      }
    }
    const passedPop=street&&opt.campana?.passing();if(passedPop)BayCampanaArt.treatMap(ctx,px,py,s,passedPop,passedPop.flavor,streetTime,true);
    if(street&&opt.pierRadio&&visible(px(opt.pierRadio.x),py(opt.pierRadio.z))){
      ctx.save();ctx.translate(px(opt.pierRadio.x),py(opt.pierRadio.z));ctx.rotate(opt.pierRadio.yaw);ctx.scale(s,s);
      rect(ctx,-.44,-.21,.88,.42,"#967959");rect(ctx,-.34,-.15,.68,.26,"#39464a");
      rect(ctx,-.075,.018,.15,.059,"#dbbd7e");ctx.restore();
    }
    if(street&&opt.coffee&&visible(px(BayPalmCoffee.site.x),py(BayPalmCoffee.site.z),3*s))BayPalmCoffeeArt.map(ctx,px,py,s,BayPalmCoffee.site,opt.coffee.lifts);
    if(street&&opt.threads&&visible(px(opt.threads.site.x),py(opt.threads.site.z),4*s))BayThreadsStall.map(ctx,px,py,s,opt.threads.site,streetTime,opt.threads.strip,opt.lowDetail);
    if(street&&opt.luggage){
      const site=BayLeftLuggage.site;
      if(visible(px(site.x),py(site.z),3*s))BayLeftLuggageArt.map(ctx,px,py,s,site,opt.luggage.rack);
      for(const t of BayLeftLuggage.tags)if(visible(px(t.x),py(t.z),3*s)){
        BayLeftLuggageArt.receiverMap(ctx,px,py,s,BayLeftLuggage.placard(t),t.id);
      }
    }
    if(street&&opt.curbWire&&visible(px(BayCurbWire.desk.x),py(BayCurbWire.desk.z),4*s)){
      BayCurbDeskArt.map(ctx,px,py,s,BayCurbWire.desk,streetTime);
      if(opt.wireTV)BayCurbDeskArt.mapScreen(ctx,px,py,s,BayCurbWire.desk,opt.wireTV);
    }
    if(street&&visible(px(BayNeedle.site.x),py(BayNeedle.site.z),15*s))BayNeedleArt.map(ctx,px,py,s,opt.arcadeSong);
    if(street&&opt.inkPosted){
      const desk=BayTwoInks.press;
      if(visible(px(desk.x),py(desk.z),3*s))BayTwoInks.map(ctx,px(desk.x),py(desk.z),s,true,false);
      for(const wall of Object.values(BayTwoInks.walls))if(visible(px(wall.x),py(wall.z),3*s))
        BayTwoInks.map(ctx,px(wall.x),py(wall.z),s,false,opt.inkPosted[wall.inkId]);
    }
    if(street&&opt.bottleSlip){
      const p=BayBlueBottles.shelf;
      if(visible(px(p.x),py(p.z),2*s))BayBlueBottles.map(ctx,px(p.x),py(p.z),s,opt.bottleSlip.last,p.yaw);
    }
    if(street&&opt.outsideCopies)for(const site of BayOutsideCopy.sites){
      const x=px(site.x),y=py(site.z);
      if(visible(x,y,3*s))BayOutsideCopy.map(ctx,x,y,s,site,opt.outsideCopies[site.route]);
    }
    if(street&&opt.slideProjection)for(const v of BayPavementShow.venues){
      if(visible(px(v.x),py(v.z),7*s))BayPavementShow.map(ctx,px(v.x),py(v.z),s,v,opt.slideProjection(v));
    }
    if(street&&opt.houseCopies)BayHouseCopies.map(ctx,opt.houseCopies,opt.flyingCopy,px,py,s,visible,personSprite,rotation,opt.copyReaction,streetTime);
    if(street&&opt.streetAction)BayStreetAction.map(ctx,opt.streetAction,px,py,s);
    if(street) for(const person of opt.peds||empty) {
      const x=px(person.x),y=py(person.z);
      if(visible(x,y)){
        personSprite(ctx,person,x,y,Math.max(2.3,s*1.42),false,rotation,false,opt.lowDetail);
        if(person.neighborPose&&!person.startle&&!person.sprayPose)BayNeighborGestures.map(ctx,x,y,Math.max(2.3,s*1.42),person,person.neighborPose);
        if(person.curbAim&&!person.startle)BayCurbDeskArt.mapPhone(ctx,px,py,s,person,person.curbAim.lift);
        if(person.canopy>.01&&!person.startle)BayRainCanopies.map(ctx,px,py,s,person,person.canopy,person.canopyStyle,streetTime);
        if(person.iceBox){
          ctx.save();ctx.translate(x,y);ctx.rotate(person.yaw);ctx.fillStyle="#5d8781";
          ctx.fillRect(.25*s,-.26*s,.47*s,.33*s);ctx.fillStyle="#e5d5ab";ctx.fillRect(.25*s,-.28*s,.47*s,.11*s);ctx.restore();
        }
        if(person.id==="marsh-line")BayCutWildlife.mapKit(ctx,x,y,s,streetTime);
      }
    }
    if(street)for(const prop of BayExposure.props){
      if(visible(px(prop.x),py(prop.z),6*s)){
        const posted=prop.kind==="notice"&&opt.story?.phase!=="port"&&opt.record&&BayLandingOrder.charter(opt.record);
        BayExposureArt.drawMap(ctx,posted?"order":prop.kind,px(prop.x),py(prop.z),s,prop.yaw);
      }
    }
    if(street&&opt.story?.field&&opt.story.phase==="port"){
      const p=BayLotNegative.mark,x=px(p.x),y=py(p.z);
      ctx.fillStyle="#ede4c7";ctx.fillRect(x-.19*s,y-.02*s,.38*s,.04*s);ctx.fillRect(x-.19*s,y,.04*s,.25*s);
    }
    const partner=opt.story?.mara||opt.mara;
    if(street&&partner&&!opt.maraDown&&!partner.down&&!(opt.story?.progress>=.65)&&visible(px(partner.x),py(partner.z))){
      personSprite(ctx,{...partner,shirt:BayExposureArt.palette[1],skin:BayExposureArt.palette[0]},px(partner.x),py(partner.z),Math.max(2.3,s*1.42),false,rotation);
      BayExposureArt.drawMap(ctx,"mara",px(partner.x),py(partner.z),s,partner.yaw??-1.9);
    }
    if(street)BayTurnstileFloor.exteriorMap(ctx,px,py,s,visible,BayCivicLife.sites[0]);
    if(street) for(const actor of opt.streetActors||empty) {
      const x=px(actor.x),y=py(actor.z);
      if(visible(x,y,9*s)) streetActor(ctx,actor,x,y,s,streetTime);
    }
    if(street&&visible(px(BayHotHeels.door.x),py(BayHotHeels.door.z),3*s))BayHotHeels.streetDoorMap(ctx,px,py,s);
    if(street&&opt.barber){
      const chair=BaySolsChair.chair;if(visible(px(chair.x),py(chair.z),9))BaySolsChair.mapChair(ctx,px(chair.x),py(chair.z),s);
    }
    if(street)for(const p of BayPalmaPaddock.people){
      if(!p.down&&visible(px(p.x),py(p.z)))personSprite(ctx,p,px(p.x),py(p.z),Math.max(2.3,s*1.42),false,rotation);
    }
    if(street&&player?.inCabin&&!opt.airLine?.aboard)personSprite(ctx,player,px(player.x),py(player.z),Math.max(3,s*1.8),true,rotation);
    if(street&&opt.cabService)for(const p of opt.cabService.people){
      if(p.down||p.phase==="booth"||p.seat>.55||!visible(px(p.x),py(p.z)))continue;
      const [skin,shirt]=BayCabArt.colors[p.id];personSprite(ctx,{...p,skin,shirt},px(p.x),py(p.z),Math.max(2.3,s*1.42),false,rotation);
    }
    let playerCar;
    if(street&&opt.curbStock)opt.curbStock.map(ctx,px,py,s,visible);
    if(street&&opt.green)for(const site of opt.green.sites){
      const p=site.route.post;if(visible(px(p.x),py(p.z),12*s))BayOnGreenArt.finishMap(ctx,px,py,s,p,site.route.id,Math.min(1,site.flash),site.clock,opt.palmCarbon);
    }
    if(street&&opt.linenParcel&&visible(px(opt.linenParcel.x),py(opt.linenParcel.z),2*s))BayClinicLaundry.map(ctx,opt.linenParcel,px,py,s);
    if(street&&opt.keyPrints)BayKeyPrint.map(ctx,px,py,s,opt.keyPrints.prints);
    if(opt.valet)BayValetPlaces.map(ctx,opt,px,py,s,visible);
    if(opt.band)BaySoundShell.map(ctx,opt,px,py,s,visible);
    if(opt.wash)BayPalmaWash.map(ctx,opt,px,py,s,visible);
    for(const car of cars) {
      if(street&&opt.motorSales&&BayGullMotors.occludesCar(car,player))continue;
      const x=px(car.x),y=py(car.z);
      const unit=car.footUnit;
      if(unit&&unit.seat<.61&&!unit.actor.down){
        const a=unit.actor,ax=px(a.x),ay=py(a.z);
        if(visible(ax,ay,12)){
          if(street){
            if(!small||!smallFigure(ctx,a,ax,ay,s,streetTime,BayOceanBeatArt.mapPerson))
              BayOceanBeatArt.mapPerson(ctx,a,px,py,s,streetTime);
          }
          else{disc(ctx,ax,ay,3.3*ui,ink);disc(ctx,ax,ay,2.1*ui,car.sees?"#ff9287":"#a4eaff");}
        }
      }
      if(!visible(x,y,4*s+10)) continue;
      if(player && player.driving && Math.hypot(car.x-player.x,car.z-player.z)<.55) playerCar=car;
      if(car.wrecked){
        if(street){drawWreck(ctx,car,x,y,s);rearCabinMap(ctx,car,x,y,s,opt);}
        else if(radar&&!car.wrecked.flooded)disc(ctx,x,y,1.18*ui,"#888d84");
        continue;
      }
      if(street){
        if(car.countyArmor)BayPursuit.armorMap(ctx,car,x,y,s);
        else{BayMapTraffic.draw(ctx,car,x,y,s,streetTime,opt.lowDetail);windshieldMap(ctx,car,x,y,s,opt);}
        BayCanalTraffic.mapCargo(ctx,car,x,y,s);
        if(car.cupNumber||car.palmaNumber)BayCoastCupArt.mapCar(ctx,car,x,y,s,car.palmaNumber||car.cupNumber);
        if(car.palmaNumber)palmaMark(car,x,y);
        if(car.beatCar)BayOceanBeatArt.carMap(ctx,car,x,y,s,streetTime,car.beatLights);
        if(car.greenId)BayOnGreenArt.carMap(ctx,px,py,s,car,car.greenGesture||0);
        if(car.rolling)BayRollingMeet.map(ctx,car,x,y,s);
        if(car===opt.luggage?.lid)BayLuggageBootArt.map(ctx,px,py,s,car,opt.luggage.amount,opt.luggage.items);
        if(car.soil)BayRoadGlass.map(ctx,car,x,y,s,streetTime,opt.lowDetail);
        if(car===opt.campana?.vehicle)BayCampanaArt.overhead(ctx,px,py,s,car,opt.campana.open,opt.campana.bell,streetTime);
        if(car.kind!=="caleta"&&opt.crew?.afternoon?.seated&&opt.crew.afternoon.vehicle===car){
          const seat=bayCarLayout(car.kind),p=BayDriving.world(car,seat.seatX,seat.seatZ+.28);
          disc(ctx,px(p.x),py(p.z),Math.max(.85,s*.16),opt.crew.lead==="guest"?"#534339":"#604a38");
        }
        if(car.kind!=="caleta"&&opt.crew?.ride===car){
          const layout=bayCarLayout(car.kind);
          for(const side of [-1,1]){
            if(side===1&&!(opt.crew.outing?.seat>.72))continue;
            const head=BayDriving.world(car,side*layout.seatX,layout.seatZ+.38);
            disc(ctx,px(head.x),py(head.z),Math.max(.65,s*.13),(opt.crew.lead==="guest")===(side===-1)?"#71523f":"#564a43");
          }
        }
        if(car.roadside&&!car.onLift&&streetTime%1.05<.49){
          const shape=bayCarLayout(car.kind);ctx.save();ctx.translate(x,y);ctx.rotate(car.yaw);
          for(const side of [-1,1])for(const end of [-1,1])disc(ctx,side*(shape.track-.12)*s,end*(shape.halfLength-.12)*s,.12*s,"#ffbd53");
          ctx.restore();
        }
      }
      else if(car.role==="roadblock")continue;
      else if(car.kind==="cruiser"&&(!car.beatCar||car.beatLights)) {
        ctx.save();ctx.translate(x,y);ctx.rotate(car.yaw);
        ctx.fillStyle=car.sees?"rgba(246,113,108,.26)":"rgba(100,187,229,.24)";
        if(!unit){ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,14*s,-2.29,-.85);ctx.closePath();ctx.fill();}
        ctx.restore();
        disc(ctx,x,y,3.4*ui,ink);disc(ctx,x,y,2.35*ui,t%1<.5?"#ff8c87":"#a4eaff");
      } else if(radar) {
        disc(ctx,x,y,1.18*ui,"#b7bda3");
      }
    }
    if(street)BayPayroll.mapCounters(ctx,px,py,s,visible);
    if(street&&opt.oceanBeat&&opt.oceanBeat.seat<.55&&opt.oceanBeat.phase!=="relief"&&!opt.oceanBeat.actor.down){
      const a=opt.oceanBeat.actor;
      if(visible(px(a.x),py(a.z),12)&&(!small||opt.oceanBeat.seat>0||!smallFigure(ctx,a,px(a.x),py(a.z),s,streetTime,BayOceanBeatArt.mapPerson)))
        BayOceanBeatArt.mapPerson(ctx,a,px,py,s,streetTime);
    }
    if(opt.coastCup)BayCoastCupArt.map(ctx,opt,px,py,s,visible);
    if(opt.redCork)BayRedCorkArt.map(ctx,opt,px,py,s,visible);
    if(opt.portSpur)BayPortSpurArt.map(ctx,opt,px,py,s,visible);
    if(opt.summerCaps)BaySummerCapsArt.map(ctx,opt,px,py,s,visible);
    if(opt.recovery&&!street)BayRecoveryArt.map(ctx,opt,px,py,s,visible);
    if(street&&opt.courts){
      BayCourtBench.map(ctx,opt,px,py,s,visible);
      for(const g of opt.courts){
        if(!visible(px(g.site.x),py(g.site.z),16*s))continue;
        for(const a of g.human?[...g.locals,g.human]:g.locals){
          if(a.down)continue;
          const at=BayCourtPlaces.mapPoint({x:a.x,y:a.y+a.lift,z:a.z},g.site);
          const x=px(at.x),y=py(at.z);
          if(visible(x,y,3*s+1))BayCourtPlayers.mapActor(ctx,a,x,y,s,streetTime);
        }
        BayCourtPlayers.mapBall(ctx,g.ball,g.site,px,py,s,streetTime);
      }
    }
    if(opt.wheel)BayCoastWheelArt.map(ctx,opt,px,py,s,visible);
    if(opt.boardwalk)BayBoardwalkArt.map(ctx,opt,px,py,s,visible);
    if(opt.cycles)for(const b of [...opt.cycles.bikes,opt.cycles.javi]){
      const x=px(b.x),y=py(b.z);if(!visible(x,y,2*s+5*ui)||belowWardDeck?.(b))continue;
      if(street){
        if(!small||b.rider||b.speed||b.air||b.down||b.steer||!smallFigure(ctx,b,x,y,s,null,BayPedalArt.mapBike))
          BayPedalArt.mapBike(ctx,b,x,y,s,streetTime);
        continue;
      }
      if(opt.marina?.bayChart||b.rider)continue;
      ctx.save();ctx.translate(x,y);ctx.rotate(rotation);ctx.scale(ui,ui);
      ctx.fillStyle="#345452";ctx.fillRect(-5.5,-3.7,11,7.4);ctx.lineWidth=.9;ctx.strokeStyle="#f4d69f";
      for(const k of [-2.65,2.65]){ctx.beginPath();ctx.arc(k,.9,1.6,0,Math.PI*2);ctx.stroke();}
      ctx.beginPath();ctx.moveTo(-2.65,.9);ctx.lineTo(-.85,-1.2);ctx.lineTo(.4,.9);ctx.lineTo(2,-1.65);ctx.lineTo(2.65,.9);ctx.stroke();ctx.restore();
    }
    if(opt.cabService){
      BayCabArt.map(ctx,opt,px,py,s,visible);
      if(street){
        const cab=opt.cabService.vehicle,seat=bayCarLayout(cab.kind);
        if(visible(px(cab.x),py(cab.z))){
          if(!cab.streetClaim&&!cab.downSeats?.[-1]?.down){const mina=BayDriving.world(cab,-seat.seatX,.36);disc(ctx,px(mina.x),py(mina.z),Math.max(1,s*.14),BayCabArt.colors.mina[0]);}
          if(opt.cabService.booking?.seat>.55){
            const rider=BayDriving.world(cab,seat.seatX,.36);disc(ctx,px(rider.x),py(rider.z),Math.max(1,s*.14),"#af7353");
          }
        }
      }
    }
    if(street&&opt.meet)BayMeetArt.drawMap(ctx,opt,px,py,s,ui,visible);
    if(opt.transit&&!opt.marina?.bayChart&&!opt.countyChart){
      const line=opt.transit,b=line.bus,inside=line.aboard&&line.inside;
      if(visible(px(b.x),py(b.z),6*s))BayCityBusArt.map(ctx,px,py,s,b,{mode:opt.mode,inside,night:opt.dusk>.35},streetTime);
      if(street)for(const p of [line.driver,...line.people,...(line.player?[line.player]:[])]){
        if(p.down?.seatedIn===b&&street&&inside){
          disc(ctx,px(p.x),py(p.z),Math.max(1.2,.24*s),p.shirt);disc(ctx,px(p.x),py(p.z),Math.max(1,.12*s),p.skin);
        }
        if(p.down)continue;
        if(!visible(px(p.x),py(p.z),2*s))continue;
        if((p.stage==="ride"||p.stage==="sitting")&&!inside)continue;
        const seated=p.sit>.44,skin=p.skin||"#af7353",shirt=p.shirt||"#30a292";
        if(seated){disc(ctx,px(p.x),py(p.z),Math.max(1.2,.245*s),shirt);disc(ctx,px(p.x),py(p.z),Math.max(1,.148*s),skin);}
        else personSprite(ctx,{...p,shirt,skin},px(p.x),py(p.z),Math.max(2.3,s*1.5),false,rotation);
        if(p!==line.player)BayBusRidersArt.map(ctx,opt,px,py,s,p,b,streetTime);
      }
    }
    if(street&&opt.tireCloud)BayContactPatchArt.smokeOverlay(ctx,opt.tireCloud,(x,y,z)=>({x:px(x),y:py(z)-y*s*.18,scale:s}),t,opt.weather?.wet);
    if(street&&opt.skate){
      for(const c of opt.skate.crew){
        if(c.site.loan&&opt.skate.saved.deck!==c.site.id&&visible(px(c.site.loan.x),py(c.site.loan.z),s))BaySkateArt.map(ctx,opt,px,py,s,c.site.loan,streetTime);
        const r=c.r,f=c.filmer,passer=small&&!opt.skate.rider&&!opt.skate.run;
        if(!r.down&&visible(px(r.x),py(r.z),2*s)&&(!passer||r.air||!smallFigure(ctx,r,px(r.x),py(r.z),s,streetTime,skateFigure,opt)))
          BaySkateArt.map(ctx,opt,px,py,s,r,streetTime);
        if(!f.down&&visible(px(f.x),py(f.z),2*s)&&(!passer||!smallFigure(ctx,f,px(f.x),py(f.z),s,streetTime,skateCamera,opt)))
          BaySkateArt.filmerMap(ctx,opt,px,py,s,f,streetTime,f.weight);
      }
      if(opt.deckSeat&&opt.transit?.inside)BaySkateArt.map(ctx,opt,px,py,s,opt.deckSeat,streetTime);
    }
    if(street&&opt.meet?.phase==="idle")BayTakeArt.inviteMap(ctx,opt.meet.rival,px,py,s,visible);
    if(opt.take)BayTakeArt.map(ctx,opt,px,py,s,ui,visible,carSprite);
    if(street){
      BayTakePoster.map(ctx,opt,px,py,s,ui,visible);
      if(opt.lastDancePoster)BayLastDanceCast.mapPoster(ctx,opt.lastDancePoster,px,py,s,visible);
      const p=opt.nessa;
      if(p&&p.seated<.75&&visible(px(p.x),py(p.z),2*s))personSprite(ctx,{...p,skin:"#87583f",shirt:"#e3bd64",pants:"#3b5c67"},px(p.x),py(p.z),Math.max(2.3,s*1.42),false,rotation);
    }
    if(street&&opt.inez){
      const r=opt.inez,x=px(r.x),y=py(r.z),colors=BayFerryPassengerArt.palette,lift=ferry?.motion.lift||0;
      if(visible(x,y)){
        if(ferry?.phase==="drive"||ferry?.phase==="water"||ferry?.phase==="missed"){
          disc(ctx,x,y,s*.21,colors[1]);disc(ctx,x,y,s*.14,"#344944");
        }else{
          personSprite(ctx,{...r,shirt:colors[1],skin:colors[0],startle:{lift}},x,y,Math.max(2.3,s*1.42),false,rotation);
          const tin=BayDriving.world(r,.34,.02);disc(ctx,px(tin.x),py(tin.z)-lift*s*.65,s*.12,"#ae4d3c");
        }
      }
    }
    if(street) for(const sig of opt.signals||empty) {
      const x=px(sig.x),y=py(sig.z);
      if(visible(x,y,12*s)){
        intersectionLights(ctx,x,y,s,BayCrosswalk.lamps(sig,streetTime));
        BayCrosswalkArt.map(ctx,px,py,s,sig,BayCrosswalk.phase(sig,streetTime),streetTime);
      }
    }
    if(radar&&Number.isFinite(opt.route?.maneuver?.exit)){
      const turn=opt.route.maneuver,x=px(turn.point.x),y=py(turn.point.z);
      if(visible(x,y)){
        ctx.save();ctx.translate(x,y);ctx.rotate(turn.exit);ctx.scale(ui,ui);
        disc(ctx,0,0,5.5,waypointInk.edge);disc(ctx,0,0,4.5,waypointInk.line);
        path(ctx,[[0,-3.5],[3,1.1],[.9,.4],[.9,2.8],[-.9,2.8],[-.9,.4],[-3,1.1]],"#20473e");ctx.restore();
      }
    }
    if(opt.target&&(street||opt.target.kind!=="garage")&&!(street&&opt.target.kind==="engine-bay"&&opt.engineCompany?.bayLamp)&&!(street&&opt.target.kind==="ferry-gate"&&visible(px(opt.target.x),py(opt.target.z),-12))&&!(street&&opt.dashIndex!=null&&visible(px(opt.target.x),py(opt.target.z),-12))) {
      const x=px(opt.target.x),y=py(opt.target.z);
      const pt=edgePoint(screenX(x,y),screenY(x,y),w,h,radar,(radar?11:15)*ui);
      ctx.save();ctx.setTransform(1,0,0,1,0,0);
      targetIcon(ctx,pt[0],pt[1],(street?6.2:radar?6.5:7.15)*ui,t,street,opt.target.away||opt.target.kind==="handoff-away"?"#a2a9ac":opt.route?waypointInk.line:undefined);
      ctx.restore();
    }
    if(street&&opt.crew){
      const q=opt.crew,a=q.other;
      if(visible(px(q.desk.x),py(q.desk.z),4*s))BayScoutArt.mapDesk(ctx,px,py,s,q.desk,streetTime,q.print);
      for(const site of BayOffClock.sites)if(visible(px(site.x),py(site.z),4*s))BayFotoBoothArt.map(ctx,site,px,py,s,q.afternoon?.photo?.site===site,q.afternoon?.photo?.flash||0);
      if((!q.afternoon?.photo||q.afternoon.photo.solo)&&!q.afternoon?.seated&&(!q.ride||q.afternoon?.phase==="out")&&visible(px(a.x),py(a.z),3*s)){
        if(BayLowTide.custom(q.otherLook))BayThreadsArt.map(ctx,px(a.x),py(a.z),Math.max(3,s*1.8),{...a,haircut:a.haircut,lead:q.lead==="guest"?"frankie":"guest"},q.otherLook,rotation);
        else if(q.lead==="guest")BayScoutArt.mapPerson(ctx,px,py,s,a,streetTime,a.raised||0);
        else personSprite(ctx,a,px(a.x),py(a.z),Math.max(3,s*1.8),true,rotation);
      }
    }
    const pace=opt.green?.trade?.ghost;
    if(street&&pace&&visible(px(pace.x),py(pace.z),5*s)){
      ctx.save();ctx.globalAlpha=.46;
      carSprite(ctx,{kind:pace.kind,color:"#98dfcc",yaw:pace.yaw},px(pace.x),py(pace.z),s,streetTime);
      ctx.restore();
    }
    if(opt.ghost){
      const g=opt.ghost,x=px(g.x),y=py(g.z);
      if(visible(x,y)&&(!player||Math.hypot(player.x-g.x,player.z-g.z)>.75)){
        if(street)personSprite(ctx,g,x,y,Math.max(3,s*1.8),true,rotation,true);
        else{disc(ctx,x,y,3.1*ui,"#296d6c");disc(ctx,x,y,1.9*ui,"#a5ffec");}
      }
    }
    if(opt.sandBeach){
      BaySandArt.map(ctx,px,py,s,opt.sandBeach,player,visible);
      const p=opt.sandBeach.ro;
      if(!p.down&&(opt.sandBeach.phase==="stand"||opt.sandBeach.unload>.5)&&visible(px(p.x),py(p.z),3*s))
        personSprite(ctx,{...p,shirt:"#ba7250",skin:"#ac7254"},px(p.x),py(p.z),Math.max(2.3,s*1.42),false,rotation);
    }
    if(opt.record){const p=BayPublicRecord.spots.gate;
      if(visible(px(p.x),py(p.z),3*s)){
        ctx.fillStyle="#575d50";ctx.fillRect(px(p.x)-.13*s,py(p.z)-.92*s,.26*s,1.84*s);
        ctx.fillStyle=opt.record.stage==="filed"?"#86ada0":"#d9c69a";ctx.fillRect(px(p.x),py(p.z)-.79*s,.22*s,1.58*s);
        if(opt.record.gateNote){ctx.fillStyle="#eed9a9";ctx.fillRect(px(p.x)+.15*s,py(p.z+.73),.17*s,.34*s);}
      }
    }
    if(player) {
      const rider=opt.boardwalk?.player;
      const projected=street&&rider?BayCoastWheelArt.mapPoint(rider):player,x=px(projected.x),y=py(projected.z);
      if(street) {
        if(player.driving&&!playerCar){
          const v=opt.streetCar||player,flight=v.jumpFlight,deck=BayPictureJumps.deck(v.x,v.z);
          const lift=flight?Math.max(0,flight.height-flight.site.base):deck?BayPictureJumps.elevation(deck,v.x,v.z):0;
          ctx.save();
          if(lift>.02){
            ctx.save();ctx.translate(x+.32*lift*s,y+.19*lift*s);ctx.rotate(v.yaw);
            ctx.fillStyle="rgba(38,42,48,.32)";ctx.beginPath();ctx.ellipse(0,0,s,s*2.05,0,0,Math.PI*2);ctx.fill();ctx.restore();
            ctx.translate(x,y);ctx.scale(1+lift*.048,1+lift*.048);ctx.translate(-x,-y-lift*s*.47);
          }
          if(v.countyArmor)BayPursuit.armorMap(ctx,v,x,y,s);
          else{carSprite(ctx,v,x,y,s,streetTime);windshieldMap(ctx,v,x,y,s,opt);}
          BayCanalTraffic.mapCargo(ctx,opt.streetCar||v,x,y,s);
          if(v.palmaNumber||v.cupNumber)BayCoastCupArt.mapCar(ctx,v,x,y,s,v.palmaNumber||v.cupNumber);
          if(v.palmaNumber)palmaMark(v,x,y);
          if(opt.streetCar){BayStreetCars.map(ctx,v,x,y,s,streetTime,v.mainBeam);BayRoadGlass.map(ctx,v,x,y,s,streetTime,opt.lowDetail);if(v===opt.campana?.vehicle)BayCampanaArt.overhead(ctx,px,py,s,v,opt.campana.open,opt.campana.bell,streetTime);}
          ctx.restore();
        }
        if(player.driving&&opt.streetCar&&player.neighborPose)BayNeighborGestures.mapDriver(ctx,px,py,s,opt.streetCar,player.neighborPose,player.skin,player.shirt);
        for(const a of opt.motorists||empty)if(!a.down&&visible(px(a.x),py(a.z),4*s)){
          if(a.patrolDriver){
            if(!small||a.motion?.ride||!smallFigure(ctx,a,px(a.x),py(a.z),s,streetTime,BayOceanBeatArt.mapPerson))
              BayOceanBeatArt.mapPerson(ctx,a,px,py,s,streetTime);
          }
          else if(!small||a.motion?.ride||a===opt.valet?.staff||!smallFigure(ctx,a,px(a.x),py(a.z),s,streetTime,BayMotorists.mapActor))
            BayMotorists.mapActor(ctx,a,px(a.x),py(a.z),s,streetTime,a===opt.valet?.staff?opt.valet.staffJob:null);
        }
        if(opt.band)for(const p of opt.band.performers)if(!p.down&&!(p===opt.band.june&&opt.band.local?.down)&&visible(px(p.x),py(p.z),3*s)){
          if(!small||p.motion?.ride||opt.band.take||!smallFigure(ctx,p,px(p.x),py(p.z),s,streetTime,BayBandPlayers.mapActor,opt.band))
            BayBandPlayers.mapActor(ctx,p,px(p.x),py(p.z),s,streetTime,opt.band);
        }
        if(opt.cabService)for(const p of opt.cabService.people){
          if(!p.ride||p.seat<=.55||!visible(px(p.x),py(p.z)))continue;
          const rider=BayDriving.world(p.ride,bayCarLayout(p.ride.kind).seatX,.36);
          disc(ctx,px(rider.x),py(rider.z),Math.max(1,s*.14),BayCabArt.colors[p.id][0]);
        }
        if(opt.skate?.rider)BaySkateArt.map(ctx,opt,px,py,s,opt.skate.rider,streetTime);
        else if(opt.swim)BaySwimmerArt.map(ctx,x,y,s,opt.swim,streetTime);
        else if(!opt.story?.field&&!opt.crew?.finder&&!opt.crew?.afternoon?.photo&&!opt.palmHouse?.playerSeat&&!opt.dealerCrew?.exchange?.ready&&!opt.motos?.player&&!opt.rescue?.holding&&!opt.pickup&&!player.driving&&!player.inCabin&&!opt.aboard&&(!opt.cycles?.riding||opt.cycles.transfer?.approach)){
          if(player.down)personSprite(ctx,player,x,y,Math.max(3,s*1.8),true,rotation);
          else if(opt.triageSeat)BayRescueCrew.personMap(ctx,opt,px,py,s,
            {...player,seatHeight:opt.triageSeat.y-player.y,palette:[player.skin,player.shirt,"#3d4a55"]},streetTime,"player","sit");
          else if(opt.roofs?.action)BayTraversalPose.map(ctx,px,py,s,player,opt.roofs.action,streetTime);
          else if(opt.band?.player){const p=opt.band.player;p.kit=player.kit;BayBandPlayers.mapActor(ctx,p,x,y,s,streetTime,opt.band);}
          else if(opt.keyMapActor)BayMotorists.mapActor(ctx,opt.keyMapActor,x,y,s,streetTime,opt.valet.focus);
          else if(opt.airwaves?.mixing)BayAirwavesBooth.mapOperator(ctx,px,py,s,player,streetTime,opt.airwaves);
          else if(BayLowTide.custom(player.kit))BayThreadsArt.map(ctx,x,y,Math.max(3,s*1.8),player,player.kit,rotation);
          else if(opt.crew?.lead==="frankie")BayScoutArt.mapPerson(ctx,px,py,s,player,streetTime);
          else personSprite(ctx,player,x,y,Math.max(3,s*1.8),true,rotation);
          if(opt.fruitBag)BayCartFruit.carryMap(ctx,x,y,s,player.yaw);
          if(opt.masterInHand){
            ctx.save();ctx.translate(x,y);ctx.rotate(player.yaw);ctx.scale(s,s);
            rect(ctx,.25,-.16,.14,.09,"#cfab69");rect(ctx,.27,-.15,.10,.045,"#f5e5be");ctx.restore();
          }
          if(opt.streetAction?.slot&&player.motion.handTarget?.streetGun){
            ctx.save();ctx.translate(x,y);ctx.rotate(player.yaw);const long=opt.streetAction.slot===2;
            line(ctx,.22*s,-.44*s,.22*s,-(long?1:.77)*s,"#25313a",.13*s);
            if(opt.streetAction.flash)disc(ctx,.22*s,-(long?1:.78)*s,.13*s,"#ffcc6a");
            ctx.strokeStyle="#fff4da";ctx.lineWidth=Math.max(1,.065*s);ctx.beginPath();ctx.arc(0,-6*s,.19*s,0,Math.PI*2);ctx.stroke();ctx.restore();
          }
          if(player.neighborPose)BayNeighborGestures.map(ctx,x,y,Math.max(3,s*1.8),player,player.neighborPose);
          if(opt.rainWalk?.amount>.01){
            ctx.save();if(opt.rainWalk.trip)ctx.globalAlpha*=.65;
            BayRainCanopies.map(ctx,px,py,s,player,opt.rainWalk.amount,opt.rainWalk.book.style,streetTime);ctx.restore();
          }
          if(opt.paletaHeld)BayCampanaArt.treatMap(ctx,px,py,s,player,opt.paletaHeld,streetTime);
          if(opt.luggage?.hand)BayLeftLuggageArt.carryMap(ctx,px,py,s,player,opt.luggage.hand);
          if(opt.airCarried)BayAirmailArt.carryMap(ctx,opt,px,py,s,opt.airCarried,streetTime,BayAirPost.tagFor(opt.airLine.saved.bag));
          if(opt.deckHand)BaySkateArt.carryMap(ctx,opt,px,py,s,opt.deckHand,streetTime,opt.skate.saved.deck);
          if(opt.bottleHand){const p=BayDriving.world(player,0,.36);BayBlueBottles.map(ctx,px(p.x),py(p.z),s,opt.bottleHand.bottles,player.yaw);}
          if(opt.ridgeBox){
            const p=BayDriving.world(player,0,.35);
            ctx.save();ctx.translate(px(p.x),py(p.z));ctx.rotate(player.yaw);ctx.scale(s,s);
            rect(ctx,-.38,-.24,.76,.48,"#b68754");
            for(let i=0;i<8;i++)disc(ctx,(i%4-1.5)*.17,i<4?-.105:.105,.08,i%3?"#e98d39":"#d9a347");
            ctx.restore();
          }
          if(opt.boardwalk?.run?.phase==="deliver"){const hand=BayDriving.world(player,.28,.08);rect(ctx,px(hand.x)-.12*s,py(hand.z)-.08*s,.24*s,.16*s,"#bd5347");}
          if(opt.field?.phase==="listen")BayCutWildlife.mapMic(ctx,x,y,s,opt.field.yaw,streetTime,!!opt.field.slice);
        }
        if(opt.luggage?.pass)BayLeftLuggageArt.caseMap(ctx,px,py,s,opt.luggage.pass.id,opt.luggage.pass.at);
        if(opt.luggage)for(const t of BayLeftLuggage.tags)if(opt.luggage.book.bags[t.id].at==="done"&&visible(px(t.x),py(t.z)))BayLeftLuggageArt.carryMap(ctx,px,py,s,t,t.id);
        if(opt.plate&&!opt.swim&&!player.driving&&!player.inCabin&&!opt.aboard){
          const bag=BayDriving.world(player,.41,.08);rect(ctx,px(bag.x)-s*.14,py(bag.z)-s*.13,s*.28,s*.26,"#c6955e");
        }
        if(opt.aboard&&opt.marina.player.kind!=="manta"){const v=opt.marina.player,helm=v.kind==="pip"?BayDriving.world(v,-.37,-.47):BayDriving.world(v,-.38,-.35);
          if(opt.airLine?.saved.bag){const q=BayDriving.world(v,.48,-.94);BayAirmailArt.bagMap(ctx,opt,px,py,s,q,v.yaw+.28,BayAirPost.tagFor(opt.airLine.saved.bag));}
          disc(ctx,px(helm.x),py(helm.z),s*.17,"#805741");}
        if(opt.wash)BayPalmaWash.mapActivity(ctx,opt,px,py,s,visible);
        if(!opt.triageSeat&&!opt.directed&&opt.payroll?.stage!=="receipt"&&!opt.crew?.finder&&!opt.rainWalk?.trip&&!opt.airwaves?.mixing&&!opt.airLine?.aboard&&!opt.photograph&&!opt.keyMapActor&&!opt.band?.take&&!opt.skate?.rider){
          const r=Math.max(player.driving?2.7*s:opt.pickup ? .52*s : 1.1*s,5.2*ui);
          ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.lineWidth=1.5*ui;ctx.strokeStyle=mint;ctx.stroke();
          const vx=Math.sin(player.yaw||0),vy=-Math.cos(player.yaw||0);
          line(ctx,x+vx*r,y+vy*r,x+vx*(r+3.2*ui),y+vy*(r+3.2*ui),"#f7ffec",2.3*ui);
        }
      } else playerIcon(ctx,x,y,(radar?7.15:6.6)*ui,player.yaw);
    }
    if(street&&opt.clinicExam)BayPalmClinic.copyMap(ctx,opt,px,py,s);
    if(street&&opt.courier&&!player?.driving){
      const rider=opt.courier;ctx.save();ctx.translate(px(rider.x),py(rider.z));ctx.rotate(rider.yaw||0);
      ctx.fillStyle="#6a523e";ctx.fillRect(.25*s,-.21*s,.26*s,.48*s);ctx.fillStyle="#4a8275";ctx.fillRect(.27*s,-.17*s,.19*s,.39*s);
      ctx.fillStyle="#e7d4a9";ctx.fillRect(.29*s,-.15*s,.04*s,.27*s);ctx.restore();
    }
    if(opt.countyCrew)BayLastCone.map(ctx,opt.countyCrew,player,street,px,py,s,visible,personSprite,rotation);
    if(street&&opt.romyHome)BayPayroll.map(ctx,opt.romyHome,px,py,s,visible,personSprite,opt.companionDown);
    if(street&&opt.payroll)BayPayroll.map(ctx,opt.payroll,px,py,s,visible,personSprite,opt.companionDown);
    if(street)BayMeterRunning.map(ctx,px,py,s,visible,opt.meterFare,opt.fareLedger);
    if(opt.recovery&&street)BayRecoveryArt.map(ctx,opt,px,py,s,visible);
    if(street&&opt.lastDiner&&t<opt.lastDiner.until){
      const bag=BayDriving.world(opt.lastDiner.customer,.40,.12);
      if(visible(px(bag.x),py(bag.z)))rect(ctx,px(bag.x)-s*.14,py(bag.z)-s*.13,s*.28,s*.26,"#c6955e");
    }
    if(street&&opt.pressVan&&visible(px(opt.pressVan.x),py(opt.pressVan.z),s*3))
      BayExposureArt.drawPress(ctx,opt.pressVan,opt.story,px,py,s);
    if(street&&opt.story?.progress>=.65){
      const v=opt.story.ride,seat=BayDriving.world(v,bayCarLayout(v.kind).seatX,v.kind==="van"?1.24:.84);
      if(visible(px(seat.x),py(seat.z))){
        disc(ctx,px(seat.x),py(seat.z),s*.126,"#ad8366");
        const lift=opt.story.motion?.ride?.windowLift||0;
        const arm=opt.story.motion?.ride?.coverArm;
        if(s>3&&opt.story.pointTime>0&&arm?.weight>.02&&!opt.story.passAge){
          const end=BayDriving.world({...seat,yaw:v.yaw},arm.x*arm.weight,arm.z*arm.weight);
          line(ctx,px(seat.x),py(seat.z),px(end.x),py(end.z),"#ad8366",Math.max(1,s*.10));
        }
        if(lift>.025&&s>3){
          ctx.save();ctx.translate(px(seat.x),py(seat.z));ctx.rotate(v.yaw);ctx.scale(s,s);
          ctx.translate(.25*lift,-.05);ctx.rotate((opt.story.motion.ride.windowPan||0)*lift);
          rect(ctx,.015,-.115,.159,.19,"#333d42");rect(ctx,.167,-.055,.066,.075,"#aeb7a8");
          disc(ctx,.05,.103,.057,"#ad8366");ctx.restore();
        }
      }
    }
    if(opt.buttonwood)BayButtonwoodPots.map(ctx,px,py,s,visible,streetTime,opt.buttonwood,opt);
    if(street&&opt.brisas)BayBrisas.mapActors(ctx,opt,px,py,s,visible,streetTime);
    if(street&&opt.palmHouse)BayPalmRoom.map(ctx,opt,px,py,s,visible,streetTime);
    if(opt.dealerCrew&&(!atlas||!opt.marina?.bayChart))BayGullSales.mapPeople(ctx,opt,px,py,s,visible,streetTime);
    if(opt.motos&&(!atlas||!opt.marina?.bayChart&&!opt.countyChart))opt.motos.drawMap(ctx,opt,px,py,s,visible,streetTime,belowWardDeck);
    if(!atlas||!opt.marina?.bayChart&&!opt.countyChart)BayLastDanceStreet.streetMap(ctx,opt,px,py,s,visible,streetTime);
    if(street&&opt.engineCompany){
      const e=opt.engineCompany,hand=e.holding?e.hand:e.phase==="working"?{...BayDriving.world(e.mate,.15,.38),y:1.12}:null;
      if(hand&&visible(px(hand.x),py(hand.z),s*24))BayEngineSceneArt.hoseMap(ctx,px,py,s,e.socket,hand,streetTime);
      if(e.water)BayEngineSceneArt.waterMap(ctx,px,py,s,e.water.from,e.water.to,streetTime);
    }
    if(opt.rescue)opt.rescue.map(ctx,opt,px,py,s,visible,streetTime);
    if(opt.airLine){
      for(const l of opt.airFleet||[opt.airLine]){
        const p=l.plane,radius=street?(12+.70*Math.min(48,Math.max(0,p.y||0)))*s:7*Math.max(1.54,s);
        if(!visible(px(p.x),py(p.z),radius))continue;
        if(p.wheels||p.crashed)BayMarlinField.planeMap(ctx,px(p.x),py(p.z),s,p,l===opt.airLine,street);
        else BayFloatplaneArt.map(ctx,opt,px,py,s,p,streetTime,BayAirPost.flags(l,false,l===opt.airLine));
      }
    }
    for(const a of opt.airUnits||(opt.air?[opt.air]:[])){
      const x=px(a.x),y=py(a.z);
      if(radar||visible(x,y,7*s)){
        const marker=radar?edgePoint(x,y,w,h,true,8*ui):[x,y];airSprite(ctx,a,marker[0],marker[1],s,street,ui);
      }
    }
    // From a clipped-in speaker the raised screen is in front of the next lot's canopy.
    if(street&&opt.parachuting&&player){
      const x=px(player.x),y=py(player.z);ctx.save();ctx.translate(x,y);ctx.rotate(player.yaw);
      const above=s*(3.8*opt.parachuting);
      line(ctx,-.3*s,0,-2.5*s,-above,"#d0bd9b",.12*s);line(ctx,.3*s,0,2.5*s,-above,"#d0bd9b",.12*s);
      ctx.fillStyle="#e19a5e";ctx.beginPath();ctx.ellipse(0,-above,2.85*s,1.02*s,0,0,Math.PI*2);ctx.fill();ctx.restore();
    }
    if(street&&opt.barber&&!opt.barber.down&&visible(px(opt.barber.x),py(opt.barber.z),9)){
      const a=opt.barber,visit=BaySolsChair.service.current;
      personSprite(ctx,a,px(a.x),py(a.z),Math.max(2.3,s*1.42),false,rotation,false,opt.lowDetail);
      if(visit&&visit.age>.65&&visit.age<2.8){
        const p=BayDriving.world(a,.11+.04*Math.sin(visit.age*22),.54);
        line(ctx,px(a.x+.12),py(a.z+.12),px(p.x),py(p.z),a.shirt,s*.14);
        disc(ctx,px(p.x),py(p.z),s*.067,"#b6c8c6");
      }
    }
    if(street&&opt.civicCast)for(const a of opt.civicCast){
      if(a.down||!visible(px(a.x),py(a.z),9))continue;
      const leona=a.id==="pelican-tenant";
      personSprite(ctx,{...a,skin:leona?"#a57b62":"#a27558",shirt:leona?"#af7763":"#5c979b"},px(a.x),py(a.z),Math.max(2.3,s*1.42),false,rotation,false,opt.lowDetail);
    }
    if(street&&opt.floodRiders)for(const [i,p] of opt.floodRiders.entries()){
      const x=px(p.x),y=py(p.z);if(!visible(x,y,9))continue;
      if(!p.down)personSprite(ctx,p,x,y,Math.max(2.3,s*1.42),false,rotation,false,opt.lowDetail);
      ctx.fillStyle=i?"#c29464":"#477f96";ctx.fillRect(px(p.x+.30)-s*.2,py(p.z+.32)-s*.12,s*.4,s*.24);
    }
    if(street&&BayPelicanLanding.existing(opt.pelicanLanding)&&
      Math.abs(opt.cx-BayPelicanLanding.site.x)<38&&Math.abs(opt.cz-BayPelicanLanding.site.z)<38){
      const art=BayPelicanLanding,p=art.neighbor;
      art.map(ctx,px,py,s,visible,opt.pelicanLanding,opt.porchVisit,opt.weather?.night,player);
      if(!p.down&&visible(px(p.x),py(p.z),9)){
        personSprite(ctx,p,px(p.x),py(p.z),Math.max(2.3,s*1.42),false,rotation,false,opt.lowDetail);
      }
    }
    for(const p of opt.friends||(opt.friend?[opt.friend]:[])){
      const x=px(p.x),y=py(p.z);
      if(radar||visible(x,y,14)){
        const at=radar?edgePoint(x,y,w,h,true,7*ui):[x,y];
        if(street&&!p.sharedCar&&p.countyArmor)BayPursuit.armorMap(ctx,p,x,y,s);
        else if(street&&!p.sharedCar&&BayFriendDrive.cars.includes(p.kind)){
          carSprite(ctx,p,x,y,s,streetTime);BayStreetCars.map(ctx,p,x,y,s,streetTime);
          if(p.palmaNumber)BayCoastCupArt.mapCar(ctx,p,x,y,s,p.palmaNumber);
          if(p.palmaNumber)palmaMark(p,x,y);
        }
        else if(street&&BayMarlinField.remoteGate(p))BayMarlinField.planeMap(ctx,x,y,s,{...BayMarlinField.remoteGate(p),...p,prop:streetTime*40},false,true);
        else if(street&&p.kind==="chute"){
          ctx.save();ctx.translate(x,y);ctx.rotate(p.yaw);ctx.scale(s,s);ctx.fillStyle="#e0985c";ctx.beginPath();ctx.ellipse(0,0,2.7,1.06,0,0,Math.PI*2);ctx.fill();ctx.restore();
        }
        else if(street&&p.kind==="foot")personSprite(ctx,{yaw:p.yaw,shirt:p.shirt||BayFriendDrive.paints[p.paint],skin:p.skin||"#ac795e",haircut:p.haircut,
          down:p.tumble?{age:3,duration:3+p.tumble.remaining,fall:p.tumble}:null},x,y,Math.max(2.3,s*1.42),false,rotation,false,opt.lowDetail);
        if(street&&p.vehicleId){
          const mark=palmaMarks?.get(p.vehicleId);
          if(mark){mark.friend=true;continue;}
          if(friendCars?.has(p.vehicleId))continue;
          (friendCars??=new Set()).add(p.vehicleId);
        }
        ctx.beginPath();ctx.arc(at[0],at[1]-(street?7:0),street?3:4*ui,0,Math.PI*2);
        ctx.fillStyle="#63c4ff";ctx.fill();ctx.lineWidth=1.5;ctx.strokeStyle="#163847";ctx.stroke();
      }
    }
    if(palmaMarks)drawPalmaNumbers(ctx,palmaMarks,w,h);
    if(focusedFilm)BayStarliteArt.focusedScreen(ctx,px,py,s,opt.starlite,focusedFilm);
    ctx.restore();return garageBounds;
  };
})();
