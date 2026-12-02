import os
import subprocess
from pathlib import Path

root = Path(__file__).resolve().parents[2]
source = root / 'game.js'
original = source.read_text()
variant = os.environ['BACKING']
opaque = '$("overhead").getContext("2d",{alpha:false});'
cpu = '$("overhead").getContext("2d",{alpha:false,willReadFrequently:true});'
backing = {'opaque': opaque, 'cpu': cpu, 'cpu-sheets': cpu + 'BayMapRaster.useCPU();'}[variant]
anchor = '  const overheadQuality='
assert original.count(anchor) == 1
for mode in ('default', variant, variant, 'default'):
    print('Testing map backing:', mode, flush=True)
    source.write_text(original if mode == 'default' else original.replace(anchor, '  '+backing+'\n'+anchor))
    subprocess.run(['python3','build_bundle.py'],cwd=root,check=True)
    subprocess.run(['node','.github/playtests/live.cjs','overhead','--compare-drive'],cwd=root,check=True)
