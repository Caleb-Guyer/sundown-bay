/* Three locals take the long way home. The room clock sets the stops.
   Cars signal, merge, brake and park through the same traffic solver as the city. */
(() => {
  "use strict";
  const cast=[
    {name:"Alba Cruz",plate:"LIMA 8",kind:"hatch",paint:"#a1cf43",tube:"#ceff5b",pool:"#6e9045",colors:["#ac7453","#e8c257","#354956"],line:"Cut the vinyl in my kitchen. See the seam by the arch?"},
    {name:"Jun Park",plate:"VELO 9",kind:"coupe",paint:"#9b75d0",tube:"#ff99cb",pool:"#a75c89",colors:["#c79268","#6eb7b8","#545069"],line:"Three coats and a little pearl. Wait till it catches the streetlight."},
    {name:"Effie King",plate:"SEA 17",kind:"marea",paint:"#39c9c4",tube:"#81fcff",pool:"#418686",colors:["#885337","#d27870","#344663"],line:"This thing rode like a trolley before Della sorted the springs."}
  ];
  const stations=BayOnGreen.routes.map(r=>{
    const grid={...r.grid,name:r.street+" · On Green start",kind:"green-start"};
    return {...BayDriving.world(r,2.5,22.5),id:r.id,kind:"rolling-meet",name:"After Hours · "+r.street,street:r.street,grid};
  });
  const index=m=>m<180?2:m<1140?-1:m<1300?0:1;
  function pin(hours){
    const i=index(hours.minute);
    return {...stations[Math.max(0,i)],open:i>=0};
  }
  function identify(v){
    const tag=/^after-hours\/(ocean|luna|port)\/([012])$/.exec(v.garageKey);
    if(!tag)return;
    const i=+tag[2],d=cast[i];if(d.kind!==v.kind)return;
    v.rolling={site:tag[1],i,driver:{id:"after-hours-"+i,name:d.name,colors:d.colors,role:"local",trafficDriver:true}};
    v.plate=d.plate;v.serviceCar=true;
    v.upgrades={...v.upgrades,hydraulics:true};BayCustoms.preset(v,i);
  }
  const gap=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
  const space=(route,i)=>({...BayDriving.world(route,-5.38,16+i*6.5),yaw:route.yaw+Math.PI});
  function leg(v,points,yaw){
    v.path=[{x:v.x,z:v.z},...points];v.corner=1;v.finiteRoute=true;v.finiteYaw=yaw;
    v.pace=7.1;v.blocked=0;v.reaction=null;v.wait=0;
  }
  function arriving(v,r,i){
    const f=16+i*6.5,l=BayDriving.world;
    leg(v,[l(r,-2.48,f+9),l(r,-2.85,f+6.9),l(r,-4.9,f+2.4),space(r,i)],r.yaw+Math.PI);
    v.speed=6;
  }
  function leave(v,r){
    // Follow the near lane through the signal and leave via the next block.
    const q=BayOnGreen.relative(r,v),p=BayDriving.world;
    leg(v,[p(r,-4.8,q.z-2.4),p(r,-2.49,q.z-7.5),p(r,-2.49,-45),p(r,-5.4,-54)],r.yaw+Math.PI);
  }
  // A staggered front-hop, rear-hop and a flash across the whole row.
  // Follow the host's city clock. Only nearby cars need a suspension solver.
  function show(v,p,hours,streetTime,club){
    const m=v.rolling;
    const stop=stations[index(hours.minute)];
    if(v.wrecked||v.downSeats?.[-1]||v.driverEjected||v.streetClaim||v.path||m.leaving||Math.abs(v.speed)>.05||
      gap(v,p)>45||!stop||stop.id!==m.site||gap(v,stop)>12){
      if(m.switch>=0){v.hydraulic?.lower();m.switch=-1;}
      return;
    }
    const count=(hours.minute+12-m.i*.72)%12;
    const strut=count<.19?0:count>3.5&&count<3.69?1:-1;
    if(strut===m.switch)return;
    m.switch=strut;
    if(strut<0){v.hydraulic?.lower();return;}
    const rig=v.hydraulic??=new BayHydraulics.Rig();
    rig.lower();rig.press(strut);club.rigs.add(v);
    v.headlightFlash=streetTime;
  }
  class Convoy{
    constructor(env){this.env=env;this.members=[];this.scan=0;this.last=-1;}
    clear(){
      for(const v of this.members)if(!v.streetClaim&&!v.wrecked)this.env.remove(v);
      this.members.length=0;this.last=-1;this.scan=0;
    }
    step(dt,hours,p,shared,host){
      if(shared&&!host)return;
      const key=index(hours.minute);
      if(key<0&&this.last<0&&!this.members.length)return;
      if(this.last!==key){
        this.last=key;this.scan=0;this.next=0;
        this.start=hours.total;
        this.arrive=key>=0&&hours.minute-[1140,1300,0][key]<12;
      }
      // Only schedules and availability need polling. Ordinary traffic owns animation.
      this.scan-=dt;if(this.scan>0)return;
      this.scan=.25;
      const station=stations[key],r=BayOnGreen.routes[key],e=this.env;
      for(let n=this.members.length-1;n>=0;n--){
        const v=this.members[n],m=v.rolling;
        if(v.streetClaim||e.occupied(v)||v.downSeats?.[-1]||v.wrecked||v.driverEjected||v.impactSlide)continue;
        if(m.site===station?.id&&!m.leaving)continue;
        if(!m.leaving){
          m.leaving=true;leave(v,BayOnGreen.route(m.site));v.wait=m.i*1.6;
        }
        if(!e.near(v,83)&&(!v.path||gap(stations.find(s=>s.id===m.site),v)>32||v.blocked>5)){
          e.remove(v);this.members.splice(n,1);
        }
      }
      if(!station||this.next>=cast.length)return;
      if(!shared&&gap(p,station)>128){this.scan=1;this.arrive=false;return;}
      const i=this.next;
      if(this.arrive&&hours.total-this.start<i*3.2)return;
      const d=cast[i],id="after-hours/"+r.id+"/"+i;
      if(this.members.some(v=>v.garageKey===id)){this.next++;return;}
      const spot=space(r,i);
      // Leave extra room for the Marlin valet car on Ocean Drive.
      let q=spot;
      if(this.arrive){
        q=null;
        for(const at of [57,49,42]){
          const point={...BayDriving.world(r,-2.48,at),yaw:spot.yaw};
          if(!e.near(point,22)&&e.clear(point,d.kind)){q=point;break;}
        }
        if(!q)return;
      }
      if(!e.clear(spot,d.kind)){
        if(hours.total-this.start>i*3.2+6)this.next++;
        return;
      }
      const v=e.addCar(d.kind,d.paint,q.x,q.z,q.yaw,null,0,id);
      identify(v);this.members.push(v);this.next++;
      if(this.arrive)arriving(v,r,i);
    }
    action(hours,car,waypoint,online){
      if(!car||Math.abs(car.speed)>2.5)return null;
      const i=index(hours.minute),station=stations[Math.max(0,i)];
      if(gap(car,station)>12)return null;
      if(i<0)return !online&&waypoint?.kind==="rolling-meet"?["H","After Hours · Stay for the 7 PM meet"]:null;
      if(waypoint?.kind==="green-start"&&waypoint.id===station.id)return null;
      return ["H","After Hours · Find "+BayOnGreen.routes[i].driver+"’s light"];
    }
    respond(hours,car,waypoint,online,{saveTime,note,speak,trafficHonk,rememberCityPin}){
      if(!this.action(hours,car,waypoint,online))return false;
      const i=index(hours.minute);
      if(i<0){
        hours.wake(1140);saveTime();
        note("After Hours","Look up the block. The first cars are turning in.",4);return true;
      }
      const r=BayOnGreen.routes[i];
      let closest=null;
      for(const v of this.env.cars)if(v.rolling?.site===r.id&&!v.wrecked&&!v.streetClaim&&!v.downSeats?.[-1]&&gap(v,car)<14&&(!closest||gap(v,car)<gap(closest,car)))closest=v;
      if(closest){
        trafficHonk(closest);closest.headlightFlash=closest.hornAt;
        const d=cast[closest.rolling.i],paint=car.customs;
        const text=paint?.wing?"You could serve lunch on that wing.":paint?.livery?"I knew those stripes before I saw your plate.":paint?.rims?"You got the wheels right.":d.line;
        speak(d.name,text+" "+r.driver.split(" ")[0]+"’s taking runs at the light.");
      }
      rememberCityPin(stations[i].grid);note(r.street,"Stop before the crosswalk. Honk for "+r.driver+".",4);return true;
    }
  }
  // Thin pools of reflected light on either side of the rocker panels.
  function world(list,model,v,ground,deck){
    const m=v.rolling,d=cast[m.i],kind=v.kind,key="after-hours/"+kind,layout=bayCarLayout(kind);
    const w=layout.track,reach=Math.min(1.16,layout.halfLength-.93);
    model(key,g=>{
      for(const p of [-1,1]){
        // The right-hand edge ends at the curb. The street side spills further.
        const edge=p<0?1.38:1.16;
        const strip=(a,b,h,c,y)=>g.quad([p*a,y,-h],[p*b,y,-h*.70],[p*b,y,h*.70],[p*a,y,h],c);
        strip(w-.18,edge,reach+.17,d.pool,.018);
        strip(w-.04,w+.19,reach*.94,d.tube,.023);
      }
    });
    list.push([key,v.x,deck,v.z,v.yaw,0,0,.48]);
    const pulse=key+"/tube";
    model(pulse,g=>{for(const p of [-1,1])g.box(p*(w+.03),.19,0,.06,.045,reach*1.9,d.tube);});
    list.push([pulse,v.x,ground,v.z,v.yaw,v.pitch||0,v.lean||0,1]);
  }
  function map(ctx,v,x,y,s){
    const d=cast[v.rolling.i],layout=bayCarLayout(v.kind),w=layout.track+.16;
    ctx.save();ctx.translate(x,y);ctx.rotate(v.yaw);
    for(const p of [-1,1]){
      const center=p*w*s;
      ctx.fillStyle=d.pool;ctx.fillRect(center-.16*s,-1.24*s,.32*s,2.48*s);
      ctx.fillStyle=d.tube;ctx.fillRect(center-.057*s,-s,.114*s,2*s);
    }
    ctx.restore();
  }
  window.BayRollingMeet={pin,identify,Convoy,show,world,map};
})();
