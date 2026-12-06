const assert=require("node:assert/strict");
const keyboard=require("./coast-driver.cjs"),palmaRoad=require("./palma-driver.cjs");

module.exports=async function circuit(host,driver,spectator,{wait,click}){
  const people=[host,driver,spectator],timing="sharedFleet.palma",state=timing+".state";
  const readWallet=p=>p.read("JSON.parse(localStorage.getItem('sundownBay.v1')).wallet");
  const ids=await Promise.all([host,driver].map(p=>p.read("s.localId")));
  const cars=await host.read(`[...sharedFleet.vehicles].filter(([id,v])=>id.startsWith("coupe@")&&
    !sharedFleet.seats.has(id)&&!v.wrecked&&!v.path&&!v.serviceCar&&!v.greenId&&!v.owner).slice(0,2).map(e=>e[0])`);
  assert.equal(cars.length,2);
  const car=cars.map(id=>"sharedFleet.vehicles.get("+JSON.stringify(id)+")");
  if(await driver.read('document.querySelector("#world").hidden')){
    await driver.tap("Escape");await driver.read('document.querySelector("#pause-tab-settings").click()');
    await click(driver,"Camera view");await driver.tap("Escape");
  }
  await wait(driver,'!document.querySelector("#world").hidden');

  for(const [round,event] of ["clay","club"].entries()){
    // Stage only the approach to the event. Entrants use E, H and ordinary driving input.
    const spots=await host.read(`(()=>{const e=BayMotorPark.byId("${event}"),p=e.start,n=e.points[1];
      const yaw=Math.atan2(n.x-p.x,n.z-p.z);
      return [-1,1].map(side=>({...BayDriving.world({...p,yaw},2.65*side,-2.4),yaw}));})()`);
    for(const [i,p] of [host,driver].entries()){
      const v=car[i],at=JSON.stringify(spots[i]);
      const owner=round?p:host;
      await owner.read(`{const v=${v};Object.assign(v,${at});BayDriving.settle(v);}`);
      await wait(p,`Math.hypot(${v}.x-(${spots[i].x}),${v}.z-(${spots[i].z}))<.15`);
      if(!round){
        await p.read(`Object.assign(crewWalker,BayDriving.world(${v},-1.9,0),{yaw:${v}.yaw});true`);
        await p.tap("KeyE");await wait(p,`s.local?.seat==="driver"&&s.local.vehicleId===${JSON.stringify(cars[i])}`);
      }
      await wait(host,`Math.hypot(${v}.x-(${spots[i].x}),${v}.z-(${spots[i].z}))<.35`);
    }
    const wallets=await Promise.all([host,driver].map(readWallet));
    const [leader,joiner]=round?[host,driver]:[driver,host];
    await leader.tap("KeyH");
    for(const p of people)await wait(p,`${state}?.event==="${event}"&&${state}.phase==="grid"`);
    await joiner.tap("KeyH");
    await wait(leader,`${state}.members.length===2&&${state}.ai.length===3`);
    const slots=await leader.read(state+".members.map(m=>m.slot)");
    assert.equal(new Set(slots).size,2);
    const entrantIds=await leader.read(state+".members.map(m=>m.id).sort()");
    assert.deepEqual(entrantIds,[...ids].sort());
    const field=await leader.read(state+".ai.map(a=>a.key)");
    await leader.tap("KeyH");for(const p of people)await wait(p,state+'.phase==="count"');
    for(const p of people){
      assert.deepEqual(await p.read(state+".ai.map(a=>a.key)"),field);
      await wait(p,state+'.phase==="race"');
    }
    const held=[new Set(),new Set()];
    for(const [i,p] of [host,driver].entries()){
      await p.read(`{const v=${car[i]},e=BayMotorPark.byId("${event}");
        const road=(${palmaRoad})(new BayMotorPark.Run(e,v).track),pilot={};
        window.circuitKeys=()=>(${keyboard})({streetCar:v,cars:[...sharedFleet.vehicles.values()],
          coastCup:{phase:"race",clock:sharedFleet.palma.time()}},pilot,road);}`);
    }
    const deadline=Date.now()+165000;let photographed=false,cleared=false,tail=[];
    try{
      while(Date.now()<deadline){
        const {times,waiting,clear}=await host.read(`(()=>{const race=${state},line=BayMotorPark.byId("${event}").start;
          return {times:race.members.map(m=>[m.status,m.gate,m.lap,m.place,m.at]),
            waiting:race.ai.filter(r=>r.finish===null&&r.status!=="out").map(r=>r.key),
            clear:race.phase==="results"&&[...race.members,...race.ai].every(r=>{
              const v=sharedFleet.vehicles.get(r.key);return v&&Math.hypot(v.x-line.x,v.z-line.z)>12;
            })};})()`);
        if(times.every(m=>m[0]==="finished")&&waiting.length&&!tail.length)tail=waiting;
        if(clear){cleared=true;break;}
        assert(times.every(m=>m[0]!=="out"),"Unexpected retirement "+JSON.stringify(times));
        await Promise.all([host,driver].map(async(p,i)=>{
          const desired=await p.read("circuitKeys()");
          for(const code of held[i])if(!desired.includes(code)){await p.key("keyUp",code);held[i].delete(code);}
          for(const code of desired)if(!held[i].has(code)){await p.key("keyDown",code);held[i].add(code);}
        }));
        if(!photographed&&times.every(m=>m[2]>1||m[1]>1)){
          await wait(driver,'/^Position [1-5] of 5$/.test(document.querySelector("#motorPosition:not([hidden])")?.getAttribute("aria-label"))');
          await require("./race-readouts.cjs")({js:expr=>driver.read(expr),tap:code=>driver.tap(code),verify:expr=>wait(driver,expr)});
          await driver.capture("meetup-palma-"+event+"-race.jpg");
          photographed=true;
        }
        await new Promise(resolve=>setTimeout(resolve,80));
      }
    }finally{for(const [i,p] of [host,driver].entries())for(const code of held[i])await p.key("keyUp",code);}
    const ranks=await host.read(state+".members.map(m=>[m.id,m.status,m.place,m.finish])");
    assert(ranks.every(m=>m[1]==="finished"),"Race did not finish on ordinary keys "+JSON.stringify(ranks));
    assert(cleared,"Both players drove through the stripe and all three physical rivals cleared it");
    const rivalTimes=await host.read(state+".ai.map(r=>[r.key,r.finish===null?null:Math.round(r.finish*1000)])");
    assert.equal(rivalTimes.length,3);assert(rivalTimes.every(([,t])=>Number.isInteger(t)&&t>0),"Every named rival recorded a real finish");
    assert(photographed);assert.notEqual(ranks[0][2],ranks[1][2]);
    for(const p of people){
      await wait(p,state+'.phase==="results"');
      const rows=await p.read(state+".members.map(m=>[m.id,m.status,m.place,Math.round(m.finish*1000)])");
      assert.deepEqual(rows,ranks.map(([id,status,place,time])=>[id,status,place,Math.round(time*1000)]));
      assert.deepEqual(await p.read(state+".ai.map(r=>[r.key,r.finish===null?null:Math.round(r.finish*1000)])"),rivalTimes);
    }
    for(const [i,p] of [host,driver].entries()){
      const place=ranks.find(row=>row[0]===ids[i])[2],purse=await p.read(`BayMotorPark.byId("${event}").purse`);
      await wait(p,`JSON.parse(localStorage.getItem("sundownBay.v1")).raceBook["${event}"]?.best>0`);
      assert.equal(await readWallet(p),wallets[i]+(place===1?purse:Math.round(purse*.35)));
    }
    await spectator.tap("KeyJ");await wait(spectator,'document.querySelector("#pause-tab-motors")');
    await spectator.read('document.querySelector("#pause-tab-motors").click()');
    await wait(spectator,'document.querySelectorAll("#palma-timing-sheet tbody tr").length===5&&document.querySelector("#palma-timing-sheet header span").textContent==="Race result"');
    const names=await spectator.read('[...document.querySelectorAll("#palma-timing-sheet tbody tr")].map(r=>r.cells[1].textContent)');
    for(const name of ["Ada Ríos","Leon Vale","Tess Ward"])assert(names.includes(name));
    assert(await spectator.read('[...document.querySelectorAll("#palma-timing-sheet tbody tr")].every(r=>/^(?:\\d+:\\d{2}\\.\\d{2}|\\+\\d+\\.\\d{2} s)$/.test(r.cells[2].textContent))'));
    if(round)await spectator.capture("meetup-palma-timing-sheet.jpg");
    await spectator.tap("Escape");
    console.log("PASS shared "+event+" grid; the field cleared the stripe, every browser recorded the five finishes and both drivers received their own payout.",{ranks,rivalTimes,tail});
  }
};
