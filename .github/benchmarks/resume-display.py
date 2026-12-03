from pathlib import Path
import sys

mode = sys.argv[1]
if mode in ("pixel-grid","full-grid"):
    file=Path("street-raster.js")
    source=file.read_text()
    first=source.index("const width=inset?.w||")
    end=source.index("\n",first)
    line=source[first:end].replace("const width=","let width=")
    fit="1" if mode=="full-grid" else "(innerWidth>=1000&&innerHeight>=500&&!document.getElementById('game').classList.contains('in-chapter')?(view.frameFit||1):1)"
    line+='''\n      if(!inset&&this.displaySurface){
        const screenScale=FIT*(devicePixelRatio||1),pixelSize=Math.max(1,Math.round(innerWidth*screenScale/width));
        width=Math.max(2,Math.round(innerWidth*screenScale/pixelSize));
        height=Math.max(2,Math.round(innerHeight*screenScale/pixelSize));
      }'''.replace("FIT",fit)
    file.write_text(source[:first]+line+source[end:])
    css=""
    if mode=="full-grid":
        game=Path("game.js")
        game.write_text(game.read_text().replace("this.target===view&&view.softwareDisplay&&view.rasterDisplayed","false&&this.target===view&&view.softwareDisplay&&view.rasterDisplayed"))
elif mode=="still-menu":
    file=Path("game.js")
    source=file.read_text()
    marker="if(panel&&now-lastMenuPaint<(skateProof?120:300))return;"
    assert marker in source
    file.write_text(source.replace("let last=performance.now(),lastIntroPaint=0,lastMenuPaint=0;","let last=performance.now(),lastIntroPaint=0,lastMenuPaint=0,stillScene=null;").replace(marker,'''if((panel==="pause"||panel==="journal")&&!friendDrive.isShared){
      const state=[panel,innerWidth,innerHeight,devicePixelRatio,isTop(),cameraRig.zoom].join("/");
      if(stillScene===state)return;
      stillScene=state;lastMenuPaint=-Infinity;
    }else stillScene=null;
    '''+marker));css=""
elif mode=="stable-hud":
    file=Path("game.js")
    source=file.read_text()
    import re
    a=source.index("function renderWorld(dt,t)")
    b=source.index("function closePanel()",a)
    changed,n=re.subn(r'\$\("([\w-]+)"\)\.hidden=([^;\n=][^;\n]*);',lambda m: m[0] if ".hidden=" in m[2] else 'visibleState($("'+m[1]+'"),'+m[2]+');',source[a:b])
    file.write_text(source[:a]+'function visibleState(el,hidden){const next=!!hidden;if(el.hidden!==next)el.hidden=next;}\n  '+changed+source[b:]);css=""
elif mode in ("sample-coverage","flat-colors","coverage-colors","front-groups"):
    file=Path("street-raster.js")
    source=file.read_text()
    if mode in ("sample-coverage","coverage-colors"):
        before='if(Math.max(ax,bx,cx)<0||Math.min(ax,bx,cx)>=w||Math.max(ay,by,cy)<0||Math.min(ay,by,cy)>=h)return;'
        assert source.count(before)==1
        source=source.replace(before,'''const leftmost=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5));
      const start=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5)),end=Math.min(h,Math.ceil(Math.max(ay,by,cy)-.5));
      if(start>=end||leftmost>=w||leftmost+.5>=Math.max(ax,bx,cx))return;''')
        source=source.replace('const start=Math.max(0,Math.ceil(ay-.5)),end=Math.min(h,Math.ceil(cy-.5)),depth=this.depth,pixels=this.pixels;', 'const depth=this.depth,pixels=this.pixels;')
        source=source.replace('let z=za+(sy-ay)*dzdy','if(right<=left)continue;\n        let z=za+(sy-ay)*dzdy')
    if mode in ("flat-colors","coverage-colors"):
        source=source.replace('for(let j=0;j<indices.length;j+=stride){','let previousRed=NaN,previousGreen,previousBlue,color;\n        for(let j=0;j<indices.length;j+=stride){')
        start=source.index('const v=data[ia+3],material=')
        end=source.index('const opacity=',start)
        source=source[:start]+'''const v=data[ia+3],g=data[ia+4],bl=data[ia+5];
          if(v!==previousRed||g!==previousGreen||bl!==previousBlue){
            previousRed=v;previousGreen=g;previousBlue=bl;
            const material=Math.floor((v+.25)*.5),lamp=material>=4&&material<=6?dark*.50:0;
            color=rgba((v-2*material)*(red+lamp*255)*light+fog*135,g*(green+lamp*220)*light+fog*146,bl*(blue+lamp*165)*light+fog*150);
          }
          '''+source[end:]
    if mode=="front-groups":
        source=source.replace('const packed=!!group.offsets,stride=packed?1:3;', 'const packed=!!group.offsets,stride=packed?1:3,front=!changing&&gap>near;')
        source=source.replace('if(a[2]<=near&&b[2]<=near&&c[2]<=near)','if(!front&&a[2]<=near&&b[2]<=near&&c[2]<=near)')
        source=source.replace('if(a[2]>near&&b[2]>near&&c[2]>near)','if(front||a[2]>near&&b[2]>near&&c[2]>near)')
    file.write_text(source);css=""
elif mode in ("split-scene","split-full"):
    file=Path("street-raster.js")
    source=file.read_text()
    marker='this.displaySurface=softwareDisplay&&canvas.id==="streetRaster"?canvas:null;'
    assert source.count(marker)==1
    file.write_text(source.replace(marker,marker+'\n      if(this.displaySurface){const frame=document.getElementById("sceneFrame");frame.before(canvas);}'))
    css='#game:has(#world[hidden]) > #streetRaster{display:none}\n'
    if mode=="split-scene":
        css+='''
        @media(min-width:1000px) and (min-height:500px){
          #game.budget-street.street-fitted:not(.in-chapter) > #streetRaster{
            left:calc(50% - 50% * var(--street-fit));top:calc(50% - 50% * var(--street-fit));scale:var(--street-fit)
          }
        }
        '''
    else:
        css+='#game.budget-street.street-fitted:has(#world:not([hidden])):not(.in-chapter) #sceneFrame{will-change:auto;transform:none}'
elif mode=="pause-card":
    css='.budget-street .panel[data-screen="pause"]{box-shadow:4px 5px #263d3a}'
elif mode=="scene-plane":
    css='.budget-street #sceneFrame{transform-style:preserve-3d}.budget-street #streetRaster{backface-visibility:hidden}'
elif mode in ("opaque-bitmap", "synchronized-layer", "transfer-write", "native-texture"):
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
