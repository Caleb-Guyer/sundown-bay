/* Time animation frames during active gameplay. */
(() => {
  const key="sundownBay.frameCheck.v1";
  const rendererNames=new WeakMap();
  class FrameCheck {
    constructor(){
      this.run=null;this.records={};
      try{const rows=JSON.parse(localStorage.getItem(key)||"{}");
        for(const id of ["Street drive","Street walk","Overhead drive","Overhead walk"]){
          const r=rows?.[id];if(r&&[r.median,r.p95,r.fps,r.metres,r.width,r.height,r.frames].every(Number.isFinite)&&r.frames>0)this.records[id]=r;
        }
      }catch{}
    }
    static device(gl,agent){
      const platform=/CrOS/.test(agent)?"ChromeOS":/Android/.test(agent)?"Android":/iPhone|iPad/.test(agent)?"iOS":
        /Windows/.test(agent)?"Windows":/Mac OS/.test(agent)?"macOS":/Linux/.test(agent)?"Linux":"Browser";
      let renderer=gl?"WebGL":"Canvas 2D";
      if(gl)try{
        if(rendererNames.has(gl))return platform+" · "+rendererNames.get(gl);
        const info=gl.getExtension("WEBGL_debug_renderer_info");
        const driver=info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL);
        if(driver){
          const name=driver.match(/SwiftShader|llvmpipe|softpipe/i)?.[0]||driver.match(/^ANGLE \([^,]+, ([^,]+)/)?.[1]||driver;
          renderer+=" · "+name.slice(0,100);
        }
        rendererNames.set(gl,renderer);
        gl.canvas?.addEventListener("webglcontextrestored",()=>rendererNames.delete(gl),{once:true});
      }catch{}
      return platform+" · "+renderer;
    }
    start(id,device="",profile){this.run={id,device,profile,samples:[],positions:[],ms:0,metres:0,last:null,x:0,z:0,
      longest:null,tickStart:null,drawEnd:null};}
    suspend(){
      if(this.run){this.run.last=null;this.run.drawEnd=null;this.run.tickStart=null;}
    }
    sceneDrawn(end,path,surface,fit,viewportW,viewportH){
      const r=this.run;if(!r||r.tickStart==null)return;
      r.drawEnd=end;r.path=path;r.width=surface.width;r.height=surface.height;
      r.fit=fit;r.viewportW=viewportW;r.viewportH=viewportH;
    }
    frame(now,p,width,height,tickStart){
      const r=this.run;if(!r)return;
      if(r.last!==null&&now>r.last){
        const dt=now-r.last;
        if(!r.longest||dt>r.longest.ms){
          const longest=r.longest={ms:dt,atMs:r.ms};
          if(r.drawEnd!=null&&tickStart>=r.drawEnd&&r.drawEnd>=r.tickStart){
            longest.gameMs=r.drawEnd-r.tickStart;longest.afterDrawMs=tickStart-r.drawEnd;
            longest.path=r.path;longest.width=r.width;longest.height=r.height;longest.fit=r.fit;
            longest.viewportW=r.viewportW;longest.viewportH=r.viewportH;
          }
        }
        r.samples.push(dt);r.positions.push(r.x,r.z);r.ms+=dt;r.metres+=Math.hypot(p.x-r.x,p.z-r.z);
      }
      r.last=now;r.x=p.x;r.z=p.z;r.tickStart=tickStart;r.drawEnd=null;
      if(r.ms<60000)return;
      const seconds=new Uint32Array(60),ends=new Float64Array(r.samples.length+1);let elapsed=0,longFrames=0;
      for(let i=0;i<r.samples.length;i++){
        const dt=r.samples[i];
        if(dt>33.4)longFrames++;
        elapsed+=dt;ends[i+1]=elapsed;const second=Math.ceil(elapsed/1000)-1;
        if(second<60)seconds[second]++;
      }
      // A hitch can straddle two clock seconds. Count completions in each full
      // moving second, advancing the left edge when a frame falls out of it.
      let slowestRollingSecond=Infinity,weakestStart=0,right=0;
      for(let left=0;ends[left]+1000<=elapsed;left++){
        const limit=ends[left]+1000;
        while(right+1<ends.length&&ends[right+1]<=limit)right++;
        if(right-left<slowestRollingSecond){slowestRollingSecond=right-left;weakestStart=left;}
      }
      const values=r.samples.sort((a,b)=>a-b),at=q=>values[Math.ceil(values.length*q)-1];
      const result={fps:Math.round(values.length*10000/r.ms)/10,averageMs:r.ms/values.length,median:at(.5),p95:at(.95),
        worstMs:values[values.length-1],longFrames,
        slowestSecond:Math.min(...seconds),slowestRollingSecond,
        weakest:{ms:Math.round(ends[weakestStart]),x:r.positions[2*weakestStart],z:r.positions[2*weakestStart+1]},
        device:r.device,profile:r.profile,longest:r.longest,frames:values.length,seconds:r.ms/1000,metres:Math.round(r.metres),width,height};
      this.records[r.id]=result;this.run=null;
      try{localStorage.setItem(key,JSON.stringify(this.records));}catch{}
      return result;
    }
    describe(r,place){return r.fps+" FPS average · "+r.median.toFixed(1)+" ms median · "+r.p95.toFixed(1)+" ms at the 95th percentile · "+
      (Number.isFinite(r.slowestRollingSecond)?r.slowestRollingSecond+" frames in the slowest rolling second"+
       (place&&Number.isFinite(r.weakest?.ms)?" ("+(r.weakest.ms/1000).toFixed(1)+" s, "+place+")":"")+" · ":
       Number.isFinite(r.slowestSecond)?r.slowestSecond+" frames in the slowest clock second · ":"")+
      r.metres+" m · "+r.width+" × "+r.height+(r.device?" · "+r.device:"");}
  }
  window.BayFrameCheck=FrameCheck;
})();
