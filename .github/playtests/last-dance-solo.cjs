const assert=require("node:assert/strict");

// Sent to the isolated browser. Read the production framebuffer between the
// opaque street, the motorcycle and the photographer on one exposure.
function pressExposure(view,draw,items,bike){
  const parts={bike:[],rider:[],street:[]};
  for(const row of items){
    const name=row[0],near=Math.hypot(row[1]-bike.x,row[3]-bike.z)<2.5;
    const person=name==="moto-local/late-edition"||name.startsWith("coast-riders/")||["last-dance/press-helmet","last-dance/press-camera"].includes(name);
    const machine=name.startsWith("moto/heron")||name.startsWith("last-dance/press-");
    parts[near&&person?"rider":near&&machine?"bike":"street"].push(row);
  }
  const cpu=view.rasterActive,gl=view.gl,w=cpu?view.raster.width:gl.drawingBufferWidth,h=cpu?view.raster.height:gl.drawingBufferHeight;
  const read=()=>{
    if(cpu)return view.raster.pixels.slice();
    const bytes=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);return new Uint32Array(bytes.buffer);
  };
  const difference=(a,b)=>{let n=0;for(let i=0;i<a.length;i++)if(a[i]!==b[i])n++;return n;};
  draw.call(view,parts.street);const road=read();draw.call(view,parts.bike);const metal=read();
  draw.call(view,parts.rider);const frame=read(),bikePixels=difference(road,metal),riderPixels=difference(metal,frame);
  if(bikePixels<18||riderPixels<18)return null;
  const plate=document.createElement("canvas");plate.width=w;plate.height=h;
  const ink=plate.getContext("2d"),image=ink.createImageData(w,h),out=new Uint32Array(image.data.buffer);
  for(let y=0;y<h;y++)out.set(frame.subarray(y*w,(y+1)*w),(cpu?y:h-y-1)*w);
  ink.putImageData(image,0,0);
  return {bikePixels,riderPixels,renderer:cpu?"Street raster":"WebGL",negative:plate.toDataURL("image/jpeg",.93)};
}

