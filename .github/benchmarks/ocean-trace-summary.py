"""Keep thread timing for the tested game. Raw Chrome trace arguments never leave the worker."""
import collections
import gzip
import json
import os
from pathlib import Path

folder = Path(os.environ["RUNNER_TEMP"])
raw = folder / "ocean-raw.json.gz"
samples = json.loads((folder / "ocean-frames.json").read_text())
with gzip.open(raw, "rt") as source:
    events = json.load(source)["traceEvents"]
raw.unlink()
threads = {(e["pid"], e["tid"]): e["args"]["name"] for e in events if e["ph"] == "M" and e["name"] == "thread_name"}
processes = {e["pid"]: e["args"]["name"] for e in events if e["ph"] == "M" and e["name"] == "process_name"}
start = next(e["ts"] for e in events if e["name"] == "bay-drive-diag-start")
end = next(e["ts"] for e in events if e["name"] == "bay-drive-diag-end")
marks = {e["name"]:round((e["ts"]-start)/1000,2) for e in events if e["name"].startswith("bay-drive-")}
preroll = min(start-500000, min(e["ts"] for e in events if e["name"].startswith("bay-drive-")))
epoch = start - samples["mark"] * 1000
def ms(microseconds):
    return round(microseconds / 1000, 2)

tracks = collections.defaultdict(list)
trimmed = []
for e in events:
    if "ts" not in e or e["ts"] >= end or e["ts"] + e.get("dur",0) < preroll:
        continue
    key = (e["pid"], e["tid"])
    a, b = max(preroll, e["ts"]), min(end, e["ts"] + e.get("dur",0))
    name = e["name"][:120]
    # Export only the timing and static event names. Omit URLs, all arguments, source text and task payloads.
    if "://" in name or "/" in name or "<" in name:
        name = "task"
    cpu = round(e["tdur"]/1000,4) if "tdur" in e and a==e["ts"] and b==e["ts"]+e.get("dur",0) else None
    thread = threads.get(key,f"thread-{key[1]}")
    if e["ph"]=="X" and e.get("dur"):
        span = (a, b, name, e.get("tdur", 0)/e["dur"])
        tracks[key].append(span)
    trimmed.append([processes.get(key[0], "?"), thread, ms(a-start), ms(b-a), name,cpu,e["ph"]])
with gzip.open(folder / "ocean-timing.json.gz", "wt") as target:
    json.dump(trimmed, target, separators=(",", ":"))

rows = samples["rows"]
intervals = sorted(((right["raf"]-left["raf"], left, right) for left, right in zip(rows, rows[1:])), key=lambda i:-i[0])
gaps = []
for gap, left, right in intervals[:5]:
    a = epoch + left["raf"] * 1000
    b = epoch + right["raf"] * 1000
    thread_summary = []
    for key, spans in tracks.items():
        # Union nested spans: wall covered is not CPU busy. Also report the available top-level thread CPU estimate.
        crossings = sorted(((max(x,a),min(y,b),name,cpu) for x,y,name,cpu in spans if x < b and y > a), key=lambda s:(s[0],-s[1]))
        if not crossings:
            continue
        wall = cpu_total = 0
        upto = a
        for x,y,_,ratio in crossings:
            new = max(0,y-max(upto,x))
            wall += new
            cpu_total += new*ratio
            upto = max(upto,y)
        named = sorted(((ms(y-x),name) for x,y,name,_ in crossings if name not in ("RunTask","ThreadControllerImpl::RunTask","ThreadPool_RunTask","TaskGraphRunner::RunTask")),reverse=True)
        if wall>2300:
            thread_summary.append({"process":processes.get(key[0],"unknown"),"thread":threads.get(key,f"thread-{key[1]}"),"coveredMs":ms(wall),
                "cpuEstimateMs":ms(cpu_total),"longestNamed":named[:3]})
    thread_summary.sort(key=lambda s: -s["coveredMs"])
    pivot = lambda r,k: round(r[k],2) if k in r else None
    item={"atMs":round(left["raf"]-rows[0]["raf"],2),"intervalMs":round(gap,2),
        "x":round(left["x"],1),"z":round(left["z"],1),"callbackLagMs":round(left["callback"]-left["raf"],2),
        "nextCallbackLagMs":round(right["callback"]-right["raf"],2),"gameThroughPresentMs":round(left["after"]-left["callback"],2) if "after" in left else None,
        "uploadMs":pivot(left,"upload"),"pilotMs":pivot(left,"pilot"),"threads":thread_summary[:10]}
    gaps.append(item)
    print("TRACE GAP",json.dumps(item,separators=(",",":")))
summary={"tracedMs":ms(end-start),"frames":len(rows),"marksMs":marks,"changes":samples["changes"],"initial":samples["initial"],"final":samples["final"],
         "sampleMark":samples["mark"],"openingFrames":[r for r in rows if r["raf"]-rows[0]["raf"]<1500],"gaps":gaps}
(folder/"ocean-summary.json").write_text(json.dumps(summary,indent=2))
