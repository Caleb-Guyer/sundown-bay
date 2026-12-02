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
