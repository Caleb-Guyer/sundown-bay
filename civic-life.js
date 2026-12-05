/* The Blue Room, county custody and Palm Clinic interiors use the same floor plans in both views. */
(() => {
  "use strict";
  const sites=[
    {id:"store",kind:"outfitter",name:"Turnstile Outfitters",x:150.8,z:31,yaw:Math.PI/2},
    {id:"flats",kind:"house",name:"Blue Room · Pelican Flats",x:79.2,z:11.4,yaw:Math.PI/2,price:460},
    {id:"cottage",kind:"house",name:"Hibiscus Bungalow",x:-79,z:59.5,yaw:-Math.PI/2,price:780}
  ];
  const ward={name:"Palm County Clinic · Recovery",plan:["#######","#.....#","#.#.#.#","#.....#","##.####"],start:[1,1],stops:[[2,4,"Walk through the discharge doors"]]};
  const county={name:"Palm County Prison",plan:["########....#","#...#.......#","###.#.#.....#","#...#.......#","#.#####.#.#.#","#.....#...#.#","#####.#####.#","#...........#","#############"],start:[1,1],
    stops:[[3,3,"Find Ada at the bench"],[5,5,"Ring the blue yard bell"],[10,1,"Read the luggage tags by the coach"],[7,3,"Match the two luggage tags"],[7,1,"Choose the first coach stop"]]};
  const island={name:"Alcatraz · Island Annex",plan:["###############","#.....#.......#","###.#.#.#####.#","#...#.#.#.....#","#.###.#.#.#####","#...#.....#...#","###.#######.#.#","#...........#.#","#############.#"],start:[1,1],
    stops:[[1,3,"Collect Dalia’s ferry ledger"],[5,3,"Meet the keeper in the lighthouse gallery"],[11,5,"Call the relief ferry"],[13,8,"Board the ferry at the seawall"]]};
  const flats={name:sites[1].name,plan:["#####","#...#","#...#","#...#","##.##"],start:[2,3],stops:[]};
  const cottage={name:sites[2].name,plan:["######","#....#","#....#","#....#","##.###"],start:[2,3],stops:[]};
  const plans={ward,county,island,flats,cottage,store:BayTurnstileFloor.plan},tile=5;
  const cast=[
    {id:"turnstile-clerk",name:"Nilo Cruz",style:3,role:"local",x:sites[0].x+.50,z:sites[0].z+.83,yaw:-2.68},
    {id:"pelican-tenant",name:"Leona Bell",style:4,role:"local",x:sites[1].x+.49,z:sites[1].z+.90,yaw:-2.72}
  ];
  const point=([x,z])=>({x:x*tile,z:z*tile}),grid=n=>Math.floor(n/tile+.5);
  const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const safe=n=>Number.isSafeInteger(n)&&n>=0?n:0;
  function read(raw){
    const data={rev:safe(raw?.rev),bookings:safe(raw?.bookings),houses:sites.filter(s=>s.price&&raw?.houses?.includes?.(s.id)).map(s=>s.id),
      chapter:["parcel","decide","return","closed"].includes(raw?.chapter)?raw.chapter:"",choice:["file","broadcast"].includes(raw?.choice)?raw.choice:"",
      guest:raw?.guest===true,returning:raw?.returning===true,room:null,discharges:safe(raw?.discharges)};
    data.effects=BayWardEffects.read(raw?.effects);
    data.yard={wallBest:safe(raw?.yard?.wallBest),dominoes:safe(raw?.yard?.dominoes)};
    data.curtainCalls=Array.isArray(raw?.curtainCalls)?[...new Set(raw.curtainCalls.filter(id=>/^(county|island)-[0-2]$/.test(id)))].slice(0,6):[];
    data.fruit=BayCartFruit.read(raw?.fruit);
    data.supper=BayHomeSupper.read(raw?.supper,data);
    data.addresses={};
    for(const lead of ["guest","frankie"]){
      const id=raw?.addresses?.[lead];
      if(data.houses.includes(id))data.addresses[lead]=id;
    }
    data.porch=data.chapter==="closed"&&raw?.porch===data.choice?data.choice:"";
    data.floodStop=["clinic","marlin"].includes(raw?.floodStop)?raw.floodStop:"";
    data.floodVisit=!!data.floodStop&&raw?.floodVisit===true;
    data.floodEscape=raw?.floodEscape===true;
    data.launch=data.bookings>=3?BayAnnexLaunch.read(raw?.launch):null;
    data.landings=safe(raw?.landings);data.lastBell=data.landings>0&&raw?.lastBell===true;
    data.soundingFile=data.landings&&["desk","letter","public","private"].includes(raw?.soundingFile)?raw.soundingFile:"";
    data.soundings=data.landings&&!data.soundingFile&&!data.launch?BayIslandSoundings.read(raw?.soundings):null;
    const nav=raw?.nav;
    data.nav=nav==="case"||nav==="off"?nav:
      Number.isFinite(nav?.x)&&Number.isFinite(nav?.z)&&typeof nav?.name==="string"&&nav.name.trim()?{x:nav.x,z:nav.z,name:nav.name.slice(0,160)}:null;
    if(data.nav&&nav.kind==="registered-car"&&typeof nav.key==="string"&&(nav.key===BayMotelParking.crewBay.key||/^[a-z]+@-?\d{1,3}\.\d\d,-?\d{1,3}\.\d\d$/.test(nav.key))){
      data.nav.kind="registered-car";data.nav.key=nav.key;
    }
    if(data.nav&&nav.kind==="job-post"&&typeof nav.id==="string"&&/^[a-z][a-z-]{0,35}$/.test(nav.id)){
      data.nav.kind="job-post";data.nav.id=nav.id;
    }
    if(data.nav&&nav.kind==="lookout-crate")data.nav=nav.id===BayNorthCounty.delivery.id?{...BayNorthCounty.delivery}:null;
    if(data.nav&&typeof data.nav==="object"&&(nav.kind==="timing-clock"||!nav.kind)){
      const clock=BayOnGreen.routes.find(r=>nav.kind==="timing-clock"?r.id===nav.id:
        r.post.name===nav.name&&r.post.x===nav.x&&r.post.z===nav.z);
      if(clock)data.nav={...clock.post};
      else if(nav.kind==="timing-clock")data.nav=null;
    }
    if(data.nav&&nav.kind==="motor-event")data.nav=BayMotorPark.byId(nav.id)?.start||null;
    if(data.nav&&nav.kind==="green-start"){
      const route=BayOnGreen.route(nav.id);
      data.nav=route?{...route.grid,kind:"green-start",name:route.street+" · On Green start"}:null;
    }
    if(data.nav&&nav.kind==="county-place"){
      const site=BayNorthCounty.places.find(p=>p.id===nav.id);
      data.nav=site?{...site,kind:"county-place"}:null;
    }
    if(data.nav&&typeof data.nav==="object"&&(nav.kind==="bus-stop"||!nav.kind&&nav.name.startsWith("Route 6 · "))){
      const stop=BayTransit.stops.find(s=>nav.kind==="bus-stop"?s.id===nav.id:s.name===nav.name&&s.x===nav.x&&s.z===nav.z);
      if(stop)data.nav={kind:"bus-stop",id:stop.id,x:stop.x,z:stop.z,name:stop.name};
      else if(nav.kind==="bus-stop")data.nav=null;
    }
    if(data.nav&&typeof data.nav==="object"&&(!nav.kind||nav.kind==="house")){
      const home=sites.find(s=>s.kind==="house"&&(nav.kind==="house"?nav.id===s.id:
        nav.x===s.x&&nav.z===s.z&&(nav.name===s.name||nav.name.startsWith(s.name+" · "))));
      if(home)data.nav={kind:"house",id:home.id,x:home.x,z:home.z,name:home.name};
      else if(nav.kind==="house")data.nav=null;
    }
    if(data.chapter==="decide"&&!data.choice)data.chapter="parcel";
    data.cardsFound=["decide","return","closed"].includes(data.chapter)||data.chapter==="parcel"&&raw?.cardsFound===true;
    const pending=raw?.room;
    if(pending&&Object.hasOwn(plans,pending.place)&&(["ward","county","island","store"].includes(pending.place)||data.houses.includes(pending.place))){
      const r=spawn(pending.place),max=plans[r.place].stops.length;
      if(clear(r,pending.x,pending.z,.24)){r.x=pending.x;r.z=pending.z;}
      r.yaw=Number.isFinite(pending.yaw)?pending.yaw:r.yaw;r.step=Math.min(safe(pending.step),Math.max(0,max-1));
      if(r.place==="county"){
        r.boarded=r.step>=3?safe(pending.boarded)&3:0;
        r.carry=r.step===3&&BayFloodWatch.riders.some((a,i)=>a.id===pending.carry&&!(r.boarded&(1<<i)))?pending.carry:"";
        if(r.step>=3)r.step=r.boarded===3?4:3;
        if(r.step>=2)r.float=BayHighWater.read(pending.float);
      }
      if(r.place==="ward"){
        r.visit=pending.visit===true;r.settled=pending.settled===true;
        r.stairs=pending.stairs===true;
        r.age=r.visit?2.1:Number.isFinite(pending.age)?Math.min(2.1,Math.max(0,pending.age)):0;
      }
      if(r.place==="county"||r.place==="island"){r.visiting=pending.visiting===true;if(!r.visiting)r.call=BayCountyVisits.readCall(pending.call);}
      data.room=record(r);
    }else if(pending?.place==="booking")data.room=BayLockup.record(pending);
    if(data.room){data.launch=null;data.soundings=null;}
    return data;
  }
  function spawn(place){
    const r={kind:"civic",place,...point(plans[place].start),yaw:BayHomeRooms.has(place)||place==="store"?Math.PI:0,pitch:-.06,stride:0,bob:0,step:0,age:0};
    if(place==="county"){r.carry="";r.boarded=0;}return r;
  }
  function record(r){
    const s={place:r.place,x:r.x,z:r.z,yaw:r.yaw,step:r.step};
    if(r.place==="county"){s.carry=r.carry;s.boarded=r.boarded;if(r.float)s.float=BayHighWater.read(r.float);}
    if(r.visiting)s.visiting=true;
    if(r.call&&!r.visiting)s.call=BayCountyVisits.readCall(r.call);
    if(r.place==="ward")Object.assign(s,{visit:!!r.visit,settled:!!r.settled,age:r.age,...(r.stairs?{stairs:true}:{})});
    return s;
  }
  function clear(r,x,z,margin){
    if(!Number.isFinite(x)||!Number.isFinite(z))return false;
    if((r.place==="county"||r.place==="island")&&Math.abs(x-7.4)<.085+margin&&z>2.5-margin&&z<7.5+margin&&(z<4.22+margin||z>5.78-margin))return false;
    if(r.place==="store"&&!BayTurnstileFloor.clear(x,z,margin))return false;
    if(BayHomeRooms.has(r.place)&&!BayHomeRooms.clear(r.place,x,z,margin))return false;
    if(r.place==="county"&&Math.abs(x-BayFloodWatch.coach.x)<4.16+margin&&Math.abs(z-BayFloodWatch.coach.z)<1.19+margin)return false;
    if(r.place==="ward"&&Math.abs(x-16.6)<.74+margin&&Math.abs(z-10.6)<1.3+margin)return false;
    if(r.place==="ward"&&x>23.5)for(const b of BayCountyVisits.beds){
      if(Math.abs(x-b.x-1.55)<.53+margin&&Math.abs(z-b.z)<1.03+margin)return false;
      if(Math.abs(x-b.x-2.75)<.36+margin&&Math.abs(z-b.z-.49)<.35+margin)return false;
    }
    const rows=plans[r.place].plan;
    return [-margin,margin].every(dx=>[-margin,margin].every(dz=>rows[grid(z+dz)]?.[grid(x+dx)]==="."));
  }
  function goal(r){
    if(r.call?.stage>0)return BayCountyVisits.cue(r);
    if(r.place==="store")return BayTurnstileFloor.goal(r);
    if(r.visiting)return {x:5,z:5,label:"Leave the visitors’ entrance"};
    if(r.place==="ward"&&r.stairs)return {x:25,z:10,stairs:true,label:"Take the stairs to the street"};
    const plan=plans[r.place];
    if(r.place==="county"&&r.step>=3)return BayFloodWatch.goal(r);
    if(plan.stops.length){const step=plan.stops[r.step];return {...point(step),label:step[2]};}
    const bed={...point([1,1]),label:"Rest until morning"},rack={...point([3,1]),label:"Change clothes"},door={...point([2,4]),label:"Step outside"};
    const keys={...point([3,3]),label:"Check your car keys"};
    const options=[door,rack,bed,keys];
    if(r.supper)options.push(...r.supper.points);
    return options.sort((a,b)=>gap(a,r)-gap(b,r))[0];
  }
  function brief(r){
    if(r.call&&!r.visiting){
      const p=BayCountyVisits.cue(r),distance=gap(r,p);
      if(r.call.stage||distance<1.85)return {p,near:distance<1.85,metres:Math.round(distance)};
    }
    if(r.float)return {p:{label:BayHighWater.hint(r.float)[1]},near:r.float.z===BayHighWater.end,metres:0};
    const play=BayCountyVisits.activity(r);
    if(play)return {p:{...play,label:BayCountyVisits.hint(r,r.yardTime||0)},near:true,metres:0};
    if(r.visiting&&BayCountyVisits.atExit(r))return {p:goal(r),near:true,metres:0};
    if(r.place==="ward"){
      const bed=occupants(r).slice(1).find(a=>gap(a,r)<1.95&&!a.down);
      if(bed)return {p:{patient:bed,label:"Visit "+bed.name},near:true,metres:0};
      if(Math.hypot(r.x-25,r.z-10)<2)return {p:{stairs:true,label:"Take the stairs to the street"},near:true,metres:0};
    }
    const byFish=r.place==="county"&&r.step>=2&&gap(r,BayHighWater.board)<1.85;
    const p=byFish?BayHighWater.board:BayWardEffects.atDesk(r)?BayWardEffects.counter:goal(r),distance=gap(r,p);
    let contact;
    if(r.place==="store"&&p.id==="counter")contact=cast[0];
    if(p===BayWardEffects.counter||r.place==="county"&&r.step===0)contact=occupants(r)[0];
    if(p.supper)contact=r.supper.guest;
    if(r.place==="island"){
      const crew=occupants(r);
      contact=r.step===1?crew[1]:r.step===3&&!crew[0].down?crew[2]:crew[0];
    }
    if(r.place==="county"&&r.step===3&&r.carry===p.id)contact=occupants(r).find(a=>a.id===r.carry);
    const waiting=distance<2&&contact?.down?contact.name:"";
    return {p,near:distance<2&&!waiting,waiting,metres:Math.round(distance)};
  }
  function route(r){
    const plan=plans[r.place].plan,g=goal(r),sx=grid(r.x),sz=grid(r.z),gx=grid(g.x),gz=grid(g.z),key=[sx,sz,g.x,g.z].join("/");
    if(r.routeKey===key)return r.route;
    const starts=[[sx,sz,-1]],seen=new Set([sx+","+sz]);let found=-1;
    for(let i=0;i<starts.length;i++){
      const [x,z]=starts[i];if(x===gx&&z===gz){found=i;break;}
      for(const [dx,dz] of [[1,0],[0,1],[-1,0],[0,-1]]){
        const ax=x+dx,az=z+dz,id=ax+","+az;if(plan[az]?.[ax]!=="."||seen.has(id))continue;
        seen.add(id);starts.push([ax,az,i]);
      }
    }
    const path=[];for(let i=found;i>=0;i=starts[i][2])path.push(point(starts[i]));
    r.routeKey=key;r.route=path.reverse();
    if(r.route.length&&gap(r.route.at(-1),g)>.05)r.route.push({x:g.x,z:g.z});
    return r.route;
  }
  const quotes={
    county:[
      ["Ada Soler","Listen. The river came up under the east wall. They called every name on the coach sheet except ours. Find that blue bell."],
      ["Ada Soler","Two people need the coach. Or take that red fish sign by the busted wall. The water's going straight to Salt Creek."],
      ["County driver","Luz María has a blue lunch tin. Otis Dale has a blanket with a yellow stripe. Their bags ended up on the loading bench."]
    ],
    island:[
      ["Dalia Cruz","My father kept this book on the landing. Someone crossed the island stop out in pencil. Take it upstairs."],
      ["Annex keeper","The ferry can come alongside just once before the swell turns. The call box is at the far end of the wash yard."],
      ["Dalia Cruz","I hear her. Follow the white edge of the pier when the lamp comes on."],
      ["Ferry master","Last boat. Take the book. Your stop still exists as long as somebody can point to it."]
    ]
  };
  function stageName(r){return r.call?.stage?BayCountyVisits.shows[r.call.bill].name:r.place==="store"?"Turnstile Outfitters":r.place==="ward"?"Recovery ward":r.place==="county"?"Flood Watch":r.place==="island"?"Last Boat off Alcatraz":"Home";}
  function actorModel(model,key,colors,role="local"){
    model(key,g=>buildBayPerson(g,...colors,0,role,0));
  }
  function occupants(r){
    if(r.place==="store")return BayTurnstileFloor.occupants(r,cast[0]);
    if(r.supper)return r.supper.people;
    if(r.place==="county")return BayFloodWatch.actors(r).filter(p=>!p.aboard);
    if(r.place==="island")return BayAnnexGallery.actors(r);
    if(r.actors)return r.actors;
    if(r.place==="ward")return r.actors=[{...BayWardEffects.staff},...BayCountyVisits.beds.map((b,i)=>BayCountyVisits.incoming(r.inpatients?.[i],b))];
    const plan=plans[r.place];r.actors=plan.stops.map((stop,i)=>({...point(stop),y:0,yaw:0,style:i%5,role:"local",streetPost:true}));
    for(const a of r.actors){a.x+=1.20;a.z-=.50;}return r.actors;
  }
  function walls(r){
    if(r.walls)return r.walls;const boxes=[];
    if(r.kind==="heels")return r.walls=[];
    const rows=plans[r.place].plan;
    rows.forEach((row,j)=>[...row].forEach((cell,i)=>{if(cell==="#")boxes.push({x:i*tile,z:j*tile,w:tile,d:tile,top:4});}));
    if(BayHomeRooms.has(r.place))boxes.push(...BayHomeRooms.walls(r.place));
    if(r.place==="store")boxes.push(...BayTurnstileFloor.walls);
    return r.walls=boxes;
  }
  function draw(view,model,r,t,playerModel){
    if(r.place==="store"){BayTurnstileFloor.draw(view,model,r,t,playerModel,cast[0]);return;}
    const loc=plans[r.place],hospital=r.place==="ward",rock=r.place==="island",key="civic/"+r.place;
    if(BayHomeRooms.has(r.place)){
      model(key,g=>BayHomeRooms.draw(g,r.place));view.draw(key);
      BayHomeRooms.supperDraw(view,model,r);BayCartFruit.counterWorld(view,model,r);return;
    }
    const interior=hospital;
    model(key,g=>{
      const floor=hospital?"#a7b9ad":rock?"#526973":"#8e8572";
      const wall=hospital?"#d7d9c2":rock?"#8e9f93":"#bfad8f",base=interior?"#709087":"#62766c";
      loc.plan.forEach((row,j)=>[...row].forEach((cell,i)=>{
        if(cell!==".")return;
        const x=i*tile,z=j*tile;g.box(x,-.09,z,tile,.18,tile,floor);
        if(interior)g.box(x,3.32,z,tile,.11,tile,"#e5dec6");
        else if((i+2*j)%7===0){g.box(x,.012,z,1.6,.018,.10,"#e3ba79");g.box(x,4.05,z,1,.11,.32,"#e8c286");}
        for(const [dx,dz] of [[1,0],[-1,0],[0,-1],[0,1]]){
          if(loc.plan[j+dz]?.[i+dx]===".")continue;
          if(rock&&dz===1&&j===loc.plan.length-1)continue;
          if(r.place==="county"&&i===11&&j===3&&dx===1)continue;
          const ax=x+dx*2.5,az=z+dz*2.5,w=dx?.15:5.05,d=dz?.15:5.05,height=interior?3.3:3.6;
          g.box(ax,height/2,az,w,height,d,wall);
          g.box(ax-dx*.08,.67,az-dz*.08,w+.05,.16,d+.05,base);
          if(!interior&&(i+j)%2===0){
            const bx=ax-dx*.1,bz=az-dz*.1;
            g.box(bx,2.3,bz,dx?.07:1.7,.83,dz?.07:1.7,"#495a59");
            for(const o of [-.56,0,.56])g.box(bx-dx*.05+dz*o,2.3,bz-dz*.05+dx*o,.066,.85,.066,"#859289");
          }
        }
      }));
      const furniture=(cell,bed)=>{
        const p=point(cell),wood="#62777b";
        g.box(p.x-.8,.42,p.z+.46,1.10,.24,bed?2.22:1.48,wood);
        g.box(p.x-.8,.59,p.z+.46,1.07,.14,bed?2.17:1.44,bed?"#b6cec7":"#a5825d");
        if(bed){g.box(p.x-.8,.71,p.z+1.21,.88,.14,.41,"#ece7d6");g.box(p.x-.80,.68,p.z+.04,1.08,.06,1.1,"#7aa3ab");}
        for(const dx of [-1.22,-.38])for(const dz of [-.2,1.08])g.box(p.x+dx,.18,p.z+dz,.065,.36,.065,wood);
      };
      furniture(loc.start,hospital);
      for(const [i,station] of loc.stops.entries()){
        if(rock||r.place==="county"&&i>=2)continue;
        const p=point(station),ink=i===loc.stops.length-1?"#749b78":"#507b91";
        g.box(p.x+.8,.71,p.z+.45,.56,1.42,.42,ink);g.box(p.x+.8,1.52,p.z+.45,.45,.16,.37,"#efd69e");
      }
      if(hospital){BayWardEffects.furniture(g);g.box(6.25,1.1,5,.10,2.2,.10,"#81999c");g.box(6.25,2.05,5,.52,.04,.07,"#81999c");g.box(6.42,1.83,5,.16,.32,.07,"#ccd7c7");}
      if(hospital)for(const b of BayCountyVisits.beds){
        g.box(b.x+1.55,.39,b.z,1.05,.42,2.03,"#8ca8a0");g.box(b.x+1.55,.66,b.z,1.04,.16,2.06,"#d7d6bd");
        g.box(b.x+1.55,.79,b.z+.62,.86,.12,.58,"#eee5cf");g.box(b.x+1.55,.76,b.z-.4,1.06,.07,1.05,"#63a49e");
        const z=b.z,x=b.x+2.75;
        g.box(x,.43,z+.49,.67,.85,.68,"#8c806d");g.box(x,.89,z+.49,.75,.08,.75,"#c2b099");
        g.box(x,.96,z+.47,.23,.06,.34,b.id==="window"?"#a46353":"#5f8490");
        g.box(x+.12,1.15,z+.62,.055,.52,.055,"#6b796f");g.cyl(x+.12,1.39,z+.62,.13,.20,.24,8,"#ead4a2");
        g.box(27.38,1.98,z,.11,1.19,2.37,"#80a9a5");g.box(27.30,1.98,z,.09,1.20,.056,"#eae3cb");
        g.box(27.30,1.36,z,.17,.08,2.5,"#eae3cb");
      }
      BayCountyVisits.fixtures(g,r);
    });
    view.draw(key);
    BayCountyVisits.ball(view,model,r,t);
    BayCountyVisits.callArt(view,model,r);
    const p=goal(r),lamp="civic/landing-lamp";
    model(lamp,g=>{g.cyl(0,.04,0,.42,.42,.065,12,"#d7ba70");g.cyl(0,.08,0,.23,.23,.04,12,"#b1d7b6");});
    view.draw(lamp,p.x,.015,p.z);
    const path=route(r);
    if(path.length>1){
      model("civic/yard-arrow",g=>{g.box(0,.028,-.19,.10,.025,.46,"#d6c185");g.tri([-.24,.045,0],[0,.047,.34],[.24,.045,0],"#d6c185");});
      for(let i=0;i<Math.min(path.length-1,4);i++){const here=path[i],next=path[i+1];view.draw("civic/yard-arrow",here.x,.01,here.z,Math.atan2(next.x-here.x,next.z-here.z));}
    }
    if(r.place==="county"){BayFloodWatch.roomDraw(view,model,r,t);BayHighWater.yard(view,model,r);}
    else if(rock)BayAnnexGallery.draw(view,model,r);
    else{
      const name=hospital?"nurse-pilar":"relief-passenger",colors=hospital?BayWardEffects.nurseColors:["#9b6653","#bf805d","#4c5b64"];
      actorModel(model,"civic/"+name,colors);
      for(const a of occupants(r)){
        if(Math.hypot(a.x-r.x,a.z-r.z)>33)continue;
        if(!a.down)a.yaw=Math.atan2(r.x-a.x,r.z-a.z);
        const skin=a.colors?"civic/ward/"+a.colors.join(""):"civic/"+name;
        if(a.colors)actorModel(model,skin,a.colors);
        view.draw(skin,a.x,a.down?.18:0,a.z,a.yaw,a.down?1.49:0);
      }
    }
  }
  function map(c,r,look,lead){
    if(r.float){BayHighWater.map(c,r.float);return;}
    const plan=plans[r.place].plan,w=c.canvas.width,h=c.canvas.height,scale=Math.min(w/(plan[0].length+1),h/(plan.length+1));
    c.fillStyle="#26373b";c.fillRect(0,0,w,h);c.save();c.translate((w-plan[0].length*scale)/2,(h+plan.length*scale)/2);c.scale(scale,-scale);
    plan.forEach((row,j)=>[...row].forEach((cell,i)=>{if(cell==="."){c.fillStyle=r.place==="ward"?"#a6bebe":r.place==="island"?"#728880":"#b29b81";c.fillRect(i,j,1.01,1.01);}}));
    if(r.place==="store"){BayTurnstileFloor.map(c,r,look,lead,cast[0]);c.restore();return;}
    const home=BayHomeRooms.has(r.place);
    if(home){BayHomeRooms.map(c,r.place);BayHomeRooms.supperMap(c,r);BayCartFruit.counterMap(c,r);}
    const path=home?[]:route(r);if(path.length>1){c.strokeStyle="#e3cc92";c.lineWidth=.06;c.beginPath();path.forEach((p,i)=>i?c.lineTo(p.x/tile+.5,p.z/tile+.5):c.moveTo(p.x/tile+.5,p.z/tile+.5));c.stroke();}
    const dot=(p,size,color)=>{c.fillStyle=color;c.beginPath();c.arc(p.x/tile+.5,p.z/tile+.5,size,0,Math.PI*2);c.fill();};
    if(r.place==="ward"){
      BayWardEffects.map(c);
      for(const bed of BayCountyVisits.beds){
        c.fillStyle="#d9dfc9";c.fillRect(bed.x/tile+.27,bed.z/tile+.18,.12,.10);
        c.fillStyle="#376764";c.fillRect(bed.x/tile+.29,bed.z/tile+.20,.08,.05);
      }
    }
    if(r.place==="county"||r.place==="island"){
      c.fillStyle="#455c57";for(const start of [2.55,5.78])c.fillRect(7.32/tile+.5,start/tile+.5,.033,.335);
      for(const z of [3.3,5.2]){
        c.fillStyle="#91a393";c.fillRect(3.12/tile+.40,z/tile+.36,.20,.28);
        c.fillStyle="#d3ccb8";c.fillRect(3.12/tile+.41,z/tile+.37,.18,.07);
      }
    }
    if(r.place==="county"){
      BayFloodWatch.roomMap(c,r);const b=BayHighWater.board;
      c.save();c.translate(b.x/tile+.5,b.z/tile+.5);c.rotate(-.72);c.fillStyle="#ad583c";c.fillRect(-.12,-.31,.24,.63);c.restore();
    }
    if(r.place==="island")BayAnnexGallery.map(c,r);
    for(const a of occupants(r))dot(a,a.down?.13:.105,a.down?"#82574e":a.shirt||"#444f51");
    if(r.place==="flats"||r.place==="cottage"){
      c.strokeStyle="#e9c782";c.lineWidth=.035;c.beginPath();c.arc(3.42,3.8,.085,0,Math.PI*2);c.moveTo(3.51,3.8);c.lineTo(3.75,3.8);c.lineTo(3.75,3.71);c.stroke();
    }
    dot(goal(r),.20,"#ffc677");dot(r,.14,"#163d41");dot(r,.09,"#8cf0cf");c.restore();
  }
  function outside(list,model,see){
    BayWardEffects.exterior(list,model,see);
    if(see(BayLockup.door,76))BayLockup.exterior(list,model);
    BayTurnstileFloor.exterior(model,list,see,sites[0]);
    for(const s of sites){
      if(s.id==="store"||!see(s,68))continue;
      const token="civic/sign/"+s.id;
      model(token,g=>{
        const paint=s.id==="flats"?"#547a90":"#a76954";
        g.box(0,.52,0,.075,1.04,.07,"#a78b6b");g.box(0,.95,0,.72,.43,.07,paint);
        g.box(0,1.01,-.044,.43,.052,.015,"#e9d4a5");g.box(-.08,.9,-.044,.27,.030,.015,"#e9d4a5");
      });list.push([token,s.x+.68,.08,s.z,s.yaw]);
    }
  }
  function blink(age){
    const close=(center,span)=>Math.max(0,1-Math.abs(age-center)/span);
    return Math.min(1,Math.max(1-age/.66,close(.99,.24)*.85,close(1.62,.17)*.56,0));
  }
  function notice(canvas,ending){
    canvas.width=640;canvas.height=360;const c=canvas.getContext("2d");
    c.fillStyle="#433f35";c.fillRect(0,0,640,360);c.save();c.translate(320,180);c.rotate(-.047);
    c.fillStyle="#ddd0a6";c.fillRect(-240,-139,480,278);
    c.fillStyle="#384642";c.font="bold 17px monospace";c.fillText("PELICAN COUNTY  /  ROLL 8", -202,-98);
    c.fillStyle="#293938";c.font="bold 31px Georgia";c.fillText("Certificate of Occupancy",-202,-45);
    c.font="17px monospace";c.fillText("Address     PELICAN FLATS",-202,1);c.fillText("Households  "+(ending?"NINE":"VACANT"),-202,31);
    c.fillStyle="#974e42";c.font="italic 23px Georgia";c.rotate(.035);
    c.fillText(ending==="rentFiled"?"Entered on the county roll.":ending==="rentOnAir"?"Sale on hold.  /  Bay Wire":"Sixty days from service.",-170,95);c.restore();
  }
  window.BayCivicLife={sites,cast,plans,point,spawn,record,read,clear,goal,brief,route,quotes,occupants,walls,stageName,draw,map,outside,blink,notice};
})();
