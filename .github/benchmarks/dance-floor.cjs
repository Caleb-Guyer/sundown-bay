const assert=require("node:assert/strict");
const fs=require("node:fs");
const frameWindows=require("./frame-windows.cjs");

module.exports=async function danceFloor({js,send,tap,waitFor,mode,asset}){
  assert.equal(mode,"street");
  await js(`window.q={paints:0,echoes:0,takes:0};
    const house=BayPalmLeague.House.prototype.step;
    BayPalmLeague.House.prototype.step=function(dt,e){q.h=e.hero;q.floor=e.ground;return house.apply(this,arguments);};
    const paint=BayHotHeels.draw;BayHotHeels.draw=function(view,model,t,room){q.r=room;q.paints++;return paint.apply(this,arguments);};true`);
  await waitFor("q.h");
  await js("Object.assign(q.h,BayHotHeels.door);q.h.y=q.floor(q.h.x,q.h.z);true");await tap("KeyF");await waitFor("q.r?.kind==='heels'");
  await js(`const sendKey=(type,code)=>dispatchEvent(new KeyboardEvent(type,{code})),press=code=>{sendKey("keydown",code);sendKey("keyup",code);};
    function walkTo(x,z){
      q.r.yaw=Math.atan2(x-q.r.x,z-q.r.z);
      const walk=Math.hypot(x-q.r.x,z-q.r.z)>.17;
      if(walk!==q.walk){sendKey(walk?"keydown":"keyup","KeyW");q.walk=walk;}return !walk;
    }
    function dance(t){
      const r=q.r,g=r.game;
      if(!q.crossed){q.crossed=walkTo(8,-3.45);}
      else if(!g){if(BayHotHeels.action(r)==="june"){if(q.walk){sendKey("keyup","KeyW");q.walk=false;}press("KeyF");q.takes++;}else walkTo(9.93,3.94);}
      else if(g.type==="duet"){
        if(!q.last){q.start=t;q.samples=[];q.firstPaint=q.paints;}else q.samples.push(t-q.last);
        if(g.phase==="watch"){const cue=BayHotHeels.prompt(r,{index:g.side})[1];(q.pattern||=[])[g.count]=cue.includes("Left")?"KeyA":"KeyD";}
        if(g.phase==="echo"&&!g.pressed&&g.age>=.31){press(q.pattern[g.count]);q.echoes++;}
      }
      if(q.start){if(!g&&q.last)q.samples.push(t-q.last);q.last=t;}
      if(q.start&&t-q.start>=60000){q.end=t;return;}
      requestAnimationFrame(dance);
    }requestAnimationFrame(dance);true`);
  await waitFor("q.end",100000);
  const sample=await js(`({frames:q.samples,seconds:(q.end-q.start)/1000,paints:q.paints-q.firstPaint,takes:q.takes,echoes:q.echoes,
    cores:navigator.hardwareConcurrency,memory:navigator.deviceMemory,raster:!document.querySelector("#streetRaster").hidden,
    size:[document.querySelector("#streetRaster").width,document.querySelector("#streetRaster").height],muted:!(audioStarts+cursorRequests)})`);
  const {frames,...facts}=sample,sort=[...frames].sort((a,b)=>a-b),average=frames.reduce((n,x)=>n+x,0)/frames.length;
  facts.fps=1000/average;facts.mean=average;facts.median=sort[Math.ceil(sort.length/2)-1];facts.p95=sort[Math.ceil(sort.length*.95)-1];facts.rolling=frameWindows(frames);
  console.log("PERF two-step minute",asset,JSON.stringify(facts));
  const shot=await send("Page.captureScreenshot",{format:"jpeg",quality:85});fs.writeFileSync("dance-floor.jpg",Buffer.from(shot.data,"base64"));
  assert(facts.seconds>=60&&facts.paints>=1700&&facts.takes>=3&&facts.echoes>=25&&facts.raster&&facts.muted);
  assert(facts.p95<=33.4&&facts.rolling.rollingLow>=30,"Dance floor missed its frame budget");
};
