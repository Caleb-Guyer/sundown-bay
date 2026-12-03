const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const {checkFlight}=require("./airport.cjs");

module.exports=async function clubChart({js,send,waitFor,tap,errors,mode}){
  await js(`window.chartQA={held:[],phase:"taxi",peak:0,advance:${checkFlight}};
    const q=chartQA,step=BayPelicanAir.Line.prototype.step;
    BayPelicanAir.Line.prototype.step=function(dt,controls,env){
      q.hero=env.hero;
      if(this.callsign==="Lark 12"){
        q.line=this;
        if(q.fly&&this.manual){
          const keys=q.advance(q,this.plane);
          for(const k of q.held)if(!keys.includes(k))dispatchEvent(new KeyboardEvent("keyup",{code:k}));
          for(const k of keys)if(!q.held.includes(k))dispatchEvent(new KeyboardEvent("keydown",{code:k}));
          q.held=keys;
        }
      }
      return step.apply(this,arguments);
    };
    const paint=drawBayMap;window.drawBayMap=function(ctx,state){if(state.mode==="radar")q.radar=state;return paint.apply(this,arguments);};
    const show=BayPauseMap.show;BayPauseMap.show=function(body,data,actions){q.map=data;return show.apply(this,arguments);};true`);
  async function mark(kind,id){
    const point=await js(`(()=>{
      const pin=q.map.marks.find(m=>m.pin.kind===${JSON.stringify(kind)}&&m.pin.id===${JSON.stringify(id)}).pin;
      const r=document.querySelector(".pause-canvas").getBoundingClientRect(),s=Math.min(r.width/555,r.height/425);
      const origin=q.map.flight?q.map.position:{x:45,z:6};
      return {x:r.left+r.width/2+(pin.x-origin.x)*s,y:r.top+r.height/2-(pin.z-origin.z)*s};
    })()`);
    for(const type of ["mousePressed","mouseReleased"])await send("Input.dispatchMouseEvent",{type,button:"left",clickCount:1,...point});
  }
  await waitFor("!!q.hero&&!!q.radar");
  await tap("KeyJ");await waitFor('q.map&&!!document.querySelector(".pause-canvas")');
  await mark("bus-stop","port");
  const nav='JSON.parse(localStorage.getItem("sundownBay.v1")).civic.nav';
  await waitFor(nav+'?.id==="port"');
  await tap("KeyJ");await waitFor('document.querySelector("#panel").hidden');
  // Begin at the trainer. The entire flight from this stand uses the pilot controls.
  await js('const gate=BayMarlinField.landGates[0];Object.assign(q.hero,{x:gate.x,z:gate.z+2.15,y:.14,yaw:Math.PI/2});true');
  await tap("KeyE");await waitFor("q.line?.manual");
  await tap("KeyJ");await waitFor('q.map.flight&&!!document.querySelector(".pause-canvas")');
  assert.equal(await js('!!document.querySelector("#map-jobs")'),false);
  await mark("runway-end","27");await waitFor('q.line.flightMark?.id==="27"');
  const runway=`document.querySelector('select[aria-label="Choose a runway approach"]')`;
  assert.equal(await js(runway+".value"),"27");
  await js(runway+".focus();true");
  for(const type of ["keyDown","keyUp"])await send("Input.dispatchKeyEvent",{type,key:"ArrowUp",code:"ArrowUp",windowsVirtualKeyCode:38});
  await waitFor('q.line.flightMark?.id==="09"');
  await mark("runway-end","27");await waitFor('q.line.flightMark?.id==="27"');
  await mark("runway-end","09");await waitFor('q.line.flightMark?.id==="09"&&document.querySelector(".atlas-location").textContent.includes("Runway 09")');
  const dir=path.join(__dirname,"curb-wire-proof");fs.mkdirSync(dir,{recursive:true});
  const shot=await send("Page.captureScreenshot",{format:"jpeg",quality:88});
  fs.writeFileSync(path.join(dir,mode+"-club-chart.jpg"),Buffer.from(shot.data,"base64"));
  await tap("KeyJ");await waitFor('document.querySelector("#panel").hidden&&q.radar.target?.id==="09"&&q.radar.route?.points.length>=2');
  await tap("KeyF");await js("q.fly=true;true");
  await waitFor('q.phase==="done"||q.line.phase==="rescue"',100000);
  assert.equal(await js("q.phase"),"done");assert(await js("q.grade>=50&&q.peak>=2.8"));
  await waitFor('q.radar.target?.kind==="air-stand"&&document.querySelector("#airGuide").textContent.includes("Taxi to Lark")');
  await tap("KeyE");await waitFor('!q.line.aboard&&q.radar.target?.id==="port"');
  assert.equal(await js(nav+".id"),"port");assert.equal(await js("audioStarts+cursorRequests"),0);
  assert.deepEqual(errors,[]);
  console.log("PASS",mode,"selected both runway ends on the live map, flew and landed on 09, got the taxi route and stepped out with the original Port Sol waypoint.");
};
