import collections
import json
from pathlib import Path

rows = json.loads(Path("resume-trace.json").read_bytes())["traceEvents"]
threads = {(r["pid"], r["tid"]): r["args"]["name"] for r in rows
           if r["ph"] == "M" and r["name"] == "thread_name"}
finished = [r for r in rows if r.get("dur", 0) >= 12000]
markers = [r for r in rows if r["cat"] == "blink.user_timing" and
           (r["name"].startswith("gap ") or r["name"] in ("ordinary resume", "measured resume", "end drive opening"))]
for mark in sorted(markers, key=lambda r: r["ts"]):
    label = mark["name"]
    print("PERF trace mark", label, mark["ts"])
    if not label.startswith("gap "):
        continue
    end = mark["ts"]
    start = end - int(label.split()[1])*1000
    by_thread = collections.defaultdict(list)
    for r in finished:
        overlap = min(end, r["ts"] + r["dur"]) - max(start, r["ts"])
        if overlap >= 12000:
            who = threads.get((r["pid"], r["tid"]), "other")
            sub = r["args"].get("data", {})
            what = sub.get("functionName", "") or str(r["args"].get("src_file", ""))
            by_thread[who].append((round(overlap/1000), r["name"], what))
    for who, events in by_thread.items():
        print("PERF trace work", who, sorted(set(events), reverse=True)[:10])
