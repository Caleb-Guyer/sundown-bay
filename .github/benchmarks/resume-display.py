from pathlib import Path
import sys

mode = sys.argv[1]
if mode in ("opaque-bitmap", "synchronized-layer", "transfer-write", "native-texture"):
    file=Path("street-raster.js")
    source=file.read_text()
    guard='if(this.displaySurface&&typeof canvas.transferControlToOffscreen==="function"){'
    assert source.count(guard)==1
    if mode == "synchronized-layer":
        source=source.replace(guard,'if(this.displaySurface)this.ctx=canvas.getContext("2d",contextOptions);\n      '+guard.replace('if(this.displaySurface','if(!this.ctx&&this.displaySurface'))
    elif mode == "transfer-write":
        source=source.replace('output.getContext("2d",{...contextOptions,desynchronized:true})','output.getContext("2d",{alpha:false,desynchronized:true})')
    elif mode == "native-texture":
        source=source.replace(guard,'if(false){').replace('if(this.displaySurface&&!this.ctx)this.ctx=canvas.getContext("2d",contextOptions);','')
    else:
        source=source.replace(guard,'''if(this.displaySurface){
          const bitmap=canvas.getContext("bitmaprenderer",{alpha:false});
          if(bitmap){
            const scratch=new OffscreenCanvas(1,1);
            this.ctx=scratch.getContext("2d",contextOptions);
            this.bitmapSurface={bitmap,scratch};
          }
        }
        '''+guard.replace('if(this.displaySurface','if(!this.ctx&&this.displaySurface'))
        source=source.replace('this.width=width;this.height=height;canvas.bayFrameAspect=width/height;',
          'if(this.bitmapSurface){this.bitmapSurface.scratch.width=width;this.bitmapSurface.scratch.height=height;}\n        this.width=width;this.height=height;canvas.bayFrameAspect=width/height;')
        source=source.replace('else this.ctx.putImageData(this.image,0,0);',
          'else{this.ctx.putImageData(this.image,0,0);if(this.bitmapSurface)this.bitmapSurface.bitmap.transferFromImageBitmap(this.bitmapSurface.scratch.transferToImageBitmap());}')
    file.write_text(source)
    css=""
elif mode == "layout":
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
