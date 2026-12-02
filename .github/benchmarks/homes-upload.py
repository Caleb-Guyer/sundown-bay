"""Apply one display candidate to the same published assets before running the regular route."""
from pathlib import Path
import sys

variant, = sys.argv[1:]
if variant == "stage":
    with Path("style.css").open("a",encoding="utf-8") as css:
        css.write("""
@media(min-width:1000px) and (min-height:500px){
  #game.budget-street.street-fitted:has(#world:not([hidden])):not(.in-chapter) #sceneFrame {
    zoom:var(--street-fit);inset:0;margin:auto;width:100vw;height:100vh;transform:none;will-change:auto;
  }
}
""")
else:
    path=Path("street-raster.js")
    source=path.read_text()
    if variant == "flush":
        statement="gl.drawArrays(gl.TRIANGLES,0,3);"
        assert source.count(statement)==1
        source=source.replace(statement,statement+"gl.flush();")
    else:
        assert variant=="blit"
        anchor="  // Static city triangles"
        source=source.replace(anchor,"""  class BufferPresenter {
    constructor(gl){
      this.gl=gl;
      this.texture=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,this.texture);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
      this.read=gl.createFramebuffer();
    }
    present(image){
      const gl=this.gl,w=image.width,h=image.height;
      if(w!==this.width||h!==this.height){
        this.width=w;this.height=h;
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER,this.read);
        gl.framebufferTexture2D(gl.READ_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.texture,0);
      }
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,image.data);
      gl.blitFramebuffer(0,0,w,h,0,h,w,0,gl.COLOR_BUFFER_BIT,gl.NEAREST);
    }
  }
"""+anchor)
        line='const gl=canvas.getContext("webgl",{alpha:false,antialias:false,depth:false,stencil:false,desynchronized:true,powerPreference:"low-power"});'
        assert source.count(line)==1
        source=source.replace(line,'const options={alpha:false,antialias:false,depth:false,stencil:false,desynchronized:true,powerPreference:"low-power"}; const gl=canvas.getContext("webgl2",options)||canvas.getContext("webgl",options);')
        source=source.replace("this.presenter=new FramePresenter(gl);","this.presenter=gl.blitFramebuffer?new BufferPresenter(gl):new FramePresenter(gl);")
    path.write_text(source)
