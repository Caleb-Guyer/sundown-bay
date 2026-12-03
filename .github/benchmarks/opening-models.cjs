const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

function install() {
  const file = path.join(__dirname, "drive.cjs");
  let source = fs.readFileSync(file, "utf8");
  function replace(from, to) {
    assert.equal(source.split(from).length, 2, from);
    source = source.replace(from, () => to);
  }
  replace("async({js,tap,waitFor,mode})", "async({js,send,tap,waitFor,mode})");
  replace('await js(`const v=pair.map.streetCar', 'const openingModels=require("./opening-models.cjs");await openingModels.arm(js,send);await js(`const v=pair.map.streetCar');
  replace('await waitFor("stageDrive(pair.map,v)",20000);', 'await waitFor("stageDrive(pair.map,v)&&(openingModels.staged=performance.now())",20000);');
  replace('  const row="JSON.parse', '  await openingModels.read(js,send,waitFor);\n  const row="JSON.parse');
  fs.writeFileSync(file, source);
}

function observeOpening() {
  const q = window.openingModels = {rows: [], active: null, checked: 0};
  const request = window.requestAnimationFrame;
  let tick, observedTick;
  window.requestAnimationFrame = function(fn) {
    if (fn.name !== "tick") return request.call(window,fn);
    if (!tick) {
      tick=fn;
      observedTick=function(stamp) {
        if (!q.staged || q.checked >= 6 || q.rows.length >= 90) return tick(stamp);
        const row=q.active={start:performance.now(),stamp,newModels:[],updates:[],draws:[]};
        q.rows.push(row);
        try {return tick(stamp);} finally {
          row.end=performance.now(); q.active=null;
        }
      };
    }
    return request.call(window,observedTick);
  };
  const frame = BayFrameCheck.prototype.frame;
  BayFrameCheck.prototype.frame = function(...args) {
    if (this.run?.id === "Street drive" && q.active) q.active.checked=++q.checked;
    return frame.apply(this, args);
  };
  const view = streetProbe.view;
  const add = view.add;
  view.add = function(name, mesh, animated) {
    const row = q.active;
    if (!row) return add.apply(this, arguments);
    const t = performance.now();
    const result = add.apply(this, arguments);
    row.newModels.push([name, Math.round(mesh.vertices.length / 6), performance.now() - t]);
    return result;
  };
  const update = view.updateAnimated;
  view.updateAnimated = function(name) {
    const row = q.active;
    if (!row) return update.apply(this, arguments);
    const t = performance.now(), result = update.apply(this, arguments);
    row.updates.push([name, performance.now() - t]);
    return result;
  };
  const raster = view.streetRaster, draw = raster.draw, present = raster.present;
  raster.draw = function(name) {
    const row = q.active;
    if (!row) return draw.apply(this, arguments);
    const t = performance.now(), data = view.cpu.get(name);
    const cold = !!data && !this.geometry.has(data);
    const result = draw.apply(this, arguments);
    row.draws.push([name, performance.now() - t, cold && this.geometry.has(data)]);
    return result;
  };
  raster.present = function() {
    const result = present.apply(this, arguments);
    if (q.active) q.active.present = performance.now();
    return result;
  };
  return true;
}

async function arm(js, send) {
  await js("(" + observeOpening.toString() + ")()");
  await send("Performance.enable", {timeDomain: "timeTicks"});
  await send("Profiler.enable");
  await send("Profiler.setSamplingInterval", {interval: 150});
  await send("Profiler.start");
}

function sampleWindow(profile, origin, from, to) {
  const nodes = new Map(profile.nodes.map(n => [n.id, n])), parent = new Map();
  for (const n of profile.nodes) for (const child of n.children || []) parent.set(child, n.id);
  const self = new Map(), inclusive = new Map();
  let t = profile.startTime / 1000 - origin, samples = 0, represented = 0;
  profile.samples.forEach((id, i) => {
    const next = t + profile.timeDeltas[i] / 1000;
    const elapsed = Math.min(next, to) - Math.max(t, from);
    t = next;
    if (elapsed <= 0) return;
    samples++;
    represented += elapsed;
    const name = id => nodes.get(id).callFrame.functionName || "(anonymous)";
    self.set(name(id), (self.get(name(id)) || 0) + elapsed);
    const names = new Set();
    for (let at = id; at !== undefined; at = parent.get(at)) names.add(name(at));
    for (const fn of names) inclusive.set(fn, (inclusive.get(fn) || 0) + elapsed);
  });
  const top = values => [...values].sort((a, b) => b[1] - a[1]).slice(0, 17)
    .map(([name, ms]) => [name, Number(ms.toFixed(2))]);
  return {samples, represented: Number(represented.toFixed(2)), self: top(self), inclusive: top(inclusive)};
}

async function read(js, send, waitFor) {
  await waitFor("openingModels.checked >= 6 && !openingModels.active", 15000);
  const {profile} = await send("Profiler.stop");
  const {metrics} = await send("Performance.getMetrics");
  const origin = metrics.find(m => m.name === "NavigationStart").value * 1000;
  const rows = await js("openingModels.rows");
  const drawing=rows.filter(row=>row.present);
  const slowest=drawing.reduce((best,row)=>!best||row.end-row.start>best.end-best.start?row:best,null);
  let firstChecked=rows.find(row=>row.checked);
  for (const [index, row] of rows.entries()) {
    const timed = sampleWindow(profile, origin, row.start, row.end);
    if (row.present && row.end-row.start>1) assert(timed.samples > 0 && Math.abs(timed.represented - (row.end - row.start)) < .1, "Map samples into the game frame");
    function longest(entries, column) {
      return entries.sort((a, b) => b[column] - a[column]).slice(0, 10)
        .map(entry => entry.map(n => typeof n === "number" ? Number(n.toFixed(2)) : n));
    }
    console.log("PERF opening models", index, JSON.stringify({checked:row.checked||0,present:!!row.present,duration: Number((row.end-row.start).toFixed(2)), registered: row.newModels.length,
      calls: row.draws.length, coldDraws: row.draws.filter(r => r[2]).length, updateCount: row.updates.length, sampled: timed.samples}));
    if (row === drawing[0] || row === slowest || row === firstChecked) {
      console.log("PERF opening breakdown index",index);
      console.log("PERF opening functions self", JSON.stringify(timed.self));
      console.log("PERF opening functions inclusive", JSON.stringify(timed.inclusive));
      console.log("PERF opening slow draws", JSON.stringify(longest(row.draws, 1)));
      console.log("PERF opening slow updates", JSON.stringify(longest(row.updates, 1)));
      console.log("PERF opening registered assets", JSON.stringify(row.newModels.map(r => r[0])));
      console.log("PERF opening slow registrations", JSON.stringify(longest(row.newModels, 2)));
    }
  }
}

if (require.main === module && process.argv.includes("--install")) install();
module.exports = {arm, read};
