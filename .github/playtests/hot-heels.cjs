const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");

module.exports=async({js,send,waitFor,tap,errors,mode})=>{
  const memory=await js(`(()=>{const u=new BaySecondUnit.Unit();u.met=true;
    u.remember(BayHotHeels.door,null);u.save();return localStorage.getItem("sundownBay.secondUnit.v1");})()`);
  const init=await send("Page.addScriptToEvaluateOnNewDocument",{source:
    'localStorage.setItem("sundownBay.secondUnit.v1",'+JSON.stringify(memory)+');window.recordStarts=0;HTMLMediaElement.prototype.play=function(){window.recordStarts++;return Promise.reject(Error("Unexpected media playback"));};'});
  try{
    await send("Page.reload");await waitFor('document.readyState==="complete"&&typeof BayHotHeels==="object"');
    await js("document.querySelector('#play').click()");
    await waitFor("document.querySelector('#intro').hidden || getComputedStyle(document.querySelector('#intro')).display==='none'");
    await tap("KeyF");await waitFor("document.querySelector('#mode').textContent==='Hot Heels Revue'");
    await waitFor("document.querySelector('#district').textContent==='Hot Heels'");
    const {data}=await send("Page.captureScreenshot",{format:"jpeg",quality:88});
    const folder=path.join(__dirname,"curb-wire-proof");fs.mkdirSync(folder,{recursive:true});
    fs.writeFileSync(path.join(folder,mode+"-hot-heels.jpg"),Buffer.from(data,"base64"));
    await tap("KeyF");await waitFor("document.querySelector('#mode').textContent!=='Hot Heels Revue'");
    assert.equal(await js("audioStarts+cursorRequests+recordStarts"),0);assert.deepEqual(errors,[]);
    console.log("PASS Entered Hot Heels, watched the three performers and left at the door. No media playback or cursor capture.");
  }finally{await send("Page.removeScriptToEvaluateOnNewDocument",{identifier:init.identifier});}
};
