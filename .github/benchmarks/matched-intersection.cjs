const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const folder = process.env.RUNNER_TEMP;
const drives = fs.readFileSync(path.join(folder, "bay-drives.jsonl"), "utf8").trim().split("\n").map(JSON.parse);
const passes = ["A1", "B1", "B2", "A2"];
assert.equal(drives.length, passes.length);
const results = passes.map((pass, i) => {
  const run = drives[i];
  const hash = pass.startsWith("A") ? "f588f1a12560ec10" : "0ed8fe2f09474cd4";
  assert.equal(run.asset, "sundown.js?v=" + hash);
  const rows = JSON.parse(fs.readFileSync(path.join(folder, "intersection-" + pass + ".json")));
  const bins = [[75, 100], [100, 128]].map(([start, end]) => {
    // The pilot reaches each block at a slightly different wall time per pass.
    const city = rows.filter(r => r.sec >= 27 && r.sec < 47 && r.x >= start && r.x < end && Math.abs(r.z) < 4);
    assert(city.length >= 10 && city.every(r => r.calls === 1));
    assert(city[0].x < start + 3 && city.at(-1).x > end - 3, "Drive must cover each whole block");
    const times = city.map(r => r.canvas).sort((a, b) => a - b);
    const mean = times.reduce((sum, t) => sum + t, 0) / times.length;
    const p95 = times[Math.ceil(0.95 * times.length) - 1];
    return {start, end, fromSecond: city[0].sec, toSecond: city.at(-1).sec, frames: times.length, meanMs: +mean.toFixed(3), p95Ms: +p95.toFixed(3)};
  });
  console.log("PERF matched city draw", pass, JSON.stringify(bins));
  return {pass, hash, bins, drive: run};
});
fs.writeFileSync(path.join(folder, "intersection-phases.json"), JSON.stringify(results));
