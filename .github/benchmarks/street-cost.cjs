// Independent samples from the same camera. Omitting commands here measures the
// cost of individual render passes without changing traffic or gameplay time.
module.exports=async({js,send,waitFor})=>{
  await js(`window.cost={stage:'warm',group:'other',frames:0,rows:{},enabled:false};
    const proto=BayView.prototype,begin=proto.begin,step=BayRescue.Service.prototype.step;
    BayRescue.Service.prototype.step=function(dt,e){cost.hero=e.hero;return step.apply(this,arguments)};
    cost.skip=(count,calls=1)=>{
      if(!cost.enabled)return false;
      const name=cost.group,row=cost.rows[name]??=[0,0];row[0]+=calls;row[1]+=count/3;
      return cost.stage==='no GPU'||cost.stage==='no city'&&name==='city'||cost.stage==='no water'&&name==='bay-water'||
        cost.stage==='no batch'&&name==='batch'||cost.stage==='no individual'&&!['city','bay-water','batch'].includes(name);
    };
    proto.begin=function(){
      if(cost.v!==this&&this.multiDraw){
        const ext=this.multiDraw;
        for(const method of ['multiDrawElementsWEBGL','multiDrawArraysWEBGL']){
          const base=ext[method],el=method==='multiDrawElementsWEBGL';
          ext[method]=function(...args){
            const counts=args[el?1:3],start=args[el?2:4],n=args.at(-1);let vertices=0;
            for(let i=0;i<n;i++)vertices+=counts[start+i];
            if(!cost.skip(vertices))return base.apply(this,args);
          };
        }
      }
      cost.v=this;return begin.apply(this,arguments);
    };
    const shape=proto.draw,street=proto.drawStreetList;
    proto.drawStreetList=function(a){const old=cost.group;cost.group='batch';try{return street.apply(this,arguments)}finally{cost.group=old}};
    proto.draw=function(name){const old=cost.group;cost.group=name;try{return shape.apply(this,arguments)}finally{cost.group=old}};
    for(const method of ['drawArrays','drawElements']){
      const gl=WebGLRenderingContext.prototype,base=gl[method];
      gl[method]=function(...args){
        if(cost.skip(args[method==='drawArrays'?2:1]))return;
        return base.apply(this,args);
      };
    }
    const sky=BaySky.prototype.draw;BaySky.prototype.draw=function(){if(cost.stage!=='no sky')return sky.apply(this,arguments)};
    document.getElementById('play').click();true`);
  await waitFor("cost.v&&cost.hero");
  await js(`Object.assign(cost.hero,{x:162.8,z:-24,yaw:0});
    cost.measure=async function(stage,millis){
      this.stage=stage;this.enabled=true;
      await new Promise(done=>setTimeout(done,500));this.rows={};
      const start=performance.now(),gaps=[];let last=null;
      await new Promise(done=>requestAnimationFrame(function sample(t){
        if(last!==null)gaps.push(t-last);last=t;if(t-start<millis)requestAnimationFrame(sample);else done();
      }));
      this.enabled=false;gaps.sort((a,b)=>a-b);
      const top=Object.entries(this.rows).sort((a,b)=>b[1][1]-a[1][1]).slice(0,15).map(([n,r])=>[n,Math.round(r[0]/gaps.length),Math.round(r[1]/gaps.length)]);
      return {stage,frames:gaps.length,mean:Math.round(gaps.reduce((s,v)=>s+v,0)/gaps.length),p95:Math.round(gaps[Math.ceil(gaps.length*.95)-1]),top,
        scale:this.v.scale,w:this.v.canvas.width,h:this.v.canvas.height};
    };true`);
  await waitFor("cost.v.scale<=.46&&cost.v.streetBatch",35000);
  await js(`const b=cost.v.streetBatch,append=b.append,idx=b.writeIndices;
    cost.shapes={};
    b.append=function(item){cost.part=item[0];return append.apply(this,arguments);};
    b.writeIndices=function(indices,start,at,count){
      const name=cost.part?.split(/[#/]/)[0];if(name&&cost.enabled)cost.shapes[name]=(cost.shapes[name]||0)+count/3;
      return idx.apply(this,arguments);
    };true`);
  await send("Profiler.enable");await send("Profiler.start");
  for(const stage of ["full","no GPU","full"]){
    const {result,exceptionDetails}=await send("Runtime.evaluate",{expression:"cost.measure("+JSON.stringify(stage)+",4000)",awaitPromise:true,returnByValue:true});
    if(exceptionDetails)throw Error(exceptionDetails.text);
    console.log("PERF street cost",JSON.stringify(result.value));
  }
  const {profile}=await send("Profiler.stop"),nodes=new Map(profile.nodes.map(n=>[n.id,n])),time=new Map();
  profile.samples.forEach((id,i)=>time.set(id,(time.get(id)||0)+profile.timeDeltas[i]));
  const costs=[...time].sort((a,b)=>b[1]-a[1]).slice(0,25).map(([id,t])=>[nodes.get(id).callFrame.functionName,nodes.get(id).callFrame.lineNumber+1,Math.round(t/1000)]);
  console.log("PERF CPU milliseconds",JSON.stringify(costs));
  console.log("PERF submitted meshes",JSON.stringify(Object.entries(await js("cost.shapes")).sort((a,b)=>b[1]-a[1]).slice(0,42)));
};
