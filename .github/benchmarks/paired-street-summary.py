"""Validate and summarize both sides of one same-worker Street comparison."""
import json
import os
from pathlib import Path
import re
import sys


def only(pattern, text):
    rows = re.findall(pattern, text, re.MULTILINE)
    if len(rows) != 1:
        raise ValueError(f"Expected one {pattern}, found {len(rows)}")
    return rows[0]


def summarize(folder, order):
    print(f"Same-worker order: {' → '.join(order)}. {(folder / 'host.txt').read_text().strip()}")
    print("\n| Build | Workload | FPS | Mean ms | Median ms | P95 ms | Lowest second | Lowest rolling second | Full / fitted frames |")
    print("|---|---|---:|---:|---:|---:|---:|---:|---:|")
    notes = []
    cpus = None
    for build in order:
        log = (folder / build / "frames.log").read_text()
        def paired(field):
            return json.loads(only(rf"^PERF paired {build} {field} (\{{.*\}})$", log))
        identity = paired("identity")
        assigned, memory, swap = only(r"^PERF proxy limits: CPUs (\[[\d, ]+\]), RAM (\d+) bytes, swap (\d+) bytes$", log)
        if len(json.loads(assigned)) != 2 or int(memory) != 4 * 1024**3 or int(swap) != 0 or (cpus is not None and cpus != assigned):
            raise ValueError(f"{build} used different machine limits")
        cpus = assigned
        quiet = paired("quiet")
        if quiet != {"audioContexts": 0, "mediaStarts": 0, "pointerRequests": 0}:
            raise ValueError(f"{build} started audio or requested pointer lock")
        presentation = paired("presentation")
        version = identity["sundown.js"][:16]
        asset = re.escape("sundown.js?v=" + version)
        budget = only(r"^PERF 30 FPS budget (met in all measured scenarios|missed in .+)$", log)
        notes.append(f"**{build}** `{identity['sha'][:12]}` · {budget}. HTML `{identity['index.html'][:12]}`, CSS `{identity['style.css'][:12]}`, JS `{version}`.")
        painted = json.loads(only(r"^PERF painted Street frames (\{.*\})$", log))
        fitted_total = 0
        dimensions = set()
        for scenario, key in (("walk", "Street walk"), ("drive", "Street drive"), ("pursuit", "pursuit")):
            row = json.loads(only(rf"^PERF constrained {scenario} {asset} (\{{.*\}})$", log))
            window_name = "chase" if scenario == "pursuit" else scenario
            rolling = json.loads(only(rf"^PERF rolling second {asset} {window_name} (\{{.*\}})$", log))
            states = list(presentation[key].values())
            fitted = sum(s["frames"] for s in states if s["fitted"])
            full = sum(s["frames"] for s in states if not s["fitted"])
            fitted_total += fitted
            if any(min(*s["raster"], *s["display"], *s["viewport"]) <= 0 for s in states):
                raise ValueError(f"{build} {scenario} has an empty render surface")
            for s in states:
                w, h = s["raster"]
                width, height = map(round, s["display"])
                dimensions.add(f"{w}×{h} raster → {width}×{height} display")
            if full + fitted != row["frames"]:
                raise ValueError(f"{build} {scenario}: {full + fitted} fit samples for {row['frames']} measured frames")
            if scenario != "pursuit" and (row["seconds"] < 60 or painted[key]["painted"] < row["frames"] - 1):
                raise ValueError(f"{build} {scenario} lacks a full minute of rendered frames")
            mean = row.get("averageMs", 1000 / row["fps"])
            print(f"| {build} | {scenario} | {row['fps']:.1f} | {mean:.2f} | {row['median']:.1f} | {row['p95']:.1f} | {row['slowestSecond']} | {rolling['rollingLow']} | {full}/{fitted} |")
        notes.append(f"{build} rendered sizes: " + ", ".join(sorted(dimensions)) + ".")
        if not fitted_total:
            notes.append(f"The automatic {build} trace stayed full size throughout. This run provides no evidence about its fitted path.")
        if build == "baseline" and not any(s["parentTransform"] not in ("none","matrix(1, 0, 0, 1, 0, 0)") for workload in presentation.values() for s in workload.values() if s["fitted"]):
            notes.append("The baseline parent transform did not scale any measured fitted frames. Compare this run only as a full-size or layout comparison.")
    print("\n" + "\n\n".join(notes))


if __name__ == "__main__":
    summarize(Path(os.environ["RUNNER_TEMP"]) / "paired", sys.argv[1:])
