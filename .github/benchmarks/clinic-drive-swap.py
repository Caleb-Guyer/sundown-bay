"""Compare game callback, presenter and swap timing without exporting raw trace arguments."""
import gzip
import json
import math
import os
from pathlib import Path
import re
import sys


def summarize(folder):
    report = json.loads((folder / "ocean-summary.json").read_text())
    sample = json.loads((folder / "sample.json").read_text())
    with gzip.open(folder / "ocean-timing.json.gz", "rt") as f:
        events = json.load(f)
    events.sort(key=lambda event: event[2])
    first_frame = report["openingFrames"][0]["raf"] - report["sampleMark"]
    intervals = []
    for gap in report["gaps"]:
        left = first_frame + gap["atMs"]
        right = left + gap["intervalMs"]
        swaps, pending, start = [], [], None
        throttled = 0
        for process, thread, t, duration, name, cpu, phase in events:
            if process != "GPU Process":
                continue
            if t <= right and t + duration >= left and phase == "X" and "SwapBuffers" in name:
                swaps.append({"name": name, "thread": thread, "atMs": t, "wallMs": duration, "threadCpuMs": cpu,
                              "overlapMs": round(min(right, t + duration) - max(left, t), 2)})
            if left <= t <= right and name == "Swap throttled":
                throttled += 1
            if name == "DisplayScheduler:pending_swaps":
                if phase == "b":
                    start = t
                elif phase == "e" and start is not None:
                    if min(right, t) > max(left, start):
                        pending.append({"atMs": start, "durationMs": round(t - start, 2),
                                        "overlapMs": round(min(right, t) - max(left, start), 2)})
                    start = None
        intervals.append({k: gap[k] for k in ("atMs","intervalMs","x","z","gameThroughPresentMs","uploadMs","pilotMs")} |
                         {"throttledEvents": throttled, "gpuSwap": max(swaps, key=lambda s:s["overlapMs"], default=None),
                          "pending": max(pending, key=lambda s:s["overlapMs"], default=None)})
    rows = json.loads((folder / "ocean-frames.json").read_text())["rows"]
    times = [r["raf"] for r in rows]
    assert len(times) == sample["details"]["frames"]
    slowest = min(sum(t < v <= t+1000 for v in times) for t in times if t+1000 <= times[-1])
    result = {"index": folder.name, "arm": sample["mode"], "browser": sample["browser"], "compositor": sample["compositor"],
              "kind": sample["trip"]["kind"], "start": sample["trip"]["start"], "raster": sample["before"]["raster"],
              "display": sample["before"]["box"], "dpr": sample["before"]["dpr"], "asset": sample["asset"],
              "slowestRollingSecond": slowest, "worstGaps": intervals}
    (folder / "result.json").write_text(json.dumps(result, indent=2))
    print("PERF launch gap", json.dumps(result, separators=(",", ":")))


def matched(folder, order):
    print("Same-worker compositor order", " → ".join(order) + ".", (folder / "host.txt").read_text().strip())
    print("\n| Trial | Chromium compositing | Slowest rolling second | Worst gap | Game through submit | GPU swap wall / thread CPU | Pending swap |")
    print("|---|---|---:|---:|---:|---:|---:|")
    outputs, profiles = [], set()
    for i, arm in enumerate(order, 1):
        path = folder / f"{i}-{arm}"
        r = json.loads((path / "result.json").read_text())
        assert r["arm"] == arm
        log = (path / "frames.log").read_text()
        limits = re.findall(r"^PERF proxy limits: CPUs (\[[\d, ]+\]), RAM 4294967296 bytes, swap 0 bytes$", log, re.M)
        assert len(limits) == 1 and len(json.loads(limits[0])) == 2
        outputs.append(r)
        profiles.add((r["browser"],r["kind"],r["dpr"],tuple(r["raster"]),r["asset"],limits[0]))
        gap = r["worstGaps"][0]
        swap = gap["gpuSwap"]
        wait = gap["pending"]
        swap_text = f"{swap['wallMs']} / {swap['threadCpuMs']} ms" if swap else "no GPU swap span"
        pending_text = f"{wait['durationMs']} ms" if wait else "none recorded"
        print(f"| {r['index']} | {r['compositor']} | {r['slowestRollingSecond']} | {gap['intervalMs']} ms | {gap['gameThroughPresentMs']} ms | {swap_text} | {pending_text} |")
    assert len(profiles) == 1, "Drive, viewport, browser, or CPU assignment differs between samples"
    for r in outputs:
        assert math.dist(r["start"], outputs[0]["start"]) < .2, "Drive staging differs between samples"
        assert max(abs(a-b) for a,b in zip(r["display"], outputs[0]["display"])) < 1.5
    print("\nEach trial measures four seconds after a one-minute walking warm-up. Two launches per arm can miss an intermittent hitch. A clean short run cannot establish sustained frame pacing.")
    modes = {arm:{r["compositor"] for r in outputs if r["arm"] == arm} for arm in set(order)}
    if len(modes["angle"]) != 1 or len(modes["cpu"]) != 1 or modes["angle"] == modes["cpu"]:
        raise ValueError("The two arms did not consistently expose distinct compositing modes")


if __name__ == "__main__":
    root = Path(os.environ["RUNNER_TEMP"])
    if sys.argv[1] == "sample":
        summarize(root)
    else:
        matched(root / "launches", sys.argv[1:])
