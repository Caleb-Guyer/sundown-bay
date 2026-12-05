const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

module.exports=async function coachDetour({js,send,waitFor,key,tap,mode}){
  const observe=`(()=>{
    const q=window.coachQA={};
    const step=BayTransit.Line.prototype.step;
    BayTransit.Line.prototype.step=function(dt,env){q.line=this;q.env=env;return step.apply(this,arguments);};
    const radar=window.drawBayMap;
    window.drawBayMap=function(ctx,state){if(state.mode==="radar")q.radar=state;return radar.apply(this,arguments);};
    const map=BayPauseMap.show;
    BayPauseMap.show=function(body,data,actions){
      q.map=data;
      return map.call(this,body,data,{...actions,route(pin){return q.mapRoute=actions.route(pin);}});
    };
  })()`;
  await js(observe);await waitFor("coachQA.line&&coachQA.radar");
  await tap("KeyM");await waitFor("!!coachQA.map&&!!document.querySelector('.pause-canvas')");
  const stops=await js('coachQA.map.marks.filter(m=>m.pin.kind==="bus-stop").map(m=>m.pin.id)');
  assert.deepEqual(stops,["marlin","mercado","port","luna"]);
  // Mark the real map symbol using the remote browser. No desktop input is involved.
  const point=await js(`(()=>{const rect=document.querySelector(".pause-canvas").getBoundingClientRect();
    const s=Math.min(rect.width/555,rect.height/425),p=BayTransit.stops[2];
    return {x:rect.left+rect.width/2+(p.x-45)*s,y:rect.top+rect.height/2-(p.z-6)*s};})()`);
  for(const type of ["mousePressed","mouseReleased"])await send("Input.dispatchMouseEvent",{type,button:"left",clickCount:1,...point});
  const nav='JSON.parse(localStorage.getItem("sundownBay.v1")).civic.nav';
  await waitFor(nav+'?.kind==="bus-stop"&&'+nav+'?.id==="port"');
  await send("Page.reload");await waitFor('document.readyState==="complete"&&typeof BayTransit==="object"');
  await js(observe);await js('document.querySelector("#play").click()');
  await waitFor('coachQA.radar?.target?.kind==="bus-stop"&&coachQA.radar.target.id==="port"&&coachQA.radar.route.points.length>2');
  await js('const q=coachQA,b=q.line.bus;Object.assign(q.env.hero,BayTransit.stops[0]);true');
  await tap("KeyF");await waitFor('document.querySelector("#panel").dataset.screen==="route-six"');
  await js('[...document.querySelectorAll("#panelBody button")].find(e=>e.textContent.includes("Take Marta’s wheel")).click()');
  await waitFor("q.line.driving&&!q.line.busy()&&!q.line.pending()",35000);
  await tap("KeyF");await waitFor('q.line.phase==="manual"');
  await waitFor('document.querySelector("#busDetail").textContent.includes("Mercado Street")');
  // Stage the previously missed turn on Gantry Street; the approach below is driven with W.
  await js('Object.assign(b,{x:39,z:-69.52,yaw:-Math.PI/2});BayDriving.settle(b);q.line.scan=0;true');
  await waitFor('q.radar.route?.maneuver?.street==="Luna Boulevard"&&document.querySelector("#busDetail").textContent.includes("Left")');
  const planned=await js("q.radar.route.meters");
  await key("keyDown","KeyW");
  try{await waitFor("b.x<34&&q.radar.route.meters<"+(planned-3),15000);}
  finally{await key("keyUp","KeyW");}
  await tap("KeyM");await waitFor('document.querySelector(".pause-canvas")&&q.mapRoute?.at(-1)?.x===q.line.target.berth.x');
  assert(await js('q.mapRoute.length>3&&Math.max(...q.mapRoute.slice(1).map((p,i)=>Math.hypot(p.x-q.mapRoute[i].x,p.z-q.mapRoute[i].z)))<9'));
  const dir=path.join(__dirname,"curb-wire-proof");
  fs.mkdirSync(dir,{recursive:true});
  const shot=await send("Page.captureScreenshot",{format:"jpeg",quality:88});
  fs.writeFileSync(path.join(dir,mode+"-coach-detour.jpg"),Buffer.from(shot.data,"base64"));
  await js('document.getElementById("pause-tab-settings").click()');
  await waitFor('document.querySelector("#panelBody .controls")?.textContent.includes("Open or close doors at the stop")');
  await tap("Escape");await waitFor('document.querySelector("#panel").hidden');
  await js('Object.assign(b,q.line.target.berth);BayDriving.settle(b);q.line.scan=0;true');
  await waitFor('document.querySelector("#busDetail").textContent==="F opens the doors."');
  await tap("KeyF");await waitFor('q.line.current===1&&q.line.phase==="dwell"&&q.radar.target?.id==="port"');
  await waitFor('JSON.parse(localStorage.getItem("sundownBay.v1")).transit.runs===1',25000);
  assert.equal(await js("audioStarts+cursorRequests"),0);
  console.log("PASS Route 6 map stop, saved route on foot, relief shift, real driving after a missed turn, curved GPS to the berth, signed stop and next destination");
};
