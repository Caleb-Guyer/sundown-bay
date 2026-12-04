"""Enable Chromium timeline collection only on the diagnostic Linux runners."""
from pathlib import Path

root = Path(".github/playtests/live.cjs")
source = root.read_text()
needle = "pending.get(message.id)?.(message);"
assert source.count(needle) == 1
root.write_text(source.replace(needle, """
      if (message.method === "Tracing.dataCollected") {
        for (const event of message.params.value) globalThis.launchTrace.events.push(event);
      }
      if (message.method === "Tracing.tracingComplete") globalThis.launchTrace.complete = true;
      """ + needle))

bench = Path(".github/benchmarks/street-route.cjs")
source = bench.read_text()
needle = 'require("./drive.cjs")'
assert source.count(needle) == 1
bench.write_text(source.replace(needle, 'require("./launch-trace.cjs")'))
target = Path(".github/benchmarks/launch-trace.cjs")
target.write_bytes(Path("baseline-release/.github/benchmarks/launch-trace.cjs").read_bytes())
