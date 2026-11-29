const assert=require("node:assert/strict");

// Continue in the Stepside after its freight delivery. Stage only the approach;
// ordinary driving input takes the truck through the turn it was meant to make.
module.exports=async({js,send,tap,waitFor,snap})=>{
  await js(`BayDriving.settle(qa.spare);Object.assign(qa.spare,{x:2.5,z:50,yaw:0});
    const drawRadar=window.drawBayMap;
    window.drawBayMap=function(ctx,state){
      if(state.mode==="radar")qa.radar=state;
      return drawRadar(ctx,state);
    };
    qa.purple=()=>{
      const c=document.querySelector('#mini'),pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
      let count=0;for(let i=0;i<pixels.length;i+=4)if(pixels[i]===202&&pixels[i+1]===155&&pixels[i+2]===255)count++;
      return count;
    };`);
  await waitFor("qa.radar?.streetCar===qa.spare");
  await tap("KeyJ");await waitFor("document.querySelector('.pause-canvas')");
  const [x,y]=await js("(()=>{const r=document.querySelector('.pause-canvas').getBoundingClientRect(),s=Math.min(r.width/555,r.height/425);return [r.left+r.width/2+(42-45)*s,r.top+r.height/2-(72-6)*s]})()");
  for(const type of ["mousePressed","mouseReleased"])
    await send("Input.dispatchMouseEvent",{type,x,y,button:"left",buttons:type==="mousePressed"?1:0,clickCount:1});
  await waitFor("!document.querySelector('.atlas-location button').hidden");
  await tap("KeyJ");await waitFor("qa.radar?.route?.waypoint&&qa.radar.route.maneuver?.kind==='right'&&qa.purple()>24");
  const pin=await js("qa.radar.route.points.at(-1)");
  assert(Math.abs(pin.x-42)<1&&Math.abs(pin.z-72)<1,JSON.stringify(pin));
  await snap("radar-planned-turn");
  await js("qa.write(['KeyW'])");
  try{
    await waitFor("qa.spare.z>83&&qa.radar.route?.maneuver?.kind==='back'",20000);
  }finally{await js("qa.write([])");}
  assert.deepEqual(await js("qa.radar.route.points.at(-1)"),pin);
  assert(await js("qa.radar.route.points[0].z>78&&qa.purple()>24"));
  await snap("radar-missed-turn");
  await tap("KeyJ");await waitFor("!document.querySelector('.atlas-location button')?.hidden && !!document.querySelector('.atlas-location button')");
  await js("document.querySelector('.atlas-location button').click()");await tap("KeyJ");
  await waitFor("!qa.radar.route&&qa.purple()===0");
  assert.equal(await js("audioStarts+cursorRequests"),0);
  console.log("PASS clicked a J-map waypoint, saw the purple driving route, drove past Marquee Street, saw the corrected route to the same pin and cleared the radar from J.");
};
