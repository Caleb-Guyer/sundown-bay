/* Sidewalk routes follow specific storefronts and crossings. The final value is a pause in seconds. */
(() => {
  "use strict";
  const routes={
    records:[[-31.45,9.75,17],[-31.0,8.48,0],[-26.38,8.36,1],[-24.8,9.58,12],[-26.38,8.36,0],[-31.0,8.48,0]],
    palmBreak:[[153.5,-8.85,65],[134.95,-8.85,.3],[134.95,8.85,.4],[135.85,15.1,0],[135.85,21.6,0],[134.42,23.9,22],[135.85,21.6,0],[135.85,15.1,0],[134.95,8.85,.5],[134.95,-8.85,.5]],
    library:[[81.2,62.95,7],[62.9,62.95,.45],[62.9,81.05,4],[62.9,62.95,.45]],
    portCorner:[[-81.15,-81,8],[-62.85,-81,.45],[-62.85,-62.9,4],[-62.85,-81,.45]],
    wire:[[153.8,-19.75,18],[153.8,-30,3],[153.6,-10.1,7],[151.8,-11,2]],
    motel:[[153.8,-25.4,13],[153.5,-9,2],[134.6,-9,1],[134.3,-22,5],[134.8,-8.8,1],[153.8,-8.8,0]],
    pier:[[169,124,3],[170,103,1],[167.8,80,2],[167.7,103,0]],
    run:[[158.8,-57,1],[159.2,-5,0],[159.7,48,1],[158.8,-5,0]],
    diner:[[133.3,25,5],[134.6,10,1],[135,8.4,0],[153.5,8.6,2],[153.7,44,0],[153.5,8.6,1],[135,8.4,2]],
    cinema:[[8.9,50,4],[8.8,63,1],[8.8,80.3,1],[30,80.5,4],[8.8,80.3,0],[8.8,63,1]],
    dock:[[-135,-94,2],[-135.4,-80.8,0],[-122,-81.1,5],[-135.4,-80.8,1]],
    mercado:[[-62.6,-119,2],[-62.8,-134.8,0],[-45,-135,4],[-62.8,-134.8,0]],
    esplanade:[[167,-88,3],[167,-45,0],[169,-19,5],[168,-48,0]],
    downtown:[[-8.8,60,2],[-8.6,28,0],[-8.6,9,0],[-23,9.3,4],[-8.6,9,0]],
    beach:[[176,47,5],[171,60,2],[170,83,0],[171.5,62,1]],
    west:[[-81,112,2],[-81,83,1],[-94,81.4,5],[-81,83,0]],
    north:[[81,110,2],[81,133,0],[105,135,3],[81,133,1]],
    iceRun:[[181.8,330.6,7],[184.7,326.7,0],[200,325.5,0],[206.6,322,0],[209.7,319.9,0],[224,319.9,0],
      [238.5,320,7],[224,320.35,0],[209.7,320.35,0],[200,325.7,0],[185.2,326.8,0]],
    birdHide:[[105,268.5,10],[107.4,268.6,3],[105.3,265.4,5],[102.4,266.1,4]]
  };
  const cast=[
    ["June","tourist","motel",2,["Lost my demo on the beach side of the Marlin. Try the south end. Blue dot on the label.","Room twelve has the good shower. Don't tell the other guests."]],
    ["Eli","fisher","pier",1,["See that little skiff? My brother's been bringing me a sandwich for forty minutes.","Best spot on the pier is the board that doesn't creak."]],
    ["Marisol","runner","run",4,["Lap three. If anybody asks, it's lap four.","There's a straight run all the way to the wheel. Watch for the bike."]],
    ["Val","local","cinema",3,["The late show starts when I get this reel upstairs.","Nia's always here ten minutes before the radio show. Never eleven."]],
    ["Boone","dockhand","dock",5,["If the crane squeals in C, it's quitting time.","Port office is the blue door. Other blue door."]],
    ["Ren","courier","mercado",1,["Three bags went to the pier. Guess which one's still on my shoulder.","The oranges with the black stamp are for the juice stand."]],
    ["Luz","local","diner",2,["Sit on the end stool. The one by the window spins all by itself.","The boardwalk's quicker on foot when the light's against you.","Those striped hurdles by the surf shack? My kid put a dent in the second one."]]
  ];
  function makeWalkers(){
    const people=[];
    function add(routeName,style,role,start,offset,name,lines){
      const path=routes[routeName],a=path[start%path.length],b=path[(start+1)%path.length];
      const person={x:a[0]+offset,z:a[1]+offset,index:(start+1)%path.length,path,offset,style,role,name,lines,spoken:0,
        yaw:Math.atan2(b[0]-a[0],b[1]-a[1]),phase:people.length*1.42,pace:role==="runner"?2.65:.93+style*.077,
        wait:a[2]||0,alert:0,stuck:0,moving:false,gesture:0,side:people.length%2?1:-1,reactionBeat:(people.length*7%11)/10};
      if(!name&&role!=="runner"&&people.length%4!==1)person.canopyStyle=people.length%4;
      people.push(person);
    }
    for(const [name,role,route,style,lines] of cast)add(route,style,role,0,0,name,lines);
    const busy=[["motel","courier",1,2,.24],["motel","local",4,4,-.23],["diner","tourist",5,3,.32],["diner","local",1,0,-.36],
      ["run","runner",2,2,.41],["esplanade","tourist",5,0,0],["esplanade","courier",1,2,.4],
      ["beach","local",4,0,0],["beach","tourist",2,2,.41],["pier","tourist",3,1,-.41],["pier","runner",5,3,.2],
      ["cinema","local",1,2,.30],["cinema","courier",4,3,-.4],["downtown","courier",3,1,0],["downtown","local",2,3,.3],
      ["dock","dockhand",1,2,-.35],["dock","courier",2,1,.4],["mercado","local",3,2,.28],["mercado","tourist",2,3,-.4],
      ["west","local",1,0,0],["west","runner",4,2,.35],["north","tourist",3,2,0],["north","local",5,1,.27]];
    for(const [rt,role,style,start,offset] of busy)add(rt,style,role,start,offset,null,null);
    add("iceRun",1,"dockhand",0,0,"Nell Soto",["If Dot asks, this is the second box of ice. First one went in my iced tea.",
      "Granddad named that boat after my mother. Even the bill collector calls her Little Dot."]);
    people.at(-1).fieldSource="trawler";
    add("birdHide",5,"fisher",0,0,"Ada Pike",["Watch the pink one on the end. She always takes three steps before she lifts.",
      "I used to count this flock from my kitchen window. The knees still get me out here."]);
    people.at(-1).fieldSource="spoonbills";
    add("wire",4,"local",0,0,"Meli Funes",["I cut On the Curb for Bay Wire. Tap your horn before you make a pass and I’ll get the whole thing.","That set used to show the numbers at the dog track. It still has the clearest picture on Ocean Drive."]);
    add("palmBreak",3,"local",0,0,"Bea Serrano",["I do the desk at the Marlin. The Palm keeps a pot on through shift change.","I take mine with milk. My mother would call that soup."]);
    people.at(-1).coffeeRegular=true;
    add("records",2,"local",0,0,"Rae Cordero",["All three records in one game and you pick the next side. That’s how we’ve always done it.","I set twenty-four hundred the week we put that table in. See if it holds up."]);
    add("library",2,"courier",0,0,null,null);add("portCorner",4,"dockhand",0,.22,null,null);
    for(const [route,name] of [["west","Vic Bell"],["north","Cora Ledesma"],["downtown","Emi Brea"],["esplanade","Dani Silva"]]){
      const w=people.find(p=>!p.name&&p.path===routes[route]);if(w)w.curbName=name;
    }
    return people;
  }
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  // A passerby commits to one shoulder until clear of the person ahead.
  function passDirection(p,player,ux,uz,valid,cars){
    const dx=player.x-p.x,dz=player.z-p.z,ahead=dx*ux+dz*uz,side=dx*uz-dz*ux;
    if(ahead<-.22||ahead>2.55||Math.abs(side)>1.12){p.passing=0;return null;}
    const curb=(x,z)=>Math.min(Math.abs(x-Math.round(x/72)*72),Math.abs(z-Math.round(z/72)*72));
    const sidewalk=curb(p.x,p.z)>=6.35;
    const clear=(x,z)=>valid(x,z,.28)&&(!sidewalk||curb(x,z)>=6.35)&&
      cars.every(v=>Math.abs(v.x-x)>4||Math.abs(v.z-z)>4||BayDriving.clearance(v,{x,z})>.38);
    const prefer=p.passing||(Math.abs(side)>.17?-Math.sign(side):(p.offset||0)<0?-1:1);
    // Once alongside, a cart can narrow the available shoulder. Follow
    // the pavement past it instead of cutting back across the player's feet.
    const alongside=p.passing&&Math.abs(side)>.68&&ahead<1.35;
    for(const sign of alongside?[prefer,0,-prefer]:[prefer,-prefer]){
      // Aim at the shoulder beside the player. Check the actual diagonal approach
      // as well as its endpoint so a planter behind or beside the route cannot stop it.
      const forward=Math.max(.22,ahead-.48),cross=sign*Math.max(.12,1.06+sign*side);
      const len=Math.hypot(forward,cross),vx=(ux*forward+uz*cross)/len,vz=(uz*forward-ux*cross)/len;
      const reach=Math.min(len,2.6);
      if(alongside&&sign===-prefer){
        const t=Math.max(0,Math.min(reach,dx*vx+dz*vz));
        if(Math.hypot(dx-vx*t,dz-vz*t)<.65)continue;
      }
      let open=true;
      for(let d=Math.min(.32,reach);;d=Math.min(reach,d+.32)){
        if(!clear(p.x+vx*d,p.z+vz*d)){open=false;break;}
        if(d===reach)break;
      }
      if(open){p.passing=sign||prefer;return {x:vx,z:vz};}
    }
    return {x:0,z:0};
  }
  function busyAtHorn(p){
    return p.palmPassenger||p.palmManaged||p.onTour||p.down||p.flee||p.startle||p.sprayWait>0||p.curbAim||
      p.neighborTalking||p.neighborPose||p.coffeePause||p.porch;
  }
  function hearHorn(p,car,time,kind){
    if(busyAtHorn(p)||time<(p.nextHornLook||0))return;
    const beat=p.reactionBeat??.5,d=Math.hypot(p.x-car.x,p.z-car.z);
    const start=time+.09+.30*beat+d*.008,face=Math.atan2(car.x-p.x,car.z-p.z);
    p.hornLook={start,face,kind,duration:kind?BayNeighborGestures.duration(kind):.44+.31*beat};
    p.nextHornLook=start+6+beat*3;if(kind)p.neighborAway=false;
  }
  function turnAtHorn(p,time,dt){
    const r=p.hornLook;if(!r)return false;
    const age=time-r.start;
    if(age<0)return false;
    if(p.crossing){
      if(r.kind==="wave"&&p.crossing.entered)p.crossing.wave=Math.max(p.crossing.wave,time+.35);
      return false;
    }
    p.moving=false;p.gesture=0;
    p.yaw+=wrap(r.face-p.yaw)*-Math.expm1(-(r.kind?4.9:3.4)*dt);
    if(r.kind){
      p.hornPose??={kind:r.kind,duration:r.duration,bearing:r.face,side:p.canopy>.12||p.fieldSource==="trawler"?-1:1};
      p.hornPose.age=age;
    }
    return true;
  }
  function animatePeople(people,dt,driver,cars,signals,time,valid,rain=0,rail=null,player=null,ground=null,fallStep,canReturn){
    const ease=-Math.expm1(-12*dt);
    for(const p of people){
      if(p.hornLook&&(busyAtHorn(p)||time>p.hornLook.start+p.hornLook.duration))p.hornLook=p.hornPose=null;
      if(p.onTour)continue;
      const weight=p.walkWeight||0,goal=p.moving&&!p.down?1:0;
      p.walkWeight=Math.abs(goal-weight)<.003?goal:weight+(goal-weight)*ease;
      if((p.down||p.flee)&&BayStreetAction.stepPerson(p,dt,valid,ground,fallStep,canReturn))continue;
      if(p.sprayWait>0){
        p.sprayWait=Math.max(0,p.sprayWait-dt);p.sprayAge+=dt;
        const age=p.sprayAge;
        if(age<1.35&&!p.startle){
          const guard=Math.min(1,age/.16,(1.35-age)/.56);
          p.sprayPose={lift:0,air:0,guard,bend:.33*guard,lead:p.side};
          p.moving=false;p.yaw+=wrap(p.sprayFace-p.yaw)*-Math.expm1(-7*dt);
        }else p.sprayPose=null;
      }
      if(BayStreetReactions.startlePerson(p,dt,driver,cars,people,valid,time)){p.hornLook=p.hornPose=null;continue;}
      if(turnAtHorn(p,time,dt))continue;
      if(p.sprayPose)continue;
      if(p.curbAim){p.moving=false;p.yaw+=wrap(Math.atan2(p.curbAim.x-p.x,p.curbAim.z-p.z)-p.yaw)*-Math.expm1(-12*dt);continue;}
      if(p.coffeePause){p.moving=false;p.gesture=0;continue;}
      if(p.neighborPose||p.neighborTalking){
        p.moving=false;p.gesture=0;
        p.yaw+=wrap(p.neighborFace-p.yaw)*-Math.expm1(-5.8*dt);
        continue;
      }
      if(!p.coffeeRegular&&!p.crossing?.entered&&(rain>.12||p.porch)&&BayRainWalk.porchStep(p,dt,rain,time,people,cars,valid))continue;
      if(p.ringLook&&time<p.ringLook.until&&!p.crossing?.entered&&!p.porch&&!p.startle){
        p.moving=false;p.gesture=0;p.yaw+=wrap(Math.atan2(p.ringLook.x-p.x,p.ringLook.z-p.z)-p.yaw)*-Math.expm1(-5*dt);continue;
      }
      p.moving=false;
      if(p.alert>0){p.alert-=dt;p.gesture=1;continue;}
      if(p.wait>0){p.wait-=dt;p.gesture=p.name?2:(Math.floor(time*.32+p.phase)%3===0?1:0);continue;}
      const target=p.path[p.index],dx=target[0]+p.offset-p.x,dz=target[1]+p.offset-p.z,d=Math.hypot(dx,dz);
      if(d<.3||p.stuck>2.4){p.wait=target[2];p.index=(p.index+1)%p.path.length;p.stuck=0;continue;}
      let ux=dx/d,uz=dz/d;
      if(!BayCrosswalk.ready(p,time,signals,cars,driver,dt))continue;
      if(player&&!p.crossing?.entered&&!p.fieldSource&&Math.abs(p.x-player.x)<3&&Math.abs(p.z-player.z)<3){
        const pass=passDirection(p,player,ux,uz,valid,cars);
        if(pass){if(!pass.x&&!pass.z)continue;ux=pass.x;uz=pass.z;}
      }else p.passing=0;
      const pace=p.crossing?.entered?Math.max(1.72,p.pace):p.pace;
      const step=Math.min(d,pace*dt);let nx=p.x+ux*step,nz=p.z+uz*step;
      if(p.crossing?.entered){
        for(const v of cars){
          if(Math.abs(nx-v.x)>5||Math.abs(nz-v.z)>5)continue;
          const gap=BayDriving.clearance(v,{x:nx,z:nz});if(gap>.42||gap>BayDriving.clearance(v,p))continue;
          const side=(p.x-v.x)*uz-(p.z-v.z)*ux>=0?1:-1;
          const sx=p.x+uz*step*side,sz=p.z-ux*step*side;
          if(valid(sx,sz,.24)&&BayDriving.clearance(v,{x:sx,z:sz})>=gap){nx=sx;nz=sz;}
          else{nx=p.x;nz=p.z;}break;
        }
      }
      if(rail?.waitOnFoot(p,nx,nz)){p.moving=false;p.gesture=0;continue;}
      let clear=valid(nx,nz,.24);
      if(clear&&driver&&Math.abs(driver.x-nx)<4&&Math.abs(driver.z-nz)<4){
        const gap=BayDriving.clearance(driver,{x:nx,z:nz});
        clear=gap>.48||gap>BayDriving.clearance(driver,p);
      }
      if(clear){const priorX=p.x,priorZ=p.z;p.x=nx;p.z=nz;p.stuck=0;p.moving=true;p.phase+=Math.hypot(nx-priorX,nz-priorZ)*4.8;}
      else{p.stuck+=dt;}
      p.gesture=p.crossing?.wave>time?4:0;p.yaw+=wrap(Math.atan2(ux,uz)-p.yaw)*Math.min(1,dt*6.8);
    }
  }
  function closestSpeaker(people,hero){
    let found=null,best=3.65;
    const seller=BayStreetArt.seller;
    if(!seller.down&&!seller.flee){const d=Math.hypot(hero.x-seller.x,hero.z-seller.z);if(d<best){best=d;found=seller;}}
    for(const p of people){if(!p.name||p.palmManaged||p.down||p.flee)continue;const d=Math.hypot(hero.x-p.x,hero.z-p.z);if(d<best){best=d;found=p;}}
    return found;
  }
  window.BayLocals={makeWalkers,animatePeople,closestSpeaker,hearHorn};
})();
