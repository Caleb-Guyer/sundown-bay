const assert=require("node:assert/strict");

module.exports=async function flightClub({js,key,tap,waitFor,errors,mode}){
  await js(`window.clubFlightQA={clock:0};const flight=clubFlightQA;
    const step=BayPelicanAir.Line.prototype.step;
    BayPelicanAir.Line.prototype.step=function(dt,input,env){
      flight.hero=env.hero;flight.clock+=dt;
      if(this.player?.control==="player")flight.pilot=this;
      return step.apply(this,arguments);
    };
    const camera=BayCamera.prototype.update;
    BayCamera.prototype.update=function(out,subject,vehicle,dt,time,opts){
      camera.apply(this,arguments);
      if(flight.sky&&subject===flight.hero&&!vehicle&&subject.y>6){
        flight.sky.frames++;flight.sky.low=Math.min(flight.sky.low,out.y-subject.y);
        flight.sky.distance=Math.max(flight.sky.distance,this.distance);
      }
    };true`);
  await waitFor("clubFlightQA.hero");
  const hint=text=>'document.querySelector("#context").textContent.includes('+JSON.stringify(text)+')';
  async function board(i){
    const gate=await js('BayMarlinField.serviceGates['+i+'].name');
    await js('(()=>{const g=BayMarlinField.serviceGates['+i+'];Object.assign(clubFlightQA.hero,{x:g.x,z:g.z+2.15,y:.14,yaw:Math.PI/2});return true;})()');
    await waitFor(hint('Fly '+gate));await tap("KeyE");
    await waitFor('clubFlightQA.pilot?.manual&&clubFlightQA.pilot.callsign==='+JSON.stringify(gate));
  }
  async function bail(){
    await js("flight.sky={frames:0,low:1000,distance:0}");
    await tap("KeyE");await waitFor(hint("Deploy parachute"));await tap("Space");
    await waitFor(hint("Steer canopy"));await key("keyDown","KeyS");
    try{await waitFor('document.querySelector("#toast").textContent.includes("Touchdown")',45000);}
    finally{await key("keyUp","KeyS");}
    if(mode==="street"){
      const sky=await js("flight.sky");
      assert(sky.frames>1&&sky.low>-.25&&sky.distance>6,"Street camera lost the descending pilot: "+JSON.stringify(sky));
    }
    await js("flight.sky=null");
  }
  async function hold(code,seconds){
    await js("flight.until=flight.clock+"+seconds);await key("keyDown",code);
    try{await waitFor("flight.clock>=flight.until");}finally{await key("keyUp",code);}
  }
  // Step out, walk directly at the Lark's cabin, then back up to the same door and board again.
  await js("Object.assign(flight.hero,{x:70,z:-213.85,y:.14,yaw:Math.PI/2});true");
  await waitFor(hint("Fly Lark 12"));await tap("KeyE");await waitFor('flight.pilot?.callsign==="Lark 12"&&flight.pilot.manual');
  await tap("KeyE");await waitFor('!flight.pilot.aboard');await waitFor(hint("Fly Lark 12"));
  const side="BayDriving.local(flight.pilot.plane,flight.hero.x,flight.hero.z).x";
  const door=await js(side);await hold("KeyD",1.1);const cabin=await js(side);
  assert(cabin<-.85&&cabin>door+.35,"Walk through the Lark: "+JSON.stringify({door,cabin}));
  await hold("KeyA",.24);await tap("KeyE");await waitFor("flight.pilot.manual");
  await tap("KeyE");await waitFor("!flight.pilot.aboard");
  await board(1);await key("keyDown","Space");
  try{await waitFor("clubFlightQA.pilot.plane.y>14",25000);}finally{await key("keyUp","Space");}
  await bail();
  await board(0);await key("keyDown","KeyW");await key("keyDown","Space");
  try{await waitFor("clubFlightQA.pilot.plane.airborne&&clubFlightQA.pilot.plane.y>9",25000);}
  finally{await key("keyUp","KeyW");await key("keyUp","Space");}
  assert(await js("clubFlightQA.pilot.plane.speed>19"));await bail();
  // Start the last approach close to the hangar. Normal pilot input and world collisions own the impact.
  await board(2);await key("keyDown","KeyW");
  try{await waitFor('clubFlightQA.pilot.phase!=="dock"');}finally{await key("keyUp","KeyW");}
  await js(`{const p=clubFlightQA.pilot.plane;Object.assign(p,{x:85,y:2.1,z:-221,yaw:0,yawRate:0,
    speed:40,vx:0,vy:0,vz:40,airborne:true,throttle:.75,pitch:0,bank:0,trimBank:0,elevator:0});}`);
  await waitFor('!document.getElementById("fatalScreen").hidden');
  assert(await js('clubFlightQA.pilot.plane.crashed&&!clubFlightQA.pilot.aboard'));
  await tap("KeyE");
  const save='JSON.parse(localStorage.getItem("sundownBay.v1"))';
  await waitFor(save+'.civic.room?.place==="ward"&&'+save+'.threads.wear.guest==="clinicgown"',20000);
  assert.equal(await js('document.querySelector("#context").textContent.includes("Deploy parachute")'),false);
  assert.deepEqual(errors,[]);assert.equal(await js("audioStarts+cursorRequests"),0);
  console.log("PASS "+mode+" disembarked, met the parked Lark cabin on foot and reboarded. Flew a helicopter and a jet, flared both parachutes and reached the ground. A second jet struck the hangar and its pilot woke up in the ward wearing the gown. Muted and cursor-free.");
};
