from pathlib import Path
import sys
dest=Path('.github/benchmarks')
mode=sys.argv[1]
(dest/'resume-mode').write_text(mode)
drive=dest/'drive.cjs'
source=drive.read_text()
pause='  await tap("Escape");'
assert source.count(pause)==1
drive.write_text(source.replace(pause,'  return require("./street-restarts.cjs")({js,tap,waitFor});').replace('  await waitFor("Boolean(pair.hero','  await require("./street-restarts.cjs").prepare(js);\n  await waitFor("Boolean(pair.hero'))
if mode=='walk':
    code=Path('baseline-release/.github/benchmarks/chromebook.cjs').read_text()
    code=code[:code.index('  const drive=await require')]+ '  await require("./drive.cjs")(arguments[0]);\n};'
else:
    code='module.exports=c=>require("./drive.cjs")(c);'
(dest/'chromebook.cjs').write_text(code)
