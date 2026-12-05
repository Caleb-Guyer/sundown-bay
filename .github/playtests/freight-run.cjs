const assert=require("node:assert/strict");
const freightKeys=require("./freight-driver.cjs");

module.exports=async({js,send,tap,waitFor,snap})=>{
  await send("Page.reload");
  await waitFor("document.readyState==='complete'&&!!window.BayCanalTraffic?.Delivery");
  await js(`window.haulQA={held:new Set(),keys:${freightKeys.toString()}};
    const qa=haulQA,move=BayRescue.Service.prototype.step;
    const drawRadar=window.drawBayMap;
    window.drawBayMap=function(ctx,state){
      if(state.mode==="radar"){
        qa.radar=state;
        const turn=state.route?.maneuver;
        if(state.target===BayCanalTraffic.bays[1]&&turn?.kind==="right"&&turn.point===qa.run?.entries[1][0]&&turn.range>0&&Number.isFinite(turn.exit))qa.sawIceTurn=true;
      }
      return drawRadar(ctx,state);
    };
    qa.purple=(c=document.querySelector('#mini'))=>{
      const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
      let count=0;for(let i=0;i<pixels.length;i+=4)if(pixels[i]===202&&pixels[i+1]===155&&pixels[i+2]===255)count++;
      return count;
    };
    qa.guidesTo=i=>qa.radar?.target===BayCanalTraffic.bays[i]&&qa.radar.route?.points.at(-1)===qa.radar.target;
    BayRescue.Service.prototype.step=function(dt,env){qa.hero=env.hero;return move.call(this,dt,env);};
    const rebuild=BayLaneSpace.prototype.rebuild;
    BayLaneSpace.prototype.rebuild=function(cars,...args){
      if(!qa.spare){qa.traffic=cars;qa.spare=cars.find(v=>v.plate==='SOL 04');}
      return rebuild.call(this,cars,...args);
    };
    const step=BayCanalTraffic.Delivery.prototype.step;
    BayCanalTraffic.Delivery.prototype.step=function(dt,car,busy){
      qa.run=this;qa.driver=car;
      const result=step.call(this,dt,car,busy);
      if(result==='delivered')qa.paid=true;
      return result;
    };
    qa.write=keys=>{
      for(const k of new Set([...keys,...qa.held])){
        const down=keys.includes(k);
        if(down!==qa.held.has(k))dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code:k,bubbles:true,cancelable:true}));
      }
      qa.held=new Set(keys);
    };
    qa.wallet=()=>JSON.parse(localStorage.getItem('sundownBay.v1')).wallet;
    document.querySelector('#play').click();`);
  await waitFor("qa.spare&&qa.hero");
  await js("Object.assign(qa.hero,BayDriving.world(qa.spare,-1.55,0));qa.start=qa.wallet()");
  await waitFor("document.querySelector('#context').textContent.includes('freight run')");
  await require("./city-journal.cjs")({tap,js,send,snap,waitFor});
  await tap("KeyF");
  await waitFor("qa.run&&document.querySelector('#objectiveText').textContent.includes('Stepside')");
  await waitFor("qa.radar?.route?.points.at(-1).name==='Sol Freight Stepside'");
  await tap("KeyE");
  await waitFor("qa.driver===qa.spare");
  await waitFor("qa.guidesTo(0)&&qa.purple()>24");
  await snap("canal-player-loading-gps");
  await js("document.querySelector('#miniButton').click()");await waitFor("document.querySelector('.atlas-location span')?.textContent.includes('Sol Freight')");
  await waitFor("document.querySelector('.atlas-key.waypoint').textContent==='Job GPS'&&qa.purple(document.querySelector('.pause-canvas'))>24");
  assert(await js("document.querySelector('.atlas-location button').hidden"));
  await js("document.querySelector('#pause-tab-jobs').click()");await waitFor("document.querySelector('.pause-current h3')?.textContent==='Canal Road freight'");
  assert.equal(await js("document.querySelectorAll('.pause-lead').length"),0);
  await snap("journal-active");await tap("KeyJ");await waitFor("document.querySelector('#panel').hidden");
  await js(`qa.timer=setInterval(()=>qa.write(qa.driver&&!qa.paid&&document.querySelector('#panel').hidden?qa.keys(qa.driver,qa.run,qa.traffic):[]),35)`);
  try{
    for(const [i,label] of ["pickup","receiving"].entries()){
      await waitFor(`qa.run.handling.berth===${i}&&BayCanalTraffic.lift(qa.spare)?.moving`,85000);
      assert(await js("qa.guidesTo("+i+")"));
      assert.equal(await js("qa.wallet()===qa.start"),true);
      await snap("canal-player-"+label);
      if(i===0){
        await waitFor("qa.run.stop===1&&qa.spare.canalTicket.loaded&&qa.guidesTo(1)&&qa.purple()>24");
        await tap("KeyM");await waitFor("document.querySelector('.atlas-location span')?.textContent==='Bay Ice receiving'");
        await waitFor("qa.purple(document.querySelector('.pause-canvas'))>24");await snap("canal-player-ice-gps");await tap("KeyM");
        await waitFor("qa.spare.z>-93&&qa.spare.z<-62",20000);await snap("canal-player-loaded");
      }
    }
    await waitFor("qa.paid&&!qa.spare.canalTicket&&qa.wallet()===qa.start+125",18000);
    assert(await js("qa.sawIceTurn"),"the radar marked the right turn into Bay Ice before the receiving hoist");
    await waitFor("!qa.radar.target&&!qa.radar.route&&qa.purple()===0");
    await waitFor("document.querySelector('#toast').textContent.includes('Delivery signed')");
    await waitFor("document.querySelector('#context').textContent.includes('Ask Nell for the next load')");
    assert(await js("JSON.parse(localStorage.getItem('sundownBay.v1')).bayIceRegular===true"));
    await snap("canal-player-paid");
  }catch(err){
    await snap("canal-player-stopped");
    throw Error(err.message+" "+await js("JSON.stringify({x:qa.spare.x,z:qa.spare.z,yaw:qa.spare.yaw,v:qa.spare.speed,phase:qa.run?.stop,state:qa.run?.handling,context:document.querySelector('#context').innerText})"));
  }finally{await js("clearInterval(qa.timer);qa.write([])");}
  assert.equal(await js("audioStarts+cursorRequests"),0);
  console.log("PASS automatic GPS to the Stepside and Sol Freight, Bay Ice route after loading, matching J map and radar, both hoists in live traffic, GPS cleared on the saved $125 delivery.");
};
