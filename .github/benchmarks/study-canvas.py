"""Prepare one reversible hosted comparison from the unmodified renderer."""
from pathlib import Path
import subprocess
import sys

mode = sys.argv[1]
assert mode in ("original", "layout", "cpu-layout")
source = subprocess.check_output(["git", "show", "HEAD:street-raster.js"]).decode("utf-8")
if mode != "original":
    start = source.index("        style.width=width+")
    stop = source.index("        this.displayWidth", start)
    source = source[:start] + '        style.width="100%";style.height="100%";\n' + source[stop:]
if mode == "cpu-layout":
    start = source.index("      if(this.displaySurface&&typeof canvas.transferControlToOffscreen")
    stop = source.index("      if(this.displaySurface&&!this.ctx)", start)
    source = source[:start] + source[stop:]
Path("street-raster.js").write_text(source, encoding="utf-8")
subprocess.run([sys.executable, "build_bundle.py"], check=True)
