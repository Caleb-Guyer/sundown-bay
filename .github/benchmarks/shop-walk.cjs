const assert=require("node:assert/strict");
const frameWindows=require("./frame-windows.cjs");

module.exports=async function shopWalk({js,tap,waitFor,mode,asset}){
  assert.equal(mode,"street");
  await js(`window.shopTiming={};const q=shopTiming,follow=BayCamera.prototype.update,sample=BayFrameCheck.prototype.frame;
    BayCamera.prototype.update=function(cam,subject){q.h=subject;q.rig=this;return follow.apply(this,arguments);};
    BayFrameCheck.prototype.frame=function(t){const r=this.run;
      if(r?.last!=null&&r.ms+t-r.last>=60000)q.rolling=(${frameWindows.toString()})([...r.samples,t-r.last]);
      return sample.apply(this,arguments);};true`);
  await waitFor("q.h&&q.rig");
  await js("Object.assign(q.h,{x:84.25,y:0,z:-94.2,yaw:Math.PI/2});q.rig.reset(q.h,Math.PI/2);true");
  await tap("Escape");await waitFor("!document.querySelector('#panel').hidden");
  await js(`const track=[BaySolsChair.cameraMark,{x:84.25,z:-94.2}];let goal=0,walking=false;
    q.cuts=q.exits=q.frames=0;
    function step(t){
      if(q.stop){if(walking)dispatchEvent(new KeyboardEvent("keyup",{code:"KeyW"}));return;}
      if(document.querySelector("#panel").hidden){
        const p=q.h,dst=track[goal],dx=dst.x-p.x,dz=dst.z-p.z,at=Math.hypot(dx,dz)<.21;
        q.frames++;if(at){if(goal)q.exits++;else q.cuts++;goal=1-goal;}
        const bearing=Math.atan2(dx,dz),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
        const turn=wrap(bearing-q.rig.wantedYaw);
        q.rig.orbit(Math.max(-29,Math.min(29,turn/.00325)),0,t/1000);
        const move=!at&&Math.abs(wrap(bearing-q.rig.yaw))<.065;
        if(move!==walking){dispatchEvent(new KeyboardEvent(move?"keydown":"keyup",{code:"KeyW"}));walking=move;}
      }
      requestAnimationFrame(step);
    }requestAnimationFrame(step);true`);
  await js("Array.from(document.querySelectorAll('#panelBody button')).find(b=>b.innerText.includes('One-minute frame check')).click()");
  const result="JSON.parse(localStorage.getItem('sundownBay.frameCheck.v1')||'{}')['Street walk']";
  try{await waitFor(result,100000);}finally{await js("q.stop=true;true");}
  const row=await js(result),path=await js("({entries:q.cuts,exits:q.exits,rolling:q.rolling,street:!document.querySelector('#streetRaster').hidden})");
  console.log("PERF shop walk",asset,JSON.stringify(row));console.log("PERF shop route",JSON.stringify(path));
  assert(row.seconds>=60&&row.metres>=35&&path.entries>=3&&path.exits>=3&&path.street);
  assert(row.p95<=33.4&&path.rolling.rollingLow>=30,"Shop walk missed the Street budget");
};
