const assert=require("node:assert/strict");
module.exports=async function streetRestarts({js,tap,waitFor},mode=require("node:fs").readFileSync(__dirname+"/resume-mode","utf8").trim()){
  const delay=ms=>new Promise(r=>setTimeout(r,ms));
  const build=mode;
  await js(`
    const rp={runs:[]},resumePanel=document.getElementById('panel');
    function collect(){
      if(!rp.armed)return;
      rp.armed=false;
      rp.active={start:performance.now(),h:[v.x,v.z],ticks:[],wall:[],radar:[]};
      rp.runs.push(rp.active);
    }
    addEventListener('keydown',e=>{if(e.code==='Escape')collect();},true);
    addEventListener('click',e=>{if(e.target.closest('.resume-game,#start-frame-check'))collect();},true);
    const pen=document.getElementById('mini').getContext('2d'),image=pen.drawImage;
    pen.drawImage=function(page,...args){
      const a=rp.active;
      if(a&&page.width===639&&page.height===532)a.radar.push(Math.round(performance.now()-a.start));
      return image.call(this,page,...args);
    };
    const submit=BayStreetRaster.prototype.present;
    BayStreetRaster.prototype.present=function(...args){
      const value=submit.apply(this,args),a=rp.active;
      if(a&&resumePanel.hidden&&this.displaySurface){
        const t=performance.now()-a.start;
        a.ticks.push(document.timeline.currentTime-a.start);a.wall.push(t);
        if(a.wall.length===1)requestAnimationFrame(()=>a.next=performance.now()-a.start);
        if(t>=2100+(a.press||0)){
          dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW'}));
          a.metres=Math.hypot(v.x-a.h[0],v.z-a.h[1]);rp.active=null;
        }
      }
      return value;
    };
    true`);
  const modes=[['pause','button'].includes(mode)?mode:'settings','pause','button','pause'];
  for(const [i,m] of modes.entries()){
    if(i){
      await js("BayDriving.settle(v);true");
      await waitFor("stageDrive(pair.map,v)",12000);
    }
    if(i)await delay(600);
    await tap("Escape");await waitFor("!resumePanel.hidden");
    if(i)await delay(850);
    await js("rp.armed=true;true");
    if(m==="pause")await tap("Escape");
    else if(m==="button")await js("document.querySelector('.resume-game').click()");
    else await require("../playtests/frame-check.cjs")({js,waitFor});
    await waitFor("resumePanel.hidden&&!rp.armed",5000);
    if(mode==="coast"&&!i)await delay(1250);
    await js("rp.active.press=Math.round(performance.now()-rp.active.start);dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'}));true");
    await waitFor("!rp.active",7000);
    const a=await js("rp.runs.at(-1)");
    const gaps=arr=>arr.slice(1).map((v,j)=>[Math.round(v-arr[j]),Math.round(arr[j])]).sort((a,b)=>b[0]-a[0]);
    const peak=gaps(a.ticks),cross=a.radar[0];
    const around=peak.find(([len,start])=>start+len>=cross-60&&start<=cross+300);
    console.log("PERF resume",mode,i,m,JSON.stringify({build,first:Math.round(a.wall[0]),press:a.press,next:Math.round(a.next),metres:+a.metres.toFixed(1),n:a.wall.length,cross,around,worst:peak.slice(0,3),wall:gaps(a.wall)[0]}));
    assert(a.wall.length>10&&a.metres>2);
  }
};
module.exports.prepare=async js=>{
 const mode=require("node:fs").readFileSync(__dirname+"/resume-mode","utf8").trim();
 const css={
  retain:'#game > #hud[hidden]{display:block!important;opacity:0;will-change:opacity}#hud{will-change:opacity}',
  light:'#game #hud *{box-shadow:none!important;filter:none!important;text-shadow:none!important;backdrop-filter:none!important;will-change:auto!important}',
  simple:'#game #hud *{will-change:auto!important}',
  headless:'#game #hud,#game #sceneIndicators{visibility:hidden!important}',
  compact:'#sceneFrame{transform:scale(.7)!important}',
  plain:'#game #streetRaster{opacity:0!important}',
  noMenu:'#game #panel,#game #shade,#game #chapterFilm{opacity:0!important}',
 }[mode]||'';
 await js('const trialStyle=document.createElement("style");trialStyle.textContent='+JSON.stringify(css)+';document.head.append(trialStyle);true');
 if(mode==="software")await js(`for(const obj of [HTMLCanvasElement.prototype,OffscreenCanvas.prototype]){const old=obj.getContext;obj.getContext=function(key,o){return old.call(this,key,key==="2d"?{...o,willReadFrequently:true}:o)}}true`);
};
