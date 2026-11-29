const assert=require("node:assert/strict");
module.exports=async({tap,js,send,snap,waitFor})=>{
  await tap("KeyJ");await waitFor("document.querySelector('#panel').dataset.screen==='journal'");
  assert.equal(await js("document.querySelector('#panelCloseText').textContent"),"Resume");
  assert.equal(await js("document.querySelectorAll('.journal-card').length"),2);
  assert(await js("document.querySelector('.journal-card').textContent.includes('Canal Road freight')"));
  assert(await js("document.querySelector('.journal-count').textContent.includes('of 6 chapters complete')"));
  assert.deepEqual(await js("Array.from(document.querySelectorAll('.journal-letter'),n=>n.textContent)"),["A","B"]);
  assert(await js("document.querySelector('.journal-map-key').textContent.startsWith('You are here')"));
  async function checkLayout(label){
    await snap(label);
    const box=await js(`(()=>{const p=document.querySelector('#panel'),r=p.getBoundingClientRect();
      return {width:innerWidth,height:innerHeight,visible:[p.clientWidth,p.clientHeight],content:[p.scrollWidth,p.scrollHeight],
        left:r.left,right:r.right,top:r.top,bottom:r.bottom,sections:[...p.querySelectorAll('.panel-head,.journal-page>*')].map(n=>[n.className,n.offsetHeight])}})()`);
    assert(box.content.every((size,i)=>size<=box.visible[i]+1)&&box.left>=0&&box.right<=box.width+1&&box.top>=0&&box.bottom<=box.height+1,label+" "+JSON.stringify(box));
  }
  await checkLayout("journal");
  try{
    await send("Emulation.setDeviceMetricsOverride",{width:1366,height:681,deviceScaleFactor:1,mobile:false});await checkLayout("journal-chromebook");
    await send("Emulation.setDeviceMetricsOverride",{width:390,height:740,deviceScaleFactor:1,mobile:false});await checkLayout("journal-narrow");
  }finally{await send("Emulation.clearDeviceMetricsOverride");}
  const before=await js("qa.traffic.filter(v=>v.path).map(v=>[v.x,v.z])");
  await new Promise(resolve=>setTimeout(resolve,350));assert.deepEqual(await js("qa.traffic.filter(v=>v.path).map(v=>[v.x,v.z])"),before);
  await js("document.querySelector('.journal-cover').click()");await waitFor("document.querySelector('#panel').dataset.screen==='map'");await tap("KeyJ");
  await js("document.querySelector('[data-journal=directory]').click()");
  await js("document.querySelector('.directory-search input').focus()");await send("Input.insertText",{text:"bay ice"});
  const rows="[...document.querySelectorAll('#panelBody button:not([hidden])')].filter(n=>n.querySelector('strong'))";
  assert.equal(await js(rows+".length"),1);assert(await js(rows+"[0].textContent.includes('Sol Freight')"));
  await tap("KeyJ");assert.equal(await js("document.querySelector('#panel').dataset.screen"),"jobs");
  await js("document.querySelector('.journal-back').click()");await js("document.querySelector('.journal-card').click()");
  assert(await js("document.querySelector('#panel').hidden"));
  await waitFor("document.querySelector('#objectiveText').textContent.includes('Sol Freight')");
  console.log("PASS journal pauses live traffic, fits Chromebook and narrow viewports, filters the directory, and marks the recommended freight job.");
};
