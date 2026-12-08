const assert=require("node:assert/strict");
const path=require("node:path");
const source=process.env.SUNDOWN_QA_DIST||path.resolve(__dirname,"../..");
global.window=global;global.innerWidth=640;global.innerHeight=320;
require(path.join(source,"street-raster.js"));
const ctx={createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(image){this.frame=image;}};
const surface={getContext:()=>ctx},renderer=new BayStreetRaster(surface);
const eye={x:0,y:0,z:0,yaw:0,pitch:0},view={scale:1,models:new Map(),cpu:new Map(),inFrame:()=>true,
  basis:{sn:0,cs:1,sp:0,cp:1,f:1.5,horizontal:4/3,vertical:2/3,xMargin:5/3,yMargin:1.21,camera:eye}};
const triangle=(name,coords,paint)=>{
  const data=Float32Array.from(coords.flatMap(p=>[...p,...paint]));
  view.models.set(name,{count:3});view.cpu.set(name,data);
};
triangle("far",[[-2,-2,5],[2,-2,5],[0,2,5]],[0,0,1]);
triangle("near",[[-1,-1,2],[1,-1,2],[0,1,2]],[1,0,0]);
triangle("behind",[[-2,-2,-5],[2,-2,-5],[0,2,-5]],[0,1,0]);
triangle("crossing",[[-.7,-1,-1],[1,-1,2],[0,1,2]],[0,1,0]);
const begin=()=>renderer.begin(view,eye,0,null);
const middle=()=>renderer.pixels[((renderer.height>>1)*renderer.width)+(renderer.width>>1)];
begin();const sky=middle();renderer.draw("behind");assert.equal(middle(),sky);
renderer.draw("far");assert.equal(middle()>>>16&255,250);renderer.draw("near");assert.equal(middle()&255,255);
renderer.draw("far");assert.equal(middle()&255,255,"near surfaces occlude later distant ones");
begin();renderer.draw("crossing");assert.equal(middle()>>>8&255,253,"road triangles crossing the camera plane are clipped");
begin();renderer.draw("near",4,0,0);assert.equal(middle(),sky);
eye.x=4;begin();renderer.draw("near",4,0,0);assert.equal(middle()&255,255);renderer.present();assert.equal(ctx.frame,renderer.image);
const pixels=renderer.pixels;begin();assert.equal(renderer.pixels,pixels,"frame and depth storage are reused");
// Present the same unindexed street prop from every detail distance. The legacy
// path reconstructs its bounds; the regular path reuses its registered bounds.
const hull=[];
for(const half of [.045,.14,.33,.84,1.64,2.87])for(const [x,y] of [[-half,-half],[half,-half],[0,half]])hull.push(x,y,0,half/3,.6,.1);
// A long narrow trim strip qualifies by its span even at a small surface area.
hull.push(-4,.05,0,.3,.5,1,4,.05,0,.3,.5,1,0,.0501,0,.3,.5,1);
const radius=Math.hypot(4,2.87),bounds={x:0,y:0,z:0,hw:4.035,hh:2.905,hd:.035,r:radius+.035};
for(const id of ["bounded","raw"]){view.cpu.set(id,Float32Array.from(hull));view.models.set(id,{count:hull.length/6,bounds:id==="bounded"?bounds:null});}
eye.x=0;
for(const [index,gap] of [4,12,25,45,85,145].entries()){
  begin();renderer.draw("raw",0,0,gap+radius);const expected=renderer.pixels.slice();
  begin();renderer.draw("bounded",0,0,gap+radius);assert.deepEqual(renderer.pixels,expected);
  const prepared=renderer.geometry.get(view.cpu.get("bounded"))[0].lods;
  assert.deepEqual(prepared[index],renderer.geometry.get(view.cpu.get("raw"))[0].lods[index],"identical ordered triangles at level "+index);
  assert.equal(prepared.filter(Boolean).length,index+1,"only encountered detail levels are prepared");
}
eye.x=0;begin();renderer.draw("near");const front=middle();
const mirror=new BayStreetRaster({getContext:()=>ctx});mirror.geometry=renderer.geometry;
mirror.begin(view,eye,0,null,{w:112,h:66});mirror.draw("far");mirror.present();
assert.equal(mirror.width,112);assert.equal(mirror.height,66);assert.equal(middle(),front);
const dye=0xff167cd9,texture={w:1,h:1,colors:Uint32Array.of(dye)};
begin();renderer.texture=texture;renderer.draw("crossing");renderer.texture=null;
assert.equal(middle(),dye,"a printed surface uses perspective sampling through the near clip");
// The drive-in plays behind Sol's solid rear wall. A new film frame becomes
// drawable through an opening without a readback while it is fully hidden.
const film={width:1,height:1},backingColor=new Uint32Array([dye]);let reads=0;
renderer.printCanvas={getContext:()=>({drawImage(){},getImageData(){reads++;return {data:backingColor};}})};
const projectFilm=revision=>renderer.print("far",film,revision,0,0,0,0,0);
begin();renderer.draw("near");projectFilm(1);projectFilm(2);
assert.equal(reads,0);assert.equal(middle(),front);
const wallPixels=renderer.pixels.slice(),wallDepth=renderer.depth.slice();
assert.equal(renderer.printVisible("far",0,0,0,0),false);
assert.deepEqual(renderer.pixels,wallPixels);assert.deepEqual(renderer.depth,wallDepth);
renderer.depth[(renderer.height>>1)*renderer.width+(renderer.width>>1)]=0;
assert(renderer.printVisible("far",0,0,0,0));assert.equal(middle(),front);
projectFilm(2);assert.equal(reads,1);assert.equal(middle(),dye);
begin();projectFilm(2);assert.equal(reads,1);assert.equal(middle(),dye);
begin();renderer.draw("near");backingColor[0]=0xff568a14;projectFilm(3);
assert.equal(reads,1);begin();projectFilm(3);assert.equal(reads,2);assert.equal(middle(),backingColor[0]);
// A face card has its original pixel data and follows the head's full rotation.
const portrait={width:8,height:8,pixels:new Uint8Array(8*8*4)};
for(let i=0;i<64;i++)portrait.pixels.set(i%8<4?[246,101,23,255]:[43,71,198,255],4*i);
view.cpu.set("cheek",Float32Array.of(-.25,-.10,0,0,1,0,.26,-.10,0,1,1,0,0,.18,0,.5,0,0));
view.models.set("cheek",{count:3,bounds:{x:0,y:.04,z:0,r:.34}});
begin();renderer.print("cheek",portrait,0,0,0,1.3,0,.08,0);
const upright=renderer.pixels.slice(),slot=renderer.prints.get(portrait);
assert(upright.some(v=>v===0xff1765f6)&&upright.some(v=>v===0xffc6472b));
begin();renderer.print("cheek",portrait,0,0,0,1.3,0,.08,.72);
assert.notDeepEqual(renderer.pixels,upright,"rolling the head also rolls its face");
assert.equal(renderer.prints.get(portrait),slot);assert.equal(slot.levels.at(-1).w,1);
assert.equal(reads,2,"static RGBA art never reads canvas pixels");
require(path.join(source,"coast-art.js"));
begin();renderer.draw("near");const dry=renderer.pixels.slice(),depth=renderer.depth.slice();
BayCoastArt.streetRain(renderer,{rain:0},1,0);assert.deepEqual(renderer.pixels,dry);
BayCoastArt.streetRain(renderer,{rain:1},1,0);const wet=renderer.pixels.slice();
const painted=wet.reduce((n,ink,i)=>n+(ink!==dry[i]),0);
assert(painted>40&&painted<wet.length*.08,"the shower paints individual visible streaks into the 3D frame");
const strokes=[];let origin;
const ink={clearRect(){},beginPath(){},stroke(){},moveTo(x,y){origin=[x,y];},lineTo(x,y){strokes.push([...origin,x,y]);}};
const rainLayer={hidden:true,getContext:()=>ink};
global.innerWidth=renderer.width/.68;global.innerHeight=renderer.height/.68;
BayCoastArt.rain(rainLayer,{rain:1},1,false,0);
const expected=new Set();
for(const [x,y,endX,endY] of strokes){
  for(let row=Math.max(0,Math.ceil(y-.5));row<Math.min(renderer.height,Math.ceil(endY-.5));row++){
    const col=Math.floor(x+(row+.5-y)*(endX-x)/(endY-y));
    if(col>=0&&col<renderer.width)expected.add(row*renderer.width+col);
  }
}
assert.equal(expected.size,painted,"the reduced-detail renderer preserves the authored rain positions");
for(const pixel of expected)assert.notEqual(wet[pixel],dry[pixel]);
BayCoastArt.rain(rainLayer,null,1.01);assert(rainLayer.hidden,"the original overlay withdraws on switching");
renderer.pixels.set(dry);BayCoastArt.streetRain(renderer,{rain:1},1.1,.2);assert.notDeepEqual(renderer.pixels,wet);
assert.deepEqual(renderer.depth,depth,"rain leaves scene depth intact");
console.log("PASS Street perspective, clipping, depth, prints, mirrors, camera motion, stable frame storage and exact moving shower positions.");

