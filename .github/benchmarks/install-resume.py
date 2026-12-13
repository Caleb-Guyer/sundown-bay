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
