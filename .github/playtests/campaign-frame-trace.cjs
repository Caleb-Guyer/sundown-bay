// Installed only by the hosted private-GPU campaign test. All clocks belong
// to the measured browser, including the callback after the game paints.
module.exports=function campaignFrameTrace(){
  const rows=[];
  let current=null;
  const frame=BayFrameCheck.prototype.frame;
  BayFrameCheck.prototype.frame=function(stamp,position,...size){
    if(this.run?.id==="Street walk"){
      current={stamp,start:performance.now(),x:Math.round(position.x),z:Math.round(position.z),
        fit:recQA.view?.frameFit||1};
      rows.push(current);
    }else current=null;
    return frame.call(this,stamp,position,...size);
  };
  const begin=BayView.prototype.begin;
  BayView.prototype.begin=function(...args){
    if(current&&!current.begin)current.begin=performance.now();
    return begin.apply(this,args);
  };
  const present=BayStreetRaster.prototype.present;
  BayStreetRaster.prototype.present=function(){
    const isWorld=current&&this===recQA.view?.streetRaster;
    if(isWorld)current.upload=performance.now();
    present.call(this);
    if(isWorld)current.present=performance.now();
  };
  function afterTick(stamp){
    if(current?.stamp===stamp)current.end=performance.now();
    requestAnimationFrame(afterTick);
  }
  requestAnimationFrame(afterTick);
  window.campaignFrameSummary=()=>{
    let low=Infinity,index=0,stop=0;
    for(let left=0;left<rows.length&&rows[left].stamp+1000<=rows.at(-1).stamp;left++){
      while(stop+1<rows.length&&rows[stop+1].stamp<=rows[left].stamp+1000)stop++;
      if(stop-left<low){low=stop-left;index=left;}
    }
    const frames=rows.slice(0,-1).map((a,i)=>{
      const b=rows[i+1],ms=(n)=>Number.isFinite(n)?Math.round(n*10)/10:null;
      return {at:ms(a.stamp-rows[0].stamp),x:a.x,z:a.z,fit:a.fit,gap:ms(b.stamp-a.stamp),
        input:ms(a.begin-a.start),world:ms(a.upload-a.begin),upload:ms(a.present-a.upload),
        hud:ms(a.end-a.present),main:ms(a.end-a.start),idle:ms(b.start-a.end),callbackDelay:ms(a.start-a.stamp)};
    });
    // Include the interval that crosses the far edge of the weakest second.
    const weakest=frames.slice(index,index+low+1),worst=(list,key)=>list.reduce((a,b)=>b[key]>a[key]?b:a);
    return {frames:frames.length,low,weakStart:weakest[0]?.at,weakest,
      longestGap:worst(frames,"gap"),longestGame:worst(frames,"main")};
  };
};
