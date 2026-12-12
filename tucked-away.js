/* A pair of forgotten race sheds. Only the recovered car needs a save slot.
   Its number plate, ownership, bodywork and parking all use the normal Motor Club title. */
(() => {
  "use strict";
  const sites=[
    {id:"relay",x:206.5,z:335.5,yaw:Math.PI,name:"Solena Relay GT",plate:"SOL 88",kind:"solena",
      paint:"#dc7245",accent:"#ffe7a1",wall:"#4f7775",top:64,power:25.6,grip:17.1,brake:22.8,
      letter:"Sol FM ran this fastback up the coast with the charts every Friday. Last week's still on the seat."},
    {id:"comet",x:-84,z:1134,yaw:-Math.PI/2,name:"Riva Comet RX",plate:"RIVA 27",kind:"hatch",
      paint:"#436ca4",accent:"#f2c462",wall:"#9e5644",top:56.5,power:25.2,grip:21.3,brake:24.4,
      letter:"The carnival's rally entry. Someone sewed a gold star onto the wheel for every win. There are nine."}
  ];
  const blocks=[],at=(s,x,z)=>BayDriving.world(s,x,z);
  let env;
  for(const [index,s] of sites.entries()){
    s.index=index;
    s.y=s.z>414?BayNorthCounty.height(s.x,s.z):BayCut.height(s.x,s.z);
    s.apron={...at(s,0,7),yaw:s.yaw};
    s.key=s.kind+"@"+s.apron.x.toFixed(2)+","+s.apron.z.toFixed(2);
    s.work=0;
    function wall(x,z,w,d,h){
      blocks.push({...at(s,x,z),w:index?d:w,d:index?w:d,bottom:s.y-.2,top:s.y+h,streetProp:true});
    }
    wall(0,-3.26,6.58,.22,3.53);
    for(const side of [-1,1])wall(3.18*side,0,.22,6.6,3.3);
    // The steel inspection bench stays put after the car leaves.
    wall(0,0,2.25,5.45,.49);
  }
  function identify(v){
    const s=sites.find(s=>s.key===v.garageKey&&s.kind===v.kind);
    if(!s)return;
    v.plate=s.plate;BayMotorBook.fit(v,s);
  }
  function install(e){
    env=e;
    for(const s of sites)BayFriendDrive.knownCoats.add(s.paint);
    restore();
  }
  const title=s=>env.save.motorBook.titles[s.key];
  const actual=s=>env.cars.find(v=>v.garageKey===s.key&&v.kind===s.kind);
  // Room work stays separate from the player's own shed. Only a visit, never
  // a periodic snapshot, can earn a private title for a recovered car.
  const localState=s=>title(s)||s.released?4:s.work;
  const state=s=>env.host()?localState(s):s.room??0;
  const packet=()=>[-1,...sites.map(localState)];
  function bringOut(s,spot){
    const v=env.addCar(s.kind,s.paint,spot.x,spot.z,spot.yaw,null,0,s.key);
    identify(v);v.used=true;return v;
  }
  function restore(){
    for(const s of sites){
      const t=title(s);
      if(t&&!actual(s))bringOut(s,t.park||s.apron);
    }
  }
  function approach(p){
    for(const s of sites){
      if(Math.abs(p.x-s.x)>8||Math.abs(p.z-s.z)>8)continue;
      const q=BayDriving.local(s,p.x,p.z);
      if(q.z<-.5||q.z>6.5||Math.abs(q.x)>3.04)continue;
      const side=q.x<0?1:2;
      const bit=Math.abs(q.x)>.84&&q.z<3.48?side:0;
      const stage=state(s);
      if(stage===4&&(!bit||bit===1&&title(s)))continue;
      return {s,bit,stage};
    }
  }
  function hint(p){
    const a=approach(p);if(!a)return "";
    const {s,bit,stage}=a;
    if(stage===4)return title(s)?"Read the service tag · "+s.plate:"Take a spare key · "+s.name;
    if(stage===3)return "Roll out the "+s.name;
    if(bit&&!(bit&stage))return bit===1?"Uncover the car · blue strap":"Fit the battery · red lead";
    return stage===1?"Find the red lead":stage===2?"Find the blue strap":"Look inside the old race shed";
  }
  function clue(stage){
    return stage===1?"Walk around the nose to the red lead and fit the battery.":
      stage===2?"The cover’s tied down on the other side. Look for the blue strap.":
      stage===3?"Clear the space outside the door, then roll the car out.":
      "Stand beside the blue strap or the red lead. You can take a side each.";
  }
  function use(p){
    const a=approach(p);if(!a)return false;
    const {s,bit,stage}=a;
    if(stage===4){
      if(title(s))env.note(s.plate,s.letter,6);
      else grant(s,actual(s)||s.apron);
      return true;
    }
    if(stage!==3&&(!bit||bit&stage)){env.note("Race shed",clue(stage),4.5);return true;}
    const step=stage===3?0:bit;
    if(!env.host()){env.send([s.index,step]);return true;}
    work(s,step,p);return true;
  }
  function grant(s,v){
    if(title(s))return;
    const t=env.save.motorBook.titles[s.key]={name:s.name,plate:s.plate};
    BayMotorBook.record(t,v);env.persist();
    env.note(s.name,"Registered · "+s.plate+" · E at the door to drive. Find it again in J → Motor Club.",6);
  }
  function work(s,step,p){
    if(localState(s)===4){if(env.live())env.send(packet());return;}
    const here=p===env.hero||approach(env.hero)?.s===s;
    if(step)s.work|=step;
    if(s.work===3){
      let v=actual(s);
      if(!v&&!env.clear({kind:s.kind},s.apron)){
        if(here)env.note(s.name,clue(3),4);
        if(env.live())env.send([s.index,3,0]);
        return;
      }
      if(!v)v=bringOut(s,s.apron);
      s.released=true;
      if(here)grant(s,v);
      if(env.live())env.send([s.index,3,1]);
    }else{
      if(here)env.note(s.name,clue(s.work),5);
      if(env.live())env.send([s.index,s.work,0]);
    }
  }
  function receive(who,data){
    if(!env.live()||!Array.isArray(data)||!Number.isInteger(data[0]))return;
    if(data[0]===-1&&who==="host"&&!env.host()&&data.length===sites.length+1&&data.slice(1).every(n=>[0,1,2,3,4].includes(n))){
      for(const s of sites)s.room=data[s.index+1];
      return;
    }
    const s=sites[data[0]];if(!s)return;
    const step=data[1];
    if(env.host()){
      if(data.length!==2||![0,1,2].includes(step)||!step&&s.work!==3)return;
      const p=env.peer(who);if(!p||p.kind!=="foot"||p.paused||![p.x,p.z].every(Number.isFinite))return;
      const q=BayDriving.local(s,p.x,p.z);
      if(Math.abs(q.x)>3.75||q.z< -1.6||q.z>7.2||step&&(q.z>4.35||(step===1?q.x: -q.x)>.4))return;
      work(s,step,p);
    }else if(who==="host"&&data.length===3&&[1,2,3].includes(step)&&(data[2]===0||data[2]===1&&step===3)){
      const here=approach(env.hero)?.s===s;
      s.room=data[2]?4:step;
      if(!here)return;
      if(data[2])grant(s,actual(s)||s.apron);
      else env.note(s.name,clue(step),5);
    }
  }
  const chalk="#f5e6be",iron="#344649",blue="#48bfee",red="#ef5846",amber="#ffd067";
  function shed(g,s){
    const wood="#bb8756",metal="#869188",trim=s.index?"#e6a438":"#e2995b";
    // The eaves stay above the camera when walking around the front of the lift.
    g.box(0,-.104,0,6.72,.25,6.85,"#887f6f");
    g.box(0,.025,-.45,4.62,.008,5.43,"#766f62");
    g.box(0,1.66,-3.26,6.58,3.47,.22,s.wall);
    for(const side of [-1,1]){
      g.box(3.18*side,1.6,0,.22,3.44,6.6,s.wall);
      g.box(3.18*side,.6,0,.25,.2,6.61,trim);
      for(const z of [-3.18,-.2,3.22])g.box(side*3.16,1.6,z,.33,3.52,.21,wood);
      const p=(u,z,offset)=>[u*side,4.24-.272*u+offset,z];
      g.quad(p(0,-3.53,0),p(0,3.51,0),p(3.61,3.51,0),p(3.61,-3.53,0),metal);
      for(const z of [-3.5,3.48]){
        g.tri([0,3.24,z*.937],p(0,z*.937,0),p(3.28,z*.937,0),s.wall);
        g.quad(p(0,z,.04),p(3.61,z,.04),p(3.61,z,-.10),p(0,z,-.10),chalk);
      }
      for(let n=1;n<8;n++){const u=.44*n;g.box(u*side,p(u,0,0)[1],0,.038,.054,7.01,"#70837e");}
      g.box(3.59*side,3.20,0,.08,.15,7.13,iron);
      for(const z of [-2.2,2.2])g.box(side*.8,.19,z,.49,.37,.52,iron);
      g.box(side*.82,.42,0,.61,.14,5.45,metal);
      g.box(side*.82,.407,2.73,.61,.15,.034,trim);
      g.box(side*1.1,.29,0,.07,.18,5.45,iron);
      // Alternating black and ivory squares catch headlights at both entrances.
      for(let n=0;n<8;n++)g.box(3.16*side,.8+n*.2,3.34,.31,.2,.04,n%2?iron:chalk);
    }
    for(const z of [-2.22,0,2.22])g.box(0,.26,z,2.23,.13,.22,iron);
    g.box(0,3.18,3.26,6.55,.35,.2,wood);
    g.box(0,3.46,3.39,4.41,.74,.12,chalk);
    g.box(0,3.46,3.46,4.30,.63,.04,iron);
    BayCutArt.signText(g,s.index?"COMET 27":"COAST 88",.092,chalk,(u,v)=>[-u,3.46+v,3.49]);
    g.box(0,3.94,3.33,.51,.14,.46,iron);
    g.box(0,4.035,3.5,.12,.215,.10,iron);
    g.box(0,1.9,-3.125,4.5,1.39,.066,iron);
    for(let i=-2;i<=2;i++)g.box(i*.88,1.9,-3.07,.78,1.25,.068,i%2?"#95aca4":"#6b898c");
    g.box(2.92,1.1,.95,.3,.89,1.04,"#7c4336");
    for(const y of [.88,1.13,1.38])g.box(2.75,y,.95,.07,.055,.79,metal);
    g.box(2.92,1.28,1.49,.18,.35,.024,chalk);
    g.box(2.92,1.46,1.51,.08,.07,.021,iron);
    for(const side of [-1,1]){
      g.box(side*.81,.013,6.30,.23,.015,5.72,"#6e6856");
      g.box(side*.81,.014,3.73,1.32,.016,.086,chalk);
    }
  }
  function stock(g,s){
    buildBayTrafficShell(g,s.kind,s.paint);
    const shape=bayCarLayout(s.kind),[front,w,h]=shape.sections.at(-1);
    for(const side of [-1,1])for(const axle of shape.axles){
      const point=dx=>[side*(shape.track-dx),shape.wheel,axle];
      g.pole(point(0),point(.235),shape.wheel,"#202931",8);
    }
    g.box(0,h-.18,front+.023,w,.165,.044,iron);
    for(const dy of [-.05,.05])g.box(0,h-.18+dy,front+.051,w-.055,.019,.022,"#999d8d");
    g.box(0,h-.33,front+.026,w*1.89,.084,.11,"#ddd0b5");
    g.box(0,h-.332,front+.09,.45,.122,.042,"#284141");
    BayCutArt.signText(g,s.plate,.014,chalk,(u,v)=>[-u,h-.33+v,front+.114]);
  }
  function canvas(g,s){
    const shape=bayCarLayout(s.kind),roof=shape.glass[5]+.068;
    const outline=[[-shape.halfLength-.055,1.05],[-1.26,roof],[-.1,roof+.04],[.56,roof],[1.25,1.03]];
    for(let n=1;n<outline.length;n++){
      const [a,y]=outline[n-1],[b,h]=outline[n],ink=n%2?"#a08c69":"#aa9775";
      g.quad([-.97,y,a],[.97,y,a],[.97,h,b],[-.97,h,b],ink);
      for(const side of [-1,1]){
        g.quad([.97*side,y,a],[.97*side,h,b],[1.123*side,.32+.1*(n%2),b],[1.123*side,.32+.1*(1-n%2),a],ink);
      }
    }
    g.box(0,1.119,1.16,2.06,.035,.16,blue);
    g.box(-1.14,.71,1.16,.055,.84,.16,blue);
    g.box(-1.14,.33,1.16,.075,.10,.20,chalk);
  }
  function leads(g){
    g.box(1,.29,2.13,.34,.39,.5,iron);
    g.box(1,.51,2.13,.35,.09,.51,red);
    const wire=[[1,.55,2.15],[1.3,.79,1.98],[1.19,1.08,1.8],[.8,1,1.6]];
    for(let n=1;n<wire.length;n++)g.pole(wire[n-1],wire[n],.038,red,5);
    g.box(.8,.96,1.6,.23,.09,.14,red);
  }
  function world(list,model,see,t){
    for(const s of sites)if(see(s,85)){
      const stage=state(s),done=stage===4;
      function put(key,make,lift=0){
        model(key,make);
        list.push([key,s.x,s.y+lift,s.z,s.yaw]);
      }
      const key="find/"+s.id;
      put(key,g=>shed(g,s));
      put("find/lamp/"+(done?"quiet":"lit"),g=>{
        g.box(0,3.89,3.59,.47,.28,.22,done?"#a49172":amber);
        if(!done)g.box(0,3.89,3.71,.33,.18,.03,"#ffeeb9");
      });
      if(done||!see(s,53))continue;
      put(key+"/car",g=>stock(g,s),.49);
      if(!(stage&1))put(key+"/cover",g=>canvas(g,s),.49);
      if(!(stage&2))put("find/lead",leads,.49);
    }
  }
  function chart(ctx,px,py,scale,x,z){
    for(const s of sites){
      if(Math.abs(s.x-x)>110||Math.abs(s.z-z)>110)continue;
      const stage=state(s),done=stage===4;
      ctx.save();ctx.translate(px(s.x),py(s.z));ctx.scale(scale,-scale);ctx.rotate(-s.yaw);
      const box=(x,z,w,d,c)=>{ctx.fillStyle=c;ctx.fillRect(x-w/2,z-d/2,w,d);};
      box(0,0,6.68,6.68,"#8a8472");box(0,-3.2,6.68,.34,s.wall);
      for(const side of [-1,1]){
        box(3.16*side,0,.36,6.68,s.wall);box(.82*side,0,.61,5.45,iron);
      }
      if(!done){
        box(0,3.32,.8,.5,amber);box(0,0,1.96,s.index?3.58:5.30,s.paint);
        box(0,-.24,1.72,2.61,"#54787e");box(0,-.42,1.62,1.54,s.paint);
        if(!(stage&1)){box(0,-.49,2.21,3.55,"#aa9775");box(-.1,1.03,2.15,.22,blue);}
        if(!(stage&2))box(1.08,1.82,.46,.61,red);
      }
      ctx.restore();
    }
  }
  window.BayTuckedAway={sites,blocks,install,identify,restore,hint,use,receive,packet,world,chart};
})();
