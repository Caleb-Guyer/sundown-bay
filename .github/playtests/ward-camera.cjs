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
      let signInFrame=false,signContrast=0;
      if(phase==="door"){
        // The lettering itself is 27 cells across and five high, each 0.05 m.
        const corners=[];
        for(const dz of [-.675,.675])for(const dy of [-.125,.125])corners.push(this.project(-99.795,6.74+dy,44.9+dz));
        if(corners.every(Boolean)){
          const xs=corners.map(p=>p.x),ys=corners.map(p=>p.y);
          const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),b=Math.max(...ys);
          const x=Math.max(0,l),y=Math.max(0,t),cw=Math.max(0,Math.min(innerWidth,r)-x),ch=Math.max(0,Math.min(innerHeight,b)-y);
          signInFrame=cw>=(r-l)*.96&&ch>=(b-t)*.96&&cw>8&&ch>3;
          if(signInFrame){
            ctx.drawImage(surface,x*w/innerWidth,y*h/innerHeight,cw*w/innerWidth,ch*h/innerHeight,0,0,60,12);
            const sign=ctx.getImageData(0,0,60,12).data,thirds=[[],[],[]];
            for(let i=0;i<sign.length;i+=4)thirds[Math.floor((i/4%60)/20)].push((sign[i]+2*sign[i+1]+sign[i+2])/4);
            signContrast=Math.min(...thirds.map(values=>{
              values.sort((a,b)=>a-b);return values[Math.floor(values.length*.94)]-values[Math.floor(values.length*.1)];
            }));
          }
        }
      }
      probe.frames.push({ms:Math.round(performance.now()),colors:tones.size,
        dominant:largest.reduce((a,b)=>a+b,0)/(64*36),
        eye:[eye.x,eye.y,eye.z,eye.yaw,eye.pitch].map(n=>Math.round(n*100)/100),
        player:q.h&&[q.h.x,q.h.y,q.h.z].map(n=>Math.round(n*100)/100),
        facingDoor:Math.cos(eye.yaw-Math.PI/2)>.94,signInFrame,signContrast});
    });
    return result;
  };
};
