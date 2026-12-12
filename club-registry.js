(() => {
  "use strict";
  // Body, wheelbase and opening panels come from the donor chassis. Each build has its own gearing and suspension.
  const fleet=[
    {id:"nine",name:"Marea Nine · GT Cup 09",kind:"marea",paint:"#dfebe5",accent:"#ca493e",x:67,z:-120,yaw:0,top:61,power:24,grip:21,brake:26,track:true},
    {id:"velo",name:"Veloce 420",kind:"caleta",paint:"#a73642",accent:"#dec293",x:-77,z:105,yaw:Math.PI,top:54,power:20.4,grip:16.4,brake:22},
    {id:"sol",name:"Solena Solstice RS",kind:"solena",paint:"#466b70",accent:"#e0c473",x:4.8,z:-110,yaw:0,top:49,power:19.4,grip:14.7,brake:20},
    {id:"bolt",name:"Cayo Lightning 454",kind:"cayo",paint:"#354868",accent:"#dddac8",x:-139,z:39,yaw:Math.PI,top:55,power:22.5,grip:14.2,brake:19},
    {id:"night",name:"Marlin Midnight GT",kind:"coupe",paint:"#42394c",accent:"#b9aea6",x:139,z:98,yaw:0,top:53,power:20.8,grip:16.8,brake:20.8},
    {id:"faro",name:"Riva Faro Rallye",kind:"hatch",paint:"#e7cf9c",accent:"#9d3d32",x:-139,z:27,yaw:0,top:51,power:23.1,grip:19.8,brake:23.4,
      card:"Foundry Road. Look for four yellow lamps. Short gearing for the first two corners."},
    {id:"touring",name:"Marisma Siete Touring",kind:"estate",paint:"#344e49",accent:"#bbad83",x:67,z:112,yaw:0,top:56.5,power:21.5,grip:17.1,brake:19.2,
      card:"Biscayne Street. Green estate with bronze roof rails. Give the long wheelbase room to settle."},
    {id:"salina",name:"Caleta Salina 500",kind:"caleta",paint:"#b95c42",accent:"#f1dbb5",x:-77,z:-94,yaw:Math.PI,top:65,power:24.5,grip:16.3,brake:21.8,
      card:"Palms Avenue, south of the market. Cream racing stripe on an orange spider. Pulls hardest on the straights."},
    {id:"switch",name:"Caleta Switchback · Drift 32",kind:"caleta",paint:"#8776af",accent:"#e2d8a9",x:144.8,z:641.24,yaw:-Math.PI/2,identity:"caleta@146.00,636.00",top:52,power:24,grip:14.7,brake:21,drift:1,card:"Old Quarry on Lantern Ridge. Violet coupe with a short final drive."},
    {id:"slide",name:"Solena Sidewinder",kind:"solena",paint:"#508e87",accent:"#eccb82",x:158.6,z:640.2,yaw:-Math.PI/2,identity:"solena@157.00,637.00",top:56,power:26,grip:13.9,brake:20,drift:1.85,card:"Old Quarry on Lantern Ridge. Teal fastback with the gold door flashes."},
    {id:"mesa",name:"Cortez Mesa 4×4",kind:"stepside",paint:"#63857a",accent:"#e8cba0",x:-67,z:-43,yaw:Math.PI,top:36,power:15.2,grip:13.9,brake:17,truck:true},
    {id:"steps",name:"Cortez Stepside Sport",kind:"stepside",paint:"#984d40",accent:"#d7ac6d",x:-139,z:-101,yaw:0,top:44,power:17.5,grip:15.3,brake:18,truck:true}
  ];
  function fit(v,s){
    v.badge=s.name;v.clubBuild=s;
    v.handling={...BayDriving.cars[v.kind],name:s.name,top:s.top,power:s.power,brake:s.brake,grip:s.grip};
  }
  function world(list,model,v,ground){
    const spec=v.clubBuild,sub=v.upgrades?.subwoofer;
    if(!spec&&!sub)return;
    if(spec){
      const key="club-build/"+spec.id;
      model(key,g=>{
        const s=bayCarLayout(v.kind),front=s.sections.at(-1),rear=s.sections[0];
        if(spec.truck){
          for(const side of [-1,1])g.box(side*(s.track-.08),1.28,-.90,.095,.09,1.82,spec.accent);
          g.box(0,1.76,-.23,1.54,.10,.09,spec.accent);
          for(const side of [-1,1])g.pole([side*.71,1.08,-.76],[side*.71,1.76,-.23],.052,"#555950",6);
        }else if(spec.drift){
          for(const side of [-1,1]){
            g.box(side*(s.track-.04),.31,-.08,.15,.13,s.halfLength*1.55,spec.accent);
            g.box(side*s.track*.68,rear[2]+.17,rear[0]+.22,.075,.32,.16,"#465256");
          }
          g.box(0,rear[2]+.35,rear[0]+.23,s.track*2.18,.08,.41,spec.accent);
        }else if(spec.id==="faro"){
          for(const x of [-.61,-.21,.21,.61]){
            g.box(x,front[2]-.05,front[0]+.035,.25,.24,.14,"#354139");
            g.box(x,front[2]-.05,front[0]+.117,.19,.17,.03,"#edc35f");
          }
          for(const side of [-1,1])for(const axle of [-1,1])
            g.box(side*(s.track-.02),.28,axle*s.halfLength*.56-.22,.25,.32,.055,spec.accent);
        }else if(spec.id==="touring"){
          const roof=s.glass[5]+.12;
          for(const x of [-.55,.55]){
            g.box(x,roof,-.22,.045,.055,1.64,spec.accent);
            for(const z of [-.91,.46])g.box(x,roof-.064,z,.070,.14,.13,"#343c36");
          }
          for(const x of [-.57,.57])g.box(x,.28,rear[0]-.08,.24,.13,.20,"#9a9485");
        }else if(spec.id==="salina"){
          for(const side of [-1,1]){
            g.box(side*(s.track-.09),.28,-.14,.12,.11,s.halfLength*1.46,spec.accent);
            g.box(side*.62,rear[2]+.21,rear[0]+.27,.067,.35,.18,"#45443e");
          }
          g.box(0,rear[2]+.38,rear[0]+.27,s.track*2.16,.071,.43,spec.accent);
          const roof=s.glass[5]+.023;g.box(-.25,roof,-.12,.20,.025,.59,spec.accent);
        }else{
          const z=rear[0]+.22,h=rear[2]+(spec.track?.40:.17);
          for(const side of [-1,1])g.box(side*(spec.track?.54:.44),h-.10,z,.058,.24,.15,"#333b3c");
          g.box(0,h,z,2*s.track*(spec.track?1.08:.82),.064,spec.track?.36:.22,spec.accent);
          g.box(0,front[2]-.30,front[0]+.038,s.track*1.84,.052,.14,"#313739");
          if(spec.track){
            const roof=s.glass[5]+.035;
            g.box(0,roof,-.12,.65,.025,.63,"#eee9d0");
            for(const [x,z,w,d] of [[0,-.32,.31,.072],[0,-.09,.31,.065],[.13,-.07,.064,.48],[-.13,-.20,.064,.23]])
              g.box(x,roof+.02,z,w,.015,d,"#272e32");
            for(const side of [-1,1]){g.box(side*s.track*.99,.38,0,.085,.095,s.halfLength*1.45,spec.accent);
              g.pole([side*.54,.72,-.76],[-side*.54,1.24,-.64],.035,"#bb5343",5);}
          }
        }
      });
      list.push([key,v.x,ground,v.z,v.yaw,v.pitch||0,v.lean||0]);
    }
    if(sub){
      const key="club-build/bass-box";model(key,g=>{
        g.box(0,1.15,-1.03,1.42,.52,.50,"#383737");
        for(const x of [-.38,.38]){g.box(x,1.15,-1.29,.44,.42,.05,"#5d5a52");g.box(x,1.15,-1.32,.28,.27,.03,"#28292a");}
      });
      list.push([key,v.x,ground,v.z,v.yaw,v.pitch||0,v.lean||0]);
    }
  }
  const achievements=[
    {id:"keys",name:"In your name",hint:"Register your first street vehicle at Portside Tire.",pay:100,earned:s=>Object.keys(s.motorBook.titles).length>0},
    {id:"job",name:"First paycheck",hint:"Finish a paying job.",pay:75,earned:s=>s.paid>0},
    {id:"wheel",name:"Beat the clock",hint:"Post a Coastline Circuit time.",pay:150,earned:s=>s.best>0},
    {id:"chalk",name:"On both cards",hint:"Finish Three Corners at Portside Tire and Chalk on the Cut at Old Quarry.",pay:95,earned:s=>!!(s.driftCards?.port&&s.driftCards.hill)},
    {id:"radio",name:"June on tape",hint:"Bring June her demo.",pay:100,earned:s=>s.juneReturned},
    {id:"three",name:"Three on the drive",hint:"Hold three vehicle registrations.",pay:200,earned:s=>Object.keys(s.motorBook.titles).length>=3},
    {id:"landing",name:"Public landing",hint:"File the public landing order.",pay:350,earned:(s,story)=>story.done>=6},
    {id:"supper",name:"Room for two",hint:"Host supper at home and find what your guest left the next day.",pay:60,earned:s=>s.civic?.supper?.remembered===true},
    {id:"sleeve",name:"For the drive home",hint:"Trade a cassette between both drivers and keep the signed sleeve at home.",pay:45,earned:s=>!!(s.homeTapes?.flats?.kept||s.homeTapes?.cottage?.kept)}
  ];
  const patrolClasses={patrol:"Bay Patrol",beat:"Bay Patrol",carrier:"County Armored Carrier",tank:"Guard Saltpan Tank"};
  function patrolClass(key,r){
    if(!/^cruiser@-?\d{1,3}\.\d\d,-?\d{1,3}\.\d\d$/.test(key))return null;
    if(typeof r.unit==="string"&&Object.hasOwn(patrolClasses,r.unit))return r.unit;
    // Older receipts only kept a printed name and plate.
    if(r.name===patrolClasses.patrol)return r.plate==="OCEAN 12"?"beat":"patrol";
    if(r.name===patrolClasses.carrier)return "carrier";
    if(r.name===patrolClasses.tank)return "tank";
    return null;
  }
  function strength(armor){return armor==="tank"?280:armor==="carrier"?175:100;}
  const wreckPanels=["front","rear","left","right"];
  function wreckCode(v){
    if(!v.wrecked||v.wrecked.flooded&&!wreckPanels.includes(v.wrecked.panel))return 0;
    const {panel,corner,fire}=BayBodyworkArt.wreckProfile(v);
    // Old saves use 1..16. Bit 5 is reserved for flooding on the room wire.
    const crush=Math.max(0,Math.min(2,Math.round((v.wrecked.roof||0)*2)));
    return 1+wreckPanels.indexOf(panel)+(corner===1?4:0)+(fire?8:0)+crush*64+(v.wrecked.inverted?256:0);
  }
  function readWreck(code){
    if(!Number.isInteger(code)||code<1||code>400)return null;
    const base=code&63,crush=(code>>6)&3;
    if(base<1||base>16||crush>2)return null;
    const bits=base-1,shape={panel:wreckPanels[bits&3],corner:bits&4?1:-1,fire:!!(bits&8)};
    if(crush)shape.roof=crush/2;
    if(code&256)shape.inverted=true;
    return shape;
  }
  // The same small motion record can resume a saved flip or pass it to a room host.
  const roundMotion=(n,scale)=>Math.round((n||0)*scale)/scale;
  function wreckMotion(v){
    const s=v.impactSlide,r=v.rollover;
    const a=[roundMotion(s?.vx,100),roundMotion(s?.vz,100),roundMotion(s?.spin,1000)];
    if(r&&!v.wrecked?.flooded){
      a.push(roundMotion(r.angle,1000),roundMotion(r.height,100),roundMotion(r.omega,1000),roundMotion(r.vy,100));
      if(r.settling)a.push(1);
    }
    return a;
  }
  function validWreckMotion(a,i=0){
    const finite=(j,max)=>Number.isFinite(a[j])&&Math.abs(a[j])<=max;
    return Array.isArray(a)&&(a.length===i+3||a.length===i+7||a.length===i+8&&a[i+7]===1)&&finite(i,180)&&finite(i+1,180)&&finite(i+2,20)&&
      (a.length===i+3||finite(i+3,512)&&finite(i+4,128)&&a[i+4]>=0&&finite(i+5,40)&&finite(i+6,80));
  }
  function installWreckMotion(v,a,i=0){
    const vx=a[i],vz=a[i+1],spin=a[i+2],r=i+3;
    v.rollover=a.length>=i+7?{angle:a[r],height:a[r+1],omega:a[r+2],vy:a[r+3],settling:a[r+4]===1}:null;
    v.vx=vx;v.vz=vz;v.yawRate=spin;v.speed=Math.hypot(vx,vz);
    v.impactSlide=v.rollover||vx||vz||spin||Math.abs(v.lean||0)+Math.abs(v.pitch||0)>.01?{vx,vz,spin}:null;
  }
  function savedRoll(v){
    return v.rollover||v.wrecked?.inverted&&v.impactSlide?wreckMotion(v):undefined;
  }
  const sameMotion=(a,b)=>a===b||!!a&&!!b&&a.length===b.length&&a.every((n,i)=>n===b[i]);
  function read(raw){
    const titles=Object.create(null),claims=Object.create(null);
    for(const [key,r] of Object.entries(raw?.titles||{})){
      if(key!==BayMotelParking.crewBay.key&&key!=="marquee-mile/paz"&&!/^pinks\/(ocean|luna|port)$/.test(key)&&!BayMotorPark.fleetNumber(key)&&!/^[a-z]+@-?[\d.]+,-?[\d.]+$/.test(key))continue;
      if(typeof r?.plate!=="string"||typeof r.name!=="string")continue;
      const title=titles[key]={plate:r.plate.slice(0,8),name:r.name.slice(0,50)};
      const unit=patrolClass(key,r);if(unit)title.unit=unit;
      if(Number.isSafeInteger(r.rev)&&r.rev>0)title.rev=r.rev;
      if(r.lost==="fire"||r.lost==="water")title.lost=r.lost;
      const p=r.park;
      if(p&&[p.x,p.z,p.yaw].every(Number.isFinite)&&Math.abs(p.x)<1500&&Math.abs(p.z)<1500){
        title.park={x:p.x,z:p.z,yaw:p.yaw,flat:[-1,1].includes(p.flat)?p.flat:0,front:p.front===true};
        if(Number.isFinite(p.integrity))title.park.integrity=Math.max(0,Math.min(strength(unit),p.integrity));
        if(title.lost&&readWreck(p.wreck))title.park.wreck=p.wreck;
        if(title.lost==="fire"&&title.park.wreck&&validWreckMotion(p.roll))title.park.roll=p.roll.slice();
      }
    }
    for(const a of achievements)if(raw?.claims?.[a.id]===true)claims[a.id]=true;
    return {titles,claims};
  }
  function loss(velocity,pair=false){
    const normal=pair?velocity*.76:velocity;
    if(normal<12)return 0;
    return Math.min(112,(normal-12)**2*.14);
  }
  // Leave the traffic lanes and the two front doors clear. The next space is used if the first is taken.
  const curbs={
    flats:[77.2,12,Math.PI],
    cottage:[-77,58,0],
    yard:[-87,-24,Math.PI]
  };
  function space(v,id,clear){
    const [x,z,yaw]=curbs[id];
    for(const offset of [0,-7,7,-14,14]){
      const spot={x,z:z+offset,yaw};
      if(clear(v,spot))return spot;
    }
    return null;
  }
  function homeCurb(p){
    if(!p)return null;
    for(const id of ["flats","cottage"]){
      const [x,z]=curbs[id];
      if(Math.abs(p.x-x)<1.1&&Math.abs(p.z-z)<17)return id;
    }
    return null;
  }
  function record(title,v,lost){
    const previous=title.park,park={x:v.x,z:v.z,yaw:v.yaw,flat:v.flatSide||0,front:(v.flatAxle||0)>0,integrity:lost?0:v.integrity??strength(v.countyArmor)};
    const code=lost&&wreckCode(v);if(code)park.wreck=code;
    const roll=lost==="fire"&&savedRoll(v);if(roll)park.roll=roll;
    if(previous&&previous.x===park.x&&previous.z===park.z&&previous.yaw===park.yaw&&previous.flat===park.flat&&previous.front===park.front&&previous.integrity===park.integrity&&previous.wreck===park.wreck&&sameMotion(previous.roll,park.roll)&&title.lost===lost)return false;
    title.park=park;if(lost)title.lost=lost;else delete title.lost;
    title.rev=(title.rev||0)+1;return true;
  }
  window.BayMotorBook={fleet,fit,world,achievements,read,loss,record,space,homeCurb,strength,patrolClasses,wreckCode,readWreck,wreckMotion,validWreckMotion,installWreckMotion,savedRoll,sameMotion};
})();
