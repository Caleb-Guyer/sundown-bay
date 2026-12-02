const assert=require("node:assert/strict");
module.exports=async function countyLockdown({js,tap,send,waitFor,mode}){
  const tab=async()=>{
    for(const type of ["keyDown","keyUp"])await send("Input.dispatchKeyEvent",{type,key:"Tab",code:"Tab",windowsVirtualKeyCode:9});
  };
  await tab();await waitFor("document.querySelector('#panel[data-screen=weapon-wheel] .weapon-dial button:last-child')");
  assert.equal(await js("document.querySelectorAll('.weapon-dial button').length"),5);
  await js("document.querySelectorAll('.weapon-dial button')[3].click()");
  await waitFor("document.querySelector('#streetWeapon').textContent.includes('Sniper rifle')");
  await tab();await tap("Digit4");await waitFor("document.querySelector('#streetWeapon').textContent.includes('RPG')");
  await js(`window.lockdownTest={moved:false,burst:false};
    const advance=BayStreetAction.Action.prototype.advanceRockets;
    BayStreetAction.Action.prototype.advanceRockets=function(dt,impact){
      if(this.rockets.some(r=>r.progress>0&&r.progress<1))lockdownTest.moved=true;
      return advance.call(this,dt,r=>{lockdownTest.burst=true;return impact(r);});
    };true`);
  await tap("Space");await waitFor("lockdownTest.moved&&lockdownTest.burst");
  // Resume a saved countywide warrant. The in-memory street suite earns it through incidents.
  await js("localStorage.setItem('sundownBay.countyWarrant.v1','issued')");
  await send("Page.reload");await waitFor("document.readyState==='complete'&&typeof BayPursuit==='function'");
  await js(`window.lockdownTest={units:new Set()};const oldMove=BayPursuit.prototype.move;
    BayPursuit.prototype.move=function(v,heat,dt){
      if(heat===6&&v.countyArmor)lockdownTest.units.add(v.countyArmor);
      return oldMove.apply(this,arguments);
    };document.querySelector('#play').click();true`);
  await waitFor("document.querySelector('#stars').getAttribute('aria-label')==='6 of 6 heat'&&lockdownTest.units.has('tank')",35000);
  assert.equal(await js("audioStarts+cursorRequests"),0);
  console.log("PASS "+mode+" weapon wheel, scoped rifle, moving rocket and impact, saved six-star warrant and dispatched tank, muted and cursor-free.");
};
