const assert=require("node:assert/strict");
const {seed,steer}=require("./turnstile-input.cjs");

module.exports=async function visit({js,key,tap,verify,boot,quiet,snap,data,civic,mode}){
  const lead=mode==="street"?"guest":"frankie",other=lead==="guest"?"frankie":"guest";
  const painter=mode==="street"?"draw":"map";
  const observe=`{
    const paint=BayTurnstileFloor[${JSON.stringify(painter)}];
    BayTurnstileFloor[${JSON.stringify(painter)}]=function(){
      const result=paint.apply(this,arguments);
      q.fitDraw={look:arguments[${mode==="street"?4:2}],room:arguments[${mode==="street"?2:1}]};
      return result;
    };
    const saveCrew=BaySecondUnit.Unit.prototype.save;
    BaySecondUnit.Unit.prototype.save=function(){q.unit=this;return saveCrew.apply(this,arguments);};
    const camera=BayCamera.prototype.update;
    BayCamera.prototype.update=function(){q.walkCamera=this;return camera.apply(this,arguments);};
    const token=${JSON.stringify("low-tide/"+lead+"/lantern")},opaque=BayView.prototype.drawOpaque;
    BayView.prototype.drawOpaque=function(entries){
      if(q.h&&!q.woreOutside)q.woreOutside=entries.some(row=>row[0]===token&&Math.hypot(row[1]-q.h.x,row[3]-q.h.z)<.5);
      return opaque.apply(this,arguments);
    };
    const map=window.drawBayMap;
    window.drawBayMap=function(ctx,state){if(state.mode==="street")q.cityLook=state.player?.kit;return map.apply(this,arguments);};
  }`;
  const storefront="BayCivicLife.sites[0]",station=id=>"BayTurnstileFloor.stations."+id;
  const activePanel=id=>`document.querySelector('#panel[data-screen="${id}"]:not([hidden])')`;
  const button=label=>`[...document.querySelectorAll('#panelBody button')].find(b=>b.querySelector('strong')?.textContent===${JSON.stringify(label)})`;
  const choose=async label=>{
    await verify("("+button(label)+")?.disabled===false");
    await js(button(label)+".click()");
  };
  async function walk(target,inside=true,tolerance=.33){
    const point=typeof target==="string"?await js("(({x,z})=>({x,z}))("+target+")"):target;
    const where=inside?"q.r":"q.h",yaw=inside?"q.r.yaw":"q.walkCamera?.yaw??q.radar.cameraYaw";
    const held=new Set(),deadline=Date.now()+20000;
    let last;
    try{
      while(Date.now()<deadline){
        last=await js(`({x:${where}.x,z:${where}.z,yaw:${yaw}})`);
        if(Math.hypot(point.x-last.x,point.z-last.z)<=tolerance)return;
        const next=steer(last,point,last.yaw);
        for(const code of held)if(!next.includes(code)){await key("keyUp",code);held.delete(code);}
        for(const code of next)if(!held.has(code)){await key("keyDown",code);held.add(code);}
        await new Promise(resolve=>setTimeout(resolve,40));
      }
      throw Error("Walk blocked at "+JSON.stringify(last)+" heading for "+JSON.stringify(point));
    }finally{for(const code of held)await key("keyUp",code);}
  }
  async function use(id){await walk(station(id));await tap("KeyF");}
  async function pick(){
    await use("rack");await verify(activePanel("turnstile-rail"));
    await choose("Lantern slicker");await verify("q.r.fitting?.item.id==='lantern'&&document.querySelector('#panel').hidden");
  }
  const balance=async bought=>{
    const s=await js(data);
    assert.equal(s.wallet,bought?230:310);assert.equal(s.threads.wear[lead],bought?"lantern":"garnet");
    assert.equal(s.threads.wear[other],"garnet");
    assert.equal(s.threads.owned.filter(id=>id==="lantern").length,bought?1:0);
    await quiet();
  };
  const mirrorLook=async id=>{
    const token=mode==="street"?"low-tide/"+lead+"/"+id:id;
    await verify("q.fitDraw?.room?.inspect&&q.fitDraw.look==="+JSON.stringify(token));
  };

  await boot("("+seed.toString()+")(localStorage,"+JSON.stringify(mode)+")",observe);
  await verify("q.h&&q.radar?.player.lead==="+JSON.stringify(lead));
  const distance=await js("Math.hypot(q.h.x-BayCivicLife.sites[0].x,q.h.z-BayCivicLife.sites[0].z)");
  assert(distance>2.5&&distance<5);
  await walk(storefront,false,.6);
  if(mode==="street"){
    await tap("KeyF");await verify(activePanel("civic-store"));await verify(button("Inspect the racing jacket"));
    await choose("Step inside Turnstile");
  }else{
    await walk("BayTurnstileFloor.doorstep(BayCivicLife.sites[0])",false,.36);
    assert(await js("Math.hypot(q.h.x-BayCivicLife.sites[0].x,q.h.z-BayCivicLife.sites[0].z)>1.8"));
    await tap("KeyG");
  }
  await verify("q.fitDraw?.room?.place==='store'&&q.r?.place==='store'");
  await snap("turnstile-floor");
  const middle={x:10,z:8},cross={x:17,z:7};
  await pick();await walk(middle);await use("mirror");await mirrorLook("lantern");await snap("turnstile-slicker");
  await tap("KeyD");await mirrorLook("bolero");await snap("turnstile-bolero");
  await tap("KeyA");await mirrorLook("lantern");await balance(false);
  await boot("",observe);
  await verify("q.fitDraw?.room?.place==='store'&&q.r?.place==='store'&&!q.r.inspect&&!q.r.fitting");
  assert(await js("Math.hypot(q.r.x-BayTurnstileFloor.stations.mirror.x,q.r.z-BayTurnstileFloor.stations.mirror.z)<.05&&Math.cos(q.r.yaw)<-.999"));
  await balance(false);
  await walk(middle);await pick();await walk(middle);await use("mirror");await mirrorLook("lantern");
  await tap("KeyF");await verify("!q.r.inspect");
  await walk(cross);await use("counter");await verify(activePanel("civic-store"));
  assert.equal(await js(button("Buy and wear")+".querySelector('em').textContent"),"Buy · $80");
  await snap("turnstile-counter");await choose("Buy and wear");
  await verify("!q.r.fitting&&document.querySelector('#panel').hidden&&"+data+".threads.wear."+lead+"==='lantern'");
  await balance(true);
  await tap("KeyF");await verify(activePanel("civic-store"));await choose("Inspect the racing jacket");
  await verify(activePanel("pelican-jacket"));await tap("KeyF");await tap("ArrowRight");await tap("KeyF");
  assert(!(await js(civic+".cardsFound")));await tap("ArrowRight");await tap("KeyF");
  await key("keyDown","Space");
  try{await verify(civic+".cardsFound===true");}finally{await key("keyUp","Space");}
  await tap("KeyF");await verify(activePanel("civic-store"));await verify(button("Take them to Cine Luna"));
  await tap("Escape");await verify("document.querySelector('#panel').hidden");
  await walk({x:13,z:10.6});await walk({x:12,z:14});await use("door");
  await verify(civic+".room===null&&q.radar?.player.kit==='lantern'");await snap("turnstile-street");
  await boot("",observe);
  await verify("q.h&&q.radar?.player.kit==='lantern'&&"+civic+".room===null&&"+civic+".cardsFound");
  await verify(mode==="street"?"q.woreOutside":"q.cityLook==='lantern'");
  assert(await js("Math.hypot(q.h.x-BayCivicLife.sites[0].x,q.h.z-BayCivicLife.sites[0].z)<3"));
  await balance(true);
  await tap("KeyY");
  await verify("q.unit?.lead==="+JSON.stringify(other)+"&&!q.unit.transition&&q.radar?.player.lead==="+JSON.stringify(other));
  await walk("BayCivicLife.sites[1]",false,.55);await tap("KeyF");await verify(activePanel("civic-flats"));
  await choose("Go inside");await verify("q.r?.place==='flats'");
  await walk({x:13.5,z:12.5});await walk({x:13.5,z:6.5});await walk({x:15,z:5});
  await tap("KeyF");await verify(activePanel("civic-wardrobe"));
  assert.equal(await js(button("Lantern slicker")+".querySelector('em').textContent"),"Wear");
  await snap("turnstile-home-wardrobe");await choose("Lantern slicker");
  await verify(data+".threads.wear."+other+"==='lantern'&&document.querySelector('#panel').hidden");
  assert.equal(await js(data+".wallet"),230);await quiet();
  console.log("PASS",mode,lead,"walked in from the street, changed both mirror looks, reloaded without a charge, paid $80 once, found the rent cards, and returned to free roam wearing the slicker after reload. The other lead wore it for free at the flats wardrobe. Zero audio starts or cursor requests.");
};
