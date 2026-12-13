const assert=require('node:assert/strict');
const mode=require('node:fs').readFileSync(__dirname+'/resume-mode','utf8').trim();
module.exports=async function probe({js,tap,waitFor}){
  const delay=ms=>new Promise(r=>setTimeout(r,ms));
  await js(`
    const rp={mode:'',runs:[],init:performance.now(),base:[v.x,v.z]};
    const panel=document.getElementById('panel');
    function collect(src){
      if(!rp.armed)return;
      rp.armed=false;rp.active={start:performance.now(),src,h:[v.x,v.z],ticks:[],wall:[],cpu:[]};
      rp.runs.push(rp.active);
      if(rp.go)dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'}));
    }
    addEventListener('keydown',e=>{if(e.code==='Escape')collect('key');},true);
    addEventListener('click',e=>{if(e.target.closest('.resume-game,#start-frame-check'))collect('click');},true);
    const paint=BayStreetRaster.prototype.present;
    BayStreetRaster.prototype.present=function(...args){
      const val=paint.apply(this,args);
      const a=rp.active;
      if(a&&!panel.hidden&&this===walkTest.view?.streetRaster){
        const t=performance.now();
        a.ticks.push(document.timeline.currentTime-a.start);a.wall.push(t-a.start);
        a.fit=walkTest.view.frameFit||1;
        if(!a.next&&!a.nextAsked){a.nextAsked=true;requestAnimationFrame(()=>a.next=performance.now()-a.start);}
        if(t-a.start>=2750){
          dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW'}));
          a.metres=Math.hypot(v.x-a.h[0],v.z-a.h[1]);rp.active=null;
        }
      }
      return val;
    };
    if(!window.walkTest)window.walkTest={};
    const baseBegin=BayView.prototype.begin;
    BayView.prototype.begin=function(...args){
      const r=baseBegin.apply(this,args);
      if(this.rasterActive&&this.rasterDisplayed)walkTest.view=this;
      return r;
    };
    true`);
  const modes=['settings','pause','button','settings','pause','button','pause','settings'];
  if(['pause','button','direct'].includes(mode))modes[0]=mode;
  if(mode==='delay')await delay(3200);
  for(let i=0;i<modes.length;i++){
    const m=modes[i];
    if(i){
      await js("BayDriving.settle(v);true");
      await waitFor("stageDrive(pair.map,v)",12000);
    }
    if(m!=='direct'){
      await tap("Escape");await waitFor("!document.getElementById('panel').hidden");
      if(mode==='wait'&&!i)await delay(3000);
      else if(i)await delay(i%2?290:950);
    }
    await js("rp.armed=true;rp.go=false;true");
    if(m==="pause")await tap("Escape");
    else if(m==="button")await js("document.querySelector('.resume-game').click()");
    else if(m==="direct")await js("collect('plain')");
    else await require('../playtests/frame-check.cjs')({js,waitFor});
    await waitFor("panel.hidden&&!rp.armed",5000);
    if(mode==='coast'&&!i)await delay(1250);
    await js("rp.active.press=Math.round(performance.now()-rp.active.start);dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'}));true");
    await waitFor("!rp.active",6000);
    const a=await js("rp.runs.at(-1)");
    const gaps=arr=>arr.slice(1).map((v,j)=>[Math.round(v-arr[j]),Math.round(arr[j])]).sort((a,b)=>b[0]-a[0]);
    console.log('PERF resume',mode,i,m,JSON.stringify({start:Math.round(a.start),first:Math.round(a.wall[0]),press:a.press,next:Math.round(a.next),metres:+a.metres.toFixed(1),fit:a.fit,n:a.wall.length,worst:gaps(a.ticks).slice(0,3),wall:gaps(a.wall)[0]}));
    assert(a.wall.length>10);
  }
};
