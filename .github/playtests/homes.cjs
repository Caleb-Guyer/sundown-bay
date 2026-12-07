const assert=require("node:assert/strict");

function observeHomes(q,mode){
  const street=mode==="street",paint=street?"draw":"map",supper=street?"supperDraw":"supperMap";
  const rooms=BayHomeRooms,base=rooms[paint],food=rooms[supper];q.homeArt={};
  // Sample the first finished room mesh or plan, and count the two actual
  // plate draws on the served table. All operations go to the real renderer.
  function record(object,names,draw,seen){
    const restore=[];
    for(const name of names){const fn=object[name],own=Object.hasOwn(object,name);
      object[name]=function(...a){seen(name,a);return fn.apply(this,a);};
      restore.push(()=>{if(own)object[name]=fn;else delete object[name];});
    }
    try{return draw();}finally{for(const done of restore)done();}
  }
  rooms[paint]=function(surface,place){
    if(q.homeArt[place])return base.apply(this,arguments);
    let count=0,hash=2166136261;const colors=new Set();
    const result=record(surface,street?["box","cyl"]:["drawImage"],()=>base.call(this,surface,place),(name,a)=>{
      if(street){
        count++;colors.add(a.at(-1));for(const ch of name+a.join(","))hash=Math.imul(hash^ch.charCodeAt(0),16777619);
      }else{
        // The furnished plan is painted once on its own canvas, then blitted.
        const sheet=a[0],rgba=sheet.getContext("2d").getImageData(0,0,sheet.width,sheet.height).data;
        for(let i=0;i<rgba.length;i+=4*17){
          if(!rgba[i+3])continue;
          const rgb=rgba[i]<<16|rgba[i+1]<<8|rgba[i+2];colors.add(rgb);hash=Math.imul(hash^rgb,16777619);count++;
        }
      }
    });q.homeArt[place]={count,hash,colors:colors.size};return result;
  };
  rooms[supper]=function(surface,...args){
    const r=street?args[1]:args[0];if(r.supper?.phase!=="served"||q.servedPlates===2)return food.call(this,surface,...args);
    let count=0;const result=record(surface,[street?"draw":"arc"],()=>food.call(this,surface,...args),(_,a)=>{
      if(street?a[0]==="home/supper/meal":a[2]===.19&&surface.fillStyle==="#e1e2cd")count++;
    });q.servedPlates=count;return result;
  };
}

function floorRoute(room,to,clear){
  // Furniture occupies fractions of a wall tile. Test the whole walking segment,
  // including both off-grid ends, against the same floor collision as a player.
  const point=(x,z)=>({x,z}),id=p=>p.x+","+p.z;
  function pass(a,b){
    const count=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.12));
    for(let i=0;i<=count;i++){
      const x=a.x+(b.x-a.x)*i/count,z=a.z+(b.z-a.z)*i/count;
      const margin=.27+Math.min(.15,Math.hypot(x-origin.x,z-origin.z)*.3,Math.hypot(x-to.x,z-to.z)*.3);
      if(!clear(room,x,z,margin))return false;
    }
    return true;
  }
  const origin=point(room.x,room.z),queue=[origin],prev=new Map([[id(origin),null]]);
  for(let i=0;i<queue.length;i++){
    const p=queue[i];
    if(Math.hypot(p.x-to.x,p.z-to.z)<1.2&&pass(p,to)){
      const path=[to];for(let at=p;at;at=prev.get(id(at)))path.unshift(at);
      const turns=[];
      for(let n=0;n<path.length-1;){let j=path.length-1;while(j>n+1&&!pass(path[n],path[j]))j--;turns.push(path[j]);n=j;}
      return turns;
    }
    for(const [dx,dz] of [[0,1],[1,0],[0,-1],[-1,0],[1,1],[-1,1],[1,-1],[-1,-1]]){
      const next=point(Math.round(p.x*2+dx)/2,Math.round(p.z*2+dz)/2),k=id(next);
      if(!prev.has(k)&&pass(p,next)){prev.set(k,p);queue.push(next);}
    }
  }
  throw Error("No floor route in "+room.place+" from "+id(room)+" to "+id(to));
}

