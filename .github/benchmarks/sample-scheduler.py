"""Read Linux run-queue counters in Chrome's cgroup without tracing kernel events."""
import json
import os
import select
import sys
import time
from pathlib import Path

processes = json.loads(sys.argv[1])
group = Path("/sys/fs/cgroup") / Path("/proc/self/cgroup").read_text().strip().split("::")[-1].lstrip("/")
assert len(os.sched_getaffinity(0)) == 2 and int((group / "memory.max").read_text()) == 4 * 1024**3
psi = (group / "cpu.pressure").open()
stats = (group / "cpu.stat").open()
catalog, handles = {}, {}
for proc in processes:
    pid = proc["id"]
    for task in Path(f"/proc/{pid}/task").glob("*"):
        try:
            name = (task / "comm").read_text().strip()
            if proc["type"].lower() != "gpu" and name not in ("CrRendererMain", "CrBrowserMain", "Compositor", "VizCompositorTh"):
                continue
            tid = int(task.name)
            handles[tid] = (task / "schedstat").open()
            catalog[tid] = [pid,proc["type"],name]
        except (OSError, ValueError):
            continue
assert any(c[1].lower() == "gpu" for c in catalog.values()), catalog
rows = []
print("ready", flush=True)
cpu_start = time.process_time_ns()
while not select.select([sys.stdin], [], [], 0)[0]:
    start = time.monotonic_ns() // 1000
    psi.seek(0)
    pressure = {row.split()[0]:int(row.split("total=")[1]) for row in psi}
    stats.seek(0)
    usage = {name:int(number) for name,number in (row.split() for row in stats)}
    sampled = {}
    for tid,f in handles.items():
        try:
            f.seek(0)
            run,wait,_ = [int(word) for word in f.read().split()]
            sampled[tid] = [run//1000,wait//1000]
        except (OSError, ValueError):
            continue
    rows.append([start,time.monotonic_ns()//1000,pressure,usage,sampled])
    time.sleep(.009)
cpu_us = (time.process_time_ns()-cpu_start)//1000
Path("scheduler.json").write_text(json.dumps(dict(threads=catalog,samples=rows,sampler_cpu_us=cpu_us)))
