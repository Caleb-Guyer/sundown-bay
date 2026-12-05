const assert=require("node:assert/strict");

// The field here belongs to the race just driven through gate two. Watch those
// exact three vehicles go back to the paddock before approaching their drivers.
module.exports=async function palmaPits({js,key,tap,verify,stage,snap,mode}){
  await key("keyDown","Space");
  try{await verify("Math.abs(q.parkCar.speed)<.25");}finally{await key("keyUp","Space");}
  await js("q.palmaField=q.fleet.filter(v=>v.parkDriver);q.lastPositions=q.palmaField.map(v=>[v.x,v.z]);true");
  await tap("KeyE");await verify("!q.driver&&!q.seat&&document.querySelector('#motorPosition').hidden");
  await verify("q.palmaField.length===3&&q.palmaField.every(v=>q.fleet.includes(v))");
  await verify("q.palmaField.every((v,i)=>Math.hypot(v.x-q.lastPositions[i][0],v.z-q.lastPositions[i][1])>3)",25000);
  await verify("q.palmaField.every(v=>!v.parkDriver&&!v.palmaExiting&&q.fleet.includes(v)&&Math.abs(v.speed)<.02)&&BayPalmaPaddock.people.filter(p=>!p.arrival&&q.palmaField.includes(p.car)).length===3",150000);
  for(const distance of await js("q.palmaField.map(v=>{const bay=BayMotorPark.pitBay(v.palmaTeam);return Math.hypot(v.x-bay.x,v.z-bay.z);})"))
    assert(distance<1,"Rival stopped outside its pit bay: "+distance);
  await js("q.pitDriver=BayPalmaPaddock.people.find(p=>p.number===14);q.trophy=q.pitDriver.car;true");
  await stage("({x:q.pitDriver.x+.35,z:q.pitDriver.z+2.05,yaw:Math.atan2(-.35,-2.05)})");
  await js("q.rig.reset(q.h,Math.atan2(q.pitDriver.x-q.h.x,q.pitDriver.z-q.h.z));true");
  await verify("document.querySelector('#context').innerText.includes('Talk to '+q.pitDriver.name)");
  if(mode==="street"){
    await js(`{const draw=BayView.prototype.drawStreetList;
      BayView.prototype.drawStreetList=function(items){
        if(items.some(([name,x,y,z])=>name==="palma/driver-"+q.pitDriver.number&&Math.hypot(x-q.pitDriver.x,z-q.pitDriver.z)<.05)){
          q.rivalPainted=true;BayView.prototype.drawStreetList=draw;
        }
        return draw.apply(this,arguments);
      };}`);
  }else{
    await js(`{const paint=window.drawBayMap,shirt=parseInt(q.pitDriver.shirt.slice(1),16);
      window.drawBayMap=function(ctx,state){
        const result=paint(ctx,state);
        if(state.mode==="street"){
          const a=state.rotation||0,dx=(q.pitDriver.x-state.cx)*state.scale,dy=(state.cz-q.pitDriver.z)*state.scale;
          const x=ctx.canvas.width/2+dx*Math.cos(a)+dy*Math.sin(a),y=ctx.canvas.height/2-dx*Math.sin(a)+dy*Math.cos(a);
          if(x>9&&y>9&&x<ctx.canvas.width-9&&y<ctx.canvas.height-9){
            const pixels=ctx.getImageData(Math.floor(x)-8,Math.floor(y)-8,17,17).data;
            for(let i=0;i<pixels.length;i+=4)if((pixels[i]<<16|pixels[i+1]<<8|pixels[i+2])===shirt){
              q.rivalPainted=true;window.drawBayMap=paint;break;
            }
          }
        }
        return result;
      };}`);
  }
  await verify("q.rivalPainted");
  await tap("KeyF");await verify("document.querySelector('#speech:not([hidden]) strong')?.textContent===q.pitDriver.name");await snap("palma-pit-driver");
  await verify("document.querySelector('#context').innerText.includes('Mark '+BayPalmaPaddock.nextEvent(q.pitDriver).name)");
  await tap("KeyH");await verify("JSON.parse(localStorage.getItem('sundownBay.v1')).civic.nav?.id===BayPalmaPaddock.nextEvent(q.pitDriver).id");
  await stage("BayDriving.world(q.trophy,-1.9,0)");
  await tap("KeyE");await verify("q.driver===q.trophy&&!q.seatTransfer");
  await tap("KeyF");await verify("document.querySelector('#speech:not([hidden])').innerText.includes('glovebox')");
  await js("Object.assign(q.trophy,{x:-109,z:-17,yaw:0});BayDriving.settle(q.trophy);true");
  await verify("document.querySelector('#context').textContent.includes('Upgrades & paint')");await tap("KeyF");
  const register="Array.from(document.querySelectorAll('#panelBody button')).find(b=>b.textContent.includes('Register vehicle'))";
  await verify(register+"&&!"+register+".disabled");await js(register+".click()");
  await verify("JSON.parse(localStorage.getItem('sundownBay.v1')).motorBook.titles[q.trophy.garageKey]?.plate===q.trophy.plate");
  await tap("Escape");await tap("KeyE");await verify("!q.driver&&!q.seat");
  await stage("BayDriving.world(q.parkCar,-1.9,0)");await tap("KeyE");await verify("q.driver===q.parkCar");
}
