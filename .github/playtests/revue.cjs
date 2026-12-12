const assert=require("node:assert/strict");
module.exports=async function revue({js,key,tap,send,verify,boot,quiet,snap,mode}){
  const gps=require("./palma-gps.cjs")({js,key,tap,send,verify,snap});
  await require("./road-finish.cjs")(js);
  const observe=`{const paint=drawBayMap;window.drawBayMap=(c,s)=>{if(s.solsInterior)q.shopMap=[s.cx,s.cz,s.scale];return paint(c,s);};
    const curb3d=BayView.prototype.draw;BayView.prototype.draw=function(name,x,y,z,yaw,pitch,lean,glow,v){
      if(v&&v===q.ride&&Math.abs(x-BayHotHeels.roomX(v.z))<.001&&Math.abs(z-BayHotHeels.roomZ(v.x))<.001)q.curbCar=name;
      return curb3d.apply(this,arguments);};
    const curb2d=BayMapTraffic.draw;BayMapTraffic.draw=function(c,v,x,y,s){if(v===q.ride&&x===0&&y===0&&s===1)q.curbCar=v.model;return curb2d.apply(this,arguments);};
    const streetList=BayView.prototype.drawStreetList;BayView.prototype.drawStreetList=function(items){
      if(q.measureTyres&&q.driver===q.ride){
        const wheels=items.filter(a=>a[0].startsWith(q.ride.model+"/wheel")&&Math.hypot(a[1]-q.ride.x,a[3]-q.ride.z)<4);
        const body=items.find(a=>a[0]===q.ride.model+"/body"&&a[1]===q.ride.x&&a[3]===q.ride.z);
        const plane=body?.[8]?.roadFrame;
        if(wheels.length===4&&plane){
          const shape=bayCarLayout(q.ride.kind),up=BayDoorGeometry.direction(plane,0,shape.wheel,0);
          const y=wheels.map(a=>q.ground(a[1]-up.x,a[3]-up.z));
          if(Math.max(...y)-Math.min(...y)>.08)q.tyreGap=Math.max(...wheels.map((a,i)=>Math.abs(a[2]-y[i]-up.y-.008)));
          if(q.ride.z>715&&q.ride.z<730&&Math.abs(body[5])>.4){
            q.hubGap=Math.max(...wheels.map(a=>{
              const local=BayDriving.local(q.ride,a[1],a[3]);
              const hub=BayDoorGeometry.direction(body[8],Math.sign(local.x)*(shape.track-.085),shape.wheel,shape.axles[+(local.z>0)]);
              return Math.hypot(a[1]-body[1]-hub.x,a[2]-body[2]-hub.y,a[3]-body[3]-hub.z);
            }));
          }
        }
      }
      return streetList.apply(this,arguments);};
    const beginView=BayView.prototype.begin;BayView.prototype.begin=function(){const result=beginView.apply(this,arguments);q.view=this;return result;};
    const print=BayView.prototype.drawPrint;BayView.prototype.drawPrint=function(name,surface,version,x,y,z,yaw){
      const result=print.apply(this,arguments);
      if(q.watchStage&&name==="heels/performer1/face"){
        const eye=this.basis?.camera,point=eye&&this.project(x,y,z);
        if(point&&point.depth>0&&point.depth<4&&point.x>0&&point.x<innerWidth&&point.y>0&&point.y<innerHeight&&
          Math.cos(yaw-eye.yaw)<-.65&&surface?.width>0)q.frontalFrames=(q.frontalFrames||0)+1;
      }
      return result;};
    const draw=BayHotHeels.prompt;BayHotHeels.prompt=(r,h,...args)=>{q.club=r;q.head=h;return draw(r,h,...args);};
    const traverse=BayRooftops.Traversal.prototype.step;BayRooftops.Traversal.prototype.step=function(dt,h){
      const a=this.action,result=traverse.apply(this,arguments);q.traversal=this;
      if(a?.kind==="ladder"&&a.ladder===BayRidgeWatch.ladder&&a.dir<0&&!this.raised)q.touchdown={x:h.x,z:h.z,y:h.y};
      return result;
    };
    const house=BayPalmLeague.House.prototype.step;BayPalmLeague.House.prototype.step=function(dt,e){q.driver=e.driver();return house.apply(this,arguments);};
    const camera=BayCamera.prototype.update;BayCamera.prototype.update=function(){q.rig=this;q.seat=arguments[2];q.frames=(q.frames||0)+1;return camera.apply(this,arguments);};}`;
  await boot(`{const s=JSON.parse(localStorage.getItem("sundownBay.v1")||"{}");s.wallet=100;localStorage.setItem("sundownBay.v1",JSON.stringify(s));}`,observe);
  await verify("q.h&&q.fleet");
  await tap("KeyJ");await verify("document.querySelector('#pause-tab-motors')");
  await js("document.querySelector('#pause-tab-motors').click()");
  await js("Array.from(document.querySelectorAll('#panelBody button')).find(b=>b.innerText.includes('City standing')).click()");
  await verify("document.querySelector('.career-license')&&document.querySelector('#panelBody').innerText.includes('Sundown Gold Cup')");
  await snap("city-standing");await tap("Escape");await verify("document.querySelector('#panel').hidden");
  const stage=async expr=>js(`{const p=${expr};Object.assign(q.h,{x:p.x,z:p.z,y:q.ground(p.x,p.z),yaw:p.yaw||0});}`);
  if(mode==="street"){
    await verify("q.h&&q.rig&&q.frames>0");
    for(const id of ["bottle-alley","point-light"]){
      const site=await js(`BaySunfish.sites.find(site=>site.id===${JSON.stringify(id)})`);
      await stage(JSON.stringify(site.curb));
      const yaw=Math.atan2(site.x-site.curb.x,site.z-site.curb.z);
      const frame=await js("q.rig.reset(q.h,"+yaw+");q.frames+15");
      await verify("q.frames>="+frame);
      await snap("sunfish-"+id+"-curb");
      await approach(site.x,site.z,.75);
      await tap("KeyF");
      await verify(`document.querySelector('#panel[data-screen=sunfish]:not([hidden]) canvas.sunfish-game[data-phase=ready]')?.getBoundingClientRect().width>100&&
        document.querySelector('#panelTitle').textContent.includes(${JSON.stringify(site.title)})`);
      await tap("Space");
      await verify("!!document.querySelector('canvas.sunfish-game[data-phase=playing]')");
      await snap("sunfish-"+id+"-game");await tap("Escape");
      await verify(`document.querySelector('#panel').hidden&&!document.querySelector('#hud').hidden&&
        Math.hypot(q.h.x-(${site.x}),q.h.z-(${site.z}))<2&&Math.abs(q.h.y-q.ground(q.h.x,q.h.z))<.35`);
      await quiet();
    }
    console.log("PASS walked from both Sunfish Point curbs, played Bottle Alley and Point Light, and returned to the street.");
  }
  await stage("({x:154,z:419,yaw:0})");await js("q.rig.reset(q.h,0);true");
  await verify("Math.abs(q.h.z-419)<1.5");await snap("north-cut-approach");
  await js(`{const p=BayMotorPark.dirtAccess[0],n=BayMotorPark.dirtAccess[2];
    q.parkCar=q.fleet.find(v=>v.garageKey==="coupe@149.00,-22.80");
    Object.assign(q.parkCar,{x:p.x,z:p.z,yaw:Math.atan2(n.x-p.x,n.z-p.z)});BayDriving.settle(q.parkCar);}`);
  await stage("BayDriving.world(q.parkCar,-1.9,0)");
  await tap("KeyJ");await js("document.querySelector('#pause-tab-motors').click()");
  await verify("document.querySelector('#pause-view').innerText.includes('Quarry Sideways')&&document.querySelector('#pause-view').innerText.includes('Car collection')");
  await verify("document.querySelectorAll('.club-race-card canvas').length===BayMotorPark.events.length&&document.querySelector('#pause-view').innerText.includes('Sunfish Run')");await snap("motor-cards");
  await js("[...document.querySelectorAll('#pause-view button')].find(b=>b.innerText.includes('Palma Club Circuit')).click()");
  if(mode==="street"){await tap("KeyZ");await verify("JSON.parse(localStorage.getItem('sundownBay.camera')).foot===true");await tap("KeyZ");}
  await tap("KeyE");await verify("q.driver===q.parkCar&&!q.seatTransfer");
  await gps.missTurn();
  await js(`{const e=BayMotorPark.byId("club"),p=e.start,n=e.points[1];
    Object.assign(q.parkCar,{x:p.x,z:p.z,yaw:Math.atan2(n.x-p.x,n.z-p.z)});BayDriving.settle(q.parkCar);}`);
  await verify("document.querySelector('#context').innerText.includes('Start Palma Club Circuit')");
  await tap("KeyH");await verify("document.querySelector('#objectiveTag').textContent==='Palma Club Circuit'");
  const fieldVisible="document.querySelector('#motorPosition:not([hidden])')&&q.fleet.filter(v=>v.parkDriver).length===3";
  await verify(fieldVisible+"&&document.querySelector('#motorPosition').textContent==='3rd / 4'");
  await require("./race-readouts.cjs")({js,tap,verify});
  await snap("palma-paved-grid");
  await gps.crossGate("club");
  await snap("palma-motor-park");
  await require("./palma-pits.cjs")({js,key,tap,verify,stage,snap,mode});
  await gps.clayPin();
  await js(`{const e=BayMotorPark.byId("clay"),p=e.start,n=e.points[1];
    Object.assign(q.parkCar,{x:p.x,z:p.z,yaw:Math.atan2(n.x-p.x,n.z-p.z)});BayDriving.settle(q.parkCar);}`);
  await tap("KeyH");await verify(fieldVisible+"&&document.querySelector('#objectiveTag').textContent==='Red Clay Cup'");
  await verify("document.querySelector('#roadTurn').textContent.includes(' m ')&&q.fleet.filter(v=>v.parkDriver&&v.speed>2).length>=2");
  await verify("q.fleet.filter(v=>v.garageKey===q.trophy.garageKey).length===1&&!q.trophy.parkDriver&&q.fleet.some(v=>v.parkDriver&&v.palmaTeam===14&&v.palmaNumber!==q.trophy.palmaNumber)");
  await snap("palma-clay-field");await js("q.clayField=q.fleet.filter(v=>v.parkDriver);true");
  await gps.crossGate("clay");
  await tap("KeyJ");await js("document.querySelector('#pause-tab-motors').click()");
  await js("[...document.querySelectorAll('#pause-view button')].find(b=>b.innerText.includes('Withdraw from')).click()");
  await verify("document.querySelector('#motorPosition').hidden&&q.clayField.every(v=>q.fleet.includes(v))");
  await require("./marquee-mile.cjs")({js,key,tap,verify,snap,mode});
  await tap("KeyE");await verify("!q.driver&&!q.seat");
  await js(`q.ride=q.fleet.find(v=>v.garageKey==="coupe@149.00,-22.80");
    Object.assign(q.ride,{x:96,z:521,yaw:-Math.PI/4});BayDriving.settle(q.ride);true`);
  await stage("BayDriving.world(q.ride,-1.9,0)");await tap("KeyE");await verify("q.driver===q.ride");
  await tap("KeyM");await verify("!!document.querySelector('.atlas-county')");
  await js(`{const s=document.querySelector(".atlas-county");
    for(const id of ["ridge-fruit","lookout-station","quarry-sheds"])if(!Array.from(s.options).some(o=>o.value===id))throw Error("Missing "+id);
    s.value="quarry-sheds";s.dispatchEvent(new Event("change"));}`);
  await tap("KeyM");
  await verify("q.radar?.route?.maneuver?.kind==='right'&&document.querySelector('#roadTurn').textContent.includes('Quarry Switchbacks')");
  await snap("quarry-fork");
  const range=await js("q.radar.route.maneuver.range");
  if(mode==="street")await js("q.measureTyres=true");
  await key("keyDown","KeyW");try{await verify("q.radar.route.maneuver.range<="+(range-4));}finally{await key("keyUp","KeyW");}
  if(mode==="street"){
    await verify("q.tyreGap<.015");
    const frame=await js(`BayDriving.settle(q.ride);
      Object.assign(q.ride,{x:-205.31334,z:722.54406,yaw:Math.atan2(19,15)});
      q.rig.reset(q.ride,q.ride.yaw-.25);q.frames+20`);
    await verify("q.frames>="+frame+"&&q.hubGap<.18");
    await snap("prison-hill");await js("q.measureTyres=false");
    console.log("PASS the coupe's four wheels stayed within suspension travel at the prison bend.");
  }
  await js("BayDriving.settle(q.ride);true");await tap("KeyE");await verify("!q.driver&&!q.seat&&q.radar?.player");
  if(mode==="street"){
    await stage("({x:94.4,z:536.4,yaw:-Math.PI/4})");
    const next=await js("q.rig.reset(q.h,-Math.PI/4);q.frames+18");await verify("q.frames>="+next);await snap("quarry-sign");
  }
  for(const [i,id] of [[0,"aboard"],[1,"delivered"]]){
    await stage("BayNorthCounty.locals["+i+"]");
    await verify("document.querySelector('#context').innerText.includes("+JSON.stringify(i?"Give Lee the oranges":"Talk to Inés")+")");
    await tap("KeyF");await verify("localStorage.getItem('sundownBay.lookout-crate.v1')==="+JSON.stringify(id));
    await snap(i?"ridge-watch":"ridge-stand");
    if(!i){
      await tap("KeyM");await verify("!!document.querySelector('.atlas-county')");
      await js(`{const s=document.querySelector(".atlas-county");s.value="palma-packing";s.dispatchEvent(new Event("change"));}`);
      await tap("KeyM");await stage("({x:-111,z:594.1})");
      const settled=await js("q.rig.reset(q.h,0);q.frames+18");await verify("q.frames>="+settled);
      await snap("palma-yard");await approach(-111,599.35);
      await verify("document.querySelector('#context').textContent.includes('Weigh Lee')");
      await tap("KeyF");await verify("localStorage.getItem('sundownBay.lookout-crate.v1.ticket')==='18'");
      await verify("document.querySelector('#toast').textContent.includes('18 lb')");
      await snap("palma-scale");
    }
  }
  async function approach(x,z,range=.46){
    await js("q.rig.reset(q.h,Math.atan2("+x+"-q.h.x,"+z+"-q.h.z));true");
    await key("keyDown","KeyW");
    try{await verify(`(()=>{const dx=${x}-q.h.x,dz=${z}-q.h.z;
      if(Math.hypot(dx,dz)<${range})return true;q.rig.wantedYaw=Math.atan2(dx,dz);return false;})()`,12000);}
    finally{await key("keyUp","KeyW");}
  }
  await approach(47.8,954.4);await approach(48.66,956.5);
  await verify("document.querySelector('#context').textContent.includes('lookout ladder')");await tap("KeyF");
  await key("keyDown","KeyW");try{
    await verify("q.h.y>BayRidgeWatch.ladder.base+2&&q.h.y<BayRidgeWatch.deck-.8");await snap("lookout-ladder");
    await verify("document.querySelector('#context').textContent.includes('Grab the lookout ladder')&&Math.abs(q.h.y-BayRidgeWatch.deck)<.06");
  }finally{await key("keyUp","KeyW");}
  await approach(52.5,955.5);
  await verify("document.querySelector('#context').textContent.includes('Read the wind instrument')");await tap("KeyF");
  await verify("!!document.querySelector('.ridge-sock')");await tap("KeyF");
  await verify("!!document.querySelector('.ridge-reading').textContent");await snap("wind-dial");
  const wanted=await js("(parseInt(document.querySelector('.ridge-sock').style.transform.slice(7))+180)%360");
  for(let i=0;i<40;i++){
    const current=await js("parseInt(document.querySelector('.ridge-strip').textContent)"),d=(current-wanted+540)%360-180;
    if(Math.abs(d)<=2.5)break;await tap(d>0?"KeyA":"KeyD");
  }
  await tap("KeyF");await verify("BayRidgeWatch.latest?.error<=3&&document.querySelector('#panel').hidden");
  await boot("",observe);await verify("q.h&&q.rig&&Math.abs(q.h.y-BayRidgeWatch.deck)<.05");
  await approach(49.83,956.5);await verify("document.querySelector('#context').textContent.includes('lookout ladder')");await tap("KeyF");
  await verify("q.traversal.action?.kind==='ladder'&&q.traversal.action.down");
  await key("keyDown","KeyS");try{await verify("q.touchdown&&Math.hypot(q.touchdown.x-BayRidgeWatch.ladder.x,q.touchdown.z-BayRidgeWatch.ladder.z)<.01&&Math.abs(q.touchdown.y-BayRidgeWatch.ladder.base)<.01&&!q.traversal.raised");}finally{await key("keyUp","KeyS");}
  await approach(43,954,1.65);await verify("document.querySelector('#context').textContent.includes('Lee')");await tap("KeyF");await verify("document.querySelector('#speech').textContent.includes('awning tied')");
  await stage("BayNorthCounty.locals[0]");await verify("document.querySelector('#context').textContent.includes('Inés')");await tap("KeyF");await verify("document.querySelector('#speech').textContent.includes('Lashed that corner')");
  await snap("stand-after-wind");
  const start=await js("q.fleet.filter(v=>v.garageKey?.startsWith('ridge-')).map(v=>[v.x,v.z])");
  assert.equal(start.length,2);await verify("q.fleet.filter(v=>v.garageKey?.startsWith('ridge-')).every((v,i)=>Math.hypot(v.x-"+JSON.stringify(start)+"[i][0],v.z-"+JSON.stringify(start)+"[i][1])>.6)");
  if(mode==="street"){
    await stage("({x:82,z:-91.3,yaw:Math.PI/2})");await verify("!!q.rig");
    const next=await js("q.rig.reset(q.h,Math.PI/2);q.frames+8");await verify("q.frames>="+next);await snap("storefronts");
  }
  await stage("BayHotHeels.barber");await tap("KeyF");await verify("document.querySelector('#panelBody').innerText.includes('Copper curls')");
  await js("[...document.querySelectorAll('#panelBody button')].find(b=>b.innerText.includes('Copper curls')).click()");
  await verify("JSON.parse(localStorage.getItem('sundownBay.v1')).barberBook.styles.guest===2");
  await stage("({x:85.3,z:-94.2})");await approach(92.26,-94.2,.42);
  await verify("document.querySelector('#context').textContent.includes('Sol’s camera')");
  await verify("document.querySelector('#rain').hidden&&BaySolsChair.inside(q.h)");
  if(mode==="street")await verify("q.rig.distance<2.65");
  else await verify("q.shopMap&&Math.hypot(q.shopMap[0]-q.h.x,q.shopMap[1]-q.h.z)<1.6&&q.shopMap[2]>14");
  await snap("sols-interior");await tap("KeyF");
  await js("[...document.querySelectorAll('.sol-poses button')].find(b=>b.textContent==='Wink').click()");
  await verify("document.querySelector('.sol-print')?.getAttribute('aria-label').includes('Wink')");
  await snap("sols-portrait");
  await js("[...document.querySelectorAll('#panelBody button')].find(b=>b.innerText.includes('Take the picture')).click()");
  await verify("document.querySelector('#panel').hidden&&JSON.parse(localStorage.getItem('sundownBay.v1')).barberBook.print?.pose===2");
  await approach(86.65,-94.2,.32);
  await js("q.ride=q.fleet.find(v=>v.garageKey==='coupe@149.00,-22.80');Object.assign(q.ride,{x:77.1,z:-89,yaw:Math.PI/2});BayDriving.settle(q.ride);true");
  await stage("BayDriving.world(q.ride,-1.9,0)");await tap("KeyE");await verify("q.driver===q.ride");
  await key("keyDown","KeyW");try{await verify("q.ride.x>79.5");}finally{await key("keyUp","KeyW");}
  await key("keyDown","Space");try{await verify("Math.hypot(q.ride.vx,q.ride.vz)<.24");}finally{await key("keyUp","Space");}
  await tap("KeyE");await verify("!q.driver&&!q.seat");
  await stage("({x:86.3,z:BayHotHeels.door.z})");await approach(86.95,-89,.24);
  await verify("BayHotHeels.swing>1.35");await snap("open-club-door");await js("q.rig.reset(q.h,Math.PI/2);true");
  await key("keyDown","KeyW");try{await verify("BayHotHeels.swing>.35");await verify("q.club?.z> -2.85");}finally{await key("keyUp","KeyW");}
  async function walk(x,z){
    await js("q.club.yaw=Math.atan2("+x+"-q.club.x,"+z+"-q.club.z)");
    await key("keyDown","KeyW");try{await verify("Math.hypot(q.club.x-("+x+"),q.club.z-("+z+"))<.47",12000);}finally{await key("keyUp","KeyW");}
  }
  await walk(0,-3.81);await js("q.club.yaw=Math.atan2(BayHotHeels.roomX(q.ride.z)-q.club.x,BayHotHeels.roomZ(q.ride.x)-q.club.z);q.curbCar=null;true");
  await verify("q.curbCar===q.ride.model&&BayHotHeels.swing>1.3");
  console.log("Parked outside Hot Heels",await js("({car:[q.ride.x,q.ride.z],door:[q.club.x,q.club.z],view:q.club.yaw})"));await snap("neon-curb");
  if(mode==="street"){
    await walk(0,1.12);
    await js("Object.assign(q.club,{yaw:0,pitch:.18});q.watchStage=true;true");
    await verify("q.frontalFrames>=2",20000);await snap("front-rail");
    await js("q.watchStage=false;true");
  }
  const portraitWall=async()=>{await walk(0,-1.86);await walk(-2.45,-1.86);await walk(-2.45,-3.81);await tap("KeyF");};
  await portraitWall();
  await verify("document.querySelector('.sol-print')?.getAttribute('aria-label').includes('Copper curls, Wink')");
  await tap("Escape");await verify("document.querySelector('#panel').hidden");
  await walk(-2.45,-1.86);await walk(1.8,-1.86);await walk(3.1,-3.2);const before=await js("q.head.index");await tap("KeyF");await verify("q.head.index!=="+before);
  await walk(8,-3.45);await walk(8,1.2);await tap("KeyF");await verify("q.club.game?.type==='floor'");
  for(let i=0;i<8;i++){
    await verify("q.club.game?.beat==="+i+"&&q.club.game.age>.42");
    await tap((await js("q.club.game.steps["+i+"]"))<0?"KeyA":"KeyD");
    if(i===1)await snap("house-steps");
  }
  await verify("!q.club.game&&q.club.result.includes('points')");assert((await js("Number(localStorage.getItem('sundownBay.revue.floor'))"))>0);
  await walk(14,2);await walk(15,.15);await walk(18,.15);await tap("KeyF");
  await verify("q.club.game?.type==='roll'");await tap("KeyD");await tap("KeyD");await tap("KeyD");
  for(let i=0;i<5;i++){
    await verify("q.club.game?.phase==='aim'&&q.club.game.balls==="+i+"&&Math.abs(1-q.club.game.age%2)>.01&&Math.abs(1-q.club.game.age%2)<.15");
    await tap("Space");if(i===0){await verify("q.club.game.flight>.28");await snap("boardwalk-roll");}
  }
  await verify("!q.club.game&&q.club.result.includes('Boardwalk Roll')");assert(await js("Number(localStorage.getItem('sundownBay.revue.arcade-roll'))>0"));
  await walk(21,-2.9);await tap("KeyF");await verify("q.club.game?.type==='signal'");
  for(let i=0;i<3;i++){
    await verify("q.club.game?.tries==="+i+"&&q.club.game.waiting&&q.club.game.age>=q.club.game.greenAt");
    if(i===2){
      if(mode==="overhead"){
        const lamp=await js(`(()=>{
          const canvas=document.getElementById("overhead"),scale=Math.min(canvas.width/4.4,canvas.height/3.8);
          const x=Math.round(canvas.width*.5+.44*scale),y=Math.round(canvas.height*.5+.46*scale);
          return Array.from(canvas.getContext("2d").getImageData(x,y,1,1).data);
        })()`);
        assert(lamp[1]>195&&lamp[1]>lamp[0]+55&&lamp[1]>lamp[2]+35,"Green lamp is visible above the prompt: "+lamp);
      }
      await snap("tree-lights");
    }
    await tap("KeyF");
  }
  await verify("!q.club.game&&q.club.result.includes('Tree Lights')");await quiet();
  await walk(21,.15);await walk(23.34,.15);
  await verify("document.querySelector('#context').textContent.includes('Lena Ríos')");await tap("KeyF");
  await verify("JSON.parse(localStorage.getItem('sundownBay.v1')).civic.nav.id==='ocean'");
  await js("q.club.yaw=Math.PI/2;true");await snap("race-flyers");await walk(21,.15);
  await walk(15,.15);await walk(15,10);await walk(18,13.2);await tap("KeyF");
  await verify("q.club.game?.type==='rings'");
  await verify("q.club.game.age>.71&&q.club.game.age<.81");await tap("Space");
  await verify("q.club.game?.flight>.18");await snap("palma-rings");
  await verify("q.club.game?.throws.length===1");
  for(const [i,aim] of [-3,3,0,0].entries()){
    await verify("q.club.game?.throws.length==="+(i+1)+"&&!q.club.game.shot");
    const change=aim-await js("q.club.game.aim");
    for(let n=0;n<Math.abs(change);n++)await tap(change>0?"KeyD":"KeyA");
    const power=aim?.29:.78;
    await verify("Math.abs(1-Math.abs(1-q.club.game.age)-"+power+")<.047");
    await tap("KeyF");
  }
  await verify("!q.club.game&&BayHotHeels.hasCitrusRibbon()");
  await walk(15,10);await walk(15,3);
  await walk(15,.15);await walk(14,2);await walk(10,2);
  await walk(9.93,3.94);await verify("document.querySelector('#context').innerText.includes('June')");await tap("KeyF");
  const side=await js("q.club.game.side");
  for(let round=0;round<3;round++){
    if(round===1){
      await verify("q.club.game?.round===1");
      await boot("",observe);await verify("q.club?.game?.type==='duet'&&q.club.game.round===1");
    }
    const phrase=[];
    for(let count=0;count<2+round;count++){
      await verify("q.club.game?.phase==='watch'&&q.club.game.count==="+count+"&&q.club.game.age>.14");
      const cue=await js("BayHotHeels.prompt(q.club,q.head)[1]");phrase.push(cue.includes('Left')?"KeyA":"KeyD");
      if(round===0&&count===0)await snap("june-calls");
    }
    for(let count=0;count<phrase.length;count++){
      await verify("q.club.game?.phase==='echo'&&q.club.game.count==="+count+"&&q.club.game.age>.24");
      await tap(phrase[count]);
      if(round===0&&count===0){await verify("q.club.game.pressed&&q.club.game.age-q.club.game.footAt>.09");await snap("two-step");}
    }
  }
  await verify("!q.club.game&&q.club.result.includes('/18')");assert(await js("Number(localStorage.getItem('sundownBay.revue.duet-"+side+"'))>=9"));
  await walk(8,-3.5);await walk(-8,-3.5);await walk(-8,-1.5);await tap("KeyF");await verify("q.club.game?.type==='table'");
  for(let i=0;i<3;i++){
    await verify("q.club.game?.phase==='aim'&&q.club.game.age>.80&&q.club.game.age<.95");await tap("Space");
    if(i===0)await snap("shuffleboard");
    await verify("q.club.game?.phase==='aim'||!!q.club.result");
  }
  await verify("!q.club.game&&q.club.result.includes('points')");
  await walk(-10,-1.2);await walk(-10,2.5);await verify("document.querySelector('#context').innerText.includes('Challenge Vic')");await tap("KeyF");
  await verify("q.club.game?.vic");
  const match=await js("q.club.game.id");
  for(let turn=0;turn<3;turn++)await tap("KeyC");
  await verify("q.club.game.angle===3");
  await js(`requestAnimationFrame(function fire(){
    const g=q.club.game,p=1-Math.abs(g.age%2-1);
    if(p<.925||p>.95){requestAnimationFrame(fire);return;}
    for(const type of ["keydown","keyup"])window.dispatchEvent(new KeyboardEvent(type,{code:"Space",bubbles:true,cancelable:true}));
  });true`);
  await verify("q.club.game?.phase==='slide'&&q.club.game.pucks[0].z>.3");
  await boot("",observe);await verify("q.club?.game?.id==="+JSON.stringify(match)+"&&q.club.game.angle===3");
  await verify("q.club.game.pucks[0].bank&&q.club.game.pucks[0].points===3&&BayHotHeels.hasPrizePuck()");
  await verify("q.club.game.phase==='vic'&&q.club.game.windup>.12");await snap("vic-at-the-rail");
  if(mode==="street"){
    const board=await js("[-9,-7].flatMap(x=>[-.65,5.22].map(z=>{const p=q.view.project(x,1.08,z);return p&&[p.x/innerWidth,p.y/innerHeight];}))");
    assert(board.every(p=>p&&p[0]>.055&&p[0]<.945&&p[1]>.10&&p[1]<.85),"The playing surface must fit above the controls: "+JSON.stringify(board));
  }
  await verify("q.club.game?.phase==='aim'",15000);
  for(let turn=0;turn<3;turn++)await tap("KeyQ");
  for(let i=1;i<3;i++){
    await verify("q.club.game?.phase==='aim'&&q.club.game.age%2>.7&&q.club.game.age%2<.94");
    await tap(i===1?"KeyD":"KeyA");await tap("Space");
    await verify("q.club.game?.phase==='aim'||!!q.club.result",15000);
  }
  await verify("!q.club.game&&q.club.result.includes(' to ')");
  await verify("q.club.lastEnd?.id==="+JSON.stringify(match)+"&&q.club.lastEnd.pucks.length===6");
  await walk(-10,-1.25);await walk(-10.3,1.48);
  await verify("!!(q.vic=q.club.actors.find(p=>p.name==='Vic'))&&Math.hypot(q.vic.x+10.3,q.vic.z-2.55)<.14");
  await js("q.club.yaw=Math.atan2(q.vic.x-q.club.x,q.vic.z-q.club.z)");await tap("KeyB");
  await verify("q.vic.down?.fall?.settled");await walk(-10.32,2.47);
  await js("q.club.yaw=Math.atan2(q.vic.x+.52*Math.sin(q.vic.yaw)-q.club.x,q.vic.z+.52*Math.cos(q.vic.yaw)-q.club.z);q.club.pitch=-.48");
  await verify("document.querySelector('#context').innerText.includes('Help Vic up')");await tap("KeyF");
  await verify("q.vic.down&&BayStreetAction.rising(q.vic.down)>.1");await snap("vic-standing");
  await verify("!q.vic.down");await verify("document.querySelector('#context').innerText.includes('Challenge Vic')");
  await tap("KeyF");await verify("q.club.game?.vic");await tap("KeyE");
  await walk(-8,-3.5);await walk(0,-3.5);await js("q.club.yaw=0;true");
  await key("keyDown","KeyW");try{await verify("q.club.z>1.15");}finally{await key("keyUp","KeyW");}
  await verify("!!(q.performer=q.club.actors[1])&&Math.hypot(q.performer.x-q.club.x,q.performer.z-q.club.z)<1.46");
  await js("q.club.yaw=Math.atan2(q.performer.x-q.club.x,q.performer.z-q.club.z);true");await tap("KeyB");
  await verify("q.performer.down?.fall?.settled");await walk(0,-.62);
  await js("q.club.yaw=Math.atan2(q.performer.x-q.club.x,q.performer.z-q.club.z);q.club.pitch=-.20");await snap("stage-landing");
  await verify("!q.performer.down",16000);
  await walk(0,-3.5);await js("q.club.yaw=Math.PI;true");
  await key("keyDown","KeyW");try{await verify("!document.querySelector('#mode').textContent.includes('Revue')&&q.h.x<86.5");}finally{await key("keyUp","KeyW");}
  await verify("!!(q.ride=q.fleet.find(v=>v.garageKey==='coupe@149.00,-22.80'))&&Math.hypot(q.ride.x-BayHotHeels.door.x,q.ride.z-BayHotHeels.door.z)<7&&BayDriving.clearance(q.ride,q.h)>.16");
  await approach(85.8,-93.5);
  await approach(87,-94.2);await approach(92.26,-94.2,.42);
  await verify("document.querySelector('#context').textContent.includes('Sol’s camera')");await tap("KeyF");
  await js("[...document.querySelectorAll('.sol-poses button')].find(b=>b.textContent==='Palma citrus ribbon').click()");
  await verify("document.querySelector('.sol-print')?.getAttribute('aria-label').includes('Palma citrus ribbon')");
  await snap("palma-ribbon-portrait");
  await js("[...document.querySelectorAll('.sol-poses button')].find(b=>b.textContent==='Vic’s red puck').click()");
  await verify("document.querySelector('.sol-print')?.getAttribute('aria-label').includes('Vic’s red puck')");
  await js("[...document.querySelectorAll('#panelBody button')].find(b=>b.innerText.includes('Take the picture')).click()");
  await verify("document.querySelector('#panel').hidden&&JSON.parse(localStorage.getItem('sundownBay.v1')).barberBook.print?.pose===3");
  await approach(87,-94.2);await js("q.rig.reset(q.h,Math.atan2(87-q.h.x,BayHotHeels.door.z-q.h.z));true");
  await key("keyDown","KeyW");
  try{await verify("document.querySelector('#context').innerText.includes('Come in for the late show')");}
  finally{await key("keyUp","KeyW");}
  await tap("KeyF");
  await verify("document.querySelector('#mode').textContent.includes('Revue')");
  await portraitWall();
  await verify("document.querySelector('.sol-print')?.getAttribute('aria-label').includes('Copper curls, Vic’s red puck')");
  await snap("red-puck-portrait");await tap("Escape");await quiet();
  await walk(-2.45,-1.86);await walk(0,-1.86);
  await walk(0,-3.8);await verify("document.querySelector('#context').innerText.includes('Step back outside')");
  await tap("KeyF");await verify("!document.querySelector('#mode').textContent.includes('Revue')&&document.querySelector('#context').innerText.includes('Come in for the late show')");
  console.log("PASS",mode,"ridge delivery, Sol’s haircut, June’s dance with a reload, saved bank shot, Vic’s six-puck match and recovery, return to Sol’s for the prize portrait and the club wall.");
  await boot("",observe+`{const round=BayOceanBeat.Round.prototype.step;
    BayOceanBeat.Round.prototype.step=function(dt,e){q.dispatch=e.call;return round.apply(this,arguments);};
    const fly=BayBackup.prototype.fly;BayBackup.prototype.fly=function(stars){
      const result=fly.apply(this,arguments),a=this.air;
      if(stars===5&&a){
        q.air=a;
        if(a.scanAge===a.age&&a.light===1&&a.beamFraction===1){
          q.lightHeight=a.spotY-q.ground(a.spotX,a.spotZ);
          q.clearance=a.y-q.ground(a.x,a.z);
          if(a.sees&&q.lightHeight>.17&&q.lightHeight<.23&&q.clearance>4)q.lit=(q.lit||0)+1;
        }
      }
      return result;};}`);
  await verify("q.dispatch&&q.h&&q.fleet");
  await js(`q.ride=q.fleet.find(v=>v.garageKey==="coupe@149.00,-22.80");
    Object.assign(q.ride,{x:96,z:521,yaw:-Math.PI/4});BayDriving.settle(q.ride);true`);
  await stage("BayDriving.world(q.ride,-1.9,0)");await tap("KeyE");await verify("q.driver===q.ride");
  await js("for(let n=0;n<5;n++)q.dispatch();true");await verify("q.lit>=3");
  await key("keyDown","KeyW");
  try{await verify("Math.hypot(q.ride.x-96,q.ride.z-521)>5&&q.air.sees");}
  finally{await key("keyUp","KeyW");}
  await snap("ridge-pursuit");await quiet();
  console.log("PASS",mode,"five-star ridge drive with Air One tracking the moving coupe",await js("({clearance:q.clearance,spotAboveRoad:q.lightHeight,litScans:q.lit})"));
  if(mode==="street"){
    await boot(`localStorage.removeItem("sundownBay.countyWarrant.v1");
      localStorage.setItem("sundownBay.v1",JSON.stringify({motorBook:{titles:{
        "cruiser@14.75,39.16":{name:"Guard Saltpan Tank",plate:"BAY 490",park:{x:72,z:29,yaw:0}}
      }}}));`,observe+`{const launch=BayStreetAction.Action.prototype.launch;q.fired=0;
      BayStreetAction.Action.prototype.launch=function(start,end,yaw,vehicle,guard){
        if(!guard)q.fired++;return launch.apply(this,arguments);
      };}`);
    await verify("q.h&&q.rig&&q.fleet?.some(v=>v.countyArmor==='tank')");
    await js("q.tank=q.fleet.find(v=>v.countyArmor==='tank');true");
    await stage("BayDriving.world(q.tank,-1.85,0)");
    await tap("KeyE");
    const ready="document.querySelector('#tankStatus:not([hidden])')?.textContent.includes('Fire cannon')";
    await verify("q.driver===q.tank&&"+ready);
    await snap("sunfish-tank-ready");
    await tap("KeyB");await tap("KeyB");
    await verify("q.fired===1&&document.querySelector('#tankStatus').textContent.includes('Ready in')");
    await snap("sunfish-tank-reload");
    await verify(ready);assert.equal(await js("q.fired"),1);await quiet();
    console.log("PASS entered a registered tank and used B with visible feedback and a shared cooldown.");
  }
};
