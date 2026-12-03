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
elif mode == "instruments":
    css=".budget-street .radar,.budget-street .vehicle,.budget-street #context{will-change:transform}"
elif mode == "keep-hud":
    css="""
.budget-street #hud{will-change:opacity}
.budget-street #hud[hidden]{display:block!important;opacity:0;visibility:hidden}
"""
elif mode in ("software-canvas","software-layer"):
    file=Path("street-raster.js")
    source=file.read_text()
    a='if(softwareDisplay&&canvas.id==="streetRaster"&&typeof canvas.transferControlToOffscreen==="function"){'
    assert source.count(a)==1
    source=source.replace(a,'if(this.displaySurface){this.ctx=canvas.getContext("2d",contextOptions);}\n      if(!this.ctx&&'+a[3:])
    if mode=="software-layer":
        source=source.replace('style.transformOrigin="0 0";style.willChange="transform";','style.transformOrigin="0 0";')
    file.write_text(source)
    css=""
else:
    assert mode == "released"
    css=""
if css:
    with Path("style.css").open("a") as out:
        out.write("\n"+css+"\n")
