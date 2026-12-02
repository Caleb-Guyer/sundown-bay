const assert=require("node:assert/strict");

module.exports=async function flightClub({js,key,tap,waitFor,errors,mode}){
  await js(`window.clubFlightQA={};const flight=clubFlightQA;
    const step=BayPelicanAir.Line.prototype.step;
    BayPelicanAir.Line.prototype.step=function(dt,input,env){
      flight.hero=env.hero;
      if(this.player?.control==="player")flight.pilot=this;
      return step.apply(this,arguments);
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
    await tap("KeyE");await waitFor(hint("Deploy parachute"));await tap("Space");
    await waitFor(hint("Steer canopy"));await key("keyDown","KeyS");
    try{await waitFor('document.querySelector("#toast").textContent.includes("Touchdown")',45000);}
    finally{await key("keyUp","KeyS");}
  }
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
  console.log("PASS "+mode+" flew a helicopter and a jet, bailed out of both, and flared the parachute. A second jet struck the hangar and its pilot woke up in the ward wearing the gown. Muted and cursor-free.");
};
