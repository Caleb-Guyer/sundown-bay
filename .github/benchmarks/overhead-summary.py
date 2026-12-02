"""Report main-thread wall costs separately from overlapping Chrome pipeline work."""
import gzip
import json
import math
import os
from collections import Counter, defaultdict
from pathlib import Path

out = Path(os.environ["RUNNER_TEMP"])
rows = json.loads((out / "overhead-frames.json").read_text())
with (out / "overhead-startup.json").open() as capture:
    events = json.load(capture)["traceEvents"]
marks = {e["name"]: e["ts"] for e in events if e.get("name") in ("overhead-drive-start", "overhead-drive-end")}
lo, hi = marks["overhead-drive-start"], marks["overhead-drive-end"]
assert 11_900_000 < hi - lo < 12_300_000
with gzip.open(out / "overhead-trace.json.gz", "wt") as capture:
    trimmed = [e for e in events if e.get("ph") == "M" or (e.get("ts", 0) <= hi and e.get("ts", 0)+e.get("dur", 0) >= lo)]
    json.dump({"traceEvents":trimmed}, capture, separators=(",",":"))
thread = {(e["pid"], e["tid"]): e["args"]["name"] for e in events if e.get("name") == "thread_name"}
proc = {e["pid"]: e["args"]["name"] for e in events if e.get("name") == "process_name"}

def report(values):
    v = sorted(values)
    return {"mean": round(sum(v)/len(v), 2), "median": round(v[math.ceil(len(v)*.5)-1], 2),
            "p95": round(v[math.ceil(len(v)*.95)-1], 2), "max": round(v[-1], 2)}

def covered(spans):
    total = 0
    until = lo
    for start, end in sorted(spans):
        total += max(0, end-max(start, until))
        until = max(until, end)
    return round(total/1000, 2)

def phase(r):
    return {"tick": r["end"]-r["start"], "simulationHUD_excludingRadar": r["world"]-r["start"]-r["radar"],
            "radarCanvas": r["radar"], "worldCanvas": r["draw"], "otherInRender": r["end"]-r["world"]-r["draw"]}

spans = defaultdict(list)
main_actor = Counter()
for e in events:
    if e.get("ph") != "X" or not e.get("dur"):
        continue
    a, b = e.get("ts", 0), e.get("ts", 0)+e["dur"]
    if a >= hi or b <= lo:
        continue
    name = e["name"]
    track = (proc.get(e["pid"], "?"), thread.get((e["pid"], e["tid"]), "?"))
    a, b = max(lo, a), min(hi, b)
    if any(s in name for s in ("RasterTask", "RasterizerTaskImpl", "SwapBuffers", "DrawAndSwap", "SubmitCompositorFrame", "DidPresentCompositorFrame", "PrepareToDraw", "PaintArtifactCompositor::Update", "FireAnimationFrame")):
        spans[(name, *track)].append((a, b))
    if track[1] == "CrRendererMain" and name in ("Paint", "PrePaint", "Layout", "UpdateLayoutTree", "Layerize", "Commit"):
        main_actor[name] += (b-a)/1000
tracks = []
for (name, process, worker), intervals in spans.items():
    entries = {"name": name, "process": process, "thread": worker, "events": len(intervals), "wallCoveredMs": covered(intervals)}
    entries.update(report([(b-a)/1000 for a,b in intervals]))
    tracks.append(entries)
tracks.sort(key=lambda s: -s["wallCoveredMs"])
interval = [b["raf"]-a["raf"] for a,b in zip(rows, rows[1:])]
outside = [b["start"]-a["end"] for a,b in zip(rows, rows[1:])]
stats = {k: report([phase(r)[k] for r in rows]) for k in phase(rows[0])}
stats["rafInterval"] = report(interval)
stats["betweenGameTicks"] = report(outside)
earlier = [{**phase(r),"intervalMs": gap} for r,gap in zip(rows,interval) if gap > 66.8]
summary = {"traceMs": round((hi-lo)/1000, 2), "gameFrames": len(rows), "firstXZ": [round(rows[0][k],2) for k in ("x","z")],
           "lastXZ": [round(rows[-1][k],2) for k in ("x","z")], "buffers": sorted({(r["width"],r["height"]) for r in rows}),
           "perFrameMs": stats, "precedingSlowFrames": {"count": len(earlier), "meanMs": {k:round(sum(r[k] for r in earlier)/len(earlier),2) for k in earlier[0]} if earlier else {}},
           "chromeMainPaintTotalMs": {k:round(v,2) for k,v in main_actor.items()}, "chromeTracks": tracks}
(out / "overhead-summary.json").write_text(json.dumps(summary, indent=2))
print(json.dumps({**summary, "chromeTracks":tracks[:12]}, separators=(",",":")))
