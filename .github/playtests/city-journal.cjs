const assert=require("node:assert/strict");
module.exports=async({tap,js,send,snap,waitFor})=>{
  await tap("KeyJ");await waitFor("document.querySelector('#panel').dataset.screen==='journal'");
  assert.equal(await js("document.querySelector('#panelCloseText').textContent"),"Resume");
  assert.equal(await js("document.querySelectorAll('.journal-card').length"),2);
  assert(await js("document.querySelector('.journal-card').textContent.includes('Canal Road freight')"));
  assert(await js("document.querySelector('.journal-count').textContent.includes('of 6 chapters complete')"));
  const fit=()=>js(`(()=>{const p=document.querySelector('#panel'),r=p.getBoundingClientRect();
    return p.scrollWidth<=p.clientWidth+1&&p.scrollHeight<=p.clientHeight+1&&r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1})();`);
  assert(await fit(),"The full journal fits the playtest viewport");await snap("journal");
  try{
    await send("Emulation.setDeviceMetricsOverride",{width:1366,height:681,deviceScaleFactor:1,mobile:false});assert(await fit(),"Chromebook layout");
    await send("Emulation.setDeviceMetricsOverride",{width:390,height:740,deviceScaleFactor:1,mobile:false});assert(await fit(),"Narrow layout");
  }finally{await send("Emulation.clearDeviceMetricsOverride");}
  const before=await js("qa.traffic.filter(v=>v.path).map(v=>[v.x,v.z])");
  await new Promise(resolve=>setTimeout(resolve,350));assert.deepEqual(await js("qa.traffic.filter(v=>v.path).map(v=>[v.x,v.z])"),before);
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
