const assert=require("node:assert/strict");
module.exports=async({tap,js,send,snap,waitFor})=>{
  const tab=async name=>{await js("document.querySelector('#pause-tab-"+name+"').click()");await waitFor("document.querySelector('.pause-shell').dataset.tab==='"+name+"'");};
  await tap("KeyJ");await waitFor("document.querySelector('.pause-shell')?.dataset.tab==='map'");
  assert.deepEqual(await js("Array.from(document.querySelectorAll('[role=tab]'),n=>n.textContent)"),["Map","Story","Jobs","Settings"]);
  async function fit(label){
    await snap(label);
    const box=await js("(()=>{const p=document.querySelector('#panel').getBoundingClientRect(),c=document.querySelector('.pause-canvas').getBoundingClientRect();return [p.width,p.height,c.width,c.height,innerWidth,innerHeight]})()");
    assert(Math.abs(box[0]-box[4])<1&&Math.abs(box[1]-box[5])<1&&box[2]>=box[4]-1&&box[3]>=box[5]*.68,JSON.stringify(box));
  }
  await fit("journal");
  try{
    await send("Emulation.setDeviceMetricsOverride",{width:1366,height:681,deviceScaleFactor:1,mobile:false});await fit("journal-chromebook");
    await send("Emulation.setDeviceMetricsOverride",{width:390,height:740,deviceScaleFactor:1,mobile:false});await fit("journal-narrow");
  }finally{await send("Emulation.clearDeviceMetricsOverride");}
  const before=await js("qa.traffic.filter(v=>v.path).map(v=>[v.x,v.z])");
  await js("document.querySelector('.pause-canvas').focus()");await tap("ArrowRight");await tap("Enter");
  await waitFor("!document.querySelector('.atlas-location button').hidden");
  await js("document.querySelector('.atlas-location button').click()");await waitFor("document.querySelector('.atlas-location button').hidden");
  await js("document.querySelector('.atlas-tools button').click()");await js("document.querySelector('.atlas-tools button:last-child').click()");
  await tab("story");assert.equal(await js("document.querySelectorAll('.pause-chapters li').length"),6);
  assert(await js("document.querySelector('.chapter-current')?.textContent.includes('Last Exposure')"));await snap("journal-story");
  await tab("settings");const assist="Array.from(document.querySelectorAll('.pause-options button')).find(b=>b.textContent.includes('Driving camera'))";
  const start=await js(assist+".textContent");await js(assist+".click()");assert.notEqual(await js(assist+".textContent"),start);await js(assist+".click()");assert.equal(await js(assist+".textContent"),start);await snap("journal-settings");
  assert.deepEqual(await js("qa.traffic.filter(v=>v.path).map(v=>[v.x,v.z])"),before);
  await tab("jobs");assert.equal(await js("document.querySelectorAll('.pause-lead').length"),2);
  assert(await js("document.querySelector('.pause-lead').textContent.includes('Canal Road freight')"));await snap("journal-jobs");
  await js("document.querySelector('[data-journal=directory]').click()");
  await js("document.querySelector('.directory-search input').focus()");await send("Input.insertText",{text:"bay ice"});
  const rows="[...document.querySelectorAll('.pause-directory button:not([hidden])')]";
  assert.equal(await js(rows+".length"),1);assert(await js(rows+"[0].textContent.includes('Sol Freight')"));
  await tap("KeyJ");assert.equal(await js("document.querySelector('.pause-shell').dataset.tab"),"jobs");
  await tab("jobs");await js("document.querySelector('.pause-lead').click()");
  await waitFor("document.querySelector('#panel').hidden&&document.querySelector('#objectiveText').textContent.includes('Sol Freight')");
  assert.equal(await js("audioStarts+cursorRequests"),0);
  console.log("PASS full-screen pause map at three sizes, keyboard pan and waypoint, zoom and recenter, saved story, reversible settings, recommendations, directory, frozen traffic and silent resume.");
};
