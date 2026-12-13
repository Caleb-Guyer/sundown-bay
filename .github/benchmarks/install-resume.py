from pathlib import Path
import sys
dest=Path('.github/benchmarks')
variant=sys.argv[1]
(dest/'resume-mode').write_text(variant)
def edit(file,find,replacement):
    text=file.read_text()
    assert text.count(find)==1
    file.write_text(text.replace(find,replacement))
if variant=='learned':
    edit(Path('.github/playtests/live.cjs'),'localStorage.setItem("sundownBay.audio", "off");','localStorage.setItem("sundownBay.audio", "off");localStorage.setItem("sundownBay.firstControls","7");')
edit(dest/'drive.cjs','  await tap("Escape");','  return require("./street-restarts.cjs")({js,tap,waitFor});')
if variant in ('walk','idle'):
    code=Path('baseline-release/.github/benchmarks/chromebook.cjs').read_text()
    if variant=='idle':
        code=code[:code.index('  await js("Object.assign(walkTest.hero')]+'  await new Promise(r=>setTimeout(r,63500));\n  await require("./drive.cjs")(arguments[0]);\n};'
    else:
        code=code[:code.index('  const drive=await require')]+ '  await require("./drive.cjs")(arguments[0]);\n};'
else:
    code='module.exports=c=>require("./drive.cjs")(c);'
(dest/'chromebook.cjs').write_text(code)
root=Path("baseline-release")
css={
'radar':'#miniButton',
'speed':'#speed',
'hud':'#hud',
'car':'.vehicle',
'scene':'#sceneFrame',
}
with (root/'style.css').open('a') as f:
    if variant in css:f.write('\n#game '+css[variant]+'{visibility:hidden!important}\n')
    if variant=='shadow':f.write('\n#hud *{text-shadow:none!important;box-shadow:none!important}\n')
if variant=='north':
    edit(dest/'drive.cjs','BayCoastCup.sample(38,1.7)','BayCoastCup.sample(60,1.7)')
if variant=='stage':
    edit(dest/'drive.cjs','await waitFor("stageDrive(pair.map,v)",20000);','await new Promise(r=>setTimeout(r,200));')
if variant=='ink':
    edit(root/'game.js','    drawBayMap(c.getContext("2d"),state);\n  }\n  function atlasFrame','    drawBayMap(c.getContext("2d"),state);\n  }\n  function atlasFrame')
    with (root/'style.css').open('a') as f:f.write('\n#hud .radar canvas{border-radius:0!important}\n')
if variant=='cpu2d':
    edit(Path('.github/playtests/live.cjs'),'localStorage.setItem("sundownBay.audio", "off");','''localStorage.setItem("sundownBay.audio", "off");
      for(const target of [HTMLCanvasElement.prototype,OffscreenCanvas.prototype]){
        const fn=target.getContext;
        target.getContext=function(kind,opt){return fn.call(this,kind,kind==="2d"?{...opt,willReadFrequently:true}:opt);};
      }''')
if variant=='maponly':
    edit(root/'game.js','  function drawMini(){','  function drawMini(){if(window.hitchBench)return;')
if variant=='ground':
    edit(root/'game.js','  function renderWorld(dt,t){','  function renderWorld(dt,t){if(window.hitchBench)return;')
if variant=='backward':
    f=dest/'street-restarts.cjs'
    f.write_text(f.read_text().replace('KeyW','KeyS'))
