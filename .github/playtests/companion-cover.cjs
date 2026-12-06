const assert=require("node:assert/strict");

module.exports=async function companionCover({js,tap,waitFor,tab,mode}){
  await js(`window.coverTest={ride:crew.afternoon.vehicle};
    {const step=BayOceanBeat.Round.prototype.step;
      BayOceanBeat.Round.prototype.step=function(dt,env){
        coverTest.beat=this;coverTest.ground=env.ground;return step.apply(this,arguments);
      };
      const update=BayCamera.prototype.update;
      BayCamera.prototype.update=function(){coverTest.camera=this;return update.apply(this,arguments);};
      const tick=BayStreetAction.Action.prototype.tick;
      BayStreetAction.Action.prototype.tick=function(){
        const q=coverTest,v=q.ride,a=q.beat?.actor;
        if(a&&q.watching)for(const t of this.traces){
          if(Math.hypot(t.x-a.x,t.z-a.z)<1&&Math.hypot(t.ex-v.x,t.ez-v.z)<3)q.incoming=true;
          if(q.incoming&&Math.hypot(t.ex-a.x,t.ez-a.z)<.3&&Math.hypot(t.x-v.x,t.z-v.z)<2.5){
            const point=BayDriving.local(v,t.x,t.z);
            if(point.x>.45)q.reply=true;
          }
        }
        return tick.apply(this,arguments);
      };
    }true`);
  await waitFor("coverTest.beat&&coverTest.ground&&coverTest.camera");
  await js(`{const q=coverTest,v=q.ride,a=q.beat.actor;
    Object.assign(v,{x:72,z:40,yaw:0});BayDriving.settle(v);
    Object.assign(a,{x:76,z:49,y:q.ground(76,49),yaw:Math.PI});
    q.beat.phase="post";q.beat.seat=0;q.beat.time=65;q.watching=true;
  }true`);
  const order=name=>`[...document.querySelectorAll('#panelBody button')].find(b=>b.querySelector('strong')?.textContent.endsWith(${JSON.stringify(name)}))`;
  await tab();await waitFor(order(" to return fire"));await js(order(" to return fire")+".click()");
  await tab();await waitFor(order(" to hold fire"));
  await tap("Digit1");await waitFor("document.querySelector('#streetWeapon:not([hidden])')?.textContent.includes('8 / 8')");
  assert(await js("!coverTest.incoming&&!coverTest.reply&&!coverTest.beat.actor.down"));
  await js("coverTest.camera.reset(coverTest.ride,-Math.PI/2);true");
  await tap("KeyB");await waitFor("coverTest.incoming",15000);
  await waitFor("coverTest.reply&&coverTest.beat.actor.down",12000);
  assert(await js("crew.afternoon.seated&&crew.afternoon.vehicle===coverTest.ride&&document.querySelector('#streetWeapon').textContent.includes('7 / 8')"));
  assert.equal(await js("audioStarts+cursorRequests"),0);
  console.log("PASS",mode,"the invited passenger boarded at the motel, obeyed the return-fire order and answered an incoming patrol shot from the passenger window. The driver spent one round and kept the car.");
};
