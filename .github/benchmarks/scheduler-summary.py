"""Correlate swap intervals against the GPU thread's actual Linux run-queue counters."""
import bisect
import json
from pathlib import Path

def read(name):
    return json.loads(Path(name).read_bytes())

trace = read("resume-trace.json")["traceEvents"]
alignment = read("alignment.json")
monitor = read("scheduler.json")
rows, catalog = monitor["samples"], monitor["threads"]
times = [(r[0]+r[1])//2 for r in rows]
marks = {r["name"]:r["ts"] for r in trace if "blink.user_timing" in r.get("cat","")}
for sync in alignment["alignment"]:
    t=marks[sync["name"]]
    assert sync["before"]-2000<=t<=sync["after"]+2000, (sync,t)
capture = alignment["capture"]
offset = marks["resume-input"]-capture["mark"]*1000
frames = [offset+round(f["t"]*1000) for f in capture["series"]]
origin=marks["resume-input"]
intervals = [(b-a,a,b) for a,b in zip(frames,frames[1:]) if origin<=a<origin+2000000]
largest, start, end = max(intervals)
print("PERF resume",json.dumps({"moved_m":round(capture["moved"],2),"fit":capture["fit"],"longest_ms":round(largest/1000,2),
      "gap_start_after_input_ms":round((start-origin)/1000,2),"sampler_cpu_percent":round(100*monitor["sampler_cpu_us"]/(times[-1]-times[0]),2),
      "maximum_clock_bracket_ms":round(max(s["after"]-s["before"] for s in alignment["alignment"])/1000,2),
      "slow_frames":[round(d/1000,1) for d,_,_ in intervals if d>=50000]}))

def report(label,a,b,tid=None):
    # The outer pair overestimates counters. The inner pair underestimates.
    lo = bisect.bisect_right(times,a)-1
    hi = bisect.bisect_left(times,b)
    assert lo>=0 and hi<len(rows)
    outer = (rows[lo],rows[hi]); inner=(rows[lo+1],rows[hi-1]) if hi-lo>1 else None
    def diff(f,pair):
        return None if not pair else round((f(pair[1])-f(pair[0]))/1000,2)
    def bounds(f):
        return [diff(f,inner),diff(f,outer)]
    stats={"span_ms":round((b-a)/1000,2),"sample_overhang_ms":round((times[hi]-times[lo]-(b-a))/1000,2),
           "psi_some_ms":bounds(lambda r:r[2]["some"]),"psi_full_ms":bounds(lambda r:r[2]["full"]),
           "whole_cgroup_cpu_ms":bounds(lambda r:r[3]["usage_usec"]),"cgroup_throttled_ms":bounds(lambda r:r[3].get("throttled_usec",0))}
    if tid and str(tid) in outer[0][4] and str(tid) in outer[1][4]:
        stats["scheduler_thread"]=catalog[str(tid)]
        stats["cpu_ms"]=bounds(lambda r:r[4][str(tid)][0])
        stats["runnable_wait_ms"]=bounds(lambda r:r[4][str(tid)][1])
        stats["minimum_off_run_queue_ms"]=round(max(0,(b-a)/1000-stats["cpu_ms"][1]-stats["runnable_wait_ms"][1]),2)
    print("PERF scheduler",label,json.dumps(stats))

report("weakest opening frame",start,end)
gpus={p["id"] for p in alignment["chrome"] if p["type"].lower()=="gpu"}
swaps=[r for r in trace if r["pid"] in gpus and "swap" in r["name"].lower() and r.get("dur",0)>1000
       and min(end,r["ts"]+r["dur"])-max(start,r["ts"])>1000]
for event in sorted(swaps,key=lambda e:e["dur"],reverse=True)[:4]:
    report(event["name"],event["ts"],event["ts"]+event["dur"],event["tid"])
if not swaps:
    print("PERF no named GPU swap overlapped the weakest frame")
print("PERF trace validation",json.dumps({"audio":capture["audio"],"cursor_locks":capture["locks"],
      "measured_threads":len(catalog),"gpu_swap_spans":len(swaps)}))
