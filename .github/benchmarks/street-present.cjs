// Compare actual presentation backends on one camera before the measured route.
module.exports=async function comparePresentation(){
  const view=streetProbe.view,raster=view.raster,surface=raster.canvas,gl=view.gl;
  const vertex=gl.createShader(gl.VERTEX_SHADER),fragment=gl.createShader(gl.FRAGMENT_SHADER);
  gl.shaderSource(vertex,"attribute vec2 a;varying vec2 uv;void main(){uv=vec2(a.x,-a.y)*.5+.5;gl_Position=vec4(a,0.,1.);}");
  gl.shaderSource(fragment,"precision mediump float;varying vec2 uv;uniform sampler2D source;void main(){gl_FragColor=texture2D(source,uv);}");
  gl.compileShader(vertex);gl.compileShader(fragment);const program=gl.createProgram();
  gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.bindAttribLocation(program,view.pos,"a");gl.linkProgram(program);
  const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const tex=gl.createTexture(),sample=gl.getUniformLocation(program,"source");
  gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,tex);
  for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.NEAREST);
  for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
  let w=0,h=0;
  function blit(){
    gl.useProgram(program);gl.disable(gl.DEPTH_TEST);gl.disable(gl.SCISSOR_TEST);
    gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,tex);
    if(raster.width!==w||raster.height!==h){
      view.canvas.width=w=raster.width;view.canvas.height=h=raster.height;
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    }
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,raster.image.data);
    gl.uniform1i(sample,5);gl.viewport(0,0,w,h);gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    gl.vertexAttribPointer(view.pos,2,gl.FLOAT,false,0,0);gl.drawArrays(gl.TRIANGLES,0,3);
    gl.useProgram(view.program);gl.activeTexture(gl.TEXTURE0);gl.enable(gl.DEPTH_TEST);view.bound=null;
  }
  const present=raster.present,canvas=document.createElement("canvas"),results={};
  canvas.setAttribute("style","position:absolute;inset:0;width:100%;height:100%;pointer-events:none");
  surface.after(canvas);const ctx=canvas.getContext("2d",{willReadFrequently:true,alpha:false});
  try{
    for(const kind of ["bitmap","direct","transform","gl","bitmap again"]){
      const plain=kind==="direct"||kind==="transform",native=kind==="gl";
      canvas.hidden=!plain;surface.style.visibility=plain||native?"hidden":"";
      view.canvas.style.opacity=native?"1":"";
      raster.present=native?blit:plain?function(){
        if(canvas.width!==this.width||canvas.height!==this.height){canvas.width=this.width;canvas.height=this.height;}
        if(kind==="transform"){
          canvas.style.width=this.width+"px";canvas.style.height=this.height+"px";canvas.style.transformOrigin="0 0";
          canvas.style.willChange="transform";canvas.style.transform="scale("+innerWidth/this.width+","+innerHeight/this.height+")";
        }
        ctx.putImageData(this.image,0,0);
      }:present;
      const start=performance.now();let frames=0;
      await new Promise(done=>requestAnimationFrame(function sample(t){frames++;if(t-start<1800)requestAnimationFrame(sample);else done();}));
      results[kind]=Math.round(frames*1000/(performance.now()-start)*10)/10;
    }
  }finally{
    raster.present=present;surface.style.visibility="";view.canvas.style.opacity="";canvas.remove();
    gl.deleteTexture(tex);gl.deleteBuffer(buf);gl.deleteShader(vertex);gl.deleteShader(fragment);gl.deleteProgram(program);
    gl.useProgram(view.program);gl.activeTexture(gl.TEXTURE0);gl.enable(gl.DEPTH_TEST);view.bound=null;
  }
  streetProbe.backends=results;
};
