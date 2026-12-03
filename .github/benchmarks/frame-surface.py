"""Compare complete, muted 4x drives using the release and one canvas presentation change."""
import hashlib
import os
import subprocess
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[2]
source = root / "game.js"
original = source.read_text(encoding="utf-8")
released = "6876e6e836c31485e643d82c15173b0c803ec3a04b2f88268db22f4cb2ee541a"
assert hashlib.sha256((root / "sundown.js").read_bytes()).hexdigest() == released
variant = os.environ["BACKING"]
assert variant in ("blit", "pixels", "promotion", "transfer")

def replace_one(program, old, new):
    assert program.count(old) == 1, old
    return program.replace(old, new)

original_start = 'if(view.canvasOnly)$("overhead").getContext("2d",{alpha:false,willReadFrequently:true});'
original_draw = 'drawBayMap(map.getContext("2d"),state);'
candidate = original
if variant == "promotion":
    candidate = replace_one(candidate, original_start, original_start + '\n    if(view.canvasOnly)$("overhead").style.transform="translateZ(0)";')
elif variant == "transfer":
    # Keep the same DOM element for pointer events, layout, selectors and captures.
    # The browser's placeholder mirrors the OffscreenCanvas following rendering.
    candidate = replace_one(candidate, original_start, """
    if(view.canvasOnly){
      const canvas=$("overhead"),off=canvas.transferControlToOffscreen();
      const context=off.getContext("2d",{alpha:false,willReadFrequently:true});
      for(const dimension of ["width","height"])Object.defineProperty(canvas,dimension,{
        get(){return off[dimension];},set(n){off[dimension]=n;}
      });
      canvas.getContext=kind=>kind==="2d"?context:null;
    }""")
else:
    helper = """
  let citySheet=null,cityInk=null;
  function drawCityFrame(map,state){
    if(!view.canvasOnly){drawBayMap(map.getContext("2d"),state);return;}
    if(!citySheet){
      citySheet=new OffscreenCanvas(map.width,map.height);
      cityInk=citySheet.getContext("2d",{alpha:false,willReadFrequently:true});
    }
    if(citySheet.width!==map.width)citySheet.width=map.width;
    if(citySheet.height!==map.height)citySheet.height=map.height;
    drawBayMap(cityInk,state);
    const front=map.getContext("2d");
    PRESENT
  }
"""
    present = "front.drawImage(citySheet,0,0);" if variant == "blit" else "front.putImageData(cityInk.getImageData(0,0,map.width,map.height),0,0);"
    candidate = replace_one(candidate, original_draw, "drawCityFrame(map,state);")
    candidate = replace_one(candidate, "  const overheadQuality=", helper.replace("PRESENT", present) + "  const overheadQuality=")

if "--check" in sys.argv:
    subprocess.run(["node", "--check", "-"], input=candidate, encoding="utf-8", check=True)
    sys.exit()
failed = []
try:
    for label, program in (("before", original), (variant, candidate), (variant, candidate), ("after", original)):
        source.write_text(program, encoding="utf-8")
        subprocess.run([sys.executable, "build_bundle.py"], cwd=root, check=True)
        print("Measuring", label, flush=True)
        result = subprocess.run(["node", ".github/playtests/live.cjs", "overhead", "--compare-drive"], cwd=root)
        if result.returncode:
            failed.append(label)
finally:
    source.write_text(original, encoding="utf-8")
    subprocess.run([sys.executable, "build_bundle.py"], cwd=root, check=True)
assert not failed, failed
