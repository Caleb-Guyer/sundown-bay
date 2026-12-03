const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {execFileSync} = require("node:child_process");
const vm = require("node:vm");

const root = path.resolve(__dirname, "../..");
global.window = global; global.innerWidth = 1366; global.innerHeight = 681;
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const modules = JSON.parse(html.match(/<script type="application\/json" id="game-sources">(.*?)<\/script>/s)[1]);
for (const m of modules) if (m !== "game.js") require(path.join(root, m));
const earlier = path.join(root, "baseline-release", "street-raster.js");
const published = fs.existsSync(earlier) ? fs.readFileSync(earlier,"utf8") :
  execFileSync("git", ["show", "a7a141b:street-raster.js"], {cwd: root, encoding: "utf8"});
vm.runInThisContext(published);
const reference = BayStreetRaster;
vm.runInThisContext(process.argv.includes("--control") ? published : fs.readFileSync(path.join(root,"street-raster.js"),"utf8"));
const candidate = BayStreetRaster;
const scene = Object.assign(Object.create(BayView.prototype), {
  cpu: new Map(), models: new Map(), animated: new Set(), actors: new Map(), surfaces: new Set(), canvasOnly: true,
  rasterDisplayed: true, rasterActive: true, scale: .51, softwareDisplay: true
});
const city = new BayMesh(), water = new BayMesh(); buildBayCity(city, water);
scene.add("city", city); scene.add("bay-water", water);
const wheel = BayCoastWheelArt.centre;
BayCoastWheelArt.install((name, make) => {
  if (name === "coastwheel-rim") {const mesh = new BayMesh(); make(mesh); scene.add(name, mesh);}
});
const brush = {createImageData: (w,h) => ({data: new Uint8ClampedArray(w*h*4)})};
const canvas = {getContext: () => brush};
const renderers = [new reference(canvas), new candidate(canvas)];
const times = [[], []], count = 144;
const state = (i, renderer) => {
  const p = BayCoastCup.sample(38 + i * 2.7, 1.7);
  const eye = {x: p.x - Math.sin(p.yaw) * 4, y: 3.1, z: p.z - Math.cos(p.yaw) * 4,
    yaw: p.yaw + Math.sin(i*.08)*.28, pitch: -.12, focal: 1.5};
  const basis = scene.basis = {camera: eye, sn: Math.sin(eye.yaw), cs: Math.cos(eye.yaw),
    sp: Math.sin(eye.pitch), cp: Math.cos(eye.pitch), aspect: 1366/681, f: eye.focal,
    horizontal: (1366/681)/eye.focal, vertical: 1/eye.focal};
  basis.xMargin = Math.hypot(1,basis.horizontal); basis.yMargin = Math.hypot(1,basis.vertical);
  renderer.begin(scene, eye, .06, {night:.06,rain:.1});
  renderer.draw("city"); renderer.draw("bay-water");
  renderer.draw("coastwheel-rim",wheel.x,wheel.y,wheel.z,0,-i*.012);
};
for (let pass = 0; pass < 5; pass++) {
  for (let i = 0; i < count; i++) {
    const first = (i+pass) % 2;
    for (const which of [first,1-first]) {
      const t = performance.now();
      state(i,renderers[which]);
      if (pass) times[which].push(performance.now()-t);
    }
    if (!pass) {
      assert.deepEqual(renderers[1].pixels,renderers[0].pixels,"colour at drive pose "+i);
      assert.deepEqual(renderers[1].depth,renderers[0].depth,"depth at drive pose "+i);
    }
  }
}
function stats(a) {
  a.sort((x,y)=>x-y);
  return {samples:a.length,mean:a.reduce((n,v)=>n+v,0)/a.length,median:a[Math.floor(a.length/2)],p95:a[Math.ceil(a.length*.95)-1]};
}
console.log("PASS", count, "distinct Street drive frames with identical colour and depth arrays",renderers[0].width,renderers[0].height);
console.log("Reference and candidate milliseconds",JSON.stringify(times.map(stats)));

const width = 29, height = 17, focal = 16, layers = [0,.5,-.25,0];
const tex = {w:2,h:2,colors:Uint32Array.of(0x120033,0x231008,0xfedcca,0x882761)};
let seed = 14579;
function random() {seed = (Math.imul(1664525,seed) + 1013904223) >>> 0; return seed / 4294967296;}
for (const renderer of renderers) {
  renderer.width=width; renderer.height=height; renderer.focal=focal;
  renderer.pixels=new Uint32Array(width*height); renderer.depth=new Float32Array(width*height);
}
for (let k=0; k<20000; k++) {
  const x=Math.floor(random()*(width+4))-2+.5,y=Math.floor(random()*(height+4))-2+.5;
  const dx=k%3===0?1e-11:k%3===1?.23:1.8,dy=k%5===0?1e-11:k%5===1?.31:2.3;
  const points=Array.from({length:3},()=>{
    const sx=x+(random()-.5)*dx,sy=y+(random()-.5)*dy,z=.13+random()*300;
    return [(sx-width*.5)*z/focal,(height*.5-sy)*z/focal,z,random(),random()];
  });
  for (const renderer of renderers) {
    renderer.texture=k%4===3?tex:null;
    renderer.pixels.fill(0xff121314);renderer.depth.fill(0);
    renderer.triangle(...points,0xffdf9d72,layers[k%4]);
  }
  assert.deepEqual(renderers[1].pixels,renderers[0].pixels,"pixel edge "+k);
  assert.deepEqual(renderers[1].depth,renderers[0].depth,"depth edge "+k);
}
console.log("PASS 20,000 half-pixel boundary cases with ordinary, blended, searchlight and textured triangles");
