const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

// This browser has its own profile. Leave the frame-budget browser, its clock and its minute samples alone.
module.exports=async function streetFit({js,send,tap,waitFor}){
  const fit="Number(document.querySelector('#game').style.getPropertyValue('--street-fit'))||1";
  const record="JSON.parse(sessionStorage.getItem('sundownBay.streetPresentation.v1'))";
  const isStreet="!document.querySelector('#streetRaster').hidden&&!document.querySelector('#world').hidden";
  const rect="selector=>document.querySelector(selector).getBoundingClientRect().toJSON()";
  const close=(a,b,label,tol=2)=>assert(Math.abs(a-b)<=tol,label+" expected "+b+", got "+a);
  async function shot(name){
    const {data}=await send("Page.captureScreenshot",{format:"jpeg",quality:87});
    const folder=path.join(__dirname,"curb-wire-proof");fs.mkdirSync(folder,{recursive:true});
    fs.writeFileSync(path.join(folder,"street-display-"+name+".jpg"),Buffer.from(data,"base64"));
  }
  async function layout(){
    return js(`(()=>{const rect=${rect};return {w:innerWidth,h:innerHeight,fit:(${fit}),
      scene:rect('#sceneFrame'),canvas:rect('#streetRaster'),input:rect('#world'),hud:rect('#hud'),marks:rect('#sceneIndicators'),
      district:rect('#district'),radar:rect('#miniButton'),context:rect('#context'),shortcuts:rect('.shortcuts')};})()`);
  }
  function picture(s,scale){
    close(s.scene.width,s.w*scale,"picture width");close(s.scene.height,s.h*scale,"picture height");
    close(s.scene.left,(s.w-s.scene.width)/2,"picture centered horizontally");
    close(s.scene.top,(s.h-s.scene.height)/2,"picture centered vertically");
    for(const key of ["left","top","width","height"]){
      close(s.canvas[key],s.scene[key],"painted canvas "+key);close(s.input[key],s.scene[key],"input surface "+key);
    }
  }
  function checkLayout(s){
    close(s.hud.width,s.w,"HUD width");close(s.hud.height,s.h,"HUD height");
    picture(s,s.fit);
    for(const key of ["left","top","width","height"]){
      close(s.marks[key],s.scene[key],"projected layer "+key);
    }
    assert(s.radar.width>=95&&s.radar.left<45&&s.radar.bottom>s.h-40,"Radar is readable in the lower left");
    assert(s.district.left<45&&s.district.top<95&&s.shortcuts.right>s.w-45,"Location and shortcuts use the screen edges");
    assert(s.context.width>0&&s.context.bottom>s.h*.87,"Action prompt stays by the bottom of the display");
  }
  // Compare what Chromium actually composited to the game's native raster across the camera view.
  // The HUD and moving actors can cover a few sample points. A single flat fill cannot pass.
  async function comparePixels(label){
    // A perspective or size change is rendered on the next animation frame, after the control event.
    await send("Runtime.evaluate",{awaitPromise:true,expression:"new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))"});
    const {data}=await send("Page.captureScreenshot",{format:"png"});
    const reply=await send("Runtime.evaluate",{awaitPromise:true,returnByValue:true,expression:`(async()=>{
      const raw=Uint8Array.from(atob(${JSON.stringify(data)}),c=>c.charCodeAt(0));
      const screen=await createImageBitmap(new Blob([raw],{type:"image/png"}));
      const raster=document.querySelector("#streetRaster"),bounds=raster.getBoundingClientRect();
      function read(image){
        const canvas=document.createElement("canvas");canvas.width=image.width;canvas.height=image.height;
        const ctx=canvas.getContext("2d",{willReadFrequently:true});ctx.drawImage(image,0,0);
        return ctx.getImageData(0,0,canvas.width,canvas.height).data;
      }
      const painted=read(screen),source=read(raster),colors=new Set(),matches=[0,0,0];
      for(let row=0;row<7;row++)for(let col=0;col<9;col++){
        const u=.10+col*.10,v=.31+row*.065,x=Math.floor(u*raster.width),y=Math.floor(v*raster.height);
        const sx=Math.floor((bounds.left+u*bounds.width)*screen.width/innerWidth);
        const sy=Math.floor((bounds.top+v*bounds.height)*screen.height/innerHeight);
        const a=4*(x+y*raster.width),b=4*(sx+sy*screen.width);
        colors.add((source[a]>>4)*256+(source[a+1]>>4)*16+(source[a+2]>>4));
        if([0,1,2].every(i=>Math.abs(source[a+i]-painted[b+i])<=18))matches[Math.floor(col/3)]++;
      }
      screen.close();return {matches,colors:colors.size};
    })()`});
    if(reply.exceptionDetails)throw Error(reply.exceptionDetails.exception?.description||reply.exceptionDetails.text);
    const evidence=reply.result.value;
    assert(evidence.colors>=5&&evidence.matches.every(n=>n>=12),label+" display differs from its scene: "+JSON.stringify(evidence));
    console.log("PASS composited Street pixels",label,JSON.stringify(evidence));
  }
  const menu=async id=>{await tap("Escape");await waitFor("document.activeElement.matches('.resume-game')");await js("document.querySelector('#pause-tab-"+id+"').click()");};
  const camera="[...document.querySelectorAll('#panelBody button')].find(b=>b.textContent.includes('Camera view'))";
  try{
    assert.deepEqual(await js("[navigator.hardwareConcurrency,navigator.deviceMemory]"),[2,4]);
    await js(`window.fitEvidence=[{at:performance.now(),fit:(${fit})}];const game=document.getElementById("game");
      new MutationObserver(()=>{const current=(${fit});if(fitEvidence.at(-1).fit!==current)fitEvidence.push({at:performance.now(),fit:current});})
        .observe(game,{attributes:true,attributeFilter:["style"]});document.querySelector("#play").click();`);
    await waitFor(isStreet+"&&document.querySelector('#context').textContent.includes('Talk to Cleo')");
    assert(!await js("/Back on foot/.test(document.querySelector('#toast:not([hidden])')?.textContent||'')"),"Indoor save restored in receiving");
    const compact=await layout();close(compact.fit,.61,"Recalled fit",.001);checkLayout(compact);
    await comparePixels("fitted third person");
    await tap("KeyZ");await waitFor("JSON.parse(localStorage.getItem('sundownBay.camera'))?.foot===true");
    const first=await layout();picture(first,first.fit);await comparePixels("fitted first person");
    await tap("KeyZ");await waitFor("JSON.parse(localStorage.getItem('sundownBay.camera'))?.foot===false");
    // A real click at the radar's centre is outside the compact picture.
    const x=compact.radar.left+compact.radar.width/2,y=compact.radar.top+compact.radar.height/2;
    assert(x<compact.scene.left&&y>compact.scene.bottom);
    for(const type of ["mousePressed","mouseReleased"])await send("Input.dispatchMouseEvent",{type,x,y,button:"left",clickCount:1});
    await waitFor("document.querySelector('#pause-tab-map')?.getAttribute('aria-selected')==='true'");await tap("Escape");
    await tap("KeyF");await waitFor("document.querySelector('#panel[data-screen=clinic-desk]:not([hidden])')");
    await js("[...document.querySelectorAll('#panelBody button')].find(b=>b.textContent.includes('Check in for a walk-in')).click()");
    await waitFor("document.querySelector('#speech:not([hidden])')?.textContent.includes('Cleo')");
    const speech=await js(`(()=>{const box=document.querySelector('#speech'),r=box.getBoundingClientRect();
      return {width:r.width,height:r.height,nativeWidth:box.offsetWidth,nativeHeight:box.offsetHeight};})()`);
    close(speech.width,speech.nativeWidth,"Spoken line width");close(speech.height,speech.nativeHeight,"Spoken line height");
    await shot("clinic");
    // Check one live projected marker in the same camera. Its CSS coordinates are the game's projection.
    await tap("Digit1");await waitFor("document.querySelector('#streetSight:not([hidden])')?.style.left.endsWith('px')");
    const sight=await js(`(()=>{const el=document.querySelector('#streetSight'),r=el.getBoundingClientRect(),p=el.style;
      return {x:r.left+r.width/2,y:r.top+r.height/2,localX:parseFloat(p.left),localY:parseFloat(p.top)};})()`);
    const aiming=await layout();
    close(sight.x,aiming.scene.left+sight.localX*aiming.fit,"Projected sight x");
    close(sight.y,aiming.scene.top+sight.localY*aiming.fit,"Projected sight y");
    await tap("Digit0");
    await menu("settings");await js(camera+".click()");await tap("Escape");
    await waitFor("!document.querySelector('#overhead').hidden&&document.querySelector('#world').hidden");
    close(await js("document.querySelector('#overhead').getBoundingClientRect().width"),compact.w,"Overhead width");
    close(await js("document.querySelector('#overhead').getBoundingClientRect().height"),compact.h,"Overhead height");
    assert(await js("getComputedStyle(document.querySelector('#streetRaster')).display==='none'"));
    await menu("settings");await js(camera+".click()");await tap("Escape");await waitFor(isStreet);
    await tap("Escape");await waitFor("document.activeElement.matches('.resume-game')");
    picture(await layout(),1);
    await tap("Escape");await waitFor(isStreet+"&&document.querySelector('#panel').hidden");
    await menu("settings");
    await js("document.querySelector('#performance-tools > summary').click()");
    await waitFor("!document.querySelector('#start-frame-check').disabled");
    await js("document.querySelector('#start-frame-check').click()");
    await waitFor("document.querySelector('#panel').hidden");
    // Observe ordinary unpaused Street frames, without setting the fit or injecting a frame interval.
    await waitFor(`(${fit})>.61&&((${record})?.[3]>.61||(${fit})===1&&!(${record}))`,105000);
    const larger=await layout();checkLayout(larger);
    assert(larger.scene.width>compact.scene.width+80);
    for(const item of ["radar","district","shortcuts"])for(const prop of ["left","top","width","height"]){
      close(larger[item][prop],compact[item][prop],item+" held its "+prop);
    }
    await shot("recovered");
    console.log("PASS real Street presentation recovered while the HUD stayed at native size",
      JSON.stringify({compact:compact.scene.width,recovered:larger.scene.width,radar:larger.radar.width,history:await js("fitEvidence")}));
    const saved="JSON.parse(localStorage.getItem('sundownBay.frameCheck.v1'))?.['Street walk']";
    await waitFor(saved+"?.longest?.gameMs>=0",85000);
    const measured=await js(saved),build=await js("document.querySelector('script[src^=\"sundown.js?v=\"]').src.split('v=')[1]");
    assert.equal(measured.profile.build,build);assert.equal(measured.profile.threads,2);
    assert(measured.seconds>=60&&measured.longest.ms===measured.worstMs&&measured.longest.afterDrawMs>=0);
    // Exercise the selectable copy on a school browser that denies clipboard writes.
    await send("Browser.setPermission",{permission:{name:"clipboard-write"},setting:"denied",origin:await js("location.origin")});
    await menu("settings");await js("document.querySelector('#performance-tools > summary').click()");
    await js("[...document.querySelectorAll('.frame-result summary')].find(s=>s.textContent.includes('Street walk')).click()");
    await js("document.querySelector('.frame-result[open] .frame-copy').click()");
    await waitFor("document.activeElement.matches('.frame-export textarea:not([hidden])')");
    const copied=await js("({text:document.activeElement.value,start:document.activeElement.selectionStart,end:document.activeElement.selectionEnd})");
    assert(copied.text.includes(build)&&copied.text.includes("Street walk")&&copied.text.includes("until next callback"));
    assert.equal(copied.start,0);assert.equal(copied.end,copied.text.length);
    console.log("PASS real one-minute clinic frame report includes the measured build and frame timing, with selectable text when clipboard permission is denied.");
    await tap("Escape");await waitFor(isStreet+"&&document.querySelector('#panel').hidden");
    await send("Emulation.setDeviceMetricsOverride",{width:820,height:460,deviceScaleFactor:1,mobile:false});
    await waitFor("innerWidth===820&&innerHeight===460&&document.querySelector('#streetRaster').getBoundingClientRect().width>819");
    picture(await layout(),1);await comparePixels("small full-screen Street");await shot("small");
    await send("Emulation.clearDeviceMetricsOverride");
    await waitFor("innerWidth==="+compact.w+"&&innerHeight==="+compact.h);
    // A new save starts the playable opening. The compact Street preference remains seeded on this page.
    await send("Page.addScriptToEvaluateOnNewDocument",{source:"localStorage.removeItem('sundownBay.publicRecord.v1')"});
    await js("window.previousFitPage=true");await send("Page.reload");
    await waitFor("!window.previousFitPage&&typeof BayCurbWire==='object'&&document.querySelector('#play')");
    await js("document.querySelector('#play').click()");
    await waitFor("document.querySelector('#game.in-chapter')&&!document.querySelector('#chapterFilm').hidden");
    picture(await layout(),1);
    console.log("PASS full-screen opening and small viewport use the entire Street canvas and input surface.");
  }catch(error){
    await shot("failure");console.log("Street display state",await js(`({fit:(${fit}),record:${record},history:window.fitEvidence,
      context:document.querySelector('#context').textContent,panel:document.querySelector('#panel:not([hidden])')?.dataset.screen})`));
    throw error;
  }
};
