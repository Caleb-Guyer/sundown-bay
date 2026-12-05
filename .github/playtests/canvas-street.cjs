const assert=require("node:assert/strict");

module.exports=async function canvasStreet({js,send,tap,waitFor,mode}){
  const book='JSON.parse(localStorage.getItem("sundownBay.publicRecord.v1")||"{}")';
  const visible=id=>'document.getElementById('+JSON.stringify(id)+').getClientRects().length>0';
  const street=visible('streetRaster')+'&&!('+visible('overhead')+')';
  const overhead=visible('overhead')+'&&!('+visible('streetRaster')+')';
  const camera='[...document.querySelectorAll("#panelBody button")].find(b=>b.textContent.includes("Camera view"))';
  assert.equal(await js('document.createElement("canvas").getContext("webgl")'),null);
  assert.deepEqual(await js('[navigator.hardwareConcurrency,navigator.deviceMemory]'),[2,4]);
  await js(`window.blockedStreetQA={frames:0};const qa=blockedStreetQA;
    const present=BayStreetRaster.prototype.present;
    BayStreetRaster.prototype.present=function(){
      const result=present.call(this);qa.frames++;qa.raster=this;return result;
    };
    const step=BayPublicRecord.Story.prototype.step;
    BayPublicRecord.Story.prototype.step=function(...args){qa.story=this;return step.apply(this,args);};`);
  await js('document.getElementById("play").click()');
  await waitFor('blockedStreetQA.story?.beat()?.watch==="work"&&!document.getElementById("dispatchClock").hidden',40000);
  const pixels=await js(`(()=>{const r=blockedStreetQA.raster;if(!r)return null;
    const image=r.canvas.getContext('2d').getImageData(0,0,r.width,r.height);
    const colors=new Set();let solids=0;
    for(let i=0;i<r.depth.length;i+=5){if(r.depth[i]>0)solids++;const j=i*4;
      colors.add(image.data[j]*65536+image.data[j+1]*256+image.data[j+2]);}
    return {colors:colors.size,solids,frames:blockedStreetQA.frames};})()`);
  assert(pixels&&pixels.colors>12&&pixels.solids>60&&pixels.frames>2,JSON.stringify(pixels));
  await tap('KeyH');await waitFor(book+'.morning?.luis==="ashore"');
  await waitFor('document.getElementById("chapterFilm").hidden&&'+book+'.intro',75000);
  await waitFor(street);
  await tap('Escape');await js("document.querySelector('#pause-tab-settings').click()");await waitFor(camera+'&&!'+camera+'.disabled');await js(camera+'.click()');
  await tap('Escape');await waitFor(overhead);
  await send('Page.reload');await waitFor('document.readyState==="complete"&&typeof BayPublicRecord==="object"');
  await js('document.getElementById("play").click()');await waitFor(overhead);
  await tap('Escape');await js("document.querySelector('#pause-tab-settings').click()");await waitFor(camera);await js(camera+'.click()');await tap('Escape');await waitFor(street);
  const drive=await require('../benchmarks/drive.cjs')({js,tap,waitFor,mode});
  assert.equal(await js(book+'.morning.luis'),"ashore");
  console.log('PASS fresh Canvas Street opening with a visible ferry, saved choice, camera changes, reload and a full drive with WebGL disabled',JSON.stringify({pixels,drive}));
};
