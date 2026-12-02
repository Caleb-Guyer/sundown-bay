const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

module.exports = async function soundcheck({js, send, key, tap, waitFor, mode}) {
  const saved = 'JSON.parse(localStorage.getItem("sundownBay.v1"))';
  const deck = vehicle => 'JSON.parse(localStorage.getItem("sundownBay.glovebox.v1."+' + vehicle + '.garageKey))';
  const panel = 'document.querySelector("#panel")';
  const button = label => '[...document.querySelectorAll("#panel:not([hidden]) #panelBody button")].find(b=>b.textContent.includes(' + JSON.stringify(label) + '))';

  async function click(label) {
    const element = button(label);
    await waitFor("!!(" + element + ")&&!(" + element + ").disabled");
    await js(element + ".click()");
  }
  async function holdUntil(code, condition) {
    await key("keyDown", code);
    try { await waitFor(condition, 30000); }
    finally { await key("keyUp", code); }
  }
  async function picture(label) {
    const {data} = await send("Page.captureScreenshot", {format:"jpeg", quality:85});
    const dir = path.join(__dirname, "curb-wire-proof");
    fs.mkdirSync(dir, {recursive:true});
    fs.writeFileSync(path.join(dir, mode + "-soundcheck-" + label + ".jpg"), Buffer.from(data,"base64"));
  }
  async function quiet() {
    assert.deepEqual(await js("({audio:audioStarts,media:soundMediaStarts,cursor:cursorRequests,locked:!!document.pointerLockElement})"),
      {audio:0,media:0,cursor:0,locked:false});
  }
  await send("Page.addScriptToEvaluateOnNewDocument", {source:`
    window.soundMediaStarts=0;
    HTMLMediaElement.prototype.play=function(){soundMediaStarts++;throw Error("Unexpected soundcheck playback");};
  `});
  async function start() {
    await js("window.leavingSoundcheckPage=true");
    await send("Page.reload");
    await waitFor('!window.leavingSoundcheckPage&&document.readyState==="complete"&&typeof BayMotorBook==="object"&&document.querySelector("#play")');
    await js(`window.soundQA={};
      const rescueStep=BayRescue.Service.prototype.step, animatePeople=BayLocals.animatePeople;
      BayRescue.Service.prototype.step=function(dt,env){
        soundQA.hero=env.hero;soundQA.ground=env.ground;return rescueStep.apply(this,arguments);
      };
      BayLocals.animatePeople=function(people,dt,car,cars){
        soundQA.car=car;soundQA.cars=cars;soundQA.onFoot=arguments[9];return animatePeople.apply(this,arguments);
      };
      document.querySelector("#play").click();true`);
    await waitFor("soundQA.hero&&soundQA.cars?.some(v=>v.clubBuild?.id==='mesa')");
    await js(`soundQA.truck=soundQA.cars.find(v=>v.clubBuild?.id==="mesa");
      soundQA.second=soundQA.cars.find(v=>v.clubBuild?.id==="steps");true`);
    assert.equal(await js('document.querySelector("#world").hidden'), mode==="overhead");
  }
  async function board(vehicle) {
    await waitFor("soundQA.onFoot===soundQA.hero&&!soundQA.car",20000);
    await js("Object.assign(soundQA.hero,BayDriving.world("+vehicle+",-1.37,-.25),{y:soundQA.ground("+vehicle+".x,"+vehicle+".z),yaw:"+vehicle+".yaw});true");
    await tap("KeyE");
    await waitFor("soundQA.car==="+vehicle, 20000);
  }
  async function settings() {
    await tap("KeyJ");
    await waitFor('!!document.querySelector("#pause-tab-settings")');
    await js('document.querySelector("#pause-tab-settings").click()');
    await waitFor("!!(" + button("Glovebox records") + ")");
  }
  async function leaveSeat() {
    await tap("KeyE");
    // The traffic driver disappears as soon as the door opens. The walking
    // actor only returns once the full exit animation has finished.
    await waitFor("soundQA.onFoot===soundQA.hero&&!soundQA.car",20000);
  }
  async function verifyDecks(plate, firstRecord, wallet) {
    const primary = deck("soundQA.truck"), other = deck("soundQA.second");
    await settings();
    assert(await js(button("Glovebox records")+".innerText.includes('Funky Chunk')"));
    await tap("Escape"); await leaveSeat();
    await board("soundQA.second"); await settings();
    assert(await js(button("Glovebox records")+".innerText.includes('Play record')"),"An untouched Stepside starts on FM");
    await click("Glovebox records"); await click("Next record"); await click("Next record");
    assert(await js(button("Glovebox records")+".innerText.includes('Maple Leaf Rag')"));
    await tap("Escape"); await leaveSeat();
    const prior = await js(primary);
    assert.equal(prior.index,1);
    assert(prior.station && prior.offset>0,JSON.stringify(prior));
    assert.equal(await js(other+".index"),2);
    await quiet();
    await start();
    const restored = await js(primary);
    assert.equal(restored.index,prior.index);
    assert.equal(restored.station,prior.station);
    assert(restored.offset>=prior.offset,"The saved playhead must survive pagehide and reload");
    assert.equal(await js(other+".index"),2);
    assert.equal(await js(saved+".soundcheck.best[1]"),firstRecord);
    assert.equal(await js(saved+".wallet"),wallet);
    assert.equal(await js(saved+".motorBook.titles[soundQA.truck.garageKey].plate"),plate);
    await board("soundQA.truck"); await settings();
    assert(await js(button("Glovebox records")+".innerText.includes('Funky Chunk')"));
    assert(await js(button("Glovebox records")+".innerText.includes('Return to FM')"));
    await tap("Escape"); await leaveSeat();
    await board("soundQA.second"); await settings();
    assert(await js(button("Glovebox records")+".innerText.includes('Maple Leaf Rag')"));
    await quiet();
  }
  async function decodeRecords() {
    // Offline decoding reads actual PCM samples. No media element is played and
    // no context is connected to a hardware audio destination.
    await js(`(async()=>{
      const ctx=new OfflineAudioContext(1,1,8000),report=[];
      for(const r of BayHotHeels.records){
        const response=await fetch(r.file);
        if(!response.ok)throw Error(r.file+" returned "+response.status);
        const audio=await ctx.decodeAudioData(await response.arrayBuffer());
        const samples=audio.getChannelData(0).subarray(8000*15,8000*16);
        let peak=0;
        for(const sample of samples)peak=Math.max(peak,Math.abs(sample));
        report.push({file:r.file,seconds:audio.duration,peak});
      }
      soundQA.decoded=report;
    })().catch(e=>{soundQA.decodeError=String(e)});true`);
    await waitFor("soundQA.decoded||soundQA.decodeError", 45000);
    const decoded = await js("soundQA.decoded||soundQA.decodeError");
    assert(Array.isArray(decoded) && decoded.length === 3, JSON.stringify(decoded));
    assert(decoded.every(r=>Number.isFinite(r.seconds)&&r.seconds>60&&r.peak>0.001),JSON.stringify(decoded));
    return decoded;
  }
  await js('localStorage.setItem("sundownBay.v1",JSON.stringify({wallet:1200}));true');
  await start();
  await board("soundQA.truck");
  await js("Object.assign(soundQA.truck,{x:-109,z:-17,yaw:0});BayDriving.settle(soundQA.truck);true");
  await waitFor("document.querySelector('#context').innerText.includes('Portside Tire · Upgrades & paint')");
  await tap("KeyF");
  await click("Register vehicle");
  await click("Twin ten-inch subwoofers");
  assert(await js(saved+".upgrades[soundQA.truck.garageKey].subwoofer"));
  const plate = await js(saved+".motorBook.titles[soundQA.truck.garageKey].plate");
  assert(plate);
  await tap("Escape");
  await waitFor(panel + ".hidden");
  const decoded = await decodeRecords();
  // Start outside the chalk. From here only the normal driving controls move the truck.
  await js("Object.assign(soundQA.truck,{x:-114,z:6,yaw:Math.PI});BayDriving.settle(soundQA.truck);true");
  await holdUntil("KeyS","soundQA.truck.z>=10.9");
  await holdUntil("Space","Math.abs(soundQA.truck.speed)<.1");
  assert(await js("Math.hypot(soundQA.truck.x+114,soundQA.truck.z-13)<=3.5"),"The Mesa stopped inside the Portside marks");
  const wallet = await js(saved+".wallet");
  const objective = 'document.querySelector("#objective:not([hidden]) #objectiveText")?.innerText';
  await waitFor("document.querySelector('#context').innerText.toLowerCase().includes('soundcheck')");
  await tap("KeyG");
  await tap("Digit2");
  await waitFor(objective+"?.includes('2 · Funky Chunk')");
  await tap("KeyF");
  await waitFor(objective+"?.includes('Watch Paz')");
  await picture("paz");
  for(let beat=1;beat<=8;beat++){
    await waitFor("/TAP\\s+"+beat+"\\/8/.test("+objective+")",30000);
    await tap("Space");
  }
  await waitFor("/[0-9]+\\/100/.test("+objective+")");
  await waitFor(saved+".soundcheck.best[1]>0");
  const score = await js(saved+".soundcheck.best[1]");
  assert(score>=75&&score<=100,"Eight visual cues should score at least 75. Got "+score);
  assert((await js(objective)).includes(score+"/100"));
  const paid = score>=90?85:55;
  assert.equal(await js(saved+".wallet"),wallet+paid);
  assert.deepEqual(await js(saved+".soundcheck.best"),[0,score,0]);
  await picture("score");
  await quiet();
  await tap("KeyF");
  await tap("Digit2");
  await waitFor(objective+"?.includes('2 · Funky Chunk')");
  await tap("KeyF");
  await waitFor(objective+"?.includes('Watch Paz')");
  await waitFor("/TAP\\s+1\\/8/.test("+objective+")",30000);
  await tap("Space");
  await waitFor("/[0-9]+\\/100/.test("+objective+")",45000);
  assert.deepEqual(await js(saved+".soundcheck.best"),[0,score,0],"The first run remains Paz's best");
  assert.equal(await js(saved+".wallet"),wallet+paid,"A lower-scoring replay cannot collect a second payout");
  await tap("KeyG");
  await verifyDecks(plate, score, wallet+paid);
  console.log("PASS",mode,"reversed the Mesa onto Paz's marks, played eight visible cues, earned $"+paid+" for "+score+"/100, kept the best through a replay, and restored two separate truck decks after reload.", {plate,decoded});
};
