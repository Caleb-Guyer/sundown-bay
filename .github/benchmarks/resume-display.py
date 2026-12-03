from pathlib import Path
import sys

mode = sys.argv[1]
if mode == "layout":
    css = """
@media(min-width:1000px) and (min-height:500px){
  #game.budget-street.street-fitted:has(#world:not([hidden])) #sceneFrame{will-change:auto}
  #game.budget-street.street-fitted:has(#world:not([hidden])):not(.in-chapter) #sceneFrame{
    transform:none;zoom:var(--street-fit);width:calc(100% * var(--street-fit));height:calc(100% * var(--street-fit));margin:auto;contain:layout;
  }
}
"""
elif mode == "hardware":
    file=Path("render.js")
    source=file.read_text()
    a='this.gl=canvas.getContext("webgl",{alpha:true,depth:true,stencil:true,antialias:false,'
    assert source.count(a)==1
    file.write_text(source.replace(a, a+'failIfMajorPerformanceCaveat:smallDevice,'))
    css=""
elif mode == "hud":
    css=".budget-street #hud { will-change:transform }"
else:
    assert mode == "released"
    css=""
if css:
    with Path("style.css").open("a") as out:
        out.write("\n"+css+"\n")
