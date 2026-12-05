// Start from the open Pause tab. Comparison runs also play older Pages builds.
module.exports=async function startFrameCheck({js,waitFor}){
  const previous="Array.from(document.querySelectorAll('#panelBody button')).find(b=>b.innerText.includes('One-minute frame check'))";
  if(await js("Boolean("+previous+")")){
    await js(previous+".click()");
    return;
  }
  await js("document.querySelector('#pause-tab-settings').click()");
  await js("document.querySelector('#performance-tools > summary').click()");
  await waitFor("document.querySelector('#performance-tools').open&&!document.querySelector('#start-frame-check').disabled");
  await js("document.querySelector('#start-frame-check').click()");
};
