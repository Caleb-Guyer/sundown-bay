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
if variant=="warm":
    with (root/'style.css').open('a') as f:
        f.write('\n#game.budget-street:has(> #shade.rest-shade:not([hidden])) #hud[hidden]{display:block!important;visibility:hidden;pointer-events:none}\n')
if variant.startswith("focus"):
    change("game.js","      recallStreetFit();","      if(smallDevice)applyStreetFit(.70,false);\n      recallStreetFit();")
if variant=="frame":
    change("style.css","#game.budget-street.street-fitted:has(#world:not([hidden])) #sceneFrame{","#game.budget-street #sceneFrame{")
