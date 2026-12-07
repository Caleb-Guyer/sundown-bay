/* The three locals who race at Palma. Their timing slips follow them back to the pits. */
(() => {
  "use strict";
  const kits={
    14:{colors:["#9e6c4d","#498d85","#465864"],cap:"#e7d5a5",hair:"#382e2e",
      win:"You made that look easy. I could see your tail lights right up until I couldn’t.",
      finish:"I kept looking for you in my mirror. You had that last bend figured out.",
      out:"Saw you pull over. If it’s the car, take my hatch for a lap. Listen for the rattle over the kerbs.",
      loan:"That rattle never gets any louder. My dad tied the glovebox shut in '98."},
    26:{colors:["#a97c5b","#cc7261","#3e4c53"],hair:"#372e34",
      win:"First across. I owe my sister five bucks. I told her I could catch you.",
      finish:"You should’ve heard my sister yelling from the fence when you came through.",
      out:"You came off early. Did you hear my fan belt from back there? Try the coupe. Tell me if that whistle stays with the revs.",
      loan:"There's the whistle. Right at idle. I owe you a soda for bringing it back."},
    31:{colors:["#845c48","#c8a260","#485f61"],hair:"#58443a",
      win:"Look at your front tires. You won it without taking the shoulders off them. Nice.",
      finish:"Good to see you brought all four wheels home. A clean finish counts for something here.",
      out:"Glad you came back this way. My coupe's sitting level for once. Take it round if you like.",
      loan:"Still sitting level. That's about the nicest thing anybody's done for my suspension."}
  };
  const people=[],rigs=new WeakMap();
  function savedPose(p){
    return p&&[p.x,p.z,p.yaw].every(Number.isFinite)&&Math.abs(p.x)<1500&&Math.abs(p.z)<1500?{x:p.x,z:p.z,yaw:p.yaw}:null;
  }
  function readBook(raw,titles){
    const records=Object.create(null);
    function readCar(key,r){
      const number=BayMotorPark.fleetNumber(key),park=savedPose(r?.park);
      if(!number||!park)return;
      records[key]={rev:Number.isSafeInteger(r.rev)&&r.rev>0?r.rev:1,park,stand:savedPose(r.stand)||BayMotorPark.pitStand(number%100),
        event:BayMotorPark.byId(r.event)?.circuit?r.event:"club",place:Number.isInteger(r.place)&&r.place>=1&&r.place<BayMotorPark.placings.length?r.place:0,
        borrowed:r.borrowed===true,flat:r.flat===-1||r.flat===1?r.flat:0,front:r.front===true,
        integrity:Number.isFinite(r.integrity)?Math.max(0,Math.min(100,r.integrity)):100};
      if(r.lost==="water"||r.lost==="fire")records[key].lost=r.lost;
      if(records[key].lost&&BayMotorBook.readWreck(r.wreck))records[key].wreck=r.wreck;
      if(records[key].lost==="fire"&&records[key].wreck&&BayMotorBook.validWreckMotion(r.roll))records[key].roll=r.roll.slice();
    }
    for(const [key,r] of Object.entries(raw||{}))readCar(key,r);
    for(const [key,title] of Object.entries(titles||{})){
      const number=BayMotorPark.fleetNumber(key);
      if(!number)continue;
      if(records[key])records[key].borrowed=true;
      else{
        const park=title.park||BayMotorPark.pitBay(number%100);
        readCar(key,{...park,park,borrowed:true,lost:title.lost});
      }
    }
    return records;
  }
  function dress(rig,number){
    const kit=kits[number],g=new BayMesh(),strap=number===14?"#e1dcbc":"#424d50";
    for(const side of [-1,1]){
      g.box(.13*side,1.339,.104,.047,.19,.027,strap);
      g.box(.13*side,1.435,-.001,.047,.020,.212,strap);
    }
    g.box(0,1.245,.12,.263,.078,.025,kit.colors[1]);
    g.box(-.105,1.36,.125,.073,.042,.014,"#e4d4ac");
    const head=g.vertices.length;
    if(number===14){
      g.cyl(0,1.793,-.004,.142,.155,.075,8,kit.cap);
      g.box(0,1.757,.129,.224,.026,.131,kit.cap);
    }else if(number===31){
      g.box(0,1.747,-.022,.267,.043,.220,"#b16056");
      g.box(.107,1.700,-.100,.065,.087,.072,"#9a524c");
    }
    const rest=new Float32Array(rig.rest.length+g.vertices.length);
    rest.set(rig.rest);rest.set(g.vertices,rig.rest.length);
    for(let i=0;i<g.vertices.length;i+=6)rig.bindings.push(rig.binding(i<head?"body":"head",rig.sides[0],g.vertices[i+1]));
    rig.rest=rest;rig.vertices=rest.slice();rig.lastRevision=-1;
  }
  function driver(d){
    const {colors,cap,hair}=kits[d.number];
    return {name:d.name,number:d.number,palmaDriver:true,trafficDriver:true,role:"local",style:1,
      colors,cap,hair,skin:colors[0],shirt:colors[1],streetPost:true};
  }
  function leave(v){
    const index=people.findIndex(p=>p.car===v);
    if(index<0)return;
    const p=people[index];
    if(p.arrival?.seat>0)BayCarAccess.setDoor(v,-1,0,false,false);
    people.splice(index,1);v.palmaExiting=false;
  }
  function park(v,spot,result,restored=false){
    const d=BayMotorPark.drivers.find(d=>d.number===v.palmaTeam);
    if(!d)return;
    const existing=people.find(p=>p.number===d.number);
    if(existing)leave(existing.car);
    const p=v.parkDriver||driver(d);
    Object.assign(p,spot,{car:v,result,streetPost:{...spot},arrival:restored?null:{seat:1,path:[spot]},
      motion:new BayPlayerMotion(),talked:0,lineTill:0});
    if(!restored){
      v.palmaExiting=true;
      BayCarAccess.pose(v,-1,1,p,p.motion,BayNorthCounty.floor,0);
    }else{p.y=BayNorthCounty.floor(p.x,p.z);}
    people.push(p);
  }
  function step(dt){
    for(const p of people){
      const arrival=p.arrival;
      if(!arrival||p.down){
        if(p.down&&arrival){
          if(arrival.seat>0)BayCarAccess.setDoor(p.car,-1,0,false,false);
          p.arrival=null;p.car.palmaExiting=false;
        }
        continue;
      }
      if(arrival.seat>0){
        arrival.seat=Math.max(0,arrival.seat-dt/1.35);
        BayCarAccess.pose(p.car,-1,arrival.seat,p,p.motion,BayNorthCounty.floor,dt);
        if(!arrival.seat){p.motion.reset();p.car.palmaExiting=false;}
      }else if(BayCarAccess.walkPath(p,p.motion,arrival.path,dt,BayNorthCounty.floor,1.6)){
        p.yaw=p.streetPost.yaw;p.motion.reset();p.arrival=null;
      }
    }
  }
  function nearby(at,inCar){
    if(at.z<600||at.z>800)return null;
    let nearest=null,best=inCar?4.4:2.45;
    for(const p of people){
      if(p.down||p.arrival||inCar&&inCar.palmaTeam!==p.number)continue;
      const d=Math.hypot(p.x-at.x,p.z-at.z);
      if(d<best){nearest=p;best=d;}
    }
    return nearest;
  }
  function nextEvent(p){
    const id=typeof p.result?.event==="string"?p.result.event:p.result?.event?.id;
    const next={"club":"reverse",reverse:"club",clay:"clay-back","clay-back":"clay","gold-cup":"clay","box-office":"club"};
    return BayMotorPark.byId(next[id]||"club");
  }
  function talk(p,at,inCar,time){
    p.yaw=Math.atan2(at.x-p.x,at.z-p.z);p.lineTill=time+4;p.talked++;
    if(inCar?.palmaTeam===p.number)return kits[p.number].loan;
    if(p.talked%2===0){
      const offer=p.number===14?"Keys are in the hatch.":p.number===26?"Take my coupe out if you like.":"Go on, try the coupe.";
      return offer+" I’ll mark the grid for "+nextEvent(p).name+".";
    }
    const place=p.result?.place||0;
    return kits[p.number][place===1?"win":place?"finish":"out"];
  }
  function world(list,view,see,time){
    for(const p of people){
      if(p.down||!see(p,58))continue;
      let cache=rigs.get(view);
      if(!cache){cache=new Map();rigs.set(view,cache);}
      const key="palma/driver-"+p.number;
      let entry=cache.get(p.number);
      if(!entry){
        const rig=new BayPlayerMesh(p.colors,p.role);dress(rig,p.number);view.add(key,rig,true);
        entry={rig,actor:p};cache.set(p.number,entry);
      }else if(entry.actor!==p){entry.rig.lastRevision=-1;entry.actor=p;}
      const rig=entry.rig;
      if(!p.arrival&&p.lineTill>time){
        const angle=(p.lineTill-time)*3.2;
        p.motion.handTarget={x:.29,y:1.22+Math.sin(angle)*.055,z:.32,weight:Math.min(1,p.lineTill-time)};
        p.motion.step(0,0,0);
      }else if(!p.arrival&&p.motion.handTarget){p.motion.handTarget=null;p.motion.step(0,0,0);}
      if(rig.update(p.motion))view.updateAnimated(key);
      list.push([key,p.x,p.y??BayNorthCounty.floor(p.x,p.z),p.z,p.yaw]);
    }
  }
  window.BayPalmaPaddock={people,driver,park,leave,step,nearby,talk,nextEvent,world,dress,readBook};
})();
