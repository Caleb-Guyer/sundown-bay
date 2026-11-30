const assert=require("node:assert/strict");

module.exports=async({js,tap,waitFor,snap})=>{
  await js("BayDriving.settle(qa.spare);Object.assign(qa.spare,{x:146,z:111,yaw:0})");
  await tap("KeyE");await waitFor("document.querySelector('#mode').textContent==='On foot'");
  await js("Object.assign(qa.hero,{x:150.3,z:111})");
  await waitFor("document.querySelector('#context').innerText.includes('Last Light Run')");
  await tap("KeyF");
  await waitFor("document.querySelector('#objectiveTag').textContent.includes('Last Light Run')");
  await js("Object.assign(qa.hero,BayDriving.world(qa.spare,-1.55,0))");await tap("KeyE");
  await waitFor("qa.radar?.target?.name.includes('Oyster Key')&&qa.radar?.streetCar===qa.spare");
  assert(await js("qa.radar.route.points.some(p=>p.z>340)&&qa.purple()>24"));
  await js("BayDriving.settle(qa.spare);Object.assign(qa.spare,{x:93,z:358,yaw:Math.atan2(6,7)});qa.write(['KeyW'])");
  try{await waitFor("qa.radar?.target?.name.includes('Lantern Key')");}
  finally{await js("qa.write([])");}
  await snap("oyster-key-highway");
  await js("BayDriving.settle(qa.spare);Object.assign(qa.spare,{x:144,z:409,yaw:Math.atan2(10,5)});qa.write(['KeyW'])");
  try{await waitFor("qa.radar?.target?.name.includes('Return to the Boardwalk')");}
  finally{await js("qa.write([])");}
  await snap("lantern-key-light");
  // Let the search expire at a different location, just as in free roam. The curb
  // pays only after the same driver has reached both islands and patrol has lost them.
  await js("BayDriving.settle(qa.spare);Object.assign(qa.spare,{x:-146,z:-139,yaw:0})");
  await waitFor("document.querySelector('#stars').getAttribute('aria-label')==='No heat'",40000);
  await js("BayDriving.settle(qa.spare);Object.assign(qa.spare,{x:146,z:116,yaw:0})");
  await waitFor("JSON.parse(localStorage.getItem('sundownBay.v1')).keyRunBest>0",40000);
  assert.equal(await js("qa.wallet()"),await js("qa.start+125+280"));
  assert.equal(await js("audioStarts+cursorRequests"),0);
  console.log("PASS discovered Vic on foot, drove both island gates with job GPS, lost the patrol and collected the recorded Last Light Run payout.");
};
