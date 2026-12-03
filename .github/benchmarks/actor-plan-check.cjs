const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const {execFileSync} = require("node:child_process");
const root = path.resolve(__dirname, "../..");
global.window = global;
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const sources = JSON.parse(html.match(/<script type="application\/json" id="game-sources">(.*?)<\/script>/s)[1]);
for (const file of sources) if (file !== "game.js") require(path.join(root, file));
const earlier = path.join(root, "baseline-release", "player-motion.js");
const previous = fs.existsSync(earlier) ? fs.readFileSync(earlier,"utf8")
  : execFileSync("git", ["show", "798755e:player-motion.js"], {cwd:root,encoding:"utf8"});
const current = process.argv.includes("--control") ? previous : fs.readFileSync(path.join(root,"player-motion.js"),"utf8");
function cast(source) {
  vm.runInThisContext(source);
  const rigs=[];
  for(const id of ["mags","miri","len","fay","vic"]){
    const mesh=new BayPlayerMesh(BayBoardwalkArt.colors[id],BayBoardwalkArt.roles[id]);
    BayBoardwalkArt.dress(mesh,id); rigs.push(mesh);
  }
  for(const id of ["nico","fan","photographer"]){
    const mesh=new BayPlayerMesh(BayBrisas.colors[id],"local");
    BayBrisas.dress(mesh,id); rigs.push(mesh);
  }
  return rigs;
}
const casts=[cast(previous),cast(current)];
function samePlan(a,b){
  assert.deepEqual(a.unique,b.unique);
  assert.deepEqual(a.copies,b.copies);
  assert.equal(a.runs.length,b.runs.length);
  for (let i=0;i<a.runs.length;i++){
    const [l,r]=[a.runs[i],b.runs[i]];
    assert.equal(l.end,r.end);assert.equal(l.t,r.t);
    assert.equal(a.bindings.findIndex(v=>v.a===l.a),b.bindings.findIndex(v=>v.a===r.a));
    assert.equal(a.bindings.findIndex(v=>v.b===l.b),b.bindings.findIndex(v=>v.b===r.b));
  }
}
for (let actor=0;actor<casts[0].length;actor++) {
  const parts=casts.map(items=>items[actor]),motion=new BayPlayerMotion();
  samePlan(parts[0].skinPlan(),parts[1].skinPlan());
  for(let i=0;i<80;i++) {
    motion.step(1/60,Math.sin(i*.1)*.1,Math.cos(i*.1)*.1);
    if(i===40) for(const mesh of parts) BayCourtPlayers.dress(mesh,"nikki");
    for(const mesh of parts) mesh.update(motion);
    assert.deepEqual(parts[0].vertices,parts[1].vertices);
  }
  samePlan(parts[0].skinPlan(),parts[1].skinPlan());
}
// Preserve bit-level coordinate distinctions, including negative zero, and
// ignore a second joint only when its blend weight is zero.
for(const k of [0,1]){
  const mesh=casts[k][0],a=mesh.pelvis.m,b=mesh.chest.m,c=mesh.head.m;
  mesh.rest=Float32Array.from(Array.from({length:20},(_,i)=>[i<13?0:-0,2,3,i*.01,0,0]).flat());
  mesh.bindings=Array.from({length:20},(_,i)=>({a,b:i%2?b:c,t:i%5===2?.5:0}));
}
const edge=casts.map(r=>r[0].skinPlan());samePlan(edge[0],edge[1]);
assert(edge[0].unique.length>=5);
const timingCasts=[cast(previous),cast(current)],times=[[],[]];
for(let run=0;run<100;run++)for(const version of [run%2,1-run%2]){
  for(const rig of timingCasts[version])rig.skinMap=null;
  const start=performance.now();
  for(const rig of timingCasts[version])rig.skinPlan();
  if(run>=10)times[version].push(performance.now()-start);
}
const stats=rows=>{rows.sort((a,b)=>a-b);return [rows[Math.floor(rows.length/2)],rows[Math.ceil(rows.length*.95)-1]];};
console.log("PASS exact actor groups, copy source, 640 poses, costume changes, zero weights and signed-zero positions.");
console.log("PERF creation of eight cold actor skinning plans, milliseconds median/p95",JSON.stringify(times.map(stats)));
