const assert=require("node:assert/strict");
module.exports=async({tap,js,send,snap,waitFor})=>{
  const tab=async name=>{await js("document.querySelector('#pause-tab-"+name+"').click()");await waitFor("document.querySelector('.pause-shell').dataset.tab==='"+name+"'");};
  await tap("KeyJ");await waitFor("document.querySelector('.pause-shell')?.dataset.tab==='map'");
  await js(`window.journalCityFrames=0;window.originalRainLayer=BayCoastArt.rain;
    BayCoastArt.rain=function(...args){journalCityFrames++;return originalRainLayer.apply(this,args);};`);
  assert.deepEqual(await js("Array.from(document.querySelectorAll('[role=tab]'),n=>n.textContent)"),["Map & jobs","Story","Motor club","Achievements","Settings"]);
  async function fit(label){
    await snap(label);
    const box=await js("(()=>{const p=document.querySelector('#panel').getBoundingClientRect(),c=document.querySelector('.pause-canvas').getBoundingClientRect();return [p.width,p.height,c.width,c.height,innerWidth,innerHeight]})()");
    assert(Math.abs(box[0]-box[4])<1&&Math.abs(box[1]-box[5])<1&&box[2]>=box[4]-1&&box[3]>=box[5]*.68,JSON.stringify(box));
  }
  await fit("journal");
  const before=await js("qa.traffic.filter(v=>v.path).map(v=>[v.x,v.z])");
  await js("document.querySelector('.pause-canvas').focus()");await tap("ArrowRight");await tap("Enter");
  await waitFor("!document.querySelector('.atlas-location button').hidden");
  await js("document.querySelector('.atlas-location button').click()");await waitFor("document.querySelector('.atlas-location button').hidden");
  await js("document.querySelector('.atlas-tools button').click()");await js("document.querySelector('.atlas-tools button:last-child').click()");
  const [x,y]=await js("(()=>{const r=document.querySelector('.pause-canvas').getBoundingClientRect(),s=Math.min(r.width/555,r.height/425)*1.45,p=BayCanalTraffic.dispatch;return [r.left+r.width/2+(p.x-qa.hero.x)*s,r.top+r.height/2-(p.z-qa.hero.z)*s]})()");
  const mouse=(type,x,y,buttons)=>send("Input.dispatchMouseEvent",{type,x,y,button:type==="mouseMoved"?"none":"left",buttons,clickCount:type==="mouseMoved"?0:1});
  await mouse("mousePressed",x,y,1);await mouse("mouseReleased",x,y,0);
  assert.match(await js("document.querySelector('.atlas-location span').textContent"),/Canal Road freight/,"Clicking the Sol Freight marker selects that job");
  const [centerX,centerY]=await js("(()=>{const c=document.querySelector('.pause-canvas'),r=c.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;if(document.elementFromPoint(x,y)!==c)throw Error('Map center is covered');return [x,y]})()");
  const dx=x<centerX?60:-60,dy=y<centerY?25:-25;
  await js("window.mapDragEvents=[];for(const kind of ['pointerdown','pointermove','pointerup','lostpointercapture'])document.addEventListener(kind,e=>mapDragEvents.push([kind,e.target.className,e.clientX,e.clientY,e.buttons]),{capture:true})");
  try{
    await mouse("mouseMoved",centerX,centerY,0);await mouse("mousePressed",centerX,centerY,1);
    await mouse("mouseMoved",centerX+dx/2,centerY+dy/2,1);await mouse("mouseMoved",centerX+dx,centerY+dy,1);
    await mouse("mouseReleased",centerX+dx,centerY+dy,0);
    await mouse("mouseMoved",x+dx,y+dy,0);
    await waitFor("!document.querySelector('.atlas-hover').hidden && document.querySelector('.atlas-hover').textContent.includes('Canal Road freight')");
  }
  catch(err){throw Error(err.message+" "+JSON.stringify(await js("({events:mapDragEvents.slice(-12),status:document.querySelector('.atlas-location').innerText})")));}
  assert(await js("document.querySelector('.atlas-location span').textContent.includes('Canal Road freight')"));
  await js("document.querySelector('.atlas-location button').click();document.querySelector('#pause-tab-map').focus()");
  await tap("ArrowRight");await waitFor("document.querySelector('.pause-shell').dataset.tab==='story'");
  await tab("story");assert.equal(await js("document.querySelectorAll('.pause-chapters li').length"),7);
  assert(await js("document.querySelector('.pause-chapters li:last-child').textContent.includes('Sixty-Day Notice')"));
  assert(await js("document.querySelector('.chapter-current')?.textContent.includes('Last Exposure')"));await snap("journal-story");
  await tab("settings");const assist="Array.from(document.querySelectorAll('.pause-options button')).find(b=>b.textContent.includes('Driving camera'))";
  const start=await js(assist+".textContent");await js(assist+".click()");assert.notEqual(await js(assist+".textContent"),start);await js(assist+".click()");assert.equal(await js(assist+".textContent"),start);await snap("journal-settings");
  assert.deepEqual(await js("qa.traffic.filter(v=>v.path).map(v=>[v.x,v.z])"),before);
  await tab("achievements");assert(await js("document.querySelectorAll('.award-line').length>=6"));
  const jobs=async()=>{await tab("map");await js("document.querySelector('#map-jobs').click()");};
  await jobs();assert.equal(await js("document.querySelectorAll('.pause-lead').length"),2);
  assert(await js("document.querySelector('.pause-lead').textContent.includes('Canal Road freight')"));await snap("journal-jobs");
  await js("document.querySelector('[data-journal=directory]').click()");
  await js("document.querySelector('.directory-search input').focus()");await send("Input.insertText",{text:"bay ice"});
  const rows="[...document.querySelectorAll('.pause-directory button:not([hidden])')]";
  assert.equal(await js(rows+".length"),1);assert(await js(rows+"[0].textContent.includes('Sol Freight')"));
  await tap("KeyJ");assert.equal(await js("document.querySelector('.pause-shell').dataset.tab"),"directory");
  await tab("map");
  try{
    await send("Emulation.setDeviceMetricsOverride",{width:1366,height:681,deviceScaleFactor:1,mobile:false});await fit("journal-chromebook");
    await send("Emulation.setDeviceMetricsOverride",{width:390,height:740,deviceScaleFactor:1,mobile:false});await fit("journal-narrow");
  }finally{await send("Emulation.clearDeviceMetricsOverride");}
  await jobs();
  assert.equal(await js("journalCityFrames"),0,"The full-screen journal redrew the hidden city");
  await js("document.querySelector('.pause-lead').click()");
  await waitFor("document.querySelector('#panel').hidden&&document.querySelector('#objectiveText').textContent.includes('Sol Freight')");
  await waitFor("journalCityFrames>=2");await js("BayCoastArt.rain=originalRainLayer");
  assert.equal(await js("audioStarts+cursorRequests"),0);
  console.log("PASS full-screen pause map at three sizes, keyboard pan and waypoint, zoom and recenter, saved story, reversible settings, recommendations, directory, frozen traffic and silent resume.");
};
