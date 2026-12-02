"""Apply one rendering candidate to an isolated benchmark checkout."""
from pathlib import Path
import sys

variant, = sys.argv[1:]
if variant in ("intrinsic","pertexture"):
    path=Path("street-raster.js")
    source=path.read_text()
    if variant=="intrinsic":
        old="      this.focal=basis.f*height*.5;"
        assert source.count(old)==1
        source=source.replace(old,"""      if(this.canvas.id==="streetRaster" && (this.displayWidth!==innerWidth || this.displayHeight!==innerHeight || this.nativeWidth!==width || this.nativeHeight!==height)){
          this.displayWidth=innerWidth;this.displayHeight=innerHeight;this.nativeWidth=width;this.nativeHeight=height;
          this.canvas.style.transform="scale("+innerWidth/width+","+innerHeight/height+")";
        }
"""+old)
        with Path("style.css").open("a",encoding="utf-8") as css:
            css.write("""
.budget-street #streetRaster { width:auto;height:auto;inset:auto;left:0;top:0;transform-origin:0 0;will-change:transform; }
""")
    else:
        start=source.index("      gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());")
        end=source.index("    }\n    present(image){",start)
        setup=source[start:end].replace("gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());","gl.bindTexture(gl.TEXTURE_2D,texture);")
        source=source[:start]+"""      this.textures=[gl.createTexture(),gl.createTexture()];this.next=0;
      for(const texture of this.textures){
"""+setup+"      }\n"+source[end:]
        old="      if(w!==this.width||h!==this.height){"
        assert source.count(old)==1
        source=source.replace(old,"""      const slot=this.next;this.next=1-slot;
      gl.bindTexture(gl.TEXTURE_2D,this.textures[slot]);
      this.sizes??=[{w:0,h:0},{w:0,h:0}];
      const size=this.sizes[slot];
      if(w!==size.w||h!==size.h){
        size.w=w;size.h=h;""")
    path.write_text(source)
else:
    assert variant in ("bitmap", "offscreen")
    path=Path("street-raster.js")
    source=path.read_text()
    start=source.index('      if(canvas.id==="streetRaster"){')
    if variant == "bitmap":
        surface="""      if(canvas.id==="streetRaster" && typeof OffscreenCanvas==="function"){
        const scratch=new OffscreenCanvas(1,1);
        const context=scratch.getContext("2d",{alpha:false,willReadFrequently:true});
        const output=scratch.transferToImageBitmap && context && canvas.getContext("bitmaprenderer",{alpha:false});
        if(output){
          this.presenter={present(image){
            if(scratch.width!==image.width || scratch.height!==image.height){scratch.width=image.width;scratch.height=image.height;}
            context.putImageData(image,0,0);
            output.transferFromImageBitmap(scratch.transferToImageBitmap());
          }};
        }
      }
"""
    else:
        surface="""      if(canvas.id==="streetRaster" && canvas.transferControlToOffscreen){
        const output=canvas.transferControlToOffscreen();
        const context=output.getContext("2d",{alpha:false,willReadFrequently:true});
        this.presenter={present(image){
          if(output.width!==image.width || output.height!==image.height){output.width=image.width;output.height=image.height;}
          context.putImageData(image,0,0);
        }};
        this.output=output;
      }
"""
        old='canvas.width=this.width=width;canvas.height=this.height=height;'
        assert source.count(old)==1
        source=source.replace(old,'this.width=width;this.height=height;if(!this.output){canvas.width=width;canvas.height=height;}')
    source=source[:start]+surface+source[start:].replace('if(canvas.id==="streetRaster"){',
                              'if(!this.presenter && canvas.id==="streetRaster"){',1)
    path.write_text(source)