module.exports=async function lastDanceSolo({js,key,tap,verify,boot,quiet,snap}){
  const observe=`{
    const camera=BayCamera.prototype.update;
    BayCamera.prototype.update=function(out,subject,car){
      q.rig=this;q.driver=car;
      const result=camera.apply(this,arguments),bike=q.story?.run?.bike;
      if(q.pressCamera&&bike&&car===q.coupe){
        const dx=car.x-bike.x,dz=car.z-bike.z,span=Math.max(1,Math.hypot(dx,dz)),boom=span*.64+2.8;
        const x=(car.x+bike.x)/2,z=(car.z+bike.z)/2,y=q.ground(x,z);
        // A camera on the far lane sees both profiles. From directly in front
        // of the coupe the pursuing motorcycle can disappear behind its roof.
        out.x=x+boom*(dx*.24-dz)/span;out.z=z+boom*(dz*.24+dx)/span;out.y=y+2.3;
        out.yaw=Math.atan2(x-out.x,z-out.z);out.pitch=Math.atan2(y+1-out.y,Math.hypot(out.x-x,out.z-z));out.focal=1.56;
      }
      return result;
    };
    const artists=BayHotHeels.occupants;
    BayHotHeels.occupants=function(r,t){q.club=r;return artists.apply(this,arguments);};
    const advance=BayLastDance.Show.prototype.step;
    BayLastDance.Show.prototype.step=function(){q.story=this;return advance.apply(this,arguments);};
    const model=BayView.prototype.draw;
    BayView.prototype.draw=function(id){if(id==="last-dance/fob")q.fobFrames=(q.fobFrames||0)+1;return model.apply(this,arguments);};
    const cast=BayLastDanceCast.streetActor;
    BayLastDanceCast.streetActor=function(view,make,pose){q.nessa=pose;return cast.apply(this,arguments);};
    const draw=BayView.prototype.drawPrint;
    BayView.prototype.drawPrint=function(id,canvas){
      if(id==="last-dance/one-sheet"&&canvas?.width>0)q.print=canvas;
      return draw.apply(this,arguments);
    };
    const bikes=BayView.prototype.drawStreetList;
    const exposePress=(${pressExposure.toString()});
    BayView.prototype.drawStreetList=function(list){
      const rider=list.find(p=>p[0]==="moto-local/late-edition");
      if(rider){
        q.bikeFrames=(q.bikeFrames||0)+1;
        if(q.pressCamera){
          const photo=this.project(rider[1],rider[2]+.8,rider[3]),coupe=this.project(q.coupe.x,q.ground(q.coupe.x,q.coupe.z)+.85,q.coupe.z);
          if([photo,coupe].every(p=>p&&p.x>.09*innerWidth&&p.x<.91*innerWidth&&p.y>.14*innerHeight&&p.y<.79*innerHeight)
            &&Math.abs(photo.x-coupe.x)>innerWidth*.19){
            q.pressFrames=(q.pressFrames||0)+1;
            if(!q.pressProof&&q.story.run.bike?.exposure>2.5){
              q.pressProof=exposePress(this,bikes,list,q.story.run.bike);return;
            }
          }
        }
      }
      return bikes.apply(this,arguments);
    };
  }`;
  const hint=text=>"document.querySelector('#context:not([hidden])')?.textContent.includes("+JSON.stringify(text)+")";
  const book="JSON.parse(localStorage.getItem('sundownBay.v1')).lastDance";
  const foot=expr=>js(`{const p=${expr};Object.assign(q.h,{x:p.x,z:p.z,y:q.ground(p.x,p.z),yaw:p.yaw||0});q.rig.reset(q.h,q.h.yaw);true;}`);
  async function clubWalk(x,z){
    await js(`q.club.yaw=Math.atan2(${x}-q.club.x,${z}-q.club.z);true`);
    await key("keyDown","KeyW");
    try{await verify(`Math.hypot(q.club.x-(${x}),q.club.z-(${z}))<.40`);}
    finally{await key("keyUp","KeyW");}
  }
  async function trustedSession(){
    // A pre-session save belongs to a returning player who already earned Nessa's trust.
    await boot(`{
      const key="sundownBay.v1",save=JSON.parse(localStorage.getItem(key));
      save.lastDance.trusted=true;save.lastDance.ticket=null;localStorage.setItem(key,JSON.stringify(save));
    }`,observe);
    await verify("q.h&&q.rig&&q.fleet");
    const wallet="JSON.parse(localStorage.getItem('sundownBay.v1')).wallet",before=await js(wallet);
    const oldPoster=await js(book+".poster");
    await foot("({...BayHotHeels.door,x:86.98,yaw:Math.PI/2})");
    await verify(hint("Come in for the late show"));await tap("KeyF");
    await verify("q.club&&document.querySelector('#mode').textContent.includes('Revue')");
    await clubWalk(0,.84);await js("Object.assign(q.club,{yaw:0,pitch:.12});true");
    await verify(hint("After Hours Session"),45000);await verify("q.club.actors[1].keyOffer&&Math.abs(q.club.actors[1].z-1.72)<.15");
    await snap("after-hours-keys");await tap("KeyF");await verify("q.story?.run?.phase==='pickup'&&q.story.run.session");
    const id=await js("q.story.run.id");
    await clubWalk(0,-3.78);await verify(hint("Step back outside"));await tap("KeyF");
    await verify("!document.querySelector('#mode').textContent.includes('Revue')");
    await js("q.coupe=q.fleet.find(v=>v.garageKey===BayLastDanceStreet.key);true");
    await foot("BayDriving.world(q.coupe,-1.65,0)");await tap("KeyE");
    await verify("q.driver===q.coupe&&q.story.run.driver==='solo'");
    await js("Object.assign(q.coupe,BayLastDanceStreet.front,{z:BayLastDanceStreet.front.z-5.1});BayDriving.settle(q.coupe);true");
    await key("keyDown","KeyW");try{await verify("q.coupe.z>BayLastDanceStreet.front.z-3.35");}finally{await key("keyUp","KeyW");}
    await key("keyDown","Space");try{await verify("q.story.run.ready==='front'");}finally{await key("keyUp","Space");}
    await tap("KeyF");await verify("q.story.run.phase==='getaway'&&q.nessa?.seated===1");
    assert.equal(await js("!!q.story.run.bike||q.story.run.photo"),false);
    await verify("document.querySelector('#objective').innerText.includes('Sol FM')");
    await js("Object.assign(q.coupe,BayLastDanceStreet.drop);BayDriving.settle(q.coupe);q.bungalowTest=q.story.run.elapsed;true");
    await verify("q.story.run.elapsed>q.bungalowTest+3&&q.story.run.phase==='getaway'");assert.equal(await js(wallet),before);
    await js("Object.assign(q.coupe,BayLastDanceStreet.sessionDrop);BayDriving.settle(q.coupe);q.rig.reset(q.coupe,Math.PI/2);q.rig.lastLook=1e8;true");
    await verify("q.story.run.phase==='handoff'");assert.equal(await js(wallet),before);await snap("after-hours-sol-fm");
    await quiet();await boot("",observe);await verify("q.h&&q.rig&&q.story?.run?.phase==='handoff'");
    assert.equal(await js("q.story.run.id"),id);assert.equal(await js(wallet),before);
    await js("q.coupe=q.fleet.find(v=>v.garageKey===BayLastDanceStreet.key);true");
    await verify("Math.hypot(q.coupe.x-BayLastDanceStreet.sessionDrop.x,q.coupe.z-BayLastDanceStreet.sessionDrop.z)<4");
    if(await js("document.querySelector('#mode').textContent.includes('Revue')")){
      await clubWalk(0,-3.78);await tap("KeyF");await verify("!document.querySelector('#mode').textContent.includes('Revue')");
    }
    // Close the final few metres on foot with the production movement and interaction controls.
    await foot("({...BayLastDanceStreet.sessionDesk,x:BayLastDanceStreet.sessionDesk.x-3.25,yaw:Math.PI/2})");
    await key("keyDown","KeyW");try{await verify("Math.hypot(q.h.x-BayLastDanceStreet.sessionDesk.x,q.h.z-BayLastDanceStreet.sessionDesk.z)<1.65",10000);}finally{await key("keyUp","KeyW");}
    await verify("document.querySelector('#context:not([hidden])')?.innerText.toLowerCase().includes('reel')");
    await verify(`(()=>{const distance=Math.round(Math.hypot(q.h.x-BayLastDanceStreet.sessionDesk.x,q.h.z-BayLastDanceStreet.sessionDesk.z));
      return distance<=2&&document.querySelector("#objectiveText").textContent.endsWith(" · "+distance+" m");})()`);
    await snap("after-hours-engineer");await tap("KeyF");
    await verify("q.story.run.phase==='won'&&q.story.run.pay===650&&"+book+".receipts.includes("+JSON.stringify(id)+")");
    assert.equal(await js(wallet),before+650);assert.deepEqual(await js(book+".poster"),oldPoster);
    await boot("",observe);await verify("q.h&&q.rig");
    assert.equal(await js(wallet),before+650);assert.equal(await js(book+".ticket"),null);
    assert.equal(await js(book+".receipts.filter(s=>s==="+JSON.stringify(id)+").length"),1);
    await quiet();console.log("PASS After Hours Session: an existing trusted save received the radio fare, the bungalow paid nothing, and Nessa’s $650 reel handoff survived two page reloads with one receipt.");
  }
  try{
    await boot("",observe);await verify("q.h&&q.rig&&q.fleet");
    await foot("({...BayHotHeels.door,x:86.98,yaw:Math.PI/2})");
    await verify(hint("Come in for the late show"));await tap("KeyF");
    await verify("q.club&&document.querySelector('#mode').textContent.includes('Revue')");
    await clubWalk(0,.84);await js("Object.assign(q.club,{yaw:0,pitch:.12});true");
    await verify(hint("Take Nessa’s keys"),45000);
    await verify("q.fobFrames>=2&&q.club.actors[1].keyOffer===1&&Math.abs(q.club.actors[1].z-1.72)<.08");
    await snap("last-dance-keys");await tap("KeyF");
    await verify("q.story?.run?.phase==='pickup'&&"+book+"?.ticket?.id===q.story.run.id");
    await verify("q.club.actors[1].keyOffer===0&&q.club.actors[1].z<1.12");
    await clubWalk(0,-3.78);await verify(hint("Step back outside"));await tap("KeyF");
    await verify("!document.querySelector('#mode').textContent.includes('Revue')");
    await js("q.coupe=q.fleet.find(v=>v.garageKey===BayLastDanceStreet.key);true");
    await foot("BayDriving.world(q.coupe,-1.65,0)");await tap("KeyE");
    await verify("q.driver===q.coupe&&q.story.run.driver==='solo'");
    await verify(hint("GPS to front curb"));await tap("KeyG");await verify(hint("GPS to service alley"));
    // Drive off the original parking spot. Aim the last few metres from a controlled
    // approach so passing traffic cannot randomly turn this screenshot into a chase.
    const first=await js("q.coupe.z");
    await key("keyDown","KeyW");try{await verify("q.coupe.z>"+(first+3));}finally{await key("keyUp","KeyW");}
    await js("Object.assign(q.coupe,BayLastDanceStreet.front,{z:BayLastDanceStreet.front.z-4.7});BayDriving.settle(q.coupe);true");
    await key("keyDown","KeyW");try{await verify("q.coupe.z>BayLastDanceStreet.front.z-3.35");}finally{await key("keyUp","KeyW");}
    await key("keyDown","Space");try{await verify(hint("Call Nessa to the front curb"));}finally{await key("keyUp","Space");}
    await js("q.rig.reset(q.coupe,-Math.PI/2);q.rig.lastLook=1e8;true");
    await tap("KeyF");await verify("q.story.run.phase==='boarding'&&q.nessa&&q.nessa.seated<.3");
    await verify("q.coupe.revueDoor>.15||q.story.run.phase==='getaway'");
    await snap("last-dance-boarding");await verify("q.story.run.phase==='getaway'&&q.nessa?.seated===1&&q.bikeFrames>0");
    await js("q.pressCamera=true;true");
    await verify("q.pressFrames>=2&&q.pressProof");
    await snap("last-dance-photographer");await snap("last-dance-press-negative",await js("q.pressProof.negative"));
    console.log("Photographer on the road",await js("({bike:q.pressProof.bikePixels,rider:q.pressProof.riderPixels,renderer:q.pressProof.renderer})"));
    await js("q.pressCamera=false;true");
    await verify("q.story.run.photo&&"+book+"?.poster?.plate===q.coupe.plate",40000);
    const actual=await js("({kind:q.coupe.kind,color:q.coupe.color,plate:q.coupe.plate})");
    assert.deepEqual(await js(book+".poster"),actual);
    await js("Object.assign(q.coupe,BayLastDanceStreet.drop);BayDriving.settle(q.coupe);true");
    await verify("q.story.run.dropTime>.85&&q.nessa?.seated===0");await snap("last-dance-garden-gate");
    await verify("q.story.run.phase==='won'&&q.story.run.pay===180&&"+book+".receipts.includes(q.story.run.id)");
    await tap("KeyE");await verify("!q.driver");await quiet();
    await boot("",observe);await verify("q.h&&q.rig");assert.deepEqual(await js(book+".poster"),actual);
    await foot("({...BayTakePoster.place,yaw:Math.PI/2})");await verify(hint("Cine Luna poster"));
    await verify("q.print?.width>0");await snap("last-dance-lobby-wall");await tap("KeyF");
    await verify("document.querySelector('#panel[data-screen=take-poster]:not([hidden]) .take-print[aria-label^=\"Last Dance\"]')");
    const prints=await js("[...document.querySelectorAll('#panelBody .take-print')].map(c=>c.getAttribute('aria-label'))");
    assert(prints.some(s=>s?.startsWith("One Good Take."))&&prints.some(s=>s?.includes(actual.plate)));
    assert(await js("q.print.toDataURL()===document.querySelector('.take-print[aria-label^=\"Last Dance\"]').toDataURL()"));
    await js("document.querySelector('.take-print[aria-label^=\"Last Dance\"]').scrollIntoView({block:'center'});true");
    await snap("last-dance-cine-luna");await quiet();
    console.log("PASS Last Dance solo: watched the closing beat, took Nessa’s keys, drove the coupe, called her to the front curb, photographed and delivered her. Both posters survived reload.",actual);
    await trustedSession();
  }catch(error){
    await snap("last-dance-stopped");
    console.error("Last Dance state",await js("({room:window.q?.club&&[q.club.x,q.club.z,q.club.lastDanceStage],story:window.q?.story?.run,actor:window.q?.nessa,car:window.q?.coupe&&[q.coupe.x,q.coupe.z,q.coupe.speed]})").catch(()=>null));
    throw error;
  }
};
