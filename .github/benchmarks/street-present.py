"""Compare presentation policies against the same unmodified frame checks."""
import sys
from pathlib import Path
root=Path(__file__).resolve().parents[2]
variant=sys.argv[1]
def change(name,old,new):
    f=root/name
    s=f.read_text()
    assert old in s
    f.write_text(s.replace(old,new))
if variant=="original": sys.exit()
change("style.css",":not(:has(> #shade.rest-shade:not([hidden])))", ':not(:has(> #panel.city-menu:not([hidden]) .pause-shell[data-tab="pause"]))')
if variant in ("simple","inline"):
    change("style.css","transform-origin:center;will-change:transform;contain:paint","transform-origin:center")
if variant=="normal":
    change("street-raster.js","{...contextOptions,desynchronized:true}","contextOptions")
if variant=="inline":
    change("street-raster.js",'this.displaySurface&&typeof canvas.transferControlToOffscreen','false&&typeof canvas.transferControlToOffscreen')
    change("street-raster.js",'if(!inset&&this.displaySurface&&','if(false&&')
if variant=="regions":
    with (root/'style.css').open('a') as f:
        f.write('\n.budget-street #hud>:is(.account,.location,.vehicle,.shortcuts,#context,#objective,#miniButton){will-change:transform}\n')
if variant=="initial":
    change("game.js","      recallStreetFit();","      if(smallDevice)applyStreetFit(.70,false);\n      recallStreetFit();")
if variant=="layers":
    with (root/'style.css').open('a') as f:
        f.write('\n.budget-street #shade:not([hidden]),.budget-street #panel.city-menu:not([hidden]){will-change:transform;contain:paint}\n')
    change("street-raster.js",'if(!inset&&this.displaySurface&&','if(false&&')