module.exports=async function homes({js,key,tap,verify,boot:bootPage,quiet,snap,data,civic,mode,stereo}){
  const bill=mode==="street"?"file":"broadcast",lead=mode==="street"?"guest":"frankie";
  const other=lead==="guest"?"frankie":"guest",home=mode==="street"?"flats":"cottage";
  const empty="document.querySelector('#panel').hidden";
  const panel=id=>"document.querySelector('#panel[data-screen="+id+"]:not([hidden])')";
  const owns=id=>civic+".houses.includes("+JSON.stringify(id)+")";
  const location=id=>"BayCivicLife.sites.find(p=>p.id==="+JSON.stringify(id)+")";
  const address=civic+".addresses."+lead,meal=civic+".supper";
  const boot=(seed="")=>bootPage(seed,"("+observeHomes.toString()+")(q,"+JSON.stringify(mode)+");");
  const art={};
  async function pressLabel(label){
    const selector="[...document.querySelectorAll('#panelBody button')].find(b=>b.querySelector('strong')?.textContent==="+JSON.stringify(label)+")";
    await verify("!!("+selector+")");await js(selector+".click();true");
  }
  async function outside(id){
    await verify(civic+".room===null&&q.h&&Math.hypot(q.h.x-"+location(id)+".x,q.h.z-"+location(id)+".z)<2");
    // A later visit to the same address instantiates a new room at the entrance.
    // Drop the departed object's doorway pose before watching its replacement.
    await js("q.r=null;q.paintedRoom=null");
  }
  async function inside(id){
    await verify("q.r?.place==="+JSON.stringify(id)+"&&q.paintedRoom===q.r&&"+civic+".room?.place==="+JSON.stringify(id));
  }
  async function door(id){
    await js("{const p="+location(id)+";Object.assign(q.h,{x:p.x,z:p.z,y:q.ground(p.x,p.z)});}");
    await verify("document.querySelector('#context').innerText.includes("+location(id)+".name)");
    await tap("KeyF");await verify(panel("civic-"+id));
  }
  async function useAt(p,code="KeyF"){
    await js(`{const points=(${floorRoute.toString()})(q.r,${JSON.stringify(p)},BayCivicLife.clear),r=q.r;
      q.homeWalk=true;let index=0;
      function turn(){
        if(!q.homeWalk)return;
        while(index<points.length&&Math.hypot(r.x-points[index].x,r.z-points[index].z)<(index===points.length-1?.19:.09))index++;
        if(index===points.length){q.homeWalk=false;dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW',bubbles:true}));return;}
        const to=points[index];r.yaw=Math.atan2(to.x-r.x,to.z-r.z);requestAnimationFrame(turn);
      }turn();}`);
    if(await js("q.homeWalk")){
      await key("keyDown","KeyW");
      try{await verify("!q.homeWalk",35000);}finally{await key("keyUp","KeyW");await js("q.homeWalk=false");}
    }
    await tap(code);
  }
  async function leave(id){await useAt({x:10,z:20});await outside(id);}
  async function keyHooks(){await useAt({x:15,z:15});await verify(panel("motor-keys"));}
  async function dismiss(){if(!await js(empty))await tap("Escape");await verify(empty);}
  async function markProperty(id,caption){
    await tap("KeyM");
    const select="document.querySelector('select[aria-label=\"Route to a property\"]')";
    await verify(select);
    const label=await js(`[...${select}.options].find(option=>option.value===${JSON.stringify(id)})?.textContent`);
    assert(label?.includes(caption),id+" property label: "+label);
    await js(`{const picker=${select};picker.value=${JSON.stringify(id)};picker.dispatchEvent(new Event("change",{bubbles:true}));}`);
    await verify(civic+".nav?.kind==='house'&&"+civic+".nav.id==="+JSON.stringify(id));
    await dismiss();await verify("q.radar?.target?.kind==='house'&&q.radar.target.id==="+JSON.stringify(id));
  }

  if(stereo)return require("./home-stereo.cjs")({js,key,tap,verify,boot,quiet,snap,data,mode,
    lead,other,home,location,inside,leave,door,panel,pressLabel,useAt,empty});

  // A new free-roam save with no deed still starts outside the Marlin Motel.
  await boot();await verify("q.h&&Math.hypot(q.h.x-151,q.h.z+27)<1&&!q.r");
  await boot(`{const s=${data};s.wallet=1400;s.civic={chapter:'closed',choice:'${bill}',porch:'${bill}'};
    s.threads={rev:2,owned:['garnet'],wear:{guest:'street',frankie:'street'}};
    localStorage.setItem('sundownBay.v1',JSON.stringify(s));
    localStorage.setItem('sundownBay.secondUnit.v1',JSON.stringify({met:true,lead:'${lead}',guest:{x:151,z:-27,yaw:0},frankie:{x:140,z:-26,yaw:0}}));}`);
  await verify("q.h&&"+data+".wallet===1400");
  await markProperty("flats","For sale");
  await boot();await verify("q.h&&q.radar?.target?.id==='flats'&&q.radar.target.kind==='house'");
  await js("{const p="+location("flats")+";Object.assign(q.h,{x:p.x,z:p.z+3.4,y:q.ground(p.x,p.z+3.4)});}");
  await verify("Math.abs(q.h.z-"+location("flats")+".z-3.4)<.2&&q.radar?.target?.id==='flats'");
  for(const [id,balance] of [["flats",940],["cottage",160]]){
    await door(id);await pressLabel("Buy the property");await inside(id);
    assert.equal(await js(data+".wallet"),balance);assert(await js(owns(id)));
    await verify("q.homeArt."+id+"?.count>40&&q.homeArt."+id+".colors>=8");art[id]=await js("q.homeArt."+id);
    await snap(id);
    await boot();await inside(id);
    if(id===home){
      await useAt({x:15,z:5});await verify(panel("civic-wardrobe"));await pressLabel("Garnet stage suit");
      await verify(empty+"&&"+data+".threads.wear."+lead+"==='garnet'");
      await keyHooks();await pressLabel("Make this my address");await verify(address+"==="+JSON.stringify(home));
      assert(!await js(civic+".addresses."+other));await dismiss();
    }
    await leave(id);await door(id);await pressLabel("Go inside");await inside(id);
    assert.equal(await js(data+".wallet"),balance);await leave(id);
  }
  assert.notEqual(art.flats.hash,art.cottage.hash,"The two interiors must paint different geometry");
  const fruit=civic+".fruit",balance=mode==="street"?154:160;
  if(mode==="street"){
    await js("{const s=BayStreetArt.seller,p=BayDriving.world(s,0,1.35);Object.assign(q.h,{x:p.x,z:p.z,y:q.ground(p.x,p.z)});}");
    await tap("KeyG");await verify(panel("cart-fruit"));await pressLabel("Buy a bag of oranges");
    await verify(data+".wallet===154&&"+fruit+".bags.guest===3");await dismiss();
    await door(home);await pressLabel("Go inside");await inside(home);
    const counter=await js("BayHomeRooms.fruit(q.r.place).approach");
    await useAt(counter,"KeyG");await verify(fruit+".bags.guest===0&&"+fruit+".bowls.flats===3");
    await js("{const c=BayHomeRooms.fruit(q.r.place).counter;q.r.yaw=Math.atan2(c.x-q.r.x,c.z-q.r.z);q.r.pitch=-.27;}");
    await snap("bowl");await tap("KeyG");await verify(fruit+".bowls.flats===2");
    await leave(home);
  }
  // Both deeds are shared. Only the protagonist who moved in chose this address.
  await boot();await inside(home);assert.deepEqual(await js(civic+".houses"),["flats","cottage"]);
  if(mode==="street")assert.equal(await js(fruit+".bowls.flats"),2);
  assert.equal(await js(data+".threads.wear."+lead),"garnet");
  await keyHooks();await snap("address");await dismiss();

  const anchors=await js("BayHomeRooms.supper("+JSON.stringify(home)+")");
  const supperAt=async part=>useAt(anchors[part]);
  await supperAt("invitation");await verify(meal+"?.phase==='plates'&&q.r.supper?.guest");
  assert.equal(await js("q.r.supper.guest.name"),mode==="street"?"Nurse Pilar":"Meli Funes");
  await supperAt("sideboard");await verify(meal+".phase==='carrying'");
  await boot();await inside(home);await verify("q.r.supper?.phase==='carrying'");
  await supperAt("setting");await verify(meal+".phase==='served'&&q.servedPlates===2");
  await js("q.r.yaw=Math.atan2("+anchors.table.x+"-q.r.x,"+anchors.table.z+"-q.r.z);q.r.pitch=-.32;true");
  await snap("supper");
  await supperAt(mode==="street"?"guest":"tin");await verify(meal+".phase==='finished'");
  const portion=mode==="street"?"guest":"leona";assert.equal(await js(meal+".portion"),portion);
  await leave(home);await boot();await inside(home);assert.equal(await js(meal+".portion"),portion);
  await useAt({x:5,z:5});await verify("q.r.supper?.phase==='morning'");
  await leave(home);await door("flats");
  const memory=mode==="street"?"Leona taps her rent card.":"Leona hums a few bars.";
  await verify(panel("civic-flats")+".textContent.includes("+JSON.stringify(memory)+")");await dismiss();
  await door(home);await pressLabel("Go inside");await inside(home);
  await supperAt("invitation");await verify(meal+".remembered===true");await snap("morning");

  await leave(home);
  // Check the route away from the front step, where arrival clears a nearby pin.
  await js("Object.assign(q.h,{x:151,z:-27,y:q.ground(151,-27)});true");
  await markProperty(home,"Your address");
  await tap("KeyJ");const storyTab="document.querySelector('#pause-tab-story')";
  await verify(storyTab);await js(storyTab+".click()");
  const chapter="[...document.querySelectorAll('#panelBody li')].find(row=>row.querySelector('strong')?.textContent==='A Place at the Table')";
  await verify("!!("+chapter+")");
  assert.equal(await js(chapter+".querySelector('small')?.textContent"),"Complete");
  const destination=await js(location(home)),entry=await js(chapter+".querySelector('p').textContent");
  assert(entry.includes(mode==="street"?"Pilar":"Meli"),entry);
  assert(entry.includes(destination.name),entry);assert(entry.includes(mode==="street"?"recipe":"guava sweets"),entry);
  const route=chapter+".querySelector('[data-journal=supper-route]')";
  await verify("!!("+route+")");assert.equal(await js(route+".textContent"),"Mark "+destination.name);await js(route+".click()");
  await verify(empty+"&&q.radar?.target&&Math.hypot(q.radar.target.x-("+destination.x+"),q.radar.target.z-("+destination.z+"))<.1");
  assert.equal(await js(meal+".portion"),portion);assert.equal(await js(meal+".remembered"),true);
  console.log("PASS",mode,"opened the completed supper chapter in Story and marked",destination.name,"from the Marlin sidewalk.");
  await boot(`{const s=${data};s.civic.room={place:'county',step:0};localStorage.setItem('sundownBay.v1',JSON.stringify(s));}`);
  await inside("county");assert.equal(await js(address),home);
  await boot(`{const s=${data};s.civic.room=null;localStorage.setItem('sundownBay.v1',JSON.stringify(s));
    localStorage.setItem('sundownBay.publicRecord.v1',JSON.stringify({intro:false,stage:'meet'}));}`);
  await verify("!document.querySelector('#chapterFilm').hidden&&!q.r");assert.equal(await js(address),home);
  await boot("localStorage.setItem('sundownBay.publicRecord.v1',JSON.stringify({intro:true,stage:'meet'}));");
  await inside(home);await keyHooks();await pressLabel("Return to last location");await verify("!"+address);await dismiss();
  await leave(home);await boot();await verify("q.h&&!q.r");await outside(home);
  assert.equal(await js(data+".wallet"),balance);
  await tap("KeyJ");await js("document.querySelector('#pause-tab-achievements').click()");
  const claim="[...document.querySelectorAll('.award-line')].find(a=>a.querySelector('strong')?.textContent==='Room for two')";
  await verify(claim+"?.querySelector('button')?.textContent==='Claim $60'");
  await js("{const pay="+claim+".querySelector('button');pay.click();pay.click();}");
  await verify(data+".motorBook.claims.supper&&"+data+".wallet==="+(balance+60));
  await verify(claim+".textContent.includes('Paid')");await quiet();
  console.log("PASS",mode,"both purchased homes, distinct furnished rooms, wardrobe, private address and later Play; custody and opening precedence; hosted supper, carried plates across reload, chose the portion and received the next-day note.");
};
