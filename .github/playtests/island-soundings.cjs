const assert=require("node:assert/strict");
const helm=require("./soundings-helm.cjs");

module.exports=async function soundings({js,boot,verify,tap,quiet,snap,mode,open,civic,data}){
  const keeping=mode==="overhead",receipt=keeping?"private":"public";
  const filing=civic+".soundingFile",money=data+".wallet";
  const button=label=>"[...document.querySelectorAll('#panelBody button')].find(b=>b.querySelector('strong')?.textContent==="+JSON.stringify(label)+")";
  const choose=async label=>{await verify(open+"&&"+button(label));await js(button(label)+".click()");};
  const checkSheet=screen=>verify(`(()=>{
    const svg=document.querySelector('#panel[data-screen="${screen}"]:not([hidden]) svg[role=img]');
    const name=svg?.getAttribute('aria-label')||'';
    return name.startsWith('Dalia Cruz’s sounding book.')&&
      ['Old Pile 2.4 metres, silt','Cable Splice 4.8 metres, shell','Red No. 6 7.2 metres, gravel'].every(s=>name.includes(s))&&
      ['2.4 m · silt','4.8 m · shell','7.2 m · gravel'].every(s=>svg.textContent.includes(s));
  })()`);
  const observe=`
    const step=BayIslandSoundings.Session.prototype.step;
    q.events=[];q.held=new Set();q.controls={throttle:0,turn:0,line:0};
    BayIslandSoundings.Session.prototype.step=function(dt,t,input){
      q.survey=this;
      if(input.gas)q.controls.throttle+=dt;
      if(input.steer)q.controls.turn+=dt;
      if(input.line)q.controls.line+=dt;
      const target=this.target(),b=this.boat,distance=Math.hypot(b.x-target.x,b.z-target.z),speed=Math.hypot(b.vx,b.vz);
      const event=step.call(this,dt,t,input);
      if(event)q.events.push({id:event.mark.id||event.kind,distance,speed});
      return event;
    };
    const filed=BaySoundingsArt.filedMap;
    BaySoundingsArt.filedMap=function(c,px,py,s,visible,p){
      if(p&&visible(px(p.x),py(p.z),3*s))q.chart=p;
      return filed.apply(this,arguments);
    };
    const frame=BaySoundingsArt.filed;
    BaySoundingsArt.filed=function(model,list,see,p){
      const count=list.length,result=frame.apply(this,arguments);
      if(list.length>count)q.chart=p;
      return result;
    };
    q.helm=${helm.toString()};
    q.walkKeys=${require("./soundings-walk.cjs").toString()};
    q.nextStep=${require("./sidewalk.cjs").toString()};
    const cityMap=window.drawBayMap;
    window.drawBayMap=function(ctx,state){
      if(state.mode==='street')q.people=state.peds;
      return cityMap(ctx,state);
    };
    q.press=function(codes){
      for(const code of q.held)if(!codes.includes(code))dispatchEvent(new KeyboardEvent('keyup',{code,bubbles:true,cancelable:true}));
      for(const code of codes)if(!q.held.has(code))dispatchEvent(new KeyboardEvent('keydown',{code,bubbles:true,cancelable:true}));
      q.held=new Set(codes);
    };
    q.nextFrame=function(){
      q.press(q.input?.()||[]);
      requestAnimationFrame(q.nextFrame);
    };
    requestAnimationFrame(q.nextFrame);
  `;
  const beginPilot=limit=>js(`q.input=()=>{
    const r=q.survey;
    return !r||r.done||r.count>=${limit}?[]:q.helm(r.boat,r.target(),r.count===3?2.45:4.7);
  };true`);
  async function advance(condition,timeout){
    try{await verify(condition,timeout);}
    catch(error){
      const where=await js(`({survey:q.survey?.snapshot(),hold:q.survey?.hold,events:q.events,keys:[...q.held],leg:q.leg,walk:q.walk,
        traffic:q.radar?.cars.filter(v=>q.h&&Math.hypot(v.x-q.h.x,v.z-q.h.z)<6).map(v=>[v.kind,v.x,v.z,v.yaw,v.speed]),
        boat:q.boat&&[q.boat.x,q.boat.z,q.boat.speed],hero:q.h&&[q.h.x,q.h.z]})`);
      throw Error(error.message+"\n"+JSON.stringify(where));
    }
  }
  async function walk(points,timeout){
    await js(`q.walk={leg:0,route:${JSON.stringify(points)}};
      q.input=()=>q.walkKeys(q.walk,q.h,q.radar,q.people,performance.now(),q.nextStep);true`);
    await advance("q.walk.leg==="+points.length,timeout);await js("q.input=null;q.press([]);true");
  }
  async function deliver(){
    await boot("",observe);
    await verify(filing+"==='letter'&&q.radar?.target?.name.includes('Kit Bell')&&!!q.h");
    await walk([[241.7,-114.1,.55]],12000);
    await tap("KeyE");await verify("q.radar.aboard&&q.boat?.kind==='mako'");
    await js(`q.leg=0;q.course=[[300,-78],[302,171],[307,300],[259,331],[249.7,327.65]];
      q.input=()=>{const p=q.course[q.leg],v=q.boat;if(!p||!v)return [];
        const d=Math.hypot(p[0]-v.x,p[1]-v.z);
        if(q.leg<q.course.length-1&&d<6){q.leg++;return [];}
        const k=q.helm(v,{x:p[0],z:p[1]},2.2);
        if(k.includes('KeyF')){q.leg++;return [];}return k;};true`);
    await advance("q.leg===q.course.length",145000);
    await js("q.input=null;q.press([]);true");await tap("KeyE");await verify("!q.radar.aboard&&!q.boat&&q.h.z>320");
    await walk([[249.5,320,.85],[211,320,1],[194,334,2.1]],55000);
    await verify("document.querySelector('#context').innerText.includes('keeper’s copy')");
    await snap("keeper-delivery");await tap("KeyG");
  }
  // The replay has physically moored and the player has stepped back onto the pier.
  const startLandings=await js(civic+".landings");
  await boot("",observe);
  await verify("q.h&&!q.boat&&"+civic+".launch===null&&"+civic+".bookings===3&&document.querySelector('#context').innerText.includes('island sailing book')");
  const startMoney=await js(money),startPaid=await js(data+".paid");
  await tap("KeyF");await choose("Take the sounding launch");
  await verify("q.survey?.count===0&&q.radar.aboard&&q.boat?.survey");
  await beginPilot(1);
  await advance("q.events.length===1&&"+civic+".soundings?.readings?.length===1",55000);
  assert.equal(await js("q.events[0].id"),"pilings");
  await quiet();await boot("",observe);
  await verify("q.survey?.count===1&&q.survey.target().id==='splice'&&q.radar.aboard");
  await beginPilot(4);
  await advance("q.survey.hold>.3&&q.survey.count===1",40000);await snap("sounding-lead");
  await advance(filing+"==='desk'&&"+civic+".soundings===null&&!q.radar.aboard&&!q.boat",125000);
  assert.deepEqual(await js("q.events.map(e=>e.id)"),["splice","bell","tied"]);
  assert(await js("q.events.every(e=>e.speed<1.3&&e.distance<(e.id==='tied'?3.3:6.6))"));
  assert(await js("q.controls.throttle>3&&q.controls.turn>1&&q.controls.line>=4"));
  assert(await js("Math.hypot(q.h.x-BayAnnexLaunch.post.x,q.h.z-BayAnnexLaunch.post.z)<2"));
  await tap("KeyF");await checkSheet("annex-book");await snap("sounding-ledger");
  await choose(keeping?"Take the keeper’s copy":"Post the channel chart");
  if(keeping){await verify(filing+"==='letter'");assert.equal(await js(money),startMoney);await deliver();}
  await verify(filing+"==="+JSON.stringify(receipt));
  await boot("",observe);await verify("q.h&&"+filing+"==="+JSON.stringify(receipt));
  assert.equal(await js(money),startMoney+85);assert.equal(await js(data+".paid"),startPaid+1);
  assert.equal(await js(civic+".landings"),startLandings);
  const chart=keeping?"kitFiled":"pierFiled";
  const atChart="q.chart&&q.chart.x===BaySoundingsArt."+chart+".x&&q.chart.z===BaySoundingsArt."+chart+".z";
  if(!keeping&&!await js("!!q.chart"))await js("q.input=()=>['KeyC'];true");
  try{await advance(atChart,18000);}finally{await js("q.input=null;q.press([]);true");}
  const line=keeping?"Kit hung your original beside the keeper’s chart at the field station.":"Your channel chart hangs at Marlin Pier for anyone to copy.";
  if(keeping)await walk([[195.28,333.48,1.85]],12000);
  await tap("KeyG");await checkSheet("filed-soundings");await snap("filed-chart");await tap("Escape");
  if(!keeping){
    await tap("KeyF");await verify(open+".innerText.includes("+JSON.stringify(line)+")");
    assert(!await js("!!"+button("Post the channel chart")));await tap("Escape");
  }
  await tap("KeyJ");await verify("document.querySelector('#pause-tab-story')");
  await js("document.querySelector('#pause-tab-story').click()");
  await verify("document.querySelector('.pause-shell').innerText.includes("+JSON.stringify(line)+")");
  await snap("sounding-receipt");await quiet();
  console.log("PASS",mode,"The Sounding Book: third-booking ledger, real helm, three soundings, reload at Cable Splice, actual Marlin berth,",receipt,"chart, $85 once, physical chart and story receipt after reload. Audio starts and pointer requests: 0.");
};
