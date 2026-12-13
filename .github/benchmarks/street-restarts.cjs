const assert=require('node:assert/strict');
const mode=require('node:fs').readFileSync(__dirname+'/resume-mode','utf8').trim();
module.exports=async function probe({js,tap,waitFor}){
  const delay=ms=>new Promise(r=>setTimeout(r,ms));
  await js("window.hitchBench=true;true");
  const hide={text:'#hud',labels:'#objective,#context,#speech,#toast',marks:'#sceneIndicators',nocontent:'#game'}[mode];
  if(hide)await js("const hStyle=document.createElement('style');hStyle.textContent="+JSON.stringify(hide+'{visibility:hidden!important}')+";document.head.append(hStyle);true");
  await js(`
    const rp={mode:'',runs:[],init:performance.now(),base:[v.x,v.z]};
    const resumePanel=document.getElementById('panel');
    rp.events=[];
    for(const [obj,key] of [[HTMLCanvasElement.prototype,'getContext'],[OffscreenCanvas.prototype,'getContext'],[CanvasRenderingContext2D.prototype,'getImageData'],[OffscreenCanvasRenderingContext2D.prototype,'getImageData'],[WebGLRenderingContext.prototype,'bufferData'],[WebGLRenderingContext.prototype,'texImage2D']]){
      const old=obj[key],seen=new WeakSet();
      obj[key]=function(...args){
        if(rp.active&&!seen.has(this)){seen.add(this);
          rp.events.push([Math.round(performance.now()-rp.active.start),key,this.id||this.width,this.height,new Error().stack.split('\\n').slice(2,4).map(l=>l.trim().slice(0,64))]);}
        return old.apply(this,args);
      };
    }
    const upload=BayView.prototype.upload;
    BayView.prototype.upload=function(name,...args){
      if(rp.active&&!this.models.has(name))rp.events.push([Math.round(performance.now()-rp.active.start),'model',name]);
      return upload.call(this,name,...args);
    };
    const dom=new MutationObserver(ms=>{if(!rp.active)return;for(const m of ms)if(m.type=='childList'&&m.target.id)rp.events.push([Math.round(performance.now()-rp.active.start),'dom',m.target.id,m.target.textContent.slice(0,24)])});
    dom.observe(document.getElementById('hud'),{subtree:true,childList:true});
    function collect(src){
      if(!rp.armed)return;
      rp.armed=false;rp.active={start:performance.now(),src,h:[v.x,v.z],ticks:[],wall:[],cpu:[]};
      rp.runs.push(rp.active);
      requestAnimationFrame(observe);
    }
    addEventListener('keydown',e=>{if(e.code==='Escape')collect('key');},true);
    addEventListener('click',e=>{if(e.target.closest('.resume-game,#start-frame-check'))collect('click');},true);
    function observe(stamp){
      const a=rp.active;
      if(a&&resumePanel.hidden){
        const t=performance.now();
        a.ticks.push(stamp-a.start);a.wall.push(t-a.start);
        a.fit=Number(document.getElementById("game").style.getPropertyValue('--street-fit'))||1;
        if(!a.next&&!a.nextAsked){a.nextAsked=true;requestAnimationFrame(()=>a.next=performance.now()-a.start);}
        if(t-a.start>=1900+(a.press||0)){
          dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW'}));
          a.metres=Math.hypot(v.x-a.h[0],v.z-a.h[1]);rp.active=null;
        }
      }
      if(rp.active)requestAnimationFrame(observe);
    }
    true`);
  const modes=['settings','pause','button','pause'];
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
    await waitFor("resumePanel.hidden&&!rp.armed",5000);
    if(mode==='coast'&&!i)await delay(1250);
    await js("rp.active.press=Math.round(performance.now()-rp.active.start);dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'}));true");
    try{await waitFor("!rp.active",6000);}catch(error){
      console.log("PERF state",await js("JSON.stringify([rp.active?.ticks.length,resumePanel.hidden,resumePanel.innerText.slice(0,100),v.x,v.z])"));throw error;}
    const a=await js("rp.runs.at(-1)");
    const gaps=arr=>arr.slice(1).map((v,j)=>[Math.round(v-arr[j]),Math.round(arr[j])]).sort((a,b)=>b[0]-a[0]);
    console.log('PERF resume',mode,i,m,JSON.stringify({start:Math.round(a.start),first:Math.round(a.wall[0]),press:a.press,next:Math.round(a.next),metres:+a.metres.toFixed(1),fit:a.fit,n:a.wall.length,worst:gaps(a.ticks).slice(0,3),wall:gaps(a.wall)[0]}));
    assert(a.wall.length>10);
    if(!i){
      const entries=await js("rp.events.slice(0,140)");
      for(let k=0;k<entries.length;k+=5)console.log('PERF seen',JSON.stringify(entries.slice(k,k+5)));
    }
  }
};
