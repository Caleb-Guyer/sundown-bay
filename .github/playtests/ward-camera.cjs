// Installed inside the remote Street renderer before Play. Sample the finished scene
// in the same animation callback as begin(), before WebGL clears its drawing buffer.
module.exports=function observeWardCamera(initialPhase){
  const probe=q.wardCamera={phase:initialPhase,frames:[]};
  const sample=document.createElement("canvas");sample.width=64;sample.height=36;
  const ctx=sample.getContext("2d",{willReadFrequently:true});ctx.imageSmoothingEnabled=false;
  const original=BayView.prototype.begin;
  BayView.prototype.begin=function(eye,...args){
    const result=original.call(this,eye,...args),phase=probe.phase;
    if(!phase||probe.frames.length>=12||Math.hypot(eye.x+102.2,eye.z-44.9)>9)return result;
    queueMicrotask(()=>{
      if(probe.phase!==phase||probe.frames.length>=12)return;
      const surface=document.getElementById(this.rasterActive?"streetRaster":"world");
      const w=surface.width,h=surface.height;
      ctx.drawImage(surface,w*.12,h*.16,w*.76,h*.67,0,0,64,36);
      const pixels=ctx.getImageData(0,0,64,36).data,tones=new Map();
      for(let i=0;i<pixels.length;i+=4){
        const rgb=(pixels[i]>>4)*256+(pixels[i+1]>>4)*16+(pixels[i+2]>>4);
        tones.set(rgb,(tones.get(rgb)||0)+1);
      }
      const largest=[...tones.values()].sort((a,b)=>b-a).slice(0,3);
      let signContrast=0;
      if(phase==="door"){
        const ends=[this.project(-99.795,6.88,44.36),this.project(-99.795,6.60,45.44)];
        if(ends.every(p=>p&&p.x>=0&&p.y>=0&&p.x<innerWidth&&p.y<innerHeight)){
          const [a,b]=ends;
          ctx.drawImage(surface,Math.min(a.x,b.x)*w/innerWidth,Math.min(a.y,b.y)*h/innerHeight,
            Math.abs(a.x-b.x)*w/innerWidth,Math.abs(a.y-b.y)*h/innerHeight,0,0,36,12);
          const sign=ctx.getImageData(0,0,36,12).data,brightness=[];
          for(let i=0;i<sign.length;i+=4)brightness.push((sign[i]+2*sign[i+1]+sign[i+2])/4);
          brightness.sort((a,b)=>a-b);
          signContrast=brightness[Math.floor(brightness.length*.94)]-brightness[Math.floor(brightness.length*.1)];
        }
      }
      probe.frames.push({ms:Math.round(performance.now()),colors:tones.size,
        dominant:largest.reduce((a,b)=>a+b,0)/(64*36),
        signContrast});
    });
    return result;
  };
};
