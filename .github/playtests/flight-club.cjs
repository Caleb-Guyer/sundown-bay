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
    await js('(()=>{const g=BayMarlinField.serviceGates['+i+'];Object.assign(clubFlightQA.hero,{x:g.x,z:g.z+2.15,y:.14,yaw:Math.PI/2});return true;})()');
    await waitFor(hint(i?"Fly Baywatch":"Fly Sierra"));await tap("KeyE");
    await waitFor('clubFlightQA.pilot?.manual&&clubFlightQA.pilot.plane.'+(i?'rotor':'jet'));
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
  assert.deepEqual(errors,[]);assert.equal(await js("audioStarts+cursorRequests"),0);
  console.log("PASS "+mode+" flew a helicopter and a jet from their stands, bailed out of each, opened and flared the parachute and reached the ground, muted and cursor-free.");
};
