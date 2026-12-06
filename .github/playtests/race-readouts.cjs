const assert=require("node:assert/strict");

module.exports=async function checkRaceReadouts({js,tap,verify}){
  await tap("BracketRight");
  await verify("!document.querySelector('#receiverCard').hidden&&document.querySelector('#receiverStation').textContent.length>0");
  const rects=await js(`(()=>{
    const ids=["receiverCard","objective","motorPosition","miniButton"];
    return ids.map(id=>{
      const r=document.getElementById(id).getBoundingClientRect();
      return {x:r.x,y:r.y,width:r.width,height:r.height,bottom:r.bottom};
    });
  })()`);
  const [radio,race,place,radar]=rects;
  assert(rects.every(r=>r.width>0&&r.height>0),"The station, race, position and minimap must all be visible");
  assert(radio.y>=0&&radio.bottom<=race.y&&race.bottom<=radar.y,
    "FM tuning, lap information and minimap overlap: "+JSON.stringify(rects));
  assert(place.y>=race.y&&place.bottom<=race.bottom+.5,"The driver's position belongs inside the race panel");
};