// Drive past the actual Coast Wheel station at several ranges. An identity
// index makes the reference use the existing eager path for indexed geometry.
for(const file of ["render.js","coast-wheel-art.js","wrecker-art.js","ambulance-art.js","models.js"])require(path.join(source,file));
const station=new BayMesh();
BayCoastWheelArt.install((id,build)=>{if(id==="coastwheel-station")build(station);});
const stationData=Float32Array.from(station.vertices),count=stationData.length/6;
assert(count>6000);
const stationBounds={x:0,y:2,z:0,hw:24,hh:8,hd:16,r:30};
view.poseIndices=new Map([["indexed-station",Uint32Array.from({length:count},(_,i)=>i)]]);
for(const key of ["station","indexed-station"]){
  view.models.set(key,{count,bounds:stationBounds});view.cpu.set(key,stationData.slice());
}
let sawStation=false;
for(const distance of [120,61,26,11,3,40,90]){
  begin();renderer.draw("indexed-station",0,0,distance);const ink=renderer.pixels.slice(),depth=renderer.depth.slice();
  begin();renderer.draw("station",0,0,distance);assert.deepEqual(renderer.pixels,ink);assert.deepEqual(renderer.depth,depth);
  sawStation||=depth.some(z=>z>0);
  const groups=renderer.geometry.get(view.cpu.get("station")),reference=renderer.geometry.get(view.cpu.get("indexed-station"));
  assert(groups.length>1);assert.equal(groups.length,reference.length);
  for(const [i,g] of groups.entries())g.lods.forEach((starts,lod)=>{
    const corners=reference[i].lods[lod];assert.equal(starts.length*3,corners.length);
    for(const [n,start] of starts.entries()){
      assert.equal(start,corners[n*3]);assert.equal(start+6,corners[n*3+1]);assert.equal(start+12,corners[n*3+2]);
    }
    if(lod===0)assert.equal(starts,g.offsets,"near tiles reuse their original triangle offsets");
  });
  if(distance===120)assert(groups.every(g=>g.lods.filter(Boolean).length<=1),"no unused station detail prepared on first sight");
}
assert(sawStation);
const outfits=[["#ad7458","#3d8791","#384758"],["#bc855f","#b6523f","#546275"]];
for(const role of ["local","courier","runner"])for(const distant of [false,true]){
  const [first,second]=outfits.map(colors=>new BayWalkCycle(colors,role,0,distant));
  assert.equal(second.frames,first.frames);assert.notEqual(second.rest,first.rest);
  function outfit(phase,moving){
    const mesh=new BayMesh();buildBayPerson(mesh,...outfits[1],phase,role,0,null,{moving,distant});
    return Float32Array.from(mesh.vertices);
  }
  const rest=outfit(0,false),start=outfit(Math.PI/4,true),stop=outfit(Math.PI/2,true),posed=second.rest.slice();
  for(const weight of [0,.65,1]){
    second.pose(posed,3*Math.PI/8,weight);
    for(let i=0;i<second.indices.length;i++)for(let k=0;k<6;k++){
      const at=i*6+k,a=Math.fround(start[at]-rest[at]),b=Math.fround(stop[at]-rest[at]);
      const expected=k<3?Math.fround(rest[at]+weight*(a+(b-a)*.5)):rest[at];
      assert.equal(posed[second.indices[i]*6+k],expected);
    }
  }
}
// Look back at a walking courier after their pose has changed. Each distance
// must use the exact ordered triangles selected on first sight.
const walker=new BayWalkCycle(outfits[0],"courier",0,false),walking=walker.rest.slice(),expanded=walking.slice();
walker.pose(walking,.67,.8);
const firstPose=walking.slice(),order=walker.indices,thresholds=[0,.025,.13,.56,2.4,8];
view.cpu.set("walking",walking);view.poseIndices.set("walking",order);
view.models.set("walking",{count:order.length,dynamic:true,packedPose:true});
view.cpu.set("walker-reference",expanded);view.models.set("walker-reference",{count:order.length,dynamic:true});
const oldLods=thresholds.map(()=>[]);
for(let i=0;i<order.length;i+=3){
  const a=order[i]*6,b=order[i+1]*6,c=order[i+2]*6;
  const ux=firstPose[b]-firstPose[a],uy=firstPose[b+1]-firstPose[a+1],uz=firstPose[b+2]-firstPose[a+2];
  const vx=firstPose[c]-firstPose[a],vy=firstPose[c+1]-firstPose[a+1],vz=firstPose[c+2]-firstPose[a+2];
  const area=Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx);
  const span=Math.max(Math.abs(ux),Math.abs(vx),Math.abs(ux-vx),Math.abs(uz),Math.abs(vz),Math.abs(uz-vz),Math.abs(uy),Math.abs(vy));
  for(let j=0;j<thresholds.length&&Math.max(area,span*span*.012)>=thresholds[j];j++)oldLods[j].push(a,b,c);
}
for(const [frame,lod] of [1,0,2,3,4,5,0].entries()){
  if(frame)walker.pose(walking,frame*.92,.85);expanded.set(walking);
  const range=[4,15,26,45,95,140][lod];
  begin();renderer.draw("walking",0,0,range);const picture=renderer.pixels.slice(),depth=renderer.depth.slice();
  const g=renderer.geometry.get(walking)[0];
  assert.deepEqual(Array.from(g.lods[lod]),oldLods[lod],"walking mesh retains original triangles at detail "+lod);
  if(!frame)assert.equal(g.lods.filter(Boolean).length,1,"first pedestrian sight builds a single requested detail");
  renderer.geometry.set(expanded,[{...g,lods:[oldLods[lod]]}]);
  begin();renderer.draw("walker-reference",0,0,range);
  assert.deepEqual(renderer.pixels,picture);assert.deepEqual(renderer.depth,depth);
  if(lod===0)assert(depth.some(z=>z>0),"nearby walking body reaches real pixels");
}
// A garment with different geometry needs its own independently built movement.
const originalPerson=global.buildBayPerson;
let garmentBuilds=0;
try{
  global.buildBayPerson=(mesh,skin,shirt,...args)=>{
    garmentBuilds++;originalPerson(mesh,skin,shirt,...args);
    mesh.tri([0,1,0],[.1,1.1,0],[.2,1.1,.2],shirt);
  };
  const garment=new BayWalkCycle(outfits[1],"courier",0,false);
  assert.equal(garmentBuilds,9);
  const sourceMesh=new BayMesh();global.buildBayPerson(sourceMesh,...outfits[1],0,"courier",0,null,{moving:false,distant:false});
  const authored=Float32Array.from(sourceMesh.vertices);
  assert.equal(garment.indices.length,authored.length/6);
  for(let i=authored.length-18;i<authored.length;i++)assert.equal(garment.rest[garment.indices[Math.floor(i/6)]*6+i%6],authored[i]);
}finally{global.buildBayPerson=originalPerson;}
console.log("PASS Coast Wheel station geometry and scenery pixels at seven distances, colored pedestrian poses and changed-garment fallback.");
