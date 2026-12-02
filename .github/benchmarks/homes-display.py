"""Apply one rendering candidate to an isolated benchmark checkout."""
from pathlib import Path
import sys

variant, = sys.argv[1:]
if variant == "isolated":
    with Path("style.css").open("a", encoding="utf-8") as css:
        css.write("""
.budget-street #streetRaster { will-change:transform; contain:strict; }
.budget-street #hud { contain:layout style; }
.budget-street .radar { will-change:transform; }
""")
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
